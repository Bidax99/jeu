import { defineConfig } from 'vitest/config';

// Les tests se trouvent à côté du code, dans des fichiers *.test.ts
export default defineConfig({
  test: {
    include: ['shared/src/**/*.test.ts', 'server/src/**/*.test.ts', 'client/src/**/*.test.ts'],
  },
});
