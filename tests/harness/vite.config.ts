import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [vue()],
  server: {
    port: Number(process.env.PREVIEW_PORT ?? 4310),
    strictPort: true,
    proxy: { '/api': `http://127.0.0.1:${process.env.PREVIEW_API_PORT ?? 4311}` },
  },
  build: { outDir: '../../dist/m01-preview', emptyOutDir: true },
})
