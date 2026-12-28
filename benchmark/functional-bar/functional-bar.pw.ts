// A BARRA FUNCIONAL.
//
// Existe por causa de um modo de falha que este portfolio ja produziu: uma
// suite verde sobre um servidor que respondia 500 em toda requisicao. A versao
// local dessa falha seria uma demo que "funciona" porque so o shell e real —
// tres shells com roteamento bonito, dois micro frontends que renderizam um
// titulo e nada mais, tres builds verdes e um `results.json` comparando bytes
// de aplicacoes que nao fazem a mesma coisa.
//
// As asercoes abaixo sao IDENTICAS para as tres formas e usam as contagens
// exportadas pelo seed — `toBe(TOTAL_EXAMS)`, nunca `toBeGreaterThan(0)`. Uma
// forma que nao passa aqui NAO entra no `results.json`: nao existe linha
// parcial.
//
// Tudo roda contra o artefato construido e servido por `tools/serve.ts`.

import { expect, test } from '@playwright/test'
import {
  EXAMS_FOR_FOCUS_PATIENT,
  FOCUS_APPOINTMENT_ID,
  FOCUS_PATIENT_ID,
  RESULT_ROWS_PER_EXAM,
  TOTAL_APPOINTMENTS,
  TOTAL_EXAMS,
} from '../../shared/mock-data/seed'
import { EXAMES_BUILD_MARKER } from '../../shared/ui-exames/build-marker'
import { FORMS, FORM_IDS } from '../../tools/forms'

for (const formId of FORM_IDS) {
  const form = FORMS[formId]

  test.describe(`functional bar — ${formId}`, () => {
    test.beforeEach(async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      await page.goto(form.shellUrl)
      await expect(page.getByTestId('form-id')).toContainText(formId)
      expect(errors).toEqual([])
    })

    test('renders one row per seeded appointment', async ({ page }) => {
      await expect(page.getByTestId('agenda-root')).toBeVisible()
      await expect(page.getByTestId('appointment-row')).toHaveCount(TOTAL_APPOINTMENTS)
    })

    test('renders one row per seeded exam and the current build marker', async ({ page }) => {
      await expect(page.getByTestId('exames-root')).toBeVisible()
      await expect(page.getByTestId('exam-row')).toHaveCount(TOTAL_EXAMS)
      await expect(page.getByTestId('exames-root')).toHaveAttribute(
        'data-build-marker',
        EXAMES_BUILD_MARKER,
      )
    })

    test('opens the exam detail with every result row', async ({ page }) => {
      await page.getByTestId('exam-row').first().click()
      await expect(page.getByTestId('exam-detail')).toBeVisible()
      await expect(page.getByTestId('result-row')).toHaveCount(RESULT_ROWS_PER_EXAM)
    })

    test('crosses the micro frontend boundary with patient-selected', async ({ page }) => {
      await expect(page.getByTestId('exam-row')).toHaveCount(TOTAL_EXAMS)
      await page.locator(`[data-appointment-id="${FOCUS_APPOINTMENT_ID}"]`).click()
      await expect(page.getByTestId('exam-row')).toHaveCount(EXAMS_FOR_FOCUS_PATIENT)
      await expect(page.getByTestId('exames-root')).toHaveAttribute(
        'data-patient-filter',
        FOCUS_PATIENT_ID,
      )
    })

    test('mounts a single micro frontend per route', async ({ page }) => {
      await page.goto(`${form.shellUrl}#/agenda`)
      await expect(page.getByTestId('agenda-root')).toBeVisible()
      await expect(page.getByTestId('exames-root')).toHaveCount(0)

      await page.goto(`${form.shellUrl}#/exames`)
      await expect(page.getByTestId('exames-root')).toBeVisible()
      await expect(page.getByTestId('agenda-root')).toHaveCount(0)
    })
  })
}

test.describe('deliberately empty origins', () => {
  // O `01-build-time` reserva as portas 8011 e 8012 e nao serve nada nelas. O
  // 404 e artefato de prova: nessa forma o micro frontend nao tem origem —
  // ele foi embutido no shell no momento do build.
  for (const binding of FORMS['01-build-time'].ports.filter((p) => p.deliberatelyEmpty)) {
    test(`port ${binding.port} serves nothing for ${binding.role}`, async ({ request }) => {
      for (const path of ['/', '/entry.js', '/index.html']) {
        const response = await request.get(`http://localhost:${binding.port}${path}`)
        expect(response.status()).toBe(404)
      }
    })
  }
})
