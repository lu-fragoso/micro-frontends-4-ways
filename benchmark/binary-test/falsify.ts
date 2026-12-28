// AS FALHAS CONSTRUIDAS DO TESTE BINARIO, EXECUTADAS DE VERDADE.
//
// `verdict.spec.ts` prova que a LOGICA fica vermelha nos casos certos. Este
// script prova a mesma coisa sobre o APARATO: ele quebra o mecanismo de cada
// resposta, para valer, no artefato servido, e mostra que o teste binario para
// de responder `true`.
//
// Nao escreve nada versionado — e diagnostico, nao medicao. Restaura a arvore
// no fim e confere com `git status --porcelain`.
//
//   yarn binary-test:falsify

// Primeiro import, pelo mesmo motivo de tools/build.ts.
import '../../shared/build/production-env.ts'
import { execFileSync } from 'node:child_process'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium, type Browser } from '@playwright/test'
import { build } from 'vite'
import { libConfig } from '../../shared/build/vite.base.ts'
import { deployTarget } from '../../tools/deploy.ts'
import { FORMS, REPO_ROOT, buildTarget, metaFileFor } from '../../tools/forms.ts'
import { startServers } from '../../tools/serve.ts'
import {
  BASELINE_MARKER,
  MUTATED_MARKER,
  hashShellArtifacts,
  readMarkerFromPage,
  servedBytesContain,
  setMarker,
} from './run.ts'
import { assertObservationIsSound, reflectsWithoutShellRebuild } from './verdict.ts'

const RUNTIME_FORM = '02-js-functions' as const
const BUILD_TIME_FORM = '01-build-time' as const
const YARN = '.yarn/releases/yarn-4.19.0.cjs'
const EXAMES_SFC = resolve(REPO_ROOT, 'shared/ui-exames/ExamesApp.vue')

function node(...args: string[]): void {
  execFileSync(process.execPath, args, { cwd: REPO_ROOT, stdio: 'pipe' })
}

function restore(): void {
  execFileSync('git', ['checkout', '--', 'shared/'], { cwd: REPO_ROOT })
  execFileSync(
    'git',
    [
      'checkout',
      '--',
      '01-build-time/mfe-exames/package.json',
      '01-build-time/shell/package.json',
      'yarn.lock',
    ],
    { cwd: REPO_ROOT },
  )
  execFileSync('git', ['clean', '-f', '-q', '--', '01-build-time/registry'], { cwd: REPO_ROOT })
  node(YARN, 'install')
  node('tools/build.ts', '--all')
  node('tools/deploy.ts', '--all')
}

function report(title: string, lines: readonly string[]): void {
  process.stdout.write(`\n${title}\n${'-'.repeat(title.length)}\n${lines.join('\n')}\n`)
}

/**
 * EXPERIMENTO 1 — o nome estavel era o mecanismo inteiro.
 *
 * O `02-js-functions` responde `sim` porque o shell referencia uma URL que nao
 * muda. Aqui o micro frontend e construido com um nome com cara de hash de
 * conteudo, e so ele vai para a origem. O shell continua pedindo `entry.js`.
 */
async function hashedEntryName(browser: Browser): Promise<string[]> {
  const target = buildTarget(RUNTIME_FORM, 'mfe-exames')
  const root = resolve(REPO_ROOT, RUNTIME_FORM, 'mfe-exames')
  setMarker(MUTATED_MARKER)
  await build(
    libConfig({
      root,
      outDir: resolve(REPO_ROOT, target.dist),
      metaFile: metaFileFor(RUNTIME_FORM, 'mfe-exames'),
      entry: resolve(root, 'entry.ts'),
      fileName: 'entry.1a2b3c4d.js',
      cssFileName: 'entry.1a2b3c4d',
      formats: ['iife'],
      globalName: 'MfeExamesEntry',
    }),
  )
  deployTarget(RUNTIME_FORM, 'mfe-exames')

  const marker = await readMarkerFromPage(browser, FORMS[RUNTIME_FORM].shellUrl)
  const served = servedBytesContain(RUNTIME_FORM, MUTATED_MARKER)
  const lines = [
    'deployed file:            entry.1a2b3c4d.js  (the shell still asks for entry.js)',
    `marker read from page:    ${String(marker)}`,
    `served bytes contain v2:  ${String(served)}`,
  ]
  try {
    assertObservationIsSound(
      {
        independentBuildPossible: true,
        baselineMarkerVisible: true,
        baselineServedBytesContainMarker: true,
        markerVisibleAfterMfeOnlyDeploy: marker === MUTATED_MARKER,
        shellArtifactsChanged: false,
        servedBytesContainNewMarker: served,
      },
      RUNTIME_FORM,
    )
    lines.push(`VERDICT:                  ${String(marker === MUTATED_MARKER)}`)
  } catch (error) {
    lines.push(`REFUSED TO ANSWER:        ${(error as Error).message}`)
  }
  return lines
}

/**
 * EXPERIMENTO 2 — o shell foi reconstruido junto.
 *
 * Esta e a armadilha nomeada no plano: um `true` que chega porque o shell foi
 * reconstruido e reservido. Roda no `01-build-time`, que e onde reconstruir o
 * shell de fato muda o artefato dele — no `02-js-functions` o shell nao embute
 * o micro frontend, entao reconstrui-lo produz os mesmos bytes e o experimento
 * nao teria o que provar.
 *
 * Depois da cadeia completa o marcador APARECE. O veredito tem de continuar
 * `false`, e o unico campo que o segura e `shellArtifactsChanged`.
 */
async function shellRebuiltToo(browser: Browser): Promise<string[]> {
  const url = FORMS[BUILD_TIME_FORM].shellUrl
  const shellHashBefore = hashShellArtifacts(BUILD_TIME_FORM)
  setMarker(MUTATED_MARKER)

  node('tools/build.ts', '--form', BUILD_TIME_FORM, '--target', 'mfe-exames')
  node('tools/deploy.ts', '--form', BUILD_TIME_FORM, '--target', 'mfe-exames')
  const markerAfterMfeOnly = await readMarkerFromPage(browser, url)

  // A cadeia que o `01-build-time` exige: republicar, reinstalar, reconstruir
  // o shell. Cada passo e um comando de verdade.
  node('tools/version-bump.ts', '--package', 'mfe-exames', '--version', '1.0.1')
  node(YARN, 'workspace', 'mfe-exames', 'pack', '--out', '../registry/%s-%v.tgz')
  node(YARN, 'install')
  node('tools/build.ts', '--form', BUILD_TIME_FORM, '--target', 'shell')
  node('tools/deploy.ts', '--form', BUILD_TIME_FORM, '--target', 'shell')

  const markerAfterChain = await readMarkerFromPage(browser, url)
  const observation = {
    independentBuildPossible: true,
    baselineMarkerVisible: true,
    baselineServedBytesContainMarker: true,
    markerVisibleAfterMfeOnlyDeploy: markerAfterChain === MUTATED_MARKER,
    shellArtifactsChanged: hashShellArtifacts(BUILD_TIME_FORM) !== shellHashBefore,
    servedBytesContainNewMarker: servedBytesContain(BUILD_TIME_FORM, MUTATED_MARKER),
  }
  assertObservationIsSound(observation, BUILD_TIME_FORM)
  return [
    `marker after mfe-only deploy:   ${String(markerAfterMfeOnly)}`,
    `marker after the full chain:    ${String(markerAfterChain)}`,
    `shellArtifactsChanged:          ${String(observation.shellArtifactsChanged)}`,
    `VERDICT:                        ${String(reflectsWithoutShellRebuild(observation))}  (marker visible, but the shell artifact moved)`,
  ]
}

/**
 * EXPERIMENTO 3 — a sonda nao enxerga o marcador.
 *
 * Sem `data-build-marker` no DOM, um `false` nao distinguiria "o shell nao
 * refletiu" de "a sonda esta cega". O script tem de se recusar a responder.
 */
async function markerNotRendered(browser: Browser): Promise<string[]> {
  const sfc = readFileSync(EXAMES_SFC, 'utf8')
  const stripped = sfc.replace('    :data-build-marker="EXAMES_BUILD_MARKER"\n', '')
  if (stripped === sfc) throw new Error('could not strip the marker binding from the SFC')
  writeFileSync(EXAMES_SFC, stripped, 'utf8')
  node('tools/build.ts', '--form', RUNTIME_FORM)
  node('tools/deploy.ts', '--form', RUNTIME_FORM)

  const marker = await readMarkerFromPage(browser, FORMS[RUNTIME_FORM].shellUrl)
  const served = servedBytesContain(RUNTIME_FORM, BASELINE_MARKER)
  const lines = [
    `marker read from page:    ${String(marker)}`,
    `served bytes contain v1:  ${String(served)}`,
  ]
  try {
    assertObservationIsSound(
      {
        independentBuildPossible: true,
        baselineMarkerVisible: marker === BASELINE_MARKER,
        baselineServedBytesContainMarker: served,
        markerVisibleAfterMfeOnlyDeploy: false,
        shellArtifactsChanged: false,
        servedBytesContainNewMarker: false,
      },
      RUNTIME_FORM,
    )
    lines.push('VERDICT:                  false  (and that would have been a lie)')
  } catch (error) {
    lines.push(`REFUSED TO ANSWER:        ${(error as Error).message}`)
  }
  return lines
}

const before = execFileSync('git', ['status', '--porcelain'], {
  cwd: REPO_ROOT,
  encoding: 'utf8',
}).trim()

const servers = await startServers()
const browser = await chromium.launch()
try {
  report(
    '1. hashed entry name — the stable URL was the whole mechanism',
    await hashedEntryName(browser),
  )
  restore()
  rmSync(resolve(REPO_ROOT, buildTarget(RUNTIME_FORM, 'mfe-exames').dist, 'entry.1a2b3c4d.js'), {
    force: true,
  })

  report(
    '2. the shell was rebuilt too — the marker arrives for the wrong reason',
    await shellRebuiltToo(browser),
  )
  restore()

  report('3. the marker is not rendered — the probe is blind', await markerNotRendered(browser))
} finally {
  await browser.close()
  await servers.close()
  restore()
}

const after = execFileSync('git', ['status', '--porcelain'], {
  cwd: REPO_ROOT,
  encoding: 'utf8',
}).trim()
if (after !== before) {
  throw new Error(`falsification left residue:\nbefore:\n${before}\nafter:\n${after}`)
}
process.stdout.write('\nworking tree restored\n')
