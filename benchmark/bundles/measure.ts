// Medicao de bytes por forma.
//
// Tres decisoes que fazem o numero significar o que o nome diz:
//
// 1. **Mede o que e SERVIDO.** A varredura e sobre `.deploy/<forma>/`, e so
//    sobre os papeis marcados `delivered`. No `01-build-time` os dois micro
//    frontends sao construidos e publicados, mas nenhum deles e entregue ao
//    navegador: eles entraram no bundle do shell em tempo de build. Soma-los
//    contaria o mesmo codigo duas vezes e inflaria a forma justamente na
//    metrica em que ela ganha.
//
// 2. **Gzip arquivo a arquivo, nivel declarado.** Cada arquivo viaja comprimido
//    no proprio contexto; comprimir a concatenacao mediria algo que ninguem
//    baixa. E a diferenca importa: duplicacao entre arquivos separados NAO some
//    no gzip, duplicacao dentro do mesmo arquivo some em grande parte.
//
// 3. **Framework e duplicacao lidos do GRAFO DE MODULOS do que foi emitido**,
//    nunca do `node_modules`. O hoisting faz parecer que ha uma copia quando
//    pode haver duas nos bundles emitidos, e e o emitido que o usuario baixa.

import { gzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { relative } from 'node:path'
import { GZIP_LEVEL } from '../../shared/build/vite.base.ts'
import { listFilesRecursive } from '../../tools/deploy.ts'
import { FORMS, REPO_ROOT, metaFileFor, type FormId, type Role } from '../../tools/forms.ts'
import type { BuildMeta } from '../../shared/build/vite.base.ts'

/**
 * Prefixos de modulo por framework.
 *
 * Sao prefixos de caminho dentro de `node_modules/`, e e por isso que a
 * deteccao funciona: um modulo so casa se o bundler o resolveu a partir do
 * pacote do framework. `scheduler` entra no React porque e dependencia direta
 * do `react-dom` e viaja sempre junto com ele.
 */
export const FRAMEWORK_MODULE_PREFIXES = {
  react: ['node_modules/react/', 'node_modules/react-dom/', 'node_modules/scheduler/'],
  vue: ['node_modules/vue/', 'node_modules/@vue/'],
} as const

export type FrameworkName = keyof typeof FRAMEWORK_MODULE_PREFIXES

export interface BundleMeasurement {
  /**
   * Papeis entregues ao navegador. Sem bytes por papel, de proposito: uma
   * linha com `mfe-agenda: X` e `mfe-exames: Y` seria medir React contra Vue,
   * que nao e a pergunta deste repositorio. A unidade de comparacao e a forma.
   */
  readonly deliveredRoles: readonly Role[]
  readonly fileCount: number
  readonly chunkCount: number
  readonly totalRawBytes: number
  readonly totalGzipBytes: number
  readonly deltaOverMonolithRaw: number
  readonly deltaOverMonolithGzip: number
  readonly frameworkCopies: Readonly<Record<FrameworkName, number>>
  readonly frameworkRenderedBytes: Readonly<Record<FrameworkName, number>>
  readonly duplicatedModules: {
    readonly count: number
    readonly renderedBytes: number
    readonly ids: readonly string[]
  }
}

function deliveredTargets(form: FormId): readonly { role: Role; deployDir: string }[] {
  return FORMS[form].targets
    .filter((target) => target.delivered)
    .map((target) => ({ role: target.role, deployDir: target.deployDir }))
}

function readMeta(form: FormId, role: Role): BuildMeta {
  const path = metaFileFor(form, role)
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as BuildMeta
  } catch {
    throw new Error(
      `missing build metadata for ${form}/${role} at ${relative(REPO_ROOT, path)} — run \`yarn build:all\` first`,
    )
  }
}

function frameworkOf(moduleId: string): FrameworkName | null {
  for (const [framework, prefixes] of Object.entries(FRAMEWORK_MODULE_PREFIXES)) {
    if (prefixes.some((prefix) => moduleId.startsWith(prefix))) return framework as FrameworkName
  }
  return null
}

export interface RawMeasurement {
  readonly fileCount: number
  readonly chunkCount: number
  readonly totalRawBytes: number
  readonly totalGzipBytes: number
  readonly frameworkCopies: Record<FrameworkName, number>
  readonly frameworkRenderedBytes: Record<FrameworkName, number>
  readonly duplicatedModules: { count: number; renderedBytes: number; ids: string[] }
}

export function measureRaw(form: FormId): RawMeasurement {
  const targets = deliveredTargets(form)

  let fileCount = 0
  let totalRawBytes = 0
  let totalGzipBytes = 0
  for (const target of targets) {
    const files = listFilesRecursive(target.deployDir)
    if (files.length === 0) {
      throw new Error(
        `nothing deployed for ${form}/${target.role} — run \`yarn build:all && yarn deploy:all\` first`,
      )
    }
    for (const file of files) {
      const body = readFileSync(file)
      fileCount += 1
      totalRawBytes += body.byteLength
      totalGzipBytes += gzipSync(body, { level: GZIP_LEVEL }).byteLength
    }
  }

  const frameworkCopies: Record<FrameworkName, number> = { react: 0, vue: 0 }
  const frameworkRenderedBytes: Record<FrameworkName, number> = { react: 0, vue: 0 }
  // id -> conjunto de chunks emitidos em que ele aparece
  const moduleChunks = new Map<string, Set<string>>()
  const moduleBytes = new Map<string, number>()
  let chunkCount = 0

  for (const target of targets) {
    for (const chunk of readMeta(form, target.role).chunks) {
      chunkCount += 1
      const chunkKey = `${target.role}/${chunk.fileName}`
      const seenFrameworks = new Set<FrameworkName>()
      for (const module of chunk.modules) {
        const framework = frameworkOf(module.id)
        if (framework !== null) {
          frameworkRenderedBytes[framework] += module.renderedLength
          seenFrameworks.add(framework)
        }
        const chunks = moduleChunks.get(module.id) ?? new Set<string>()
        chunks.add(chunkKey)
        moduleChunks.set(module.id, chunks)
        moduleBytes.set(module.id, (moduleBytes.get(module.id) ?? 0) + module.renderedLength)
      }
      for (const framework of seenFrameworks) frameworkCopies[framework] += 1
    }
  }

  // Duplicacao real: o MESMO modulo de origem emitido em mais de um chunk
  // entregue. E a unica duplicacao que este repositorio consegue observar —
  // ver a ressalva sobre `frameworkCopies` no README.
  const duplicatedIds = [...moduleChunks.entries()]
    .filter(([, chunks]) => chunks.size > 1)
    .map(([id]) => id)
    .sort()
  const duplicatedRenderedBytes = duplicatedIds.reduce(
    (total, id) => total + (moduleBytes.get(id) ?? 0),
    0,
  )

  return {
    fileCount,
    chunkCount,
    totalRawBytes,
    totalGzipBytes,
    frameworkCopies,
    frameworkRenderedBytes,
    duplicatedModules: {
      count: duplicatedIds.length,
      renderedBytes: duplicatedRenderedBytes,
      ids: duplicatedIds,
    },
  }
}

export function measureAll(forms: readonly FormId[]): Record<string, BundleMeasurement> {
  const raw = new Map<FormId, RawMeasurement>()
  for (const form of forms) raw.set(form, measureRaw(form))

  const monolith = raw.get('00-monolito')
  if (monolith === undefined) {
    throw new Error('the monolith is the byte floor — it has to be measured for the delta to exist')
  }

  const result: Record<string, BundleMeasurement> = {}
  for (const form of forms) {
    const measurement = raw.get(form)
    if (measurement === undefined) continue
    result[form] = {
      deliveredRoles: deliveredTargets(form).map((target) => target.role),
      fileCount: measurement.fileCount,
      chunkCount: measurement.chunkCount,
      totalRawBytes: measurement.totalRawBytes,
      totalGzipBytes: measurement.totalGzipBytes,
      deltaOverMonolithRaw: measurement.totalRawBytes - monolith.totalRawBytes,
      deltaOverMonolithGzip: measurement.totalGzipBytes - monolith.totalGzipBytes,
      frameworkCopies: measurement.frameworkCopies,
      frameworkRenderedBytes: measurement.frameworkRenderedBytes,
      duplicatedModules: measurement.duplicatedModules,
    }
  }
  return result
}
