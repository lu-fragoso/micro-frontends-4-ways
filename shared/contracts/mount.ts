// O contrato de montagem. E a superficie que todo adaptador de integracao
// implementa — e e deliberadamente minuscula: duas funcoes e um objeto de
// props. Quanto menor esta superficie, menor o acoplamento entre o shell e o
// micro frontend, e e por isso que ela nao cresce para acomodar atualizacao de
// props: o shell desmonta e monta de novo quando o paciente muda.
//
// Nao ha store, nao ha estado retido pelo shell. Ver "A interpretacao da §5.7"
// no plano: comunicacao nao e estado compartilhado.

import type { PatientSelected } from './events.ts'

export interface MfeProps {
  /** Filtro corrente. `null` significa "sem filtro". */
  readonly patientId: string | null
  /**
   * Canal de saida do micro frontend. Opcional de proposito: um micro frontend
   * montado sozinho (base de codigo independente) nao precisa de ninguem
   * escutando para funcionar.
   */
  readonly onPatientSelected?: (event: PatientSelected) => void
}

export type UnmountFn = () => void

export type MountFn = (element: HTMLElement, props: MfeProps) => UnmountFn
