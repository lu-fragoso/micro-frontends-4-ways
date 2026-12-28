// O marcador de build do `mfe-exames`.
//
// Unico proposito: ser a mutacao sentinela do teste binario da §5.3. O script
// `benchmark/binary-test/run.ts` troca 'v1' por 'v2', reconstroi SO o
// `mfe-exames`, faz deploy SO dele e pergunta ao navegador qual valor a pagina
// composta esta mostrando. O valor e renderizado em `data-build-marker` pelo
// `ExamesApp.vue`.
//
// A troca e feita pelo script, nunca a mao, e o script restaura 'v1' no fim —
// com asercao de `git status --porcelain` vazio, porque um benchmark que deixa
// residuo quebra o guarda de determinismo do benchmark seguinte.
export const EXAMES_BUILD_MARKER = 'v1'
