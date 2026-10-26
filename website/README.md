# ContextOS website

Landing page, model guide (`/models`) and privacy policy (`/privacy`) for the ContextOS Chrome extension. React + Vite + Tailwind, deployed on Vercel.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # packs the extension into public/contextos.zip, then builds
```

Version, download size, supported sites and default models are read from the extension's own files (`../manifest.json`, `../utils/defaults.js`, `public/contextos.zip`) at build time, so the site stays in sync with the extension.

Optional environment variables:

- `VITE_FEEDBACK_ENDPOINT`: a FormSubmit alias URL (`https://formsubmit.co/ajax/<alias>`). When set, the feedback form posts there; otherwise it opens a pre-filled GitHub issue.
- `SITE_URL`: the public site URL (e.g. `https://contextos.example.com`) used for canonical/Open Graph tags and the sitemap. On Vercel, the production URL is used automatically.
