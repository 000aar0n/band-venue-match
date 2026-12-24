import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
const types = {
  '.js': 'text/javascript',
  '.txt': 'text/plain; charset=utf-8',
  '.css': 'text/css',
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
}
export const server = createServer(async (req, res) => {
  const file = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html'
  if (!/^[\w.-]+$/.test(file)) {
    res.writeHead(404).end()
    return
  }
  try {
    const content = await readFile('./docs/' + file)
    res.writeHead(200, { 'content-type': types[extname(file)] || 'text/plain' }).end(content)
  } catch {
    res.writeHead(404).end()
  }
}).listen(Number(process.env.PORT || 3000), process.env.HOST || '0.0.0.0')
