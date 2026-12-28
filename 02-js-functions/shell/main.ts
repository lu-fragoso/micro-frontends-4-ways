// Shell da forma FUNCOES JAVASCRIPT.
//
// Os dois micro frontends chegaram por `<script>` de outra origem e deixaram
// uma funcao no `window`. O shell escolhe qual montar pela rota, e e so isso
// que ele sabe sobre eles: nao importou nenhum modulo deles, nao conhece os
// tipos deles e nao foi reconstruido quando eles mudaram.
//
// O preco esta nas tres linhas de `asMountFn`: o contrato existe so em tempo
// de execucao.
import { PATIENT_SELECTED, isPatientSelected } from '@shared/contracts/events.ts'
import type { MountFn, UnmountFn } from '@shared/contracts/mount.ts'
import { ensureBus } from '../bus.ts'
import '@shared/tokens/tokens.css'

type Route = 'portal' | 'agenda' | 'exames'

function asMountFn(candidate: unknown, name: string): MountFn {
  if (typeof candidate !== 'function') {
    throw new Error(`micro frontend entry point window.${name} is missing or not callable`)
  }
  // Afirmacao, nao verificacao: `typeof === 'function'` e tudo o que da para
  // conferir em runtime. Aridade e forma das props ficam por conta da
  // convencao entre os dois times.
  return candidate as MountFn
}

const mountAgenda = asMountFn(window.renderAgenda, 'renderAgenda')
const mountExames = asMountFn(window.renderExames, 'renderExames')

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

function renderAgenda(visible: boolean): void {
  if (!visible) {
    unmountAgenda?.()
    unmountAgenda = null
    slotAgenda.hidden = true
    return
  }
  slotAgenda.hidden = false
  unmountAgenda ??= mountAgenda(slotAgenda, { patientId: null })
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

// O evento atravessa a fronteira por um objeto no `window`, por nome de
// string. `isPatientSelected` e a unica verificacao que existe — e ela mora na
// ponta receptora porque nao ha outro lugar onde pudesse morar.
ensureBus().subscribe(PATIENT_SELECTED, (payload) => {
  if (!isPatientSelected(payload)) return
  selectedPatientId = payload.patientId
  renderExames(!slotExames.hidden)
})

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
