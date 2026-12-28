import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react()],
  // Keep the runtime cacheable across lesson changes and available on initial load.
  build: { rollupOptions: { output: { manualChunks: { react: ['react', 'react-dom/client'] } } } },
  test: { include: ['tests/**/*.test.ts'] },
})
