// Disposable Compose stack only. The identity service is simulated, every dataset request is real.
import { chromium, expect } from '@playwright/test'
import { createHmac } from 'node:crypto'

const now = Math.floor(Date.now() / 1000)
const user = {
  id: 'worker-smoke',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'worker@example.test',
  app_metadata: { provider: 'email' },
  user_metadata: { full_name: 'Smoke Tester' },
}
const claims = {
  sub: user.id,
  email: user.email,
  role: user.role,
  aud: user.aud,
  iss: 'http://127.0.0.1:8000/auth/v1',
  iat: now,
  exp: now + 300,
}
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
const body = [encode({ alg: 'HS256', typ: 'JWT' }), encode(claims)].join('.')
const signature = createHmac('sha256', process.env.SUPABASE_JWT_SECRET)
  .update(body)
  .digest('base64url')
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const session = {
    access_token: body + '.' + signature,
    refresh_token: 'disposable',
    token_type: 'bearer',
    expires_at: claims.exp,
    expires_in: 300,
    user,
  }
  await page.addInitScript((value) => {
    localStorage.setItem('vyora_auth_token', JSON.stringify(value))
  }, session)
  await page.route('**/auth/v1/user', (route) => route.fulfill({ json: user }))
  await page.goto('http://127.0.0.1:8080/app/profile')
  const workspace = page.locator('#workspace-datasets')
  const first = workspace.getByLabel('Forecast horizon days for Worker smoke')
  const second = workspace.getByLabel('Forecast horizon days for Second shop')
  await expect(first).toBeVisible({ timeout: 20000 })
  await expect(second).toBeVisible()
  await workspace.getByRole('button', { name: 'Use in Dashboard' }).click()
  await expect(workspace.getByText('Worker smoke', { exact: true }).locator('..')).toContainText(
    'Active',
  )
  const row = second.locator('xpath=ancestor::div[.//button[contains(., "Delete Dataset")]][1]')
  await second.fill('120')
  await row.getByRole('button', { name: 'Save Dataset Settings' }).click()
  await expect(row.getByText('Dataset settings saved.')).toBeVisible()
  await page.reload()
  await expect(second).toHaveValue('120')
  await row.getByRole('button', { name: 'Delete Dataset' }).click()
  const deleted = page.waitForResponse(
    (response) =>
      response.request().method() === 'DELETE' && response.url().includes('/api/v1/datasets/'),
  )
  await row.getByRole('button', { name: 'Confirm Delete' }).click()
  expect((await deleted).status()).toBe(204)
  await page.reload()
  await expect(first).toHaveValue('90')
  await expect(second).toHaveCount(0)
  console.log('Verified switching, saved horizon, scoped deletion and persistence after reload')
} finally {
  await browser.close()
}
