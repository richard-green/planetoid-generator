import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [svelte()],

  server: {
    host: '127.0.0.1',
    // The auto-generate scripts write PNGs here while the server runs; watching them
    // crashes Vite with EBUSY on Windows.
    watch: { ignored: ['**/public/generated/**'] },
  },
})
