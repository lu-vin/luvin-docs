// Escenas de git en Luvin (luvin-architecture: app 0003): el panel sin repositorio y crear uno, el panel Commit con
// los cambios en palabras, el diff en palabras y en el lienzo, el menú de ramas, la pestaña Repositorio, un
// conflicto paso por paso y el rebase interactivo. Con el ejemplo Pokédex hecho repositorio con el git de la
// computadora (con un autor fijo), y otra rama o commits según la escena.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import YAML from 'yaml'

export default (ctx) => {
  const { ES, path, writeFileSync, freshPage, shot, settle, openPokedex, tmp, root } = ctx
  const L = ES
    ? {
        last: 'Tu último workspace',
        first: 'Primer commit de la colección',
        header: 'Pokemon card: header de idioma',
        ability: 'Pokemon card: paso de habilidades y header de idioma',
        fixed: 'Pokemon card: idioma fijo',
        staging: 'Ambiente staging',
        request: 'Buscar Pokémon',
        msg: 'Pokemon card: paso de habilidades y header de idioma',
        stash: 'Probar el ambiente staging',
        battle: 'Battle matchup: criterio de tipo',
        squash: 'Juntar con el anterior',
      }
    : {
        last: 'Your last workspace',
        first: 'First commit of the collection',
        header: 'Pokemon card: language header',
        ability: 'Pokemon card: ability step and language header',
        fixed: 'Pokemon card: fixed language',
        staging: 'Staging environment',
        request: 'Search Pokémon',
        msg: 'Pokemon card: ability step and language header',
        stash: 'Try the staging environment',
        battle: 'Battle matchup: type criterion',
        squash: 'Squash into the previous one',
      }

  /** git con un autor fijo (como cada persona del equipo). */
  const git = (cwd, who, ...args) => execFileSync('git', ['-c', `user.name=${who}`, '-c', `user.email=${who.toLowerCase()}@lu-vin.com`, '-c', 'commit.gpgsign=false', ...args], { cwd }).toString()

  /** La carpeta de la colección Pokédex en el workspace de ejemplo. */
  async function pokedexDir(page) {
    await page.locator('.app-ws-btn').click()
    const root = await page.locator('.app-ws-head [title]').getAttribute('title')
    await page.keyboard.press('Escape')
    return path.join(root, readdirSync(root, { withFileTypes: true }).find((e) => e.isDirectory() && existsSync(path.join(root, e.name, 'collection.yaml'))).name)
  }

  /** Vuelve a leer el workspace después de cambiar sus archivos con git desde afuera. */
  async function reopen(page) {
    await page.reload()
    if (await page.locator('.welcome-dialog').isVisible({ timeout: 3000 }).catch(() => false)) await page.getByText(L.last).click()
    await page.locator('.tree-step').first().waitFor()
  }

  /** Cambia el workflow «Pokemon card» del Arazzo de la colección (en `workflows/`). */
  function editCard(dir, fn) {
    const workflows = path.join(dir, 'workflows')
    const file = path.join(workflows, readdirSync(workflows).find((f) => f.endsWith('.arazzo.yaml')))
    const doc = YAML.parse(readFileSync(file, 'utf8'))
    fn(doc.workflows.find((w) => w.workflowId === 'pokemonCard'))
    writeFileSync(file, YAML.stringify(doc))
    return path.basename(file)
  }
  const header = (value) => (w) => w.steps[0].parameters.push({ name: 'Accept-Language', in: 'header', value })
  const abilityStep = (w) =>
    w.steps.push({
      stepId: 'getAbilityText',
      description: ES ? 'Consulta qué hace su primera habilidad' : 'Looks up what its first ability does',
      operationId: w.steps.find((s) => s.stepId === 'getAbility')?.operationId ?? w.steps[0].operationId,
      parameters: [{ name: 'idOrName', in: 'path', value: '$steps.getPokemon.outputs.firstAbility' }],
    })

  /** El ejemplo hecho repositorio: el Arazzo con el formato con que lo escribe Luvin, y un primer commit. */
  async function repo(page) {
    await openPokedex(page)
    const dir = await pokedexDir(page)
    editCard(dir, () => {})
    git(dir, 'Diego', 'init', '-q', '-b', 'main')
    git(dir, 'Diego', 'add', '-A')
    git(dir, 'Diego', 'commit', '-q', '-m', L.first)
    return dir
  }

  async function gitPanel(page) {
    await page.locator('.sb-rail-btn[data-panel="git"]').click()
    await page.locator('[data-testid="git-panel"]').waitFor()
  }

  /**
   * Un remoto de ejemplo (app 0017) con la colección Pokédex y un ambiente con dos secretos sin valor. git lo encuentra
   * en `url` gracias a `insteadOf` (solo en este proceso, por GIT_CONFIG_*): la captura muestra una dirección de verdad.
   */
  function teamRemote(url) {
    const src = path.join(tmp, 'clone-src')
    const bare = path.join(tmp, 'clone-remote.git')
    execFileSync('rm', ['-rf', src, bare])
    mkdirSync(path.join(src, 'environments'), { recursive: true })
    // Los workflows y contratos del ejemplo, cada uno en su carpeta (workflows/, contracts/), como los escribe Luvin.
    const example = path.join(root, 'examples', 'pokemon')
    for (const sub of ['workflows', 'contracts']) {
      mkdirSync(path.join(src, sub), { recursive: true })
      for (const f of readdirSync(path.join(example, sub))) if (/\.(arazzo|luvin|openapi|asyncapi)\.yaml$/.test(f)) writeFileSync(path.join(src, sub, f), readFileSync(path.join(example, sub, f)))
    }
    writeFileSync(path.join(src, 'collection.yaml'), 'kind: collection\nversion: 13\nid: 5d0c1f9e-7a3b-4c2d-9e8f-1a2b3c4d5e6f\nname: Pokédex\n')
    writeFileSync(path.join(src, '.gitattributes'), '.luvin/** linguist-generated=true gitlab-generated=true\n')
    writeFileSync(path.join(src, 'environments', 'qa.yaml'), 'kind: environment\nversion: 13\nname: qa\nservers:\n  pokeapi: https://pokeapi.co/api/v2\nsecrets:\n  - client_secret\n  - password\nid: env-qa-ejemplo\n')
    writeFileSync(path.join(src, 'environments', 'local.yaml'), 'kind: environment\nversion: 13\nname: local\nservers:\n  pokeapi: https://pokeapi.co/api/v2\nid: env-local-ejemplo\n')
    execFileSync('git', ['init', '-q', '--bare', '-b', 'main', bare])
    git(src, 'Ana', 'init', '-q', '-b', 'main')
    git(src, 'Ana', 'add', '-A')
    git(src, 'Ana', 'commit', '-q', '-m', L.first)
    git(src, 'Ana', 'push', '-q', bare, 'main')
    Object.assign(process.env, { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: `url.file://${bare}.insteadOf`, GIT_CONFIG_VALUE_0: url })
  }
  const TEAM_URL = ES ? 'https://github.com/equipo/pokedex.git' : 'https://github.com/team/pokedex.git'

  return {
    // Clonar un repositorio (app 0017): el diálogo desde la bienvenida, sin workspace, y lo que llegó.
    async 'git-clone'() {
      const page = await freshPage()
      await page.locator('.welcome-dialog').first().waitFor()
      await page.locator('.wd-card', { hasText: ES ? 'Clonar un repositorio' : 'Clone a repository' }).click()
      await page.locator('[data-testid="clone-url"]').fill(TEAM_URL)
      // La carpeta de la captura es temporal: se muestra como la vería una persona, en su carpeta Documentos.
      await page.evaluate(() => {
        const walk = document.createTreeWalker(document.querySelector('[data-testid="clone-where"]'), NodeFilter.SHOW_TEXT)
        for (let n = walk.nextNode(); n; n = walk.nextNode()) n.textContent = n.textContent.replace(/\S*\/Documents\//g, '~/Documents/')
      })
      await settle(page, 600)
      await shot(page, 'git-clone')
    },

    async 'git-clone-summary'() {
      teamRemote(TEAM_URL)
      try {
        const page = await freshPage()
        await page.locator('.welcome-dialog').first().waitFor()
        await page.locator('.wd-card', { hasText: ES ? 'Clonar un repositorio' : 'Clone a repository' }).click()
        await page.locator('[data-testid="clone-url"]').fill(TEAM_URL)
        await page.locator('[data-testid="clone-go"]').click()
        await page.locator('[data-testid="clone-summary"]').waitFor({ timeout: 30000 })
        await settle(page, 600)
        await shot(page, 'git-clone-summary')
      } finally {
        for (const k of ['GIT_CONFIG_COUNT', 'GIT_CONFIG_KEY_0', 'GIT_CONFIG_VALUE_0']) delete process.env[k]
      }
    },

    async 'git-no-repo'() {
      const page = await freshPage()
      await openPokedex(page)
      await gitPanel(page)
      await page.locator('[data-testid="git-norepo"]').waitFor()
      await shot(page, 'git-no-repo')
      await page.locator('[data-testid="git-norepo"] button.primary').click()
      await page.locator('[data-testid="git-create-go"]').waitFor()
      await page.locator('.git-dialog input[placeholder^="git@"]').fill('git@github.com:team/pokedex.git')
      await settle(page, 600)
      await shot(page, 'git-create')
    },

    async 'git-commit'() {
      const page = await freshPage()
      const dir = await repo(page)
      editCard(dir, (w) => {
        header('$inputs.lang')(w)
        abilityStep(w)
        w.inputs.properties.lang = { type: 'string', default: 'es' }
      })
      const envDir = path.join(dir, 'environments')
      const env = path.join(envDir, readdirSync(envDir)[0])
      writeFileSync(env, readFileSync(env, 'utf8').replace(/^servers:/m, 'variables:\n  lang: es\nservers:'))
      mkdirSync(path.join(dir, 'requests'), { recursive: true })
      writeFileSync(path.join(dir, 'requests', 'search.request.yaml'), `kind: request\nversion: 13\nid: r-search\nname: ${L.request}\nprotocol: http\nmethod: GET\nurl: https://pokeapi.co/api/v2/pokemon/{{name}}\n`)
      await reopen(page)
      await gitPanel(page)
      await page.locator('.git-change').nth(2).waitFor()
      await page.locator('.git-commit textarea').fill(L.msg)
      await page.locator('.git-review').waitFor()
      await settle(page, 800)
      await shot(page, 'git-commit')
      // El diff en palabras y en el lienzo.
      await page.locator('.git-group[data-group="workflows"] .git-change-main').first().click()
      await page.locator('[data-testid="git-diff"] .git-d-line').first().waitFor()
      await shot(page, 'git-diff')
      await page.locator('.git-d-head .segmented button').nth(1).click()
      await page.locator('[data-testid="git-diff-canvas"] .step-node').first().waitFor()
      await settle(page, 1200)
      await shot(page, 'git-diff-canvas')
      await page.locator('.git-d-head .segmented button').nth(2).click()
      await page.locator('[data-testid="git-diff-text"]').waitFor()
      await shot(page, 'git-diff-text')
      // El menú de ramas, con otra rama para elegir.
      git(dir, 'Diego', 'branch', 'feature/battle-tests')
      await page.locator('[data-testid="git-branch"]').click()
      await page.locator('[data-testid="git-branch-menu"]').waitFor()
      await page.locator('.git-menu-branch button[data-branch="feature/battle-tests"]').first().click()
      await settle(page, 500)
      await shot(page, 'git-branch-menu')
    },

    async 'git-repository'() {
      const page = await freshPage()
      const dir = await repo(page)
      git(dir, 'Diego', 'tag', 'v0.1')
      const envDir = path.join(dir, 'environments')
      writeFileSync(path.join(envDir, 'staging.yaml'), 'kind: environment\nversion: 13\nname: staging\nservers:\n  pokeapi: https://staging.pokeapi.co/api/v2\nid: env-staging\n')
      git(dir, 'Luis', 'add', '-A')
      git(dir, 'Luis', 'commit', '-q', '-m', L.staging)
      git(dir, 'Ana', 'checkout', '-q', '-b', 'feature/battle-tests')
      editCard(dir, header('$inputs.lang'))
      git(dir, 'Ana', 'commit', '-q', '-am', L.header)
      editCard(dir, abilityStep)
      git(dir, 'Ana', 'commit', '-q', '-am', L.ability)
      git(dir, 'Diego', 'checkout', '-q', 'main')
      mkdirSync(path.join(dir, 'requests'), { recursive: true })
      writeFileSync(path.join(dir, 'requests', 'search.request.yaml'), `kind: request\nversion: 13\nid: r-search\nname: ${L.request}\nprotocol: http\nmethod: GET\nurl: https://pokeapi.co/api/v2/pokemon/{{name}}\n`)
      git(dir, 'Diego', 'add', '-A')
      git(dir, 'Diego', 'commit', '-q', '-m', L.request)
      git(dir, 'Diego', 'merge', '-q', '--no-edit', 'feature/battle-tests')
      const env = path.join(envDir, readdirSync(envDir).find((f) => f !== 'staging.yaml'))
      writeFileSync(env, readFileSync(env, 'utf8').replace(/^servers:/m, 'variables:\n  lang: es\nservers:'))
      git(dir, 'Diego', 'stash', 'push', '-q', '-m', L.stash)
      await reopen(page)
      await gitPanel(page)
      await page.locator('[data-testid="git-open-repo"]').click()
      await page.locator('[data-testid="git-history"] .git-r-cr').nth(4).waitFor()
      await page.locator('.git-r-cr', { hasText: L.ability }).click()
      await page.locator('[data-testid="git-detail"] .git-d-line').first().waitFor()
      await settle(page, 800)
      await shot(page, 'git-repository')
    },

    async 'git-conflict'() {
      const page = await freshPage()
      const dir = await repo(page)
      git(dir, 'Tu', 'checkout', '-q', '-b', 'feature/battle-tests')
      editCard(dir, (w) => {
        header('$inputs.lang')(w)
        abilityStep(w)
      })
      git(dir, 'Tu', 'commit', '-q', '-am', L.ability)
      git(dir, 'Ana', 'checkout', '-q', 'main')
      editCard(dir, header('es-CL'))
      git(dir, 'Ana', 'commit', '-q', '-am', L.fixed)
      git(dir, 'Tu', 'checkout', '-q', 'feature/battle-tests')
      await reopen(page)
      await gitPanel(page)
      await page.locator('[data-testid="git-open-repo"]').click()
      await page.locator('.git-r-ni', { has: page.locator('span', { hasText: /^main$/ }) }).first().click()
      await page.locator('[data-testid="git-branch-merge"]').click()
      await page.locator('[data-testid="git-confirm-go"]').click()
      await page.locator('[data-testid="git-conflict"]').waitFor({ timeout: 20000 })
      await settle(page, 1200)
      await shot(page, 'git-conflict')
      await page.locator('[data-testid="git-resolve-open"]').click()
      await page.locator('[data-testid="git-resolve"]').waitFor()
      await page.locator('[data-testid="git-use-mine"]').first().click()
      await settle(page, 600)
      await shot(page, 'git-conflict-resolve')
    },

    async 'git-interactive-rebase'() {
      const page = await freshPage()
      const dir = await repo(page)
      git(dir, 'Ana', 'checkout', '-q', '-b', 'feature/battle-tests')
      editCard(dir, header('$inputs.lang'))
      git(dir, 'Ana', 'commit', '-q', '-am', L.header)
      editCard(dir, abilityStep)
      git(dir, 'Ana', 'commit', '-q', '-am', L.ability)
      editCard(dir, (w) => (w.steps[1].description = `${w.steps[1].description} `))
      git(dir, 'Ana', 'commit', '-q', '-am', L.battle)
      await reopen(page)
      await gitPanel(page)
      await page.locator('[data-testid="git-open-repo"]').click()
      await page.locator('.git-r-cr', { hasText: L.header }).click()
      await page.locator('[data-testid="git-commit-actions"]').click()
      await page.locator('.git-r-menu button').nth(5).click()
      await page.locator('[data-testid="git-irb"] .git-irb-row').nth(2).waitFor()
      await page.locator('[data-testid="git-irb"] .git-irb-row').nth(2).locator('select').selectOption({ label: L.squash })
      await settle(page, 600)
      await shot(page, 'git-interactive-rebase')
    },
  }
}
