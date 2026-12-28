// Este spec faz dois trabalhos.
//
// O primeiro e o obvio: verificar lista, filtro e detalhe.
//
// O segundo e a compensacao declarada pela ausencia do `vue-tsc`. Sem ele, o
// template do SFC NAO passa por checagem estatica de tipos — um `{{ exam.tipo }}`
// escrito errado nao quebraria o build. O render de verdade, aqui, e o que
// restou pegando erro de template, e por isso este arquivo monta o componente
// em tres estados (sem filtro, com filtro, com detalhe aberto) em vez de so
// contar linhas num deles.

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import {
  EXAMS,
  EXAMS_FOR_FOCUS_PATIENT,
  FOCUS_PATIENT_ID,
  RESULT_ROWS_PER_EXAM,
  TOTAL_EXAMS,
} from '../mock-data/seed.ts'
import { EXAMES_BUILD_MARKER } from './build-marker.ts'
import ExamesApp from './ExamesApp.vue'

describe('ExamesApp', () => {
  it('renders exactly one row per seeded exam when unfiltered', () => {
    const wrapper = mount(ExamesApp)
    expect(wrapper.findAll('[data-testid="exam-row"]')).toHaveLength(TOTAL_EXAMS)
  })

  it('filters the list down to the exams of the selected patient', () => {
    const wrapper = mount(ExamesApp, { props: { patientId: FOCUS_PATIENT_ID } })
    const rows = wrapper.findAll('[data-testid="exam-row"]')
    expect(rows).toHaveLength(EXAMS_FOR_FOCUS_PATIENT)
    for (const row of rows) {
      const examId = row.attributes('data-exam-id')
      expect(EXAMS.find((exam) => exam.id === examId)?.patientId).toBe(FOCUS_PATIENT_ID)
    }
  })

  it('opens the detail with every result row of the exam', async () => {
    const wrapper = mount(ExamesApp)
    expect(wrapper.find('[data-testid="exam-detail"]').exists()).toBe(false)

    await wrapper.findAll('[data-testid="exam-row"]')[0]?.trigger('click')

    expect(wrapper.find('[data-testid="exam-detail"]').exists()).toBe(true)
    expect(wrapper.findAll('[data-testid="result-row"]')).toHaveLength(RESULT_ROWS_PER_EXAM)
  })

  it('closes the detail when the same exam is clicked again', async () => {
    const wrapper = mount(ExamesApp)
    const row = wrapper.findAll('[data-testid="exam-row"]')[0]
    await row?.trigger('click')
    await row?.trigger('click')
    expect(wrapper.find('[data-testid="exam-detail"]').exists()).toBe(false)
  })

  // O atributo que o teste binario da §5.3 le na pagina servida. Se o SFC
  // parar de renderiza-lo, o teste binario passaria a medir a ausencia do
  // atributo em vez da versao do micro frontend — e responderia `false` para
  // todas as formas, por um motivo diferente do que o nome promete.
  it('renders the build marker the binary test reads', () => {
    const wrapper = mount(ExamesApp)
    expect(wrapper.get('[data-testid="exames-root"]').attributes('data-build-marker')).toBe(
      EXAMES_BUILD_MARKER,
    )
  })
})
