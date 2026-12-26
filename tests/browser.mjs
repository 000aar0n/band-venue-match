// Run isolated Playwright checks against this build on an ephemeral loopback port.
import { once } from 'node:events'
process.env.HOST = '127.0.0.1'
process.env.PORT = '0'
const { server } = await import('../serve.mjs')
try {
  if (!server.listening) await once(server, 'listening')
  process.env.TEST_URL = 'http://127.0.0.1:' + server.address().port + '/'
  await import('./signup.mjs')
  await import('./google.mjs')
  await import('./public-links.mjs')
} finally {
  server.close()
}
