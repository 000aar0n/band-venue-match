import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const css = await readFile('docs/styles.css', 'utf8')
const colors = Object.fromEntries(
  [...css.matchAll(/--([a-z-]+):\s*(#[a-f0-9]{6});/gi)].map(([, key, hex]) => [key, hex]),
)
function luminance(hex) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((channel) => {
      const c = parseInt(channel, 16) / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
test('Text and control outlines stay legible on the light backgrounds', () => {
  for (const background of ['paper', 'sage', 'soft', 'white']) {
    const light = luminance(colors[background])
    for (const name of ['ink', 'link', 'body', 'muted', 'danger', 'accent', 'outline']) {
      const ratio = (light + 0.05) / (luminance(colors[name]) + 0.05)
      const minimum = ['accent', 'outline'].includes(name) ? 3 : 4.5
      assert(ratio >= minimum, `${name} on ${background} has contrast ${ratio.toFixed(2)}`)
    }
  }
})
test('Browser and installed app colors match the masthead and paper', async () => {
  const manifest = JSON.parse(await readFile('docs/app.webmanifest', 'utf8'))
  assert.equal(manifest.theme_color, colors.sage)
  assert.equal(manifest.background_color, colors.paper)
  for (const file of ['index.html', 'terms.html']) {
    const html = await readFile('docs/' + file, 'utf8')
    assert(html.includes(`name="theme-color" content="${colors.sage}"`))
  }
})
