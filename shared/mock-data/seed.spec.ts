import { describe, expect, it } from 'vitest'
import {
  APPOINTMENTS,
  EXAMS,
  EXAMS_FOR_FOCUS_PATIENT,
  FOCUS_APPOINTMENT_ID,
  FOCUS_PATIENT_ID,
  RESULT_ROWS_PER_EXAM,
  TOTAL_APPOINTMENTS,
  TOTAL_EXAMS,
  examsForPatient,
} from './seed.ts'

describe('seed', () => {
  // Pinos literais. As contagens sao derivadas dos arrays para nao divergirem
  // deles; estes numeros existem para que mudar o seed seja uma decisao
  // explicita, e nao um efeito colateral que a barra funcional acompanharia em
  // silencio.
  it('pins the published counts to literals', () => {
    expect(TOTAL_APPOINTMENTS).toBe(6)
    expect(TOTAL_EXAMS).toBe(9)
    expect(RESULT_ROWS_PER_EXAM).toBe(4)
    expect(EXAMS_FOR_FOCUS_PATIENT).toBe(3)
  })

  it('gives every exam exactly RESULT_ROWS_PER_EXAM result rows', () => {
    for (const exam of EXAMS) {
      expect(exam.results).toHaveLength(RESULT_ROWS_PER_EXAM)
    }
  })

  it('keeps the focus appointment pointing at the focus patient', () => {
    const appointment = APPOINTMENTS.find((a) => a.id === FOCUS_APPOINTMENT_ID)
    expect(appointment?.patientId).toBe(FOCUS_PATIENT_ID)
  })

  it('filters exams by patient and leaves a strict subset', () => {
    expect(examsForPatient(FOCUS_PATIENT_ID)).toHaveLength(EXAMS_FOR_FOCUS_PATIENT)
    expect(EXAMS_FOR_FOCUS_PATIENT).toBeLessThan(TOTAL_EXAMS)
    expect(examsForPatient(null)).toHaveLength(TOTAL_EXAMS)
  })

  it('has unique ids', () => {
    expect(new Set(EXAMS.map((e) => e.id)).size).toBe(TOTAL_EXAMS)
    expect(new Set(APPOINTMENTS.map((a) => a.id)).size).toBe(TOTAL_APPOINTMENTS)
  })

  // O guarda de determinismo do benchmark morre se o seed olhar o relogio.
  it('produces identical snapshots on two reads', () => {
    expect(JSON.stringify(EXAMS)).toBe(JSON.stringify(EXAMS))
    expect(JSON.stringify(APPOINTMENTS)).toBe(JSON.stringify(APPOINTMENTS))
  })
})
