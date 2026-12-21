import path from 'node:path';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => {
  const resolve = {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  };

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
    };
  }

  return {
    plugins: [react(), tailwindcss()],
    resolve,
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'react-vendor',
                test: /node_modules[\\/](react|react-dom|scheduler|zustand)/,
              },
              {
                name: 'markdown-math',
                test: /node_modules[\\/](react-markdown|remark-|rehype-|katex|unified|mdast|hast|micromark)/,
              },
              {
                name: 'motion-vendor',
                test: /node_modules[\\/](motion|framer-motion)/,
              },
              {
                name: 'ui-vendor',
                test: /node_modules[\\/](lucide-react|@radix-ui|class-variance-authority)/,
              },
            ],
          },
        },
      },
    },
    server: {
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:8000',
          ws: true,
        },
        '/health': 'http://127.0.0.1:8000',
      },
    },
  };
});
