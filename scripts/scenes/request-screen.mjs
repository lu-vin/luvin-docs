// Escenas de la pantalla del request (luvin-architecture: app 0023 y app 0026): la fila del título con sus enlaces, las
// pestañas en tres grupos, Params con las variables de ruta primero y las ayudas en un ⓘ, la respuesta en dos filas
// (abajo, al lado y minimizada), «Buscar» con el panel de Luvin (también en Preview), «Filtrar» con JSONPath, el filtro
// de una tabla larga, Tab en el body; y la pestaña Docs de un request REST (Leer, Editar, los pendientes y Datos con el
// tipo, «Obligatorio» y «Siempre viene») y la Docs simple de un request GraphQL.
// La colección se escribe como archivos (una carpeta «Tienda» con tres requests) y la API es local, con un puerto libre.
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readdirSync } from 'node:fs'

export default (ctx) => {
  const { ES, T, path, writeFileSync, freshPage, shot, settle, done, resize } = ctx
  const L = (es, en) => (ES ? es : en)

  const N = {
    folder: L('Tienda', 'Shop'),
    list: L('Listar productos', 'List products'),
    get: L('Ver producto', 'Get product'),
    order: L('Crear pedido', 'Create order'),
    gql: L('Buscar productos', 'Search products'),
    last: L('Tu último workspace', 'Your last workspace'),
  }
  const TEXT = {
    purpose: L(
      'Crea un pedido para un cliente con una o más líneas. Lo usa la caja de la tienda al confirmar la compra.',
      'Creates an order for a customer with one or more lines. The shop checkout uses it when the purchase is confirmed.',
    ),
    avoid: L('No cobra: el pago va aparte. Para ver un pedido que ya existe, usa «Ver pedido».', 'It does not charge: payment is separate. To see an order that already exists, use «Get order».'),
    r201: L('El pedido quedó creado. Guarda su `id` para consultarlo después.', 'The order was created. Keep its `id` to look it up later.'),
    customer: L('Quien hace el pedido', 'Who places the order'),
    sku: L('El código del producto, como lo da el catálogo', 'The product code, as the catalog gives it'),
    category: L('Solo los productos de esta categoría', 'Only the products of this category'),
    skuPath: L('El código del producto', 'The product code'),
  }

  // --- La API local: productos y pedidos, con varios headers en la respuesta ---
  const NAMES = ['Apple', 'Banana', 'Cherry', 'Date', 'Elderberry', 'Fig', 'Grape', 'Honeydew', 'Kiwi', 'Lemon']
  const PRODUCTS = NAMES.map((name, i) => ({ sku: `SKU-${100 + i}`, name, price: +(1.5 + i * 0.75).toFixed(2), stock: 40 - i * 4, category: ['fruit', 'berry', 'citrus'][i % 3], tags: i % 2 ? ['fresh'] : ['fresh', 'organic'] }))
  const api = createServer((req, res) => {
    let raw = ''
    req.on('data', (c) => (raw += c))
    req.on('end', () => {
      const json = (status, body) =>
        res
          .writeHead(status, {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'max-age=60',
            etag: 'W/"5f-1a2b3c"',
            'x-request-id': 'req-7d1f0c',
            'x-ratelimit-limit': '100',
            'x-ratelimit-remaining': '99',
          })
          .end(JSON.stringify(body))
      const url = req.url.split('?')[0]
      if (req.method === 'GET' && url === '/products') return json(200, { total: PRODUCTS.length, page: 1, items: PRODUCTS })
      if (req.method === 'GET' && url.startsWith('/products/')) return json(200, PRODUCTS.find((p) => url.endsWith(p.sku)) ?? PRODUCTS[0])
      if (req.method === 'POST' && url === '/orders') {
        let body = {}
        try {
          body = JSON.parse(raw || '{}')
        } catch {
          /* sin body */
        }
        if (!body.customer) return json(400, { error: 'customer is required' })
        return json(201, { id: 'ord-1042', status: 'CREATED', customer: body.customer, lines: body.lines ?? [], total: 3 })
      }
      if (req.method === 'POST' && url === '/graphql') return json(200, { data: { products: PRODUCTS.slice(0, 3).map(({ sku, name }) => ({ sku, name })) } })
      return json(404, { error: 'not found' })
    })
  })
  api.unref()
  let REQ
  const listening = new Promise((ok) => api.listen(0, '127.0.0.1', () => ok((REQ = `http://127.0.0.1:${api.address().port}`))))

  const yamlText = (s) => JSON.stringify(s)
  async function collectionDir(page) {
    await page.locator('.app-ws-btn').click()
    const root = await page.locator('.app-ws-head [title]').getAttribute('title')
    await page.keyboard.press('Escape')
    return path.join(root, readdirSync(root, { withFileTypes: true }).find((e) => e.isDirectory() && existsSync(path.join(root, e.name, 'collection.yaml'))).name)
  }

  /** Un workspace con la colección «Shop»: una carpeta con los requests escritos como archivos (el de pedidos, documentado). */
  async function start(page) {
    await listening
    await page.locator('.welcome-dialog').waitFor()
    await page.locator('.wd-card', { hasText: T.createWs }).click()
    await page.locator('.wd-form input').first().fill('Demo')
    await page.getByRole('button', { name: T.createWsGo }).click()
    await page.locator('.home').waitFor()
    await page.locator('.home-action', { hasText: T.newCol }).click()
    await page.locator('.home-new input').fill('Shop')
    await page.locator('.home-new').getByRole('button', { name: T.create }).click()
    await page.locator('.tree-collection.current', { hasText: 'Shop' }).waitFor()
    await settle(page, 800)
    const dir = await collectionDir(page)
    const envDir = path.join(dir, 'environments')
    mkdirSync(envDir, { recursive: true })
    if (!readdirSync(envDir).some((f) => f.endsWith('.yaml'))) writeFileSync(path.join(envDir, 'local.yaml'), 'kind: environment\nversion: 14\nname: local\nservers: {}\n')
    const reqDir = path.join(dir, 'requests', 'shop')
    mkdirSync(reqDir, { recursive: true })
    writeFileSync(path.join(reqDir, '_folder.yaml'), `kind: folder\nversion: 13\nname: ${N.folder}\nid: fold-rs-shop\n`)
    const req = (file, body) => writeFileSync(path.join(reqDir, `${file}.request.yaml`), `kind: request\nversion: 14\nid: req-rs-${file}\n${body}`)
    req('list', `name: ${N.list}\nprotocol: http\nmethod: GET\nurl: '${REQ}/products'\nparams:\n  - key: category\n    value: fruit\n    description: ${yamlText(TEXT.category)}\n  - key: page\n    value: '1'\nauth:\n  type: inherit\n`)
    req('get', `name: ${N.get}\nprotocol: http\nmethod: GET\nurl: '${REQ}/products/:sku'\npathParams:\n  - key: sku\n    value: SKU-100\n    description: ${yamlText(TEXT.skuPath)}\nparams:\n  - key: fields\n    value: name,price\nauth:\n  type: inherit\n`)
    const order = JSON.stringify({ customer: 'Ana', lines: [{ sku: 'SKU-100', qty: 2 }] }, null, 2)
    const ok = JSON.stringify({ id: 'ord-1042', status: 'CREATED', customer: 'Ana', lines: [{ sku: 'SKU-100', qty: 2 }], total: 3 }, null, 2)
    const indent = (s, n) => s.split('\n').map((l) => ' '.repeat(n) + l).join('\n')
    req(
      'order',
      [
        `name: ${N.order}`,
        `description: ${yamlText(TEXT.purpose)}`,
        'protocol: http',
        'method: POST',
        `url: '${REQ}/orders'`,
        'headers:',
        '  - key: Content-Type',
        '    value: application/json',
        'auth:',
        '  type: inherit',
        'body:',
        '  mode: json',
        '  text: |-',
        indent(order, 4),
        'requiredFields:',
        '  - body:customer',
        'fieldDocs:',
        `  body:/customer: ${yamlText(TEXT.customer)}`,
        `  body:/lines/[]/sku: ${yamlText(TEXT.sku)}`,
        `whenNotToUse: ${yamlText(TEXT.avoid)}`,
        'responseDocs:',
        `  "201": ${yamlText(TEXT.r201)}`,
        'examples:',
        '  - id: ex-rs-201',
        `    name: ${yamlText(L('201 - Pedido creado', '201 - Order created'))}`,
        '    savedAt: 2026-12-20T10:00:00.000Z',
        '    request:',
        '      method: POST',
        `      url: '${REQ}/orders'`,
        '      body:',
        '        mode: json',
        `        text: ${yamlText(order)}`,
        '    response:',
        '      status: 201',
        '      statusText: Created',
        '      headers:',
        '        content-type: application/json',
        '      body: |-',
        indent(ok, 8),
        '  - id: ex-rs-400',
        `    name: ${yamlText(L('400 - Sin cliente', '400 - No customer'))}`,
        '    savedAt: 2026-12-20T10:01:00.000Z',
        '    request:',
        '      method: POST',
        `      url: '${REQ}/orders'`,
        '      body:',
        '        mode: json',
        `        text: '{"lines": []}'`,
        '    response:',
        '      status: 400',
        '      statusText: Bad Request',
        '      headers:',
        '        content-type: application/json',
        `      body: '{"error": "customer is required"}'`,
        '',
      ].join('\n'),
    )
    req('gql', `name: ${N.gql}\nprotocol: graphql\nmethod: POST\nurl: '${REQ}/graphql'\nquery: |-\n  query {\n    products { sku name }\n  }\nauth:\n  type: inherit\n`)
    await page.reload({ timeout: 30000 })
    if (await page.locator('.welcome-dialog').isVisible({ timeout: 3000 }).catch(() => false)) await page.getByText(N.last).click()
    const folder = page.locator('.tree-requests .tree-rfolder-row', { hasText: N.folder }).first()
    await folder.waitFor({ timeout: 15000 })
    if ((await folder.getAttribute('aria-expanded')) !== 'true') await folder.click()
    await page.locator('.tree-request', { hasText: N.list }).first().waitFor()
    await settle(page, 800)
    return dir
  }

  async function open(page, name) {
    await page.locator('.tree-request', { hasText: name }).first().click()
    await page.locator('.rq-url').waitFor()
    await settle(page, 600)
  }
  const reqTab = (page, id) => page.locator(`.rq-req-tabs [role="tab"][data-tab="${id}"]`).first()
  const resTab = (page, id) => page.locator(`.rq-res-tabs [role="tab"][data-tab="${id}"]`).first()
  const tool = (page, label) => page.locator(`.rq-res-tools button[aria-label="${label}"]`).first()
  async function send(page) {
    await page.locator('.rq-send').click()
    await page.locator('.rq-status').first().waitFor({ timeout: 15000 })
    await settle(page, 900)
  }
  const away = (page) => page.mouse.move(640, 14)
  /** El divisor entre el request y la respuesta: `dy` hacia abajo agranda el request. */
  async function drag(page, dy) {
    const h = await page.locator('.rq-split-handle').first().boundingBox()
    if (!h) return
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2)
    await page.mouse.down()
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2 + dy, { steps: 8 })
    await page.mouse.up()
    await settle(page, 300)
  }

  return {
    async 'request-screen'() {
      const page = await freshPage()
      await start(page)

      // La pantalla entera: la fila del título con sus enlaces, las pestañas en tres grupos y la respuesta en dos filas.
      await open(page, N.list)
      await send(page)
      await away(page)
      await shot(page, 'request-screen')
      // Más alta la respuesta para buscar y filtrar.
      await drag(page, -260)

      // Buscar en la respuesta (Pretty): el panel de Luvin, «1 de N».
      await tool(page, L('Buscar', 'Search')).click()
      const search = page.locator('.lv-search input').first()
      await search.waitFor()
      await search.fill('fruit')
      await settle(page, 500)
      await page.keyboard.press('Enter')
      await settle(page, 400)
      await away(page)
      await shot(page, 'request-search')
      await page.keyboard.press('Escape')

      // Buscar en Preview: la misma búsqueda, sobre el árbol.
      await page.locator('.rq-res-tools .segmented button', { hasText: 'Preview' }).click()
      await settle(page, 500)
      await tool(page, L('Buscar', 'Search')).click()
      const treeSearch = page.locator('.rq-tree-search input').first()
      await treeSearch.waitFor()
      await treeSearch.fill('berry')
      await settle(page, 600)
      await away(page)
      await shot(page, 'request-search-preview')
      await page.locator('.rq-tree-search button[aria-label="' + L('Cerrar', 'Close') + '"]').click()

      // Filtrar con JSONPath: solo los nombres.
      await page.locator('.rq-res-tools .segmented button', { hasText: 'Pretty' }).click()
      await tool(page, L('Filtrar', 'Filter')).click()
      const filter = page.locator('.rq-filter-input')
      await filter.waitFor()
      await filter.fill('$.items[*].name')
      await settle(page, 700)
      await page.evaluate(() => document.activeElement?.blur?.())
      await away(page)
      await shot(page, 'request-filter')
      await page.locator('.rq-filter .icon-btn').click()

      // Una tabla larga de la respuesta: los headers, con su filtro.
      await resTab(page, 'headers').click()
      const tf = page.locator('.rq-res-content input').first()
      await tf.waitFor()
      await tf.fill('rate')
      await settle(page, 500)
      await away(page)
      await shot(page, 'request-headers-filter')
      await tf.fill('')
      await resTab(page, 'body').click()

      // Minimizada: queda solo la primera fila de la respuesta.
      await drag(page, 260)
      await page.locator('[data-testid="response-minimize"]').click()
      await settle(page, 600)
      await away(page)
      await shot(page, 'request-response-minimized')
      await page.locator('[data-testid="response-minimize"]').click()
      await settle(page, 400)

      // Params: las variables de ruta primero, y la ayuda de la tabla en su ⓘ.
      await open(page, N.get)
      await send(page)
      await reqTab(page, 'params').click()
      const tip = page.locator('.rq-req-body .info-tip-btn').first()
      await tip.hover()
      await settle(page, 500)
      await shot(page, 'request-params')

      // Al lado: la respuesta a la derecha.
      await open(page, N.order)
      await reqTab(page, 'body').click()
      await send(page)
      await page.locator('.rq-layout button[data-layout="beside"]').click()
      await settle(page, 1000)
      // Tab en el body: la línea que dice cómo salir del editor.
      const editor = page.locator('.rq-body .cm-content').first()
      await editor.click()
      await settle(page, 400)
      await away(page)
      await shot(page, 'request-beside')
      await page.locator('.rq-layout button[data-layout="below"]').click()
      await settle(page, 600)
      await done()
    },

    async 'request-docs'() {
      const page = await freshPage({ size: { width: 1440, height: 900 } })
      await start(page)

      // Un request sin documentar: los pendientes, en la pestaña y en Leer.
      await open(page, N.get)
      await reqTab(page, 'docs').click()
      await page.locator('[data-testid="rdocs-read"]').waitFor()
      await settle(page, 800)
      await away(page)
      await shot(page, 'request-docs-pending')

      // El request documentado, en Leer, con su contrato ya creado.
      await open(page, N.order)
      await reqTab(page, 'docs').click()
      await page.locator('[data-testid="rdocs-read"]').waitFor()
      const create = page.locator('[data-testid="rdocs-create-contract"]')
      if (await create.count()) {
        await create.click()
        await settle(page, 1500)
        // El aviso «Contrato creado» se cierra: no es de esta pantalla.
        const notice = page.locator('[data-testid="contracts-changed"] button').last()
        if (await notice.count()) await notice.click()
        await open(page, N.order)
        await reqTab(page, 'docs').click()
        await page.locator('[data-testid="rdocs-read"]').waitFor()
      }
      await settle(page, 900)
      await away(page)
      await shot(page, 'request-docs-read')
      // La Salida: una entrada por código, con lo que significa y su JSON.
      await page.locator('[data-testid="rdocs-out"]').evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await settle(page, 600)
      await shot(page, 'request-docs-output')

      // Editar: la plantilla de tres secciones y la columna de la derecha.
      await page.locator('[data-testid="rdocs-mode-edit"]').click()
      await page.locator('[data-testid="rdocs-edit-purpose"]').waitFor()
      await settle(page, 900)
      await away(page)
      await shot(page, 'request-docs-edit')
      await page.locator('[data-testid="rdocs-edit-codes"]').evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await settle(page, 600)
      await shot(page, 'request-docs-codes')

      // Datos: el tipo, «Obligatorio» y «Siempre viene»; después, el menú de tipo de un dato.
      await page.locator('[data-testid="rdocs-data-toggle"]').click()
      await page.locator('[data-testid="rdocs-data-row"]').first().waitFor()
      await page.locator('[data-testid="rdocs-data"]').evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await settle(page, 600)
      await shot(page, 'request-docs-data')
      const qty = page.locator('[data-testid="rdocs-data-row"]', { hasText: 'qty' }).first()
      await qty.evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await qty.locator('[data-testid="rdocs-type"]').click()
      await page.locator('[data-testid="rdocs-type-menu"]').waitFor()
      await settle(page, 500)
      await shot(page, 'request-docs-type')
      await page.keyboard.press('Escape')
      await settle(page, 300)

      // La Docs simple de un request GraphQL, vacía: la guía.
      await open(page, N.gql)
      await reqTab(page, 'docs').click()
      await page.locator('[data-testid="sdocs"]').waitFor()
      await settle(page, 700)
      await away(page)
      await shot(page, 'request-docs-simple')
      await done()
    },
  }
}
