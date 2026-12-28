// Servidor estatico das tres formas — uma porta por origem.
//
// Serve `.deploy/`, isto e, o artefato CONSTRUIDO. Nada neste repositorio e
// medido ou asserido a partir de `vite dev`: o dev server nao minifica, nao faz
// code splitting e serve modulos soltos, entao nem os bytes nem o
// comportamento de carregamento seriam os mesmos que um usuario encontra.
//
// Tres decisoes de cabecalho, e as tres sao conteudo e nao infraestrutura:
//
// 1. Arquivo com hash de conteudo no nome -> `immutable`. Arquivo de nome
//    estavel (`entry.js`) -> `no-cache`, porque uma URL que nao muda precisa
//    ser revalidada ou o usuario fica preso na versao antiga. E o troco que a
//    integracao em runtime paga pela independencia de deploy.
// 2. Nenhum cabecalho CORS, em nenhuma origem. Script classico de outra origem
//    nao e requisicao CORS, e esta forma carrega assim mesmo. O custo
//    operacional de CORS so aparece quando se troca `<script>` por `fetch`,
//    `import()` ou `crossorigin` — e isso esta no README como ressalva, nao
//    como linha de infraestrutura escondida.
// 3. 404 com corpo de texto nas portas vazias de proposito.

import { createHash } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { FORMS, FORM_IDS, type FormId } from './forms.ts'

const MIME: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.map': 'application/json; charset=utf-8',
}

/** Nomes do tipo `index-BowK-jGB.js`: o hash de conteudo esta no nome. */
const CONTENT_HASHED = /-[A-Za-z0-9_-]{8,}\.(?:js|css)$/

function resolveFile(rootDir: string, urlPath: string): string | null {
  const decoded = decodeURIComponent(urlPath.split('?')[0] ?? '/')
  const relative = normalize(decoded).replace(/^[/\\]+/, '')
  if (relative.split(/[/\\]/).includes('..')) return null
  const candidate = resolve(rootDir, relative)
  if (candidate !== rootDir && !candidate.startsWith(rootDir + sep)) return null
  if (existsSync(candidate) && statSync(candidate).isDirectory()) {
    const index = join(candidate, 'index.html')
    return existsSync(index) ? index : null
  }
  return existsSync(candidate) ? candidate : null
}

function startOne(port: number, rootDir: string): Promise<Server> {
  const server = createServer((request, response) => {
    const file = resolveFile(rootDir, request.url ?? '/')
    if (file === null) {
      response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
      response.end(`404 not found: ${request.url ?? '/'}\n`)
      return
    }
    const body = readFileSync(file)
    const etag = `"${createHash('sha256').update(body).digest('hex').slice(0, 32)}"`
    const cacheControl = CONTENT_HASHED.test(file)
      ? 'public, max-age=31536000, immutable'
      : 'no-cache'
    if (request.headers['if-none-match'] === etag) {
      response.writeHead(304, { etag, 'cache-control': cacheControl })
      response.end()
      return
    }
    response.writeHead(200, {
      'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'content-length': String(body.byteLength),
      etag,
      'cache-control': cacheControl,
    })
    response.end(body)
  })
  return new Promise((fulfil, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => {
      fulfil(server)
    })
  })
}

export interface ServerHandle {
  close(): Promise<void>
}

export async function startServers(forms: readonly FormId[] = FORM_IDS): Promise<ServerHandle> {
  const servers: Server[] = []
  for (const id of forms) {
    for (const binding of FORMS[id].ports) {
      servers.push(await startOne(binding.port, binding.servedDir))
    }
  }
  return {
    async close() {
      await Promise.all(
        servers.map(
          (server) =>
            new Promise<void>((fulfil) => {
              server.close(() => {
                fulfil()
              })
            }),
        ),
      )
    },
  }
}

if (import.meta.filename === process.argv[1]) {
  await startServers()
  for (const id of FORM_IDS) {
    for (const binding of FORMS[id].ports) {
      const note = binding.deliberatelyEmpty ? '  (vazia de proposito — 404 esperado)' : ''
      process.stdout.write(
        `http://localhost:${String(binding.port)}  ${id}/${binding.role}${note}\n`,
      )
    }
  }
  process.stdout.write('\nserving built artifacts from .deploy/ — ctrl+c to stop\n')
}
