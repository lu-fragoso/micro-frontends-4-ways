# Micro Frontends — 4 Ways

> As quatro formas de integrar micro frontends do artigo do Fowler — mais a
> quinta que o mercado adotou — comparadas sobre a **mesma** interface.
> **Status:** três dos seis artefatos construídos. O monólito de controle, a
> integração em tempo de build e a integração por funções JavaScript rodam,
> estão medidos e têm o teste binário da §5.3 como script. Web components,
> iframes e Module Federation estão **planejados e não construídos** — ver
> [o que não está construído](#o-que-não-está-construído).

## A conclusão

Sobre um monólito que faz exatamente a mesma coisa, a integração em tempo de
build custa **+868 bytes gzip** e a integração por funções JavaScript custa
**+2 682 bytes gzip** — ruído perto dos **94 860 bytes gzip** do piso. O custo
de bytes **não** é o que separa as duas formas.

O que separa é o teste binário: **`01-build-time` responde `não` e
`02-js-functions` responde `sim`**, e isso é um script com saída versionada, não
uma afirmação. Entre alterar o `mfe-exames` e ver a mudança na tela, o
`02-js-functions` precisa de **2 comandos** e o `01-build-time` precisa de
**7** — incluindo bump de versão, republicação do pacote, reinstalação e
reconstrução do shell.

E uma resposta que o repositório deve dar antes das outras: para um portal de
duas capacidades, **o monólito é o melhor dos três artefatos**. Ele é o mais
leve, o mais simples e o único sem máquina de integração. Micro frontends
compram autonomia de pipeline, não bytes e não simplicidade — e quem não precisa
dessa autonomia está pagando por ela de graça.

## O teste binário, com a saída real

> Altero o `mfe-exames` e faço deploy só dele. O shell reflete a mudança **sem
> rebuild**?

`yarn binary-test` muta um marcador sentinela (`shared/ui-exames/build-marker.ts`,
de `'v1'` para `'v2'`), reconstrói **um** micro frontend, faz deploy **só dele**
e abre a página composta e servida num Chromium para perguntar qual versão ela
mostra. Trecho de `benchmark/results.json`:

```json
"01-build-time": {
  "independentBuildPossible": true,
  "baselineMarkerVisible": true,
  "markerVisibleAfterMfeOnlyDeploy": false,
  "shellArtifactsChanged": false,
  "reflectsWithoutShellRebuild": false,
  "stepsUntilMarkerVisible": [
    "node tools/build.ts --form 01-build-time --target mfe-exames",
    "node tools/deploy.ts --form 01-build-time --target mfe-exames",
    "node tools/version-bump.ts --package mfe-exames --version 1.0.1",
    "node .yarn/releases/yarn-4.19.0.cjs workspace mfe-exames pack --out ../registry/%s-%v.tgz",
    "node .yarn/releases/yarn-4.19.0.cjs install",
    "node tools/build.ts --form 01-build-time --target shell",
    "node tools/deploy.ts --form 01-build-time --target shell"
  ],
  "markerVisibleAfterFullChain": true,
  "shellArtifactsChangedAfterFullChain": true
}

"02-js-functions": {
  "independentBuildPossible": true,
  "baselineMarkerVisible": true,
  "markerVisibleAfterMfeOnlyDeploy": true,
  "shellArtifactsChanged": false,
  "reflectsWithoutShellRebuild": true,
  "stepsUntilMarkerVisible": [
    "node tools/build.ts --form 02-js-functions --target mfe-exames",
    "node tools/deploy.ts --form 02-js-functions --target mfe-exames"
  ],
  "markerVisibleAfterFullChain": true,
  "shellArtifactsChangedAfterFullChain": false
}
```

**O mecanismo de cada resposta, que é o que importa mais que o booleano:**

- **`01-build-time` responde `não` porque o micro frontend não é um artefato
  entregue.** Ele é um pacote, consumido pelo bundler do shell em tempo de
  build. O código do `mfe-exames` está *dentro* do bundle do shell. Publicar uma
  versão nova põe um tarball num registry que nenhum navegador alcança; a página
  continua servindo os mesmos bytes. `shellArtifactsChangedAfterFullChain: true`
  é a prova pelo outro lado: o marcador só apareceu depois que o artefato do
  shell mudou.
- **`02-js-functions` responde `sim` porque o shell referencia uma URL fixa.**
  `http://localhost:8022/entry.js`, sem hash de conteúdo no nome. Substituir o
  arquivo naquela origem é o deploy inteiro. O artefato do shell não é tocado —
  `shellArtifactsChanged: false` com `markerVisibleAfterMfeOnlyDeploy: true`.

**E o preço do `sim`, que vem junto:** uma URL que não muda não pode ser servida
com cache imutável. A integração em runtime compra independência de pipeline
vendendo imutabilidade de cache no ponto de entrada, e o par de cabeçalhos é a
evidência:

```console
$ curl -s -I http://localhost:8010/assets/index-Cl04VJ3x.js   # 01-build-time, nome com hash
cache-control: public, max-age=31536000, immutable

$ curl -s -I http://localhost:8022/entry.js                   # 02-js-functions, nome estavel
cache-control: no-cache
```

(O hash no nome do primeiro muda a cada build; o segundo é o nome que não pode
mudar.) O `entry.js` precisa ser revalidado a cada carga de página. Com `ETag` e
`304` o custo real de uma revalidação é um round-trip, não os bytes — e
round-trip não é mensurável neste setup (servidor local, mesmo host).
`uncacheableRawBytes`, a métrica que quantificaria essa superfície, é da Task 5
e não foi construída.

### Como o teste se recusa a mentir

A armadilha previsível era um `true` chegando pelo motivo errado. Três guardas
derrubam a medição em vez de publicar (`benchmark/binary-test/verdict.ts`), e
cada um tem a falha construída em `verdict.spec.ts`:

1. **O marcador tem de estar visível ANTES da mutação.** Sem esse controle, um
   seletor quebrado publicaria `false` para todas as formas e pareceria um
   achado. `baselineMarkerVisible: true` nas três.
2. **Navegador e origem têm de concordar.** Se a página mostra o marcador novo e
   nenhum byte servido o contém, o navegador leu cache. Cada leitura usa um
   contexto de navegador novo, e o script compara o DOM com uma varredura dos
   bytes que as portas servem.
3. **`shellArtifactsChanged` entra negado no veredito.** Uma implementação que
   reservisse o shell junto responderia `true` sem a independência que a resposta
   promete.

O script restaura o marcador, desfaz o bump de versão, reinstala e assere que
`git status --porcelain` voltou ao que era. Um benchmark que deixa resíduo
quebra o guarda de determinismo do benchmark seguinte.

## As duas portas vazias são um artefato de prova

No `01-build-time` as portas 8011 e 8012 existem, estão reservadas na tabela e
**não servem nada**. Não é infraestrutura faltando: é a demonstração de que,
nessa forma, o micro frontend não tem origem própria.

```console
$ curl -s -i http://localhost:8011/entry.js
HTTP/1.1 404 Not Found
content-type: text/plain; charset=utf-8

404 not found: /entry.js

$ curl -s -i http://localhost:8012/entry.js
HTTP/1.1 404 Not Found
content-type: text/plain; charset=utf-8

404 not found: /entry.js

$ curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8022/entry.js
200
```

A mesma origem, na forma `02-js-functions`, devolve `200` — e é por ela que a
versão nova do micro frontend chega sem o shell ser reconstruído.

## O que a arquitetura custa

| Forma | Arquivos entregues | Bruto | Gzip | Δ gzip sobre o monólito |
|---|---:|---:|---:|---:|
| `00-monolito` | 3 | 292 372 | 94 860 | 0 |
| `01-build-time` | 3 | 295 405 | 95 728 | **+868** |
| `02-js-functions` | 7 | 297 586 | 97 542 | **+2 682** |

O número publicado em destaque é o **delta**, não o total. As três construções
montam a mesma interface, com o mesmo React e o mesmo Vue, nas mesmas versões,
sob um `yarn.lock` só — então o piso cancela o peso dos frameworks em vez de
escondê-lo. `94 860` dos `97 542` bytes do `02-js-functions` são a aplicação.

**A duplicação que apareceu**, e que é o custo estrutural da entrega separada:
o `02-js-functions` emite **3 módulos em mais de um artefato, 10 898 bytes
renderizados** — `shared/mock-data/seed.ts`, `shared/contracts/events.ts` e
`02-js-functions/bus.ts`. O `01-build-time` emite **0**, porque tem um bundler
só e ele enxerga tudo. É a mesma propriedade que faz o tempo de build
compartilhar framework de graça, vista pelo outro lado.

O método, as decisões de medição e as dez ressalvas com número estão em
[`benchmark/README.md`](benchmark/README.md).

## O domínio

Um shell (container) e **dois** micro frontends, com limites coincidindo com os
contextos limitados do back-end — fatiamento por capacidade de negócio, não por
camada técnica:

| Micro frontend | Framework | Contexto |
|---|---|---|
| `mfe-agenda` | **React** | Agenda do dia do médico |
| `mfe-exames` | **Vue** | Lista e detalhe de exames |

**Frameworks diferentes são de propósito.** É o teste da principal promessa da
abordagem: agnosticismo de tecnologia e migração gradual de legado.

**E a interface é escrita uma vez.** Ela mora em `shared/ui-agenda/` (React) e
`shared/ui-exames/` (Vue), e não sabe que micro frontends existem: nenhum
`createRoot`, nenhum `createApp`, nenhum `window`, nenhum `customElements`. O
que cada forma duplica é a **fiação de integração** — o shell, o carregador e os
dois adaptadores de montagem, arquivos de 15 a 60 linhas. Isto é um desvio
declarado da §5.4 do spec, que descreve `shared/` como design tokens e mock
data; o motivo é o controle metodológico: se cada forma tivesse a própria
agenda, o benchmark mediria três aplicações diferentes e creditaria a diferença
à abordagem de integração.

Um evento atravessa a fronteira, numa direção, sem resposta: `mfe-agenda`
publica `patient-selected` quando o médico escolhe uma consulta, e `mfe-exames`
filtra a lista. Não há store, não há estado retido pelo shell, não há
persistência — estado compartilhado entre micro frontends é item adiado para o
`hospital-integration` (§5.7).

### O contrato, e onde ele é verificado

| Forma | `contractCheckedAt` | O que isso significa |
|---|---|---|
| `01-build-time` | `build` | O pacote publica os próprios tipos; o `tsc` do shell recusa o build se a assinatura do `MountFn` mudar. `01-build-time/shell/contract-guard.ts` existe só para isso |
| `02-js-functions` | `runtime` | `window.renderAgenda` é declarado `unknown` de propósito. `typeof === 'function'` é tudo o que dá para conferir; o resto é afirmação do shell. Trocar o nome do evento não quebra build nenhum — o evento só deixa de chegar |

Essa é, provavelmente, a diferença mais consequente entre as duas formas, e ela
não aparece em nenhum número de bytes.

## Alternativas

| Pasta | Forma de integração | Estado |
|---|---|---|
| `00-monolito/` | nenhuma — o piso de bytes e o controle | **construído** |
| `01-build-time/` | pacote versionado consumido como dependência | **construído** |
| `02-js-functions/` | `entry.js` de nome estável anexando ao `window` | **construído** |
| `03-web-components/` | custom element com shadow root | planejado, não construído |
| `04-iframes/` | documento inteiro, `postMessage` | planejado, não construído |
| `05-module-federation/` | `remoteEntry` carregado em runtime — além da ementa | planejado, não construído |

O `00-monolito` também não está na §5.4 do spec e é adição declarada. Ele existe
porque o repositório faz uma pergunta anterior à das formas — *eu preciso mesmo
de micro frontends?* — e essa pergunta não tem resposta sem o artefato que não
usa micro frontends.

## O que não está construído

Dito aqui para que a ausência seja declarada em vez de descoberta.

**As três formas que faltam.** `03-web-components`, `04-iframes` e
`05-module-federation` estão especificadas nas Tasks 4 e 5 do
[plano de implementação](docs/2026-12-24-plano-de-implementacao.md) e não têm
uma linha de código neste repositório. Elas não aparecem no `results.json`, e o
campo `scope.formsPlannedNotBuilt` as lista explicitamente — nenhuma afirmação
deste README vale para elas.

**As sondas de isolamento.** O vazamento de CSS (`selectorLeaks` e
`inheritedLeaks`) e o isolamento de falha (três sítios × dois modos de shell)
são da Task 4 e dependem das duas formas que *alegam* isolamento. Com três
construções que não isolam nada, as sondas dariam a mesma resposta três vezes.
A folha hostil (`shared/tokens/hostile.css`) e os gatilhos de falha
(`shared/contracts/crash.ts`) são reagentes dessas sondas e também não estão
aqui: cabear um `?crash=` em três artefatos que nada exercita seria meia
funcionalidade, não fundação.

**A configuração `shared`.** O Controle 3 do plano manda construir cada forma
duas vezes — `bundled` e `shared`. Só a `bundled` foi construída, e
`scope.configuration` grava isso. Sem o `05-module-federation`, que é a forma
com compartilhamento de primeira classe, a segunda configuração compararia um
import map escrito à mão contra duas formas que não precisam dele.

**`uncacheableRawBytes`, TTI por Lighthouse, `docker-compose`,
`docs/checklist-independencia.md` e `docs/adr-001`.** Tasks 5 e 6. O ADR não faz
sentido com metade das opções ausentes: ele delimita contexto entre formas, e
três delas não existem.

## Portas

| Forma | Shell | `mfe-agenda` | `mfe-exames` |
|---|---|---|---|
| `00-monolito` | 8000 | — | — |
| `01-build-time` | 8010 | 8011 *(vazia de propósito)* | 8012 *(vazia de propósito)* |
| `02-js-functions` | 8020 | 8021 | 8022 |

Faixa 8000 para não colidir com o `api-styles-lab` (3000–3030). Origem distinta
é parte do que se mede: é ela que torna o carregamento do `02-js-functions`
cross-origin de verdade.

## Ressalvas

As dez com número estão em [`benchmark/README.md`](benchmark/README.md). As
quatro que mudam a leitura deste texto:

1. **O teste binário prova que nenhum artefato do shell precisou mudar — não
   prova deploy independente em produção.** Faltam invalidação de CDN e cache de
   navegador, compatibilidade de contrato ao longo do tempo (um `mfe-exames` que
   mude a forma de `MfeProps` quebra o shell sem rebuild nenhum, e o script não
   enxerga isso) e registry de verdade.
2. **O tarball local é generoso com o `01-build-time`, não severo.** Com `file:`,
   o Yarn reinstala quando os bytes mudam mesmo sob a mesma versão; um registry
   real serviria o `1.0.0` em cache. E com faixa semver a lista de passos cairia
   de 7 para 6 — mudaria o tamanho da lista, não o veredito.
3. **`frameworkCopies` dá 1 React e 1 Vue nas três formas, e é um não-achado
   declarado.** Com React num micro frontend e Vue no outro, nenhum framework
   está presente em dois artefatos: a métrica não tem como disparar aqui.
   Responder "quanto custa duplicar uma dependência compartilhada" exigiria dois
   micro frontends no mesmo framework.
4. **`corsHeadersServed: false`, e a forma funciona assim mesmo.** `<script src>`
   clássico de outra origem não é requisição CORS. O custo de CORS que a
   literatura atribui a esta forma só aparece com `fetch`, `import()` ou
   `crossorigin`.

Além disso: **Chromium apenas**, **nenhuma medição de rede** (nginx não entrou;
os artefatos são servidos por um estático em Node, mesmo host, sem latência),
**sem back-end** (mock data estático, §5.7) e **sem `vue-tsc`** — o ferramental
de template do Vue não acompanha o TypeScript 7, a regra do portfólio é resolver
sem o pacote em vez de rebaixar o compilador, e a compensação é o teste de
render em `shared/ui-exames/ExamesApp.spec.ts`.

## Como rodar

```bash
yarn install --immutable
yarn build       # typecheck + as tres construcoes + deploy para .deploy/
yarn serve       # sobe as sete portas da tabela acima
```

Depois, `http://localhost:8000`, `http://localhost:8010` e
`http://localhost:8020` — a mesma interface, três fiações de integração.

```bash
yarn test        # unitarios, pinos de bytes e as falhas construidas
yarn test:e2e    # a barra funcional, contra os artefatos servidos
yarn depcruise   # as regras de acoplamento como build-breaker
yarn binary-test # a §5.3, com mutacao sentinela e restauracao da arvore
yarn benchmark   # escreve benchmark/results.json
```

**Yarn 4 apenas.** Nunca `npm`, nunca `npx` — nem para o Playwright, cuja
documentação inteira diz `npx playwright install`. O CI falha se um
`package-lock.json` aparecer no diff.

## A barra funcional

Uma suíte verde sobre um servidor quebrado já aconteceu neste portfólio. A
tradução local seria uma demo que "funciona" porque só o shell é real. A barra
funcional (`benchmark/functional-bar/`) roda **as mesmas asserções** contra as
três páginas servidas, com as contagens do seed e nunca com desigualdades:
`toBe(TOTAL_EXAMS)`, jamais `toBeGreaterThan(0)`. Uma forma que não passa nela
não entra no `results.json` — não existe linha parcial.

## Origem acadêmica

Módulo 1 — Arquitetura de Front Ends (Prof. Samuel Martins), **Unidade 3 —
Abordagens arquiteturais**.

Referência primária: [Micro Frontends — Martin Fowler](https://martinfowler.com/articles/micro-frontends.html)

O Yarn Workspaces aqui é **infraestrutura, não o objeto da demonstração** — ele
existe porque o `01-build-time` precisa de identidade de pacote. Monorepo como
tópico da ementa continua sendo do `hospital-integration` (§7.7).

## Stack

TypeScript 7 · React 19 · Vue 3 · Vite 8 · Vitest 5 · Playwright ·
dependency-cruiser · **Yarn 4**

## Relação com os outros repositórios

A camada de apresentação do [`hospital-integration`](../hospital-integration)
usa a forma de integração que vencer aqui. Com três das seis formas construídas,
essa escolha ainda não está fechada.
