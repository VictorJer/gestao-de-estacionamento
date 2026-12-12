import { defineConfig } from '@playwright/test';

const localHttpDev = process.env.ESTACIONAMENTO_HTTP_LOCAL_DEV === '1';
const baseURL = process.env.ESTACIONAMENTO_EDGE_URL
  ?? (localHttpDev ? 'http://localhost:4200' : 'http://127.0.0.1:4200');

export default defineConfig({
  testDir: './specs',
  use: { baseURL, ignoreHTTPSErrors: !!process.env.ESTACIONAMENTO_EDGE_URL },
  webServer: process.env.ESTACIONAMENTO_EDGE_URL || localHttpDev ? undefined : {
    command: 'npm --prefix ../../frontend run start -- --host 127.0.0.1 --port 4200',
    url: 'http://127.0.0.1:4200',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
