// Adaptador de montagem do `mfe-exames` na forma TEMPO DE BUILD.
// Mesma regra do `mfe-agenda`: o Vue fica externo e o shell o fornece.
import { createApp } from 'vue'
import type { MountFn } from '@shared/contracts/mount.ts'
import ExamesApp from '@shared/ui-exames/ExamesApp.vue'

export const mount: MountFn = (element, props) => {
  const app = createApp(ExamesApp, { patientId: props.patientId })
  app.mount(element)
  return () => {
    app.unmount()
  }
}
