import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.svg',
        'favicon.ico',
        'apple-touch-icon-180x180.png',
        'firebase-messaging-handler.js',
      ],
      manifest: {
        name: 'Eisenhower',
        short_name: 'Eisenhower',
        description: 'Organize what matters next across four clear quadrants.',
        theme_color: '#f6f2e9',
        background_color: '#f6f2e9',
        start_url: '/now',
        display: 'standalone',
        shortcuts: [{ name: 'Capture', url: '/?capture=1' }],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png', purpose: 'any' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,wav}'],
        importScripts: ['/firebase-messaging-handler.js'],
        navigateFallbackDenylist: [/^\/__/],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'firebase-auth', test: /node_modules[\\/]@?firebase[\\/]auth/ },
            { name: 'firebase-firestore', test: /node_modules[\\/]@?firebase[\\/]firestore/ },
            { name: 'firebase-core', test: /node_modules[\\/]@?firebase[\\/]/ },
            { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|react-router)[\\/]/ },
          ],
        },
      },
    },
  },
});
