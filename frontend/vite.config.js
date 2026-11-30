import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@features': path.resolve(__dirname, './src/features'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/unit/**/*.{test,spec}.{ts,tsx,js,jsx}', 'tests/integration/**/*.{test,spec}.{ts,tsx,js,jsx}'],
    css: false,
    // Timeout test 15 dtk: query berantai (profil → detail kelas → meetings)
    // bisa melampaui default 1 dtk saat mesin/CI sedang berat (flaky findBy*).
    testTimeout: 15_000,
  },
});
