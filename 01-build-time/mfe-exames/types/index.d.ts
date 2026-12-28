// A superficie de tipos PUBLICADA do pacote `mfe-exames`.
//
// Um pacote publicado leva os proprios tipos: quem instala nao tem acesso ao
// `shared/contracts/` deste repositorio. Essa duplicacao e real e e o que
// permite ao shell verificar o contrato em tempo de BUILD — a propriedade que
// `forms[].contractCheckedAt` grava para esta forma.
//
// O risco da duplicacao e divergir do contrato compartilhado em silencio. Ele
// esta fechado por `01-build-time/shell/contract-guard.ts`, que falha o `tsc`
// se as duas assinaturas deixarem de ser mutuamente atribuiveis.
export interface PatientSelected {
  readonly patientId: string
}

export interface MfeProps {
  readonly patientId: string | null
  readonly onPatientSelected?: (event: PatientSelected) => void
}

export type UnmountFn = () => void

export type MountFn = (element: HTMLElement, props: MfeProps) => UnmountFn

export declare const mount: MountFn
