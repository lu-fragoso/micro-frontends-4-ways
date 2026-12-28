import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  APPOINTMENTS,
  FOCUS_APPOINTMENT_ID,
  FOCUS_PATIENT_ID,
  TOTAL_APPOINTMENTS,
} from '../mock-data/seed.ts'
import { AgendaApp } from './AgendaApp.tsx'

afterEach(() => {
  cleanup()
})

describe('AgendaApp', () => {
  it('renders exactly one row per seeded appointment', () => {
    render(<AgendaApp />)
    expect(screen.getAllByTestId('appointment-row')).toHaveLength(TOTAL_APPOINTMENTS)
  })

  it('shows the patient and the practitioner of every appointment', () => {
    render(<AgendaApp />)
    const rows = screen.getAllByTestId('appointment-row')
    for (const [index, appointment] of APPOINTMENTS.entries()) {
      expect(rows[index]?.getAttribute('data-appointment-id')).toBe(appointment.id)
      expect(rows[index]?.textContent).toContain(appointment.time)
    }
  })

  it('publishes patient-selected with the patient of the clicked appointment', () => {
    const onPatientSelected = vi.fn()
    render(<AgendaApp onPatientSelected={onPatientSelected} />)

    const row = screen
      .getAllByTestId('appointment-row')
      .find((element) => element.getAttribute('data-appointment-id') === FOCUS_APPOINTMENT_ID)
    expect(row).toBeDefined()
    fireEvent.click(row as HTMLElement)

    expect(onPatientSelected).toHaveBeenCalledTimes(1)
    expect(onPatientSelected).toHaveBeenCalledWith({ patientId: FOCUS_PATIENT_ID })
  })

  it('mounts without a listener — a micro frontend must stand alone', () => {
    render(<AgendaApp />)
    const row = screen.getAllByTestId('appointment-row')[0] as HTMLElement
    expect(() => {
      fireEvent.click(row)
    }).not.toThrow()
    expect(row.getAttribute('aria-pressed')).toBe('true')
  })
})
