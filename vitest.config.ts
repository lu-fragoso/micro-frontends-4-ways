import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

// Os specs do Playwright usam a extensao `.pw.ts` para que o Vitest nunca os
// colete: eles precisam de artefato construido e servido, e nao de jsdom.
export default defineConfig({
  plugins: [react(), vue()],
  resolve: {
    alias: {
      '@shared': resolve(import.meta.dirname, 'shared'),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['**/*.spec.ts', '**/*.spec.tsx'],
    exclude: ['**/node_modules/**', '**/dist/**', '.deploy/**', '.tmp/**'],
  },
})
