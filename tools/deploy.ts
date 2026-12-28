// Deploy = copiar o artefato construido de UM papel para a area servida DELE.
//
// A granularidade importa: o teste binario da §5.3 precisa poder fazer deploy
// so do `mfe-exames`, sem encostar no artefato do shell. Se o deploy so
// soubesse copiar tudo de uma vez, o teste nao teria como perguntar o que
// pergunta, e qualquer resposta `true` seria suspeita de ter reservido o shell
// junto.

import { cpSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { FORMS, FORM_IDS, REPO_ROOT, buildTarget, type FormId, type Role } from './forms.ts'

export function listFilesRecursive(dir: string): string[] {
  let entries: string[]
  try {
    entries = readdirSync(dir)
  } catch {
    return []
  }
  const files: string[] = []
  for (const entry of entries) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) files.push(...listFilesRecursive(full))
    else files.push(full)
  }
  return files.sort()
}

export function deployTarget(form: FormId, role: Role): void {
  const target = buildTarget(form, role)
  const from = resolve(REPO_ROOT, target.dist)
  rmSync(target.deployDir, { recursive: true, force: true })
  mkdirSync(target.deployDir, { recursive: true })
  cpSync(from, target.deployDir, { recursive: true })
}

export function deployForm(form: FormId): void {
  for (const target of FORMS[form].targets) deployTarget(form, target.role)

  // As portas vazias de proposito. O diretorio existe para que o servidor
  // responda 404 em vez de recusar conexao: um 404 e a resposta de um host que
  // esta no ar e nao tem o arquivo — exatamente o que acontece com um micro
  // frontend que foi embutido no shell em tempo de build.
  for (const binding of FORMS[form].ports) {
    if (!binding.deliberatelyEmpty) continue
    mkdirSync(binding.servedDir, { recursive: true })
    const stray = listFilesRecursive(binding.servedDir)
    if (stray.length > 0) {
      throw new Error(
        `port ${String(binding.port)} of ${form} must stay empty on purpose, but it serves ${String(stray.length)} file(s): ${stray.join(', ')}`,
      )
    }
  }
}

if (import.meta.filename === process.argv[1]) {
  const argv = process.argv.slice(2)
  const formIndex = argv.indexOf('--form')
  const roleIndex = argv.indexOf('--target')
  if (argv.includes('--all')) {
    for (const id of FORM_IDS) deployForm(id)
    process.stdout.write(`deployed ${String(FORM_IDS.length)} forms to .deploy/\n`)
  } else if (formIndex !== -1 && roleIndex !== -1) {
    deployTarget(argv[formIndex + 1] as FormId, argv[roleIndex + 1] as Role)
    process.stdout.write(`deployed ${String(argv[formIndex + 1])}/${String(argv[roleIndex + 1])}\n`)
  } else if (formIndex !== -1) {
    deployForm(argv[formIndex + 1] as FormId)
    process.stdout.write(`deployed ${String(argv[formIndex + 1])}\n`)
  } else {
    throw new Error('usage: node tools/deploy.ts --all | --form <id> [--target <role>]')
  }
}
