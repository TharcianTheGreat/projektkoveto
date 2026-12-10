import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' lets the built site run from any sub-path (e.g. GitHub Pages: /projektkoveto/).
export default defineConfig({
  base: './',
  plugins: [react()],
})
