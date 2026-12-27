// Escenas de «Convertir en variable» (luvin-architecture: app 0035): el clic derecho en la URL, la tarjeta con el nombre
// y el lugar sugeridos, los otros requests que empiezan igual, el aviso; una credencial que va a un secreto; «Guardar como
// variable…» en la respuesta; y en un workflow, un valor fijo que pasa a ser un input y la respuesta de un paso que pasa a
// ser un output. Más el video convert-variable. La tienda es local, con dos puertos libres: los requests van a uno y el
// workflow al otro, así la URL de los requests no es la del ambiente.
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readdirSync } from 'node:fs'

export default (ctx) => {
  const { ES, T, path, writeFileSync, tmp, freshPage, shot, settle, done, go, say, saveClip, moveTo, V, tab } = ctx
  const L = (es, en) => (ES ? es : en)
  const N = {
    list: L('Listar productos', 'List products'),
    get: L('Ver producto', 'Get product'),
    order: L('Crear pedido', 'Create order'),
    cancel: L('Cancelar pedido', 'Cancel order'),
    folder: L('Tienda', 'Shop'),
    last: L('Tu último workspace', 'Your last workspace'),
    convert: L('Convertir en variable…', 'Convert to variable…'),
    save: L('Guardar como variable…', 'Save as variable…'),
    convertBtn: L('Convertir', 'Convert'),
    seeWhich: L('Ver cuáles', 'See which'),
    resp: L('Respuesta', 'Response'),
    literal: (name) => L(`Valor fijo de ${name}`, `Fixed value of ${name}`),
    workflow: L('Pedido de Ana', 'Order for Ana'),
  }

  const PRODUCTS = ['Apple', 'Banana', 'Cherry'].map((name, i) => ({ sku: `SKU-${100 + i}`, name, price: 1.5 + i }))
  const handler = (req, res) => {
    req.resume()
    req.on('end', () => {
      const json = (status, body) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
      const url = req.url.split('?')[0]
      if (req.method === 'GET' && url === '/products') return json(200, { total: PRODUCTS.length, items: PRODUCTS })
      if (req.method === 'GET' && url.startsWith('/products')) return json(200, PRODUCTS[0])
      if (req.method === 'POST' && url === '/orders') return json(201, { id: 'ord-1042', status: 'CREATED' })
      if (req.method === 'DELETE') return json(200, { id: 'ord-1042', status: 'CANCELLED' })
      return json(404, { error: 'not found' })
    })
  }
  // Los requests van a REQ; el workflow, a FLOW (el servidor del contrato).
  let REQ, FLOW
  // Puertos fijos, para que la URL de las capturas sea la misma que cita la página; si están ocupados, uno libre.
  const listen = (port) =>
    new Promise((ok) => {
      const s = createServer(handler)
      s.unref()
      s.once('error', () => s.listen(0, '127.0.0.1'))
      s.on('listening', () => ok(`http://127.0.0.1:${s.address().port}`))
      s.listen(port, '127.0.0.1')
    })
  const listening = Promise.all([listen(18080), listen(18081)]).then(([a, b]) => ((REQ = a), (FLOW = b)))

  const contract = () => `openapi: 3.0.3
info: { title: Shop, version: 1.0.0 }
servers: [{ url: ${FLOW} }]
paths:
  /products:
    get:
      operationId: listProducts
      summary: ${N.list}
      responses:
        '200':
          description: OK
          content:
            application/json:
              schema:
                type: object
                properties:
                  total: { type: integer }
                  items: { type: array, items: { type: object, properties: { sku: { type: string }, name: { type: string }, price: { type: number } } } }
  /orders:
    post:
      operationId: createOrder
      summary: ${N.order}
      requestBody:
        content:
          application/json:
            schema: { type: object, properties: { customer: { type: string }, sku: { type: string }, qty: { type: integer }, gift: { type: boolean } } }
      responses: { '201': { description: Created } }
`
  const arazzo = `arazzo: 1.0.1
info: { title: Shop, version: 1.0.0 }
sourceDescriptions: [{ name: shop, url: ./convert-shop.openapi.yaml, type: openapi }]
workflows:
  - workflowId: orderTwice
    summary: ${N.workflow}
    steps:
      - stepId: listProducts
        operationId: listProducts
        successCriteria: [{ condition: $statusCode == 200 }]
      - stepId: createOrder
        operationId: createOrder
        requestBody:
          contentType: application/json
          payload: { customer: Ana, sku: SKU-100, qty: 1 }
        successCriteria: [{ condition: $statusCode == 201 }]
      - stepId: createGift
        operationId: createOrder
        requestBody:
          contentType: application/json
          payload: { customer: Ana, sku: SKU-100, qty: 1, gift: true }
        successCriteria: [{ condition: $statusCode == 201 }]
`

  async function collectionDir(page) {
    await page.locator('.app-ws-btn').click()
    const root = await page.locator('.app-ws-head [title]').getAttribute('title')
    await page.keyboard.press('Escape')
    return path.join(root, readdirSync(root, { withFileTypes: true }).find((e) => e.isDirectory() && existsSync(path.join(root, e.name, 'collection.yaml'))).name)
  }
  /** Un workspace con la colección «Shop»: el workflow y su contrato importados, y una carpeta de requests escritos a mano. */
  async function start(page) {
    await listening
    writeFileSync(path.join(tmp, 'convert-shop.openapi.yaml'), contract())
    writeFileSync(path.join(tmp, 'convert-shop.arazzo.yaml'), arazzo)
    await page.locator('.welcome-dialog').waitFor()
    await page.locator('.wd-card', { hasText: T.createWs }).click()
    await page.locator('.wd-form input').first().fill('Demo')
    await page.getByRole('button', { name: T.createWsGo }).click()
    await page.locator('.home').waitFor()
    await page.locator('.home-action', { hasText: T.newCol }).click()
    await page.locator('.home-new input').fill('Shop')
    await page.locator('.home-new').getByRole('button', { name: T.create }).click()
    await page.locator('.tree-collection.current', { hasText: 'Shop' }).waitFor()
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('.home-action', { hasText: T.importFiles }).click()])
    await chooser.setFiles([path.join(tmp, 'convert-shop.arazzo.yaml'), path.join(tmp, 'convert-shop.openapi.yaml')])
    await page.locator('.tree-step').first().waitFor()
    await settle(page, 800)
    const dir = await collectionDir(page)
    // Lo importado ya en disco (si no, la recarga llega antes que el guardado y el workflow no está).
    const onDisk = () => readdirSync(dir, { recursive: true }).map(String)
    for (let i = 0; i < 100 && !(onDisk().some((f) => f.endsWith('convert-shop.arazzo.yaml')) && onDisk().some((f) => f.endsWith('convert-shop.openapi.yaml'))); i++) await settle(page, 150)
    await settle(page, 600)
    const envDir = path.join(dir, 'environments')
    mkdirSync(envDir, { recursive: true })
    if (!readdirSync(envDir).some((f) => f.endsWith('.yaml'))) writeFileSync(path.join(envDir, 'local.yaml'), 'kind: environment\nversion: 14\nname: local\nservers: {}\n')
    const reqDir = path.join(dir, 'requests', 'shop')
    mkdirSync(reqDir, { recursive: true })
    writeFileSync(path.join(reqDir, '_folder.yaml'), `kind: folder\nversion: 13\nname: ${N.folder}\nid: fold-docs-shop\n`)
    const req = (file, name, method, url, extra = '') => writeFileSync(path.join(reqDir, `${file}.request.yaml`), `kind: request\nversion: 13\nid: req-docs-${file}\nname: ${name}\nprotocol: http\nmethod: ${method}\nurl: '${url}'\nauth:\n  type: inherit\n${extra}`)
    req('list', N.list, 'GET', `${REQ}/products`)
    req('get', N.get, 'GET', `${REQ}/products/SKU-100`, 'params:\n  - key: sku\n    value: SKU-100\n')
    req('order', N.order, 'POST', `${REQ}/orders`, `headers:\n  - key: Content-Type\n    value: application/json\n  - key: Authorization\n    value: Bearer tok-7Hq2v8Kd\nbody:\n  mode: json\n  text: '{"customer": "Ana", "sku": "SKU-100", "qty": 1}'\n`)
    req('cancel', N.cancel, 'DELETE', `${REQ}/orders/ord-1042`)
    await page.reload({ timeout: 30000 })
    if (await page.locator('.welcome-dialog').isVisible({ timeout: 3000 }).catch(() => false)) await page.getByText(N.last).click()
    const folder = page.locator('.tree-requests .tree-rfolder-row', { hasText: N.folder }).first()
    await folder.waitFor({ timeout: 15000 })
    if ((await folder.getAttribute('aria-expanded')) !== 'true') await folder.click()
    await page.locator('.tree-request', { hasText: N.list }).first().waitFor()
    await settle(page, 800)
    return dir
  }
  const card = (page) => page.getByTestId('convert-card')
  const notice = (page) => page.getByTestId('variable-changed')
  const item = (page, label) => page.locator('.context-menu [role="menuitem"]', { hasText: label }).first()
  async function openRequest(page, name) {
    await page.locator('.tree-request', { hasText: name }).first().click()
    await page.locator('.rq-url').waitFor()
    await settle(page, 500)
  }
  /** Elige un tramo de un campo de texto y abre su clic derecho. */
  async function rightClickSelected(page, field, from, to, { video } = {}) {
    if (video) await go(page, field, { pause: 300, dx: -120 })
    else await field.click()
    // El clic derecho cae sobre lo elegido, como lo haría una persona (fuera de él, el campo mueve el cursor).
    const at = await field.evaluate((el, [a, b]) => {
      el.setSelectionRange(a, b)
      const s = getComputedStyle(el)
      const c = document.createElement('canvas').getContext('2d')
      c.font = s.font
      const r = el.getBoundingClientRect()
      const x = r.left + parseFloat(s.paddingLeft) + c.measureText(el.value.slice(0, a)).width + c.measureText(el.value.slice(a, b)).width / 2 - el.scrollLeft
      return { x: Math.min(x, r.right - 20), y: r.top + r.height / 2 }
    }, [from, to])
    if (video) await moveTo(page, at.x, at.y)
    await page.mouse.click(at.x, at.y, { button: 'right' })
    await page.locator('.context-menu').waitFor()
  }
  /** El clic derecho sobre un texto de la página (`pre`, árbol): en el medio de `text`, dentro de `within`. */
  async function rightClickText(page, within, text) {
    const at = await within.evaluate((el, t) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const i = n.textContent.indexOf(t)
        if (i < 0) continue
        const r = document.createRange()
        r.setStart(n, i)
        r.setEnd(n, i + t.length)
        const b = r.getBoundingClientRect()
        return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
      }
      return undefined
    }, text)
    if (!at) throw new Error(`no encontré «${text}»`)
    await page.mouse.click(at.x, at.y, { button: 'right' })
    await page.locator('.context-menu').waitFor()
  }

  async function openDesign(page) {
    await page.locator('[data-journey="orderTwice"]').first().click()
    await tab(page, 'design').click()
    await page.locator('.builder .step-node').first().waitFor()
    await settle(page, 900)
  }

  return {
    // En un request: el menú de la URL, la tarjeta con «Ver cuáles» abierto y el aviso.
    async 'convert-request'() {
      const page = await freshPage()
      await start(page)
      await openRequest(page, N.list)
      const field = page.locator('.rq-url')
      await rightClickSelected(page, field, 0, REQ.length)
      await shot(page, 'convert-menu')
      await item(page, N.convert).click()
      await card(page).waitFor()
      await card(page).getByRole('button', { name: N.seeWhich }).click()
      await shot(page, 'convert-card')
      await card(page).getByRole('button', { name: N.convertBtn, exact: true }).click()
      await notice(page).waitFor()
      await shot(page, 'convert-done')
      await done()
    },

    // Una credencial: el token del header Authorization va a un secreto.
    async 'convert-secret'() {
      const page = await freshPage()
      await start(page)
      await openRequest(page, N.order)
      await page.locator('[role="tab"]', { hasText: 'Headers' }).first().click()
      const value = page.locator('.kv-table tr[data-row="Authorization"] .kv-value input')
      await value.waitFor()
      await rightClickSelected(page, value, 'Bearer '.length, 'Bearer tok-7Hq2v8Kd'.length)
      await item(page, N.convert).click()
      await card(page).waitFor()
      await shot(page, 'convert-secret')
      await done()
    },

    // Desde la respuesta: «Cada vez que se envíe» y los requests que mandan sku a mano.
    async 'convert-response'() {
      const page = await freshPage()
      await start(page)
      await openRequest(page, N.list)
      await page.locator('.rq-send').click()
      const body = page.locator('.rq-res-content').first()
      await body.locator('.cm-line', { hasText: 'SKU-100' }).first().waitFor({ timeout: 15000 })
      await rightClickText(page, body, 'SKU-100')
      await item(page, N.save).click()
      await card(page).waitFor()
      await shot(page, 'convert-response')
      await done()
    },

    // En un workflow: el valor fijo «Ana» pasa a ser un input que usan los pasos 2 y 3.
    async 'convert-step'() {
      const page = await freshPage()
      await start(page)
      await openDesign(page)
      await page.locator('.builder .react-flow__node-step[data-id="createOrder"] .sn-head').click()
      const literal = page.getByLabel(N.literal('customer'))
      await literal.waitFor()
      await literal.click({ button: 'right' })
      await item(page, N.convert).click()
      await card(page).waitFor()
      await shot(page, 'convert-step')
      await card(page).getByRole('button', { name: N.convertBtn, exact: true }).click()
      await notice(page).waitFor()
      await shot(page, 'convert-step-done')
      await done()
    },

    // La respuesta de un paso: «Para los pasos siguientes», un output que usan los pasos que mandan sku a mano.
    async 'convert-step-output'() {
      const page = await freshPage()
      await start(page)
      await openDesign(page)
      await page.locator('.ws-runbar .segmented button').nth(0).click()
      await page.locator('.ws-run').click()
      await settle(page, 500)
      const anyway = page.locator('.ws-strip.warn button', { hasText: T.runAnyway })
      if (await anyway.count()) await anyway.first().click()
      await page.locator('.canvas-runbar').waitFor({ timeout: 30000 })
      await page.waitForFunction(() => { const bar = document.querySelector('.canvas-runbar'); return bar && !bar.querySelector('.rb-head.muted, .rb-case.v-running, .rb-case.v-pending') }, null, { timeout: 30000 })
      await settle(page, 1000)
      await page.locator('.builder .react-flow__node-step[data-id="listProducts"] .sn-head').click()
      await page.locator('.bl-tabs [role="tab"]', { hasText: N.resp }).first().click()
      const pre = page.locator('.bl-detail pre.bl-code').first()
      await pre.waitFor()
      await rightClickText(page, pre, 'SKU-100')
      await item(page, N.save).click()
      await card(page).waitFor()
      await shot(page, 'convert-step-output')
      await done()
    },

    // El video: el principio de la URL a una variable, en los requests que empiezan igual, y ⌘Z.
    async 'clip-convert-variable'() {
      const started = Date.now()
      const page = await freshPage({ video: V })
      await start(page)
      await openRequest(page, N.list)
      await settle(page, 600)
      const from = Date.now()
      const field = page.locator('.rq-url')
      await say(page, L('Elige el principio de la URL y haz clic derecho', 'Select the start of the URL and right-click'), 400)
      await rightClickSelected(page, field, 0, REQ.length, { video: true })
      await settle(page, 900)
      await say(page, L('«Convertir en variable…» está debajo de Cortar, Copiar y Pegar', 'Convert to variable… sits below Cut, Copy and Paste'), 300)
      await go(page, item(page, N.convert), { pause: 900 })
      await card(page).waitFor()
      await say(page, L('Luvin sugiere el nombre y dónde guardarla', 'Luvin suggests the name and where to keep it'), 2200)
      await say(page, L('También la usa en los requests que empiezan igual', 'It also uses it in the requests that start the same way'), 300)
      await go(page, card(page).getByRole('button', { name: N.seeWhich }), { pause: 2200 })
      await say(page, L('Convertir: todos quedan con {{baseUrl}}', 'Convert: they all use {{baseUrl}} now'), 300)
      await go(page, card(page).getByRole('button', { name: N.convertBtn, exact: true }), { pause: 300 })
      await notice(page).waitFor()
      await settle(page, 1800)
      await say(page, L('Abre otro request: ya usa la variable', 'Open another request: it already uses the variable'), 300)
      await go(page, page.locator('.tree-request', { hasText: N.get }).first(), { pause: 2600 })
      await say(page, '', 400)
      await saveClip(page, 'convert-variable', started, from)
    },
  }
}
