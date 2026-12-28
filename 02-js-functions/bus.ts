// O barramento minimo da forma FUNCOES JAVASCRIPT.
//
// Este arquivo e compilado TRES vezes — uma em cada bundle — e as tres copias
// nunca se encontram enquanto modulo. O que elas compartilham e um objeto no
// `window` e uma string com o nome do evento. Trocar `'patient-selected'` por
// `'patientSelected'` num dos lados nao quebra nenhum build: o evento
// simplesmente deixa de chegar, em silencio. E o preco desta forma de
// integracao, e esta escrito no codigo em vez de so no README.

export interface MfeBus {
  publish(eventName: string, payload: unknown): void
  subscribe(eventName: string, handler: (payload: unknown) => void): () => void
}

function isBus(value: unknown): value is MfeBus {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as MfeBus).publish === 'function' &&
    typeof (value as MfeBus).subscribe === 'function'
  )
}

export function ensureBus(): MfeBus {
  const existing = window.__MFE_BUS__
  if (isBus(existing)) return existing

  const handlers = new Map<string, Set<(payload: unknown) => void>>()
  const bus: MfeBus = {
    publish(eventName, payload) {
      for (const handler of handlers.get(eventName) ?? []) handler(payload)
    },
    subscribe(eventName, handler) {
      const set = handlers.get(eventName) ?? new Set()
      set.add(handler)
      handlers.set(eventName, set)
      return () => {
        set.delete(handler)
      }
    },
  }
  window.__MFE_BUS__ = bus
  return bus
}
