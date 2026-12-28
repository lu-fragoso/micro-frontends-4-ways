// O `vue-tsc` foi descartado: o ferramental de checagem de template do Vue nao
// acompanha a major 7 do TypeScript, e a regra deste portfolio e resolver sem o
// pacote em vez de rebaixar o compilador. Sem ele, o template do SFC NAO e
// verificado estaticamente — a compensacao e o teste de render em
// shared/ui-exames/ExamesApp.spec.ts, que pega erro de template em runtime.
// Esta limitacao esta declarada no README.
declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>
  export default component
}

declare module '*.css' {
  const css: string
  export default css
}
