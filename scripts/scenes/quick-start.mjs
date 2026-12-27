// Escenas del inicio rápido (get-started/quick-start): capturas quick-start-*.png y el video quick-start.mp4, en los
// dos idiomas. Desde que la app no trae ejemplos (luvin 7ba5020), la primera ejecución es la de una receta publicada
// en las docs: «Log in and use the token» (public/recipes/login-token), contra la API pública de DummyJSON, sin cuenta.
// Crea un workspace y una colección e importa los dos archivos descargados, como lo hace la persona.
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const RECIPE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'recipes', 'login-token')
const FILES = ['login-token.arazzo.yaml', 'dummyjson.openapi.yaml'].map((f) => path.join(RECIPE, f))

export default (ctx) => {
  const { ES, T, V, freshPage, done, go, say, saveClip, shot, settle, tab } = ctx
  const L = ES
    ? { ws: 'Primeros pasos', results: /Resultados/, checks: 'QUÉ PRUEBA' }
    : { ws: 'First steps', results: /Results/, checks: 'WHAT IT CHECKS' }
  const C = ES
    ? {
        q1: 'Crea una colección para los archivos que descargaste',
        q2: 'Importa el archivo Arazzo y su contrato',
        q3: 'Se abre el workflow: cada paso usa lo que devolvió el anterior',
        q4: 'Luvin ya generó sus casos',
        q5: 'Ejecútalos contra la API real',
        q6: 'Cada paso muestra lo que envió y lo que recibió',
        q7: 'Abre los resultados',
        q8: 'Un caso generado encontró algo: la API respondió sin el token',
      }
    : {
        q1: 'Create a collection for the files you downloaded',
        q2: 'Import the Arazzo file and its contract',
        q3: 'The workflow opens: each step uses what the previous one returned',
        q4: 'Luvin already generated its cases',
        q5: 'Run them against the real API',
        q6: 'Each step shows what it sent and what it got back',
        q7: 'Open the results',
        q8: 'A generated case found something: the API answered without the token',
      }

  /** Un workspace nuevo, vacío, en la carpeta temporal de la app. */
  async function createWorkspace(page) {
    await page.locator('.welcome-dialog').waitFor()
    await page.locator('.wd-card', { hasText: T.createWs }).click()
    await page.locator('.wd-form input').first().fill(L.ws)
    await page.getByRole('button', { name: T.createWsGo }).click()
    await page.locator('.home').waitFor()
  }
  /** La colección «DummyJSON» con los dos archivos de la receta. Deja abierto el workflow. */
  async function importRecipe(page) {
    await page.locator('.home-action', { hasText: T.newCol }).click()
    await page.locator('.home-new input').fill('DummyJSON')
    await page.locator('.home-new').getByRole('button', { name: T.create }).click()
    await page.locator('.tree-collection.current', { hasText: 'DummyJSON' }).waitFor()
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('.home-action', { hasText: T.importFiles }).click()])
    await chooser.setFiles(FILES)
    await page.locator('.tree-step').first().waitFor()
    await page.locator('.ws-run').waitFor()
  }
  /** Espera a que terminen todos los casos: mientras corre, «Ejecutar n casos» pasa a ser «Cancelar». */
  async function untilDone(page) {
    await page.locator('.ws-run').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
    await page.locator('.ws-run').waitFor({ timeout: 60000 })
  }
  /** Lleva arriba el detalle del caso elegido en los resultados (desde «Qué prueba»). */
  const detailToTop = (page) =>
    page.evaluate((label) => {
      const el = [...document.querySelectorAll('.ws-results *')].find((n) => n.children.length === 0 && n.textContent.trim().toUpperCase() === label)
      el?.parentElement?.parentElement?.scrollIntoView({ block: 'start' })
    }, L.checks)

  return {
    async 'quick-start'() {
      const page = await freshPage()
      await createWorkspace(page)
      await importRecipe(page)
      await settle(page, 1200)
      await shot(page, 'quick-start-imported')
      await tab(page, 'cases').click()
      await shot(page, 'quick-start-cases')
      await tab(page, 'design').click()
      await page.locator('.ws-runbar .segmented button').nth(0).click()
      await page.locator('.ws-run').click()
      await untilDone(page)
      await settle(page, 1500)
      await shot(page, 'quick-start-canvas')
      await page.locator('button', { hasText: L.results }).first().click()
      await settle(page, 1200)
      await shot(page, 'quick-start-results')
      await page.locator('.case-nav-item').nth(3).click()
      await settle(page, 800)
      await detailToTop(page)
      await shot(page, 'quick-start-failed')
      await done()
    },

    async 'clip-quick-start'() {
      const started = Date.now()
      const page = await freshPage({ video: V })
      await createWorkspace(page)
      await settle(page, 900)
      const from = Date.now()
      await say(page, C.q1, 600)
      await go(page, page.locator('.home-action', { hasText: T.newCol }), { pause: 500 })
      await page.locator('.home-new input').pressSequentially('DummyJSON', { delay: 70 })
      await go(page, page.locator('.home-new').getByRole('button', { name: T.create }), { pause: 300 })
      await page.locator('.tree-collection.current', { hasText: 'DummyJSON' }).waitFor()
      await settle(page, 900)
      await say(page, C.q2, 500)
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), go(page, page.locator('.home-action', { hasText: T.importFiles }), { pause: 300 })])
      await chooser.setFiles(FILES)
      await page.locator('.ws-run').waitFor()
      await say(page, C.q3, 2600)
      await say(page, C.q4, 400)
      await go(page, tab(page, 'cases'), { pause: 2200 })
      await say(page, C.q5, 400)
      await go(page, page.locator('.ws-runbar .segmented button').nth(0), { pause: 500 })
      await go(page, tab(page, 'design'), { pause: 500 })
      await go(page, page.locator('.ws-run'), { pause: 300 })
      await untilDone(page)
      await say(page, C.q6, 2600)
      await say(page, C.q7, 400)
      await go(page, page.locator('button', { hasText: L.results }).first(), { pause: 2200 })
      await say(page, C.q8, 400)
      await go(page, page.locator('.case-nav-item').nth(3), { pause: 800 })
      await detailToTop(page)
      await settle(page, 3400)
      await say(page, '', 400)
      await saveClip(page, 'quick-start', started, from)
    },
  }
}
