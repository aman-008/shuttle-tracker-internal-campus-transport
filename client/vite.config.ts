import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import dotenv from 'dotenv'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const serverEnvPath = fileURLToPath(new URL('../server/.env', import.meta.url))
const serverEnv = existsSync(serverEnvPath)
  ? dotenv.parse(readFileSync(serverEnvPath))
  : {}
const apiPort = process.env.API_PORT ?? serverEnv.API_PORT ?? 3001

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('.', import.meta.url)),
    },
  },
  server: {
    proxy: {
      '/api': {
        target: `http://127.0.0.1:${apiPort}`,
        changeOrigin: false,
      },
    },
  },
})
