import fs from 'node:fs'
import { defineConfig } from '@playwright/test'

const systemChromePath = '/usr/bin/google-chrome'
const hasSystemChrome = !process.env.CI && fs.existsSync(systemChromePath)
const port = Number(process.env.PLAYWRIGHT_PORT ?? 4173)
const baseURL = `http://127.0.0.1:${port}`

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    ...(hasSystemChrome
      ? {
          launchOptions: {
            executablePath: systemChromePath,
            args: ['--no-sandbox', '--disable-dev-shm-usage'],
          },
        }
      : {}),
  },
  webServer: {
    command: `npx vite preview --port ${port} --host 127.0.0.1 --strictPort`,
    url: `${baseURL}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
})
