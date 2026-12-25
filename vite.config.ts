import { defineConfig } from 'vite';

// base relative : le build fonctionnera aussi sous un sous-chemin (GitHub Pages).
export default defineConfig({
  base: './',
  build: { target: 'es2022' },
});
