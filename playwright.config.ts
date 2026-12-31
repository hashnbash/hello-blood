import { defineConfig } from '@playwright/test'
import cloudflare from './cloudflare.config.ts'

const live = process.env.HELLO_BLOOD_LIVE === '1'
const baseURL = live ? `https://${cloudflare.worker.domains[0]}` : 'http://127.0.0.1:8789'

export default defineConfig({
  testDir: 'tests/browser',
  timeout: 30000,
  reporter: 'list',
  workers: 3,
  use: { baseURL, viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: live ? undefined : {
    command: 'npm run preview -- --ip 127.0.0.1 --port 8789 --inspector-port 9231 --log-level error --show-interactive-dev-session false',
    url: baseURL,
    env: { WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' },
  },
})
