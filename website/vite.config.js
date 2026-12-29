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

// Public URL for canonical/Open Graph tags and the sitemap: SITE_URL, else
// the production URL Vercel provides at build time. Without one, the tags
// use relative URLs and no sitemap is written.
const SITE_URL = (process.env.SITE_URL
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')
).replace(/\/$/, '')

const TITLE = "ContextOS: carry a chat's context into a new chat"
const DESCRIPTION = 'Chrome extension that saves the goals, decisions, tech stack and code from your Claude, ChatGPT, Gemini and DeepSeek chats, and injects them into new chats. Free with a Gemini key or a local Ollama model.'
const ROUTES = ['/', '/models', '/privacy']

function seo() {
  const abs = (path) => `${SITE_URL}${path}`
  return {
    name: 'contextos-seo',
    transformIndexHtml() {
      const meta = (attr, key, content) => ({ tag: 'meta', attrs: { [attr]: key, content }, injectTo: 'head' })
      return [
        meta('property', 'og:type', 'website'),
        meta('property', 'og:site_name', 'ContextOS'),
        meta('property', 'og:title', TITLE),
        meta('property', 'og:description', DESCRIPTION),
        meta('property', 'og:image', abs('/og-image.png')),
        meta('property', 'og:image:width', '1200'),
        meta('property', 'og:image:height', '630'),
        meta('property', 'og:image:alt', 'ContextOS: start a new AI chat without explaining everything again. A Claude chat with key lines highlighted onto a saved-context card.'),
        meta('name', 'twitter:card', 'summary_large_image'),
        meta('name', 'twitter:title', TITLE),
        meta('name', 'twitter:description', DESCRIPTION),
        meta('name', 'twitter:image', abs('/og-image.png')),
        ...(SITE_URL ? [
          meta('property', 'og:url', abs('/')),
          { tag: 'link', attrs: { rel: 'canonical', href: abs('/') }, injectTo: 'head' }
        ] : [])
      ]
    },
    generateBundle() {
      const robots = ['User-agent: *', 'Allow: /', ...(SITE_URL ? [`Sitemap: ${abs('/sitemap.xml')}`] : [])].join('\n') + '\n'
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots })
      if (SITE_URL) {
        const urls = ROUTES.map(r => `  <url><loc>${abs(r)}</loc></url>`).join('\n')
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n` })
      }
    }
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    seo()
  ],
  define: {
    __ZIP_SIZE__: JSON.stringify(zipSize())
  },
  // siteInfo.js, PrivacyPage and index.css use files from the repo root
  // (manifest, extension defaults, PRIVACY.md, fonts)
  server: {
    fs: { allow: ['..'] }
  },
})
