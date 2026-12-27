// Abre un ejemplo de prueba de la app (la Pokédex o PayPal) desde la bienvenida, con «Abrir un workspace», como hace
// luvin/e2e/smoke.mjs desde que los ejemplos ya no vienen con la app (luvin 7ba5020). Sin default: no es un archivo de
// escenas; lo importan las escenas que necesitan un ejemplo. El workspace se escribe en la carpeta temporal de la app.
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

/** `id`: `pokemon` o `paypal`. Deja abierto el primer workflow, como lo dejaba el ejemplo de la bienvenida. */
export async function openExample({ root, appHome, locale }, page, id = 'pokemon') {
  const { writeExampleWorkspace } = await import(pathToFileURL(path.join(root, 'e2e', 'examples.mjs')).href)
  const home = appHome()
  const dir = path.join(home, 'Documents', locale === 'es' ? 'Ejemplos' : 'Examples')
  writeExampleWorkspace(dir, id, { locale })
  // Sin diálogo nativo: la carpeta que «elige» la persona va en next-pick.txt (luvin/e2e/desktop.mjs).
  writeFileSync(path.join(home, 'next-pick.txt'), dir)
  await page.locator('.welcome-dialog').waitFor()
  await page.locator('.wd-card', { hasText: /Open (a|another) workspace|Abrir (un|otro) workspace/ }).first().click()
  await page.locator('.tree-step').first().waitFor({ timeout: 20000 })
  await page.locator('.tree-journey .tree-main').first().click()
  await page.locator('.ws-run').waitFor()
}
