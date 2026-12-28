// A FALHA CONSTRUIDA PARA CADA REGRA DE DEPENDENCIA.
//
// Este portfolio ja publicou uma regra de dependency-cruiser que nunca poderia
// disparar: o `from` apontava para um caminho que nao existia, o cruise
// passava verde e a arquitetura parecia verificada. O verde de uma regra que
// nao pode falhar e indistinguivel do verde de uma regra que funciona.
//
// Entao: para cada regra proibitiva do `.dependency-cruiser.cjs`, uma sonda que
// a viola de proposito, uma unica execucao do cruise e a confirmacao de que
// exatamente aquelas violacoes aparecem — com o arquivo de origem certo.

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { REPO_ROOT } from './forms.ts'

const YARN = '.yarn/releases/yarn-4.19.0.cjs'

interface CruiseViolation {
  readonly rule: { readonly name: string }
  readonly from: string
  readonly to: string
}

interface CruiseResult {
  readonly summary: { readonly violations: readonly CruiseViolation[] }
}

function cruise(): CruiseResult {
  try {
    const stdout = execFileSync(process.execPath, [YARN, 'depcruise', '--output-type', 'json'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    })
    return JSON.parse(stdout) as CruiseResult
  } catch (error) {
    // Exit code diferente de zero e o caso NORMAL aqui: as sondas violam.
    const stdout = (error as { stdout?: string }).stdout
    if (stdout === undefined) throw error
    return JSON.parse(stdout) as CruiseResult
  }
}

interface Probe {
  readonly rule: string
  readonly file: string
  readonly source: string
}

const PROBES: readonly Probe[] = [
  {
    rule: 'ui-agenda-not-to-ui-exames',
    file: 'shared/ui-agenda/__depcruise_probe__.ts',
    source: "export { EXAMES_BUILD_MARKER } from '../ui-exames/build-marker.ts'\n",
  },
  {
    rule: 'ui-exames-not-to-ui-agenda',
    file: 'shared/ui-exames/__depcruise_probe__.ts',
    source: "export { AgendaApp } from '../ui-agenda/AgendaApp.tsx'\n",
  },
  {
    rule: 'shared-ui-not-to-forms',
    file: 'shared/contracts/__depcruise_probe__.ts',
    source: "export { ensureBus } from '../../02-js-functions/bus.ts'\n",
  },
  {
    rule: 'mfe-agenda-not-to-mfe-exames',
    file: '02-js-functions/mfe-agenda/__depcruise_probe__.ts',
    source: "export * from '../mfe-exames/entry.ts'\n",
  },
  {
    rule: 'mfe-exames-not-to-mfe-agenda',
    file: '02-js-functions/mfe-exames/__depcruise_probe__.ts',
    source: "export * from '../mfe-agenda/entry.ts'\n",
  },
  {
    rule: 'mfe-not-to-shell',
    file: '01-build-time/mfe-exames/__depcruise_probe__.ts',
    source: "export * from '../shell/contract-guard.ts'\n",
  },
]

function removeProbes(): void {
  for (const probe of PROBES) {
    const path = resolve(REPO_ROOT, probe.file)
    if (existsSync(path)) rmSync(path)
  }
}

afterAll(() => {
  removeProbes()
})

describe('dependency rules', () => {
  it('passes on the real tree', () => {
    removeProbes()
    expect(cruise().summary.violations).toEqual([])
  })

  it('goes red for every forbidden rule, on the file that broke it', () => {
    for (const probe of PROBES) {
      writeFileSync(resolve(REPO_ROOT, probe.file), probe.source, 'utf8')
    }
    try {
      const violations = cruise().summary.violations
      for (const probe of PROBES) {
        const match = violations.find(
          (violation) => violation.rule.name === probe.rule && violation.from === probe.file,
        )
        expect(
          match,
          `rule ${probe.rule} did not fire for ${probe.file} — a rule that cannot fire is not a rule`,
        ).toBeDefined()
      }
    } finally {
      removeProbes()
    }
  })

  it('keeps every forbidden rule covered by a probe', () => {
    // Se alguem acrescentar uma regra ao `.dependency-cruiser.cjs` sem
    // acrescentar a sonda, este teste e o que avisa — em vez de a regra nova
    // ficar verde para sempre sem nunca ter sido exercitada.
    const config = readFileSync(resolve(REPO_ROOT, '.dependency-cruiser.cjs'), 'utf8')
    const declared = [...config.matchAll(/^\s*name: '([^']+)'/gm)].map((match) => match[1])
    const covered = new Set<string>([...PROBES.map((probe) => probe.rule), 'no-circular'])
    expect([...declared].sort()).toEqual([...covered].sort())
  })
})
