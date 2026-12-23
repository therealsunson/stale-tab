import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'test/browser',
  fullyParallel: true,
  timeout: 15_000,
  expect: { timeout: 4_000 },
  reporter: 'line',
  use: {
    trace: 'off',
    // `site.test` is this computer: a site without https, as many in-house ones are.
    launchOptions: { args: ['--host-resolver-rules=MAP site.test 127.0.0.1', '--no-proxy-server'] },
  },
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
})
