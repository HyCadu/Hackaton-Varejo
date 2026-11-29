import { defineConfig } from '@playwright/test'

const canUseInstalledChrome = Boolean(process.env.CHROME_PATH)
export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  timeout: 75_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: process.env.TEST_APP_URL || 'http://127.0.0.1:5173',
    launchOptions: {
      ...(canUseInstalledChrome ? { executablePath: process.env.CHROME_PATH } : {}),
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    },
  },
  webServer: process.env.TEST_APP_URL ? undefined : {
    command: 'npm run dev',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
})
