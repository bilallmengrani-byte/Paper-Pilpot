import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
      '@paperpilot/shared': path.resolve(import.meta.dirname, 'packages/shared/src'),
      '@paperpilot/design-tokens': path.resolve(import.meta.dirname, 'packages/design-tokens/src'),
    },
  },
  test: {
    environment: 'node',
    include: ['packages/**/*.test.ts', 'src/**/*.test.ts'],
    exclude: ['node_modules/**', 'dist/**', 'apps/mobile/**'],
  },
});
