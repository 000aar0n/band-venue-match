import { copyFile, mkdir, readFile, writeFile, cp, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { build } from 'esbuild'
import sharp from 'sharp'
import { BUSINESS_NAME, SUPABASE_URL } from './config.js'
import { termsPage, termsText, termsDownload } from './src/info.js'
import { name } from './src/ui.js'
const root = 'dist/'
await mkdir(root, { recursive: true })
await cp('assets', root, { recursive: true })
for (const [file, out] of Object.entries({
  'node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2': 'body.woff2',
  'node_modules/@fontsource-variable/newsreader/files/newsreader-latin-standard-normal.woff2': 'display.woff2',
  'node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2': 'poster.woff2',
  'node_modules/@fontsource/anton/LICENSE': 'anton-license.txt',
  'node_modules/@fontsource-variable/dm-sans/LICENSE': 'dm-sans-license.txt',
  'node_modules/@fontsource-variable/newsreader/LICENSE': 'newsreader-license.txt',
  'node_modules/lucide/LICENSE': 'lucide-license.txt',
  'node_modules/@supabase/supabase-js/LICENSE': 'supabase-license.txt',
}))
  await copyFile(file, root + out)
await build({
  entryPoints: ['src/app.js'],
  bundle: true,
  outfile: root + 'app.js',
  format: 'esm',
  minify: true,
  target: 'es2022',
})
// Keep the page, scripts, stylesheet and font requests consistent across releases.
const paths = new Map()
async function versioned(file) {
  const id = createHash('sha256').update(await readFile(root + file)).digest('hex').slice(0, 12)
  paths.set(file, file + '?v=' + id)
  return paths.get(file)
}
const css = (await readFile('src/styles.css', 'utf8'))
  .replace('url(display.woff2)', 'url(' + (await versioned('display.woff2')) + ')')
  .replace('url(poster.woff2)', 'url(' + (await versioned('poster.woff2')) + ')')
  .replace('url(body.woff2)', 'url(' + (await versioned('body.woff2')) + ')')
// Use the masthead and page colors for the browser and installed app as well.
const theme = css.match(/--sage:\s*(#[a-f0-9]{6});/i)[1]
const paper = css.match(/--paper:\s*(#[a-f0-9]{6});/i)[1]
await writeFile(root + 'styles.css', css)
await versioned('app.js')
await versioned('styles.css')
const html = (await readFile('index.html', 'utf8'))
  .replace(/(src|href)="([^"]+)"/g, (attr, key, file) => paths.has(file) ? key + '="' + paths.get(file) + '"' : attr)
  .replace('__THEME__', theme)
  .replace('__NAME__', BUSINESS_NAME.replaceAll('&', '&amp;').replaceAll('<', '&lt;'))
  .replace('__DB__', SUPABASE_URL)
  .replace('__DB__', SUPABASE_URL)
  .replace('__WS__', SUPABASE_URL.replace('https:', 'wss:'))
await writeFile(root + 'index.html', html)
await writeFile(root + '.nojekyll', '')
// The public terms stay readable without JavaScript or a connection to the account service.
await writeFile(root + termsDownload, termsText())
await writeFile(root + 'terms.html', `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <meta name="theme-color" content="${theme}">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'">
  <title>Terms of Service | ${name}</title>
  <link rel="icon" href="mark.svg" type="image/svg+xml">
  <link rel="stylesheet" href="${paths.get('styles.css')}">
</head>
<body class="legal-page">
  <header><div class="wrap nav"><a class="brand" href="./"><img src="mark.svg" width="38" height="38" alt="">${name}</a></div></header>
  <main>${termsPage(true)}</main>
</body>
</html>
`)
const icons = []
for (const n of [192, 512]) {
  const mark = await sharp('assets/mark.svg')
    .resize(Math.round(n * 0.66))
    .png()
    .toBuffer()
  const src = 'icon-' + n + '.png'
  await sharp({ create: { width: n, height: n, channels: 3, background: theme } })
    .composite([{ input: mark }])
    .png()
    .toFile(root + src)
  icons.push({ src, type: 'image/png', sizes: n + 'x' + n, purpose: 'any maskable' })
}
await writeFile(
  root + 'app.webmanifest',
  JSON.stringify(
    {
      name: BUSINESS_NAME,
      short_name: BUSINESS_NAME,
      start_url: './',
      scope: './',
      display: 'standalone',
      background_color: paper,
      theme_color: theme,
      icons,
    },
    null,
    2,
  ),
)
const files = (await readdir(root)).filter(
  (f) => !['sw.js', 'cities.json', '.nojekyll'].includes(f) && (!f.endsWith('.txt') || f === termsDownload),
)
const worker = await readFile('src/sw.js', 'utf8')
const hash = createHash('sha256').update(worker)
for (const f of files) hash.update(await readFile(root + f))
const sw = worker
  .replace('ASSETS', JSON.stringify(['./', ...files.map((f) => './' + (paths.get(f) || f))]))
  .replace('VERSION', hash.digest('hex').slice(0, 14))
await writeFile(root + 'sw.js', sw)
await cp(root, 'docs', { recursive: true })
