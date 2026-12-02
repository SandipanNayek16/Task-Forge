import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    proxy: {
      '/api': 'http://localhost:8000',
    },
  },
  build: {
    rollupOptions: {
      onwarn(warning, defaultHandler) {
        const warningModule = warning.id?.replaceAll('\\', '/') ?? '';
        const isReactRouterClientDirective =
          warning.code === 'MODULE_LEVEL_DIRECTIVE' &&
          warning.message.includes('"use client"') &&
          warningModule.includes('/node_modules/react-router/');

        // The app is a client-only SPA; this React Router RSC marker is not needed in its bundle.
        if (isReactRouterClientDirective) return;
        defaultHandler(warning);
      },
    },
  },
});
