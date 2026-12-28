// `00-monolito` — o piso de bytes e o controle da comparacao.
//
// As duas interfaces sao montadas direto, pelo proprio codigo da aplicacao. O
// evento `patient-selected` e uma chamada de funcao: o React chama o callback,
// o callback remonta o componente Vue com outro filtro. Nenhum pacote, nenhuma
// origem remota, nenhum contrato de montagem.
//
// Tudo o que as outras formas pesam a mais que isto e o custo da arquitetura —
// e por isso o numero publicado em destaque e `deltaOverMonolithGzip`, e nao o
// total.

import { createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { createApp, type App } from 'vue'
import type { PatientSelected } from '@shared/contracts/events.ts'
import { AgendaApp } from '@shared/ui-agenda/AgendaApp.tsx'
import ExamesApp from '@shared/ui-exames/ExamesApp.vue'
import '@shared/tokens/tokens.css'

type Route = 'portal' | 'agenda' | 'exames'

function requireSlot(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector)
  if (element === null) {
    throw new Error('portal slot ' + selector + ' is missing from index.html')
  }
  return element
}

const slotAgenda = requireSlot('#slot-agenda')
const slotExames = requireSlot('#slot-exames')

let selectedPatientId: string | null = null
let agendaRoot: Root | null = null
let examesApp: App | null = null

function readRoute(): Route {
  const hash = window.location.hash.replace(/^#\/?/, '')
  return hash === 'agenda' || hash === 'exames' ? hash : 'portal'
}

function onPatientSelected(event: PatientSelected): void {
  selectedPatientId = event.patientId
  renderExames()
}

function renderAgenda(visible: boolean): void {
  if (!visible) {
    agendaRoot?.unmount()
    agendaRoot = null
    slotAgenda.hidden = true
    return
  }
  slotAgenda.hidden = false
  agendaRoot ??= createRoot(slotAgenda)
  agendaRoot.render(createElement(AgendaApp, { onPatientSelected }))
}

function renderExames(visible = !slotExames.hidden): void {
  examesApp?.unmount()
  examesApp = null
  if (!visible) {
    slotExames.hidden = true
    return
  }
  slotExames.hidden = false
  examesApp = createApp(ExamesApp, { patientId: selectedPatientId })
  examesApp.mount(slotExames)
}

function render(): void {
  const route = readRoute()
  for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-route]')) {
    if (link.dataset['route'] === route) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
  }
  renderAgenda(route === 'portal' || route === 'agenda')
  renderExames(route === 'portal' || route === 'exames')
}

window.addEventListener('hashchange', render)
render()
