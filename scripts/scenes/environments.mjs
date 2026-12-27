// Escenas de la página del ambiente (luvin-architecture: app 0024): sus tres pestañas, Variables (con la URL de la API
// del contrato como fila fija, el valor resuelto debajo y el resumen de los .env), un nombre que choca con un secreto,
// Secretos (con el gestor arriba), Autorización (una tarjeta por autorización de la colección, con lo que pide en este
// ambiente) y el editor de un .env que dice qué variable usa cada valor. Más el video env-tabs. La tienda es local, en un
// puerto libre: datos de prueba, ninguna API real.
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readdirSync } from 'node:fs'

export default (ctx) => {
  const { ES, T, path, writeFileSync, tmp, freshPage, shot, settle, done, go, say, saveClip, V } = ctx
  const L = (es, en) => (ES ? es : en)
  const N = {
    list: L('Listar productos', 'List products'),
    login: L('Entrar', 'Log in'),
    partner: L('Pedidos del socio', 'Partner orders'),
    folder: L('Tienda', 'Shop'),
    last: L('Tu último workspace', 'Your last workspace'),
    workflow: L('Ver productos', 'View products'),
    mockEnv: L('Mock · Mock de Shop', 'Mock · Shop mock'),
  }
  const C = {
    t1: L('La página del ambiente tiene tres pestañas', 'The environment page has three tabs'),
    t2: L('Variables: lo que cambia de un ambiente a otro, con la URL de la API del contrato primero', "Variables: what changes between environments, with the contract's API URL first"),
    t3: L('Debajo de cada valor con {{…}}, en qué se resuelve', 'Under each value with {{…}}, what it resolves to'),
    t4: L('Secretos: cifrados en este equipo, nunca en los archivos', 'Secrets: encrypted on this computer, never in the files'),
    t5: L('Autorización: lo que pide cada autorización de la colección en este ambiente', "Authorization: what each of the collection's authorizations needs in this environment"),
    t6: L('Pega el token que falta y se guarda en el secreto', 'Paste the missing token and it is saved in the secret'),
  }

  const handler = (req, res) => {
    req.resume()
    req.on('end', () => {
      const json = (status, body) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
      if (req.url.startsWith('/auth')) return json(200, { accessToken: 'tok-docs-1' })
      return json(200, { total: 1, items: [{ sku: 'SKU-100', name: 'Apple' }] })
    })
  }
  let API
  const listening = new Promise((ok) => {
    const s = createServer(handler)
    s.unref()
    s.listen(0, '127.0.0.1', () => ok((API = `http://127.0.0.1:${s.address().port}`)))
  })

  const contract = () => `openapi: 3.0.3
info: { title: Shop, version: 1.0.0 }
servers: [{ url: ${API} }]
components:
  securitySchemes:
    shopKey: { type: apiKey, in: header, name: X-Shop-Key }
paths:
  /products:
    get:
      operationId: listProducts
      summary: ${N.list}
      security: [{ shopKey: [] }]
      responses: { '200': { description: OK } }
`
  const arazzo = `arazzo: 1.0.1
info: { title: Shop, version: 1.0.0 }
sourceDescriptions: [{ name: shop, url: ./env-shop.openapi.yaml, type: openapi }]
workflows:
  - workflowId: viewProducts
    summary: ${N.workflow}
    steps:
      - stepId: listProducts
        operationId: listProducts
        successCriteria: [{ condition: $statusCode == 200 }]
`

  async function collectionDir(page) {
    await page.locator('.app-ws-btn').click()
    const root = await page.locator('.app-ws-head [title]').getAttribute('title')
    await page.keyboard.press('Escape')
    return path.join(root, readdirSync(root, { withFileTypes: true }).find((e) => e.isDirectory() && existsSync(path.join(root, e.name, 'collection.yaml'))).name)
  }

  /** Un workspace con la colección «Shop»: contrato con una API key, dos ambientes, la autorización de la colección, requests y un .env. */
  async function start(page, opts = {}) {
    await listening
    writeFileSync(path.join(tmp, 'env-shop.openapi.yaml'), contract())
    writeFileSync(path.join(tmp, 'env-shop.arazzo.yaml'), arazzo)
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
    await chooser.setFiles([path.join(tmp, 'env-shop.arazzo.yaml'), path.join(tmp, 'env-shop.openapi.yaml')])
    await page.locator('.tree-step').first().waitFor()
    await settle(page, 800)
    const dir = await collectionDir(page)
    const onDisk = () => readdirSync(dir, { recursive: true }).map(String)
    for (let i = 0; i < 100 && !(onDisk().some((f) => f.endsWith('env-shop.arazzo.yaml')) && onDisk().some((f) => f.endsWith('env-shop.openapi.yaml'))); i++) await settle(page, 150)
    await settle(page, 600)
    const envDir = path.join(dir, 'environments')
    mkdirSync(envDir, { recursive: true })
    const env = (file, name, color, url, client) =>
      writeFileSync(
        path.join(envDir, file),
        `kind: environment\nversion: 14\nname: ${name}\ncolor: ${color}\nservers:\n  shop: ${url}\nvariables:\n  baseUrl: ${url}\n  clientId: ${client}\n  partnerCode: '{{process.env.PARTNER_CODE}}'\n  ordersUrl: '{{baseUrl}}/orders'\nsecrets:\n  - token\n  - clientSecret\n  - shopKey\n  - partnerKey\n`,
      )
    env('local.yaml', 'local', 'green', API, 'shop-local-client')
    env('staging.yaml', 'staging', 'yellow', 'https://staging.api.shop.test', 'shop-staging-client')
    // El ambiente que crea «Crear ambiente del mock», como lo escribe Luvin: morado, con las URLs apuntando al mock.
    if (opts.mock) env(L('mock-mock-de-shop.yaml', 'mock-shop-mock.yaml'), N.mockEnv, 'purple', 'http://127.0.0.1:4010/v1', 'shop-local-client')
    writeFileSync(path.join(dir, 'auth.yaml'), `kind: auth\nversion: 13\ncollection:\n  type: bearer\n  token: '{{token}}'\n  prefix: Bearer\n`)
    writeFileSync(path.join(dir, '.env.local'), 'PARTNER_CODE=AND-01\n')
    const reqDir = path.join(dir, 'requests', 'shop')
    mkdirSync(reqDir, { recursive: true })
    writeFileSync(path.join(reqDir, '_folder.yaml'), `kind: folder\nversion: 13\nname: ${N.folder}\nid: fold-docs-env\n`)
    const req = (file, name, method, url, extra) => writeFileSync(path.join(reqDir, `${file}.request.yaml`), `kind: request\nversion: 13\nid: req-docs-env-${file}\nname: ${name}\nprotocol: http\nmethod: ${method}\nurl: '${url}'\n${extra}`)
    req('login', N.login, 'POST', '{{baseUrl}}/auth/login', `auth:\n  type: basic\n  username: '{{clientId}}'\n  password: '{{clientSecret}}'\nvars:\n  - name: token\n    from: $response.body#/accessToken\n    when: $statusCode == 200\n    secret: true\n`)
    req('list', N.list, 'GET', '{{baseUrl}}/products', 'auth:\n  type: inherit\n')
    req('partner', N.partner, 'GET', '{{baseUrl}}/partners/{{partnerCode}}/orders', `auth:\n  type: apikey\n  key: X-Partner-Key\n  value: '{{partnerKey}}'\n  in: header\n`)
    await page.reload({ timeout: 30000 })
    if (await page.locator('.welcome-dialog').isVisible({ timeout: 3000 }).catch(() => false)) await page.getByText(N.last).click()
    await page.locator('.tree-step').first().waitFor({ timeout: 15000 })
    await settle(page, 800)
    return dir
  }

  /** Abre el ambiente `name` desde el panel Ambientes de la barra lateral. */
  async function openEnv(page, name = 'local') {
    await page.locator('.sb-rail-btn[data-panel="envs"]').click()
    await page.locator('.tree-env', { hasText: name }).first().click()
    await page.locator('.envp-tabs').waitFor()
    await settle(page, 600)
  }
  const envTab = (page, id) => page.locator(`.envp-tabs [data-tab="${id}"]`)

  return {
    async environments() {
      const page = await freshPage()
      await start(page)
      await openEnv(page)
      await envTab(page, 'variables').click()
      await settle(page, 500)
      await shot(page, 'env-variables')
      // Agregar una variable con el nombre de un secreto: la fila en rojo y la pestaña con «1 por corregir».
      await page.locator('.envp-foot .add-case').click()
      await settle(page, 300)
      await page.locator('[data-testid="env-variables"] tbody tr').last().locator('input').first().fill('token')
      await page.keyboard.press('Tab')
      await settle(page, 500)
      await shot(page, 'env-name-problem')
      await page.locator('[data-testid="env-variables"] tbody tr').last().locator('button.danger').click()
      await settle(page, 300)
      // Secretos: el gestor arriba; un secreto con valor, otros sin valor.
      await envTab(page, 'secrets').click()
      await settle(page, 400)
      const shopKey = page.locator('[data-testid="env-secrets"] tr[data-var="shopKey"] input[type="password"]')
      await shopKey.fill('sk-docs-4f2a9c')
      await settle(page, 400)
      await shot(page, 'env-secrets')
      // Autorización: la de la colección (Bearer {{token}}), la del request con su API key y la del contrato.
      await envTab(page, 'auth').click()
      await page.locator('[data-testid="env-auth-card"]').first().waitFor()
      await settle(page, 600)
      await shot(page, 'env-auth')
      const contractCard = page.locator('[data-testid="env-auth-card"][data-card="contract"]')
      await contractCard.scrollIntoViewIfNeeded()
      await settle(page, 400)
      await shot(page, 'env-auth-contract')
      // El .env de la colección: cada valor dice qué variable lo usa.
      await page.locator('.tree-env[data-dotenv=".env.local"]').click()
      await settle(page, 800)
      await shot(page, 'env-dotenv')
      // + Nuevo: copia las variables y de los secretos solo el nombre.
      await openEnv(page)
      await page.locator('.env-add').click()
      await page.locator('.env-name-input').fill('qa')
      await page.keyboard.press('Enter')
      await settle(page, 600)
      await envTab(page, 'variables').click()
      await settle(page, 400)
      await shot(page, 'env-new')
      await done()
    },

    async 'env-mock'() {
      const page = await freshPage()
      await start(page, { mock: true })
      await openEnv(page, N.mockEnv)
      await page.locator('.envp-tabs').waitFor()
      await envTab(page, 'variables').click()
      await settle(page, 600)
      await shot(page, 'env-mock')
      await done()
    },

    async 'env-manager'() {
      const page = await freshPage()
      await start(page)
      await openEnv(page)
      await envTab(page, 'secrets').click()
      await page.locator('.sm-choice[data-manager="1password"]').click()
      await settle(page, 2500)
      const token = page.locator('[data-testid="env-secrets"] tr[data-var="token"]')
      await token.locator('.sm-source button').last().click()
      await token.locator('.sm-ref input').fill('op://Shop/local/token')
      await settle(page, 500)
      await shot(page, 'env-secret-manager')
      await done()
    },

    async 'clip-env-tabs'() {
      const started = Date.now()
      const page = await freshPage({ video: V })
      await start(page)
      await openEnv(page)
      await envTab(page, 'variables').click()
      await settle(page, 600)
      const from = Date.now()
      await say(page, C.t1, 1800)
      await say(page, C.t2)
      await go(page, page.locator('.envp-api').first(), { click: false, pause: 2200 })
      await say(page, C.t3)
      await go(page, page.locator('[data-testid="env-variables"] tr[data-var="partnerCode"] [data-testid="env-resolved"]'), { click: false, pause: 2400 })
      await say(page, C.t4)
      await go(page, envTab(page, 'secrets'), { pause: 2400 })
      await say(page, C.t5)
      await go(page, envTab(page, 'auth'), { pause: 2600 })
      await say(page, C.t6)
      const paste = page.locator('[data-testid="env-auth-card"][data-card="collection"] .envp-paste input')
      await go(page, paste, { pause: 300 })
      await paste.pressSequentially('tok-local-7Hq2', { delay: 60 })
      await go(page, page.locator('[data-testid="env-auth-card"][data-card="collection"] .envp-paste button').first(), { pause: 2400 })
      await say(page, '', 400)
      await saveClip(page, 'env-tabs', started, from)
    },
  }
}
