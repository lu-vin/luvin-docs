// Escena del buscador ⌘K con sus acciones. (Las del tour guiado salieron con el tour: luvin 7ba5020.)
export default (ctx) => {
  const { freshPage, shot, settle, openPokedex } = ctx

  const scenes = {}

  scenes['search-actions'] = async () => {
    const page = await freshPage()
    await openPokedex(page)
    await page.locator('[data-journey="pokemonCard"]').click()
    await settle(page, 600)
    await page.keyboard.press('Meta+k')
    await page.locator('.palette input').waitFor()
    await shot(page, 'search-actions')
    await ctx.done()
  }

  return scenes
}
