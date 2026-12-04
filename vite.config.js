import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Dev-server proxy forwards /api to the Frappe Health server so the browser
// never hits CORS. Set VITE_FRAPPE_URL in .env (e.g. https://health.example.com).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.VITE_FRAPPE_URL

  return {
    plugins: [react()],
    // wellscreen.livebps.com serves dist/ at the domain root. Dev stays at
    // http://localhost:5173/ so the proxy paths stay /api.
    base: '/',
    server: {
      port: 5173,
      proxy: target
        ? {
            '/api': {
              target,
              changeOrigin: true,
              secure: false,
              headers: { 'X-Frappe-Site-Name': 'healthcare.local' },
            },
            '/files': {
              target,
              changeOrigin: true,
              secure: false,
              headers: { 'X-Frappe-Site-Name': 'healthcare.local' },
            },
            '/private/files': {
              target,
              changeOrigin: true,
              secure: false,
              headers: { 'X-Frappe-Site-Name': 'healthcare.local' },
            },
          }
        : undefined,
    },
  }
})
