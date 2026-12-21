# Micro Frontends — 4 Ways

> As quatro formas de integrar micro frontends, implementadas lado a lado e avaliadas contra o mesmo checklist.
> **Status:** planejamento — ainda sem implementação.

## A decisão que este repositório investiga

Micro frontends prometem independência entre times. A promessa só se cumpre se a **forma de integração** sustentar essa independência — e as quatro formas disponíveis sustentam em graus muito diferentes.

A pergunta que este repositório responde: *dado que eu quero micro frontends, qual mecanismo de integração realmente entrega autonomia, e a que custo?*

E uma pergunta anterior, que o repositório também trata: *eu preciso mesmo de micro frontends?* Adotar a abordagem sem necessidade adiciona complexidade alta sem contrapartida — o próprio material da disciplina alerta para isso.

## Alternativas implementadas

| Pasta | Forma de integração | Mecanismo |
|---|---|---|
| `01-build-time/` | Tempo de build | Cada micro frontend é um pacote npm versionado, consumido como dependência pelo container |
| `02-js-functions/` | Funções JavaScript | Cada bundle anexa uma função de entrada ao `window`; o container escolhe qual renderizar pela rota |
| `03-web-components/` | Web Components | Cada micro frontend expõe um custom element (`<produtos-micro-frontend>`) |
| `04-iframes/` | iframes | Isolamento máximo; comunicação via `postMessage` |

## Como a decisão será medida

Cada alternativa é avaliada contra o **checklist de independência** usado na disciplina:

- Baixo ou nenhum acoplamento
- Alta coesão
- Não assume responsabilidades de outro micro frontend
- Não interfere nem é interferido por outro
- Base de código independente
- Pipeline de build, teste e deploy independente

O ponto crítico — e onde a integração em tempo de build costuma falhar: **se eu alterar um micro frontend, preciso republicar o container?** Se a resposta for sim, a independência de deploy é teórica.

Além do checklist, medições objetivas:

- **Bundle size total** e duplicação de dependências entre micro frontends
- **TTI (Time To Interactive)** via Lighthouse
- **Isolamento de estilo** — o CSS de um vaza para o outro?
- **Isolamento de falha** — se um micro frontend quebra, a página inteira cai?

Resultados versionados em `benchmark/`.

## A decisão registrada

`docs/adr-001-forma-de-integracao.md` — contexto, as quatro opções, a escolha e o que ela custou.

## Origem acadêmica

Módulo 1 — Arquitetura de Front Ends (Prof. Samuel Martins), **Unidade 3 — Abordagens arquiteturais**.

Referência primária da disciplina: [Micro Frontends — Martin Fowler](https://martinfowler.com/articles/micro-frontends.html)

## Relação com os outros repositórios

A camada de apresentação do [`hospital-integration`](../hospital-integration) usa a forma de integração que vencer aqui. A escolha lá aponta para a medição feita neste repositório.

## Roadmap

- [ ] Definir o domínio compartilhado pelas quatro implementações
- [ ] `01-build-time` — pacotes npm + container
- [ ] `02-js-functions` — entry points no `window`
- [ ] `03-web-components` — custom elements
- [ ] `04-iframes` — isolamento e `postMessage`
- [ ] Checklist de independência preenchido para cada forma
- [ ] `benchmark/` — Lighthouse e bundle analysis
- [ ] `docs/adr-001` — decisão final

## Stack

TypeScript · React · Vite

## Como rodar

Ainda não aplicável — o repositório está na fase de definição de escopo.
