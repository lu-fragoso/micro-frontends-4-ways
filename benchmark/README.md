# Medição — bytes entregues e o teste binário da §5.3

**Conclusão, em três linhas.** Sobre um monólito que faz exatamente a mesma
coisa, a integração em tempo de build custa **+867 bytes gzip** e a integração
por funções JavaScript custa **+2 681 bytes gzip** — as duas são ruído perto
dos **94 862 bytes gzip** do piso. O que separa as duas formas não é o
tamanho: é que uma passa no teste binário da §5.3 e a outra não, e a que passa
precisa de **2 comandos** contra **7** da que não passa.

Tudo aqui sai de artefato **construído e servido estaticamente**. Nada sai de
`vite dev` — o dev server não minifica, não faz code splitting e serve módulos
soltos, então nem os bytes nem o comportamento de carregamento seriam os que um
usuário encontra.

## Onde está cada número

| Afirmação | Caminho em `results.json` |
|---|---|
| Bytes entregues por forma | `forms[].builds.bundled.totalRawBytes` / `totalGzipBytes` |
| O custo da arquitetura | `forms[].builds.bundled.deltaOverMonolithGzip` |
| Cópias de framework no emitido | `forms[].builds.bundled.frameworkCopies` |
| Módulos duplicados entre artefatos | `forms[].builds.bundled.duplicatedModules` |
| Deploy independente (sim/não) | `forms[].binaryTest.reflectsWithoutShellRebuild` |
| Os comandos que foram necessários | `forms[].binaryTest.stepsUntilMarkerVisible` |
| CORS na origem do micro frontend | `forms[].crossOrigin.corsHeadersServed` |

## Método — bytes

**Mede o que é servido.** A varredura é sobre `.deploy/<forma>/`, e só sobre os
papéis marcados `delivered` em `tools/forms.ts`. No `01-build-time` os dois
micro frontends são construídos e publicados, mas **nenhum dos dois é entregue
ao navegador**: eles entraram no bundle do shell em tempo de build. Somá-los
contaria o mesmo código duas vezes e inflaria a forma justamente na métrica em
que ela ganha.

**Gzip arquivo a arquivo, nível 9, gravado em `environment.gzipLevel`.** Um
número de gzip sem nível declarado não é reproduzível. A compressão é por
arquivo porque é assim que cada um viaja; comprimir a concatenação mediria algo
que ninguém baixa — e a diferença importa, porque duplicação entre arquivos
separados **não** some no gzip e duplicação dentro do mesmo arquivo some em
grande parte.

**Framework e duplicação vêm do grafo de módulos do que foi emitido**, capturado
por um plugin de build em `shared/build/vite.base.ts` e gravado fora de `dist/`
(dentro, ele entraria na própria contagem de bytes). Nunca do `node_modules`: o
hoisting faz parecer que há uma cópia quando pode haver duas nos bundles
emitidos, e é o emitido que o usuário baixa.

## Os números

| Forma | Arquivos | Bruto | Gzip | Δ gzip sobre o monólito |
|---|---:|---:|---:|---:|
| `00-monolito` | 3 | 292 376 | 94 862 | 0 |
| `01-build-time` | 3 | 295 409 | 95 729 | **+867** |
| `02-js-functions` | 7 | 297 590 | 97 543 | **+2 681** |

| Forma | Deploy independente | Comandos até o marcador aparecer | Artefato do shell mudou? |
|---|---|---:|---|
| `00-monolito` | não | 2 | sim |
| `01-build-time` | **não** | **7** | sim |
| `02-js-functions` | **sim** | **2** | não |

## As ressalvas, cada uma com o número que ela qualifica

**1. A interface é idêntica nas três formas por construção, e por isso o
`totalGzipBytes` sozinho não diz nada.** Os três artefatos montam o mesmo React
e o mesmo Vue, nas mesmas versões, sob um `yarn.lock` só. O piso cancela o peso
dos frameworks: `94 862` dos `97 543` bytes gzip do `02-js-functions` são a
aplicação, não a arquitetura. O número honesto é `deltaOverMonolithGzip`, e ele
é **+867** e **+2 681**.

**2. `frameworkCopies` dá 1 React e 1 Vue nas três formas, e isso é um
não-achado declarado.** A métrica existe para apanhar duas cópias do mesmo
framework em bundles diferentes. Aqui ela nunca pode disparar: `mfe-agenda` é
React e `mfe-exames` é Vue, então não há framework presente em dois artefatos.
Responder à pergunta "quanto custa duplicar uma dependência compartilhada"
exigiria dois micro frontends no **mesmo** framework, e este repositório não
tem isso. Publicar `1` e chamar de resultado seria publicar o campo e não a
medição.

**3. A duplicação que este repositório consegue medir é de outro tipo, e ela
existe: `02-js-functions` emite 3 módulos em mais de um artefato,
10 898 bytes renderizados** — `shared/mock-data/seed.ts`,
`shared/contracts/events.ts` e `02-js-functions/bus.ts`. O `01-build-time` emite
**0**, porque tem um bundler só e ele enxerga tudo. É a mesma propriedade que
faz essa forma compartilhar framework de graça, vista pelo outro lado.

**4. `frameworkRenderedBytes` é comprimento renderizado, antes da
minificação — e varia com o formato de saída.** React dá `561 479` no monólito
e `572 596` no `02-js-functions` para exatamente o mesmo React: a diferença é o
envelope IIFE da build de biblioteca, não código a mais. O campo serve para
separar o peso do framework do peso da fiação, não para comparar formas entre
si. E comparar `frameworkRenderedBytes.react` com `.vue` é comparar React com
Vue, que não é a pergunta deste repositório.

**5. Nenhuma linha é indexada por micro frontend, e isso é estrutural.** Não
existe `mfe-agenda: X bytes` em lugar nenhum do `results.json`; existe
`deliveredRoles`, que é uma lista de nomes sem número associado. Quem quiser
React contra Vue não encontra o número aqui, de propósito — `measure.spec.ts`
varre a árvore de `builds` e falha se algum valor numérico aparecer sob um
caminho que mencione `agenda` ou `exames`.

**6. O teste binário prova que nenhum artefato do shell precisou mudar. Ele não
prova deploy independente em produção.** Faltam três coisas, e nenhuma delas é
pequena: não há invalidação de CDN nem cache de navegador no caminho (o
`entry.js` do `02-js-functions` é servido `no-cache` porque o nome é estável, e
isso é um round-trip por carga de página que este setup não mede); não há
compatibilidade de contrato ao longo do tempo — um `mfe-exames` que mude a forma
de `MfeProps` quebra o shell sem rebuild nenhum, e o script não enxerga isso; e
o `01-build-time` usa tarball local em vez de registry.

**7. O tarball local é generoso com o `01-build-time`, não severo.** Verificado:
com `file:`, o Yarn re-instala quando os **bytes** do tarball mudam, mesmo sob a
mesma versão — um registry de verdade serviria o `1.0.0` em cache e a mudança
não chegaria. Além disso, com faixa semver (`^1.0.0`) o passo de editar o
`package.json` do shell desapareceria: a lista de `stepsUntilMarkerVisible`
cairia de **7** para **6**. A resposta do booleano continuaria `false` — mudaria
o tamanho da lista, não o veredito.

**8. `corsHeadersServed: false` e a forma funciona assim mesmo.** Medido: a
origem `http://localhost:8022` não serve nenhum `Access-Control-Allow-Origin`, e
os dois `<script src>` de outra origem carregam. Script clássico não é
requisição CORS. O custo operacional de CORS que a literatura atribui a esta
forma só aparece quando se troca `<script>` por `fetch`, `import()` ou
`crossorigin` — e aí ele é real. Dizer "esta forma exige CORS" sem medir teria
sido afirmação errada sobrevivendo na prosa.

**9. Chromium apenas.** Nenhum outro navegador foi testado. Import maps, shadow
DOM e `postMessage` têm histórico de divergência fora do Chromium, e esse eixo
fica inteiro por cobrir.

**10. `dependency-cruiser` não lê `.vue`.** As regras de acoplamento cobrem
`.ts` e `.tsx`. Uma violação escrita dentro do `<script setup>` de um SFC
passaria. Por isso a lógica do `ExamesApp.vue` mora em `shared/mock-data/seed.ts`
e o SFC é template mais ligação — mas a limitação é da ferramenta e está dita.

## Como reproduzir

```bash
yarn install --immutable
yarn build            # typecheck + as tres construcoes + deploy
yarn test             # unitarios, pinos de bytes e as falhas construidas
yarn test:e2e         # a barra funcional, contra os artefatos servidos
yarn binary-test      # a §5.3, com mutacao sentinela e restauracao da arvore
yarn benchmark        # escreve benchmark/results.json
git diff --exit-code benchmark/results.json
```

**Reproduza com Node 24.** `environment.node` grava só a *major* (`"v24"`, nunca
`"v24.21.0"`), de propósito: um bump de patch não muda bytes de bundle e não
deveria derrubar o guarda de CI. Um bump de **minor** do Vite, do React ou do
Vue muda — e deve mesmo derrubar, porque o número publicado mudou.
