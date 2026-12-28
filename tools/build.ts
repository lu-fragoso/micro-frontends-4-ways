// Orquestrador de build das tres construcoes.
//
// Um bundler so (Vite), uma configuracao base so (`shared/build/vite.base.ts`),
// uma invocacao programatica so. Trocar de bundler numa forma contaminaria a
// comparacao de bytes com a diferenca entre runtimes de bundler e
// minificadores; manter a chamada num lugar so e o que garante que `target`,
// `minify` e `sourcemap` sao de fato iguais nas tres.

// Primeiro import do arquivo, e tem de continuar sendo: ele fixa o NODE_ENV
// antes que o `import` do Vite e dos plugins alcance o `@vue/compiler-core`.
// Ver shared/build/production-env.ts.
import '../shared/build/production-env.ts'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build, type InlineConfig } from 'vite'
import { appConfig, libConfig } from '../shared/build/vite.base.ts'
import { FORM_IDS, REPO_ROOT, buildTarget, metaFileFor, type FormId, type Role } from './forms.ts'
import { runYarn } from './yarn.ts'

// Os frameworks saem EXTERNOS do artefato de um pacote de tempo de build: quem
// instala o pacote fornece o React e o Vue. E a configuracao natural da forma
// — o shell tem um bundler so e enxerga tudo — e esta gravada em
// `frameworkSharing` no `results.json` para que o leitor saiba que botao esta
// ligado em qual forma.
const FRAMEWORK_EXTERNALS = [
  'react',
  'react-dom',
  'react-dom/client',
  'react/jsx-runtime',
  'vue',
] as const

function configFor(form: FormId, role: Role): InlineConfig {
  const target = buildTarget(form, role)
  const outDir = resolve(REPO_ROOT, target.dist)
  const metaFile = metaFileFor(form, role)

  if (target.kind === 'app') {
    const root = resolve(REPO_ROOT, form === '00-monolito' ? '00-monolito' : `${form}/shell`)
    return appConfig({ root, outDir, metaFile })
  }

  if (form === '01-build-time') {
    const root = resolve(REPO_ROOT, form, role)
    return libConfig({
      root,
      outDir,
      metaFile,
      entry: resolve(root, 'entry.ts'),
      fileName: 'index.js',
      cssFileName: 'index',
      formats: ['es'],
      external: FRAMEWORK_EXTERNALS,
    })
  }

  const root = resolve(REPO_ROOT, form, role)
  return libConfig({
    root,
    outDir,
    metaFile,
    entry: resolve(root, 'entry.ts'),
    // Nome ESTAVEL, sem hash de conteudo: e a URL fixa que o shell referencia,
    // e e o mecanismo que faz esta forma responder `sim` ao teste binario.
    fileName: 'entry.js',
    cssFileName: 'entry',
    formats: ['iife'],
    globalName: role === 'mfe-agenda' ? 'MfeAgendaEntry' : 'MfeExamesEntry',
  })
}

function sha256OfFile(path: string): string {
  return existsSync(path) ? createHash('sha256').update(readFileSync(path)).digest('hex') : ''
}

function registryTarball(role: Role): string {
  return resolve(REPO_ROOT, '01-build-time/registry', `${role}-1.0.0.tgz`)
}

/**
 * Publica um micro frontend de tempo de build: `yarn pack` grava o tarball em
 * `01-build-time/registry/`, que e o registry simulado deste repositorio.
 *
 * `yarn pack` e byte a byte deterministico para a mesma entrada — verificado —,
 * entao reconstruir sem mudar o codigo deixa o tarball versionado intacto, e um
 * `git diff` em `01-build-time/registry/` significa exatamente uma coisa: o
 * pacote publicado nao corresponde mais a fonte.
 *
 * Devolve `true` quando os bytes publicados mudaram.
 */
function publish(role: Role): boolean {
  const tarball = registryTarball(role)
  const before = sha256OfFile(tarball)
  runYarn(['workspace', role, 'pack', '--out', `../registry/%s-%v.tgz`], { quiet: true })
  return sha256OfFile(tarball) !== before
}

const FORMS_ORDER: Readonly<Record<FormId, readonly Role[]>> = {
  '00-monolito': ['shell'],
  '01-build-time': ['mfe-agenda', 'mfe-exames', 'shell'],
  '02-js-functions': ['mfe-agenda', 'mfe-exames', 'shell'],
}

export async function buildOne(form: FormId, role: Role): Promise<void> {
  process.stdout.write(`build ${form}/${role}\n`)
  await build(configFor(form, role))
}

export async function buildForm(form: FormId): Promise<void> {
  if (form !== '01-build-time') {
    for (const target of FORMS_ORDER[form]) await buildOne(form, target)
    return
  }

  // Ordem obrigatoria nesta forma, e a ordem E a demonstracao: construir o
  // micro frontend, publicar o pacote, reinstalar o shell e so entao construir
  // o shell. Nenhuma das tres primeiras etapas, sozinha, muda o que a pagina
  // do shell serve.
  await buildOne(form, 'mfe-agenda')
  await buildOne(form, 'mfe-exames')
  const agendaChanged = publish('mfe-agenda')
  const examesChanged = publish('mfe-exames')
  if (agendaChanged || examesChanged) {
    process.stdout.write('published package changed — reinstalling the shell dependencies\n')
    runYarn(['install'], { quiet: true })
  }
  await buildOne(form, 'shell')
}

export { publish as publishBuildTimePackage }

function parseArgs(argv: readonly string[]): { form?: FormId; role?: Role; all: boolean } {
  const all = argv.includes('--all')
  const formIndex = argv.indexOf('--form')
  const roleIndex = argv.indexOf('--target')
  const form = formIndex === -1 ? undefined : (argv[formIndex + 1] as FormId | undefined)
  const role = roleIndex === -1 ? undefined : (argv[roleIndex + 1] as Role | undefined)
  return { form, role, all }
}

if (import.meta.filename === process.argv[1]) {
  const { form, role, all } = parseArgs(process.argv.slice(2))
  if (all) {
    for (const id of FORM_IDS) await buildForm(id)
  } else if (form !== undefined && role !== undefined) {
    await buildOne(form, role)
  } else if (form !== undefined) {
    await buildForm(form)
  } else {
    throw new Error('usage: node tools/build.ts --all | --form <id> [--target <role>]')
  }
}
