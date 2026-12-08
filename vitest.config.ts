import { defineConfig } from 'vitest/config';

// Unit tests (npm test): pure logic of the save, the levels, the rewards and the content helpers.
// jsdom gives state.ts the localStorage and window it reads at import time.
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.ts'],
    restoreMocks: true,
  },
});
