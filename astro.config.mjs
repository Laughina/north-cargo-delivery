import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

// Сайт целиком серверный: страницы и API читают SQLite на каждой просьбе.
export default defineConfig({
  output: 'server',
  security: { allowedDomains: [{ protocol: 'http', hostname: '81.90.24.194', port: '33333' }] },
  adapter: node({ mode: 'standalone' }),
  integrations: [react()],
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover',
  },
  vite: {
    plugins: [tailwindcss()],
    ssr: {
      external: ['@prisma/client'],
    },
  },
});
