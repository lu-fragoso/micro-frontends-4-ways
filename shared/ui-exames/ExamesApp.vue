<!--
  A lista e o detalhe de exames, escritos uma vez. Mesma regra da agenda: este
  SFC nao chama `createApp`, nao toca em `window` e nao registra custom
  element. Montar e responsabilidade do adaptador de cada forma.

  O atributo `data-build-marker` existe para o teste binario da §5.3: e por ele
  que o Playwright descobre, na pagina composta e servida, QUAL versao do
  `mfe-exames` o shell esta de fato mostrando.
-->
<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Exam } from '../mock-data/seed.ts'
import { examsForPatient, patientName } from '../mock-data/seed.ts'
import { EXAMES_BUILD_MARKER } from './build-marker.ts'
import './exames.css'

const props = withDefaults(defineProps<{ patientId?: string | null }>(), {
  patientId: null,
})

const openExamId = ref<string | null>(null)

const exams = computed<readonly Exam[]>(() => examsForPatient(props.patientId ?? null))

const openExam = computed<Exam | null>(
  () => exams.value.find((exam) => exam.id === openExamId.value) ?? null,
)

function toggle(examId: string): void {
  openExamId.value = openExamId.value === examId ? null : examId
}
</script>

<template>
  <section
    class="exames"
    data-testid="exames-root"
    :data-build-marker="EXAMES_BUILD_MARKER"
    :data-patient-filter="props.patientId ?? 'all'"
  >
    <h2 class="exames__title">Exames</h2>
    <p class="exames__filter">
      {{ props.patientId === null ? 'Todos os pacientes' : patientName(props.patientId) }}
    </p>
    <ul class="exames__list">
      <li v-for="exam in exams" :key="exam.id">
        <button
          type="button"
          class="exames__row"
          data-testid="exam-row"
          :data-exam-id="exam.id"
          :aria-expanded="openExamId === exam.id"
          @click="toggle(exam.id)"
        >
          <span class="exames__id">{{ exam.id }}</span>
          <span>
            {{ exam.type }}
            <span class="exames__patient">{{ patientName(exam.patientId) }}</span>
          </span>
          <span class="exames__status">{{ exam.status }}</span>
        </button>
      </li>
    </ul>
    <div v-if="openExam !== null" class="exames__detail" data-testid="exam-detail">
      <table class="exames__table">
        <thead>
          <tr>
            <th>analyte</th>
            <th>value</th>
            <th>unit</th>
            <th>reference</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in openExam.results" :key="row.analyte" data-testid="result-row">
            <td>{{ row.analyte }}</td>
            <td>{{ row.value }}</td>
            <td>{{ row.unit }}</td>
            <td>{{ row.reference }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
