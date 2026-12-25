import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

const API_TARGET = process.env.API_PROXY_TARGET || 'http://127.0.0.1:3100';

export default defineConfig({
  plugins: [tailwindcss(), sveltekit()],
  optimizeDeps: { include: ['mermaid'] },
  server: {
    port: 3200,
    strictPort: true,
    watch: {
      ignored: ['**/node_modules/**', '**/.svelte-kit/**', '**/build/**']
    },
    proxy: {
      '/api': { target: API_TARGET, changeOrigin: true },
      '/socket.io': { target: API_TARGET, changeOrigin: true, ws: true },
      '/collab': {
        target: process.env.COLLAB_PROXY_TARGET || 'http://127.0.0.1:3101',
        changeOrigin: true,
        ws: true
      }
    }
  }
});
