# micro-frontends-4-ways — Implementation Plan

> **Para executores agênticos:** SUB-SKILL OBRIGATÓRIA — use `superpowers:subagent-driven-development` (recomendado) ou `superpowers:executing-plans` para implementar tarefa a tarefa. Os passos usam checkbox (`- [ ]`) para rastreamento.

**Goal:** Pôr as cinco formas de integrar micro frontends rodando lado a lado sobre a **mesma** interface, e transformar o teste binário da §5.3 — *"altero o `mfe-exames` e faço deploy só dele; o shell reflete a mudança sem rebuild?"* — de afirmação em script com saída versionada. O repositório termina com um número para cada linha da tabela de medições da §5.6 e uma ressalva quantificada para cada número.

**Architecture:** Um workspace Yarn 4 com seis artefatos construíveis: um monólito de controle (`00-monolito`) e as cinco formas de integração (`01`–`05`). A **interface é escrita uma vez** e mora em `shared/`; cada pasta `0N-*/` contém o shell inteiro e os adaptadores de montagem dos dois micro frontends, e nada mais. O que é duplicado é o que está sob comparação (a fiação da integração); o que é compartilhado é a variável de controle (a UI, os dados, a configuração de build). Todas as seis saem do mesmo bundler, com a mesma configuração base, e são servidas por nginx em origens distintas.

**Tech Stack:** TypeScript · React (`mfe-agenda`) · Vue (`mfe-exames`) · Vite · Vitest · Playwright · nginx · dependency-cruiser · Yarn 4 (`nodeLinker: node-modules`)

**Versões RESOLVIDAS e verificadas (25/12/2026).** A tabela de colisões previstas abaixo continua valendo como histórico, mas **nenhuma das três se materializou**. O conjunto instalado e testado com build real:

| Pacote | Versão |
|---|---|
| `typescript` | **7.1.2** — a mesma do `api-styles-lab`, **sem rebaixar** |
| `vite` | 8.4.6 |
| `vitest` | 5.1.2 |
| `react` / `react-dom` | 19.3.1 |
| `vue` | 3.5.48 |
| `@vitejs/plugin-react` | 6.4.0 |
| `@vitejs/plugin-vue` | 6.1.2 |

`yarn install` não emite **nenhum** aviso de peer dependency. Verificado com build de verdade, não com inspeção de faixas: um `.tsx` de React e um `.vue` de Vue, no mesmo projeto, construídos juntos pelo Vite — 22 módulos, 281 kB (92 kB gzip), saída limpa.

**Dois detalhes que custariam uma rodada se descobertos depois:**
1. O `vite.config.ts` avisa que `configLoader: 'native'` não suporta ESM carregado como CommonJS. Pôr `"type": "module"` no `package.json` mais próximo resolve, e é o que se deve fazer — não suprimir o aviso.
2. `yarn init -2` **não** materializa o release em `.yarn/releases`; ele fica no cache global e o `yarnPath` não é escrito. Copiar o `.cjs` do `api-styles-lab` e escrever o `yarnPath` à mão é o caminho, e é o que mantém o repositório reprodutível sem corepack na máquina.

**Versões — a previsão original, mantida como registro.** O plano do GraphQL pôde abrir com uma tabela de versões verificadas porque o autor instalou e rodou antes de escrever. Aqui não houve instalação: este documento foi escrito sem tocar no repositório. **O primeiro passo da Task 1 é resolver o conjunto consistente e preencher esta tabela**, no mesmo formato. As colisões previsíveis, para não serem descobertas no meio de uma tarefa:

| Onde | O que esperar |
|---|---|
| `vue-tsc` / `@vue/language-core` × TypeScript | O `api-styles-lab` roda TS **7.1.2**. O ferramental de checagem de template do Vue historicamente declara faixas estreitas de `typescript` e costuma recusar majors novas. **Rota de saída, igual à do `@swc-node/register`: resolver sem o pacote, nunca rebaixar o TypeScript.** Sem `vue-tsc`, o template do SFC deixa de ser type-checked estaticamente — e a compensação é um teste de render com Vue Test Utils, que pega o mesmo erro em runtime. Se essa troca for feita, ela é uma **limitação declarada no README**, não um detalhe de ferramenta. |
| Plugin de Module Federation × major do Vite | Existem dois candidatos vivos — `@module-federation/vite` (do time do Module Federation) e `@originjs/vite-plugin-federation`. Os dois seguem a major do Vite com atraso. Verificar com um remoto mínimo **antes** de escrever a Task 5 inteira. |
| `@vitejs/plugin-react` × major do React | Faixa de peer costuma ir atrás da major do React. Verificar junto com o resto, não depois. |

**Spec:** `C:\Users\Lucas\Documents\Arquitetura-Dev\docs\2026-12-21-portfolio-arquitetura-design.md` (**§5** — este plano trata a §5 inteira como documento de requisitos; §2 fornece as decisões transversais)

**Planos anteriores (outro repositório, mesma disciplina de medição):**
- `2026-12-21-api-styles-lab-fundacao-rest.md` — domínio e seed compartilhados como controle metodológico. Na `main`.
- `2026-12-22-api-styles-lab-grpc.md` — primeira medição versionada (payload), cinco ressalvas quantificadas.
- `2026-12-22-api-styles-lab-graphql.md` — segunda medição, publicando o custo (N+1) junto com o ganho.
- `2026-12-24-api-styles-lab-websocket.md` — "O problema do tempo": como medir algo temporal sem quebrar o guarda de determinismo.

**Estado de partida:** o repositório tem `README.md` e `.gitignore`. Nenhum código. Público desde 22/12/2026, declarando "planejamento — ainda sem implementação".

---

## Global Constraints

- **Gerenciador de pacotes:** Yarn 4 (Berry), `nodeLinker: node-modules`, `yarn.lock` versionado. **NUNCA `npm install`, nunca `npx`.** O `npx playwright install` é reflexo de dedo e entra sem ninguém reparar — é `yarn playwright install`. O CI falha se um `package-lock.json` aparecer no diff.
- **Commits:** executados **pelo assistente** (§2.8). Conventional Commits, em inglês, **sem rodapé `Co-Authored-By`**. A autoria é do autor, pela identidade configurada no git.
- **Idioma (§2.6):** identificadores, nomes de arquivo, nomes de componente, nomes de custom element, nomes de evento, chaves de `results.json`, descrições de teste e mensagens de erro em **inglês**; comentários de código, README, ADRs e `docs/` em **português**.
- **Determinismo:** proibido `Math.random()`, `Date.now()` e `new Date()` sem argumento no seed, na UI e na medição. **Duas execuções do benchmark produzem `results.json` byte a byte idêntico**, com guarda `git diff --exit-code` no CI. A exceção — o Lighthouse — tem tratamento próprio na seção "O problema do número que não repete", e a exceção é *declarada e isolada*, não tolerada em silêncio.
- **Bundler único:** Vite em todas as seis construções. Trocar de bundler em uma forma contamina a comparação de bytes com a diferença entre runtimes de bundler e minificadores. Se o Module Federation forçar Webpack (ver Task 5), o delta do bundler tem de ser **medido e subtraído**, não ignorado.
- **Nada de `vite dev` em medição ou em teste de aceitação.** O dev server não minifica, não faz code splitting e serve módulos soltos. Todo número e toda asserção de página saem do artefato **construído e servido por nginx**.
- **Um evento, uma direção, nenhum store.** Ver "A interpretação da §5.7" abaixo.
- **Portas:** faixa 8000, para não colidir com o `api-styles-lab` (3000–3030). Cada forma recebe três portas — shell, agenda, exames — porque origem distinta é parte do que se mede.

  | Forma | Shell | `mfe-agenda` | `mfe-exames` |
  |---|---|---|---|
  | `00-monolito` | 8000 | — | — |
  | `01-build-time` | 8010 | 8011 | 8012 |
  | `02-js-functions` | 8020 | 8021 | 8022 |
  | `03-web-components` | 8030 | 8031 | 8032 |
  | `04-iframes` | 8040 | 8041 | 8042 |
  | `05-module-federation` | 8050 | 8051 | 8052 |

  No `01-build-time` as portas 8011/8012 existem e ficam **vazias de propósito** — é a demonstração visual de que, nessa forma, o micro frontend não é servido: ele foi embutido no shell no momento do build. Um `curl` nas duas portas devolvendo 404 é um artefato de prova, e entra no README.
- **Fim de linha:** LF, garantido por `.gitattributes` desde o primeiro commit. Bytes de bundle variam com CRLF, e o guarda de determinismo morreria em máquina Windows sem isso.
- **Diretório de trabalho:** `C:\Users\Lucas\Documents\Arquitetura-Dev\micro-frontends-4-ways`
- **Branch:** `main` na Task 1 (repositório vazio, sem base de onde sair); a partir da Task 2, uma branch por task (`feature/monolito-e-bytes`, `feature/build-time-e-js-functions`, …), mergeada ao fim de cada uma.
- **Persistência e back-end:** nenhum. Mock data estático em `shared/` (§5.7).
- **Autenticação:** fora de escopo (§5.7, §8 do spec — endereçada no `hospital-integration`).

---

## Estrutura de arquivos

| Caminho | Responsabilidade |
|---|---|
| `package.json` (raiz) | Workspaces, scripts de build/serve/benchmark de todas as formas |
| `.yarnrc.yml` | `nodeLinker: node-modules` |
| `.dependency-cruiser.js` | As regras de acoplamento como build-breaker (§5.6 → "baixo acoplamento") |
| `shared/tokens/tokens.css` | Design tokens — custom properties, idênticas nas seis formas |
| `shared/tokens/hostile.css` | **A folha de estilo hostil.** Carregada pelo `mfe-agenda` em todas as formas; é o reagente do teste de vazamento |
| `shared/mock-data/seed.ts` | Consultas e exames determinísticos. Sem relógio, sem aleatório |
| `shared/contracts/mount.ts` | `MountFn`, `UnmountFn`, `MfeProps` — o contrato que todo adaptador implementa |
| `shared/contracts/events.ts` | `PatientSelected` — o único evento que atravessa micro frontends |
| `shared/contracts/crash.ts` | Os três gatilhos de falha (`module-eval`, `render`, `async`), acionados por query string |
| `shared/ui-agenda/` | **React.** A agenda inteira: componentes, estado local, estilos. Sem `mount`, sem `window`, sem custom element |
| `shared/ui-exames/` | **Vue.** A lista e o detalhe de exames. Mesma regra |
| `shared/build/vite.base.ts` | A configuração base. `target`, `minify`, `sourcemap`, `cssCodeSplit` fixos para todas |
| `00-monolito/` | Uma aplicação só, com as duas UIs. O piso: o que a arquitetura custa é o que passa daqui |
| `01-build-time/` | `mfe-agenda/`, `mfe-exames/` empacotados com `yarn pack`; `shell/` que os consome como dependência |
| `02-js-functions/` | Cada MFE anexa `window.renderAgenda` / `window.renderExames`; o shell carrega por `<script>` e escolhe pela rota |
| `03-web-components/` | Cada MFE registra `<agenda-micro-frontend>` / `<exames-micro-frontend>` |
| `04-iframes/` | Cada MFE é um documento inteiro; comunicação por `postMessage` |
| `05-module-federation/` | `remoteEntry` por MFE, carregado em runtime pelo shell |
| `benchmark/bundles/` | Bytes, cópias de framework, bytes não-cacheáveis. Determinístico |
| `benchmark/binary-test/` | O teste da §5.3, como script |
| `benchmark/isolation/` | Sondas de CSS e de falha, via Playwright. Determinístico (booleanos e listas) |
| `benchmark/lighthouse/` | TTI. **Amostrado, não determinístico, fora do guarda de CI** |
| `benchmark/results.json` | O artefato versionado único. Todo número publicado tem um caminho aqui |
| `docs/dominio.md` | O portal, as duas capacidades, o glossário, e o contrato de montagem |
| `docs/checklist-independencia.md` | Os seis critérios da disciplina, preenchidos — e marcados como medidos ou como julgamento |
| `docs/adr-001-forma-de-integracao.md` | O veredito, delimitado por contexto |
| `docker-compose.yml` | Sobe as seis formas com um comando |

### Decisão de decomposição — o que é duplicado e o que é compartilhado

O `api-styles-lab` fixou a regra na fundação: o nível 3 do REST **duplica** o controller do nível 2 em vez de estendê-lo, porque quem abre `01-rest/nivel-3/` precisa ver a implementação inteira sem navegar para outra pasta. A mesma regra, aplicada aqui, pede atenção para não ser aplicada ao objeto errado.

**O que está sob comparação são cinco fiações de integração, não cinco aplicações.** O que precisa estar inteiro e visível dentro de `0N-*/` é o shell, o carregador e os dois adaptadores de montagem — e está. O que precisa ser **idêntico** nas seis pastas é a interface que elas montam, pelo mesmo motivo que o `api-styles-lab` mantém domínio e seed em `shared/`: se cada forma tiver a sua própria agenda e a sua própria lista de exames, a medição de bundle mede cinco aplicações diferentes e credita a diferença à abordagem de integração — que é exatamente a armadilha mais provável deste repositório.

Daí a divisão:

- **`shared/ui-agenda/` e `shared/ui-exames/`** — a UI, escrita uma vez. Elas não sabem que micro frontends existem: exportam um componente React e um componente Vue, e nada mais. Nenhum `window`, nenhum `customElements.define`, nenhum `createRoot`.
- **`0N-*/mfe-agenda/entry.ts` e `0N-*/mfe-exames/entry.ts`** — o adaptador. É aqui que a forma de integração aparece, e é aqui que ela difere. São arquivos de 15 a 60 linhas, e um leitor compara os cinco abrindo cinco arquivos pequenos em vez de cinco aplicações inteiras. O comparativo fica *mais* legível assim, não menos.
- **`0N-*/shell/`** — o container inteiro, duplicado de propósito. Nenhuma herança entre shells.

**Isto é um desvio declarado da §5.4**, que descreve `shared/` como "design tokens + mock data". O desvio é da mesma natureza do já registrado na §2.1 (a pasta `medicao/` em vez de `benchmark/` no `clean-vs-ddd`): declarado no README do repositório, com o motivo. O motivo, em uma linha: *o controle metodológico da §4.2 — "se cada implementação tiver sua própria camada de dados, o benchmark mede a camada de dados" — tem aqui um equivalente exato, e a camada equivalente é a UI.*

**`00-monolito/` também não está na §5.4**, e também é adição declarada. A justificativa está no próprio README do repositório, que anuncia uma pergunta anterior à das cinco formas: *"eu preciso mesmo de micro frontends?"*. Essa pergunta não tem resposta sem o artefato que não usa micro frontends. Além disso, o monólito faz dois trabalhos que nenhuma das cinco formas faz:

1. **É o piso de bytes.** "A forma X entrega 210 kB" não é um achado; "a forma X custa +N kB sobre um monólito que faz a mesma coisa" é.
2. **É o controle negativo das sondas de isolamento.** Se a folha de estilo hostil **não** vazar no monólito, a sonda está quebrada — e sem esse controle, cinco "passou" seguidos são indistinguíveis de cinco falsos positivos. Este repositório já viu essa falha em outro lugar: um teste verde que passava porque a condição que ele deveria pegar nunca ocorria.

---

## A interpretação da §5.7 — comunicação não é estado compartilhado

A §5.7 adia "estado compartilhado entre micro frontends" para o `hospital-integration`. A §5.4 descreve `04-iframes/` como "`postMessage`". As duas só são compatíveis se **comunicação** e **estado compartilhado** forem coisas distintas, porque `postMessage` sem nada a comunicar é uma pasta vazia.

A linha que este plano traça, e que precisa estar no README para não ser confundida com escopo escapando:

**Dentro do escopo** — um evento, uma direção, sem resposta: `mfe-agenda` publica `patient-selected` quando o médico escolhe uma consulta; `mfe-exames` escuta e filtra a lista. O payload é `{ patientId: string }`. Não há reply, não há request/response, não há estado retido em lugar nenhum além do estado local de cada MFE.

**Fora do escopo** — qualquer store compartilhado, qualquer estado de sessão ou perfil detido pelo shell (que é literalmente o item adiado, e que a §7.6 do spec endereça no `hospital-integration`), qualquer sincronização bidirecional, qualquer persistência.

Sem esse evento, quatro das cinco formas ficariam indistinguíveis na dimensão mais interessante: é no canal de comunicação que iframes (`postMessage` com `targetOrigin`), web components (`CustomEvent` subindo pela árvore, e parando no shadow boundary se `composed: false`), funções JS (um barramento no `window`, sem tipo em runtime) e Module Federation (um módulo compartilhado de verdade, com tipo) divergem de forma visível. Cortar o evento para respeitar a §5.7 ao pé da letra custaria metade do valor comparativo do repositório e contrariaria a própria §5.4.

---

## O que este plano mede, e por quê

A §5.6 lista cinco métricas. Quatro delas estão hoje publicadas no README do repositório **sem número que as sustente** — a mesma situação em que o `api-styles-lab` estava antes da primeira medição. Este plano produz os números, e produz também os que correm na direção contrária.

| O que é medido | Caminho em `results.json` | Por que importa |
|---|---|---|
| Bytes totais por forma, bruto e gzip | `forms[].builds.*.totalRawBytes` / `totalGzipBytes` | O que o usuário baixa |
| **Delta sobre o monólito** | `forms[].builds.*.deltaOverMonolithGzip` | O número honesto: o que a arquitetura custa, não o que a aplicação pesa |
| Cópias de framework no que foi emitido | `forms[].builds.*.frameworkCopies` | "Custo real de misturar frameworks" (§5.6), medido no bundle e não no `node_modules` |
| Bytes de framework embarcados | `forms[].builds.*.frameworkBytes` | Separa o peso do React/Vue do peso da fiação |
| **Bytes que não podem ser cacheados imutavelmente** | `forms[].builds.*.uncacheableRawBytes` | O preço escondido da independência de deploy. Ver abaixo |
| Deploy independente (sim/não) + passos exigidos | `forms[].binaryTest` | §5.3, o teste binário — o achado mais importante do repositório |
| Vazamento de CSS, por seletor e por herança | `forms[].cssIsolation` | "O estilo global de um vaza no outro?" (§5.6) — como resultado de experimento, não como alegação |
| Isolamento de falha, em três sítios × dois shells | `forms[].faultIsolation` | "Erro em um derruba a página?" (§5.6) — e a descoberta de que a resposta depende do shell, não só da forma |
| TTI mediano e **a dispersão entre execuções** | `benchmark/lighthouse/results.json` | "Quanto o usuário paga pela arquitetura" (§5.6) — com a honestidade de dizer que o número não repete |
| Checklist de independência, 6 critérios | `forms[].checklist` | §5.6, com cada critério marcado como `measured` ou `judgement` |

### Os três controles que mantêm a medição honesta

Esta é a pergunta mais difícil do repositório, e é o equivalente direto do que a §4.2 resolveu no `api-styles-lab` ao fixar domínio e seed. Aqui existem **dois frameworks com pesos de baseline diferentes** e **seis construções**, e há três maneiras distintas de produzir um número errado com cara de rigor. Cada uma tem um controle.

**Controle 1 — O piso.** Todas as seis construções montam a mesma UI e os mesmos dois frameworks, nas mesmas versões, fixadas por um `yarn.lock` único. O `00-monolito` é a mesma UI sem nenhuma máquina de integração. O número publicado em destaque **não** é `totalGzipBytes`; é `deltaOverMonolithGzip`. React e Vue não pesam o mesmo, mas os dois estão presentes nas seis construções, então o piso cancela a diferença em vez de escondê-la. O quanto cada framework pesa sai como dado separado (`frameworkBytes`), para quem quiser a informação — não misturado ao custo da arquitetura.

**Controle 2 — Nunca comparar micro frontend com micro frontend.** `mfe-agenda` é React e `mfe-exames` é Vue, de propósito (§5.2). Qualquer linha que compare os dois entre si está medindo React contra Vue, que não é a pergunta deste repositório. **Regra, e ela é estrutural, não editorial:** o `results.json` não tem nenhuma linha indexada por micro frontend isolado. A unidade de comparação é a forma. Quem quiser React contra Vue não encontra o número aqui, e o README diz isso.

**Controle 3 — Duas configurações, porque "compartilhar o framework" é um botão e não um fato.** Esta é a sutileza que mais facilmente rigaria o resultado. O Module Federation tem compartilhamento de dependência de primeira classe (`shared: { react: { singleton: true } }`). O build-time compartilha trivialmente, porque um bundler só enxerga tudo. As funções JS e os web components precisam de `externals` mais um `importmap` escrito à mão. Os iframes **não conseguem compartilhar** sem abrir mão do isolamento que são. Medir o Module Federation com compartilhamento ligado e os outros com ele desligado produziria um resultado espetacular e falso.

Então cada forma é construída **duas vezes**, e as duas vão para o `results.json`:

| Configuração | O que é | Quem suporta |
|---|---|---|
| `bundled` | Cada micro frontend embarca o próprio framework | Todas as seis |
| `shared` | O framework é externalizado e carregado uma vez | A medição responde — `sharedSupported` é campo, não suposição |

E o campo `sharedMechanism` registra **como** cada forma consegue: `"bundler"`, `"import-map"`, `"federation-runtime"`, ou `null`. *O que cada forma precisa fazer para compartilhar uma dependência é, provavelmente, um achado mais interessante que o número de bytes* — porque é a diferença entre um recurso do mecanismo e um `<script>` global que o time tem de manter à mão.

**Controle 4 (o que não é controle, e precisa estar dito).** A configuração de build é idêntica por construção, a partir de `shared/build/vite.base.ts`. Qualquer forma que **precise** desviar — e o Module Federation vai precisar de pelo menos `target` e formato de módulo — registra o desvio em `forms[].buildConfigDeltas`, com o motivo, e o README cita a lista. Um desvio não registrado é indistinguível de um número viciado. Este é o equivalente ao `restShape` do benchmark de payload: um parâmetro que muda o resultado e que, por isso, é **explícito e gravado**, nunca inferido.

### Os bytes não-cacheáveis — a medição que este plano acrescenta à §5.6

A §5.6 pede "deploy independente (sim/não)". A resposta binária é verdadeira e incompleta, e a parte que falta é cara.

Para o shell refletir uma nova versão do `mfe-exames` **sem rebuild**, ele precisa referenciar o micro frontend por uma URL que não muda. Uma URL que não muda é uma URL que não pode levar hash de conteúdo no nome do arquivo. Um arquivo sem hash de conteúdo **não pode ser servido com cache imutável** — ele precisa ser revalidado a cada carregamento de página, ou o usuário fica preso na versão antiga e a independência de deploy que acabamos de provar não chega a ninguém.

Isso dá a cada forma um custo que ninguém escreve:

| Forma | Entrada estável | O que ela custa |
|---|---|---|
| `01-build-time` | Não precisa | Tudo com hash, tudo imutável. **É o que essa forma ganha** |
| `02-js-functions` | `entry.js` | Revalidação a cada carga |
| `03-web-components` | `element.js` | Revalidação a cada carga |
| `04-iframes` | o documento HTML | O documento é a indireção — e documentos HTML já não são cacheáveis de forma imutável |
| `05-module-federation` | `remoteEntry.js` | Exatamente este padrão, com nome canônico |

`uncacheableRawBytes` mede o tamanho dessa superfície por forma. O achado esperado é um **troco**, não uma vitória: a integração em runtime compra independência de pipeline vendendo imutabilidade de cache no ponto de entrada, e o build-time faz o contrário. É a mesma forma de resultado que o plano do GraphQL publicou ao medir o N+1 ao lado do ganho de round-trips — e é o motivo de essa métrica existir aqui.

**Ressalva que acompanha o número, obrigatoriamente:** `uncacheableRawBytes` é tamanho de artefato, não tráfego. Com `ETag` e `304`, o custo real de uma revalidação é um round-trip, não os bytes — e um round-trip não é mensurável neste setup (nginx local, mesmo host). O número publicado é o **limite superior**; o custo típico é a latência de uma ida e volta por entrada. As duas coisas precisam estar ditas juntas, ou a métrica engana na direção oposta.

### O teste binário, como script

A §5.3 é o coração do repositório e hoje é prosa. Vira isto, em `benchmark/binary-test/run.ts`, rodado para as seis construções:

1. **Build limpo** de tudo. Hash de cada arquivo em `shell/dist/**` e em `mfe-exames/dist/**`, gravado.
2. **Mutação sentinela.** Um único arquivo — `shared/ui-exames/build-marker.ts`, cujo único conteúdo é `export const EXAMES_BUILD_MARKER = 'v1'` — passa a `'v2'`. A mutação é feita **pelo script**, não à mão. O marcador é renderizado num `data-build-marker` no DOM do `mfe-exames`.
3. **Rebuild de `mfe-exames` e só dele.** Se o script de build da forma não permitir construir um micro frontend isoladamente, isso já é a resposta — e é gravado como `independentBuildPossible: false`.
4. **Reserve** a página composta **sem tocar nos artefatos do shell**. Comparar os hashes do passo 1: `shellArtifactsChanged`.
5. **Playwright** abre a página composta e procura `data-build-marker="v2"`: `markerVisible`.
6. Gravar `steps: string[]` — a lista literal de comandos que foram necessários entre a mutação e o marcador visível. Para o `01-build-time` essa lista tem o bump de versão, o `yarn pack`, o `yarn install` do shell e o rebuild do shell; para o `02-js-functions` tem um comando.
7. Restaurar o marcador para `'v1'` e **verificar que a árvore de trabalho está limpa** (`git status --porcelain` vazio). Um benchmark que deixa resíduo quebra o guarda de CI do benchmark seguinte.

A saída por forma são dois booleanos e uma lista de strings — determinística, sem relógio, sem medir tempo.

**O que esse script prova, e o que não prova.** Ele prova que nenhum artefato do shell precisou mudar. Ele **não** prova deploy independente em produção, e a diferença tem três partes, todas a declarar no README: (a) não há invalidação de CDN nem cache de navegador no caminho — ver a seção anterior; (b) não há compatibilidade de contrato ao longo do tempo: um `mfe-exames` que mude a forma de `MfeProps` quebra o shell sem rebuild nenhum, e o script não enxerga isso; (c) o `01-build-time` usa tarball local em vez de registry, e a diferença está documentada na Task 3.

### O problema do número que não repete

O plano do WebSocket enfrentou o mesmo conflito com o tempo, e a resposta de lá vale aqui: **não se afrouxa a regra, separam-se as duas coisas que ela protegia.**

A §5.6 pede TTI via Lighthouse. A §2.3 exige "benchmark com número versionado, gerado por script reproduzível". **Lighthouse não produz o mesmo número duas vezes** — depende de carga da máquina, de escalonamento de CPU, de GC. Versioná-lo sob `git diff --exit-code` faria o guarda falhar em toda execução, e um guarda que sempre falha é removido em duas semanas, levando junto os guardas que funcionavam.

A separação:

1. **`benchmark/results.json` é determinístico e guardado.** Só entra nele o que repete byte a byte: bytes, contagens, booleanos, listas. Nenhum campo vem de relógio.
2. **`benchmark/lighthouse/results.json` é amostrado e versionado, mas explicitamente fora do guarda.** `n = 5` execuções por forma, em Chromium headless com `cpuSlowdownMultiplier` fixo, rede desligada (artefatos locais). Grava **mediana, mínimo, máximo e a amplitude** por forma, mais a data e a identificação da máquina.
3. **Regra de publicação, e ela é a parte que importa:** uma diferença de TTI entre duas formas só é reportada como diferença se **exceder a amplitude entre execuções da mais ruidosa das duas**. Abaixo disso, o README publica as duas medianas e escreve "indistinguíveis neste setup". A afirmação defensável que sai do Lighthouse aqui é **ordinal**, não cardinal — e dizer isso é mais útil que publicar três casas decimais de um número que muda sozinho.

Se o leitor quiser TTI cardinal, ele precisa de hardware controlado e de rede real, e nenhum dos dois existe neste repositório. O README diz isso em vez de fingir.

### O checklist de independência — o que dá para medir e o que não dá

A §5.6 manda avaliar as formas contra o checklist da disciplina. Quatro dos seis critérios viram script; um vira meia-medida; um é julgamento. **O plano diz qual é qual, e o `docs/checklist-independencia.md` carrega a marcação `measured` / `partial` / `judgement` em cada linha**, porque um checklist em que tudo parece igualmente verificado é pior que um checklist honesto com dois itens em aberto.

| Critério | Status | Como |
|---|---|---|
| Baixo ou nenhum acoplamento | `partial` | Tamanho da superfície de contrato — quantos símbolos o shell precisa conhecer do MFE — mais regra de `dependency-cruiser` que quebra o build se um MFE importar do shell. Mede a forma do acoplamento, não o grau |
| Alta coesão | `judgement` | **Não é medido.** Nenhuma métrica aqui distingue coesão de tamanho de arquivo. Fica como julgamento declarado no ADR |
| Não assume responsabilidade de outro | `measured` | `dependency-cruiser`: `mfe-agenda` não importa nada de `mfe-exames`, e vice-versa. Violação quebra o build (§6.4 do spec, mesma ferramenta) |
| Não interfere nem é interferido | `measured` | É exatamente a sonda de CSS e a de falha |
| Base de código independente | `measured` | O MFE constrói e testa com o shell ausente? Script verifica, removendo o shell do grafo |
| Pipeline independente | `measured` | É o teste binário |

---

## O que este projeto já aprendeu a desconfiar — traduzido para micro frontends

O `api-styles-lab` acumulou quatro modos de falha, documentados em `docs/ESTADO-2026-12-24.md`. Nenhum deles é sobre API; todos têm tradução exata aqui, e a tradução é o que este plano precisa impedir por construção, não por atenção.

**1. Teste que passa por um motivo diferente do que o nome promete.** Encontrado quatro vezes lá. A versão local: *"isolamento de CSS: passou"* — passou porque ninguém escreveu CSS que pudesse vazar. **Impedido por construção:** a folha hostil (`shared/tokens/hostile.css`) é idêntica nas seis formas e é escrita para vazar — seletor de elemento nu (`button`), classe genérica (`.card`) e custom property em `:root`, as três formas que de fato vazam em código real. E o **controle negativo**: o `00-monolito` *tem* de vazar nas três. Se a sonda reportar zero vazamento no monólito, ela está quebrada, e o script falha em vez de publicar. A mesma estrutura vale para a sonda de falha: o monólito tem de cair inteiro.

**2. Afirmação errada que sobrevive na prosa.** Duas vezes no mesmo documento lá, porque morava só no texto, onde o `git diff --exit-code` não alcança. A versão local: um README que diz "Module Federation não duplica o React" sem que nenhum campo sustente a frase. **Impedido por construção:** toda afirmação numérica do `README.md`, do `docs/checklist-independencia.md` e do `docs/adr-001` tem de ter um caminho correspondente no `benchmark/results.json`, e a Task 6 inclui a varredura que confere isso.

**3. Suíte verde com o servidor quebrado.** 27 testes passando com o servidor respondendo 500. A versão local, e ela é a armadilha mais provável deste repositório: **uma demo que "funciona" porque só o shell é real.** Cinco shells com roteamento bonito, dois micro frontends que renderizam um título e nada mais, cinco builds verdes. **Impedido por construção:** a *barra funcional* — um conjunto de asserções Playwright idênticas, rodadas contra as **seis páginas servidas**:

- `mfe-agenda` renderiza o número exato de consultas do seed, filtra por período, e selecionar uma consulta publica `patient-selected`;
- `mfe-exames` renderiza o número exato de exames, navega para o detalhe e mostra as linhas de resultado;
- o evento atravessa: selecionar uma consulta no agenda muda a lista do exames, verificado pela contagem.

Os números vêm do seed, não de `toBeGreaterThan(0)`. Uma forma que não passa na barra funcional **não entra no `results.json`** — não há linha "parcial".

**4. Superfície divergindo entre as implementações.** Lá, `limit: -5` devolvia 195 itens no gRPC e 400 no REST, e a medição creditava ao protocolo uma diferença que era de API. A versão local: **cinco UIs ligeiramente diferentes**, e a diferença de bytes creditada à integração. **Impedido por construção:** a UI mora uma vez em `shared/`, e a barra funcional assere as mesmas contagens nas seis páginas. Uma forma que renderiza menos exames é uma forma que mede menos bytes.

E as armadilhas que são específicas deste domínio e não têm precedente no repositório irmão:

**5. Dependência compartilhada duplicada tornando a comparação sem sentido.** Dois jeitos de acontecer. (a) `node_modules` hoisting faz parecer que há uma cópia de React quando há duas nos bundles emitidos — **por isso a duplicação é medida no que foi emitido**, varrendo o grafo de módulos do build em busca de identificadores sob `node_modules/react-dom/` e `node_modules/@vue/runtime-dom/`, e nunca lendo o `node_modules`. (b) Uma forma com compartilhamento ligado comparada com outras sem — resolvido pelo Controle 3 (duas configurações).

Uma nuance que precisa estar no README porque inverte a intuição: **duplicação não some no gzip.** Duas cópias do React em dois arquivos separados são comprimidas em contextos separados e custam quase o dobro; duas cópias dentro do mesmo arquivo o gzip resolve em grande parte. O benchmark de payload do repositório irmão já ensinou que o gzip pode derrubar uma margem de 2,57× para 1,22× — aqui ele faz o contrário em um caso específico, e esse caso é o dos iframes e do `02-js-functions`.

**6. Bundler diferente numa forma só.** Se o `05-module-federation` acabar em Webpack e as outras cinco em Vite, a diferença de bytes carrega o runtime do Webpack, o formato de chunk e o minificador. Mitigação na Task 5, e ela não é "evitar" — é **medir o delta do bundler construindo o `00-monolito` também sob Webpack** e publicando a correção.

**7. Isolamento de shadow DOM alegado e nunca verificado no sentido certo.** Shadow DOM bloqueia casamento de seletor, **não** bloqueia herança: `color`, `font-family` e custom properties atravessam o boundary por design. Um teste que só verifique `background-color` de um `button` vai concluir "isolado" e estar errado sobre metade do fenômeno. Por isso a sonda reporta **duas listas separadas** — `selectorLeaks` e `inheritedLeaks` — e a conclusão do README fala das duas.

Ainda pior, e silencioso: o Vite, por padrão, injeta o CSS de um componente num `<style>` no `document.head`. Um web component construído sem configurar a injeção no shadow root tem **zero** isolamento dos próprios estilos, enquanto ainda bloqueia os de fora — e a demo parece funcionar. Está na lista de verificação da Task 4 como passo explícito.

**8. Creditar à integração uma diferença de baseline.** Coberto pelos Controles 1 a 4 acima. Repetido aqui porque é a armadilha de maior probabilidade do repositório inteiro.

---

## Por que seis tasks, e onde ficam os cortes

Os planos anteriores usaram quatro ou cinco tasks, e cada um deles entregava **um** ponto de entrada. Aqui são **seis artefatos construíveis** (o monólito mais as cinco formas), mais um arnês de medição com quatro dimensões. Quatro tasks colocariam três formas de integração numa só — três configurações de Vite, três shells e três pares de adaptadores — e isso não é uma task, é um plano.

Seis tasks, com dois princípios no corte:

**Princípio 1 — cada task entrega implementação *e* medição.** O erro estrutural seria construir as cinco formas e só então escrever o benchmark: o arnês descobriria, no fim, que três formas foram construídas de um jeito que não dá para medir uniformemente, e a correção seria reabrir três tasks fechadas. Então o arnês de bytes nasce na Task 2, junto com o monólito, e **cada task seguinte acrescenta a sua linha ao `results.json` já existente**. O critério de pronto de toda task inclui "o `results.json` regenera com N linhas e não muda entre duas execuções".

**Princípio 2 — formas emparelhadas por aquilo que elas ensinam uma sobre a outra**, não por ordem numérica. O emparelhamento é o que justifica cada corte:

| Task | Entrega | Por que estas duas juntas |
|---|---|---|
| 1 | Fundação: workspace, `shared/`, as duas UIs, a barra funcional | Nada a emparelhar — é o pré-requisito de todas |
| 2 | `00-monolito` + arnês de bytes + guarda de CI | O piso tem de existir **antes** do primeiro micro frontend, ou o primeiro número publicado não tem contra o quê |
| 3 | `01-build-time` + `02-js-functions` | O teste binário vira script aqui porque é aqui que as duas respostas (**não** e **sim**) existem pela primeira vez. Escrever o script com um só dos ramos exercitado é escrever metade dele |
| 4 | `03-web-components` + `04-iframes` | São as duas formas que *alegam* isolamento, por mecanismos opostos (shadow boundary contra document boundary). As sondas de CSS e de falha pertencem aqui porque é aqui que elas deixam de dar sempre a mesma resposta |
| 5 | `05-module-federation` + bytes não-cacheáveis + Lighthouse | A forma cuja proposta de valor inteira é entrega em runtime, emparelhada com as duas métricas que são sobre entrega. E isola a ferramenta mais arriscada do plano numa task onde ela não bloqueia mais nada |
| 6 | Docker, CI completo, README, checklist, ADR | A publicação |

**Se este plano precisar ser partido em dois**, a linha de corte é entre a Task 4 e a Task 5: nesse ponto existem quatro formas rodando, as quatro da ementa, com três das cinco medições da §5.6 fechadas. É um repositório coerente — delimitado, não abandonado, no sentido da §7.9 do spec. O Module Federation é declarado como extensão justamente porque pode ficar de fora sem furar o que a disciplina pede.

---

### Task 1: Fundação — workspace, UI canônica e a barra funcional

**Arquivos:** `.yarnrc.yml`, `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitattributes`, `.dependency-cruiser.js`, `shared/**`, `playwright.config.ts`

- [ ] **Resolver as versões antes de escrever código.** Instalar React, Vue, Vite, os plugins, Vitest, Playwright, dependency-cruiser e TypeScript; subir um Vite mínimo que monte um componente React e um Vue na mesma página; confirmar que `yarn build` e `yarn test` passam. **Preencher a tabela de versões no cabeçalho deste plano** com o conjunto que funcionou, no formato do plano do GraphQL. Esse passo é o mais barato de pular e o que mais custou nos planos anteriores — o do WebSocket só não perdeu tempo porque fez isso primeiro, e descobriu assim uma restrição que teria custado horas depois.

- [ ] Yarn 4: `corepack enable`, `yarn set version stable`, `.yarnrc.yml` com `nodeLinker: node-modules`. Nenhum `npm`, nenhum `npx`.

- [ ] `.gitattributes` com `* text=auto eol=lf` **no primeiro commit**. Bytes de bundle mudam com CRLF e o guarda de determinismo morreria em Windows.

- [ ] Workspaces na raiz: `shared/*`, `00-monolito`, `0N-*/*`. Registrar no `docs/` que **Yarn Workspaces aqui é infraestrutura, não o objeto da demonstração** — a demonstração de monorepo como tópico da ementa continua sendo do `hospital-integration` (§7.7 do spec). Um leitor que ache Workspaces nos dois repositórios precisa encontrar essa frase.

- [ ] `shared/mock-data/seed.ts` — determinístico, sem relógio e sem aleatório, exportando contagens nomeadas (`TOTAL_APPOINTMENTS`, `TOTAL_EXAMS`, `RESULT_ROWS_PER_EXAM`) que a barra funcional importa. Datas são literais de string. Domínio em inglês, no vocabulário já fixado pelo `api-styles-lab` (`Patient`, `Practitioner`, `Exam`, `blood_count`, `requested`).

- [ ] `shared/tokens/tokens.css` — custom properties. Carregado pelo shell em todas as formas.

- [ ] `shared/tokens/hostile.css` — **o reagente.** Comentado em português explicando que ele é deliberadamente agressivo e que remover qualquer uma das três regras invalida a sonda:

```css
/* Folha deliberadamente hostil. Existe para VAZAR.
   As tres formas abaixo sao as que de fato vazam em codigo real:
   seletor de elemento nu, classe generica e custom property herdada.
   Qualquer uma removida, e a sonda de isolamento passa a medir menos
   do que o nome dela promete. */
button { background-color: rgb(255, 0, 0); }
.card   { border: 4px solid rgb(255, 0, 0); }
:root   { --mfe-surface: rgb(255, 0, 0); color: rgb(255, 0, 0); }
```

- [ ] `shared/contracts/mount.ts` — `MfeProps`, `MountFn = (el: HTMLElement, props: MfeProps) => UnmountFn`. É o contrato que os cinco adaptadores implementam, e é a "superfície de acoplamento" que a Task 6 conta.

- [ ] `shared/contracts/events.ts` — `PatientSelected`. Um evento, uma direção, sem resposta. Ver "A interpretação da §5.7".

- [ ] `shared/contracts/crash.ts` — os três sítios de falha, acionados por query string (`?crash=module-eval|render|async`), nunca por padrão. Os três são distintos de propósito e vão dar respostas diferentes: falha na avaliação do módulo, falha durante o render, falha num callback assíncrono.

- [ ] `shared/ui-agenda/` (React) e `shared/ui-exames/` (Vue) — a UI inteira. **Nenhum `createRoot`, nenhum `createApp`, nenhum `window`, nenhum `customElements`.** Exportam componente e tipos; montagem é responsabilidade do adaptador de cada forma. `shared/ui-exames/build-marker.ts` com `export const EXAMES_BUILD_MARKER = 'v1'`, renderizado num atributo `data-build-marker`.

- [ ] `shared/build/vite.base.ts` — `build.target`, `build.minify`, `build.sourcemap: false`, `build.cssCodeSplit`, `define` de `NODE_ENV`. Fixos. Comentário dizendo que qualquer desvio por forma tem de ser gravado em `buildConfigDeltas`.

- [ ] `.dependency-cruiser.js` com as regras que quebram o build:
  - `shared/ui-agenda` não importa de `shared/ui-exames` e vice-versa;
  - nenhum `shared/ui-*` importa de `0N-*/`;
  - nenhum `0N-*/mfe-agenda` importa de `0N-*/mfe-exames`;
  - nenhum `0N-*/mfe-*` importa de `0N-*/shell`.

  A ferramenta é a mesma da §6.4 do spec, pelo mesmo motivo de lá: *arquitetura verificada por ferramenta existe; o resto é intenção.*

- [ ] Testes unitários das duas UIs, sem navegador: Testing Library para o React, Vue Test Utils para o Vue. **Se o `vue-tsc` tiver sido descartado por incompatibilidade com o TypeScript 7, um teste de render do SFC é o que resta pegando erro de template** — e isso precisa estar comentado no spec do Vue, não só no cabeçalho deste plano.

- [ ] `playwright.config.ts` — Chromium apenas, headless, sem rede externa. Registrar na seção de escopo do README que **nenhum outro navegador é testado**, e que shadow DOM e import maps têm histórico de divergência fora do Chromium.

**Critério de pronto:** `yarn install --immutable` limpo, `yarn build` limpo, `yarn test` verde, `yarn depcruise` sem violação, a tabela de versões do cabeçalho preenchida. Nenhuma página servida ainda — esta task sozinha **não é um entregável**, e é a única do plano que não é.

**Commit:** `chore: scaffold Yarn 4 workspace with shared UI, tokens and contracts`

---

### Task 2: `00-monolito` e o arnês de bytes

**Arquivos:** `00-monolito/**`, `benchmark/bundles/**`, `benchmark/functional-bar/**`, `benchmark/results.json`, `.github/workflows/ci.yml`

- [ ] `00-monolito/` — **uma** aplicação Vite montando `shared/ui-agenda` e `shared/ui-exames` na mesma página, com o evento `patient-selected` resolvido por chamada direta de função. Zero máquina de integração. É aqui que o leitor vê a versão simples do mesmo produto, que é o contrafactual da pergunta *"eu preciso mesmo de micro frontends?"*.

- [ ] A barra funcional em `benchmark/functional-bar/`, como spec Playwright parametrizado por URL. As asserções usam as contagens exportadas pelo seed, **nunca desigualdades**: `toBe(TOTAL_APPOINTMENTS)`, não `toBeGreaterThan(0)`. Roda contra o artefato construído e servido — nunca contra `vite dev`.

- [ ] `benchmark/bundles/measure.ts`:
  - Varre o diretório `dist/` de cada construção; soma bytes brutos por arquivo; comprime com `zlib.gzipSync(buf, { level: 9 })` — **o nível é fixado e gravado**, porque um número de gzip sem nível declarado não é reproduzível.
  - Conta chunks emitidos.
  - **Cópias e bytes de framework, lidos do grafo de módulos do build**, não do `node_modules`: para cada chunk, quantos módulos resolvem sob `node_modules/react-dom/` e sob `node_modules/@vue/runtime-dom/`, e quantos bytes ocupam. `frameworkCopies` é o número de chunks distintos que contêm cada um.
  - Para o monólito, `deltaOverMonolithGzip` é `0` por definição, e um teste assere isso.

- [ ] `benchmark/run.ts` escreve `benchmark/results.json`, com bloco `environment` registrando: **major** do Node (`"v24"`, nunca o patch — mesma regra do benchmark de payload do repositório irmão, e pelo mesmo motivo: um bump de patch não muda bytes de bundle e não deveria derrubar o guarda), versões exatas de `vite`, `react`, `react-dom`, `vue`, e `gzipLevel`.

- [ ] `benchmark/bundles/measure.spec.ts` — **pinos literais**, não desigualdades. Uma regressão que dobre o bundle passa verde em `toBeGreaterThan(0)`; esse modo de falha já ocorreu neste projeto.

- [ ] **Determinismo verificado de verdade:** `yarn build:all && yarn benchmark` duas vezes, e `git diff --exit-code benchmark/results.json`. Se falhar, as suspeitas na ordem: sourcemap ligado, banner com data, nomes de chunk dependentes de ordem de resolução, CRLF. Não "rodar de novo até passar".

- [ ] `.github/workflows/ci.yml` — `yarn install --immutable`, `yarn depcruise`, `yarn test`, `yarn build:all`, `yarn benchmark`, `git diff --exit-code benchmark/results.json`, `yarn playwright install --with-deps chromium` e a barra funcional. **`yarn playwright`, nunca `npx playwright`** — é a violação mais provável da regra de gerenciador de pacotes em todo o plano, porque `npx` está em toda a documentação do Playwright.

**Critério de pronto:** monólito servido e passando na barra funcional; `results.json` com **uma** linha; duas execuções idênticas; CI verde. Entregável sozinho: sim — é uma aplicação que roda, com um número de bundle versionado.

**Commit:** `feat: add monolith baseline and deterministic bundle benchmark`

---

### Task 3: `01-build-time`, `02-js-functions` e o teste binário

**Arquivos:** `01-build-time/**`, `02-js-functions/**`, `benchmark/binary-test/**`

- [ ] `01-build-time/mfe-agenda/` e `mfe-exames/` — cada um com `package.json` próprio, versão `1.0.0`, build de biblioteca exportando o `MountFn`. `01-build-time/shell/` consome os dois **como dependência**.

- [ ] **A simulação de registry, e os seus limites.** `yarn pack` gera tarballs em `01-build-time/registry/`; o shell depende de `file:../registry/mfe-exames-1.0.0.tgz`. **Verdaccio foi considerado e cortado:** adiciona um container, autenticação e fluxo de publicação para chegar à mesma conclusão. O que o tarball reproduz fielmente é o passo que o teste binário interroga — a reinstalação. O que ele **não** reproduz, e que vai no README:

  - Resolução por faixa semver. Com registry e `^1.0.0`, um `1.0.1` publicado seria apanhado por um `yarn install` **sem editar o `package.json` do shell**. O passo de "bump de versão no shell" some; os passos de reinstalar, reconstruir e republicar o shell permanecem. **A resposta do teste binário continua sendo `não`** — muda o tamanho da lista `steps`, não o booleano. Dizer isso é o que impede o achado de soar mais dramático do que é.
  - Latência e indisponibilidade de registry, cache do Yarn, e republicação sob a mesma versão.

- [ ] `02-js-functions/` — cada MFE constrói um bundle com nome de entrada **estável** (`entry.js`, sem hash) que anexa `window.renderAgenda` / `window.renderExames`. O shell carrega por `<script>` a partir de outra origem e escolhe qual montar pela rota.

- [ ] **CORS entra aqui, e é um achado, não um detalhe de infra.** Carregar um script de outra origem exige cabeçalho no host do MFE; o `01-build-time` não exige nada, porque não há outra origem envolvida. Registrar em `forms[].requiresCors` — é um custo operacional real que a §5.6 não lista e que separa as formas em dois grupos.

- [ ] O evento `patient-selected`: no `01-build-time`, uma função passada por props; no `02-js-functions`, um barramento mínimo no `window`. **Anotar a diferença de tipagem:** no primeiro, o TypeScript verifica o contrato no build do shell; no segundo, o contrato existe só em tempo de execução e um erro de nome de evento é silencioso. Isso vai para `forms[].contractCheckedAt: "build" | "runtime"` e é um dos resultados mais úteis do repositório.

- [ ] `benchmark/binary-test/run.ts` — os sete passos descritos em "O teste binário, como script", com os dois ramos exercitados: `01-build-time` tem de dar `markerVisible: false` **antes** da reinstalação, e `02-js-functions` tem de dar `true` com um comando. Um script escrito contra um ramo só é um script pela metade.

- [ ] **Teste do próprio teste binário.** Construir a falha: apontar o shell do `02-js-functions` para um `entry.<hash>.js` e confirmar que o teste binário vira `false`. Isso prova que ele mede o que promete, em vez de ser sempre verde para formas de runtime. O projeto já publicou duas vezes um teste que passava por outro motivo; este é o lugar mais provável de uma terceira.

- [ ] O script **restaura o marcador e deixa a árvore limpa** (`git status --porcelain` vazio) — verificado por asserção, não por inspeção.

**Critério de pronto:** duas formas servidas, as duas aprovadas na barra funcional, `results.json` com três linhas, teste binário gravado para as três, determinismo mantido, `curl` nas portas 8011/8012 devolvendo 404 e a saída colada no relatório.

**Commits:** `feat: add build-time integration with packed mfe artifacts` · `feat: add js-functions integration with window entry points` · `feat: script the independent deploy test`

---

### Task 4: `03-web-components`, `04-iframes` e as sondas de isolamento

**Arquivos:** `03-web-components/**`, `04-iframes/**`, `benchmark/isolation/**`

- [ ] `03-web-components/` — `<agenda-micro-frontend>` e `<exames-micro-frontend>`, com shadow root. **Passo explícito, e é o que decide se a demo é real:** configurar a injeção de CSS **dentro do shadow root**. Por padrão o Vite injeta `<style>` no `document.head`, e um custom element nessa configuração tem zero isolamento dos próprios estilos enquanto ainda bloqueia os de fora — e passa numa sonda ingênua. Verificar inspecionando o `shadowRoot` do elemento servido, não lendo a configuração.

- [ ] O evento sai como `CustomEvent` com `composed: true` e `bubbles: true` — e **o valor de `composed` é gravado em `results.json`**, porque com `composed: false` o evento não atravessa o shadow boundary e a comunicação entre MFEs simplesmente não acontece. É um botão que muda o resultado; logo, é parâmetro explícito, não detalhe de implementação.

- [ ] `04-iframes/` — cada MFE é um documento inteiro, em origem própria. Comunicação por `postMessage` com `targetOrigin` explícito (nunca `'*'`) e validação de `event.origin` no receptor. **Dimensionamento do iframe é problema real e precisa aparecer**: o documento filho publica a própria altura e o shell ajusta. Sem isso a página ganha barra de rolagem interna e a demo denuncia-se sozinha.

- [ ] `benchmark/isolation/css.ts` — Playwright, por forma:
  - Localiza um elemento conhecido **dentro do `mfe-exames`** e lê `getComputedStyle`.
  - `selectorLeaks`: propriedades que casaram por seletor vindo da folha hostil (`background-color` de `button`, `border` de `.card`).
  - `inheritedLeaks`: propriedades herdadas e custom properties que atravessaram (`color`, `--mfe-surface`). **As duas listas são separadas e as duas são publicadas.** Shadow DOM bloqueia a primeira e não bloqueia a segunda, e um relatório que não distinga as duas está errado sobre metade do fenômeno.
  - **Controle negativo obrigatório:** o `00-monolito` tem de vazar nas duas listas. Se não vazar, o script **falha** em vez de gravar — a sonda está quebrada, não a arquitetura.

- [ ] `benchmark/isolation/fault.ts` — Playwright, por forma, os três sítios de `shared/contracts/crash.ts`, cada um rodado com **duas variantes de shell**:

  | Variante | O que é |
  |---|---|
  | `naive` | O shell carrega e monta sem proteção |
  | `guarded` | O mesmo shell, com `?guard=on`: `try/catch` no carregamento, `window.onerror` e `onunhandledrejection` |

  **Uma única base de shell, dois modos por flag** — não dois shells. O modo é parâmetro gravado no `results.json`, pela mesma disciplina que fez o `restShape` ser explícito no benchmark de payload do repositório irmão.

  Para cada combinação: `siblingStillMounted`, `siblingStillInteractive` (clicar e observar mudança de estado, não só checar presença no DOM), `pageLevelFailure`, `consoleErrors`.

- [ ] **O achado que essa matriz provavelmente produz, e que precisa ser escrito como achado e não como nota de rodapé:** isolamento de falha, nas formas de runtime, é em boa medida propriedade da **disciplina do shell**, não do mecanismo de integração. Se a coluna `guarded` transformar vários `false` em `true`, a conclusão honesta da §5.6 deixa de ser "a forma X isola falha" e passa a ser "a forma X permite que o shell isole falha; iframes isolam independentemente do shell". Essa distinção é o tipo de resultado que a medição produz e que o autor não teria afirmado — que é exatamente o argumento da §5.2.

- [ ] Controle negativo também aqui: o `00-monolito` em `naive` tem de ter `pageLevelFailure: true` no sítio `module-eval`.

- [ ] Registrar o escopo do que a sonda de falha **não** cobre: falha de rede ao buscar o bundle do MFE, bundle servido com MIME errado, e MFE que carrega mas renderiza em branco sem lançar. Os três são comuns em produção e nenhum é medido aqui.

**Critério de pronto:** quatro formas servidas e aprovadas na barra funcional; `results.json` com cinco linhas; os dois controles negativos ativos; determinismo mantido (as sondas devolvem booleanos e listas ordenadas, nunca tempo).

**Commits:** `feat: add web components integration with shadow DOM` · `feat: add iframe integration with postMessage` · `feat: measure css and fault isolation with browser probes`

---

### Task 5: `05-module-federation`, bytes não-cacheáveis e TTI

**Arquivos:** `05-module-federation/**`, `benchmark/bundles/cacheability.ts`, `benchmark/lighthouse/**`

- [ ] **Antes de escrever a forma:** resolver o plugin de federation e **verificar com um remoto mínimo** — um remote que exponha uma função e um host que a carregue e a chame. Registrar as versões no cabeçalho deste plano. A lição é do plano do WebSocket, cuja verificação antecipada descobriu, antes de qualquer código, uma restrição de registro de provider que teria custado horas depois.

- [ ] `05-module-federation/` — cada MFE expõe o seu `MountFn` por `remoteEntry.js`; o shell carrega em runtime. As duas configurações do Controle 3 aparecem aqui com força: `bundled` sem `shared`, e `shared` com `react`/`vue` como `singleton`.

- [ ] **Se o plugin de federation para Vite não servir e for preciso cair para Webpack**, o fallback tem obrigação de correção, não de omissão:
  1. Construir **também o `00-monolito` sob Webpack**, com a configuração mais próxima possível.
  2. Gravar `bundlerBaselineDeltaGzip` — a diferença entre os dois monólitos.
  3. Publicar o número do `05` **com e sem** a correção, e deixar claro qual é qual.

  Sem isso, a linha do Module Federation carrega o runtime do Webpack, o formato de chunk e o minificador, e o leitor atribui tudo à federation. É o Controle 4 aplicado ao caso mais caro.

- [ ] `benchmark/bundles/cacheability.ts` — `uncacheableRawBytes` por forma: a soma dos bytes dos artefatos cujo **nome de arquivo não contém hash de conteúdo** e que são referenciados por URL fixa a partir do shell. O `01-build-time` deve dar o menor valor, e isso é o que ele ganha; `02`, `03` e `05` pagam a entrada estável; `04` paga o documento.

- [ ] Os dois números são publicados juntos e amarrados um ao outro: *a forma X passa no teste binário e custa Y kB revalidados por carga de página.* Esta é a frase que o repositório existe para poder escrever. E vem com a ressalva de limite superior já descrita — com `ETag` e `304`, o custo real é um round-trip, não os bytes.

- [ ] `benchmark/lighthouse/run.ts` — `n = 5` por forma, Chromium headless, `cpuSlowdownMultiplier` fixo, sem rede externa. Grava mediana, mínimo, máximo e amplitude. **Fora do guarda de `git diff`**, com um comentário no topo do arquivo dizendo por quê, para que ninguém "conserte" isso depois acrescentando o guarda.

- [ ] A regra de publicação do TTI aplicada no código, não só no README: o script marca `distinguishable: false` quando a diferença entre duas medianas não excede a amplitude da mais ruidosa das duas, e o README obedece à marcação.

**Critério de pronto:** cinco formas mais o monólito servidos e aprovados na barra funcional; `results.json` com seis linhas e as duas configurações por forma; o arquivo do Lighthouse gerado com amplitude publicada; `results.json` ainda idêntico entre duas execuções.

**Commits:** `feat: add module federation integration` · `feat: measure uncacheable entry bytes per integration form` · `feat: sample TTI with reported run-to-run spread`

---

### Task 6: Docker, CI completo, README, checklist e ADR

**Arquivos:** `docker-compose.yml`, `nginx/**`, `.github/workflows/ci.yml`, `README.md`, `docs/dominio.md`, `docs/checklist-independencia.md`, `docs/adr-001-forma-de-integracao.md`

- [ ] `docker-compose.yml` com **seis serviços nginx**, um por forma, cada um com três blocos `server {}` nas portas da tabela de Global Constraints. Origens distintas de verdade, porque origem muda o código em três das cinco formas. Topologia de **dono único do `build:`**, como o `api-styles-lab` estabeleceu depois de a alternativa simétrica falhar em 5 de 6 builds frios por disputa de tag.

- [ ] Cabeçalhos CORS nos hosts de MFE das formas que precisam, e **nenhum** no `01-build-time` — a ausência é parte da demonstração.

- [ ] `docker compose up --build` de uma árvore limpa, e **verificação real**: abrir as seis páginas e rodar a barra funcional contra os containers. "O build passou" não é prova de que a página monta; este projeto já publicou 27 testes verdes sobre um servidor que respondia 500 em toda requisição.

- [ ] `README.md` reescrito. Forma obrigatória, herdada do `benchmark/payload/README.md` do repositório irmão: **conclusão em três linhas, depois as ressalvas, cada uma com número.** As ressalvas que não podem faltar:
  1. A UI é idêntica nas seis formas por construção; o delta sobre o monólito é o número honesto, e `totalGzipBytes` sozinho não é.
  2. `sharedSupported` e `sharedMechanism` por forma — compartilhar framework é um botão, e três formas só o alcançam com import map escrito à mão.
  3. `uncacheableRawBytes` é limite superior; o custo típico é um round-trip por entrada, e round-trip não é medido neste setup.
  4. O teste binário prova que nenhum artefato do shell mudou; não prova invalidação de cache, nem compatibilidade de contrato ao longo do tempo, nem registry real.
  5. Isolamento de falha, nas formas de runtime, depende do shell — a matriz `naive` × `guarded` mostra quanto.
  6. Shadow DOM bloqueia seletor e não bloqueia herança; as duas listas estão separadas pelo motivo.
  7. TTI é ordinal, não cardinal: amplitude publicada ao lado de cada mediana, e diferenças menores que a amplitude declaradas indistinguíveis.
  8. Chromium apenas. Nenhum outro navegador foi testado.

- [ ] **Varredura de afirmações:** percorrer `README.md`, `docs/checklist-independencia.md` e `docs/adr-001` e confirmar que **todo número tem um caminho em `benchmark/results.json`**. Este passo existe porque o modo de falha "afirmação errada que sobrevive na prosa" ocorreu duas vezes no repositório irmão, no mesmo documento, e as duas sobreviveram por morar só no texto, onde o `git diff --exit-code` não alcança.

- [ ] A tabela de portas do README: **seis** formas, dezoito portas. Conferir a frase acima da tabela — a contagem já saiu errada uma vez no outro repositório.

- [ ] `docs/checklist-independencia.md` — os seis critérios por forma, cada um com a marcação `measured` / `partial` / `judgement` da tabela deste plano. **"Alta coesão" fica marcado como `judgement`, com a frase dizendo que não foi medido.** Um checklist em que tudo parece igualmente verificado vale menos que um com dois itens declaradamente em aberto.

- [ ] `docs/dominio.md` — o portal, as duas capacidades e por que os limites coincidem com os contextos limitados do back-end (§5.1); o glossário português→inglês, no padrão do `api-styles-lab`; o contrato de montagem; e a seção sobre a §5.7, explicando a linha entre comunicação e estado compartilhado.

- [ ] `docs/adr-001-forma-de-integracao.md` — contexto, as cinco opções (seis, com o monólito), a escolha e o que ela custou. Três exigências:
  - **Não concluir "X venceu"**, no mesmo espírito da §6.6: delimitar em que contexto cada forma compensa. Um shell que integra parceiros não-confiáveis quer iframe; um time só migrando legado quer build-time; vários times com deploy independente querem federation e pagam em cache e em compatibilidade de versão.
  - **Responder à pergunta anterior**, a que o README já faz: *eu preciso mesmo de micro frontends?* O `00-monolito` dá o número que sustenta a resposta, e a resposta honesta para um portal de duas capacidades é provavelmente "não" — o repositório fica mais forte dizendo isso, não menos.
  - **O Module Federation aparece na mesma tabela que as quatro**, com `inSyllabus: false` marcado. Segregar a quinta numa seção própria tornaria a tabela inútil para quem avalia; incluí-la sem marcação apagaria o enquadramento acadêmico. Marca-se, não se separa.

- [ ] Roadmap do README marcado; contagem de testes atualizada; saída real colada (os 404 das portas 8011/8012, um trecho do `results.json`).

**Critério de pronto:** `docker compose up --build` numa árvore limpa sobe as seis; a barra funcional passa contra os containers; CI verde com o guarda de `git diff`; nenhum número no texto sem campo no JSON; os três critérios da §2.3 atendidos.

**Commits:** `chore: serve all six integration forms with docker compose` · `docs: publish measurements, independence checklist and adr-001`

---

## Riscos conhecidos

| Risco | Mitigação |
|---|---|
| Plugin de Module Federation incompatível com a major do Vite | Verificar com remoto mínimo **antes** da Task 5. Fallback Webpack **com** monólito rebuildado sob Webpack para quantificar e subtrair o delta do bundler |
| `vue-tsc` recusar TypeScript 7 | Resolver sem o pacote, nunca rebaixar o TS (regra já estabelecida pelo `@swc-node/register`). Compensar com teste de render; declarar a limitação no README |
| Build não determinístico derrubando o guarda | Sourcemaps desligados nos artefatos medidos, nomes de chunk determinísticos, `.gitattributes` com LF desde o primeiro commit, CI construindo duas vezes |
| `dist/` entrar no versionamento por engano | **`dist/` não é versionado.** Só tamanhos e contagens vão para o JSON; um bump de patch do Vite não pode derrubar o CI |
| Lighthouse matar o guarda de CI | Artefato separado, declaradamente fora do `git diff`, com comentário no topo do arquivo dizendo por quê |
| Sonda de CSS verde porque não havia CSS para vazar | Folha hostil compartilhada + controle negativo: o monólito **tem** de vazar, ou o script falha |
| Web component "isolado" porque o Vite injetou o CSS no `head` | Passo explícito de verificação do `shadowRoot` no artefato servido, não da configuração |
| Cinco UIs divergindo e a diferença creditada à integração | UI canônica em `shared/`, barra funcional com contagens literais nas seis páginas, forma reprovada não entra no `results.json` |
| Comparar `mfe-agenda` (React) com `mfe-exames` (Vue) e chamar de achado | Nenhuma linha do `results.json` é indexada por micro frontend. A unidade de comparação é a forma |
| Compartilhamento de dependência ligado só numa forma | Duas configurações por forma (`bundled`/`shared`), com `sharedSupported` e `sharedMechanism` gravados |
| `npx playwright install` entrando por reflexo | `yarn playwright`; CI falha se `package-lock.json` aparecer no diff |
| Teste binário sempre verde para formas de runtime | Falha construída de propósito na Task 3 (entrada com hash) para provar que ele fica vermelho |
| Benchmark deixar resíduo na árvore e quebrar o guarda seguinte | O teste binário restaura o marcador e assere `git status --porcelain` vazio |
| Escopo crescer para estado compartilhado entre MFEs | Um evento, uma direção, sem store. Qualquer necessidade de resposta vira item adiado, não implementação |
| O plano inteiro não caber numa sessão | Linha de corte declarada entre Task 4 e Task 5: quatro formas, as quatro da ementa, três das cinco medições — repositório coerente |

---

## Decisões adiadas e ambiguidades materiais da §5

Adiar conscientemente é o *last responsible moment*; adiar e esquecer é dívida. Este registro é a diferença, e alimenta a §8 do spec.

**Ambiguidades da §5 que este plano resolveu, e como:**

1. **A §5.3 lista "funções JS, web components e iframes: sim" e omite o Module Federation**, enquanto o README do repositório inclui a quinta forma na mesma frase. Seguir a §5.3 literalmente deixaria o teste binário sem rodar justamente na forma que o mercado usa. **Resolvido** a favor do README: o teste roda nas seis construções.
2. **A §5.4 descreve `shared/` como "design tokens + mock data"**, o que, aplicado ao pé da letra, obrigaria cinco cópias da UI e destruiria o controle metodológico. **Resolvido** com desvio declarado: a UI canônica também mora em `shared/`, e o motivo vai no README do repositório.
3. **`00-monolito/` não está na §5.4.** **Resolvido** como adição declarada, justificada pela pergunta que o próprio README já faz e pela necessidade de um controle negativo para as sondas.
4. **A §5.7 adia estado compartilhado; a §5.4 pede `postMessage`.** **Resolvido** pela linha comunicação ≠ estado: um evento, uma direção, sem store, sem persistência, sem estado no shell.
5. **A §5.6 pede TTI via Lighthouse; a §2.3 exige número versionado por script reproduzível. Lighthouse não repete.** É a contradição mais dura da §5. **Resolvido** separando o artefato determinístico (guardado) do amostrado (versionado, não guardado, com amplitude publicada e afirmação apenas ordinal).
6. **A §5.5 deixa o bundler em aberto ("Webpack 5 / Vite").** Bundler diferente numa forma contamina a comparação de bytes. **Resolvido** fechando em Vite, com rota de fallback que mede e subtrai o delta.
7. **A §5.6 pede "deploy independente (sim/não)".** O binário é verdadeiro e incompleto. **Resolvido** publicando o booleano que a §5 pede **mais** `steps` e `uncacheableRawBytes`, porque a coluna binária sozinha esconde o preço.

**Decisões genuinamente adiadas, que este plano NÃO resolve:**

| Item | Destino |
|---|---|
| Estado compartilhado entre micro frontends | `hospital-integration` §7.6 — já registrado na §8 do spec |
| Autenticação e sessão no shell | `hospital-integration` §7.5 — idem |
| **Deep linking e roteamento pertencente ao MFE** — um micro frontend que possui uma rota e precisa sincronizar a URL com o shell | **Em aberto.** É o segundo problema mais real desta arquitetura depois de estado compartilhado, e não tem destino atribuído em lugar nenhum do spec. Deveria entrar na §8 |
| **Compatibilidade de contrato entre host e remote ao longo do tempo** — o `MfeProps` muda e o shell quebra sem rebuild nenhum | **Em aberto.** É o modo de falha característico do Module Federation em produção, e o teste binário não o enxerga |
| SSR de micro frontends | Fora do portfólio por decisão já registrada na §11 do spec |
| Custo organizacional (times, ownership, coordenação) | **Não medível aqui.** É metade do argumento do Fowler e nada neste repositório o toca. Declarar no ADR, não simular |

---

## O que este plano NÃO faz

Dito aqui para que a ausência seja declarada em vez de descoberta, no espírito da §11 do spec.

- **Não mede nada sobre rede.** nginx local, mesmo host, sem latência, sem perda, sem CDN, sem HTTP/3, sem compressão negociada em runtime. "Bytes" é tamanho de artefato; "ida e volta" não aparece como número em lugar nenhum.
- **Não usa registry real.** Tarball local, com os limites quantificados na Task 3.
- **Não testa fora do Chromium.** Shadow DOM, import maps e `postMessage` têm histórico de divergência entre navegadores, e esse eixo fica inteiro por cobrir.
- **Não mede tempo de build nem de CI por forma**, embora isso seja defensavelmente parte de "pipeline independente".
- **Não cobre falha de rede, MIME errado, nem MFE que monta em branco sem lançar** — três modos de falha comuns que as sondas não alcançam.
- **Não faz SSR**, não faz PWA, e não trata acessibilidade além do que a UI canônica já tiver.
- **Não tem back-end** (§5.7): mock data estático. O lado servidor é do `api-styles-lab`.
- **Não dá veredito universal.** O ADR delimita contextos; não elege vencedor.

---

## Estado ao fim deste plano

- **Seis artefatos rodando** — o monólito de controle e as cinco formas de integração — todos sobre a mesma UI, os mesmos dois frameworks e a mesma configuração base de build, servidos em origens distintas por `docker compose up --build`.
- **Uma medição versionada com guarda de CI** cobrindo: bytes bruto e gzip em duas configurações, delta sobre o monólito, cópias e bytes de framework no artefato emitido, bytes não-cacheáveis, o teste binário da §5.3 com a lista de passos, vazamento de CSS separado em seletor e herança, e isolamento de falha em três sítios × dois modos de shell.
- **Uma medição amostrada publicada à parte** (TTI), com amplitude ao lado de cada mediana e afirmação declaradamente ordinal.
- **Checklist de independência preenchido**, com quatro critérios verificados por script, um parcial e **um declarado como julgamento, não como medida**.
- **ADR-001** delimitando contexto em vez de eleger vencedor, e respondendo à pergunta anterior — *preciso mesmo de micro frontends?* — com o número do monólito na mão.
- Os três critérios de pronto da §2.3 atendidos: sobe com um comando, o README responde a decisão sem o leitor abrir o código, o benchmark tem número versionado gerado por script reproduzível.
- **Pendentes, por decisão:** estado compartilhado e autenticação (`hospital-integration`); deep linking por MFE e compatibilidade de contrato host↔remote (sem destino — deveriam entrar na §8 do spec); custo organizacional (não medível aqui); navegadores além do Chromium.
