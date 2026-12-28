// Fonte unica de verdade sobre as formas: o que cada uma constroi, para onde
// faz deploy e em que porta e servida. Build, deploy, servidor estatico,
// benchmark de bytes e teste binario leem todos daqui — porque uma tabela de
// portas duplicada em cinco arquivos ja saiu errada uma vez no repositorio
// irmao.

import { resolve } from 'node:path'

export const REPO_ROOT = resolve(import.meta.dirname, '..')
export const DEPLOY_ROOT = resolve(REPO_ROOT, '.deploy')
export const META_ROOT = resolve(REPO_ROOT, '.build-meta')

export type FormId = '00-monolito' | '01-build-time' | '02-js-functions'
export type Role = 'shell' | 'mfe-agenda' | 'mfe-exames'

export const FORM_IDS: readonly FormId[] = ['00-monolito', '01-build-time', '02-js-functions']

export interface BuildTarget {
  readonly role: Role
  /** `app` tem `index.html`; `lib` e o artefato de um micro frontend. */
  readonly kind: 'app' | 'lib'
  /** Diretorio de saida do Vite, relativo a raiz. */
  readonly dist: string
  /** Para onde o deploy copia este artefato. */
  readonly deployDir: string
  /**
   * `true` quando o navegador baixa este artefato. O `01-build-time` constroi
   * os dois micro frontends, mas nenhum deles e entregue: eles entram no
   * bundle do shell em tempo de build. Somar os tres contaria o mesmo codigo
   * duas vezes, e e por isso que esta flag existe em vez de uma regra
   * implicita em cada script.
   */
  readonly delivered: boolean
}

export interface PortBinding {
  readonly port: number
  readonly role: Role
  /** Diretorio servido nesta porta. */
  readonly servedDir: string
  /**
   * Portas que existem e NAO servem nada, de proposito. No `01-build-time` o
   * micro frontend nao tem origem propria porque foi embutido no shell no
   * momento do build — um `curl` devolvendo 404 nas duas e artefato de prova,
   * nao um bug de infraestrutura.
   */
  readonly deliberatelyEmpty: boolean
}

export interface FormDefinition {
  readonly id: FormId
  readonly integration: 'none' | 'build-time' | 'js-functions'
  readonly inSyllabus: boolean
  readonly targets: readonly BuildTarget[]
  readonly ports: readonly PortBinding[]
  /** Onde o teste binario procura o marcador. */
  readonly shellUrl: string
  /**
   * Em que momento o contrato entre shell e micro frontend e verificado.
   * `build`: o TypeScript do shell enxerga a assinatura do `MountFn`.
   * `runtime`: o barramento e um objeto no `window` e o payload chega
   * `unknown` — um nome de evento errado e silencioso.
   */
  readonly contractCheckedAt: 'build' | 'runtime'
  /**
   * Nome de arquivo de entrada que o shell referencia por URL fixa. Uma URL
   * fixa nao pode levar hash de conteudo, e um arquivo sem hash nao pode ser
   * servido com cache imutavel. `null` quando nao ha entrada em runtime.
   */
  readonly stableEntryPoints: readonly string[]
}

function d(form: FormId, ...parts: string[]): string {
  return resolve(DEPLOY_ROOT, form, ...parts)
}

export const FORMS: Readonly<Record<FormId, FormDefinition>> = {
  '00-monolito': {
    id: '00-monolito',
    integration: 'none',
    inSyllabus: false,
    contractCheckedAt: 'build',
    stableEntryPoints: [],
    shellUrl: 'http://localhost:8000/',
    targets: [
      {
        role: 'shell',
        kind: 'app',
        dist: '00-monolito/dist',
        deployDir: d('00-monolito', 'shell'),
        delivered: true,
      },
    ],
    ports: [
      { port: 8000, role: 'shell', servedDir: d('00-monolito', 'shell'), deliberatelyEmpty: false },
    ],
  },
  '01-build-time': {
    id: '01-build-time',
    integration: 'build-time',
    inSyllabus: true,
    contractCheckedAt: 'build',
    stableEntryPoints: [],
    shellUrl: 'http://localhost:8010/',
    targets: [
      {
        role: 'mfe-agenda',
        kind: 'lib',
        dist: '01-build-time/mfe-agenda/dist',
        // O "deploy" de um micro frontend de tempo de build e a publicacao do
        // pacote. Vai para um diretorio que NENHUMA porta serve — e esse e
        // exatamente o achado: publicar nao coloca o artefato onde um
        // navegador possa alcanca-lo.
        deployDir: d('01-build-time', 'registry', 'mfe-agenda'),
        delivered: false,
      },
      {
        role: 'mfe-exames',
        kind: 'lib',
        dist: '01-build-time/mfe-exames/dist',
        deployDir: d('01-build-time', 'registry', 'mfe-exames'),
        delivered: false,
      },
      {
        role: 'shell',
        kind: 'app',
        dist: '01-build-time/shell/dist',
        deployDir: d('01-build-time', 'shell'),
        delivered: true,
      },
    ],
    ports: [
      { port: 8010, role: 'shell', servedDir: d('01-build-time', 'shell'), deliberatelyEmpty: false },
      {
        port: 8011,
        role: 'mfe-agenda',
        servedDir: d('01-build-time', 'mfe-agenda'),
        deliberatelyEmpty: true,
      },
      {
        port: 8012,
        role: 'mfe-exames',
        servedDir: d('01-build-time', 'mfe-exames'),
        deliberatelyEmpty: true,
      },
    ],
  },
  '02-js-functions': {
    id: '02-js-functions',
    integration: 'js-functions',
    inSyllabus: true,
    contractCheckedAt: 'runtime',
    stableEntryPoints: ['entry.js', 'entry.css'],
    shellUrl: 'http://localhost:8020/',
    targets: [
      {
        role: 'mfe-agenda',
        kind: 'lib',
        dist: '02-js-functions/mfe-agenda/dist',
        deployDir: d('02-js-functions', 'mfe-agenda'),
        delivered: true,
      },
      {
        role: 'mfe-exames',
        kind: 'lib',
        dist: '02-js-functions/mfe-exames/dist',
        deployDir: d('02-js-functions', 'mfe-exames'),
        delivered: true,
      },
      {
        role: 'shell',
        kind: 'app',
        dist: '02-js-functions/shell/dist',
        deployDir: d('02-js-functions', 'shell'),
        delivered: true,
      },
    ],
    ports: [
      { port: 8020, role: 'shell', servedDir: d('02-js-functions', 'shell'), deliberatelyEmpty: false },
      {
        port: 8021,
        role: 'mfe-agenda',
        servedDir: d('02-js-functions', 'mfe-agenda'),
        deliberatelyEmpty: false,
      },
      {
        port: 8022,
        role: 'mfe-exames',
        servedDir: d('02-js-functions', 'mfe-exames'),
        deliberatelyEmpty: false,
      },
    ],
  },
}

export function formDefinition(id: FormId): FormDefinition {
  return FORMS[id]
}

export function buildTarget(id: FormId, role: Role): BuildTarget {
  const target = FORMS[id].targets.find((t) => t.role === role)
  if (target === undefined) {
    throw new Error(`form ${id} has no build target for role ${role}`)
  }
  return target
}

export function metaFileFor(id: FormId, role: Role): string {
  return resolve(META_ROOT, id, `${role}.json`)
}

export function originFor(id: FormId, role: Role): string {
  const binding = FORMS[id].ports.find((p) => p.role === role)
  if (binding === undefined) {
    throw new Error(`form ${id} has no port for role ${role}`)
  }
  return `http://localhost:${binding.port}`
}
