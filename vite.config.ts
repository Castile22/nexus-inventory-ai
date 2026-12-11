import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'path';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss()
  ],
  build: {
    rollupOptions: {
      // Two entry points: the desktop app (index.html) and the phone scanner
      // served over HTTPS on :3443 (scan.html).  Both share the same chunks, so
      // the build still runs fully offline.
      input: {
        main: resolve(__dirname, 'index.html'),
        scan: resolve(__dirname, 'scan.html')
      }
    }
  },
  server: {
    port: 5173,
    // The API client calls `/api/...` relatively, so every request is
    // forwarded here. The Express server listens on 3001.
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      }
    }
  }
});
