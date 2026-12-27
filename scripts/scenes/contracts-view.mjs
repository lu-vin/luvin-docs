// Escenas de la vista del contrato (luvin-architecture: app 0025 y app 0034): un contrato OpenAPI del equipo con dos
// grupos, una operación obsoleta, esquemas con $ref, un body con dos ejemplos y una respuesta sin ejemplo; «Probar con»,
// «Autorizar» con Basic y Token, «Probar» con su tabla Headers, el token de una respuesta con «Usarlo para probar» y las
// tres revisiones de lo que respondió (calza, no calza y un status que el contrato no tiene). Y un contrato AsyncAPI con
// sus servidores y «Revisar un mensaje».
// La colección se escribe como archivos y la API es local, con un puerto libre. Datos inventados.
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import YAML from 'yaml'

export default (ctx) => {
  const { ES, T, path, writeFileSync, freshPage, shot, settle, done } = ctx
  const L = (es, en) => (ES ? es : en)
  const N = { collection: L('Tienda', 'Shop'), last: L('Tu último workspace', 'Your last workspace') }
  const OP = { login: L('Entrar', 'Log in'), create: L('Crear pedido', 'Create order'), get: L('Consultar pedido', 'Get order'), cancel: L('Cancelar pedido', 'Cancel order') }

  // --- La API local: entrar, crear, consultar y cancelar pedidos ---
  const TOKEN = 'eyJhbGciOiJIUzI1NiJ9.demo.c2lnbmF0dXJl'
  const ORDER = { id: 'ord-1042', status: 'CREATED', customer: { name: 'Ana Rojas', email: 'ana.rojas@example.com' }, lines: [{ sku: 'SKU-100', qty: 2 }], total: 3.0, createdAt: '2026-12-27T10:00:00Z' }
  const api = createServer((req, res) => {
    let raw = ''
    req.on('data', (c) => (raw += c))
    req.on('end', () => {
      const json = (status, body) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
      const url = req.url.split('?')[0]
      if (req.method === 'POST' && url === '/login') return json(200, { access_token: TOKEN, expires_in: 3600 })
      if (req.headers.authorization !== `Bearer ${TOKEN}`) return json(401, { error: 'missing or expired token' })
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
      // Consultar responde sin «total» y con un estado que el contrato no tiene: no calza.
      if (req.method === 'GET' && /^\/orders\/[^/]+$/.test(url)) return json(200, { id: url.split('/').pop(), status: 'SENT', customer: ORDER.customer, lines: ORDER.lines })
      // Cancelar responde 200, y el contrato solo dice 204.
      if (req.method === 'POST' && /\/cancel$/.test(url)) return json(200, { id: url.split('/')[2], status: 'CANCELLED' })
      return json(404, { error: 'not found' })
    })
  })
  let API
  const listening = new Promise((ok) => api.listen(0, '127.0.0.1', () => ((API = `http://127.0.0.1:${api.address().port}`), ok())))
  api.unref()

  // --- El contrato del equipo (OpenAPI) y uno de eventos (AsyncAPI) ---
  const ref = (name) => ({ $ref: `#/components/schemas/${name}` })
  const openapi = () => ({
    openapi: '3.0.3',
    info: {
      title: L('API de pedidos', 'Orders API'),
      version: '1.4.0',
      description: L('Crea pedidos para los clientes de la tienda y los consulta por su id.', "Creates orders for the shop's customers and looks them up by their id."),
      contact: { name: L('Equipo de pedidos', 'Orders team'), email: 'orders@example.com' },
    },
    servers: [{ url: 'https://orders.example.com/v1', description: L('Producción', 'Production') }],
    tags: [
      { name: 'auth', description: L('Entrar y recibir un token', 'Sign in and get a token') },
      { name: 'orders', description: L('Crear, consultar y cancelar pedidos', 'Create, look up and cancel orders') },
    ],
    security: [{ session: [] }],
    components: {
      securitySchemes: {
        session: { type: 'http', scheme: 'bearer', description: L('El token que devuelve Entrar', 'The token that Log in returns') },
        basicAuth: { type: 'http', scheme: 'basic' },
      },
      schemas: {
        Login: { type: 'object', required: ['username', 'password'], properties: { username: { type: 'string' }, password: { type: 'string' } } },
        Session: {
          type: 'object',
          required: ['access_token'],
          properties: {
            access_token: { type: 'string', description: L('Se manda como token Bearer', 'Send it as a Bearer token'), example: 'eyJhbGciOiJIUzI1NiJ9.e30.sig' },
            expires_in: { type: 'integer', description: L('Segundos hasta que vence', 'Seconds until it expires') },
          },
        },
        Customer: {
          type: 'object',
          required: ['name', 'email'],
          properties: {
            name: { type: 'string', description: L('Nombre y apellido', 'Full name'), example: 'Ana Rojas' },
            email: { type: 'string', format: 'email' },
            phone: { type: 'string' },
            contacts: { type: 'array', items: ref('Contact') },
          },
        },
        Contact: {
          type: 'object',
          required: ['kind', 'value'],
          properties: { kind: { type: 'string', enum: ['email', 'phone'] }, value: { type: 'string', maxLength: 80 } },
        },
        Line: {
          type: 'object',
          required: ['sku', 'qty'],
          properties: { sku: { type: 'string', description: L('El código del producto', 'The product code'), example: 'SKU-100' }, qty: { type: 'integer', minimum: 1 } },
        },
        NewOrder: {
          type: 'object',
          required: ['customer', 'lines'],
          properties: { customer: ref('Customer'), lines: { type: 'array', items: ref('Line') }, note: { type: 'string', nullable: true } },
        },
        Status: { type: 'string', enum: ['CREATED', 'PAID', 'SHIPPED', 'CANCELLED'], description: L('Dónde va el pedido', 'Where the order is') },
        Order: {
          allOf: [
            ref('NewOrder'),
            { type: 'object', required: ['id', 'status', 'total'], properties: { id: { type: 'string' }, status: ref('Status'), total: { type: 'number' }, createdAt: { type: 'string', format: 'date-time' } } },
          ],
        },
        Error: { type: 'object', properties: { error: { type: 'string' } } },
      },
    },
    paths: {
      '/login': {
        post: {
          tags: ['auth'],
          operationId: 'login',
          summary: OP.login,
          description: L('Revisa el usuario y la clave y devuelve un token para las demás operaciones.', 'Checks the username and password and returns a token for the other operations.'),
          security: [{ basicAuth: [] }],
          requestBody: { required: true, content: { 'application/json': { schema: ref('Login') } } },
          responses: {
            200: { description: L('La sesión', 'The session'), content: { 'application/json': { schema: ref('Session') } } },
            401: { description: L('Usuario o clave incorrectos', 'Wrong username or password') },
          },
        },
      },
      '/orders': {
        post: {
          tags: ['orders'],
          operationId: 'createOrder',
          summary: OP.create,
          description: L('Crea un pedido para un cliente con una o más líneas.', 'Creates an order for a customer with one or more lines.'),
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: ref('NewOrder'),
                examples: {
                  one: { summary: L('Un producto', 'One product'), value: { customer: { name: 'Ana Rojas', email: 'ana.rojas@example.com' }, lines: [{ sku: 'SKU-100', qty: 2 }] } },
                  note: { summary: L('Con una nota', 'With a note'), value: { customer: { name: 'Ana Rojas', email: 'ana.rojas@example.com' }, lines: [{ sku: 'SKU-100', qty: 1 }], note: L('Dejar en portería', 'Leave it at the front desk') } },
                },
              },
            },
          },
          responses: {
            201: { description: L('El pedido creado', 'The order created'), content: { 'application/json': { schema: ref('Order'), example: ORDER } } },
            400: { description: L('Falta el cliente', 'The customer is missing'), content: { 'application/json': { schema: ref('Error'), example: { error: 'customer is required' } } } },
            401: { description: L('Sin token, o vencido', 'No token, or an expired one') },
          },
        },
      },
      '/orders/{orderId}': {
        get: {
          tags: ['orders'],
          operationId: 'getOrder',
          summary: OP.get,
          description: L('Devuelve un pedido con sus líneas y su total.', 'Returns an order with its lines and its total.'),
          parameters: [
            { name: 'orderId', in: 'path', required: true, description: L('El id que devuelve Crear pedido', 'The id that Create order returns'), schema: { type: 'string' }, example: 'ord-1042' },
            { name: 'expand', in: 'query', schema: { type: 'string', enum: ['lines', 'customer'] } },
          ],
          responses: {
            200: { description: L('El pedido', 'The order'), content: { 'application/json': { schema: ref('Order'), example: ORDER } } },
            404: { description: L('No existe', 'It does not exist'), content: { 'application/json': { schema: ref('Error'), example: { error: 'not found' } } } },
          },
        },
      },
      '/orders/{orderId}/cancel': {
        post: {
          tags: ['orders'],
          operationId: 'cancelOrder',
          summary: OP.cancel,
          deprecated: true,
          description: L('Se mantiene para los clientes antiguos.', 'Kept for older clients.'),
          parameters: [{ name: 'orderId', in: 'path', required: true, schema: { type: 'string' }, example: 'ord-1042' }],
          responses: { 204: { description: L('Cancelado', 'Cancelled') } },
        },
      },
    },
  })
  const asyncapi = () => ({
    asyncapi: '3.0.0',
    info: { title: L('Eventos de pedidos', 'Order events'), version: '1.0.0', description: L('Lo que publica el servicio de pedidos.', 'What the orders service publishes.') },
    servers: {
      local: { host: 'localhost:9092', protocol: 'kafka', description: L('El broker de desarrollo', 'The development broker'), security: [{ $ref: '#/components/securitySchemes/sasl' }] },
    },
    channels: {
      orderCreated: { address: 'orders.created', messages: { OrderCreated: { $ref: '#/components/messages/OrderCreated' } } },
      orderShipped: { address: 'orders.{orderId}.shipped', parameters: { orderId: { description: L('El id del pedido', 'The order id') } }, messages: { OrderShipped: { $ref: '#/components/messages/OrderShipped' } } },
    },
    operations: {
      notifyOrderCreated: { action: 'send', summary: L('Avisar pedido creado', 'Notify order created'), channel: { $ref: '#/channels/orderCreated' } },
      onOrderShipped: { action: 'receive', summary: L('Recibir pedido despachado', 'Receive order shipped'), channel: { $ref: '#/channels/orderShipped' } },
    },
    components: {
      securitySchemes: { sasl: { type: 'scramSha256' } },
      messages: {
        OrderCreated: {
          name: 'OrderCreated',
          contentType: 'application/json',
          headers: { type: 'object', required: ['correlationId'], properties: { correlationId: { type: 'string' } } },
          payload: {
            type: 'object',
            required: ['orderId', 'customer', 'total', 'createdAt'],
            properties: { orderId: { type: 'string' }, customer: { type: 'string' }, total: { type: 'integer', description: L('En centavos', 'In cents') }, createdAt: { type: 'string', format: 'date-time' } },
          },
          examples: [{ name: L('creado', 'created'), headers: { correlationId: 'c-0001' }, payload: { orderId: 'ord-1042', customer: 'Ana Rojas', total: 300, createdAt: '2026-12-27T10:00:00Z' } }],
          bindings: { kafka: { key: { type: 'string', description: 'orderId' } } },
        },
        OrderShipped: {
          name: 'OrderShipped',
          contentType: 'application/json',
          payload: { type: 'object', required: ['orderId', 'carrier'], properties: { orderId: { type: 'string' }, carrier: { type: 'string' } } },
        },
      },
    },
  })

  function writeCollection(dir) {
    mkdirSync(path.join(dir, 'contracts'), { recursive: true })
    mkdirSync(path.join(dir, 'workflows'), { recursive: true })
    writeFileSync(path.join(dir, 'contracts', 'orders.openapi.yaml'), YAML.stringify(openapi(), { lineWidth: 0 }))
    writeFileSync(path.join(dir, 'contracts', 'order-events.asyncapi.yaml'), YAML.stringify(asyncapi(), { lineWidth: 0 }))
    // Un workflow que lo usa: así el contrato es una API de la colección, con su URL en el ambiente.
    writeFileSync(
      path.join(dir, 'workflows', 'orders.arazzo.yaml'),
      YAML.stringify({
        arazzo: '1.0.1',
        info: { title: L('Pedidos', 'Orders'), version: '1.0.0' },
        sourceDescriptions: [{ name: 'orders', url: '../contracts/orders.openapi.yaml', type: 'openapi' }],
        workflows: [{ workflowId: 'placeOrder', summary: L('Hacer un pedido', 'Place an order'), steps: [{ stepId: 'login', operationId: 'login' }, { stepId: 'createOrder', operationId: 'createOrder' }] }],
      }),
    )
    const envDir = path.join(dir, 'environments')
    mkdirSync(envDir, { recursive: true })
    const existing = readdirSync(envDir).find((f) => f.endsWith('.yaml'))
    const envFile = path.join(envDir, existing ?? 'local.yaml')
    const env = existing ? (YAML.parse(readFileSync(envFile, 'utf8')) ?? {}) : { kind: 'environment', version: 13, name: 'local', id: 'local-0025-docs' }
    env.servers = { ...(env.servers ?? {}), orders: API }
    writeFileSync(envFile, YAML.stringify(env))
  }

  async function collectionDir(page) {
    await page.locator('.app-ws-btn').click()
    const root = await page.locator('.app-ws-head [title]').getAttribute('title')
    await page.keyboard.press('Escape')
    return path.join(root, readdirSync(root, { withFileTypes: true }).find((e) => e.isDirectory() && existsSync(path.join(root, e.name, 'collection.yaml'))).name)
  }
  const contractRow = (page, name) => page.locator('.tree-list li', { has: page.locator('.tree-contract', { hasText: new RegExp(`^${name}[\\s.]`) }) }).first()
  async function start(page) {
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
    writeCollection(await collectionDir(page))
    await page.reload()
    if (await page.locator('.welcome-dialog').isVisible({ timeout: 3000 }).catch(() => false)) await page.getByText(N.last).click()
    await contractRow(page, 'orders').waitFor({ timeout: 15000 })
    await settle(page, 900)
    for (const b of await page.locator('[data-testid="contracts-changed"] button, .notice button.icon-btn').all()) await b.click().catch(() => {})
  }
  async function openContract(page, name) {
    await contractRow(page, name).locator('.tree-contract').click()
    await page.locator('[data-testid="contract-bar-name"]', { hasText: name }).waitFor({ timeout: 15000 })
    await page.locator('[data-testid="contract-mode-visual"]').click()
    await page.locator('[data-testid="contract-op"]').first().waitFor()
    await settle(page, 800)
  }
  const opRow = (page, name) => page.locator('.contract-editor [data-testid="contract-op"]', { has: page.locator('.ct-op-name', { hasText: new RegExp(`^${name}$`) }) }).first()
  const opBlock = (page, name) => page.locator('.contract-editor .ct-op.open', { has: page.locator('.ct-op-name', { hasText: new RegExp(`^${name}$`) }) }).first()
  async function openOp(page, name) {
    await opRow(page, name).click()
    await opBlock(page, name).waitFor()
    await settle(page, 500)
    return opBlock(page, name)
  }
  async function closeOp(page, name) {
    await opRow(page, name).click()
    await settle(page, 300)
  }
  /** Lleva un elemento arriba de la vista del contrato (bajo la línea fija de «Probar con»). */
  const toTop = (loc, offset = 70) => loc.evaluate((el, off) => {
    const box = el.closest('.se-preview') ?? document.scrollingElement
    el.scrollIntoView({ block: 'start' })
    box.scrollTop -= off
  }, offset)
  async function sendAndWait(block) {
    await block.locator('[data-testid="contract-send"]').click()
    await block.locator('[data-testid="contract-result-status"]').waitFor({ timeout: 15000 })
    await settle(block.page(), 700)
  }

  const scenes = {}

  scenes['contracts-view'] = async () => {
    const page = await freshPage()
    await start(page)
    await openContract(page, 'orders')
    // 1. La vista: el encabezado, «Probar con» y la lista de operaciones en sus dos grupos.
    await shot(page, 'contract-view')
    // 2. Buscar.
    await page.locator('[data-testid="contract-search"]').fill(L('pedido', 'order'))
    await settle(page, 500)
    await toTop(page.locator('.ct-bar'), 20)
    await shot(page, 'contract-view-search')
    await page.locator('[data-testid="contract-search"]').fill('')
    // 3. Una operación abierta: de dónde sale, «Probar», el body con dos ejemplos y las respuestas (una sin cuerpo).
    let block = await openOp(page, OP.create)
    await toTop(opRow(page, OP.create))
    await shot(page, 'contract-view-operation')
    // 4. El esquema del body, con un objeto abierto como sección y otro dentro de ese.
    await block.locator('.ct-part h4', { hasText: 'Body' }).getByRole('button', { name: L('Esquema', 'Schema') }).click()
    await settle(page, 400)
    const table = block.locator('[data-testid="contract-schema-table"]').first()
    await table.locator('[data-field="customer"] [data-testid="contract-field-open"]').click()
    await settle(page, 300)
    const contacts = table.locator('[data-testid="contract-field-open"]', { hasText: 'contacts' }).first()
    if (await contacts.count()) await contacts.click()
    await settle(page, 400)
    await toTop(block.locator('.ct-part h4', { hasText: 'Body' }))
    await shot(page, 'contract-view-sections')
    await closeOp(page, OP.create)
    // 5. Un ejemplo que armó Luvin (la respuesta de Entrar no trae uno), y una respuesta sin cuerpo.
    block = await openOp(page, OP.login)
    await toTop(opRow(page, OP.login))
    await shot(page, 'contract-view-built-example')
    await closeOp(page, OP.login)
    // 6. Los esquemas de datos, con uno abierto y quién lo usa.
    await page.locator('[data-testid="contract-schemas-link"]').click()
    await settle(page, 600)
    await page.locator('[data-testid="contract-schema"]', { hasText: 'Customer' }).first().click()
    await settle(page, 400)
    await toTop(page.locator('[data-testid="contract-schemas"]'))
    await shot(page, 'contract-view-schemas')
    await done()
  }

  scenes['contracts-try'] = async () => {
    const page = await freshPage()
    await start(page)
    await openContract(page, 'orders')
    // 1. «Autorizar»: Basic pide usuario y clave; Token, un valor.
    await page.locator('[data-testid="contract-authorize"]').click()
    const dialog = page.locator('[data-testid="contract-authorize-dialog"]')
    await dialog.waitFor()
    const basic = dialog.locator('[data-testid="contract-authorize-row"][data-scheme="basicAuth"]')
    await basic.getByLabel(L('Usuario', 'Username')).fill('ana.rojas')
    await basic.getByLabel(L('Clave', 'Password')).fill('Secreta-123')
    await settle(page, 300)
    await shot(page, 'contract-try-authorize')
    await dialog.locator('[data-testid="contract-authorize-done"]').click()
    await settle(page, 500)
    // 2. «Probar con» después: Basic con lo escrito, Token sin valor y qué operación lo entrega.
    await shot(page, 'contract-try-with')
    // 3. Probar «Entrar»: trae un token, y «Usarlo para probar».
    let block = await openOp(page, OP.login)
    await block.locator('[data-testid="contract-try"]').click()
    await settle(page, 400)
    await sendAndWait(block)
    await block.locator('[data-testid="contract-token-offer"]').waitFor({ timeout: 5000 })
    await toTop(block.locator('[data-testid="contract-result"]'), 120)
    await shot(page, 'contract-try-token')
    await block.locator('[data-testid="contract-token-use"]').click()
    await block.locator('[data-testid="contract-token-used"]').waitFor()
    await settle(page, 400)
    await toTop(block.locator('[data-testid="contract-result"]'), 120)
    await shot(page, 'contract-try-token-used')
    await closeOp(page, OP.login)
    // 4. Probar «Crear pedido»: la línea «Va a», la tabla Headers y el body.
    block = await openOp(page, OP.create)
    await block.locator('[data-testid="contract-try"]').click()
    await block.locator('[data-testid="contract-try-headers"]').waitFor()
    await settle(page, 600)
    await toTop(block.locator('[data-testid="contract-try-line"]'))
    await shot(page, 'contract-try-form')
    // 5. Lo que respondió: calza con el contrato.
    await sendAndWait(block)
    await toTop(block.locator('[data-testid="contract-result"]'))
    await shot(page, 'contract-try-answered')
    await closeOp(page, OP.create)
    // 6. No calza: «Consultar pedido» responde sin «total» y con un estado que no está en la lista.
    block = await openOp(page, OP.get)
    await block.locator('[data-testid="contract-try"]').click()
    await settle(page, 400)
    await sendAndWait(block)
    await toTop(block.locator('[data-testid="contract-result"]'))
    await shot(page, 'contract-try-mismatch')
    await closeOp(page, OP.get)
    // 7. Un status que el contrato no tiene: solo un aviso.
    block = await openOp(page, OP.cancel)
    await block.locator('[data-testid="contract-try"]').click()
    await settle(page, 400)
    await sendAndWait(block)
    await toTop(block.locator('[data-testid="contract-result"]'))
    await shot(page, 'contract-try-undocumented')
    await done()
  }

  scenes['contracts-asyncapi'] = async () => {
    const page = await freshPage()
    await start(page)
    await openContract(page, 'order-events')
    const name = L('Avisar pedido creado', 'Notify order created')
    const row = page.locator('.contract-editor [data-testid="contract-op"]', { has: page.locator('.ct-op-name', { hasText: name }) }).first()
    await row.click()
    const block = page.locator('.contract-editor .ct-op.open').first()
    await block.waitFor()
    await settle(page, 600)
    await shot(page, 'contract-asyncapi')
    // «Revisar un mensaje»: «total» como texto no calza.
    await block.locator('[data-testid="contract-review-start"]').click()
    const editor = block.locator('[data-testid="contract-try-body"] .cm-content')
    await editor.waitFor()
    await editor.click()
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.insertText(JSON.stringify({ orderId: 'ord-1042', customer: 'Ana Rojas', total: '3.00' }, null, 2))
    await block.locator('[data-testid="contract-review-run"]').click()
    await block.locator('[data-testid="contract-review"]').waitFor()
    await settle(page, 500)
    await toTop(block.locator('.ct-part h4', { hasText: 'Payload' }))
    await shot(page, 'contract-asyncapi-review')
    await done()
  }

  return scenes
}
