import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { localRsvpPlugin } from './scripts/local-rsvp-plugin.mjs'

export default defineConfig(({ command, mode }) => ({
  plugins: [vue(), ...(command === 'serve' && loadEnv(mode, process.cwd(), 'VITE_').VITE_RSVP_API_URL === '/api/rsvp' ? [localRsvpPlugin()] : [])],

  server: {
    host: true,
    port: 1010
  }
}))
