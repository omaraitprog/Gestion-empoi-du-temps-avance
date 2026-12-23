import { defineConfig, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function laravelProxy(): ProxyOptions {
  return {
    // 127.0.0.1 évite ECONNREFUSED (localhost → IPv6 ::1 vs IPv4 sous Windows)
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
    timeout: 180_000,
    proxyTimeout: 180_000,
    configure: (proxy) => {
      proxy.on('proxyRes', (proxyRes) => {
        const cookies = proxyRes.headers['set-cookie'];
        if (!cookies) {
          return;
        }

        proxyRes.headers['set-cookie'] = cookies.map((cookie) =>
          cookie
            .replace(/;\s*Domain=[^;]*/gi, '')
            .replace(/;\s*Secure/gi, '')
            .replace(/;\s*SameSite=[^;]*/gi, '; SameSite=Lax'),
        );
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': laravelProxy(),
      '/sanctum': laravelProxy(),
      '/login': laravelProxy(),
      '/logout': laravelProxy(),
    },
  },
});
