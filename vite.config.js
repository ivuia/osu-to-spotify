import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

// `npm run dev:ui` mostra a interface em edição e repassa os pedidos para a ferramenta aberta.
const tool = process.env.OSU_PLAYLIST_URL ?? 'http://127.0.0.1:8888';

export default defineConfig({
  root: here('./ui'),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      'next/link.js': here('./ui/shims/next-link.jsx'),
      'next/navigation.js': here('./ui/shims/next-navigation.js'),
    },
  },
  build: { outDir: here('./public'), emptyOutDir: true, license: { fileName: 'licenses.md' } },
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '^/(api|login|callback)': {
        target: tool,
        changeOrigin: true,
        // O servidor só aceita pedidos que venham do próprio endereço.
        configure: (proxy) => proxy.on('proxyReq', (req) => req.getHeader('origin') && req.setHeader('origin', tool)),
      },
    },
  },
});
