// Adaptador de montagem do `mfe-agenda` na forma TEMPO DE BUILD.
//
// A interface vem de `shared/ui-agenda` e nao sabe que micro frontends
// existem. O que esta forma acrescenta e isto: um `mount` exportado como API
// publica de um PACOTE VERSIONADO, que o shell consome como dependencia. O
// framework fica externo — quem instala o pacote fornece o React —, e e por
// isso que o tempo de build compartilha dependencia de graca: existe um
// bundler so, e ele enxerga tudo.
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { MountFn } from '@shared/contracts/mount.ts'
import { AgendaApp } from '@shared/ui-agenda/AgendaApp.tsx'

export const mount: MountFn = (element, props) => {
  const root = createRoot(element)
  root.render(createElement(AgendaApp, { onPatientSelected: props.onPatientSelected }))
  return () => {
    root.unmount()
  }
}
