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
        const isClientOnlyLibraryDirective =
          warning.code === 'MODULE_LEVEL_DIRECTIVE' &&
          warning.message.includes('"use client"') &&
          warningModule.includes('/node_modules/');

        // These client directives target server-component frameworks; TaskForge is a client-only SPA.
        if (isReactRouterClientDirective || isClientOnlyLibraryDirective) return;
        defaultHandler(warning);
      },
    },
  },
});
