import { svelte } from '@sveltejs/vite-plugin-svelte'
import react from '@vitejs/plugin-react'
import staleTab from 'stale-tab/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), svelte(), staleTab()],
  resolve: { alias: { vue: 'vue/dist/vue.esm-bundler.js' } },
  define: { __VUE_OPTIONS_API__: true, __VUE_PROD_DEVTOOLS__: false, __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false },
  build: { chunkSizeWarningLimit: 4000 },
})
