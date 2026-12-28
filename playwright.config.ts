import { defineConfig, devices } from '@playwright/test'

// Chromium apenas, headless, sem rede externa. Nenhum outro navegador e
// testado neste repositorio — shadow DOM, import maps e `postMessage` tem
// historico de divergencia fora do Chromium, e esse eixo fica declaradamente
// por cobrir (esta no README).
//
// `webServer` sobe `tools/serve.ts`, que serve os artefatos CONSTRUIDOS a
// partir de `.deploy/`. Nada aqui toca `vite dev`: o dev server nao minifica,
// nao faz code splitting e serve modulos soltos, entao nenhuma asercao de
// pagina sairia comparavel com os bytes medidos.
export default defineConfig({
  testDir: './benchmark',
  testMatch: '**/*.pw.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    ...devices['Desktop Chrome'],
    headless: true,
    baseURL: 'http://localhost:8000',
  },
  webServer: {
    command: 'yarn serve',
    url: 'http://localhost:8000/',
    reuseExistingServer: true,
    stdout: 'ignore',
    stderr: 'pipe',
  },
})
