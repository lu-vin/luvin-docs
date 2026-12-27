// Escenas de git en Luvin (luvin-architecture: app 0003, app 0017 y app 0027): la ventana Commit sin repositorio y crear
// uno, la ventana Commit con los archivos, el diff (Cambios, En el lienzo y Texto lado a lado), el widget de la rama y su
// menú, subir y traer, la ventana Git (Log, el menú de un commit y Consola), las marcas en el YAML y en el request, quién
// cambió cada línea, un conflicto (paso a paso y en tres columnas), el rebase interactivo y clonar.
// Todo con el ejemplo Pokédex en una carpeta temporal, hecho repositorio con el git de la computadora pero con una
// configuración propia (GIT_CONFIG_GLOBAL): ni el nombre ni el correo de quien captura salen en una imagen. Los remotos
// son repositorios locales (`file://`) que se muestran con una dirección de ejemplo (insteadOf): nada sale a la red.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import YAML from 'yaml'

export default (ctx) => {
  const { ES, locale, path, writeFileSync, freshPage, shot, settle, tmp, root, appHome } = ctx
  const L = ES
    ? {
        first: 'Primer commit de la colección',
        header: 'Pokemon card: header de idioma',
        ability: 'Pokemon card: paso de habilidades y header de idioma',
        fixed: 'Pokemon card: idioma fijo',
        staging: 'Ambiente staging',
        request: 'Buscar Pokémon',
        types: 'Tipos de Pokémon',
        msg: 'Pokemon card: paso de habilidades y header de idioma',
        stash: 'Probar el ambiente staging',
        battle: 'Battle matchup: criterio de tipo',
        lang: 'Variable de idioma en local',
        title: 'Pokemon card: título del paso 1',
        desc: 'Pokemon card: descripción del resumen',
        squash: 'Juntar con el anterior',
        irb: 'Rebase interactivo desde aquí…',
        stepDesc: ' Devuelve su tipo principal.',
        cancel: 'Cancelar',
        openWs: /Abrir (un|otro) workspace/,
        clone: 'Clonar un repositorio',
        folder: 'Ejemplos',
      }
    : {
        first: 'First commit of the collection',
        header: 'Pokemon card: language header',
        ability: 'Pokemon card: ability step and language header',
        fixed: 'Pokemon card: fixed language',
        staging: 'Staging environment',
        request: 'Search Pokémon',
        types: 'Pokémon types',
        msg: 'Pokemon card: ability step and language header',
        stash: 'Try the staging environment',
        battle: 'Battle matchup: type criterion',
        lang: 'Language variable in local',
        title: 'Pokemon card: step 1 title',
        desc: 'Pokemon card: summary description',
        squash: 'Squash into the previous one',
        irb: 'Interactive rebase from here…',
        stepDesc: ' Returns its main type.',
        cancel: 'Cancel',
        openWs: /Open (a|another) workspace/,
        clone: 'Clone a repository',
        folder: 'Examples',
      }
  const TEAM_URL = ES ? 'https://github.com/equipo/pokedex.git' : 'https://github.com/team/pokedex.git'

  /** git con un autor fijo (como cada persona del equipo), con la configuración de las capturas. */
  const git = (cwd, who, ...args) => execFileSync('git', ['-c', `user.name=${who}`, '-c', `user.email=${who.split(' ')[0].toLowerCase()}@example.com`, ...args], { cwd }).toString()

  /**
   * Cada escena usa una configuración de git propia: «Diego Soto <diego@example.com>» como la persona de la app, sin la
   * configuración global de la computadora. Con `remote`, un repositorio local que se ve como TEAM_URL.
   */
  const ENV = ['GIT_CONFIG_GLOBAL', 'GIT_CONFIG_NOSYSTEM', 'GIT_CONFIG_COUNT', 'GIT_CONFIG_KEY_0', 'GIT_CONFIG_VALUE_0']
  const scene =
    (fn, { remote = false } = {}) =>
    async () => {
      const cfg = path.join(tmp, 'gitconfig-docs')
      writeFileSync(cfg, '[user]\n\tname = Diego Soto\n\temail = diego@example.com\n[init]\n\tdefaultBranch = main\n[commit]\n\tgpgsign = false\n[tag]\n\tgpgsign = false\n')
      Object.assign(process.env, { GIT_CONFIG_GLOBAL: cfg, GIT_CONFIG_NOSYSTEM: '1' })
      const bare = path.join(tmp, `team-${locale}.git`)
      if (remote) {
        rmSync(bare, { recursive: true, force: true })
        execFileSync('git', ['init', '-q', '--bare', '-b', 'main', bare])
        Object.assign(process.env, { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: `url.file://${bare}.insteadOf`, GIT_CONFIG_VALUE_0: TEAM_URL })
      }
      try {
        await fn({ bare })
      } finally {
        for (const k of ENV) delete process.env[k]
      }
    }

  let examplesModule
  /**
   * Abre la app con el workspace de ejemplo (la colección Pokédex) desde «Abrir un workspace». `before(col)` prepara
   * la carpeta de la colección antes de abrirla (el repositorio, los cambios). Devuelve la página y la carpeta.
   */
  async function examples(before) {
    examplesModule ??= await import(pathToFileURL(path.join(root, 'e2e', 'examples.mjs')).href)
    const page = await freshPage()
    await page.locator('.welcome-dialog').first().waitFor()
    const dir = path.join(appHome(), 'Documents', L.folder)
    const col = examplesModule.writeExampleWorkspace(dir, 'pokemon', { locale })
    await before?.(col)
    writeFileSync(path.join(appHome(), 'next-pick.txt'), dir)
    await page.locator('.wd-card', { hasText: L.openWs }).click()
    await page.locator('.tree-step').first().waitFor({ timeout: 20000 })
    return { page, col }
  }

  /** El archivo Arazzo de la colección. */
  const arazzoOf = (col) => {
    const workflows = path.join(col, 'workflows')
    return path.join(workflows, readdirSync(workflows).find((f) => f.endsWith('.arazzo.yaml')))
  }
  /** Cambia el workflow «Pokemon card» del Arazzo de la colección (en `workflows/`). */
  function editCard(col, fn) {
    const file = arazzoOf(col)
    const doc = YAML.parse(readFileSync(file, 'utf8'))
    fn(doc.workflows.find((w) => w.workflowId === 'pokemonCard'))
    writeFileSync(file, YAML.stringify(doc))
  }
  const header = (value) => (w) => w.steps[0].parameters.push({ name: 'Accept-Language', in: 'header', value })
  const abilityStep = (w) =>
    w.steps.push({
      stepId: 'getAbilityText',
      description: ES ? 'Consulta qué hace su primera habilidad' : 'Looks up what its first ability does',
      operationId: w.steps.find((s) => s.stepId === 'getAbility')?.operationId ?? w.steps[0].operationId,
      parameters: [{ name: 'idOrName', in: 'path', value: '$steps.getPokemon.outputs.firstAbility' }],
    })
  const requestFile = (col, file, name, url, headers = []) => {
    mkdirSync(path.join(col, 'requests'), { recursive: true })
    const h = headers.length ? `headers:\n${headers.map(([k, v]) => `  - key: ${k}\n    value: ${v}\n`).join('')}` : ''
    writeFileSync(path.join(col, 'requests', file), `kind: request\nversion: 13\nid: r-${file.split('.')[0]}\nname: ${name}\nprotocol: http\nmethod: GET\nurl: ${url}\n${h}`)
  }
  const localEnv = (col) => path.join(col, 'environments', 'local.yaml')
  const addLang = (col) => writeFileSync(localEnv(col), readFileSync(localEnv(col), 'utf8').replace(/^name: local$/m, 'name: local\nvariables:\n  lang: es'))

  /** La colección hecha repositorio: el Arazzo con el formato con que lo escribe Luvin, y un primer commit. */
  function repo(col) {
    editCard(col, () => {})
    git(col, 'Diego Soto', 'init', '-q', '-b', 'main')
    git(col, 'Diego Soto', 'add', '-A')
    git(col, 'Diego Soto', 'commit', '-q', '-m', L.first)
  }

  /** La carpeta temporal se muestra como la vería una persona: en su carpeta Documentos. */
  const tidyPaths = (page) =>
    page.evaluate(() => {
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode(); n; n = walk.nextNode()) if (/\/Documents\//.test(n.textContent)) n.textContent = n.textContent.replace(/\S*\/Documents\//g, '~/Documents/')
      // Los campos (la carpeta del diálogo «Crear repositorio»): solo lo que se ve, sin tocar el estado de la app.
      for (const i of document.querySelectorAll('input')) if (/\/Documents\//.test(i.value)) i.value = i.value.replace(/\S*\/Documents\//g, '~/Documents/')
    })

  async function commitWindow(page) {
    await page.locator('.sb-rail-btn[data-panel="git"]').click()
    await page.locator('[data-testid="git-panel"]').waitFor()
  }
  async function gitWindow(page) {
    await page.locator('[data-testid="git-window-log"]').click()
    await page.locator('[data-testid="git-history"] .git-r-cr').first().waitFor({ timeout: 20000 })
  }

  /** Un remoto de ejemplo (app 0017) con la colección Pokédex y un ambiente con dos secretos sin valor. */
  async function teamRemote(bare) {
    examplesModule ??= await import(pathToFileURL(path.join(root, 'e2e', 'examples.mjs')).href)
    const ws = path.join(tmp, `clone-src-${locale}`)
    rmSync(ws, { recursive: true, force: true })
    // La colección de ejemplo en el idioma de la captura, con un entorno «qa» que pide dos secretos.
    const src = examplesModule.writeExampleWorkspace(ws, 'pokemon', { locale })
    writeFileSync(path.join(src, 'environments', 'qa.yaml'), 'kind: environment\nversion: 14\nname: qa\nservers:\n  pokeapi: https://pokeapi.co/api/v2\nsecrets:\n  - client_secret\n  - password\nid: env-qa-ejemplo\n')
    git(src, 'Ana Rojas', 'init', '-q', '-b', 'main')
    git(src, 'Ana Rojas', 'add', '-A')
    git(src, 'Ana Rojas', 'commit', '-q', '-m', L.first)
    git(src, 'Ana Rojas', 'push', '-q', bare, 'main')
  }
  async function cloneDialog() {
    const page = await freshPage()
    await page.locator('.welcome-dialog').first().waitFor()
    await page.locator('.wd-card', { hasText: L.clone }).click()
    await page.locator('[data-testid="clone-url"]').fill(TEAM_URL)
    return page
  }

  return {
    // Clonar un repositorio (app 0017): el diálogo desde la bienvenida, sin workspace, y lo que llegó.
    'git-clone': scene(async () => {
      const page = await cloneDialog()
      await settle(page, 600)
      await tidyPaths(page)
      await shot(page, 'git-clone')
    }),

    'git-clone-summary': scene(
      async ({ bare }) => {
        await teamRemote(bare)
        const page = await cloneDialog()
        await page.locator('[data-testid="clone-go"]').click()
        await page.locator('[data-testid="clone-summary"]').waitFor({ timeout: 30000 })
        await settle(page, 600)
        await shot(page, 'git-clone-summary')
      },
      { remote: true },
    ),

    // La ventana Commit de una colección sin repositorio, y el diálogo para crearlo.
    'git-no-repo': scene(async () => {
      const { page } = await examples()
      await commitWindow(page)
      await page.locator('[data-testid="git-norepo"]').waitFor()
      await tidyPaths(page)
      await shot(page, 'git-no-repo')
      await page.locator('[data-testid="git-norepo"] button.primary').click()
      await page.locator('[data-testid="git-create-go"]').waitFor()
      await page.locator('.git-dialog input[placeholder^="git@"]').fill(ES ? 'git@github.com:equipo/pokedex.git' : 'git@github.com:team/pokedex.git')
      await settle(page, 600)
      await tidyPaths(page)
      await shot(page, 'git-create')
    }),

    // La ventana Commit con los archivos, el diff en sus tres vistas (con un cambio que queda fuera) y el menú de ramas.
    'git-commit': scene(async () => {
      const { page, col } = await examples((col) => {
        repo(col)
        editCard(col, (w) => {
          header('$inputs.lang')(w)
          abilityStep(w)
          w.inputs.properties.lang = { type: 'string', default: 'es' }
        })
        addLang(col)
        requestFile(col, 'search.request.yaml', L.request, 'https://pokeapi.co/api/v2/pokemon/{{name}}')
      })
      await commitWindow(page)
      await page.locator('.git-change').nth(2).waitFor()
      await page.locator('.git-commit textarea').fill(L.msg)
      await page.locator('.git-review').waitFor()
      await settle(page, 800)
      await tidyPaths(page)
      await shot(page, 'git-commit')
      // El diff: Cambios, con una casilla por cambio; el input nuevo queda fuera del commit.
      await page.locator('.git-change[data-path$=".arazzo.yaml"] .git-change-main').click()
      await page.locator('[data-testid="git-pick-bar"]').waitFor({ timeout: 20000 })
      await page.locator('[data-testid="git-pick-change"]:not([disabled])').last().click()
      await page.locator('.git-change input[data-mixed]').waitFor()
      await settle(page, 800)
      await tidyPaths(page)
      await shot(page, 'git-diff')
      await page.locator('.git-d-head .segmented button').nth(1).click()
      await page.locator('[data-testid="git-diff-canvas"] .step-node').first().waitFor()
      await settle(page, 1200)
      await tidyPaths(page)
      await shot(page, 'git-diff-canvas')
      await page.locator('.git-d-head .segmented button').nth(2).click()
      await page.locator('[data-testid="git-diff-text"]').waitFor()
      await settle(page, 600)
      await tidyPaths(page)
      await shot(page, 'git-diff-text')
      // El menú de ramas, arriba a la izquierda, con las acciones de otra rama.
      git(col, 'Diego Soto', 'branch', 'feature/battle-tests')
      await page.locator('[data-testid="git-branch"]').click()
      await page.locator('[data-testid="git-branch-menu"]').waitFor()
      await page.locator('.git-menu-branch button[data-branch="feature/battle-tests"]').first().click()
      await page.locator('[data-testid="git-branch-submenu"]').waitFor()
      await settle(page, 500)
      await tidyPaths(page)
      await shot(page, 'git-branch-menu')
    }),

    // Subir (los commits y los archivos del elegido) y traer (lo que llega, merge o rebase, y lo sin commit).
    'git-push-pull': scene(
      async ({ bare }) => {
        const other = path.join(tmp, `team-other-${locale}`)
        rmSync(other, { recursive: true, force: true })
        const { page, col } = await examples((col) => {
          repo(col)
          git(col, 'Diego Soto', 'remote', 'add', 'origin', TEAM_URL)
          git(col, 'Diego Soto', 'push', '-q', '-u', 'origin', 'main')
          requestFile(col, 'search.request.yaml', L.request, 'https://pokeapi.co/api/v2/pokemon/{{name}}')
          git(col, 'Diego Soto', 'add', '-A')
          git(col, 'Diego Soto', 'commit', '-q', '-m', L.request)
          addLang(col)
          git(col, 'Diego Soto', 'commit', '-q', '-am', L.lang)
          execFileSync('git', ['clone', '-q', bare, other])
        })
        await commitWindow(page)
        await page.locator('[data-testid="git-push"]').click()
        await page.locator('[data-testid="git-push-commits"] .git-push2-c').nth(1).waitFor({ timeout: 20000 })
        await page.locator('[data-testid="git-push-files"] .git-change').first().waitFor({ timeout: 15000 })
        await settle(page, 800)
        await tidyPaths(page)
        await shot(page, 'git-push')
        await page.getByRole('button', { name: L.cancel }).click()
        await page.locator('[data-testid="git-push-dialog"]').waitFor({ state: 'detached' })
        // Otra persona sube dos commits; aquí queda un archivo cambiado sin commit.
        editCard(other, header('es-CL'))
        git(other, 'Ana Rojas', 'commit', '-q', '-am', L.fixed)
        requestFile(other, 'types.request.yaml', L.types, 'https://pokeapi.co/api/v2/type')
        git(other, 'Ana Rojas', 'add', '-A')
        git(other, 'Ana Rojas', 'commit', '-q', '-m', L.types)
        git(other, 'Ana Rojas', 'push', '-q')
        writeFileSync(path.join(col, 'README.md'), `${readFileSync(path.join(col, 'README.md'), 'utf8')}\n${ES ? 'Ejecuta primero el caso feliz.' : 'Run the happy case first.'}\n`)
        await page.locator('[data-testid="git-tool-refresh"]').click()
        await page.locator('[data-testid="git-pull"]').click()
        await page.locator('[data-testid="git-pull-dialog"]').waitFor({ timeout: 20000 })
        await page.locator('[data-testid="git-pull-keep"]').waitFor()
        await settle(page, 800)
        await tidyPaths(page)
        await shot(page, 'git-pull')
      },
      { remote: true },
    ),

    // La ventana Git: Log con el commit elegido, el menú de un commit y la Consola.
    'git-log': scene(
      async () => {
        const { page } = await examples((col) => {
          repo(col)
          git(col, 'Diego Soto', 'tag', 'v0.1')
          writeFileSync(path.join(col, 'environments', 'staging.yaml'), 'kind: environment\nversion: 14\nname: staging\nservers:\n  pokeapi: https://staging.pokeapi.co/api/v2\nid: env-staging\n')
          git(col, 'Luis Pérez', 'add', '-A')
          git(col, 'Luis Pérez', 'commit', '-q', '-m', L.staging)
          git(col, 'Ana Rojas', 'checkout', '-q', '-b', 'feature/battle-tests')
          editCard(col, header('$inputs.lang'))
          git(col, 'Ana Rojas', 'commit', '-q', '-am', L.header)
          editCard(col, abilityStep)
          git(col, 'Ana Rojas', 'commit', '-q', '-am', L.ability)
          git(col, 'Diego Soto', 'checkout', '-q', 'main')
          requestFile(col, 'search.request.yaml', L.request, 'https://pokeapi.co/api/v2/pokemon/{{name}}')
          git(col, 'Diego Soto', 'add', '-A')
          git(col, 'Diego Soto', 'commit', '-q', '-m', L.request)
          git(col, 'Diego Soto', 'merge', '-q', '--no-edit', 'feature/battle-tests')
          git(col, 'Diego Soto', 'remote', 'add', 'origin', TEAM_URL)
          git(col, 'Diego Soto', 'push', '-q', '-u', 'origin', 'main', 'feature/battle-tests')
          editCard(col, (w) => (w.summary = `${w.summary ?? ''}${L.stepDesc}`.trim()))
          git(col, 'Diego Soto', 'commit', '-q', '-am', L.desc)
          addLang(col)
          git(col, 'Diego Soto', 'stash', 'push', '-q', '-m', L.stash)
        })
        await gitWindow(page)
        await page.locator('[data-testid="git-history"] .git-r-cr').nth(4).waitFor()
        await page.locator('.git-r-cr', { hasText: L.ability }).click()
        await page.locator('[data-testid="git-cd-files"] .git-change').first().waitFor({ timeout: 20000 })
        await page.locator('[data-testid="git-cd-meta"]').waitFor()
        await settle(page, 1000)
        await tidyPaths(page)
        await shot(page, 'git-window')
        await page.locator('[data-testid="git-window-max"]').click()
        await settle(page, 800)
        await tidyPaths(page)
        await shot(page, 'git-repository')
        // El clic derecho en el último commit, que todavía no está en origin.
        await page.locator('.git-r-cr', { hasText: L.desc }).click({ button: 'right' })
        await page.getByRole('menuitem').first().waitFor()
        await settle(page, 600)
        await shot(page, 'git-commit-menu')
        await page.keyboard.press('Escape')
        // Buscar cambios en origin y ver en la Consola lo que corrió.
        await page.locator('.git-r-ni', { has: page.locator('span', { hasText: /^origin$/ }) }).click()
        await page.locator('.git-r-d .git-r-buttons button.primary').click()
        await settle(page, 1500)
        await page.locator('[data-testid="git-window-console"]').click()
        await page.locator('[data-testid="git-console-entry"]').first().waitFor({ timeout: 15000 })
        await settle(page, 600)
        await tidyPaths(page)
        await shot(page, 'git-console')
      },
      { remote: true },
    ),

    // Los cambios marcados en el YAML y quién cambió cada línea.
    'git-marks': scene(async () => {
      const { page } = await examples((col) => {
        repo(col)
        editCard(col, (w) => (w.steps[0].description = `${w.steps[0].description}${L.stepDesc}`))
        git(col, 'Luis Pérez', 'commit', '-q', '-am', L.title)
        editCard(col, (w) => {
          header('es')(w)
          w.steps[1].successCriteria[1].condition = '$response.body#/capture_rate >= 10'
          delete w.outputs.abilityEffect
        })
      })
      await page.locator('.tree-file').first().click()
      await page.locator('.fv-tabs button', { hasText: 'YAML' }).click()
      await page.locator('[data-testid="editor-changes"]').waitFor({ timeout: 20000 })
      await page.locator('[data-testid="editor-change-next"]').click()
      await page.locator('[data-testid="editor-change-pop"]').waitFor()
      await settle(page, 800)
      await shot(page, 'git-yaml-marks')
      await page.keyboard.press('Escape')
      await page.locator('[data-testid="editor-change-pop"]').waitFor({ state: 'detached' })
      await page.locator('[data-testid="editor-blame"]').click()
      const luis = page.locator('.cm-blame-mark.first', { hasText: 'Luis' })
      await luis.first().waitFor({ timeout: 20000 })
      await luis.first().click()
      await page.locator('[data-testid="editor-blame-said"]').waitFor({ timeout: 15000 })
      await settle(page, 800)
      await shot(page, 'git-blame')
    }),

    // Los cambios marcados en un request: un header cambiado, uno nuevo y uno quitado.
    'git-request-marks': scene(async () => {
      const { page } = await examples((col) => {
        requestFile(col, 'search.request.yaml', L.request, 'https://pokeapi.co/api/v2/pokemon/pikachu', [
          ['Accept', 'application/json'],
          ['X-Client', 'luvin'],
          ['Cache-Control', 'no-cache'],
        ])
        repo(col)
        requestFile(col, 'search.request.yaml', L.request, 'https://pokeapi.co/api/v2/pokemon/pikachu', [
          ['Accept', 'application/json'],
          ['X-Client', 'luvin-tests'],
          ['Accept-Language', 'es'],
        ])
      })
      await page.locator('.tree-request', { hasText: L.request }).click()
      await page.locator('[role="tab"][data-tab="headers"]').click()
      await page.locator('[data-testid="rq-changes"]').waitFor({ timeout: 20000 })
      await page.locator('[data-testid="kv-removed"]').waitFor()
      // La respuesta, minimizada: así se ven todas las filas marcadas.
      await page.locator('[data-testid="response-minimize"]').click()
      await settle(page, 800)
      await shot(page, 'git-request-marks')
    }),

    // Un merge que choca en el paso 1: el resumen, el paso a paso y el archivo en tres columnas.
    'git-conflict': scene(async () => {
      const { page } = await examples((col) => {
        repo(col)
        git(col, 'Diego Soto', 'checkout', '-q', '-b', 'feature/battle-tests')
        editCard(col, (w) => {
          header('$inputs.lang')(w)
          abilityStep(w)
        })
        git(col, 'Diego Soto', 'commit', '-q', '-am', L.ability)
        git(col, 'Ana Rojas', 'checkout', '-q', 'main')
        editCard(col, header('es-CL'))
        git(col, 'Ana Rojas', 'commit', '-q', '-am', L.fixed)
        git(col, 'Diego Soto', 'checkout', '-q', 'feature/battle-tests')
      })
      await commitWindow(page)
      await gitWindow(page)
      await page.locator('.git-r-ni', { has: page.locator('span', { hasText: /^main$/ }) }).first().click()
      await page.locator('[data-testid="git-branch-merge"]').click()
      await page.locator('[data-testid="git-confirm-go"]').click()
      await page.locator('[data-testid="git-conflict"]').waitFor({ timeout: 20000 })
      await page.locator('[data-testid="git-window-hide"]').click()
      await page.locator('[data-testid="git-conflicts"]').waitFor()
      await settle(page, 1200)
      await tidyPaths(page)
      await shot(page, 'git-conflict')
      await page.locator('[data-testid="git-resolve-open"]').click()
      await page.locator('[data-testid="git-resolve"]').waitFor()
      await page.locator('[data-testid="git-use-mine"]').first().click()
      await settle(page, 600)
      await shot(page, 'git-conflict-resolve')
      await page.locator('.git-c-left').click()
      await page.locator('[data-testid="git-merge"]').waitFor()
      await settle(page, 1000)
      await tidyPaths(page)
      await shot(page, 'git-conflict-file')
    }),

    // El rebase interactivo desde el menú de un commit: el tercero se junta con el anterior.
    'git-interactive-rebase': scene(async () => {
      const { page } = await examples((col) => {
        repo(col)
        git(col, 'Ana Rojas', 'checkout', '-q', '-b', 'feature/battle-tests')
        editCard(col, header('$inputs.lang'))
        git(col, 'Ana Rojas', 'commit', '-q', '-am', L.header)
        editCard(col, abilityStep)
        git(col, 'Ana Rojas', 'commit', '-q', '-am', L.ability)
        editCard(col, (w) => (w.steps[1].description = `${w.steps[1].description} `))
        git(col, 'Ana Rojas', 'commit', '-q', '-am', L.battle)
      })
      await gitWindow(page)
      await page.locator('.git-r-cr', { hasText: L.header }).click({ button: 'right' })
      await page.getByRole('menuitem', { name: L.irb }).click()
      await page.locator('[data-testid="git-irb"] .git-irb-row').nth(2).waitFor()
      await page.locator('[data-testid="git-irb-action"]').nth(2).selectOption({ label: L.squash })
      await settle(page, 600)
      await tidyPaths(page)
      await shot(page, 'git-interactive-rebase')
    }),
  }
}
