// Escenas del paso que sigue a su request y a su contrato (luvin-architecture: app 0020): la línea del paso, un valor
// propio en ámbar, «Actualizar desde el request», el aviso de lo que salió con «Deshacer», el paso que sigue a la
// operación de su contrato (y el enlace que abre el contrato en ella), un workflow guardado que manda un dato que el
// contrato no tiene, el request que sigue al contrato del equipo y lo que se edita en el contrato generado.
// Las colecciones se escriben como archivos y la API es local, con un puerto libre.
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import YAML from 'yaml'

export default (ctx) => {
  const { ES, T, path, writeFileSync, freshPage, shot, settle, done } = ctx
  const L = (es, en) => (ES ? es : en)
  const N = {
    login: L('Iniciar sesión', 'Log in'),
    create: L('Crear partner', 'Create partner'),
    search: L('Buscar partners', 'Find partners'),
    get: L('Consultar partner', 'Get partner'),
    last: L('Tu último workspace', 'Your last workspace'),
    newWorkflow: L('Nuevo workflow', 'New workflow'),
    workflow: L('Mi workflow', 'My workflow'),
    data: L('Datos', 'Data'),
  }
  // El contrato del equipo: crear un partner pide el header X-Channel.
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
      parameters:
        - { name: X-Channel, in: header, required: true, schema: { type: string, example: web } }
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
  const CHANNEL = '        - { name: X-Channel, in: header, required: true, schema: { type: string, example: web } }\n'
  // La versión 2.4.0: ya no pide X-Channel y pide el query param country.
  const NO_CHANNEL = CONTRACT.replace('version: 2.3.0', 'version: 2.4.0').replace(CHANNEL, '        - { name: country, in: query, required: true, schema: { type: string, example: CO } }\n')
  // Otra 2.4.0: el body pide country.
  const TAX = "                taxId: { type: string, example: '900123' }\n"
  const BODY_COUNTRY = CONTRACT.replace('version: 2.3.0', 'version: 2.4.0').replace('required: [name, taxId]', 'required: [name, taxId, country]').replace(TAX, `${TAX}                country: { type: string, example: CO }\n`)

  const api = createServer((req, res) => {
    req.resume()
    req.on('end', () => {
      const json = (status, body) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
      const url = req.url.split('?')[0]
      if (req.method === 'POST' && url === '/auth/login') return json(200, { access_token: 'tok-123' })
      if (req.method === 'POST' && url === '/partners') return json(201, { id: 'ptn-1042', name: 'Andina' })
      if (req.method === 'GET' && url.startsWith('/partners')) return json(200, { items: [{ id: 'ptn-1042', name: 'Andina' }] })
      return json(404, { error: 'not found' })
    })
  })
  let API
  const listening = new Promise((ok) => api.listen(0, '127.0.0.1', () => ((API = `http://127.0.0.1:${api.address().port}`), ok())))
  api.unref()

  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  // Una ventana oculta o tapada no dibuja y la captura no vuelve nunca: con CAPTURE_FRONT=1 la ventana de Luvin pasa
  // al frente solo durante la captura y después vuelve la app que estaba al frente.
  const frontmost = () => {
    try { return execFileSync('osascript', ['-e', 'tell application "System Events" to get name of first application process whose frontmost is true']).toString().trim() } catch { return '' }
  }
  async function snap(page, name) {
    if (!process.env.CAPTURE_FRONT) return shot(page, name)
    const before = frontmost()
    await page.bringToFront()
    await wait(700)
    try {
      await shot(page, name)
    } finally {
      if (before && before !== 'Electron') try { execFileSync('osascript', ['-e', `tell application "${before.replace(/"/g, '')}" to activate`]) } catch {}
    }
  }
  const log = (what) => process.env.SCENE_LOG && console.log(`    · ${what}`)
  async function collectionDir(page) {
    await page.locator('.app-ws-btn').click()
    const root = await page.locator('.app-ws-head [title]').getAttribute('title')
    await page.keyboard.press('Escape')
    return path.join(root, readdirSync(root, { withFileTypes: true }).find((e) => e.isDirectory() && existsSync(path.join(root, e.name, 'collection.yaml'))).name)
  }
  // Reabre la app como después de un git pull. `ready`: lo que se espera en el árbol.
  async function reopen(page, ready) {
    log('reabrir')
    await page.reload({ timeout: 30000 })
    log('recargada')
    if (await page.locator('.welcome-dialog').isVisible({ timeout: 3000 }).catch(() => false)) await page.getByText(N.last).click()
    await ready().first().waitFor({ timeout: 15000 })
    const trust = page.locator('[role="dialog"]').getByRole('button', { name: L('Confiar', 'Trust') })
    if (await trust.isVisible({ timeout: 1500 }).catch(() => false)) await trust.click()
    await settle(page, 900)
  }
  // Antes de tocar archivos por fuera: que la app termine de guardar (si no, su guardado los pisa).
  async function calm(page) {
    log('esperar guardado')
    await wait(400)
    for (let quiet = 0, end = Date.now() + 10000; quiet < 3 && Date.now() < end; await wait(250)) quiet = (await page.locator('.save-badge.saving').count()) ? 0 : quiet + 1
  }
  const pointEnv = (dir) => {
    const envDir = path.join(dir, 'environments')
    mkdirSync(envDir, { recursive: true })
    const existing = readdirSync(envDir).find((f) => f.endsWith('.yaml'))
    const envFile = path.join(envDir, existing ?? 'local.yaml')
    const env = existing ? (YAML.parse(readFileSync(envFile, 'utf8')) ?? {}) : { kind: 'environment', version: 13, name: 'local', servers: {} }
    env.servers = { ...(env.servers ?? {}), partners: API }
    writeFileSync(envFile, YAML.stringify(env))
  }
  const files = (dir, end) => readdirSync(dir, { recursive: true }).map((f) => path.join(dir, String(f))).filter((f) => f.endsWith(end) && !f.includes(`${path.sep}.git${path.sep}`))
  const arazzoFile = (dir) => files(path.join(dir, 'workflows'), '.arazzo.yaml')[0]
  // El contrato del equipo: en `contracts/`, donde Luvin lee los contratos del equipo.
  const teamContract = (dir) => path.join(dir, 'contracts', 'partners.openapi.yaml')
  const readArazzo = (dir) => {
    for (let i = 0; i < 40; i++) {
      try {
        const doc = YAML.parse(readFileSync(arazzoFile(dir), 'utf8'))
        if (Array.isArray(doc?.workflows)) return doc
      } catch {}
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50)
    }
    throw new Error('el Arazzo no se pudo leer')
  }
  // Cambia un paso del Arazzo por fuera (como otro editor o un git pull).
  const editStep = (dir, match, fn) => {
    log('editar paso')
    const doc = readArazzo(dir)
    fn(doc.workflows.flatMap((w) => w.steps ?? []).find(match))
    writeFileSync(arazzoFile(dir), YAML.stringify(doc, { lineWidth: 0 }))
  }
  async function start(page, contract) {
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
    if (contract) {
      mkdirSync(path.join(dir, 'contracts'), { recursive: true })
      writeFileSync(teamContract(dir), contract)
    }
    pointEnv(dir)
    return dir
  }
  async function addSteps(page, dir, names) {
    log('nuevo workflow')
    await page.locator('.tree-add', { hasText: N.newWorkflow }).first().click()
    await page.locator('.builder').waitFor({ timeout: 15000 })
    for (const name of names) {
      log(`paso ${name}`)
      await page.locator('.bl-add-step').click()
      await page.locator('.bl-pick .bl-op:not(.bl-op-pattern)', { hasText: name }).first().click()
      await page.locator('.bl-pick').waitFor({ state: 'detached' })
      await settle(page, 300)
    }
    // El Arazzo guardado con sus pasos (y la huella, que viaja con ese guardado).
    for (let i = 0; i < 100; i++) {
      let n = 0
      try { n = readArazzo(dir).workflows[0].steps.length } catch {}
      if (n >= names.length) break
      await wait(150)
    }
    await calm(page)
  }
  async function openWorkflow(page) {
    if (!(await page.locator('.builder').isVisible().catch(() => false))) await page.locator('[data-journey]', { hasText: N.workflow }).first().click()
    await page.locator('.builder').waitFor({ timeout: 15000 })
    await settle(page, 600)
  }
  // Abre el paso en el panel, en la pestaña Datos.
  async function openStep(page, stepId) {
    log(`abrir paso ${stepId}`)
    await openWorkflow(page)
    await page.locator('.builder .react-flow__pane').click({ position: { x: 30, y: 300 } })
    await page.keyboard.press('ControlOrMeta+f')
    await page.locator('.gf-search-in').fill(stepId)
    await page.locator('.gf-search-in').press('Enter')
    await page.locator('.bl-detail').waitFor()
    log('pestaña Datos')
    await page.locator('.bl-detail .bl-tabs').getByRole('tab', { name: new RegExp(`^${N.data}`) }).click()
    await settle(page, 700)
  }

  return {
    // El paso sigue a su request (ADR 0001 y 0002) y lo que se edita en el contrato generado llega al request (ADR 0004).
    async 'step-follows-request'() {
      const page = await freshPage()
      const dir = await start(page)
      const reqDir = path.join(dir, 'requests', 'partners')
      mkdirSync(reqDir, { recursive: true })
      const searchFile = path.join(reqDir, 'buscar-partners.request.yaml')
      const search = { kind: 'request', version: 13, id: 'buscar-partners-docs', name: N.search, protocol: 'http', method: 'GET', url: '{{partners}}/partners', params: [{ key: 'page', value: '1', enabled: true }, { key: 'channel', value: 'app', enabled: true }] }
      writeFileSync(path.join(reqDir, 'iniciar-sesion.request.yaml'), YAML.stringify({ kind: 'request', version: 13, id: 'iniciar-sesion-docs', name: N.login, protocol: 'http', method: 'POST', url: '{{partners}}/auth/login', headers: [{ key: 'Content-Type', value: 'application/json' }], body: { mode: 'json', text: '{"user": "ana", "password": "demo"}' } }, { blockQuote: 'literal' }))
      writeFileSync(searchFile, YAML.stringify(search))
      const ready = () => page.locator('.tree-request', { hasText: N.search })
      await reopen(page, ready)
      await addSteps(page, dir, [N.login, N.search])
      const id = readArazzo(dir).workflows[0].steps[1].stepId
      const isSearch = (s) => s.stepId === id

      log('1. La línea del paso: sigue a su request.')
      // 1. La línea del paso: sigue a su request.
      await openStep(page, id)
      await page.locator('[data-testid="step-follows"]').waitFor()
      await snap(page, 'follow-request')

      log('2. Un valor escrito a mano (page=2): se respeta y la línea queda en ámbar.')
      // 2. Un valor escrito a mano (page=2): se respeta y la línea queda en ámbar.
      await calm(page)
      editStep(dir, isSearch, (s) => (s.parameters.find((p) => p.name === 'page').value = '2'))
      await reopen(page, ready)
      await openStep(page, id)
      await page.locator('[data-testid="step-follows-differs"]').waitFor()
      await snap(page, 'follow-differs')

      log('3. «Actualizar desde el request», con su aviso y «Deshacer».')
      // 3. «Actualizar desde el request», con su aviso y «Deshacer».
      await page.locator('.bl-detail .bl-more').click()
      await page.getByRole('menuitem', { name: L('Actualizar desde el request', 'Update from the request') }).click()
      await page.locator('[data-testid="steps-changed"]').waitFor()
      await snap(page, 'follow-updated')
      await page.locator('[data-testid="steps-changed"]').getByRole('button').first().click()
      await settle(page, 600)

      log('4. El request deja de mandar page, que el paso tenía escrito a mano: sale igual, y el aviso lo dice.')
      // 4. El request deja de mandar page, que el paso tenía escrito a mano: sale igual, y el aviso lo dice.
      await calm(page)
      editStep(dir, isSearch, (s) => (s.parameters.find((p) => p.name === 'page').value = '7'))
      writeFileSync(searchFile, YAML.stringify({ ...YAML.parse(readFileSync(searchFile, 'utf8')), params: [{ key: 'channel', value: 'app', enabled: true }] }))
      await reopen(page, ready)
      await openStep(page, id)
      await page.locator('[data-testid="steps-changed"]').waitFor({ timeout: 10000 })
      await snap(page, 'follow-lost')
      // Sin «Deshacer»: al reabrir, page volvería a salir y su aviso taparía el siguiente.
      await page.locator('[data-testid="steps-changed"] button').last().click()

      log('5. Lo que se edita en el contrato generado llega al request y al paso: quitar channel.')
      // 5. Lo que se edita en el contrato generado llega al request y al paso: quitar channel.
      await calm(page)
      const contractsDir = path.join(dir, 'contracts', 'generated')
      const contractFile = files(contractsDir, '.openapi.yaml').find((f) => readFileSync(f, 'utf8').includes(search.id))
      for (let i = 0; i < 60 && !existsSync(path.join(dir, '.luvin', 'contracts.yaml')); i++) await wait(150)
      const doc = YAML.parse(readFileSync(contractFile, 'utf8'))
      const op = Object.values(doc.paths).flatMap((m) => Object.values(m)).find((o) => o?.['x-luvin-request'] === search.id)
      op.parameters = op.parameters.filter((p) => p.name !== 'channel')
      writeFileSync(contractFile, YAML.stringify(doc, { lineWidth: 0 }))
      await reopen(page, ready)
      await page.locator('.tree-request', { hasText: N.search }).first().click()
      await page.locator('[data-testid="contract-edits"]').waitFor({ timeout: 10000 })
      await settle(page, 800)
      await snap(page, 'follow-contract-edit')
      await done()
    },

    // El paso sin request sigue a la operación de su contrato (ADR 0003).
    async 'step-follows-operation'() {
      const page = await freshPage()
      const dir = await start(page, CONTRACT)
      const ready = () => page.locator('.tree-contract', { hasText: 'partners' })
      await reopen(page, ready)
      await addSteps(page, dir, [N.create])
      const isCreate = (s) => /createPartner/.test(s.operationId ?? '')
      const id = readArazzo(dir).workflows[0].steps.find(isCreate).stepId

      log('1. La línea del paso: sigue a la operación de su contrato.')
      // 1. La línea del paso: sigue a la operación de su contrato.
      await openStep(page, id)
      await page.locator('[data-testid="step-follows"]').waitFor()
      await snap(page, 'follow-operation')
      // El nombre del contrato lo abre en esa operación.
      await page.locator('[data-testid="step-follows"] .bl-follow-link').click()
      await page.locator('.ct-op-row[aria-expanded="true"]', { hasText: '/partners' }).first().waitFor({ timeout: 10000 })
      await settle(page, 900)
      await snap(page, 'follow-operation-contract')

      log('2. La persona escribió su X-Channel y el contrato ya no lo tiene: sale igual, con el aviso. country entra solo.')
      // 2. La persona escribió su X-Channel y el contrato ya no lo tiene: sale igual, con el aviso. country entra solo.
      await openWorkflow(page)
      await calm(page)
      editStep(dir, isCreate, (s) => (s.parameters.find((p) => p.name === 'X-Channel').value = 'app'))
      writeFileSync(teamContract(dir), NO_CHANNEL)
      await reopen(page, ready)
      await openWorkflow(page)
      await page.locator('[data-testid="steps-changed"]').waitFor({ timeout: 10000 })
      await snap(page, 'follow-operation-lost')
      await settle(page, 300)

      log('3. Un workflow guardado (sin huella) que manda un header que el contrato nunca tuvo: la línea en ámbar.')
      // 3. Un workflow guardado (sin huella) que manda un header que el contrato nunca tuvo: la línea en ámbar.
      await calm(page)
      editStep(dir, isCreate, (s) => (s.parameters = [...(s.parameters ?? []), { name: 'X-Debug', in: 'header', value: '1' }]))
      rmSync(path.join(dir, '.luvin', 'steps.yaml'), { force: true })
      await reopen(page, ready)
      await openStep(page, id)
      await page.locator('[data-testid="step-follows-differs"]').waitFor({ timeout: 10000 })
      await snap(page, 'follow-operation-extra')
      await done()
    },

    // El request sigue a su contrato del equipo, y el paso al request (ADR 0004, parte 1).
    async 'step-follows-team'() {
      const page = await freshPage()
      const dir = await start(page, CONTRACT)
      const ready = () => page.locator('.tree-contract', { hasText: 'partners' })
      await reopen(page, ready)
      // Genera los requests desde el contrato del equipo: cada uno recuerda su operación.
      await page.locator('.tree-gen').first().click({ force: true })
      await page.locator('.gen-req').waitFor()
      await page.locator('.gen-req button.primary').click()
      await page.locator('.gen-req').waitFor({ state: 'detached' })
      for (let i = 0; i < 80 && files(dir, '.request.yaml').length < 3; i++) await wait(125)
      pointEnv(dir)
      await reopen(page, ready)
      await addSteps(page, dir, [N.create])
      const createPath = files(dir, '.request.yaml').find((f) => readFileSync(f, 'utf8').includes('createPartner'))
      for (let i = 0; i < 60 && !existsSync(path.join(dir, '.luvin', 'requests.yaml')); i++) await wait(150)
      // La persona agrega apodo al request y el equipo pide country (un git pull): country entra con su ejemplo.
      await calm(page)
      const req = YAML.parse(readFileSync(createPath, 'utf8'))
      req.body.text = JSON.stringify({ ...JSON.parse(req.body.text), [L('apodo', 'nickname')]: 'La Andina' }, null, 2)
      writeFileSync(createPath, YAML.stringify(req, { lineWidth: 0, blockQuote: 'literal' }))
      writeFileSync(teamContract(dir), BODY_COUNTRY)
      await reopen(page, ready)
      for (let i = 0; i < 60 && JSON.parse(YAML.parse(readFileSync(createPath, 'utf8')).body.text).country !== 'CO'; i++) await wait(150)
      const id = readArazzo(dir).workflows[0].steps.find((s) => /createPartner/.test(s.operationId ?? '')).stepId
      await openStep(page, id)
      await page.locator('[data-testid="step-follows-team"]').waitFor({ timeout: 10000 })
      await snap(page, 'follow-team')
      await done()
    },
  }
}
