// Ponto de entrada do `mfe-agenda` na forma FUNCOES JAVASCRIPT.
//
// Constroi para um arquivo de nome ESTAVEL (`entry.js`, sem hash de conteudo)
// e anexa a funcao de montagem ao `window`. O nome estavel e o que torna o
// deploy independente possivel — e tambem o que impede o arquivo de ser
// servido com cache imutavel, porque uma URL que nao muda precisa ser
// revalidada a cada carregamento de pagina. Os dois fatos sao a mesma decisao.
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { PATIENT_SELECTED } from '@shared/contracts/events.ts'
import type { MountFn } from '@shared/contracts/mount.ts'
import { AgendaApp } from '@shared/ui-agenda/AgendaApp.tsx'
import { ensureBus } from '../bus.ts'

const mount: MountFn = (element, props) => {
  const bus = ensureBus()
  const root = createRoot(element)
  root.render(
    createElement(AgendaApp, {
      onPatientSelected: (event) => {
        props.onPatientSelected?.(event)
        // Publicado por nome, com payload `unknown` do outro lado.
        bus.publish(PATIENT_SELECTED, event)
      },
    }),
  )
  return () => {
    root.unmount()
  }
}

window.renderAgenda = mount
