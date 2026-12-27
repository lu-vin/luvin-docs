// Escenas de la bienvenida con tus workspaces y del árbol de la colección (luvin-architecture: app 0022, 0031, 0032 y
// 0033): los workspaces recientes y «Cambiar a» en la barra; el árbol con sus métodos en color, renombrar en el mismo
// lugar, el clic derecho, elegir varios con la barra y su menú, pegar en una carpeta, deshacer y el menú de una pestaña.
// Los workspaces se escriben en la carpeta temporal de la app (datos de prueba) y se abren con «Abrir un workspace».
import { randomUUID } from 'node:crypto'
import { mkdirSync, rmSync } from 'node:fs'

export default (ctx) => {
  const { ES, API, path, writeFileSync, appHome, freshPage, shot, settle, done } = ctx
  const L = ES
    ? {
        openCard: /Abrir (un|otro) workspace/,
        switchWs: 'Cerrar y cambiar de workspace',
        seeAll: /Ver los \d+/,
        demo: 'Demo',
        ws: [['Documents/Luvin/clinica', 'Clínica veterinaria'], ['Documents/Luvin/partners', 'Portal de partners'], ['Desktop/demo-antigua', 'Demo antigua'], ['Documents/Luvin/pagos', 'Pagos QA'], ['Documents/Luvin/tienda', 'Pruebas de la tienda']],
        gone: 'Desktop/demo-antigua',
        folders: { products: 'Productos', orders: 'Pedidos', customers: 'Clientes' },
        req: { list: 'Listar productos', detail: 'Detalle del producto', create: 'Crear producto', update: 'Actualizar producto', price: 'Cambiar precio', remove: 'Eliminar producto', orders: 'Listar pedidos', order: 'Crear pedido', customer: 'Buscar cliente', health: 'Estado del servicio' },
        shop: 'Tienda',
        wf: 'verProducto',
        wfSummary: 'Ver un producto',
      }
    : {
        openCard: /Open (a|another) workspace/,
        switchWs: 'Close and switch workspace',
        seeAll: /See all \d+/,
        demo: 'Demo',
        ws: [['Documents/Luvin/pet-clinic', 'Pet clinic'], ['Documents/Luvin/partners', 'Partners portal'], ['Desktop/old-demo', 'Old demo'], ['Documents/Luvin/payments-qa', 'Payments QA'], ['Documents/Luvin/shop-tests', 'Shop tests']],
        gone: 'Desktop/old-demo',
        folders: { products: 'Products', orders: 'Orders', customers: 'Customers' },
        req: { list: 'List products', detail: 'Product detail', create: 'Create product', update: 'Update product', price: 'Change price', remove: 'Delete product', orders: 'List orders', order: 'Create order', customer: 'Find customer', health: 'Health check' },
        shop: 'Shop',
        wf: 'viewProduct',
        wfSummary: 'View a product',
      }

  const put = (file, text) => {
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, text)
  }
  /** Un workspace en `rel` (dentro de la carpeta de la app), con sus colecciones. Devuelve su carpeta. */
  const writeWorkspace = (rel, name, collections = []) => {
    const dir = path.join(appHome(), rel)
    put(path.join(dir, 'luvin.yaml'), `kind: workspace\nversion: 13\nid: ${randomUUID()}\nname: ${name}\ncollections:${collections.length ? collections.map((c) => `\n  - ${c}`).join('') : ' []'}\n`)
    return dir
  }
  const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const request = (dir, name, method, url, folder = '') =>
    put(path.join(dir, 'requests', folder, `${slug(name)}.request.yaml`), `kind: request\nversion: 13\nname: ${name}\nprotocol: http\nmethod: ${method}\nurl: "${url}"\nid: ${randomUUID()}\n`)
  const folder = (dir, name) => {
    put(path.join(dir, 'requests', slug(name), '_folder.yaml'), `kind: folder\nversion: 13\nname: ${name}\nid: ${randomUUID()}\n`)
    return slug(name)
  }
  /** El workspace «Demo» con la colección de la tienda: su Arazzo, su contrato y requests en carpetas (la API local). */
  const writeShop = () => {
    const ws = writeWorkspace(`Documents/Luvin/${slug(L.demo)}`, L.demo, ['shop'])
    const col = path.join(ws, 'shop')
    put(path.join(col, 'collection.yaml'), `kind: collection\nversion: 13\nid: ${randomUUID()}\nname: ${L.shop}\n`)
    put(path.join(col, 'environments', 'local.yaml'), `kind: environment\nversion: 14\nname: local\nid: ${randomUUID()}\n`)
    put(
      path.join(col, 'contracts', 'shop.openapi.yaml'),
      `openapi: 3.0.3\ninfo: { title: Shop, version: 1.0.0 }\nservers: [{ url: ${API} }]\npaths:\n  /products:\n    get:\n      operationId: listProducts\n      summary: ${L.req.list}\n      responses: { '200': { description: The products } }\n  /products/{sku}:\n    get:\n      operationId: getProduct\n      summary: ${L.req.detail}\n      parameters: [{ name: sku, in: path, required: true, schema: { type: string } }]\n      responses: { '200': { description: The product } }\n`,
    )
    put(
      path.join(col, 'workflows', 'shop.arazzo.yaml'),
      `arazzo: 1.0.1\ninfo: { title: ${L.shop}, version: 1.0.0 }\nsourceDescriptions: [{ name: shop, url: ../contracts/shop.openapi.yaml, type: openapi }]\nworkflows:\n  - workflowId: ${L.wf}\n    summary: ${L.wfSummary}\n    steps:\n      - stepId: listProducts\n        operationId: listProducts\n        successCriteria: [{ condition: $statusCode == 200 }]\n        outputs:\n          sku: $response.body#/items/0/sku\n      - stepId: getProduct\n        operationId: getProduct\n        parameters: [{ name: sku, in: path, value: $steps.listProducts.outputs.sku }]\n        successCriteria: [{ condition: $statusCode == 200 }]\n`,
    )
    const products = folder(col, L.folders.products)
    request(col, L.req.list, 'GET', `${API}/products`, products)
    request(col, L.req.detail, 'GET', `${API}/products/SKU-100`, products)
    request(col, L.req.create, 'POST', `${API}/products`, products)
    request(col, L.req.update, 'PUT', `${API}/products/SKU-100`, products)
    request(col, L.req.price, 'PATCH', `${API}/products/SKU-100`, products)
    request(col, L.req.remove, 'DELETE', `${API}/products/SKU-100`, products)
    const orders = folder(col, L.folders.orders)
    request(col, L.req.orders, 'GET', `${API}/orders`, orders)
    request(col, L.req.order, 'POST', `${API}/orders`, orders)
    const customers = folder(col, L.folders.customers)
    request(col, L.req.customer, 'GET', `${API}/customers?email=ana@example.com`, customers)
    request(col, L.req.health, 'GET', `${API}/health`)
    put(path.join(col, '.gitattributes'), '.luvin/** linguist-generated=true gitlab-generated=true\n')
    return ws
  }
  /** Abre la carpeta `dir` con «Abrir un/otro workspace», cerrando antes el abierto. */
  const openFolder = async (page, dir, name) => {
    if (await page.locator('.app-ws-btn').isVisible().catch(() => false)) {
      await page.locator('.app-ws-btn').click()
      await page.getByRole('menuitem', { name: L.switchWs }).click()
    }
    await page.locator('.welcome-dialog').waitFor()
    writeFileSync(path.join(appHome(), 'next-pick.txt'), dir)
    await page.locator('.wd-card', { hasText: L.openCard }).click()
    await page.locator('.app-ws-btn', { hasText: name }).waitFor({ timeout: 20000 })
  }
  const away = (page) => page.mouse.move(1200, 760)
  /** Lo que se haya corrido al llevar una fila a la vista vuelve a su lugar: la ventana entera, siempre desde arriba. */
  const unshift = (page) =>
    page.evaluate(() => {
      for (const el of [document.scrollingElement, document.body, ...document.querySelectorAll('#root, #root > *, #root > * > *, #root > * > * > *')]) if (el && el.scrollTop > 0 && !el.closest('nav')) el.scrollTop = 0
    })
  const snap = async (page, name) => {
    await unshift(page)
    await shot(page, name)
  }
  const row = (page, name) => page.locator('.tree-requests .tree-request', { hasText: name }).first()
  const folderRow = (page, name) => page.locator('.tree-requests .tree-rfolder-row', { hasText: name }).first()

  return {
    async 'welcome-recent'() {
      const page = await freshPage()
      await page.locator('.welcome-dialog').waitFor()
      for (const [rel, name] of L.ws) await openFolder(page, writeWorkspace(rel, name), name)
      // El menú del workspace en la barra: «Cambiar a» con los tres más recientes y «Ver todos los workspaces (5)…».
      await page.locator('.app-ws-btn').click()
      await page.locator('.app-ws-section').waitFor()
      await settle(page, 400)
      await shot(page, 'workspace-switch-menu')
      await page.keyboard.press('Escape')
      // Una carpeta que se borró: en la bienvenida se marca «No está en…», con «Buscar…» y «Quitar de la lista».
      rmSync(path.join(appHome(), L.gone), { recursive: true, force: true })
      await page.locator('.app-ws-btn').click()
      await page.getByRole('menuitem', { name: L.switchWs }).click()
      await page.locator('.welcome-dialog .wd-featured').waitFor()
      await page.locator('.wd-ws.missing').waitFor({ timeout: 10000 })
      await away(page)
      await shot(page, 'welcome-recent')
      // «Ver los 4»: todos, con el buscador.
      await page.locator('.wd-recent-head button', { hasText: L.seeAll }).click()
      await page.locator('.wd-search input').waitFor()
      await shot(page, 'welcome-recent-all')
      await done()
    },

    async tree() {
      const page = await freshPage()
      await page.locator('.welcome-dialog').waitFor()
      await openFolder(page, writeShop(), L.demo)
      await page.locator('.tree-requests .tree-request').first().waitFor()
      // Un request abierto: el método en su color en el árbol y en la pestaña.
      await row(page, L.req.update).click()
      await page.locator('.rq').waitFor()
      await away(page)
      await snap(page, 'tree-requests')
      // El clic derecho en un request: la misma lista que su ⋯.
      const detail = row(page, L.req.detail)
      const b = await detail.boundingBox()
      await page.mouse.click(b.x + 90, b.y + b.height / 2, { button: 'right' })
      await page.locator('.context-menu').first().waitFor()
      await settle(page, 300)
      await snap(page, 'tree-context-menu')
      await page.keyboard.press('Escape')
      // Doble clic en el archivo Arazzo: su título se edita en la misma fila.
      await page.locator('.tree-file').first().dblclick()
      await page.locator('.tree-workflows input').first().waitFor()
      await snap(page, 'tree-rename-title')
      await page.keyboard.press('Escape')
      // Más lugar para los requests: la sección Workflows, plegada.
      await page.locator('.tree-workflows .tree-sec').first().click()
      // Varios a la vez: un clic, ⇧-clic cuatro filas más abajo y ⌘-clic en otra carpeta.
      await row(page, L.req.create).click()
      await row(page, L.req.detail).click({ modifiers: ['Shift'] })
      await row(page, L.req.customer).click({ modifiers: [process.platform === 'darwin' ? 'Meta' : 'Control'] })
      await page.locator('.tree-selbar').waitFor()
      const picked = await row(page, L.req.create).boundingBox()
      await page.mouse.click(picked.x + 90, picked.y + picked.height / 2, { button: 'right' })
      await page.locator('.context-menu').first().waitFor()
      await settle(page, 300)
      await snap(page, 'tree-selection')
      await page.keyboard.press('Escape')
      // Cortar (⌘X con el foco en una fila elegida): se ven atenuados; el menú de otra carpeta ofrece «Pegar 5 requests aquí».
      await row(page, L.req.create).focus()
      await page.keyboard.press(process.platform === 'darwin' ? 'Meta+x' : 'Control+x')
      await page.locator('.tree-request.cut').first().waitFor()
      const orders = await folderRow(page, L.folders.orders).boundingBox()
      await page.mouse.click(orders.x + 90, orders.y + orders.height / 2, { button: 'right' })
      await page.locator('.context-menu').first().waitFor()
      await settle(page, 300)
      await snap(page, 'tree-paste')
      // Pegar: el aviso dice qué pasó y trae «Deshacer».
      await page.locator('.context-menu [role="menuitem"]').first().click()
      await page.locator('.ws-notice').first().waitFor()
      await away(page)
      await snap(page, 'tree-undo')
      // El clic derecho en la pestaña: cerrar, y debajo la lista del ⋯ de su request.
      const tabEl = page.locator('.ws-tabs .ws-tab.active').first()
      const t = await tabEl.boundingBox()
      await page.mouse.click(t.x + t.width / 2, t.y + t.height / 2, { button: 'right' })
      await page.locator('.context-menu').first().waitFor()
      await settle(page, 300)
      await snap(page, 'tab-menu')
      await page.keyboard.press('Escape')
      await done()
    },
  }
}
