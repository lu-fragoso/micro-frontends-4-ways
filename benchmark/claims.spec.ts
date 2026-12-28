// A VARREDURA DE AFIRMACOES.
//
// O modo de falha "afirmacao errada que sobrevive na prosa" ocorreu duas vezes
// no repositorio irmao, no mesmo documento, e as duas sobreviveram por morar so
// no texto — onde `git diff --exit-code` nao alcanca.
//
// Este spec amarra os numeros do `README.md` e do `benchmark/README.md` aos
// campos do `benchmark/results.json`. Os valores esperados sao CONSTRUIDOS a
// partir do JSON, nunca copiados: se o build mudar e o texto nao, o teste fica
// vermelho apontando o numero que ficou para tras.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FORMS, FORM_IDS, REPO_ROOT, type FormId } from '../tools/forms.ts'

interface FormRow {
  readonly form: FormId
  readonly builds: {
    readonly bundled: {
      readonly fileCount: number
      readonly totalRawBytes: number
      readonly totalGzipBytes: number
      readonly deltaOverMonolithGzip: number
      readonly duplicatedModules: { count: number; renderedBytes: number; ids: readonly string[] }
    }
  }
  readonly binaryTest: {
    readonly reflectsWithoutShellRebuild: boolean
    readonly stepsUntilMarkerVisible: readonly string[]
  }
  readonly crossOrigin: { readonly corsHeadersServed: boolean } | null
}

interface ResultsFile {
  readonly scope: { readonly formsPlannedNotBuilt: readonly string[] }
  readonly forms: readonly FormRow[]
}

const results = JSON.parse(
  readFileSync(resolve(REPO_ROOT, 'benchmark/results.json'), 'utf8'),
) as ResultsFile

const rootReadme = readFileSync(resolve(REPO_ROOT, 'README.md'), 'utf8')
const benchmarkReadme = readFileSync(resolve(REPO_ROOT, 'benchmark/README.md'), 'utf8')
const bothReadmes = `${rootReadme}\n${benchmarkReadme}`

function row(form: FormId): FormRow {
  const found = results.forms.find((entry) => entry.form === form)
  if (found === undefined) throw new Error(`results.json has no row for ${form}`)
  return found
}

/** O agrupamento de milhar usado nos dois textos. */
function fmt(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

describe('published claims', () => {
  it('writes every byte total exactly as results.json has it', () => {
    for (const form of FORM_IDS) {
      const build = row(form).builds.bundled
      expect(bothReadmes, `${form} totalRawBytes`).toContain(fmt(build.totalRawBytes))
      expect(bothReadmes, `${form} totalGzipBytes`).toContain(fmt(build.totalGzipBytes))
    }
  })

  it('leads with the delta over the monolith, in both texts', () => {
    for (const form of FORM_IDS.filter((id) => id !== '00-monolito')) {
      const delta = row(form).builds.bundled.deltaOverMonolithGzip
      expect(rootReadme, `${form} delta in README`).toContain(`+${fmt(delta)}`)
      expect(benchmarkReadme, `${form} delta in benchmark README`).toContain(`+${fmt(delta)}`)
    }
  })

  it('states the number of steps the binary test actually executed', () => {
    for (const form of ['01-build-time', '02-js-functions'] as const) {
      const steps = row(form).binaryTest.stepsUntilMarkerVisible.length
      expect(bothReadmes, `${form} step count`).toContain(`**${String(steps)}**`)
    }
  })

  it('quotes the binary test verdict of each form', () => {
    expect(row('01-build-time').binaryTest.reflectsWithoutShellRebuild).toBe(false)
    expect(row('02-js-functions').binaryTest.reflectsWithoutShellRebuild).toBe(true)
    expect(rootReadme).toContain('"reflectsWithoutShellRebuild": false')
    expect(rootReadme).toContain('"reflectsWithoutShellRebuild": true')
    expect(rootReadme).toContain('`01-build-time` responde `não` e\n`02-js-functions` responde `sim`')
  })

  it('reproduces the literal step list of the build-time form in the README snippet', () => {
    for (const step of row('01-build-time').binaryTest.stepsUntilMarkerVisible) {
      expect(rootReadme, `step missing from the README snippet: ${step}`).toContain(step)
    }
  })

  it('states the module duplication with the numbers from the JSON', () => {
    const duplicated = row('02-js-functions').builds.bundled.duplicatedModules
    expect(bothReadmes).toContain(`**${String(duplicated.count)} módulos`)
    expect(bothReadmes).toContain(fmt(duplicated.renderedBytes))
    for (const id of duplicated.ids) {
      expect(bothReadmes, `duplicated module not named in the text: ${id}`).toContain(id)
    }
  })

  it('lists exactly the forms that were planned and not built', () => {
    for (const form of results.scope.formsPlannedNotBuilt) {
      expect(rootReadme, `${form} must be named as not built`).toContain(form)
    }
    // E nenhuma delas tem pasta: a ausencia e real, nao uma pasta vazia.
    expect(results.scope.formsPlannedNotBuilt).toEqual([
      '03-web-components',
      '04-iframes',
      '05-module-federation',
    ])
    expect(FORM_IDS).not.toContain('03-web-components' as FormId)
  })

  it('prints the port table the way tools/forms.ts has it', () => {
    for (const form of FORM_IDS) {
      for (const binding of FORMS[form].ports) {
        expect(rootReadme, `port ${String(binding.port)} missing from the README table`).toContain(
          String(binding.port),
        )
      }
    }
  })

  // A varredura generica: todo numero com agrupamento de milhar escrito nos
  // dois textos tem de existir como valor numerico em algum lugar do
  // `results.json`. E a versao executavel da regra "nenhuma afirmacao numerica
  // sem caminho no artefato de medicao" — o resto do spec confere numeros
  // nomeados, este apanha o que for acrescentado depois.
  it('writes no grouped figure that the measurement does not contain', () => {
    const published = new Set<string>()
    const collect = (value: unknown): void => {
      if (typeof value === 'number') {
        published.add(fmt(value))
        return
      }
      if (Array.isArray(value)) {
        value.forEach(collect)
        return
      }
      if (typeof value === 'object' && value !== null) Object.values(value).forEach(collect)
    }
    collect(results)

    // Blocos de codigo saem da varredura: um `curl` colado e EVIDENCIA, nao
    // afirmacao — e `HTTP/1.1 404` casaria com o padrao de agrupamento de
    // milhar sem ser numero nenhum.
    const prose = bothReadmes.replace(/```[\s\S]*?```/g, '')
    const written = new Set(prose.match(/\d{1,3}(?: \d{3})+/g) ?? [])
    const unanchored = [...written].filter((figure) => !published.has(figure))
    expect(
      unanchored,
      'these figures appear in the prose and nowhere in benchmark/results.json',
    ).toEqual([])
  })

  it('does not claim CORS headers the origin never served', () => {
    expect(row('02-js-functions').crossOrigin?.corsHeadersServed).toBe(false)
    expect(bothReadmes).toContain('`corsHeadersServed: false`')
  })
})
