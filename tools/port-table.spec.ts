// A tabela de portas ja saiu errada uma vez no repositorio irmao, e saiu
// errada no texto — onde `git diff --exit-code` nao alcanca.
//
// Aqui ela tem uma fonte unica (`tools/forms.ts`) e dois pontos de consumo que
// nao podem ser derivados dela: o `index.html` do shell do `02-js-functions`,
// que carrega os micro frontends por URL absoluta escrita a mao, e o README.
// Este spec fecha o primeiro.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FORMS, FORM_IDS, REPO_ROOT, originFor } from './forms.ts'

describe('port table', () => {
  it('pins the ports to the ones the plan reserved', () => {
    const table = FORM_IDS.flatMap((form) =>
      FORMS[form].ports.map((binding) => `${form}/${binding.role}:${String(binding.port)}`),
    )
    expect(table).toEqual([
      '00-monolito/shell:8000',
      '01-build-time/shell:8010',
      '01-build-time/mfe-agenda:8011',
      '01-build-time/mfe-exames:8012',
      '02-js-functions/shell:8020',
      '02-js-functions/mfe-agenda:8021',
      '02-js-functions/mfe-exames:8022',
    ])
  })

  it('never binds the same port twice', () => {
    const ports = FORM_IDS.flatMap((form) => FORMS[form].ports.map((binding) => binding.port))
    expect(new Set(ports).size).toBe(ports.length)
  })

  it('keeps the two build-time micro frontend ports deliberately empty', () => {
    const empty = FORMS['01-build-time'].ports
      .filter((binding) => binding.deliberatelyEmpty)
      .map((binding) => binding.port)
    expect(empty).toEqual([8011, 8012])
    // E nenhuma outra forma reserva uma porta vazia: o 404 e especifico do
    // tempo de build, e e la que ele prova alguma coisa.
    for (const form of FORM_IDS.filter((id) => id !== '01-build-time')) {
      expect(FORMS[form].ports.filter((binding) => binding.deliberatelyEmpty)).toEqual([])
    }
  })

  it('keeps the hand written origins in the js-functions shell in sync with the table', () => {
    const html = readFileSync(resolve(REPO_ROOT, '02-js-functions/shell/index.html'), 'utf8')
    const agenda = originFor('02-js-functions', 'mfe-agenda')
    const exames = originFor('02-js-functions', 'mfe-exames')
    expect(html).toContain(`<script src="${agenda}/entry.js"></script>`)
    expect(html).toContain(`<script src="${exames}/entry.js"></script>`)
    expect(html).toContain(`<link rel="stylesheet" href="${agenda}/entry.css" />`)
    expect(html).toContain(`<link rel="stylesheet" href="${exames}/entry.css" />`)

    // E nao referencia a propria origem do shell para carregar micro frontend:
    // se referenciasse, a demonstracao de origem distinta nao existiria.
    expect(html).not.toContain(`${originFor('02-js-functions', 'shell')}/entry.js`)
  })

  it('leaves the other two forms without a cross origin script tag', () => {
    for (const [form, file] of [
      ['00-monolito', '00-monolito/index.html'],
      ['01-build-time', '01-build-time/shell/index.html'],
    ] as const) {
      const html = readFileSync(resolve(REPO_ROOT, file), 'utf8')
      expect(html, `${form} must not load a micro frontend from another origin`).not.toMatch(
        /<script[^>]+src="https?:\/\//,
      )
    }
  })
})
