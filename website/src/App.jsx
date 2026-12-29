import { useEffect } from 'react';
import DownloadCta from './DownloadCta.jsx';
import { buttonStyles } from './styles.js';
import { SiteHeader, SiteFooter } from './SiteChrome.jsx';
import HeroDemo from './HeroDemo.jsx';
import ExtensionPreview from './ExtensionPreview.jsx';
import { HowItWorks, OnThePage, Privacy, WhatsNew, FreeKeyGuide, Install, Faq, Feedback } from './Sections.jsx';
import { useTheme } from './theme.js';
import { VERSION, ZIP_SIZE } from './siteInfo.js';

function App() {
  const [theme, toggleTheme] = useTheme();

  // Other pages change the tab title; put it back when returning home
  useEffect(() => { document.title = "ContextOS: carry a chat's context into a new chat"; }, []);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-main)]">
      <a href="#main" className="skip-link">Skip to content</a>
      <SiteHeader theme={theme} onToggle={toggleTheme} />

      <main id="main">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 md:pt-16 pb-16 md:pb-24">
          <h1 className="display text-[42px] sm:text-[60px] lg:text-[80px] max-w-[19ch]">
            Start a new AI chat without explaining everything again.
          </h1>
          <div className="mt-7 grid gap-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <p className="text-[19px] md:text-[21px] leading-[1.5] text-[var(--text-muted)] max-w-[50ch]">
              ContextOS is a Chrome extension. It saves the project, goals and decisions from a long chat on Claude, ChatGPT, Gemini or DeepSeek, and adds them to your next chat on any of them.
            </p>
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <DownloadCta />
                <a href="#install" className={`${buttonStyles.secondary} h-12 px-6 rounded-lg font-semibold inline-flex items-center justify-center`}>
                  How to install
                </a>
              </div>
              <p className="mt-3 text-[15px] text-[var(--text-muted)]">
                Free and open source. Version {VERSION}{ZIP_SIZE ? `, ${ZIP_SIZE}` : ''}. No account.
              </p>
            </div>
          </div>

          <div className="mt-12 md:mt-16">
            <HeroDemo />
          </div>
        </section>

        <HowItWorks />
        <ExtensionPreview theme={theme} />
        <OnThePage />
        <Privacy />
        <FreeKeyGuide />
        <Install />
        <WhatsNew />
        <Faq />
        <Feedback />
      </main>

      <SiteFooter />
    </div>
  );
}

export default App;
