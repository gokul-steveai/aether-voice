import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => {
  const resolve = {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  }

  if (mode === 'widget') {
    return {
      plugins: [react(), tailwindcss()],
      resolve,
      define: {
        'process.env.NODE_ENV': JSON.stringify('production'),
      },
      build: {
        outDir: 'dist-widget',
        emptyOutDir: true,
        lib: {
          entry: 'src/widget.tsx',
          name: 'VoiceAgentWidget',
          formats: ['iife'],
          fileName: () => 'widget.js',
        },
      },
    }
  }

  return {
    plugins: [react(), tailwindcss()],
    resolve,
    server: {
      proxy: {
        '/api': 'http://127.0.0.1:8000',
        '/health': 'http://127.0.0.1:8000',
      },
    },
  }
})
