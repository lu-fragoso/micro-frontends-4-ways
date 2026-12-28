// O TESTE BINARIO DA §5.3, COMO SCRIPT.
//
//   > Altero o `mfe-exames` e faco deploy so dele.
//   > O shell reflete a mudanca sem rebuild?
//
// Era prosa no README. Vira isto: uma mutacao sentinela feita pelo script, um
// rebuild do micro frontend e so dele, um deploy do micro frontend e so dele,
// e um navegador perguntando a pagina composta e SERVIDA qual versao ela esta
// mostrando. A saida sao booleanos e listas de strings — sem relogio, sem
// medicao de tempo, byte a byte identica entre duas execucoes.
//
// O que este script prova: que nenhum artefato do shell precisou mudar.
// O que ele NAO prova, e esta no README: invalidacao de CDN ou de cache de
// navegador, compatibilidade de contrato ao longo do tempo (um `mfe-exames`
// que mude a forma de `MfeProps` quebra o shell sem rebuild nenhum, e isto
// aqui nao enxerga), e registry de verdade.

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { chromium, type Browser } from '@playwright/test'
import { listFilesRecursive } from '../../tools/deploy.ts'
import { FORMS, FORM_IDS, REPO_ROOT, buildTarget, type FormId } from '../../tools/forms.ts'
import {
  assertObservationIsSound,
  reflectsWithoutShellRebuild,
  type BinaryTestObservation,
} from './verdict.ts'
import { startServers } from '../../tools/serve.ts'

const MARKER_FILE = resolve(REPO_ROOT, 'shared/ui-exames/build-marker.ts')
export const BASELINE_MARKER = 'v1'
export const MUTATED_MARKER = 'v2'
const OUTCOME_FILE = resolve(import.meta.dirname, 'outcome.json')
const YARN = '.yarn/releases/yarn-4.19.0.cjs'

// --- mutacao sentinela -------------------------------------------------------

export function setMarker(value: string): void {
  const source = readFileSync(MARKER_FILE, 'utf8')
  const replaced = source.replace(
    /export const EXAMES_BUILD_MARKER = '[^']*'/,
    `export const EXAMES_BUILD_MARKER = '${value}'`,
  )
  if (replaced === source && !source.includes(`'${value}'`)) {
    throw new Error(`could not rewrite the build marker in ${relative(REPO_ROOT, MARKER_FILE)}`)
  }
  writeFileSync(MARKER_FILE, replaced, 'utf8')
}

/**
 * O literal do marcador, como ele sobrevive a minificacao.
 *
 * O minificador reescreve aspas duplas como crases, entao o padrao aceita as
 * tres formas. Procurar `v2` solto apanharia nomes de variavel minificados —
 * e um campo que casa com ruido e um campo que mente.
 */
export function markerLiteral(value: string): RegExp {
  return new RegExp(`(['"\`])${value}\\1`)
}

// --- observacao --------------------------------------------------------------

/** So o que as PORTAS servem. O registry do `01-build-time` nao entra: nenhum navegador o alcanca. */
export function servedBytesContain(form: FormId, marker: string): boolean {
  const pattern = markerLiteral(marker)
  for (const binding of FORMS[form].ports) {
    for (const file of listFilesRecursive(binding.servedDir)) {
      if (pattern.test(readFileSync(file, 'utf8'))) return true
    }
  }
  return false
}

export function hashShellArtifacts(form: FormId): string {
  const shellDir = buildTarget(form, 'shell').deployDir
  const digest = createHash('sha256')
  for (const file of listFilesRecursive(shellDir)) {
    digest.update(relative(shellDir, file).replace(/\\/g, '/'))
    digest.update(readFileSync(file))
  }
  return digest.digest('hex')
}

export async function readMarkerFromPage(browser: Browser, url: string): Promise<string | null> {
  // Contexto novo a cada leitura: cache de navegador vazio. Um `true` lido de
  // cache seria a terceira vez que este portfolio publica um verde pelo motivo
  // errado.
  const context = await browser.newContext()
  try {
    const page = await context.newPage()
    await page.goto(url, { waitUntil: 'load' })
    const locator = page.locator('[data-build-marker]').first()
    await locator.waitFor({ state: 'attached', timeout: 15_000 })
    return await locator.getAttribute('data-build-marker')
  } catch {
    return null
  } finally {
    await context.close()
  }
}

// --- comandos ----------------------------------------------------------------

interface Command {
  readonly display: string
  readonly args: readonly string[]
}

function node(...args: string[]): Command {
  return { display: `node ${args.join(' ')}`, args }
}

function run(command: Command): string {
  execFileSync(process.execPath, [...command.args], { cwd: REPO_ROOT, stdio: 'pipe' })
  return command.display
}

function rebuildAndRedeployOnlyExames(form: FormId): Command[] {
  if (form === '00-monolito') {
    // Nao ha o que reconstruir sozinho: o monolito tem um artefato so. Isso e
    // `independentBuildPossible: false`, e e a resposta.
    return []
  }
  return [
    node('tools/build.ts', '--form', form, '--target', 'mfe-exames'),
    node('tools/deploy.ts', '--form', form, '--target', 'mfe-exames'),
  ]
}

/** Os comandos que de fato fazem o marcador aparecer, quando o deploy do micro frontend sozinho nao basta. */
function fullChain(form: FormId): Command[] {
  if (form === '00-monolito') {
    return [
      node('tools/build.ts', '--form', form, '--target', 'shell'),
      node('tools/deploy.ts', '--form', form, '--target', 'shell'),
    ]
  }
  if (form === '01-build-time') {
    return [
      node('tools/version-bump.ts', '--package', 'mfe-exames', '--version', '1.0.1'),
      node(YARN, 'workspace', 'mfe-exames', 'pack', '--out', '../registry/%s-%v.tgz'),
      node(YARN, 'install'),
      node('tools/build.ts', '--form', form, '--target', 'shell'),
      node('tools/deploy.ts', '--form', form, '--target', 'shell'),
    ]
  }
  return []
}

// --- resultado ---------------------------------------------------------------

export interface FormBinaryTest extends BinaryTestObservation {
  readonly reflectsWithoutShellRebuild: boolean
  /** O que foi tentado: reconstruir e redeployar SO o micro frontend. */
  readonly stepsAttempted: readonly string[]
  /** A lista literal de comandos entre a mutacao e o marcador visivel. */
  readonly stepsUntilMarkerVisible: readonly string[]
  /** Depois da cadeia completa, o marcador apareceu? Controle contra falso negativo. */
  readonly markerVisibleAfterFullChain: boolean
  /** Depois da cadeia completa, o artefato do shell mudou? */
  readonly shellArtifactsChangedAfterFullChain: boolean
}

export interface BinaryTestOutcome {
  readonly schemaVersion: number
  readonly mutation: { readonly file: string; readonly from: string; readonly to: string }
  readonly forms: Readonly<Record<string, FormBinaryTest>>
}

async function measureForm(browser: Browser, form: FormId): Promise<FormBinaryTest> {
  const url = FORMS[form].shellUrl
  const shellHashBefore = hashShellArtifacts(form)

  // Passo 0 — o controle. Antes de mutar nada, a sonda TEM de enxergar o
  // marcador corrente. Sem isto, um `false` depois nao distingue "o shell nao
  // refletiu" de "a sonda nao funciona".
  const baselineMarkerVisible = (await readMarkerFromPage(browser, url)) === BASELINE_MARKER
  const baselineServedBytesContainMarker = servedBytesContain(form, BASELINE_MARKER)

  setMarker(MUTATED_MARKER)

  const attempted = rebuildAndRedeployOnlyExames(form)
  const stepsAttempted = attempted.map(run)
  const independentBuildPossible = attempted.length > 0

  const shellArtifactsChanged = hashShellArtifacts(form) !== shellHashBefore
  const markerVisibleAfterMfeOnlyDeploy =
    (await readMarkerFromPage(browser, url)) === MUTATED_MARKER
  const servedBytesContainNewMarker = servedBytesContain(form, MUTATED_MARKER)

  const observation: BinaryTestObservation = {
    independentBuildPossible,
    baselineMarkerVisible,
    baselineServedBytesContainMarker,
    markerVisibleAfterMfeOnlyDeploy,
    shellArtifactsChanged,
    servedBytesContainNewMarker,
  }
  assertObservationIsSound(observation, form)
  const reflects = reflectsWithoutShellRebuild(observation)

  // A cadeia completa. Vale como CONTROLE do proprio teste: se o marcador
  // aparece depois de reconstruir o shell, entao o `false` de cima nao foi um
  // marcador quebrado — foi a arquitetura.
  const chain = reflects ? [] : fullChain(form)
  const stepsChain = chain.map(run)
  const markerVisibleAfterFullChain = reflects
    ? true
    : (await readMarkerFromPage(browser, url)) === MUTATED_MARKER
  const shellArtifactsChangedAfterFullChain = hashShellArtifacts(form) !== shellHashBefore

  return {
    ...observation,
    reflectsWithoutShellRebuild: reflects,
    stepsAttempted,
    stepsUntilMarkerVisible: [...stepsAttempted, ...stepsChain],
    markerVisibleAfterFullChain,
    shellArtifactsChangedAfterFullChain,
  }
}

/** Os arquivos versionados que este script tem permissao de tocar. */
const MUTATED_PATHS = [
  'shared/ui-exames/build-marker.ts',
  '01-build-time/mfe-exames/package.json',
  '01-build-time/shell/package.json',
  'yarn.lock',
  '01-build-time/registry/',
] as const

function porcelain(): string {
  return execFileSync('git', ['status', '--porcelain'], { cwd: REPO_ROOT, encoding: 'utf8' }).trim()
}

/**
 * Recusa-se a comecar se algum dos arquivos que o script muta ja estiver sujo.
 *
 * A restauracao e por `git checkout`, e um `git checkout` sobre trabalho nao
 * salvo seria destrutivo. Este guarda e o que torna a restauracao segura.
 */
function assertMutatedPathsAreClean(before: string): void {
  const dirty = before
    .split('\n')
    .map((line) => line.slice(3).trim())
    .filter((path) => MUTATED_PATHS.some((owned) => path.startsWith(owned)))
  if (dirty.length > 0) {
    throw new Error(
      `the binary test rewrites and then restores these paths with git checkout, and they already have uncommitted changes:\n  ${dirty.join('\n  ')}`,
    )
  }
}

/** Devolve a forma ao estado publicado antes de medi-la. */
function prepare(form: FormId): void {
  execFileSync('git', ['checkout', '--', 'shared/ui-exames/build-marker.ts'], { cwd: REPO_ROOT })
  execFileSync(process.execPath, ['tools/build.ts', '--form', form], { cwd: REPO_ROOT, stdio: 'pipe' })
  execFileSync(process.execPath, ['tools/deploy.ts', '--form', form], { cwd: REPO_ROOT, stdio: 'pipe' })
}

function restoreWorkingTree(before: string): void {
  // Restauracao literal pelo git: escrever 'v1' de volta a mao deixaria
  // diferenca de espaco em branco passar despercebida.
  execFileSync('git', ['checkout', '--', 'shared/ui-exames/build-marker.ts'], { cwd: REPO_ROOT })
  execFileSync(
    'git',
    ['checkout', '--', '01-build-time/mfe-exames/package.json', '01-build-time/shell/package.json', 'yarn.lock'],
    { cwd: REPO_ROOT },
  )
  execFileSync('git', ['clean', '-f', '-q', '--', '01-build-time/registry'], { cwd: REPO_ROOT })

  // `yarn install` obrigatorio e nao condicional: o `node_modules` ficou com o
  // pacote 1.0.1 (marcador v2) instalado, e um rebuild do shell sem reinstalar
  // produziria um artefato com o marcador mutado e um `git diff` limpo — a
  // combinacao mais dificil de perceber.
  execFileSync(process.execPath, [YARN, 'install'], { cwd: REPO_ROOT, stdio: 'pipe' })
  const installed = readFileSync(resolve(REPO_ROOT, 'node_modules/mfe-exames/dist/index.js'), 'utf8')
  if (markerLiteral(MUTATED_MARKER).test(installed)) {
    throw new Error('the restore left the mutated package installed in node_modules')
  }

  execFileSync(process.execPath, ['tools/build.ts', '--all'], { cwd: REPO_ROOT, stdio: 'pipe' })
  execFileSync(process.execPath, ['tools/deploy.ts', '--all'], { cwd: REPO_ROOT, stdio: 'pipe' })

  const after = porcelain()
  if (after !== before) {
    throw new Error(
      `the binary test left residue in the working tree.\n\nbefore:\n${before}\n\nafter:\n${after}\n\nA benchmark that leaves residue breaks the determinism guard of the next one.`,
    )
  }
}

export async function runBinaryTest(forms: readonly FormId[] = FORM_IDS): Promise<BinaryTestOutcome> {
  const before = porcelain()
  assertMutatedPathsAreClean(before)
  const servers = await startServers()
  const browser = await chromium.launch()
  const results: Record<string, FormBinaryTest> = {}
  try {
    for (const form of forms) {
      process.stdout.write(`binary test — ${form}\n`)
      prepare(form)
      results[form] = await measureForm(browser, form)
    }
  } finally {
    await browser.close()
    await servers.close()
    restoreWorkingTree(before)
  }
  return {
    schemaVersion: 1,
    mutation: {
      file: relative(REPO_ROOT, MARKER_FILE).replace(/\\/g, '/'),
      from: BASELINE_MARKER,
      to: MUTATED_MARKER,
    },
    forms: results,
  }
}

if (import.meta.filename === process.argv[1]) {
  const outcome = await runBinaryTest()
  writeFileSync(OUTCOME_FILE, `${JSON.stringify(outcome, null, 2)}\n`, 'utf8')
  process.stdout.write(`\n${JSON.stringify(outcome, null, 2)}\n`)
  process.stdout.write(`\nwrote ${relative(REPO_ROOT, OUTCOME_FILE).replace(/\\/g, '/')}\n`)
}
