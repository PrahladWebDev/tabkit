import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: { format: 'es' }, // the Image Sorter worker uses code-splitting
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        // The PDF.js worker ships as .mjs. Older nginx has no MIME type for .mjs, and with
        // `nosniff` the browser then refuses to run it. Emit it as .js so any server works.
        assetFileNames: (info) => ((info.names?.[0] || info.name || '').endsWith('.mjs') ? 'assets/[name]-[hash].js' : 'assets/[name]-[hash][extname]'),
      },
    },
  },
})
