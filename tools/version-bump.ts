// Bump de versao de um pacote de tempo de build, e a atualizacao da
// dependencia correspondente no shell.
//
// Existe como COMANDO, e nao como funcao chamada de dentro do teste binario,
// porque `forms[].binaryTest.stepsUntilMarkerVisible` grava a lista literal de
// comandos que foram necessarios entre a mutacao e o marcador aparecendo na
// tela. Uma lista de passos que ninguem executou seria prosa com cara de
// medicao — exatamente o modo de falha que este portfolio ja publicou duas
// vezes.
//
// Num registry de verdade com faixa semver (`^1.0.0`), o passo de editar o
// `package.json` do shell desapareceria: um `yarn install` apanharia o 1.0.1
// sozinho. Os passos de reinstalar, reconstruir e republicar o shell
// permaneceriam, e a resposta do teste binario continuaria sendo `nao` — muda
// o tamanho da lista, nao o booleano.

import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { REPO_ROOT } from './forms.ts'

interface PackageJson {
  version: string
  dependencies?: Record<string, string>
  [key: string]: unknown
}

export function bumpBuildTimePackage(packageName: string, version: string): void {
  const packagePath = resolve(REPO_ROOT, '01-build-time', packageName, 'package.json')
  const pkg = JSON.parse(readFileSync(packagePath, 'utf8')) as PackageJson
  pkg.version = version
  writeFileSync(packagePath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8')

  const shellPath = resolve(REPO_ROOT, '01-build-time/shell/package.json')
  const shell = JSON.parse(readFileSync(shellPath, 'utf8')) as PackageJson
  if (shell.dependencies === undefined || !(packageName in shell.dependencies)) {
    throw new Error(`the build-time shell does not depend on ${packageName}`)
  }
  shell.dependencies[packageName] = `file:../registry/${packageName}-${version}.tgz`
  writeFileSync(shellPath, `${JSON.stringify(shell, null, 2)}\n`, 'utf8')
}

if (import.meta.filename === process.argv[1]) {
  const argv = process.argv.slice(2)
  const packageName = argv[argv.indexOf('--package') + 1]
  const version = argv[argv.indexOf('--version') + 1]
  if (packageName === undefined || version === undefined) {
    throw new Error('usage: node tools/version-bump.ts --package <name> --version <semver>')
  }
  bumpBuildTimePackage(packageName, version)
  process.stdout.write(`bumped ${packageName} to ${version}\n`)
}
