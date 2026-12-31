import type { WranglerConfig } from 'wrangler/experimental-config'

export default {
  assetsDirectory: './dist',
  types: { generate: false },
} satisfies WranglerConfig
