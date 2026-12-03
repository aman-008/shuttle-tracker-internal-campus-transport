import assert from 'node:assert/strict'
import { once } from 'node:events'
import express from 'express'
import test from 'node:test'
import { serveFrontend } from './static-frontend.js'

test('serves the Vite SPA while leaving API routes outside the fallback', async (context) => {
  const app = express()
  app.get('/api/health', (_request, response) => response.json({ status: 'ok' }))
  serveFrontend(app)

  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))

  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const origin = `http://127.0.0.1:${address.port}`

  const page = await fetch(`${origin}/admin/analytics`)
  assert.equal(page.status, 200)
  assert.match(page.headers.get('content-type') ?? '', /text\/html/)
  assert.match(await page.text(), /id="root"/)

  const health = await fetch(`${origin}/api/health`)
  assert.equal(health.status, 200)
  assert.deepEqual(await health.json(), { status: 'ok' })

  const missingApiRoute = await fetch(`${origin}/api/not-found`)
  assert.equal(missingApiRoute.status, 404)
  assert.doesNotMatch(await missingApiRoute.text(), /id="root"/)
})
