// Escenas del contrato del equipo (luvin-architecture: app 0018): generar requests que recuerdan su operación, la
// pestaña Contrato de un request vinculado, las diferencias cuando el contrato cambia, una operación que ya no está, un
// request sin vínculo y el diálogo para vincularlo, el workflow que usa el contrato del equipo y el aviso cuando una
// colección de antes se reconoce sola.
// La colección se escribe como archivos (el contrato del equipo en contracts/) y la API es local, con un puerto libre.
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import YAML from 'yaml'

export default (ctx) => {
  const { ES, T, path, writeFileSync, freshPage, shot, settle, done } = ctx
  const L = (es, en) => (ES ? es : en)
  const N = {
    login: L('Iniciar sesión', 'Log in'),
    create: L('Crear partner', 'Create partner'),
    mine: L('Mis partners', 'My partners'),
    get: L('Consultar partner', 'Get partner'),
    search: L('Buscar partner', 'Find partner'),
    last: L('Tu último workspace', 'Your last workspace'),
    newWorkflow: L('Nuevo workflow', 'New workflow'),
    undo: L('Deshacer', 'Undo'),
  }
  const CONTRACT = `openapi: 3.0.3
info:
  title: Partners
  version: 2.3.0
servers:
  - url: https://api.partners.example.com/v1
components:
  securitySchemes:
    apiKey: { type: apiKey, in: header, name: access_token }
security:
  - apiKey: []
paths:
  /auth/login:
    post:
      operationId: login
      summary: ${N.login}
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema: { type: object, required: [user, password], properties: { user: { type: string, example: ana }, password: { type: string, example: demo } } }
      responses:
        '200': { description: ${L('Sesión iniciada', 'Logged in')} }
  /partners:
    post:
      operationId: createPartner
      summary: ${N.create}
      tags: [partners]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [name, taxId]
              properties:
                name: { type: string, example: Andina }
                taxId: { type: string, example: '900123' }
      responses:
        '201': { description: ${L('Partner creado', 'Partner created')} }
        '400': { description: ${L('Falta un dato obligatorio', 'A required field is missing')} }
  /partners/mine:
    get:
      operationId: listMine
      summary: ${N.mine}
      tags: [partners]
      responses:
        '200': { description: ${L('Tus partners', 'Your partners')} }
  /partners/{partnerId}:
    get:
      operationId: getPartner
      summary: ${N.get}
      tags: [partners]
      parameters:
        - { name: partnerId, in: path, required: true, schema: { type: string, example: ptn-1042 } }
      responses:
        '200': { description: ${L('El partner', 'The partner')} }
`
  // La versión 2.4.0 del equipo: pide country y ya no tiene «Mis partners».
  const CHANGED = CONTRACT.replace('version: 2.3.0', 'version: 2.4.0')
    .replace('required: [name, taxId]', 'required: [name, taxId, country]')
    .replace("taxId: { type: string, example: '900123' }", "taxId: { type: string, example: '900123' }\n                country: { type: string, example: CO }")
    .replace(/ {2}\/partners\/mine:[\s\S]*?\}\n(?= {2}\/partners\/\{)/, '')

  const api = createServer((req, res) => {
    req.resume()
    req.on('end', () => {
      const json = (status, body) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
      const url = req.url.split('?')[0]
      if (req.method === 'POST' && url === '/auth/login') return json(200, { access_token: 'tok-123' })
      if (req.method === 'POST' && url === '/partners') return json(201, { id: 'ptn-1042', name: 'Andina' })
      if (req.method === 'GET' && url.startsWith('/partners/')) return json(200, { id: url.split('/').pop(), name: 'Andina' })
      return json(404, { error: 'not found' })
    })
  })
  let API
  const listening = new Promise((ok) => api.listen(0, '127.0.0.1', () => ((API = `http://127.0.0.1:${api.address().port}`), ok())))
  api.unref()

  async function collectionDir(page) {
    await page.locator('.app-ws-btn').click()
    const root = await page.locator('.app-ws-head [title]').getAttribute('title')
    await page.keyboard.press('Escape')
    return path.join(root, readdirSync(root, { withFileTypes: true }).find((e) => e.isDirectory() && existsSync(path.join(root, e.name, 'collection.yaml'))).name)
  }
  async function reopen(page) {
    await page.reload()
    if (await page.locator('.welcome-dialog').isVisible({ timeout: 3000 }).catch(() => false)) await page.getByText(N.last).click()
    await page.locator('.tree-contract', { hasText: 'partners' }).first().waitFor({ timeout: 15000 })
    await settle(page, 900)
  }
  const pointEnv = (dir) => {
    const envDir = path.join(dir, 'environments')
    mkdirSync(envDir, { recursive: true })
    const existing = readdirSync(envDir).find((f) => f.endsWith('.yaml'))
    const envFile = path.join(envDir, existing ?? 'local.yaml')
    const env = existing ? (YAML.parse(readFileSync(envFile, 'utf8')) ?? {}) : { kind: 'environment', version: 13, name: 'local', servers: {} }
    env.servers = { ...(env.servers ?? {}), partners: API, partnersQa: API }
    writeFileSync(envFile, YAML.stringify(env))
  }
  /** El contrato del equipo: en `contracts/`, donde Luvin lee los contratos del equipo. */
  const teamContract = (dir) => path.join(dir, 'contracts', 'partners.openapi.yaml')
  const requestFiles = (dir) => {
    const out = []
    const walk = (d) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        if (e.isDirectory()) walk(path.join(d, e.name))
        else if (e.name.endsWith('.request.yaml')) out.push(path.join(d, e.name))
      }
    }
    if (existsSync(path.join(dir, 'requests'))) walk(path.join(dir, 'requests'))
    return out
  }
  async function start(page) {
    await listening
    await page.locator('.welcome-dialog').waitFor()
    await page.locator('.wd-card', { hasText: T.createWs }).click()
    await page.locator('.wd-form input').first().fill(L('Integraciones', 'Integrations'))
    await page.getByRole('button', { name: T.createWsGo }).click()
    await page.locator('.home').waitFor()
    await page.locator('.home-action', { hasText: T.newCol }).click()
    await page.locator('.home-new input').fill('Partners')
    await page.locator('.home-new').getByRole('button', { name: T.create }).click()
    await page.locator('.tree-collection.current', { hasText: 'Partners' }).waitFor()
    const dir = await collectionDir(page)
    mkdirSync(path.join(dir, 'contracts'), { recursive: true })
    writeFileSync(teamContract(dir), CONTRACT)
    pointEnv(dir)
    await reopen(page)
    return dir
  }
  async function generate(page, dir, name) {
    await page.locator('.tree-gen').first().click({ force: true })
    await page.locator('.gen-req').waitFor()
    if (name) await shot(page, name)
    await page.locator('.gen-req button.primary').click()
    await page.locator('.gen-req').waitFor({ state: 'detached' })
    for (let i = 0; i < 80 && requestFiles(dir).length < 4; i++) await page.waitForTimeout(125)
    pointEnv(dir)
    await reopen(page)
  }
  async function contractTab(page, name) {
    await page.locator('.tree-request', { hasText: name }).first().click()
    // Desde app 0026 la operación del contrato del equipo vive en Docs → Editar, en la columna de la derecha.
    await page.locator('[role="tab"][data-tab="docs"]').first().click()
    await page.locator('[data-testid="rdocs-mode-edit"]').click()
    await page.locator('[data-testid="rdocs-edit-purpose"]').waitFor()
    await settle(page, 500)
  }
  async function addSteps(page, names) {
    await page.locator('.tree-add', { hasText: N.newWorkflow }).first().click()
    await page.locator('.builder').waitFor({ timeout: 15000 })
    for (const name of names) {
      await page.locator('.bl-add-step').click()
      await page.locator('.bl-pick .bl-op:not(.bl-op-pattern)', { hasText: name }).first().click()
      await page.locator('.bl-pick').waitFor({ state: 'detached' })
      await settle(page, 300)
    }
  }

  return {
    async 'contracts-team'() {
      const page = await freshPage()
      const dir = await start(page)
      // Generar: cada request recuerda su operación.
      await generate(page, dir, 'team-generate')
      // La pestaña Contrato de un request que salió del contrato del equipo.
      await contractTab(page, N.create)
      await page.locator('[data-testid="team-contract"]').waitFor()
      await shot(page, 'team-request-contract')
      // El workflow con los requests usa el contrato del equipo.
      await addSteps(page, [N.login, N.create, N.get])
      await page.locator('.cv-step, .canvas-step, [data-step-id]', { hasText: N.create }).first().click().catch(() => {})
      // Hasta que el panel del paso termine de abrirse: a medio abrir, la captura salía repetida en mosaico.
      await page.getByText(L('Ejecutar solo este paso', 'Run only this step'), { exact: false }).last().waitFor()
      await settle(page, 800)
      await shot(page, 'team-workflow')
      // El equipo cambia su contrato y el request manda un campo de más (como después de un git pull).
      const createPath = requestFiles(dir).find((f) => readFileSync(f, 'utf8').includes('createPartner'))
      const req = YAML.parse(readFileSync(createPath, 'utf8'))
      req.body.text = JSON.stringify({ name: 'Andina', [L('apodo', 'nickname')]: 'La Andina' }, null, 2)
      writeFileSync(createPath, YAML.stringify(req, { lineWidth: 0, blockQuote: 'literal' }))
      writeFileSync(teamContract(dir), CHANGED)
      await reopen(page)
      await contractTab(page, N.create)
      await page.locator('[data-testid="team-difference"]').first().waitFor()
      await shot(page, 'team-differences')
      // Una operación que ya no está.
      await contractTab(page, N.mine)
      await page.locator('[data-testid="team-gone"]').waitFor()
      await shot(page, 'team-gone')
      // Un request escrito a mano con otra variable: no se vincula solo; se vincula a mano.
      writeFileSync(path.join(path.dirname(path.dirname(createPath)), 'buscar-partner.request.yaml'), YAML.stringify({ kind: 'request', version: 13, name: N.search, protocol: 'http', method: 'GET', url: '{{partnersQa}}/partners/ptn-7' }))
      await reopen(page)
      await contractTab(page, N.search)
      await page.locator('[data-testid="team-link"]').waitFor()
      await shot(page, 'team-unlinked')
      await page.locator('[data-testid="team-link"]').click()
      await page.locator('[data-testid="team-link-dialog"]').waitFor()
      await shot(page, 'team-link-dialog')
      await done()
    },

    async 'contracts-team-migrate'() {
      // Una colección de antes: requests generados sin vínculo y un workflow sobre el contrato que arma Luvin.
      const page = await freshPage()
      const dir = await start(page)
      await generate(page, dir)
      const strip = (none) => {
        for (const f of requestFiles(dir)) {
          const doc = YAML.parse(readFileSync(f, 'utf8'))
          if (none) doc.contract = 'none'
          else delete doc.contract
          writeFileSync(f, YAML.stringify(doc, { lineWidth: 0, blockQuote: 'literal' }))
        }
      }
      strip(true)
      await reopen(page)
      await addSteps(page, [N.login, N.create, N.get])
      await settle(page, 1500)
      strip(false)
      await reopen(page)
      await page.locator('[data-testid="contracts-team"]').waitFor({ timeout: 15000 })
      await page.locator('.tree-journey, .tree-row', { hasText: L('Mi workflow', 'My workflow') }).first().click().catch(() => {})
      await settle(page, 1200)
      await shot(page, 'team-migrated')
      await done()
    },
  }
}
