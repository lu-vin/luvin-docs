// Las colecciones de ejemplo que se descargan desde las docs (reference/examples y los tutoriales): la Pokédex y los
// pagos con PayPal, exportadas con «Exportar colección…» de la app real, en el idioma de la tanda. Desde luvin 7ba5020
// la app ya no las trae: sus archivos son los de luvin/test/fixtures/examples, que open-example.mjs abre como workspace.
// La escena deja <salida>/pokedex.luvin.json y <salida>/paypal.luvin.json; se copian a mano a public/examples/<idioma>/.
// `example-collections-check` las importa en un workspace nuevo, como lo hace la persona, y captura _check-*.png
// (con «_» delante: convert.mjs no las convierte, son solo para revisar).
import { readFileSync } from 'node:fs'
import { openExample } from './open-example.mjs'

export default (ctx) => {
  const { ES, T, OUT, path, writeFileSync, freshPage, done, shot, settle, appHome } = ctx
  const L = ES
    ? { export: 'Exportar colección', save: 'Guardar…', trust: 'Confiar', trustQ: '¿Confías en esta colección?', importCol: 'Importar colección', choose: 'Elegir .luvin.json', imp: /^Importar$/ }
    : { export: 'Export collection', save: 'Save…', trust: 'Trust', trustQ: 'Do you trust this collection?', importCol: 'Import collection', choose: 'Choose .luvin.json', imp: /^Import$/ }
  const FILES = { pokemon: 'pokedex.luvin.json', paypal: 'paypal.luvin.json' }

  async function exportExample(id) {
    const page = await freshPage()
    await openExample(ctx, page, id)
    const row = page.locator('.tree-collection-row').first()
    await row.hover()
    await row.locator('.row-menu-btn').click()
    await page.locator('.row-menu-list button, .row-menu-list [role="menuitem"]', { hasText: L.export }).first().click()
    const dialog = page.locator('.export-dialog')
    await dialog.waitFor()
    await settle(page, 600)
    await shot(page, `_check-export-${id}`)
    writeFileSync(path.join(appHome(), 'next-save.txt'), path.join(OUT, FILES[id]))
    await dialog.getByRole('button', { name: L.save }).click()
    await dialog.locator('.export-saved').waitFor()
    await done()
  }

  async function importInto(page, id) {
    await page.locator('.home-action', { hasText: L.importCol }).click()
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: L.choose }).click()])
    await chooser.setFiles(path.join(OUT, FILES[id]))
    await page.locator('.import-dialog .import-luvin').waitFor()
    await settle(page, 500)
    await shot(page, `_check-import-${id}`)
    await page.locator('.import-dialog').getByRole('button', { name: L.imp }).click()
    const trust = page.locator('[role="dialog"]', { hasText: L.trustQ })
    if (await trust.waitFor({ timeout: 4000 }).then(() => true, () => false)) {
      await shot(page, `_check-trust-${id}`)
      await trust.getByRole('button', { name: L.trust, exact: true }).click()
    }
    await page.locator('.tree-step').first().waitFor({ timeout: 20000 })
    await settle(page, 1200)
    await shot(page, `_check-imported-${id}`)
  }

  return {
    async 'example-collections'() {
      await exportExample('pokemon')
      await exportExample('paypal')
      for (const f of Object.values(FILES)) JSON.parse(readFileSync(path.join(OUT, f), 'utf8'))
      console.log(`  ✓ ${Object.values(FILES).join(', ')}`)
    },

    async 'example-collections-check'() {
      const page = await freshPage()
      await page.locator('.welcome-dialog').waitFor()
      await page.locator('.wd-card', { hasText: T.createWs }).click()
      await page.locator('.wd-form input').first().fill(ES ? 'Ejemplos' : 'Examples')
      await page.getByRole('button', { name: T.createWsGo }).click()
      await page.locator('.home').waitFor()
      await importInto(page, 'pokemon')
      await page.locator('.app-home-btn, [aria-label="Home"], [aria-label="Inicio"]').first().click().catch(() => {})
      await page.locator('.home').waitFor({ timeout: 5000 }).catch(() => {})
      await importInto(page, 'paypal')
      // Lo que el tutorial de OAuth 2.0 nombra: la autorización del workflow, los casos de Capture order y el ambiente.
      await page.locator('[role="tab"][data-tab="auth"], [role="tab"]', { hasText: ES ? 'Autorización' : 'Authorization' }).first().click()
      await settle(page, 800)
      await shot(page, '_check-paypal-auth')
      const card = page.locator('.ws-view').getByText('paypal', { exact: false }).first()
      await card.click().catch(() => {})
      await settle(page, 800)
      await shot(page, '_check-paypal-auth-open')
      await page.locator('.tree-journey', { hasText: 'Capture order' }).locator('.tree-main').first().click()
      await page.locator('[role="tab"]', { hasText: ES ? 'Casos' : 'Cases' }).first().click()
      await settle(page, 800)
      await shot(page, '_check-paypal-capture-cases')
      await page.locator('[role="tab"]', { hasText: 'Inputs' }).first().click()
      await settle(page, 600)
      await shot(page, '_check-paypal-capture-inputs')
      await page.getByRole('button', { name: ES ? 'Completarlos' : 'Fill them in' }).first().click().catch(() => {})
      await settle(page, 1000)
      await shot(page, '_check-paypal-fill')
      await done()
    },
  }
}
