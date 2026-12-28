// Ponto de entrada do `mfe-exames` na forma FUNCOES JAVASCRIPT.
// Mesma regra: `entry.js` com nome estavel e a funcao de montagem no `window`.
//
// Este e o micro frontend que o teste binario da §5.3 altera: reconstruir ESTE
// bundle e copiar ESTE arquivo para a origem 8022 e tudo o que separa a
// mutacao do marcador aparecendo na pagina composta.
import { createApp } from 'vue'
import type { MountFn } from '@shared/contracts/mount.ts'
import ExamesApp from '@shared/ui-exames/ExamesApp.vue'

const mount: MountFn = (element, props) => {
  const app = createApp(ExamesApp, { patientId: props.patientId })
  app.mount(element)
  return () => {
    app.unmount()
  }
}

window.renderExames = mount
