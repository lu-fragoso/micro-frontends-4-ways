// Shell da forma TEMPO DE BUILD.
//
// Os dois micro frontends sao importados como dependencias: `mfe-agenda` e
// `mfe-exames` resolvem em `node_modules`, instalados a partir dos tarballs de
// `01-build-time/registry/`. O bundler do shell enxerga o codigo dos dois e os
// empacota junto — com o React e o Vue resolvidos uma unica vez, porque os
// pacotes declaram os frameworks como `peerDependencies` e nao os embarcam.
//
// Consequencia direta, e e o achado desta forma: publicar uma versao nova do
// `mfe-exames` nao muda um byte do que esta pagina serve. O artefato do shell
// so muda depois de bump de versao, reinstalacao e reconstrucao do shell.
import { mount as mountAgenda } from 'mfe-agenda'
import { mount as mountExames } from 'mfe-exames'
import type { PatientSelected } from '@shared/contracts/events.ts'
import type { UnmountFn } from '@shared/contracts/mount.ts'
import 'mfe-agenda/style.css'
import 'mfe-exames/style.css'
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
let unmountAgenda: UnmountFn | null = null
let unmountExames: UnmountFn | null = null

function readRoute(): Route {
  const hash = window.location.hash.replace(/^#\/?/, '')
  return hash === 'agenda' || hash === 'exames' ? hash : 'portal'
}

// O callback e passado por props e o TypeScript do shell verifica a assinatura
// contra os tipos publicados pelo pacote. Um nome de campo errado aqui e erro
// de compilacao, nao surpresa em producao.
function onPatientSelected(event: PatientSelected): void {
  selectedPatientId = event.patientId
  renderExames(!slotExames.hidden)
}

function renderAgenda(visible: boolean): void {
  if (!visible) {
    unmountAgenda?.()
    unmountAgenda = null
    slotAgenda.hidden = true
    return
  }
  slotAgenda.hidden = false
  unmountAgenda ??= mountAgenda(slotAgenda, { patientId: null, onPatientSelected })
}

function renderExames(visible: boolean): void {
  unmountExames?.()
  unmountExames = null
  if (!visible) {
    slotExames.hidden = true
    return
  }
  slotExames.hidden = false
  unmountExames = mountExames(slotExames, { patientId: selectedPatientId })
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
