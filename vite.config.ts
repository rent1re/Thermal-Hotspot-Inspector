/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // relative base so the build also works on GitHub Pages sub-paths
  base: './',
  test: {
    environment: 'node', // engine tests need no DOM
    include: ['tests/**/*.test.ts'],
  },
})
