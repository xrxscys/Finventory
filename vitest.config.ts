import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/app/domain/**/*.spec.ts'],
    environment: 'node',
  },
});
