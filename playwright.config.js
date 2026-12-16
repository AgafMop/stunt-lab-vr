import { defineConfig } from '@playwright/test';

const PORT = process.env.LAB_PORT ?? 8081;      // LAB_PORT=8099 npx playwright test …  when another program holds 8081

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 180_000,
  expect: { timeout: 60_000 },
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1280, height: 720 },
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  webServer: { command: `npx http-server -p ${PORT} -c-1 -s .`, port: Number(PORT), reuseExistingServer: true, timeout: 60_000 },
});
