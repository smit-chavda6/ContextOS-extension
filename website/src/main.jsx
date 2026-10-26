import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import './index.css'
import App from './App.jsx'

// Secondary pages load only when opened, keeping the home page smaller
const ModelsPage = lazy(() => import('./ModelsPage.jsx'))
const PrivacyPage = lazy(() => import('./PrivacyPage.jsx'))

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* Respect the visitor's "reduce motion" setting in all animations */}
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
          <Routes>
            <Route path="/" element={<App />} />
            <Route path="/models" element={<ModelsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </MotionConfig>
    <Analytics />
    <SpeedInsights />
  </StrictMode>,
)
