// Escenas de documentar workflows y requests (luvin-architecture: app 0011): la pestaña Docs del archivo Arazzo,
// del workflow y del request; el editor con formato, el menú «/», el Markdown y el aviso de un texto que el editor
// reescribiría; agregar una imagen, la que falta, exportar con imágenes y las imágenes en git; y la referencia del
// workflow, sola, contraída y junto al lienzo. Con el ejemplo Pokédex documentado desde sus archivos: una pantalla
// de la app (scripts/assets) y el lienzo del workflow como imágenes.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import YAML from 'yaml'
import { openExample } from './open-example.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))

export default (ctx) => {
  const { ES, path, writeFileSync, freshPage, shot, settle, appHome, run } = ctx
  // Los ejemplos ya no vienen con la app: se escriben como un workspace y se abren con «Abrir un workspace».
  const openPokedex = (page) => openExample(ctx, page, 'pokemon')
  const L = ES
    ? {
        last: 'Tu último workspace',
        export: 'Exportar colección',
        trust: 'Confiar',
        trustQ: '¿Confías en esta colección?',
        request: 'Buscar Pokémon',
        folder: 'Pokémon',
        screen: 'La ficha de Pikachu en la app Pokédex',
        canvas: 'El workflow «Pokemon card» en el lienzo',
        file: `Workflows sobre la PokéAPI pública. Cada uno prueba una pantalla de la app **Pokédex**: lo que ve la persona y lo que la app le pide a la API.

![La ficha de Pikachu en la app Pokédex](IMG_SCREEN)

| Workflow | Pantalla de la app | Pasos |
| --- | --- | --- |
| Pokemon card | La ficha de un Pokémon | 4 |
| Type explorer | Explorar un tipo | 3 |
| Battle matchup | Preparar un combate | 2 |
| Register sighting | Registrar un avistamiento | 3 |

## Cómo probarlo

1. Elige el ambiente **local**.
2. Abre **Pokemon card** y pulsa **Ejecutar**: corre contra la API real, sin credenciales.`,
        workflow: `La ficha que ve la persona al buscar un Pokémon en la app. Cada paso usa lo que devolvió el anterior.

![El workflow «Pokemon card» en el lienzo](IMG_CANVAS)

1. **Consulta el Pokémon** por nombre o número.
2. **Su especie**: si es legendario y su generación.
3. **Su tipo principal**, para saber a qué es débil.
4. **Su primera habilidad**, con qué hace.

> Si el Pokémon no existe, la API responde **404** y el workflow termina por la ruta **pokemonNotFound**.

Los datos de prueba están en la pestaña **Inputs**.`,
        req: `Lo que pasa cuando la persona escribe en el buscador de la app.

![La ficha de Pikachu](IMG_SCREEN)

- \`{{pokemon}}\` sale del ambiente: \`pikachu\`.
- Responde **200** con el Pokémon, o **404** si no existe.`,
        folderDocs: 'Los requests de la búsqueda de la app Pokédex.',
        tricky: `Busca un Pokémon con [la PokéAPI][api].

[api]: https://pokeapi.co/docs/v2`,
        tricky_name: 'Ficha con referencias',
        missing: `La pantalla de resultados:

![La pantalla de resultados](IMG_MISSING)`,
        missing_name: 'Resultados',
        typed: 'Las pantallas de la app se ven en las imágenes de arriba.',
      }
    : {
        last: 'Your last workspace',
        export: 'Export collection',
        trust: 'Trust',
        trustQ: 'Do you trust this collection?',
        request: 'Search Pokémon',
        folder: 'Pokémon',
        screen: "Pikachu's card in the Pokédex app",
        canvas: 'The «Pokemon card» workflow on the canvas',
        file: `Workflows on the public PokéAPI. Each one tests a screen of the **Pokédex** app: what the person sees and what the app asks the API.

![Pikachu's card in the Pokédex app](IMG_SCREEN)

| Workflow | App screen | Steps |
| --- | --- | --- |
| Pokemon card | A Pokémon's card | 4 |
| Type explorer | Explore a type | 3 |
| Battle matchup | Get ready for a battle | 2 |
| Register sighting | Register a sighting | 3 |

## How to try it

1. Pick the **local** environment.
2. Open **Pokemon card** and press **Run**: it runs against the real API, with no credentials.`,
        workflow: `The card a person sees when they search for a Pokémon in the app. Each step uses what the previous one returned.

![The «Pokemon card» workflow on the canvas](IMG_CANVAS)

1. **Looks up the Pokémon** by name or number.
2. **Its species**: whether it is legendary and its generation.
3. **Its main type**, to know what it is weak to.
4. **Its first ability**, with what it does.

> If the Pokémon does not exist, the API answers **404** and the workflow ends through the **pokemonNotFound** route.

The test data is in the **Inputs** tab.`,
        req: `What happens when the person types in the app's search box.

![Pikachu's card](IMG_SCREEN)

- \`{{pokemon}}\` comes from the environment: \`pikachu\`.
- Answers **200** with the Pokémon, or **404** if it does not exist.`,
        folderDocs: 'The requests of the Pokédex app search.',
        tricky: `Looks up a Pokémon with [the PokéAPI][api].

[api]: https://pokeapi.co/docs/v2`,
        tricky_name: 'Card with references',
        missing: `The results screen:

![The results screen](IMG_MISSING)`,
        missing_name: 'Results',
        typed: 'The app screens are in the images above.',
      }

  const SCREEN = readFileSync(path.join(here, '..', 'assets', `pokedex-ficha-${ES ? 'es' : 'en'}.png`))
  /** El nombre que le da Luvin a una imagen: su nombre y los primeros 6 caracteres de su SHA-256. */
  const imageName = (slug, bytes) => `${slug}-${createHash('sha256').update(bytes).digest('hex').slice(0, 6)}.png`
  const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=Diego', '-c', 'user.email=diego@lu-vin.com', '-c', 'commit.gpgsign=false', ...args], { cwd }).toString()

  /** La carpeta de la colección Pokédex en el workspace de ejemplo. */
  async function pokedexDir(page) {
    await page.locator('.app-ws-btn').click()
    const root = await page.locator('.app-ws-head [title]').getAttribute('title')
    await page.keyboard.press('Escape')
    return path.join(root, readdirSync(root, { withFileTypes: true }).find((e) => e.isDirectory() && existsSync(path.join(root, e.name, 'collection.yaml'))).name)
  }

  /** Vuelve a leer el workspace después de cambiar sus archivos desde afuera; confía en sus scripts si pregunta. */
  async function reopen(page) {
    await page.reload()
    if (await page.locator('.welcome-dialog').isVisible({ timeout: 3000 }).catch(() => false)) await page.getByText(L.last).click()
    await page.locator('.tree-step').first().waitFor()
    const trust = page.locator('[role="dialog"]', { hasText: L.trustQ })
    if (await trust.waitFor({ timeout: 3000 }).then(() => true, () => false)) await trust.getByRole('button', { name: L.trust, exact: true }).click()
  }

  /**
   * El ejemplo Pokédex documentado: la pantalla de la app y el lienzo del workflow como imágenes, las docs del
   * archivo y de «Pokemon card», y una carpeta con un request documentado. Devuelve la carpeta de la colección.
   */
  async function documented(page) {
    await openPokedex(page)
    const dir = await pokedexDir(page)
    // El lienzo de «Pokemon card», como lo exportaría alguien para sus docs.
    await page.locator('[data-journey="pokemonCard"]').first().click()
    await page.locator('.builder .react-flow__node-step').nth(1).waitFor()
    await settle(page, 600)
    const box = await page.locator('.builder').boundingBox()
    const canvas = await page.screenshot({ clip: { x: box.x, y: box.y + 60, width: box.width, height: Math.min(box.height - 60, 620) } })
    const images = path.join(dir, 'docs', 'images')
    mkdirSync(images, { recursive: true })
    const screen = imageName('pokedex-ficha', SCREEN)
    const lienzo = imageName('pokemon-card', canvas)
    writeFileSync(path.join(images, screen), SCREEN)
    writeFileSync(path.join(images, lienzo), canvas)
    const link = (text, from) => text.replace(/IMG_SCREEN/g, `${from}docs/images/${screen}`).replace(/IMG_CANVAS/g, `${from}docs/images/${lienzo}`).replace(/IMG_MISSING/g, `${from}docs/images/resultados-0a1b2c.png`)
    // Las docs del archivo y del workflow, en sus description (Arazzo estándar). El Arazzo está en workflows/.
    const workflows = path.join(dir, 'workflows')
    const file = path.join(workflows, readdirSync(workflows).find((f) => f.endsWith('.arazzo.yaml')))
    const doc = YAML.parseDocument(readFileSync(file, 'utf8'))
    doc.setIn(['info', 'description'], link(L.file, '../'))
    const flows = doc.get('workflows')
    const card = flows.items.find((w) => w.get('workflowId') === 'pokemonCard')
    card.set('description', link(L.workflow, '../'))
    writeFileSync(file, doc.toString({ lineWidth: 0 }))
    // Una carpeta de requests documentada, con un request.
    const folder = path.join(dir, 'requests', 'pokemon')
    mkdirSync(folder, { recursive: true })
    writeFileSync(path.join(folder, '_folder.yaml'), YAML.stringify({ kind: 'folder', version: 13, name: L.folder, description: L.folderDocs }))
    writeFileSync(
      path.join(folder, 'buscar.request.yaml'),
      YAML.stringify({ kind: 'request', version: 13, name: L.request, protocol: 'http', description: link(L.req, '../../'), method: 'GET', url: 'https://pokeapi.co/api/v2/pokemon/{{pokemon}}' }, { lineWidth: 0, blockQuote: 'literal' }),
    )
    writeFileSync(path.join(folder, 'referencias.request.yaml'), YAML.stringify({ kind: 'request', version: 13, name: L.tricky_name, protocol: 'http', description: L.tricky, method: 'GET', url: 'https://pokeapi.co/api/v2/pokemon/{{pokemon}}' }, { lineWidth: 0, blockQuote: 'literal' }))
    writeFileSync(path.join(folder, 'resultados.request.yaml'), YAML.stringify({ kind: 'request', version: 13, name: L.missing_name, protocol: 'http', description: link(L.missing, '../../'), method: 'GET', url: 'https://pokeapi.co/api/v2/pokemon?limit=20' }, { lineWidth: 0, blockQuote: 'literal' }))
    // El ambiente trae el Pokémon que busca el request.
    const envDir = path.join(dir, 'environments')
    const envFile = path.join(envDir, readdirSync(envDir)[0])
    const env = YAML.parseDocument(readFileSync(envFile, 'utf8'))
    env.setIn(['variables', 'pokemon'], 'pikachu')
    writeFileSync(envFile, env.toString({ lineWidth: 0 }))
    await reopen(page)
    return dir
  }

  const openRequest = async (page, name) => {
    await page.locator('.tree-request', { hasText: name }).first().click()
    await page.locator('.rq-req-tabs [role="tab"][data-tab="docs"]').click()
    // Más alto el request que la respuesta, para que se lean sus docs (como lo haría la persona).
    const h = await page.locator('.rq-split-handle').boundingBox()
    if (h && h.y < 560) {
      await page.mouse.move(h.x + 300, h.y - 3)
      await page.mouse.down()
      for (let i = 1; i <= 10; i++) await page.mouse.move(h.x + 300, h.y - 3 + i * 26)
      await page.mouse.up()
    }
  }

  return {
    async 'docs-places'() {
      const page = await freshPage()
      await documented(page)
      // El archivo Arazzo: su info.description.
      await page.locator('.tree-file', { hasText: 'pokemon.arazzo.yaml' }).first().click()
      await page.locator('.fv-tabs [role="tab"][data-tab="docs"]').click()
      await page.locator('.docs-view img').first().waitFor()
      await shot(page, 'docs-arazzo')
    },
    async 'docs-editor'() {
      const page = await freshPage()
      await documented(page)
      // El editor con formato, en las docs del archivo Arazzo (las de workflow y request son plantillas: apps 0026 y 0029).
      await page.locator('.tree-file', { hasText: 'pokemon.arazzo.yaml' }).first().click()
      await page.locator('.fv-tabs [role="tab"][data-tab="docs"]').click()
      await page.locator('[data-testid="docs-edit"]').click()
      const editor = page.locator('[data-testid="docs-visual"]')
      await editor.waitFor()
      // Al final del texto: un clic en su último bloque (un clic sobre una imagen la elegiría, y Enter la reemplazaría).
      await editor.locator(':scope > *').last().click()
      await page.keyboard.press('End')
      await page.keyboard.press('Enter')
      await page.keyboard.type(L.typed)
      // Las imágenes del editor cargan aparte: se espera a que se vean.
      await page.waitForFunction(() => [...document.querySelectorAll('.docs-editor img[data-doc-image]')].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 15000 })
      await shot(page, 'docs-editor')
      await page.keyboard.press('Enter')
      await page.keyboard.type('/')
      await page.locator('.md-slash').waitFor()
      await shot(page, 'docs-slash')
      await page.keyboard.press('Escape')
      await page.keyboard.press('Backspace')
      await page.locator('[data-testid="docs-mode"]').click()
      await page.locator('.docs-editor .cm-content').waitFor()
      await shot(page, 'docs-markdown')
      // Un texto que el editor con formato reescribiría: se abre en Markdown, con el aviso. Antes se vuelve al
      // editor con formato, que es el que recuerda la app para la próxima vez.
      await page.locator('[data-testid="docs-mode"]').click()
      await page.locator('[data-testid="docs-visual"]').waitFor()
      await page.locator('[data-testid="docs-done"]').click()
      await openRequest(page, L.tricky_name)
      await page.locator('[data-testid="rdocs-mode-edit"]').click()
      await page.locator('[data-testid="docs-unsupported"]').waitFor()
      await shot(page, 'docs-unsupported')
    },
    async 'docs-images'() {
      const page = await freshPage()
      const dir = await documented(page)
      // Agregar una imagen desde la barra, en las docs del archivo Arazzo (las pestañas Docs del workflow y del
      // request ya no tienen el editor con formato: apps 0026 y 0029).
      await page.locator('.tree-file', { hasText: 'pokemon.arazzo.yaml' }).first().click()
      await page.locator('.fv-tabs [role="tab"][data-tab="docs"]').click()
      await page.locator('[data-testid="docs-edit"]').click()
      const editor = page.locator('[data-testid="docs-visual"]')
      await editor.waitFor()
      // Al final del texto: un clic en su último bloque (un clic sobre una imagen la elegiría, y Enter la reemplazaría).
      await editor.locator(':scope > *').last().click()
      await page.keyboard.press('End')
      await page.keyboard.press('Enter')
      await page.locator('[data-testid="docs-image-input"]').setInputFiles({ name: ES ? 'Ficha de Pikachu.png' : 'Pikachu card.png', mimeType: 'image/png', buffer: SCREEN })
      await page.locator('[data-testid="docs-image-notice"]').waitFor()
      await page.locator('.docs-editor img').last().scrollIntoViewIfNeeded()
      await shot(page, 'docs-image-added')
      await page.locator('[data-testid="docs-done"]').click()
      // Una imagen que falta.
      await openRequest(page, L.missing_name)
      await page.locator('[data-testid="docs-image-missing"]').waitFor()
      await shot(page, 'docs-image-missing')
      // Exportar: las imágenes van en el archivo.
      const row = page.locator('.tree-collection-row').first()
      await row.hover()
      await row.locator('.row-menu-btn').click()
      await page.locator('.row-menu-list button, .row-menu-list [role="menuitem"]', { hasText: L.export }).first().click()
      const dialog = page.locator('.export-dialog')
      await dialog.locator('.export-thumbs img').first().waitFor()
      await settle(page, 400)
      await shot(page, 'docs-export')
      await dialog.getByRole('button', { name: ES ? 'Cancelar' : 'Cancel', exact: true }).click()
      await dialog.waitFor({ state: 'detached' })
      // En git: el grupo Docs, la revisión con miniaturas y el antes y el después.
      git(dir, 'init', '-q', '-b', 'main')
      git(dir, 'add', '-A')
      git(dir, 'commit', '-q', '-m', ES ? 'Docs de la Pokédex' : 'Pokédex docs')
      // El lienzo de nuevo, ahora con el paso 2 elegido: la versión nueva de la imagen.
      await page.locator('[data-journey="pokemonCard"]').first().click()
      await page.locator('[role="tab"][data-tab="design"]:visible').first().click()
      await page.locator('.builder .react-flow__node[data-id="getSpecies"] .step-node').click()
      await settle(page, 600)
      const box = await page.locator('.builder').boundingBox()
      const lienzo = readdirSync(path.join(dir, 'docs', 'images')).find((f) => f.startsWith('pokemon-card-'))
      writeFileSync(path.join(dir, 'docs', 'images', lienzo), await page.screenshot({ clip: { x: box.x, y: box.y + 60, width: box.width, height: Math.min(box.height - 60, 620) } }))
      await reopen(page)
      await page.locator('.sb-rail-btn[data-panel="git"]').click()
      await page.locator('[data-testid="git-panel"]').waitFor()
      // La ventana Commit: la imagen cambiada en «Cambios», como cualquier archivo, y el aviso con su miniatura.
      const image = page.locator('.git-change[data-path*="docs/images/"]').first()
      await image.waitFor()
      await page.locator('[data-testid="git-images-review"] img').first().waitFor()
      await settle(page, 400)
      await shot(page, 'docs-git')
      await image.locator('.git-change-main').click()
      await page.locator('[data-testid="git-image-diff"] [data-testid="git-image-preview"]').nth(1).waitFor()
      await settle(page, 400)
      await shot(page, 'docs-git-image')
    },
    async 'workflow-reference'() {
      // La pestaña Docs del workflow (app 0029): Leer, el recorrido, los pasos, Editar y junto al lienzo.
      const page = await freshPage()
      await openPokedex(page)
      await page.locator('[data-journey="pokemonCard"]').first().click()
      // Una ejecución contra la API real, desde Casos (ahí se abren los resultados): la línea de prueba, los ejemplos
      // reales y el último resultado.
      await page.locator('[role="tab"][data-tab="cases"]:visible').first().click()
      await run(page, { mode: 0 })
      const results = page.locator('.ws-results .rp-toggle')
      if (await results.count()) await results.first().click()
      await page.locator('[role="tab"][data-tab="docs"]:visible').first().click()
      const docs = page.locator('[data-testid="workflow-docs"]')
      await docs.waitFor()
      // Editar: la pantalla del paso 1 y su ejemplo real.
      await page.locator('[data-testid="wdocs-mode-edit"]').click()
      const step = page.locator('[data-testid="wdocs-edit-step"]').first()
      await step.scrollIntoViewIfNeeded()
      await step.locator('[data-testid="wdocs-screen-input"]').setInputFiles({ name: ES ? 'ficha.png' : 'card.png', mimeType: 'image/png', buffer: SCREEN })
      await step.locator('[data-testid="wdocs-screen-filled"]').waitFor()
      const sw = step.locator('[data-testid="wdocs-example-switch"]')
      if (await sw.count()) await sw.click()
      await settle(page, 600)
      await page.locator('[data-testid="wdocs-edit-purpose"]').scrollIntoViewIfNeeded()
      await shot(page, 'workflow-docs-edit')
      await step.scrollIntoViewIfNeeded()
      await settle(page, 300)
      await shot(page, 'workflow-docs-edit-step')
      // Leer.
      await page.locator('[data-testid="wdocs-mode-read"]').click()
      await page.locator('[data-testid="workflow-reference"]').waitFor()
      await settle(page, 600)
      await shot(page, 'workflow-docs-read')
      await page.locator('[data-testid="wdocs-flow"]').scrollIntoViewIfNeeded()
      await settle(page, 600)
      await shot(page, 'workflow-docs-flow')
      const ref = page.locator('[data-testid="workflow-reference"]')
      await ref.locator('.wr-step').first().scrollIntoViewIfNeeded()
      await settle(page, 400)
      await shot(page, 'reference')
      await ref.locator('[data-testid="ref-collapse-all"]').click()
      await ref.locator('.wr-step[open]').first().waitFor({ state: 'detached' })
      await shot(page, 'reference-collapsed')
      await ref.locator('[data-testid="ref-expand-all"]').click()
      await page.locator('[data-testid="ref-mode-beside"]').click()
      await page.locator('.wr-split .builder .react-flow__node-step').nth(2).waitFor()
      await page.locator('.builder .react-flow__node[data-id="getSpecies"] .step-node').click()
      await page.locator('.wr-step.on[data-step="getSpecies"]').waitFor()
      await settle(page, 900)
      await shot(page, 'reference-beside')
      // Que la próxima vez se abra sola, como la deja la persona.
      await page.locator('[data-testid="ref-mode-alone"]').click()
    },
  }
}
