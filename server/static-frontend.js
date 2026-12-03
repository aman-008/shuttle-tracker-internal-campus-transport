import express from 'express'
import { fileURLToPath } from 'node:url'

const clientDist = fileURLToPath(new URL('../client/dist/', import.meta.url))
const clientIndex = fileURLToPath(new URL('../client/dist/index.html', import.meta.url))
const serveClientAssets = express.static(clientDist, { index: false })

export function serveFrontend(app) {
  app.use((request, response, next) => {
    if (request.path === '/api' || request.path.startsWith('/api/')) return next()
    return serveClientAssets(request, response, next)
  })
  app.use((request, response, next) => {
    if (request.method !== 'GET' || request.path === '/api' || request.path.startsWith('/api/')) return next()
    return response.sendFile(clientIndex, (error) => {
      if (error) next(error)
    })
  })
}
