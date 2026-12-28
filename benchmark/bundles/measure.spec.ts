// Pinos literais, nunca desigualdades.
//
// Uma regressao que dobrasse o bundle passaria verde em `toBeGreaterThan(0)`,
// e esse modo de falha ja ocorreu neste portfolio. Os numeros abaixo sao os
// mesmos que o README publica: se o build mudar, os tres lugares — o
// `results.json`, este spec e o texto — tem de mudar juntos, de proposito.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FORM_IDS, REPO_ROOT, type FormId } from '../../tools/forms.ts'
import { measureAll, type BundleMeasurement } from './measure.ts'

interface ResultsFile {
  readonly environment: Record<string, unknown>
  readonly forms: readonly {
    readonly form: FormId
    readonly builds: { readonly bundled: BundleMeasurement }
  }[]
}

const results = JSON.parse(
  readFileSync(resolve(REPO_ROOT, 'benchmark/results.json'), 'utf8'),
) as ResultsFile

function published(form: FormId): BundleMeasurement {
  const row = results.forms.find((entry) => entry.form === form)
  if (row === undefined) throw new Error(`results.json has no row for ${form}`)
  return row.builds.bundled
}

describe('bundle measurement', () => {
  // O guarda mais forte deste arquivo: o JSON versionado e recalculado a partir
  // do que esta em `.deploy/` e tem de bater. Um `results.json` que descreve um
  // build que nao existe mais e um numero publicado sem nada por tras.
  it('matches a live recomputation of the deployed artifacts', () => {
    const recomputed = measureAll(FORM_IDS)
    for (const form of FORM_IDS) {
      expect(
        recomputed[form],
        `benchmark/results.json is stale for ${form} — run \`yarn build && yarn benchmark\``,
      ).toEqual(published(form))
    }
  })

  it('pins the published byte figures', () => {
    expect(published('00-monolito').totalRawBytes).toBe(292_376)
    expect(published('00-monolito').totalGzipBytes).toBe(94_862)
    expect(published('01-build-time').totalRawBytes).toBe(295_409)
    expect(published('01-build-time').totalGzipBytes).toBe(95_729)
    expect(published('02-js-functions').totalRawBytes).toBe(297_590)
    expect(published('02-js-functions').totalGzipBytes).toBe(97_543)
  })

  it('pins the delta over the monolith — the number the README leads with', () => {
    expect(published('00-monolito').deltaOverMonolithGzip).toBe(0)
    expect(published('01-build-time').deltaOverMonolithGzip).toBe(867)
    expect(published('02-js-functions').deltaOverMonolithGzip).toBe(2_681)
  })

  it('pins the artifact counts', () => {
    expect(published('00-monolito').fileCount).toBe(3)
    expect(published('01-build-time').fileCount).toBe(3)
    expect(published('02-js-functions').fileCount).toBe(7)
    expect(published('02-js-functions').chunkCount).toBe(3)
  })

  // O piso e o piso por definicao. Se esta linha algum dia falhar, o delta
  // deixou de ser calculado contra o monolito e todos os outros numeros
  // passaram a medir outra coisa.
  it('keeps the monolith at exactly zero delta, by definition', () => {
    expect(published('00-monolito').deltaOverMonolithGzip).toBe(0)
    expect(published('00-monolito').deltaOverMonolithRaw).toBe(0)
  })

  it('derives every delta from the monolith total', () => {
    const floorGzip = published('00-monolito').totalGzipBytes
    const floorRaw = published('00-monolito').totalRawBytes
    for (const form of FORM_IDS) {
      expect(published(form).deltaOverMonolithGzip).toBe(published(form).totalGzipBytes - floorGzip)
      expect(published(form).deltaOverMonolithRaw).toBe(published(form).totalRawBytes - floorRaw)
    }
  })

  // O detector de framework pode falhar de um jeito silencioso: se os prefixos
  // deixarem de casar — porque o React mudou de layout no `node_modules`, ou
  // porque alguem normalizou o id de outro jeito — ele devolve zero e a
  // medicao publica "nenhuma copia de framework" com cara de achado.
  it('proves the framework detector fired in every form', () => {
    for (const form of FORM_IDS) {
      const measurement = published(form)
      expect(measurement.frameworkCopies.react, `react not detected in ${form}`).toBeGreaterThan(0)
      expect(measurement.frameworkCopies.vue, `vue not detected in ${form}`).toBeGreaterThan(0)
      expect(measurement.frameworkRenderedBytes.react).toBeGreaterThan(100_000)
      expect(measurement.frameworkRenderedBytes.vue).toBeGreaterThan(100_000)
    }
  })

  it('pins the copy count at one per framework, and says why that is a non finding', () => {
    // `mfe-agenda` e React e `mfe-exames` e Vue, entao nenhum framework esta
    // presente em dois artefatos e esta metrica nao pode distinguir as formas.
    // O pino existe para que, no dia em que ela puder, a mudanca seja vista.
    for (const form of FORM_IDS) {
      expect(published(form).frameworkCopies).toEqual({ react: 1, vue: 1 })
    }
  })

  it('finds real module duplication only where the artifacts are separate', () => {
    expect(published('00-monolito').duplicatedModules.count).toBe(0)
    expect(published('01-build-time').duplicatedModules.count).toBe(0)
    expect(published('02-js-functions').duplicatedModules).toEqual({
      count: 3,
      renderedBytes: 10_898,
      ids: ['02-js-functions/bus.ts', 'shared/contracts/events.ts', 'shared/mock-data/seed.ts'],
    })
  })

  it('keeps duplicated module ids sorted and unique, so the file is deterministic', () => {
    for (const form of FORM_IDS) {
      const ids = published(form).duplicatedModules.ids
      expect([...ids].sort()).toEqual([...ids])
      expect(new Set(ids).size).toBe(ids.length)
    }
  })

  // Controle 2, como regra estrutural e nao editorial: nenhuma medida indexada
  // por micro frontend. Comparar `mfe-agenda` com `mfe-exames` seria medir
  // React contra Vue, que nao e a pergunta deste repositorio.
  it('publishes no numeric measurement indexed by micro frontend', () => {
    const offenders: string[] = []
    const walk = (value: unknown, path: string): void => {
      if (typeof value === 'number') {
        if (/agenda|exames/i.test(path)) offenders.push(path)
        return
      }
      if (Array.isArray(value)) {
        value.forEach((item, index) => {
          walk(item, `${path}[${String(index)}]`)
        })
        return
      }
      if (typeof value === 'object' && value !== null) {
        for (const [key, child] of Object.entries(value)) walk(child, `${path}.${key}`)
      }
    }
    for (const row of results.forms) walk(row.builds, `forms.${row.form}.builds`)
    expect(offenders).toEqual([])
  })

  it('records the gzip level and the build parameters that make the numbers reproducible', () => {
    expect(results.environment['gzipLevel']).toBe(9)
    expect(results.environment['buildTarget']).toBe('es2022')
    expect(results.environment['minifier']).toBe('oxc')
    expect(results.environment['node']).toBe('v24')
  })
})
