import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api': process.env.FUZZS_API_PROXY || 'http://127.0.0.1:8787' },
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.fuzzs-data/**', '**/*.sqlite*', '**/blobs/**', '**/server/**'] },
  },
  preview: { proxy: { '/api': process.env.FUZZS_API_PROXY || 'http://127.0.0.1:8787' } },
  test: { include: ['src/**/*.test.ts'] },
})
