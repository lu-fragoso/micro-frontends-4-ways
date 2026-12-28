// Monta `benchmark/results.json` — o artefato versionado unico.
//
// Todo numero publicado no README tem um caminho aqui. Essa regra existe
// porque o modo de falha "afirmacao errada que sobrevive na prosa" ja ocorreu
// duas vezes no repositorio irmao, no mesmo documento, e as duas sobreviveram
// por morar so no texto, onde o `git diff --exit-code` nao alcanca.
//
// Nada aqui vem de relogio. Duas execucoes produzem o mesmo arquivo byte a
// byte, e o CI guarda isso com `git diff --exit-code`.
//
// O resultado do teste binario NAO e recalculado aqui: ele e lido de
// `benchmark/binary-test/outcome.json`, que o `yarn binary-test` produz. Assim
// este script continua idempotente e independente de ordem, e um campo do
// teste binario nunca aparece sem alguem ter rodado o teste binario.

import { readFileSync, writeFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { GZIP_LEVEL, BUILD_MINIFY, BUILD_TARGET } from '../shared/build/vite.base.ts'
import { FORMS, FORM_IDS, REPO_ROOT, originFor, type FormId } from '../tools/forms.ts'
import { startServers } from '../tools/serve.ts'
import { measureAll } from './bundles/measure.ts'
import type { BinaryTestOutcome } from './binary-test/run.ts'

const RESULTS_FILE = resolve(import.meta.dirname, 'results.json')
const OUTCOME_FILE = resolve(import.meta.dirname, 'binary-test/outcome.json')

/**
 * As formas que o plano descreve e que NAO foram construidas. Declaradas aqui
 * para que a ausencia seja um dado do artefato, e nao algo que o leitor
 * descobre contando pastas.
 */
const PLANNED_NOT_BUILT = ['03-web-components', '04-iframes', '05-module-federation'] as const

/**
 * Como cada forma resolve o framework. E um PARAMETRO gravado, nao uma
 * suposicao: "compartilhar o framework" e um botao, e medir uma forma com ele
 * ligado contra outra com ele desligado sem dizer qual e qual produz um
 * resultado espetacular e falso.
 */
const FRAMEWORK_SHARING: Readonly<Record<FormId, string>> = {
  '00-monolito': 'single-bundle',
  '01-build-time': 'bundler',
  '02-js-functions': 'none',
}

function packageVersion(name: string): string {
  const path = resolve(REPO_ROOT, 'node_modules', name, 'package.json')
  return (JSON.parse(readFileSync(path, 'utf8')) as { version: string }).version
}

function readBinaryTestOutcome(): BinaryTestOutcome {
  try {
    return JSON.parse(readFileSync(OUTCOME_FILE, 'utf8')) as BinaryTestOutcome
  } catch {
    throw new Error(
      'benchmark/binary-test/outcome.json is missing — run `yarn binary-test` first. The binary test columns are never inferred.',
    )
  }
}

/**
 * Mede se a origem do micro frontend serve cabecalho CORS.
 *
 * E medicao e nao nota de infraestrutura porque o resultado e contra-intuitivo
 * e aparece no README: `<script src>` classico de outra origem NAO e requisicao
 * CORS, entao esta forma funciona com `corsHeadersServed: false`. O custo
 * operacional de CORS so chega quando se troca `<script>` por `fetch`,
 * `import()` ou `crossorigin`.
 */
async function measureCrossOrigin(form: FormId): Promise<{
  mechanism: string
  origin: string
  corsHeadersServed: boolean
} | null> {
  if (form !== '02-js-functions') return null
  const origin = originFor(form, 'mfe-exames')
  const response = await fetch(`${origin}/entry.js`)
  if (!response.ok) {
    throw new Error(`${origin}/entry.js answered ${String(response.status)} — nothing to measure`)
  }
  await response.arrayBuffer()
  return {
    mechanism: 'classic-script',
    origin,
    corsHeadersServed: response.headers.get('access-control-allow-origin') !== null,
  }
}

export async function buildResults(): Promise<unknown> {
  const measurements = measureAll(FORM_IDS)
  const binaryTest = readBinaryTestOutcome()
  const servers = await startServers()
  const crossOrigin: Partial<Record<FormId, unknown>> = {}
  try {
    for (const form of FORM_IDS) crossOrigin[form] = await measureCrossOrigin(form)
  } finally {
    await servers.close()
  }

  return {
    schemaVersion: 1,
    environment: {
      node: `v${process.versions.node.split('.')[0] ?? ''}`,
      vite: packageVersion('vite'),
      react: packageVersion('react'),
      reactDom: packageVersion('react-dom'),
      vue: packageVersion('vue'),
      buildTarget: BUILD_TARGET,
      minifier: BUILD_MINIFY,
      gzipLevel: GZIP_LEVEL,
    },
    scope: {
      formsBuilt: [...FORM_IDS],
      formsPlannedNotBuilt: [...PLANNED_NOT_BUILT],
      configuration: 'bundled',
      note: 'Only the bundled configuration was built. The shared configuration (externalised framework plus a hand written import map) is not measured here.',
    },
    mutation: binaryTest.mutation,
    forms: FORM_IDS.map((form) => ({
      form,
      inSyllabus: FORMS[form].inSyllabus,
      integration: FORMS[form].integration,
      contractCheckedAt: FORMS[form].contractCheckedAt,
      frameworkSharing: FRAMEWORK_SHARING[form],
      stableEntryPoints: [...FORMS[form].stableEntryPoints],
      crossOrigin: crossOrigin[form] ?? null,
      ports: FORMS[form].ports.map((binding) => ({
        port: binding.port,
        role: binding.role,
        deliberatelyEmpty: binding.deliberatelyEmpty,
      })),
      builds: {
        bundled: measurements[form],
      },
      binaryTest: binaryTest.forms[form],
    })),
  }
}

if (import.meta.filename === process.argv[1]) {
  const results = await buildResults()
  writeFileSync(RESULTS_FILE, `${JSON.stringify(results, null, 2)}\n`, 'utf8')
  process.stdout.write(`wrote ${relative(REPO_ROOT, RESULTS_FILE).replace(/\\/g, '/')}\n`)
}
