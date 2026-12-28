// Seed deterministico do portal. Sem relogio, sem aleatorio: todas as datas sao
// literais de string e todo valor de resultado e fixo. As contagens exportadas
// (TOTAL_APPOINTMENTS, TOTAL_EXAMS, RESULT_ROWS_PER_EXAM) sao o que a barra
// funcional assere nas paginas servidas — igualdade literal, nunca `> 0`.
//
// Vocabulario de dominio em ingles, no padrao ja fixado pelo `api-styles-lab`:
// Patient, Practitioner, Exam, blood_count, requested.

export interface Patient {
  readonly id: string
  readonly name: string
}

export interface Practitioner {
  readonly crm: string
  readonly name: string
  readonly specialty: string
}

export type AppointmentStatus = 'confirmed' | 'waiting' | 'done'

export interface Appointment {
  readonly id: string
  readonly date: string
  readonly time: string
  readonly patientId: string
  readonly practitionerCrm: string
  readonly status: AppointmentStatus
}

export type ExamType = 'blood_count' | 'urinalysis' | 'lipid_panel'
export type ExamStatus = 'requested' | 'collected' | 'released'

export interface ResultRow {
  readonly analyte: string
  readonly value: string
  readonly unit: string
  readonly reference: string
}

export interface Exam {
  readonly id: string
  readonly patientId: string
  readonly type: ExamType
  readonly status: ExamStatus
  readonly requestedAt: string
  readonly results: readonly ResultRow[]
}

export const PATIENTS: readonly Patient[] = [
  { id: 'PAT-00001', name: 'Ana Ribeiro' },
  { id: 'PAT-00002', name: 'Bruno Carvalho' },
  { id: 'PAT-00003', name: 'Carla Nogueira' },
  { id: 'PAT-00004', name: 'Diego Martins' },
]

export const PRACTITIONERS: readonly Practitioner[] = [
  { crm: 'CRM-10001', name: 'Dra. Helena Souza', specialty: 'clinica_medica' },
  { crm: 'CRM-10002', name: 'Dr. Marcos Pinto', specialty: 'cardiologia' },
  { crm: 'CRM-10003', name: 'Dra. Juliana Reis', specialty: 'endocrinologia' },
]

export const CLINIC_DAY = '2026-03-02'

export const APPOINTMENTS: readonly Appointment[] = [
  { id: 'APP-00001', date: CLINIC_DAY, time: '08:00', patientId: 'PAT-00001', practitionerCrm: 'CRM-10001', status: 'confirmed' },
  { id: 'APP-00002', date: CLINIC_DAY, time: '08:30', patientId: 'PAT-00002', practitionerCrm: 'CRM-10001', status: 'confirmed' },
  { id: 'APP-00003', date: CLINIC_DAY, time: '09:00', patientId: 'PAT-00003', practitionerCrm: 'CRM-10002', status: 'waiting' },
  { id: 'APP-00004', date: CLINIC_DAY, time: '09:30', patientId: 'PAT-00004', practitionerCrm: 'CRM-10002', status: 'confirmed' },
  { id: 'APP-00005', date: CLINIC_DAY, time: '10:00', patientId: 'PAT-00002', practitionerCrm: 'CRM-10003', status: 'waiting' },
  { id: 'APP-00006', date: CLINIC_DAY, time: '10:30', patientId: 'PAT-00001', practitionerCrm: 'CRM-10003', status: 'done' },
]

const RESULT_TABLE: Readonly<Record<ExamType, readonly ResultRow[]>> = {
  blood_count: [
    { analyte: 'hemoglobin', value: '13.8', unit: 'g/dL', reference: '12.0 - 16.0' },
    { analyte: 'hematocrit', value: '41.2', unit: '%', reference: '36.0 - 47.0' },
    { analyte: 'leukocytes', value: '7200', unit: '/mm3', reference: '4000 - 11000' },
    { analyte: 'platelets', value: '245000', unit: '/mm3', reference: '150000 - 450000' },
  ],
  urinalysis: [
    { analyte: 'density', value: '1.018', unit: '', reference: '1.005 - 1.030' },
    { analyte: 'ph', value: '6.0', unit: '', reference: '5.0 - 7.0' },
    { analyte: 'proteins', value: 'absent', unit: '', reference: 'absent' },
    { analyte: 'leukocytes', value: '3', unit: '/field', reference: '0 - 5' },
  ],
  lipid_panel: [
    { analyte: 'total_cholesterol', value: '186', unit: 'mg/dL', reference: '< 190' },
    { analyte: 'hdl', value: '54', unit: 'mg/dL', reference: '> 40' },
    { analyte: 'ldl', value: '108', unit: 'mg/dL', reference: '< 130' },
    { analyte: 'triglycerides', value: '122', unit: 'mg/dL', reference: '< 150' },
  ],
}

interface ExamSeedRow {
  readonly id: string
  readonly patientId: string
  readonly type: ExamType
  readonly status: ExamStatus
  readonly requestedAt: string
}

const EXAM_SEED: readonly ExamSeedRow[] = [
  { id: 'EXM-00001', patientId: 'PAT-00001', type: 'blood_count', status: 'released', requestedAt: '2026-03-01' },
  { id: 'EXM-00002', patientId: 'PAT-00002', type: 'blood_count', status: 'released', requestedAt: '2026-03-01' },
  { id: 'EXM-00003', patientId: 'PAT-00002', type: 'urinalysis', status: 'collected', requestedAt: '2026-03-01' },
  { id: 'EXM-00004', patientId: 'PAT-00003', type: 'lipid_panel', status: 'requested', requestedAt: '2026-03-02' },
  { id: 'EXM-00005', patientId: 'PAT-00004', type: 'blood_count', status: 'released', requestedAt: '2026-02-28' },
  { id: 'EXM-00006', patientId: 'PAT-00002', type: 'lipid_panel', status: 'released', requestedAt: '2026-02-27' },
  { id: 'EXM-00007', patientId: 'PAT-00001', type: 'urinalysis', status: 'requested', requestedAt: '2026-03-02' },
  { id: 'EXM-00008', patientId: 'PAT-00003', type: 'blood_count', status: 'collected', requestedAt: '2026-03-01' },
  { id: 'EXM-00009', patientId: 'PAT-00004', type: 'urinalysis', status: 'released', requestedAt: '2026-02-26' },
]

export const EXAMS: readonly Exam[] = EXAM_SEED.map((row) => ({
  ...row,
  results: RESULT_TABLE[row.type],
}))

export function patientName(patientId: string): string {
  const found = PATIENTS.find((p) => p.id === patientId)
  return found === undefined ? patientId : found.name
}

export function practitionerName(crm: string): string {
  const found = PRACTITIONERS.find((p) => p.crm === crm)
  return found === undefined ? crm : found.name
}

export function examsForPatient(patientId: string | null): readonly Exam[] {
  return patientId === null ? EXAMS : EXAMS.filter((e) => e.patientId === patientId)
}

// Contagens nomeadas. Derivadas dos dados para nunca divergirem deles, e
// fixadas em literal por `seed.spec.ts` para que uma mudanca no seed seja uma
// decisao e nao um acidente.
export const TOTAL_APPOINTMENTS = APPOINTMENTS.length
export const TOTAL_EXAMS = EXAMS.length
export const RESULT_ROWS_PER_EXAM = RESULT_TABLE.blood_count.length

// O paciente que a barra funcional usa para verificar que o evento atravessa a
// fronteira entre micro frontends.
export const FOCUS_APPOINTMENT_ID = 'APP-00002'
export const FOCUS_PATIENT_ID = 'PAT-00002'
export const EXAMS_FOR_FOCUS_PATIENT = examsForPatient(FOCUS_PATIENT_ID).length
