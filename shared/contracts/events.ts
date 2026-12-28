// Um evento, uma direcao, sem resposta.
//
// `mfe-agenda` publica quando o medico escolhe uma consulta; `mfe-exames`
// escuta e filtra a lista. Nao ha reply, nao ha request/response, nao ha
// estado retido fora do estado local de cada micro frontend. Estado
// compartilhado entre micro frontends e item adiado para o
// `hospital-integration` (§5.7 do spec).

export const PATIENT_SELECTED = 'patient-selected'

export interface PatientSelected {
  readonly patientId: string
}

/**
 * Validacao na ponta receptora. Existe porque em `02-js-functions` o barramento
 * e um objeto no `window` e o payload chega como `unknown`: o contrato so
 * existe em tempo de execucao. Em `00-monolito` e `01-build-time` o TypeScript
 * ja verificou a mesma forma no build do shell — e esta e exatamente a
 * diferenca gravada em `forms[].contractCheckedAt`.
 */
export function isPatientSelected(value: unknown): value is PatientSelected {
  return (
    typeof value === 'object' &&
    value !== null &&
    'patientId' in value &&
    typeof (value as { patientId: unknown }).patientId === 'string'
  )
}
