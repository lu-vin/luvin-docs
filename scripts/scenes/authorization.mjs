// Escenas de la sección Autorización: la pestaña Autorización de un request (heredar, API Key, OAuth 2.0, AWS Sig v4,
// Bearer), la de la colección, y en un workflow armado con los requests: la pestaña Autorización por pasos, el panel de un
// paso que usa el token del login, el login que conserva sus credenciales y un paso que no usa la de su request.
// Una tienda local (127.0.0.1, puerto libre) y datos de prueba; los archivos se escriben en el disco y se recarga.
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import { helpers } from './design.mjs'

export default (ctx) => {
  const { ES, T, path, writeFileSync, freshPage, shot, settle, done, tab } = ctx
  const h = helpers(ctx)
  const { side, panelTab, panelScroll, closeNotice, bring, deselect } = h
  const L = (es, en) => (ES ? es : en)
  const N = {
    folder: L('Tienda', 'Shop'),
    login: L('Iniciar sesión', 'Log in'),
    list: L('Listar productos', 'List products'),
    order: L('Crear pedido', 'Create order'),
    pay: L('Listar pagos', 'List payments'),
    last: L('Tu último workspace', 'Your last workspace'),
    newWf: L('Nuevo workflow', 'New workflow'),
  }

  const handler = (req, res) => {
    req.resume()
    req.on('end', () => {
      const json = (status, body) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
      const url = req.url.split('?')[0]
      if (req.method === 'POST' && url === '/login') return json(200, { accessToken: 'tok-7Hq2v8Kd', expiresIn: 3600 })
      if (req.method === 'GET' && url === '/products') return json(200, { total: 2, items: [{ sku: 'SKU-100', name: 'Apple' }, { sku: 'SKU-101', name: 'Banana' }] })
      if (req.method === 'POST' && url === '/orders') return json(201, { id: 'ord-1042', status: 'CREATED' })
      return json(200, { items: [] })
    })
  }
  let API
  const listening = new Promise((ok) => {
    const s = createServer(handler)
    s.unref()
    s.listen(0, '127.0.0.1', () => ok((API = `http://127.0.0.1:${s.address().port}`)))
  })

  async function collectionDir(page) {
    await page.locator('.app-ws-btn').click()
    const root = await page.locator('.app-ws-head [title]').getAttribute('title')
    await page.keyboard.press('Escape')
    for (let i = 0; i < 60; i++) {
      const found = readdirSync(root, { withFileTypes: true }).find((e) => e.isDirectory() && existsSync(path.join(root, e.name, 'collection.yaml')))
      if (found) return path.join(root, found.name)
      await settle(page, 200)
    }
    throw new Error('no encontré la carpeta de la colección')
  }

  /** Un workspace con la colección «Shop»: cuatro requests, la autorización de la colección y el ambiente local. */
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
    for (const f of readdirSync(envDir).filter((f) => f.endsWith('.yaml'))) writeFileSync(path.join(envDir, f), '')
    writeFileSync(
      path.join(envDir, 'local.yaml'),
      `kind: environment\nversion: 14\nname: local\ncolor: green\nvariables:\n  baseUrl: ${API}\n  user: ana\n  clientId: shop-docs-client\nsecrets:\n  - password\n  - accessToken\n  - shopKey\n  - clientSecret\n`,
    )
    writeFileSync(path.join(dir, 'auth.yaml'), 'kind: auth\nversion: 13\ncollection:\n  type: bearer\n  token: "{{accessToken}}"\n  prefix: Bearer\n')
    const reqDir = path.join(dir, 'requests', 'shop')
    mkdirSync(reqDir, { recursive: true })
    writeFileSync(path.join(reqDir, '_folder.yaml'), `kind: folder\nversion: 13\nname: ${N.folder}\nid: fold-docs-auth\n`)
    const req = (file, name, method, url, extra) => writeFileSync(path.join(reqDir, `${file}.request.yaml`), `kind: request\nversion: 13\nid: req-docs-auth-${file}\nname: ${name}\nprotocol: http\nmethod: ${method}\nurl: '${url}'\n${extra}`)
    req(
      '1-login',
      N.login,
      'POST',
      '{{baseUrl}}/login',
      `auth:\n  type: basic\n  username: '{{user}}'\n  password: '{{password}}'\nvars:\n  - name: accessToken\n    from: $response.body#/accessToken\n    when: $statusCode == 200\n    secret: true\n`,
    )
    req('2-list', N.list, 'GET', '{{baseUrl}}/products', 'auth:\n  type: inherit\n')
    req(
      '3-order',
      N.order,
      'POST',
      '{{baseUrl}}/orders',
      `auth:\n  type: apikey\n  key: X-Shop-Key\n  value: '{{shopKey}}'\n  in: header\nheaders:\n  - key: Content-Type\n    value: application/json\nbody:\n  mode: json\n  text: '{"customer": "Ana", "sku": "SKU-100", "qty": 1}'\n`,
    )
    req(
      '4-pay',
      N.pay,
      'GET',
      'https://payments.example.test/v1/payments',
      `auth:\n  type: oauth2\n  grantType: client_credentials\n  accessTokenUrl: https://auth.example.test/oauth/token\n  clientId: '{{clientId}}'\n  clientSecret: '{{clientSecret}}'\n  scope: payments.read\n  credentialsIn: header\n  tokenIn: header\n  headerPrefix: Bearer\n`,
    )
    await page.reload({ timeout: 30000 })
    if (await page.locator('.welcome-dialog').isVisible({ timeout: 3000 }).catch(() => false)) await page.getByText(N.last).click()
    const folder = page.locator('.tree-requests .tree-rfolder-row', { hasText: N.folder }).first()
    await folder.waitFor({ timeout: 15000 })
    if ((await folder.getAttribute('aria-expanded')) !== 'true') await folder.click()
    await page.locator('.tree-request', { hasText: N.list }).first().waitFor()
    await settle(page, 800)
    return dir
  }

  async function openAuthTab(page, name) {
    await page.locator('.tree-request', { hasText: name }).first().click()
    await page.locator('.rq-url').waitFor()
    await page.locator('.rq-req-tabs [role="tab"][data-tab="auth"]').click()
    await page.locator('.rq-auth').waitFor()
    await settle(page, 600)
  }
  const typeSelect = (page) => page.locator('.rq-auth-type select').first()

  /** La tarjeta de un paso del lienzo, por su título. */
  const card = (page, title) => page.locator('.builder .react-flow__node-step .step-node').filter({ has: page.locator('.sn-title', { hasText: title }) }).first()
  async function selectStep(page, title) {
    await bring(page, card(page, title), 150)
    await card(page, title).locator('.sn-title').first().click()
    await side(page).locator('.bl-tabs').waitFor()
    await settle(page, 700)
    // Sin las notas de los campos obligatorios: tapan la autorización del panel.
    for (const sel of ['.bl-required .icon-btn', '.bl-reqnote .bl-reqnote-head .icon-btn']) {
      const x = page.locator(sel)
      if (await x.count()) {
        await x.first().click()
        await settle(page, 400)
      }
    }
  }

  /** Un workflow nuevo armado con los tres primeros requests, en orden. */
  async function buildWorkflow(page) {
    await page.locator('.tree-add', { hasText: N.newWf }).first().click()
    await page.locator('.builder .graph').waitFor()
    await page.locator('.empty-card').waitFor()
    await settle(page, 900)
    await page.locator('.empty-card .ec-opt').nth(1).click()
    await page.locator('.bl-quick').waitFor()
    await settle(page, 600)
    // Por nombre y ruta: en español «Iniciar sesión» también es el comienzo de una plantilla.
    for (const [n, path] of [[N.login, '/login'], [N.list, '/products'], [N.order, '/orders']]) {
      await page.locator('.bl-quick .bl-op', { hasText: n }).filter({ hasText: path }).first().click()
      await settle(page, 1500)
    }
    await page.keyboard.press('Escape')
    await settle(page, 500)
    await closeNotice(page)
  }

  const scenes = {}

  scenes['auth-requests'] = async () => {
    const page = await freshPage()
    await start(page)
    // Un request que hereda la de la colección.
    await openAuthTab(page, N.list)
    await shot(page, 'auth-request-inherit')
    // API Key en un header.
    await openAuthTab(page, N.order)
    await shot(page, 'auth-request-apikey')
    // OAuth 2.0 con Client Credentials, y los otros tipos en el mismo request.
    await openAuthTab(page, N.pay)
    // La respuesta minimizada deja ver todos los campos (la elección se recuerda).
    await page.getByRole('button', { name: /^(Minimize|Minimizar)$/ }).first().click()
    await settle(page, 500)
    await shot(page, 'auth-request-oauth2')
    await typeSelect(page).selectOption('awsv4')
    await settle(page, 500)
    await shot(page, 'auth-request-awsv4')
    await typeSelect(page).selectOption('bearer')
    await settle(page, 300)
    await page.locator('.rq-auth .rq-grid input').first().click()
    await page.keyboard.type('{{accessToken}}')
    await page.keyboard.press('Escape')
    await settle(page, 600)
    await shot(page, 'auth-request-bearer')
    // La autorización de la colección.
    await page.locator('.tree-collection', { hasText: 'Shop' }).first().click()
    await tab(page, 'auth').click()
    await page.locator('#collection-auth').waitFor()
    await settle(page, 600)
    await shot(page, 'auth-collection')
    // El login guarda su token desde la respuesta, sin script.
    await page.locator('.tree-request', { hasText: N.login }).first().click()
    await page.locator('.rq-url').waitFor()
    await page.locator('.rq-req-tabs [role="tab"][data-tab="vars"]').click()
    await settle(page, 900)
    await shot(page, 'auth-login-save-token')
    await done()
  }

  scenes['auth-workflow'] = async () => {
    const page = await freshPage()
    await start(page)
    await buildWorkflow(page)
    // El paso que usa el token del login, en su pestaña Autorización.
    await selectStep(page, N.list)
    await panelTab(page, 2).click()
    await settle(page, 500)
    const arazzo = side(page).locator('.bl-auth-arazzo summary')
    if (await arazzo.count()) await arazzo.first().click()
    await settle(page, 400)
    await panelScroll(page, side(page).locator('.bl-auth').first())
    await shot(page, 'auth-step-from-login')
    // El login: da su token y conserva su Basic Auth.
    await selectStep(page, N.login)
    await panelTab(page, 2).click()
    await settle(page, 600)
    await panelScroll(page, side(page).locator('.bl-token-section, .bl-auth').first())
    await shot(page, 'auth-step-login')
    // Un paso que usa la de su request (API Key).
    await selectStep(page, N.order)
    await panelTab(page, 2).click()
    await settle(page, 600)
    await panelScroll(page, side(page).locator('.bl-auth').first())
    await shot(page, 'auth-step-request')
    // La pestaña Autorización del workflow, por pasos.
    await deselect(page)
    await tab(page, 'auth').click()
    await page.locator('.flow-auth').waitFor()
    await settle(page, 800)
    await shot(page, 'auth-workflow-steps')
    // Un paso en «Ninguna» que no usa la API Key de su request: el aviso.
    await tab(page, 'design').click()
    await page.locator('.builder .graph').waitFor()
    await settle(page, 600)
    await selectStep(page, N.order)
    await panelTab(page, 2).click()
    await settle(page, 400)
    await side(page).locator('.rq-auth-type select').first().selectOption('none')
    await settle(page, 900)
    await panelScroll(page, side(page).locator('.bl-auth').first())
    await shot(page, 'auth-step-mismatch')
    await deselect(page)
    await tab(page, 'auth').click()
    await page.locator('.flow-auth').waitFor()
    await settle(page, 800)
    await shot(page, 'auth-workflow-mismatch')
    await done()
  }

  return scenes
}
