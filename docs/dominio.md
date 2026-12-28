# Domínio — o portal hospitalar

O produto é o mesmo nas três construções: um portal com duas capacidades, a
agenda do dia do médico e a lista de exames. Os limites dos micro frontends
coincidem com os contextos limitados do back-end — fatiamento por **capacidade
de negócio**, não por camada técnica.

| Micro frontend | Framework | Contexto |
|---|---|---|
| `mfe-agenda` | React | Agenda do dia do médico |
| `mfe-exames` | Vue | Lista e detalhe de exames |

Dois é o mínimo para expor os problemas *entre* micro frontends. Com um só,
metade das descobertas não aparece; com três, multiplica-se o trabalho sem
descobrir nada novo.

## A interface é a variável de controle

`shared/ui-agenda/` e `shared/ui-exames/` contêm a interface inteira, escrita
uma vez. Elas não sabem que micro frontends existem: exportam um componente
React e um componente Vue, e nada mais — nenhum `createRoot`, nenhum
`createApp`, nenhum `window`, nenhum `customElements.define`.

O que cada forma de integração duplica é a **fiação**: o shell, o carregador e
os dois adaptadores de montagem. São arquivos pequenos, e um leitor compara as
formas abrindo três arquivos curtos em vez de três aplicações inteiras.

Se cada forma tivesse a própria agenda e a própria lista de exames, a medição
de bundle mediria três aplicações diferentes e creditaria a diferença à
abordagem de integração — que é exatamente a armadilha mais provável deste
repositório.

## O seed

`shared/mock-data/seed.ts`. Determinístico: sem relógio, sem aleatório, datas
como literais de string. Exporta as contagens que a barra funcional assere:

| Constante | Valor | Onde é usada |
|---|---:|---|
| `TOTAL_APPOINTMENTS` | 6 | `toBe(TOTAL_APPOINTMENTS)` nas três páginas |
| `TOTAL_EXAMS` | 9 | idem |
| `RESULT_ROWS_PER_EXAM` | 4 | o detalhe do exame |
| `EXAMS_FOR_FOCUS_PATIENT` | 3 | a contagem depois que o evento atravessa |

As contagens são **derivadas** dos arrays para nunca divergirem deles, e
**fixadas em literal** por `seed.spec.ts` para que mudar o seed seja uma decisão
e não um acidente.

## O contrato de montagem

`shared/contracts/mount.ts`:

```ts
export type MountFn = (element: HTMLElement, props: MfeProps) => UnmountFn
```

Dois símbolos, e a superfície não cresce para acomodar atualização de props: o
shell **desmonta e monta de novo** quando o paciente muda. Um contrato maior
seria mais eficiente e mais acoplado, e acoplamento é o que este repositório
está medindo.

`MfeProps.onPatientSelected` é opcional de propósito. Um micro frontend montado
sozinho — critério "base de código independente" do checklist — não precisa de
ninguém escutando para funcionar.

## Comunicação não é estado compartilhado

A §5.7 do spec adia "estado compartilhado entre micro frontends" para o
`hospital-integration`. A §5.4 pede `postMessage` nos iframes. As duas só são
compatíveis se comunicação e estado compartilhado forem coisas distintas.

**Dentro do escopo:** um evento, uma direção, sem resposta. `mfe-agenda` publica
`patient-selected` quando o médico escolhe uma consulta; `mfe-exames` escuta e
filtra. O payload é `{ patientId: string }`.

**Fora do escopo:** qualquer store compartilhado, qualquer estado de sessão ou
perfil detido pelo shell, qualquer sincronização bidirecional, qualquer
persistência.

Sem esse evento, as formas de integração ficariam indistinguíveis na dimensão
mais interessante — é no canal de comunicação que elas divergem de forma
visível:

| Forma | Canal | Verificado em |
|---|---|---|
| `00-monolito` | chamada direta de função | build |
| `01-build-time` | callback passado por props, tipado pelo pacote | build |
| `02-js-functions` | objeto no `window`, por nome de string, payload `unknown` | runtime |

## Glossário português → inglês

Identificadores, nomes de arquivo, nomes de evento, chaves de `results.json` e
descrições de teste são em inglês; comentários, README e `docs/` em português.
O vocabulário de domínio segue o que o `api-styles-lab` já fixou.

| Português | Inglês (no código) |
|---|---|
| paciente | `Patient` |
| médico / solicitante | `Practitioner`, `practitionerCrm` |
| consulta | `Appointment` |
| exame | `Exam` |
| hemograma | `blood_count` |
| urina tipo I | `urinalysis` |
| perfil lipídico | `lipid_panel` |
| solicitado | `requested` |
| coletado | `collected` |
| liberado | `released` |
| analito | `analyte` |
| valor de referência | `reference` |

## Yarn Workspaces aqui é infraestrutura

Três pacotes são workspaces: `01-build-time/mfe-agenda`,
`01-build-time/mfe-exames` e `01-build-time/shell`. Eles existem porque a
integração em tempo de build **precisa de identidade de pacote** — é isso que
está sob demonstração. O `00-monolito` e o `02-js-functions` não são workspaces,
porque não precisam ser.

Monorepo como tópico da ementa continua sendo do `hospital-integration` (§7.7 do
spec). Um leitor que encontre Workspaces nos dois repositórios precisa encontrar
esta frase.
