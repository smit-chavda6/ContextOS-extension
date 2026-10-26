import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { existsSync, statSync } from 'fs'

// Size of the packed extension, shown on the site. `npm run build` packs
// the extension first (prebuild), so this reflects the zip being deployed.
function zipSize() {
  const zip = new URL('./public/contextos.zip', import.meta.url)
  if (!existsSync(zip)) return ''
  const kb = statSync(zip).size / 1024
  return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.round(kb)} KB`
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss()
  ],
  define: {
    __ZIP_SIZE__: JSON.stringify(zipSize())
  },
  // siteInfo.js and PrivacyPage import the extension's manifest, defaults
  // and PRIVACY.md from the repo root
  server: {
    fs: { allow: ['..'] }
  },
})
