import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    historyApiFallback: true,
  } as Record<string, unknown>,
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
