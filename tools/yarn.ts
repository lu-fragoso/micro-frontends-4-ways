// Chamadas ao Yarn 4, sempre pelo release vendorizado em `.yarn/releases`.
//
// Nunca `npm`, nunca `npx`: o `npx playwright install` e reflexo de dedo e
// entra sem ninguem reparar. Rodar o `.cjs` por `node` tambem evita o shim
// `.cmd` do Windows e qualquer dependencia de PATH.

import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { REPO_ROOT } from './forms.ts'

function yarnReleasePath(): string {
  const yarnrc = readFileSync(resolve(REPO_ROOT, '.yarnrc.yml'), 'utf8')
  const match = /^yarnPath:\s*(\S+)\s*$/m.exec(yarnrc)
  if (match?.[1] === undefined) {
    throw new Error('.yarnrc.yml has no yarnPath — the Yarn release must be vendored')
  }
  return resolve(REPO_ROOT, match[1])
}

export function runYarn(args: readonly string[], options: { quiet?: boolean } = {}): void {
  const result = spawnSync(process.execPath, [yarnReleasePath(), ...args], {
    cwd: REPO_ROOT,
    stdio: options.quiet === true ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    encoding: 'utf8',
  })
  if (result.status !== 0) {
    const detail = options.quiet === true ? `\n${result.stdout ?? ''}${result.stderr ?? ''}` : ''
    throw new Error(`yarn ${args.join(' ')} failed with status ${String(result.status)}${detail}`)
  }
}
