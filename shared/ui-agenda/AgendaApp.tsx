// A agenda inteira, escrita uma vez. Ela NAO sabe que micro frontends existem:
// nao chama `createRoot`, nao toca em `window`, nao registra custom element.
// Exporta um componente React e nada mais — montar e responsabilidade do
// adaptador de cada forma de integracao, e e la que as formas diferem.

import { useState } from 'react'
import type { PatientSelected } from '../contracts/events.ts'
import {
  APPOINTMENTS,
  CLINIC_DAY,
  patientName,
  practitionerName,
} from '../mock-data/seed.ts'
import './agenda.css'

export interface AgendaAppProps {
  readonly onPatientSelected?: (event: PatientSelected) => void
}

export function AgendaApp({ onPatientSelected }: AgendaAppProps) {
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string | null>(null)

  return (
    <section className="agenda" data-testid="agenda-root">
      <h2 className="agenda__title">Agenda do dia</h2>
      <p className="agenda__day">{CLINIC_DAY}</p>
      <ul className="agenda__list">
        {APPOINTMENTS.map((appointment) => (
          <li key={appointment.id}>
            <button
              type="button"
              className="agenda__row"
              data-testid="appointment-row"
              data-appointment-id={appointment.id}
              aria-pressed={selectedAppointmentId === appointment.id}
              onClick={() => {
                setSelectedAppointmentId(appointment.id)
                onPatientSelected?.({ patientId: appointment.patientId })
              }}
            >
              <span className="agenda__time">{appointment.time}</span>
              <span>
                {patientName(appointment.patientId)}
                <span className="agenda__practitioner">
                  {practitionerName(appointment.practitionerCrm)}
                </span>
              </span>
              <span className="agenda__status">{appointment.status}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
