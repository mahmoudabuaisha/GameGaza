import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

// BASE_PATH يُضبط وقت النشر على اسم المستودع، والمسارات النسبية تعمل تحت أي مجلد.
export default defineConfig({
  base: process.env.BASE_PATH ?? './',
  build: {
    target: ['es2020', 'safari15'],
    rollupOptions: { input: { landing: resolve(import.meta.dirname, 'index.html'), play: resolve(import.meta.dirname, 'play/index.html') } },
    chunkSizeWarningLimit: 900,
  },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
