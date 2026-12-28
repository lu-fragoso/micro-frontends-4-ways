// Arquitetura verificada por ferramenta existe; o resto e intencao.
//
// As regras abaixo quebram o build. Elas sao a parte MEDIDA do checklist de
// independencia: "nao assume responsabilidade de outro micro frontend" vira um
// grafo de importacoes com proibicao explicita, e nao uma linha de checklist
// marcada no olho.
//
// Cada regra tem a propria falha construida em `tools/dependency-rules.spec.ts`:
// uma sonda que a viola de proposito, e a confirmacao de que a regra fica
// vermelha. Uma regra que nunca poderia disparar ja apareceu neste portfolio, e
// passou despercebida porque o verde parecia o mesmo.

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'ui-agenda-not-to-ui-exames',
      comment:
        'As duas interfaces canonicas sao independentes uma da outra. Se uma importasse da outra, o fatiamento por capacidade de negocio seria so o nome da pasta.',
      severity: 'error',
      from: { path: '^shared/ui-agenda/' },
      to: { path: '^shared/ui-exames/' },
    },
    {
      name: 'ui-exames-not-to-ui-agenda',
      comment: 'A direcao oposta da mesma regra.',
      severity: 'error',
      from: { path: '^shared/ui-exames/' },
      to: { path: '^shared/ui-agenda/' },
    },
    {
      name: 'shared-ui-not-to-forms',
      comment:
        'A interface canonica nao sabe que micro frontends existem. Se ela importasse de uma forma de integracao, deixaria de ser variavel de controle.',
      severity: 'error',
      from: { path: '^shared/(ui-agenda|ui-exames|contracts|mock-data)/' },
      to: { path: '^(00-monolito|01-build-time|02-js-functions)/' },
    },
    {
      name: 'mfe-agenda-not-to-mfe-exames',
      comment:
        'Nenhum micro frontend assume responsabilidade do outro. Criterio `measured` do checklist de independencia.',
      severity: 'error',
      from: { path: '^(01-build-time|02-js-functions)/mfe-agenda/' },
      to: { path: '^(01-build-time|02-js-functions)/mfe-exames/' },
    },
    {
      name: 'mfe-exames-not-to-mfe-agenda',
      comment: 'A direcao oposta da mesma regra.',
      severity: 'error',
      from: { path: '^(01-build-time|02-js-functions)/mfe-exames/' },
      to: { path: '^(01-build-time|02-js-functions)/mfe-agenda/' },
    },
    {
      name: 'mfe-not-to-shell',
      comment:
        'Um micro frontend que importa do shell nao tem base de codigo independente: ele deixa de construir com o shell ausente.',
      severity: 'error',
      from: { path: '^(01-build-time|02-js-functions)/mfe-(agenda|exames)/' },
      to: { path: '^(01-build-time|02-js-functions)/shell/' },
    },
    {
      name: 'no-circular',
      comment: 'Ciclo de importacao e acoplamento que nenhuma das regras acima nomeia.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: {
      path: '(^|/)(dist|node_modules)/|^\\.(deploy|build-meta|tmp|yarn)/',
    },
    tsConfig: { fileName: 'tsconfig.json' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.vue', '.css'],
    },
  },
}
