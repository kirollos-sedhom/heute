import { defineConfig } from 'vitest/config'

/** Checks the finished build in site/. Run it with `npm run test:offline`. */
export default defineConfig({ test: { environment: 'node', include: ['offline/**/*.test.ts'] } })
