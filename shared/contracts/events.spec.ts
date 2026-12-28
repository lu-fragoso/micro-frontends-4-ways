import { describe, expect, it } from 'vitest'
import { PATIENT_SELECTED, isPatientSelected } from './events.ts'

describe('patient-selected contract', () => {
  it('names the event with the string the runtime bus uses', () => {
    expect(PATIENT_SELECTED).toBe('patient-selected')
  })

  it('accepts a well formed payload', () => {
    expect(isPatientSelected({ patientId: 'PAT-00002' })).toBe(true)
  })

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['a string', 'PAT-00002'],
    ['an empty object', {}],
    ['a numeric patientId', { patientId: 7 }],
    ['an array', ['PAT-00002']],
  ])('rejects %s', (_label, payload) => {
    expect(isPatientSelected(payload)).toBe(false)
  })
})
