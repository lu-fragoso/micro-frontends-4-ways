# Micro Frontends — 4 Ways

> As quatro formas de integrar micro frontends do artigo do Fowler — mais a quinta que o mercado adotou — implementadas lado a lado e avaliadas contra o mesmo checklist.
> **Status:** planejamento — ainda sem implementação.

## A decisão que este repositório investiga

Micro frontends prometem independência entre times. A promessa só se cumpre se a **forma de integração** sustentar essa independência — e as formas disponíveis sustentam em graus muito diferentes.

A pergunta que este repositório responde: *dado que eu quero micro frontends, qual mecanismo de integração realmente entrega autonomia, e a que custo?*

E uma pergunta anterior, que o repositório também trata: *eu preciso mesmo de micro frontends?* Adotar a abordagem sem necessidade adiciona complexidade alta sem contrapartida — o próprio material da disciplina alerta para isso.

## O domínio

Um shell (container) e **dois** micro frontends, com limites coincidindo com os contextos limitados do back-end — fatiamento por capacidade de negócio, não por camada técnica:

| Micro frontend | Framework | Contexto |
|---|---|---|
| `mfe-agenda` | **React** | Agenda do dia do médico |
| `mfe-exames` | **Vue** | Lista e detalhe de exames |

Dois é o mínimo para expor os problemas *entre* micro frontends — vazamento de CSS, colisão de dependência, isolamento de falha. Com um só, metade das descobertas não aparece.

**Frameworks diferentes são de propósito.** É o teste da principal promessa da abordagem: agnosticismo de tecnologia e migração gradual de legado. Se os dois fossem React, as formas de integração pareceriam equivalentes. Com React e Vue, a integração em tempo de build empacota os dois frameworks juntos e o custo aparece no número — descoberta que a medição produz, não que o autor afirma.

## Alternativas implementadas

| Pasta | Forma de integração | Mecanismo |
|---|---|---|
| `01-build-time/` | Tempo de build | Cada micro frontend é um pacote versionado no registry, consumido como dependência pelo container |
| `02-js-functions/` | Funções JavaScript | Cada bundle anexa uma função de entrada ao `window`; o container escolhe qual renderizar pela rota |
| `03-web-components/` | Web Components | Cada micro frontend expõe um custom element (`<exames-micro-frontend>`) |
| `04-iframes/` | iframes | Isolamento máximo; comunicação via `postMessage` |
| `05-module-federation/` | Module Federation | **Além da ementa.** Carregamento remoto em tempo de execução via Webpack 5 / Vite |

### Sobre o quinto

A disciplina lista quatro formas, seguindo o artigo do Fowler. A resposta de produção mais usada atualmente é uma quinta, ausente da ementa: **Module Federation**.

Ela entra aqui marcada como extensão. Cobrir a teoria do artigo seminal e também o que o mercado de fato adotou são duas coisas diferentes, e este repositório faz as duas.

## O teste binário

Além do checklist, existe uma pergunta que separa integração real de integração de fachada:

> Altero o `mfe-exames` e faço deploy só dele. O shell reflete a mudança **sem rebuild**?

Funções JS, web components, iframes e Module Federation: sim. Tempo de build: **não** — exige bump de versão, reinstalação e republicação do shell. A independência de pipeline que a abordagem promete é, nesse caso, teórica.

É o achado mais importante do repositório, e é verificável em vez de opinativo.

## Como a decisão será medida

Cada alternativa é avaliada contra o **checklist de independência** usado na disciplina:

- Baixo ou nenhum acoplamento
- Alta coesão
- Não assume responsabilidades de outro micro frontend
- Não interfere nem é interferido por outro
- Base de código independente
- Pipeline de build, teste e deploy independente

Além do checklist, medições objetivas:

- **Bundle size total** e duplicação de dependências entre micro frontends
- **TTI (Time To Interactive)** via Lighthouse
- **Isolamento de estilo** — o CSS de um vaza para o outro?
- **Isolamento de falha** — se um micro frontend quebra, a página inteira cai?

Resultados versionados em `benchmark/`.

## A decisão registrada

`docs/adr-001-forma-de-integracao.md` — contexto, as cinco opções, a escolha e o que ela custou.

## Origem acadêmica

Módulo 1 — Arquitetura de Front Ends (Prof. Samuel Martins), **Unidade 3 — Abordagens arquiteturais**.

Referência primária da disciplina: [Micro Frontends — Martin Fowler](https://martinfowler.com/articles/micro-frontends.html)

## Relação com os outros repositórios

A camada de apresentação do [`hospital-integration`](../hospital-integration) usa a forma de integração que vencer aqui. A escolha lá aponta para a medição feita neste repositório.

## Roadmap

- [ ] `shared/` — design tokens e mock data idênticos para todas as formas
- [ ] `01-build-time` — pacotes versionados + container
- [ ] `02-js-functions` — entry points no `window`
- [ ] `03-web-components` — custom elements
- [ ] `04-iframes` — isolamento e `postMessage`
- [ ] `05-module-federation` — carregamento remoto (além da ementa)
- [ ] Teste de deploy independente aplicado às cinco
- [ ] Checklist de independência preenchido para cada forma
- [ ] `benchmark/` — Lighthouse, bundle analysis, isolamento de CSS e de falha
- [ ] `docs/adr-001` — decisão final

## Stack

TypeScript · React · Vue · Vite · **Yarn 4**

## Como rodar

Ainda não aplicável — o repositório está na fase de definição de escopo.
