// Escenas de los contratos que Luvin arma desde los requests (luvin-architecture: app 0016): un contrato por carpeta
// de requests, su menú en el árbol, la vista en tres modos, el encabezado editado en su lugar, el servidor y la
// autorización, una operación abierta, las sugerencias, renombrar y eliminar; y en el request, la descripción bajo el
// título, la pestaña Contrato, describir los datos del body y la respuesta al lado.
// La colección se escribe como archivos (requests en dos carpetas, con ejemplos guardados y descripciones) y la API es
// local, con un puerto libre.
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import YAML from 'yaml'

export default (ctx) => {
  const { ES, T, path, writeFileSync, freshPage, shot, settle, done } = ctx
  const L = (es, en) => (ES ? es : en)

  const N = {
    collection: L('Tienda', 'Shop'),
    orders: L('pedidos', 'orders'),
    login: L('Iniciar sesión', 'Log in'),
    create: L('Crear pedido', 'Create order'),
    get: L('Consultar pedido', 'Get order'),
    last: L('Tu último workspace', 'Your last workspace'),
    newWorkflow: L('Nuevo workflow', 'New workflow'),
  }
  const TEXT = {
    folderDocs: L('Los pedidos de la tienda: crearlos y consultarlos.', 'The orders of the shop: create them and look them up.'),
    createDesc: L(
      'Crea un pedido para un cliente con una o más líneas. Responde **201** con el id del pedido, o **400** si falta el cliente.',
      'Creates an order for a customer with one or more lines. Answers **201** with the order id, or **400** when the customer is missing.',
    ),
    getDesc: L('Devuelve un pedido por su id, con sus líneas y su total.', 'Returns an order by its id, with its lines and its total.'),
    headerDesc: L(
      'La API de pedidos de la tienda. Crea pedidos y los consulta por su id.\n\nCada operación pide una API Key en el header X-Api-Key.',
      'The orders API of the shop. It creates orders and looks them up by their id.\n\nEvery operation asks for an API key in the X-Api-Key header.',
    ),
    contactName: L('Equipo de pedidos', 'Orders team'),
    contactEmail: 'orders@example.com',
    customerDoc: L('Quien hace el pedido', 'Who places the order'),
    skuDoc: L('El código del producto, como lo da el catálogo', 'The product code, as the catalog gives it'),
    orderIdDoc: L('El id del pedido, como lo devuelve «Crear pedido»', 'The order id, as «Create order» returns it'),
    exOk: L('201 - Pedido creado', '201 - Order created'),
    exErr: L('400 - Sin cliente', '400 - No customer'),
  }

  // --- La API local: iniciar sesión, crear un pedido y consultarlo ---
  const ORDER = { id: 'ord-1042', status: 'CREATED', customer: 'Ana', lines: [{ sku: 'SKU-100', qty: 2 }], total: 3.0 }
  const api = createServer((req, res) => {
    let raw = ''
    req.on('data', (c) => (raw += c))
    req.on('end', () => {
      const json = (status, body) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
      const url = req.url.split('?')[0]
      if (req.method === 'POST' && url === '/login') return json(200, { access_token: 'eyJhbGciOiJIUzI1NiJ9.demo.c2lnbmF0dXJl', token_type: 'Bearer', expires_in: 3600 })
      if (req.method === 'POST' && url === '/orders') {
        let body = {}
        try {
          body = JSON.parse(raw || '{}')
        } catch {
          /* sin body */
        }
        if (!body.customer) return json(400, { error: 'customer is required' })
        return json(201, { ...ORDER, customer: body.customer, lines: body.lines ?? ORDER.lines })
      }
      if (req.method === 'GET' && url.startsWith('/orders/')) return json(200, { ...ORDER, id: url.split('/').pop() })
      return json(404, { error: 'not found' })
    })
  })
  let API
  const listening = new Promise((ok) => api.listen(0, '127.0.0.1', () => ((API = `http://127.0.0.1:${api.address().port}`), ok())))
  // Que no deje viva la captura al terminar.
  api.unref()

  // --- La colección como archivos ---
  const json = (v) => JSON.stringify(v, null, 2)
  function writeCollection(dir) {
    const req = (file, r) => {
      const full = path.join(dir, 'requests', file)
      mkdirSync(path.dirname(full), { recursive: true })
      writeFileSync(full, YAML.stringify(r, { blockQuote: 'literal', lineWidth: 0 }))
    }
    const apiKey = { type: 'apikey', key: 'X-Api-Key', value: '{{api_key}}', in: 'header' }
    const createBody = { mode: 'json', text: json({ customer: 'Ana', lines: [{ sku: 'SKU-100', qty: 2 }] }) }
    const ct = [{ key: 'Content-Type', value: 'application/json' }]
    mkdirSync(path.join(dir, 'requests', N.orders), { recursive: true })
    writeFileSync(path.join(dir, 'requests', N.orders, '_folder.yaml'), YAML.stringify({ kind: 'folder', version: 13, name: N.orders, description: `${TEXT.folderDocs}\n` }, { blockQuote: 'literal' }))
    req(`auth/login.request.yaml`, {
      kind: 'request',
      version: 13,
      name: N.login,
      protocol: 'http',
      method: 'POST',
      url: '{{api_url}}/login',
      headers: ct,
      body: { mode: 'json', text: json({ username: 'ana', password: '{{password}}' }) },
      auth: { type: 'none' },
    })
    req(`${N.orders}/create-order.request.yaml`, {
      kind: 'request',
      version: 13,
      name: N.create,
      protocol: 'http',
      method: 'POST',
      url: '{{api_url}}/orders',
      description: TEXT.createDesc,
      headers: ct,
      body: createBody,
      auth: apiKey,
      fieldDocs: { 'body:/lines/[]/sku': TEXT.skuDoc },
      examples: [
        {
          id: 'ex-ok',
          name: TEXT.exOk,
          savedAt: '2026-12-03T12:00:00.000Z',
          request: { method: 'POST', url: '{{api_url}}/orders', headers: ct, body: createBody },
          response: { status: 201, statusText: 'Created', headers: { 'content-type': 'application/json' }, body: json(ORDER) },
        },
        {
          id: 'ex-400',
          name: TEXT.exErr,
          savedAt: '2026-12-03T12:05:00.000Z',
          request: { method: 'POST', url: '{{api_url}}/orders', headers: ct, body: { mode: 'json', text: json({ lines: [] }) } },
          response: { status: 400, statusText: 'Bad Request', headers: { 'content-type': 'application/json' }, body: json({ error: 'customer is required' }) },
        },
      ],
    })
    req(`${N.orders}/get-order.request.yaml`, {
      kind: 'request',
      version: 13,
      name: N.get,
      protocol: 'http',
      method: 'GET',
      url: '{{api_url}}/orders/:orderId',
      description: TEXT.getDesc,
      pathParams: [{ key: 'orderId', value: 'ord-1042', description: TEXT.orderIdDoc }],
      headers: [],
      auth: apiKey,
    })
    // El ambiente: la URL de la API local y la API Key (una variable).
    const envDir = path.join(dir, 'environments')
    mkdirSync(envDir, { recursive: true })
    const existing = readdirSync(envDir).find((f) => f.endsWith('.yaml'))
    const envFile = path.join(envDir, existing ?? 'local.yaml')
    const env = existing ? (YAML.parse(readFileSync(envFile, 'utf8')) ?? {}) : { kind: 'environment', version: 13, name: 'local', servers: {}, id: 'local-0016-docs' }
    env.variables = { ...(env.variables ?? {}), api_url: API, api_key: 'demo-key-123', password: 'demo' }
    writeFileSync(envFile, YAML.stringify(env))
  }

  /** La carpeta de la colección abierta. */
  async function collectionDir(page) {
    await page.locator('.app-ws-btn').click()
    const root = await page.locator('.app-ws-head [title]').getAttribute('title')
    await page.keyboard.press('Escape')
    const found = readdirSync(root, { withFileTypes: true }).find((e) => e.isDirectory() && existsSync(path.join(root, e.name, 'collection.yaml')))
    return path.join(root, found.name)
  }
  async function reopen(page) {
    await page.reload()
    if (await page.locator('.welcome-dialog').isVisible({ timeout: 3000 }).catch(() => false)) await page.getByText(N.last).click()
    await page.locator('.tree-request', { hasText: N.create }).first().waitFor({ timeout: 15000 })
    await settle(page, 600)
  }
  const request = (page, name) => page.locator('.tree-request', { hasText: name }).first()
  async function send(page, name) {
    await request(page, name).click()
    await page.locator('.rq-send').click()
    await page.locator('.rq-status').first().waitFor({ timeout: 15000 })
    for (let i = 0; i < 60 && !/\d{3}/.test(await page.locator('.rq-status').first().innerText()); i++) await settle(page, 100)
  }
  const contractRow = (page, name) => page.locator('.tree-list li', { has: page.locator('.tree-contract', { hasText: new RegExp(`^${name}\\s`) }) }).first()
  async function contractMenu(page, name) {
    const row = contractRow(page, name)
    await row.scrollIntoViewIfNeeded()
    await row.hover()
    await row.locator('.row-menu-btn').click()
    await page.locator('[role="menuitem"]').first().waitFor()
  }
  const menuItem = (page, text) => page.locator('[role="menuitem"]', { hasText: text }).first()
  const closeNotices = async (page) => {
    for (const b of await page.locator('[data-testid="contracts-changed"] button, .notice button.icon-btn').all()) await b.click().catch(() => {})
  }

  /** Un workspace con la colección y un workflow armado con sus tres requests: Luvin genera «auth» y «orders». */
  async function shop(page) {
    await listening
    await page.locator('.welcome-dialog').waitFor()
    await page.locator('.wd-card', { hasText: T.createWs }).click()
    await page.locator('.wd-form input').first().fill('Demo')
    await page.getByRole('button', { name: T.createWsGo }).click()
    await page.locator('.home').waitFor()
    await page.locator('.home-action', { hasText: T.newCol }).click()
    await page.locator('.home-new input').fill(N.collection)
    await page.locator('.home-new').getByRole('button', { name: T.create }).click()
    await page.locator('.tree-collection.current', { hasText: N.collection }).waitFor()
    const dir = await collectionDir(page)
    writeCollection(dir)
    await reopen(page)
    // Como la persona: prueba cada request suelto antes de armar el workflow.
    for (const name of [N.login, N.get]) await send(page, name)
    await page.locator('.tree-add', { hasText: N.newWorkflow }).first().click()
    await page.locator('.builder').waitFor({ timeout: 15000 })
    for (const name of [N.login, N.create, N.get]) {
      await page.locator('.bl-add-step').click()
      await page.locator('.bl-pick .bl-op:not(.bl-op-pattern)', { hasText: name }).first().click()
      await page.locator('.bl-pick').waitFor({ state: 'detached' })
      await settle(page, 600)
    }
    await contractRow(page, N.orders).waitFor({ timeout: 20000 })
    await settle(page, 1200)
    return dir
  }

  const scenes = {}

  scenes['contracts-generated'] = async () => {
    const page = await freshPage()
    const dir = await shop(page)
    await closeNotices(page)
    // El árbol: los contratos de las carpetas y su menú.
    await contractMenu(page, N.orders)
    await shot(page, 'contracts-tree-menu')
    // Abrir: recién generado, en el modo Dividido (el de partida), con el encabezado vacío.
    await menuItem(page, L('Abrir', 'Open')).click()
    await page.locator('[data-testid="contract-view"]').waitFor()
    await page.locator('[data-testid="contract-mode-split"]').click()
    await settle(page, 1500)
    await shot(page, 'contract-generated-split')
    // El encabezado se edita en su lugar (modo Visual).
    await page.locator('[data-testid="contract-mode-visual"]').click()
    await settle(page, 800)
    await page.locator('[data-testid="contract-edit-header"]').first().click()
    await page.locator('[data-testid="contract-header-form"]').waitFor()
    await page.locator('[data-testid="contract-header-description"]').fill(TEXT.headerDesc)
    await page.locator('[data-testid="contract-header-contact-name"]').fill(TEXT.contactName)
    await page.locator('[data-testid="contract-header-contact-email"]').fill(TEXT.contactEmail)
    await shot(page, 'contract-header-edit')
    await page.locator('[data-testid="contract-header-save"]').click()
    await page.locator('[data-testid="contract-header"]').waitFor()
    await settle(page, 1500)
    // El visor completa la descripción de una operación al abrirla la primera vez: se abre y se cierra cada una.
    for (const row of await page.locator('.lv-op').all()) {
      await row.click()
      await settle(page, 500)
      await row.click()
      await settle(page, 300)
    }
    await page.locator('[data-testid="contract-status"]').evaluate((el) => el.scrollIntoView({ block: 'start' }))
    await settle(page, 600)
    await shot(page, 'contract-visual')
    // Una operación abierta: de qué request sale, Probar, sus parámetros y de dónde sale cada respuesta.
    const op = page.locator('.lv-op', { hasText: '/orders' }).filter({ hasText: 'POST' }).first()
    await op.scrollIntoViewIfNeeded()
    await op.click()
    await settle(page, 1000)
    await page.locator('.lv-resp-wrap').first().evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await settle(page, 600)
    await shot(page, 'contract-operation')
    await op.click()
    await settle(page, 500)
    // Autorizar: de dónde sale el valor para «Probar».
    await page.locator('[data-testid="contract-server-auth"]').scrollIntoViewIfNeeded()
    await page.locator('[data-testid="contract-authorize"]').click()
    await page.locator('[data-testid="contract-authorize-dialog"]').waitFor()
    await shot(page, 'contract-authorize')
    await page.keyboard.press('Escape')
    await settle(page, 400)
    // Las sugerencias, en su panel.
    await page.locator('[data-testid="contract-suggestions-chip"]').click()
    await page.locator('[data-testid="contract-suggestions"]').waitFor()
    await shot(page, 'contract-suggestions')
    await page.locator('[data-testid="contract-suggestions-close"]').click()
    // Renombrar y eliminar, desde el árbol (sin confirmar).
    await contractMenu(page, N.orders)
    await menuItem(page, L('Renombrar…', 'Rename…')).click()
    const rename = page.locator('[role="dialog"]').last()
    await rename.waitFor()
    await shot(page, 'contract-rename')
    await rename.getByRole('button', { name: L('Cancelar', 'Cancel') }).click()
    await contractMenu(page, N.orders)
    await menuItem(page, L('Eliminar…', 'Delete…')).click()
    const del = page.locator('[role="dialog"]').last()
    await del.waitFor()
    await shot(page, 'contract-delete')
    await del.getByRole('button', { name: L('Cancelar', 'Cancel') }).click()
    // Los contratos como quedaron, para citarlos en la documentación (no se publican).
    const contracts = path.join(dir, 'contracts', 'generated')
    for (const f of readdirSync(contracts)) writeFileSync(path.join(ctx.OUT, `_${f}`), readFileSync(path.join(contracts, f), 'utf8'))
    await done()
  }

  scenes['request-contract'] = async () => {
    const page = await freshPage()
    await shop(page)
    await closeNotices(page)
    // La pestaña Contrato del request.
    await request(page, N.create).click()
    await page.locator('.rq').waitFor()
    // Más alto el request, para ver la pestaña entera (la respuesta todavía está vacía).
    const handle = await page.locator('.rq-split-handle').first().boundingBox()
    if (handle) {
      await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2)
      await page.mouse.down()
      await page.mouse.move(handle.x + handle.width / 2, handle.y + 230, { steps: 8 })
      await page.mouse.up()
    }
    await page.locator('.rq-req-tabs [role="tab"][data-tab="contract"]').click()
    await page.locator('[data-testid="request-contract"]').waitFor()
    await settle(page, 800)
    await shot(page, 'request-contract-tab')
    // Describir los datos del body, en su árbol.
    await page.locator('.rq-req-tabs [role="tab"][data-tab="body"]').click()
    await page.locator('.rq-body-modes .segmented').getByRole('button', { name: L('Describir datos', 'Describe fields') }).click()
    const tree = page.locator('[data-testid="body-describe"]')
    await tree.waitFor()
    const lines = tree.locator('[data-field=' + JSON.stringify(JSON.stringify(['lines'])) + ']').first()
    if (await lines.count()) await lines.click().catch(() => {})
    const customer = tree.locator('[data-field=' + JSON.stringify(JSON.stringify(['customer'])) + ']').first()
    await customer.hover()
    await customer.locator('[data-testid="field-doc-describe"]').click()
    await page.locator('[data-testid="field-doc-editor"] input').fill(TEXT.customerDoc)
    await settle(page, 500)
    await shot(page, 'request-describe-fields')
    await page.locator('[data-testid="field-doc-editor"] input').press('Escape')
    // La descripción bajo el título, editada en su lugar.
    await page.locator('.rq-desc-text').click()
    await page.locator('.rq-desc-input').waitFor()
    await settle(page, 400)
    await shot(page, 'request-description-edit')
    await page.locator('.rq-desc-input').press('Escape')
    // La respuesta al lado.
    await page.locator('.rq-req-tabs [role="tab"][data-tab="body"]').click()
    await page.locator('.rq-body-modes .segmented').getByRole('button', { name: L('Editar', 'Edit') }).click()
    await page.locator('.rq-send').click()
    await page.locator('.rq-status').first().waitFor({ timeout: 15000 })
    await page.locator('.rq-layout button').nth(1).click()
    await settle(page, 1200)
    await shot(page, 'request-response-beside')
    await done()
  }

  return scenes
}
