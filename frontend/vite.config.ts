import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    proxy: {
      '/api': 'http://localhost:8000',
    },
  },
  build: {
    // The Three.js core is loaded only when the hero enters view. Its cached vendor
    // chunk is 193 kB gzip; this limit avoids flagging that intentional lazy chunk.
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks: {
          'three-engine': ['three'],
          'react-three': ['@react-three/fiber'],
        },
      },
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
