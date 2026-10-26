// Floating widget (inject / extract menu, toasts, confirm overlay), rendered in a
// shadow root.

function safeSendMessage(message, callback) {
  if (!chrome.runtime || !chrome.runtime.id) {
    showFloatingToast('Extension reloaded. Refresh the page to keep using ContextOS.', 'error');
    return;
  }
  try {
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) {
        if (callback) callback({ success: false, error: chrome.runtime.lastError.message });
        return;
      }
      if (callback) callback(response);
    });
  } catch (err) {
    showFloatingToast('Extension reloaded. Refresh the page to keep using ContextOS.', 'error');
  }
}

// ── Widget placement / visibility settings (set from the popup or the menu) ──
const WIDGET_SIDE_KEY = 'contextos_widget_side';
const HIDDEN_PLATFORMS_KEY = 'contextos_hidden_platforms';
let widgetSide = 'right';

function applyWidgetSettings({ side, hiddenPlatforms }) {
  const host = document.getElementById('contextos-root');
  if (hiddenPlatforms !== undefined && host) {
    host.toggleAttribute('data-hidden', (hiddenPlatforms || []).includes(detectPlatform()));
  }
  if (side !== undefined) {
    widgetSide = side === 'left' ? 'left' : 'right';
    const near = widgetSide;
    const far = widgetSide === 'left' ? 'right' : 'left';
    ['contextos-floating-ui', 'contextos-archive-suggestion'].forEach(id => {
      const el = uiEl(id);
      if (!el) return;
      el.style[near] = '24px';
      el.style[far] = 'auto';
    });
    const container = uiEl('contextos-floating-ui');
    if (container) container.style.alignItems = widgetSide === 'left' ? 'flex-start' : 'flex-end';
    const tooltip = uiEl('contextos-token-tooltip');
    if (tooltip) {
      tooltip.style[near] = '0';
      tooltip.style[far] = 'auto';
    }
  }
}

function getFloatingMenu() {
  return uiRoot?.querySelector('#contextos-floating-ui > div') || null;
}

function closeFloatingMenu({ returnFocus = false } = {}) {
  const menu = getFloatingMenu();
  const toggle = uiEl('contextos-floating-toggle');
  if (menu) menu.style.display = 'none';
  if (toggle) {
    toggle.setAttribute('aria-expanded', 'false');
    if (returnFocus) toggle.focus();
  }
}

function openFloatingMenu(tab = 'inject') {
  const menu = getFloatingMenu();
  const toggle = uiEl('contextos-floating-toggle');
  if (!menu) return;
  const tooltip = uiEl('contextos-token-tooltip');
  if (tooltip) tooltip.style.opacity = '0';
  menu.style.display = 'block';
  if (toggle) toggle.setAttribute('aria-expanded', 'true');
  renderFloatingMenu(menu, tab);
}

// The widget lives in a shadow root so host-page CSS can't restyle it, its
// class names can't leak into the page, and its own DOM churn (timers,
// tooltips, toasts) doesn't trigger the page MutationObserver below.
let uiRoot = null;

function getUIRoot() {
  if (uiRoot) return uiRoot;
  let host = document.getElementById('contextos-root');
  // A widget left by an earlier copy of the extension (reloaded without
  // refreshing the tab) can't work anymore; replace it.
  if (host && host.dataset.owner !== CONTEXTOS_INSTANCE) {
    host.remove();
    host = null;
  }
  if (!host) {
    // Custom tag so generic page rules (div {...}) don't match the host
    host = document.createElement('contextos-root');
    host.id = 'contextos-root';
    host.dataset.owner = CONTEXTOS_INSTANCE;
    document.body.appendChild(host);
  }
  uiRoot = host.shadowRoot || host.attachShadow({ mode: 'open' });
  applyContextOSStyles(uiRoot);
  return uiRoot;
}

function uiEl(id) {
  return uiRoot ? uiRoot.getElementById(id) : null;
}

// @font-face is ignored inside shadow roots, so the bundled fonts are
// registered on the document under ContextOS-specific family names that
// can't collide with the host page's own fonts.
function registerContextOSFonts() {
  if (!document.fonts || !chrome.runtime.getURL) return;
  const faces = [
    ['ContextOS Inter', 'fonts/inter-latin.woff2', { weight: '300 600' }],
    ['ContextOS Playfair', 'fonts/playfair-latin.woff2', { weight: '400 600' }],
    ['ContextOS Playfair', 'fonts/playfair-italic-latin.woff2', { weight: '400', style: 'italic' }]
  ];
  faces.forEach(([family, file, descriptors]) => {
    const face = new FontFace(family, `url(${chrome.runtime.getURL(file)}) format('woff2')`, descriptors);
    document.fonts.add(face);
    face.load().catch(() => {}); // system fonts in the stack take over
  });
}

function applyContextOSStyles(root) {
  if (root.getElementById('contextos-styles')) return;
  registerContextOSFonts();
  const style = document.createElement('style');
  style.id = 'contextos-styles';
  style.textContent = `
    /* Page rules that match the host beat normal :host rules, and inherited
       properties would leak into the widget; !important :host rules win over
       the page, so inherited defaults and theme variables are pinned here. */
    :host {
      all: initial;
      font-family: 'ContextOS Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
      font-size: 14px !important;
      font-weight: 400 !important;
      font-style: normal !important;
      line-height: normal !important;
      letter-spacing: normal !important;
      text-transform: none !important;
      text-align: left !important;
      color: #f5f5f5 !important;
      visibility: visible !important;
      direction: ltr !important;
      --bg: #050505 !important;
      --bg-card: #0a0a0a !important;
      --bg-hover: #171717 !important;
      --text-main: #f5f5f5 !important;
      --text-muted: #737373 !important;
      --border: #262626 !important;
      --danger: #ef4444 !important;
      --warning: #f59e0b !important;
    }
    :host([data-theme="light"]) {
      color: #171717 !important;
      --bg: #fafafa !important;
      --bg-card: #ffffff !important;
      --bg-hover: #f0f0f0 !important;
      --text-main: #171717 !important;
      --text-muted: #737373 !important;
      --border: #e5e5e5 !important;
      --warning: #d97706 !important;
    }
    :host([data-hidden]) {
      display: none !important;
    }
    * {
      box-sizing: border-box;
    }
    *::-webkit-scrollbar { width: 4px; }
    *::-webkit-scrollbar-track { background: transparent; }
    *::-webkit-scrollbar-thumb { background: var(--border); }
    @keyframes contextos-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes contexts-fade-in {
      from { opacity: 0; transform: scale(0.96); }
      to { opacity: 0.98; transform: scale(1); }
    }
  `;
  root.appendChild(style);
}

function setUITheme(isLight) {
  const host = document.getElementById('contextos-root');
  if (host) host.dataset.theme = isLight ? 'light' : 'dark';
  const container = uiEl('contextos-floating-ui');
  if (container) container.classList.toggle('light', isLight);
  const logoImg = uiEl('contextos-floating-logo');
  if (logoImg && chrome.runtime.getURL) {
    logoImg.src = chrome.runtime.getURL(isLight ? 'icons/logo-light.png' : 'icons/logo.png');
  }
}

function injectFloatingUI() {
  // The popup can inject this script into any tab via activeTab; only show
  // the widget on supported chat sites.
  if (!detectPlatform()) return;
  const root = getUIRoot();
  if (uiEl('contextos-floating-ui')) return;

  const container = document.createElement('div');
  container.id = 'contextos-floating-ui';
  container.style.cssText = `
    position: fixed;
    z-index: 999999;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 12px;
    font-family: 'ContextOS Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    bottom: 24px;
    right: 24px;
  `;

  const logoImg = document.createElement('img');
  logoImg.id = 'contextos-floating-logo';
  logoImg.style.cssText = 'width: 20px; height: 20px; object-fit: contain; transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);';
  logoImg.alt = "ContextOS";
  
  const toggleBtn = document.createElement('button');
  toggleBtn.id = 'contextos-floating-toggle';
  toggleBtn.setAttribute('aria-label', 'ContextOS');
  toggleBtn.setAttribute('aria-haspopup', 'dialog');
  toggleBtn.setAttribute('aria-expanded', 'false');
  toggleBtn.style.cssText = `
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: 50%;
    cursor: pointer;
    box-shadow: 0 8px 24px rgba(0,0,0,0.15);
    transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    outline: none;
    padding: 0;
  `;
  toggleBtn.appendChild(logoImg);
  
  toggleBtn.onmouseover = () => {
    toggleBtn.style.background = 'var(--bg-hover)';
    toggleBtn.style.transform = 'scale(1.06)';
    toggleBtn.style.borderColor = 'var(--text-main)';
    logoImg.style.transform = 'rotate(15deg)';
  };
  toggleBtn.onmouseout = () => {
    toggleBtn.style.background = 'var(--bg-card)';
    toggleBtn.style.transform = 'scale(1)';
    toggleBtn.style.borderColor = 'var(--border)';
    logoImg.style.transform = 'rotate(0deg)';
  };
  toggleBtn.onmousedown = () => {
    toggleBtn.style.transform = 'scale(0.94)';
  };
  toggleBtn.onmouseup = () => {
    toggleBtn.style.transform = 'scale(1.06)';
  };
  
  const menu = document.createElement('div');
  menu.setAttribute('role', 'dialog');
  menu.setAttribute('aria-label', 'ContextOS');
  menu.style.cssText = `
    display: none;
    background: var(--bg);
    color: var(--text-main);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0;
    width: 320px;
    max-height: min(520px, calc(100vh - 110px));
    overflow-y: auto;
    box-shadow: 0 20px 40px rgba(0,0,0,0.5);
  `;
  
  toggleBtn.onclick = () => {
    if (teardownIfOrphaned()) return;
    if (menu.style.display === 'none') {
      openFloatingMenu('inject');
    } else {
      closeFloatingMenu();
    }
  };

  document.addEventListener('click', (event) => {
    if (menu.style.display !== 'block') return;
    const path = event.composedPath();
    if (!path.includes(menu) && !path.includes(toggleBtn)) {
      closeFloatingMenu();
    }
  }, { signal: contextosListeners.signal });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menu.style.display === 'block') {
      closeFloatingMenu({ returnFocus: true });
    }
  }, { signal: contextosListeners.signal });

  container.appendChild(menu);
  
  // Progress Ring & Tooltip Wrapper
  const wrapper = document.createElement('div');
  wrapper.id = 'contextos-floating-toggle-wrapper';
  wrapper.style.cssText = `
    position: relative;
    width: 52px;
    height: 52px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
  `;

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("width", "52");
  svg.setAttribute("height", "52");
  svg.style.cssText = `
    position: absolute;
    transform: rotate(-90deg);
    pointer-events: none;
    overflow: visible;
    top: 0;
    left: 0;
  `;
  
  const trackCircle = document.createElementNS(svgNS, "circle");
  trackCircle.setAttribute("cx", "26");
  trackCircle.setAttribute("cy", "26");
  trackCircle.setAttribute("r", "23.5");
  trackCircle.setAttribute("stroke", "var(--border)");
  trackCircle.setAttribute("stroke-width", "2.5");
  trackCircle.setAttribute("fill", "none");
  trackCircle.setAttribute("opacity", "0.2");
  
  const progressCircle = document.createElementNS(svgNS, "circle");
  progressCircle.id = 'contextos-progress-ring-fill';
  progressCircle.setAttribute("cx", "26");
  progressCircle.setAttribute("cy", "26");
  progressCircle.setAttribute("r", "23.5");
  progressCircle.setAttribute("stroke", "#10b981");
  progressCircle.setAttribute("stroke-width", "2.5");
  progressCircle.setAttribute("fill", "none");
  progressCircle.setAttribute("stroke-dasharray", "147.65");
  progressCircle.setAttribute("stroke-dashoffset", "147.65");
  progressCircle.setAttribute("stroke-linecap", "round");
  progressCircle.style.cssText = "transition: stroke-dashoffset 0.35s ease, stroke 0.35s ease;";
  
  svg.appendChild(trackCircle);
  svg.appendChild(progressCircle);
  
  const tooltip = document.createElement('div');
  tooltip.id = 'contextos-token-tooltip';
  tooltip.style.cssText = `
    position: absolute;
    bottom: 60px;
    right: 0;
    background: var(--bg-card);
    color: var(--text-main);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 6px 10px;
    font-size: 11px;
    white-space: nowrap;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.2s, transform 0.2s;
    transform: translateY(5px);
    z-index: 100000;
  `;
  
  wrapper.appendChild(svg);
  wrapper.appendChild(toggleBtn);
  wrapper.appendChild(tooltip);
  
  wrapper.onmouseover = () => {
    if (menu.style.display === 'block') return;
    tooltip.style.opacity = '1';
    tooltip.style.transform = 'translateY(0)';
  };
  wrapper.onmouseout = () => {
    tooltip.style.opacity = '0';
    tooltip.style.transform = 'translateY(5px)';
  };

  container.appendChild(wrapper);
  root.appendChild(container);

  // After mounting, so the logo/container lookups in setUITheme resolve
  chrome.storage.local.get(['contextos_theme', WIDGET_SIDE_KEY, HIDDEN_PLATFORMS_KEY], (result) => {
    setUITheme(result.contextos_theme === 'light');
    applyWidgetSettings({ side: result[WIDGET_SIDE_KEY], hiddenPlatforms: result[HIDDEN_PLATFORMS_KEY] || [] });
  });

  // Initialize features
  setTimeout(() => {
    updateTokenTracking();
    startMessageObserver();
    setupInputListener();
    setupBridgeListener();
  }, 1000);
}

function renderFloatingMenu(menu, activeTab) {
  // Build tab bar
  const tabBar = document.createElement('div');
  tabBar.setAttribute('role', 'tablist');
  tabBar.style.cssText = `
    display: flex;
    border-bottom: 1px solid var(--border);
    position: sticky;
    top: 0;
    background: var(--bg);
    z-index: 10;
  `;

  const tabs = [
    { id: 'inject', label: 'Inject', icon: '<svg style="width:12px;height:12px;margin-right:6px;vertical-align:middle;flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>' },
    { id: 'extract', label: 'Extract', icon: '<svg style="width:12px;height:12px;margin-right:6px;vertical-align:middle;flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>' }
  ];

  tabs.forEach(tab => {
    const tabBtn = document.createElement('button');
    tabBtn.innerHTML = tab.icon + tab.label;
    const isActive = tab.id === activeTab;
    tabBtn.setAttribute('role', 'tab');
    tabBtn.setAttribute('aria-selected', String(isActive));
    tabBtn.style.cssText = `
      flex: 1;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      gap: 6px;
      background: transparent;
      border: none;
      color: ${isActive ? 'var(--text-main)' : 'var(--text-muted)'};
      font-family: inherit;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 1px;
      padding: 14px 12px;
      cursor: pointer;
      font-weight: 500;
      transition: color 0.2s;
      border-bottom: 2px solid ${isActive ? 'var(--text-main)' : 'transparent'};
      outline: none !important;
      box-sizing: border-box !important;
    `;
    tabBtn.onmouseover = () => { if (tab.id !== activeTab) tabBtn.style.color = 'var(--text-main)'; };
    tabBtn.onmouseout = () => { if (tab.id !== activeTab) tabBtn.style.color = 'var(--text-muted)'; };
    tabBtn.onclick = () => renderFloatingMenu(menu, tab.id);
    tabBar.appendChild(tabBtn);
  });

  menu.innerHTML = '';
  menu.appendChild(tabBar);

  const content = document.createElement('div');
  content.style.cssText = 'padding: 20px;';
  menu.appendChild(content);

  if (activeTab === 'inject') {
    loadFloatingContexts(content);
  } else {
    loadFloatingExtraction(content);
  }

  const footer = document.createElement('div');
  footer.style.cssText = 'display:flex; justify-content:flex-end; padding:0 20px 12px;';
  const hideBtn = document.createElement('button');
  hideBtn.textContent = 'Hide on this site';
  hideBtn.style.cssText = 'background:transparent; border:none; color:var(--text-muted); font-family:inherit; font-size:10px; cursor:pointer; text-decoration:underline; padding:0;';
  hideBtn.onclick = () => {
    const platform = detectPlatform();
    chrome.storage.local.get([HIDDEN_PLATFORMS_KEY], (r) => {
      const list = r[HIDDEN_PLATFORMS_KEY] || [];
      if (!list.includes(platform)) list.push(platform);
      chrome.storage.local.set({ [HIDDEN_PLATFORMS_KEY]: list });
    });
  };
  footer.appendChild(hideBtn);
  menu.appendChild(footer);
  
  if (detectPlatform() === 'claude') {
    updateClaudeUsageUI();
  }
}

function loadFloatingContexts(container) {
  container.innerHTML = '<div style="color:var(--text-main); font-size:11px; text-align:center; text-transform:uppercase; letter-spacing:1px;">Loading...</div>';
  
  if (!chrome.storage || !chrome.storage.local) {
    container.innerHTML = '<div style="color:var(--text-muted); font-size:11px; text-align:center; text-transform:uppercase; letter-spacing:1px;">Extension reloaded. Please refresh the page.</div>';
    return;
  }

  try {
    chrome.storage.local.get(['contextos_capsules', 'skipped_stale_capsules'], (result) => {
      if (chrome.runtime.lastError) {
        container.innerHTML = '<div style="color:var(--text-muted); font-size:11px; text-align:center; text-transform:uppercase; letter-spacing:1px;">Error loading contexts.</div>';
        return;
      }
      
      const capsules = (result && result['contextos_capsules']) || [];
      const skippedStaleCapsules = (result && result['skipped_stale_capsules']) || [];
      
      if (capsules.length === 0) {
        container.innerHTML = '<div style="color:var(--text-muted); font-size:11px; text-align:center; text-transform:uppercase; letter-spacing:1px;">No contexts saved.</div>';
        return;
      }
      
      container.innerHTML = '<div style="color:var(--text-muted); font-size:10px; margin-bottom:12px; font-weight:500; text-transform:uppercase; letter-spacing:1px; border-bottom:1px solid var(--border); padding-bottom:8px;">Select Context to Inject</div>';

      const search = document.createElement('input');
      search.type = 'search';
      search.placeholder = 'Search contexts...';
      search.setAttribute('aria-label', 'Search contexts');
      search.style.cssText = 'width:100%; margin-bottom:12px; padding:8px 10px; background:transparent; color:var(--text-main); border:1px solid var(--border); font-family:inherit; font-size:12px; outline:none;';
      container.appendChild(search);
      const items = [];
      search.oninput = () => {
        const q = search.value.trim().toLowerCase();
        items.forEach(({ el, text }) => { el.style.display = !q || text.includes(q) ? 'block' : 'none'; });
      };

    capsules.sort((a,b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt)).forEach(c => {
      const btn = document.createElement('button');
      btn.dataset.capsule = c.id;
      items.push({ el: btn, text: [c.projectName, c.summary, ...(c.techStack || [])].filter(Boolean).join(' ').toLowerCase() });
      const ageDays = Math.floor((Date.now() - (c.updatedAt || c.createdAt)) / (1000 * 60 * 60 * 24));
      const isStale = ageDays > 30;
      const isSkippedForThisCapsule = skippedStaleCapsules.includes(c.id);
      
      const staleIcon = isStale ? `<svg style="width:14px; height:14px; margin-right:8px; flex-shrink:0; color:var(--warning);" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8v4M12 16h.01M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0z"/></svg>` : '';
      const staleBadge = isStale ? `<span style="font-size: 8px; border: 1px solid var(--warning); color: var(--warning); padding: 1px 5px; text-transform: uppercase; letter-spacing: 0.5px; border-radius: 2px; font-family: 'ContextOS Inter', -apple-system, sans-serif; font-weight: 600; margin-left: 8px; display: inline-block; vertical-align: middle;">Outdated</span>` : '';

      const techPreview = escapeHtml((c.techStack || [])
        .slice(0, 3)
        .map(t => t.length > 35 ? t.slice(0, 35) + '...' : t)
        .join(' / '));

      btn.innerHTML = `
        <div style="font-family:'ContextOS Playfair', 'Georgia', 'Cambria', 'Times New Roman', Times, serif; font-size:15px; color:var(--text-main); margin-bottom:8px; text-align:left; display:flex; align-items:center; justify-content:flex-start; flex-wrap:wrap; gap:4px;">
          ${staleIcon} ${escapeHtml(c.projectName || 'Unnamed Archive')} ${staleBadge}
        </div>
        <div style="font-size:10px; color:var(--text-muted); text-align:left; text-transform:uppercase; letter-spacing:0.5px;">${techPreview || 'No tech stack'}</div>
      `;
      btn.style.cssText = `
        display: block;
        width: 100%;
        background: transparent;
        border: 1px solid var(--border);
        border-radius: 0;
        padding: 16px;
        margin-bottom: 12px;
        cursor: pointer;
        transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        box-sizing: border-box !important;
        text-align: left !important;
        outline: none !important;
      `;
      btn.onmouseover = () => { btn.style.background = 'var(--bg-hover)'; };
      btn.onmouseout = () => { btn.style.background = 'transparent'; };
      
      btn.onclick = () => {
        const menuEl = getFloatingMenu();
        if (isStale && !isSkippedForThisCapsule) {
          if (menuEl) {
            showFloatingConfirm(
              menuEl,
              'This context is over 30 days old and might contain outdated decisions. Inject anyway?',
              (skipChecked) => {
                if (skipChecked && c.id) {
                  chrome.storage.local.get(['skipped_stale_capsules'], (r) => {
                    const list = r.skipped_stale_capsules || [];
                    if (!list.includes(c.id)) {
                      list.push(c.id);
                      chrome.storage.local.set({ skipped_stale_capsules: list });
                    }
                  });
                }
                injectCapsuleFromWidget(c, btn);
              }
            );
          }
        } else {
          injectCapsuleFromWidget(c, btn);
        }
      };
      container.appendChild(btn);
    });
  });
  } catch (err) {
    container.innerHTML = '<div style="color:var(--text-muted); font-size:11px; text-align:center; text-transform:uppercase; letter-spacing:1px;">Error loading contexts.</div>';
  }
}

// Shows progress on the clicked library item (and disables the others);
// returns a function that restores the list.
function setInjectItemState(item, state, name) {
  if (!item) return () => {};
  const list = [...item.parentElement.querySelectorAll('button')].filter(b => b !== item && b.dataset.capsule);
  if (!item.dataset.idleHtml) item.dataset.idleHtml = item.innerHTML;
  const spinner = '<span style="width:12px;height:12px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;display:inline-block;animation:contextos-spin 0.8s linear infinite;flex-shrink:0;"></span>';
  const check = '<svg style="width:14px;height:14px;color:#10b981;flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>';
  const row = (icon, text) => `<div style="display:flex;align-items:center;gap:10px;font-size:12px;color:var(--text-main);min-height:38px;">${icon}<span>${text}</span></div>`;

  item.disabled = true;
  item.setAttribute('aria-busy', String(state === 'busy'));
  list.forEach(b => { b.disabled = true; b.style.opacity = '0.4'; });
  item.innerHTML = state === 'busy'
    ? row(spinner, `Injecting “${escapeHtml(name)}”…`)
    : row(check, 'Injected into the chat box');

  return () => {
    item.disabled = false;
    item.removeAttribute('aria-busy');
    item.innerHTML = item.dataset.idleHtml;
    delete item.dataset.idleHtml;
    list.forEach(b => { b.disabled = false; b.style.opacity = ''; });
  };
}

async function injectCapsuleFromWidget(capsule, item) {
  const name = capsule.projectName || 'context';
  const restore = setInjectItemState(item, 'busy', name);
  let result;
  try {
    const text = formatCapsuleForInject(capsule, await getInjectSections());
    // Let the busy state paint before the editor work
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
    result = await injectText(text);
  } catch (err) {
    result = { success: false, error: err.message };
  }

  if (result && result.success) {
    setInjectItemState(item, 'done', name);
    showFloatingToast('Context injected. Review it, then send.');
    setTimeout(() => {
      closeFloatingMenu();
      restore();
    }, 900);
  } else {
    restore();
    showFloatingToast((result && result.error) || 'Failed to inject context', 'error');
  }
}

function loadFloatingExtraction(container) {
  const platform = detectPlatform();
  
  if (!platform) {
    container.innerHTML = `
      <div style="text-align:center; padding:20px 0;">
        <svg style="width:24px; height:24px; color:var(--text-muted); margin-bottom:12px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        <div style="color:var(--text-muted); font-size:11px; text-transform:uppercase; letter-spacing:1px;">Unsupported platform</div>
        <div style="color:var(--text-muted); font-size:10px; margin-top:8px;">Navigate to a supported AI chat to extract.</div>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div style="color:var(--text-muted); font-size:10px; margin-bottom:16px; font-weight:500; text-transform:uppercase; letter-spacing:1px; border-bottom:1px solid var(--border); padding-bottom:8px;">
      Extract from ${platform.charAt(0).toUpperCase() + platform.slice(1)}
    </div>
    <div style="color:var(--text-muted); font-size:11px; margin-bottom:16px; line-height:1.5;">
      Extract context from the current conversation and save it to your library.
    </div>
  `;

  // Standard extract button
  const btnStandard = document.createElement('button');
  btnStandard.innerHTML = `
    <svg style="width:14px; height:14px; vertical-align:middle; margin-right:8px; flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
    Extract Standard
  `;
  btnStandard.style.cssText = `
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 100%;
    background: var(--text-main);
    color: var(--bg-card);
    border: none;
    border-radius: 6px;
    padding: 14px 16px;
    cursor: pointer;
    font-family: inherit;
    font-weight: 500;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 10px;
    transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    box-sizing: border-box !important;
    outline: none !important;
  `;
  btnStandard.onmouseover = () => { btnStandard.style.opacity = '0.9'; };
  btnStandard.onmouseout = () => { btnStandard.style.opacity = '1'; };
  btnStandard.onclick = () => runFloatingExtraction(container, 'normal');

  // Deep extract button
  const btnDeep = document.createElement('button');
  btnDeep.innerHTML = `
    <svg style="width:14px; height:14px; vertical-align:middle; margin-right:8px; flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
    Extract Deep Detail
  `;
  btnDeep.style.cssText = `
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 100%;
    background: transparent;
    color: var(--text-main);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 14px 16px;
    cursor: pointer;
    font-family: inherit;
    font-weight: 500;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 1px;
    transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    box-sizing: border-box !important;
    outline: none !important;
  `;
  btnDeep.onmouseover = () => { btnDeep.style.background = 'var(--bg-hover)'; };
  btnDeep.onmouseout = () => { btnDeep.style.background = 'transparent'; };
  btnDeep.onclick = () => runFloatingExtraction(container, 'deep');

  container.appendChild(btnStandard);
  container.appendChild(btnDeep);
}

async function runFloatingExtraction(container, mode) {
  // Show loading state
  container.innerHTML = `
    <div role="status" aria-live="polite" style="text-align:center; padding:24px 0 12px;">
      <div style="
        width: 28px; height: 28px; margin: 0 auto 16px;
        border: 2px solid var(--border);
        border-top: 2px solid var(--text-main);
        border-radius: 50%;
        animation: contextos-spin 0.8s linear infinite;
      "></div>
      <div style="color:var(--text-main); font-size:11px; text-transform:uppercase; letter-spacing:1px;">${mode === 'deep' ? 'Deep extraction' : 'Extracting context'}</div>
      <div id="contextos-loading-step" style="color:var(--text-muted); font-size:11px; margin-top:8px;">Reading the conversation…</div>
      <div id="contextos-loading-elapsed" style="color:var(--text-muted); font-size:10px; margin-top:6px; min-height:14px; font-variant-numeric:tabular-nums;"></div>
      <div style="color:var(--text-muted); font-size:10px; margin-top:10px; opacity:0.8;">Long chats are processed in parts and can take a minute or two.</div>
    </div>
  `;
  const started = Date.now();
  const timer = setInterval(() => {
    const el = uiEl('contextos-loading-elapsed');
    if (!el || !container.contains(el)) return clearInterval(timer);
    const seconds = Math.floor((Date.now() - started) / 1000);
    el.textContent = seconds >= 2 ? `${seconds}s elapsed` : '';
  }, 1000);

  // Extract chat messages
  const chatResult = await extractChatFull();
  
  if (chatResult.error || !chatResult.messages || chatResult.messages.length === 0) {
    showFloatingExtractionError(container, chatResult.error || 'Could not read the chat. Make sure you have an active conversation.', mode);
    return;
  }

  const step = uiEl('contextos-loading-step');
  const count = chatResult.messages.length;
  if (step) step.textContent = `Analyzing ${count} message${count === 1 ? '' : 's'}…`;

  // Send to background for AI processing
  safeSendMessage({
    action: 'extractContext',
    messages: chatResult.messages,
    chatTitle: chatResult.chatTitle,
    mode: mode
  }, (response) => {
    if (!response || !response.success) {
      showFloatingExtractionError(container, response?.error || 'Extraction failed. Please try again.', mode);
      return;
    }
    const name = response.data.projectName;
    if (!name || name === 'null' || name === 'Unknown') {
      response.data.projectName = chatResult.chatTitle || 'Unnamed Archive';
    }
    showFloatingExtractionResult(container, response.data, detectPlatform(), mode, response.usage);
  });
}

function showFloatingExtractionError(container, message, mode) {
  container.innerHTML = `
    <div style="text-align:center; padding:16px 0;">
      <svg style="width:24px; height:24px; color:var(--danger); margin-bottom:12px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
      </svg>
      <div style="color:var(--danger); font-size:11px; margin-bottom:16px; line-height:1.5;">${escapeHtml(message)}</div>
    </div>
  `;

  const btnRetry = document.createElement('button');
  btnRetry.textContent = 'Try Again';
  btnRetry.style.cssText = `
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 100%;
    background: transparent;
    color: var(--text-main);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 12px 16px;
    cursor: pointer;
    font-family: inherit;
    font-weight: 500;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 8px;
    transition: all 0.2s;
    box-sizing: border-box !important;
    outline: none !important;
  `;
  btnRetry.onmouseover = () => { btnRetry.style.background = 'var(--bg-hover)'; };
  btnRetry.onmouseout = () => { btnRetry.style.background = 'transparent'; };
  btnRetry.onclick = () => runFloatingExtraction(container, mode);

  const btnBack = document.createElement('button');
  btnBack.textContent = '← Back';
  btnBack.style.cssText = `
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 100%;
    background: transparent;
    color: var(--text-muted);
    border: none;
    padding: 8px 16px;
    cursor: pointer;
    font-family: inherit;
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 1px;
    transition: color 0.2s;
    box-sizing: border-box !important;
    outline: none !important;
  `;
  btnBack.onmouseover = () => { btnBack.style.color = 'var(--text-main)'; };
  btnBack.onmouseout = () => { btnBack.style.color = 'var(--text-muted)'; };
  btnBack.onclick = () => loadFloatingExtraction(container);

  container.appendChild(btnRetry);
  container.appendChild(btnBack);
}

function showFloatingExtractionResult(container, data, platform, mode, usage) {
  container.innerHTML = '';

  // Result header
  const header = document.createElement('div');
  header.style.cssText = 'color:var(--text-muted); font-size:10px; margin-bottom:16px; font-weight:500; text-transform:uppercase; letter-spacing:1px; border-bottom:1px solid var(--border); padding-bottom:8px;';
  header.textContent = 'Extraction Complete';
  container.appendChild(header);

  // Editable project name
  const nameRow = document.createElement('label');
  nameRow.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:12px; padding:8px 0; border-bottom:1px solid var(--border);';
  nameRow.innerHTML = '<span style="color:var(--text-muted); font-size:10px; text-transform:uppercase; letter-spacing:0.5px; font-weight:500;">Project</span>';
  const nameInput = document.createElement('input');
  nameInput.id = 'contextos-result-name';
  nameInput.value = data.projectName || '';
  nameInput.style.cssText = 'flex:1; min-width:0; background:transparent; border:none; border-bottom:1px dashed var(--border); color:var(--text-main); font-family:inherit; font-size:11px; text-align:right; outline:none; padding:2px 0;';
  nameInput.oninput = () => { data.projectName = nameInput.value; };
  nameRow.appendChild(nameInput);
  container.appendChild(nameRow);

  // Result preview fields
  const fields = [
    { label: 'Tech Stack', value: escapeHtml((data.techStack || []).join(', ') || 'None detected') },
    { label: 'Goals', value: `${(data.goals || []).length} found` },
    { label: 'Decisions', value: `${(data.decisions || []).length} found` }
  ];
  const usageText = formatUsage(usage);
  if (usageText) fields.push({ label: 'Tokens used', value: escapeHtml(usageText) });

  fields.forEach(f => {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; padding:8px 0; border-bottom:1px solid var(--border);';
    row.innerHTML = `
      <span style="color:var(--text-muted); font-size:10px; text-transform:uppercase; letter-spacing:0.5px; font-weight:500;">${f.label}</span>
      <span style="color:var(--text-main); font-size:11px; text-align:right; max-width:180px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${f.value}</span>
    `;
    container.appendChild(row);
  });

  // Summary
  if (data.summary) {
    const summaryBlock = document.createElement('div');
    summaryBlock.style.cssText = 'margin-top:12px; padding:12px; background:var(--bg-card); border:1px solid var(--border); border-radius:6px;';
    summaryBlock.innerHTML = `
      <div style="color:var(--text-muted); font-size:9px; text-transform:uppercase; letter-spacing:1px; margin-bottom:6px; font-weight:500;">Summary</div>
      <div style="color:var(--text-muted); font-size:11px; line-height:1.5;">${escapeHtml(data.summary)}</div>
    `;
    container.appendChild(summaryBlock);
  }

  // Spacer
  const spacer = document.createElement('div');
  spacer.style.cssText = 'height:16px;';
  container.appendChild(spacer);

  // Save button
  const btnSave = document.createElement('button');
  btnSave.innerHTML = `
    <svg style="width:14px; height:14px; vertical-align:middle; margin-right:8px; flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
    Save to Library
  `;
  btnSave.style.cssText = `
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 100%;
    background: var(--text-main);
    color: var(--bg-card);
    border: none;
    border-radius: 0;
    padding: 14px 16px;
    cursor: pointer;
    font-family: inherit;
    font-weight: 500;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 10px;
    transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    box-sizing: border-box !important;
    outline: none !important;
  `;
  btnSave.onmouseover = () => { btnSave.style.opacity = '0.9'; };
  btnSave.onmouseout = () => { btnSave.style.opacity = '1'; };
  btnSave.onclick = () => saveWith(btnSave, null);

  // replaceId: update that capsule in place (keeping its history) instead
  // of adding a new one
  const saveWith = (button, replaceId) => {
    const label = button.innerHTML;
    button.disabled = true;
    button.style.opacity = '0.5';
    button.innerHTML = 'Saving...';
    safeSendMessage({
      action: 'saveCapsule',
      capsule: { platform: platform, sourceUrl: window.location.href, data: data, replaceId }
    }, (response) => {
      if (response && response.success) {
        showFloatingToast('Context saved to library');
        container.innerHTML = `
          <style>
            @keyframes draw-check {
              100% { stroke-dashoffset: 0; }
            }
            @keyframes fade-in-up {
              0% { opacity: 0; transform: translateY(15px); }
              100% { opacity: 1; transform: translateY(0); }
            }
            .success-container {
              display: flex;
              flex-direction: column;
              align-items: center;
              padding: 4px 0;
              background: radial-gradient(circle at top, rgba(255, 255, 255, 0.03) 0%, transparent 80%);
              border-radius: 0;
              animation: fade-in-up 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
              box-sizing: border-box;
            }
            .success-icon-wrapper {
              position: relative;
              display: flex;
              align-items: center;
              justify-content: center;
              width: 40px;
              height: 40px;
              border-radius: 0;
              background: transparent;
              border: 1px solid var(--border);
              margin-bottom: 12px;
            }
            .success-circle-svg {
              width: 24px;
              height: 24px;
            }
            .success-circle-svg polyline {
              stroke-dasharray: 50;
              stroke-dashoffset: 50;
              stroke: var(--text-main);
              stroke-width: 1.5;
              fill: none;
              stroke-linecap: round;
              stroke-linejoin: round;
              animation: draw-check 0.5s 0.2s cubic-bezier(0.4, 0, 0.2, 1) forwards;
            }
            .success-title {
              font-family: 'ContextOS Inter', sans-serif;
              font-weight: 600;
              font-size: 11px;
              color: var(--text-muted);
              text-transform: uppercase;
              letter-spacing: 2px;
              margin-bottom: 8px;
              opacity: 0;
              animation: fade-in-up 0.5s 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
            }
            .success-subtitle {
              font-family: 'ContextOS Playfair', 'Georgia', serif;
              font-style: italic;
              font-size: 18px;
              color: var(--text-main);
              margin-bottom: 16px;
              text-align: center;
              opacity: 0;
              animation: fade-in-up 0.5s 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
            }
            .capsule-card {
              width: 100%;
              background: rgba(255, 255, 255, 0.015);
              border: 1px solid var(--border);
              border-radius: 0;
              padding: 16px;
              margin-bottom: 16px;
              box-sizing: border-box;
              opacity: 0;
              animation: fade-in-up 0.5s 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
              text-align: left;
            }
            .capsule-header {
              font-size: 10px;
              font-weight: 500;
              color: var(--text-muted);
              text-transform: uppercase;
              letter-spacing: 0.5px;
              margin-bottom: 12px;
              display: flex;
              align-items: center;
              justify-content: space-between;
            }
            .capsule-title {
              font-size: 13px;
              font-weight: 500;
              color: var(--text-main);
              margin-bottom: 12px;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            }
            .capsule-badge {
              font-size: 9px;
              font-weight: 600;
              color: var(--text-main);
              background: transparent;
              border: 1px solid var(--text-main);
              padding: 2px 6px;
              border-radius: 0;
              text-transform: uppercase;
              letter-spacing: 0.5px;
            }
            .capsule-divider {
              height: 1px;
              background: var(--border);
              margin: 12px 0;
            }
            .capsule-details {
              display: flex;
              flex-direction: column;
              gap: 8px;
            }
            .detail-row {
              display: flex;
              justify-content: space-between;
              font-size: 11px;
            }
            .detail-label {
              color: var(--text-muted);
            }
            .detail-value {
              color: var(--text-main);
              font-weight: 500;
              max-width: 140px;
              overflow: hidden;
              text-overflow: ellipsis;
              white-space: nowrap;
            }
            .success-actions {
              width: 100%;
              display: flex;
              flex-direction: column;
              gap: 10px;
              opacity: 0;
              animation: fade-in-up 0.5s 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
            }
            .success-btn-primary {
              width: 100%;
              background: var(--text-main);
              color: var(--bg-card);
              border: none;
              border-radius: 0;
              padding: 13px 16px;
              font-size: 11px;
              font-weight: 600;
              text-transform: uppercase;
              letter-spacing: 1px;
              cursor: pointer;
              transition: all 0.2s ease;
              box-sizing: border-box;
              text-align: center;
              font-family: inherit;
            }
            .success-btn-primary:hover {
              opacity: 0.9;
              transform: translateY(-0.5px);
            }
            .success-btn-secondary {
              width: 100%;
              background: transparent;
              color: var(--text-muted);
              border: 1px solid var(--border);
              border-radius: 0;
              padding: 12px 16px;
              font-size: 11px;
              font-weight: 500;
              text-transform: uppercase;
              letter-spacing: 1px;
              cursor: pointer;
              transition: all 0.2s ease;
              box-sizing: border-box;
              text-align: center;
              font-family: inherit;
            }
            .success-btn-secondary:hover {
              color: var(--text-main);
              background: var(--bg-hover);
              border-color: var(--text-main);
            }
          </style>
          <div class="success-container">
            <div class="success-icon-wrapper">
              <svg class="success-circle-svg" viewBox="0 0 24 24" fill="none">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
            </div>
            <div class="success-title">Stored in Archive</div>
            <div class="success-subtitle">Context Saved</div>
            
            <div class="capsule-card">
              <div class="capsule-header">
                <span>Capsule Details</span>
                <span class="capsule-badge">SAVED</span>
              </div>
              <div class="capsule-title">${escapeHtml(data.projectName || 'Unnamed Context')}</div>
              <div class="capsule-divider"></div>
              <div class="capsule-details">
                <div class="detail-row">
                  <span class="detail-label">Tech Stack</span>
                  <span class="detail-value">${escapeHtml((data.techStack || []).join(', ') || 'General')}</span>
                </div>
                <div class="detail-row">
                  <span class="detail-label">Key Goals</span>
                  <span class="detail-value">${(data.goals || []).length} items extracted</span>
                </div>
                <div class="detail-row">
                  <span class="detail-label">Platform</span>
                  <span class="detail-value" style="text-transform: capitalize;">${platform}</span>
                </div>
              </div>
            </div>
            
            <div class="success-actions">
              <button class="success-btn-primary" id="success-view-library">View Library</button>
              <button class="success-btn-secondary" id="success-close">Dismiss</button>
            </div>
          </div>
        `;

        container.parentElement.scrollTop = 0;

        // Attach action handlers
        const btnViewLibrary = container.querySelector('#success-view-library');
        if (btnViewLibrary) {
          btnViewLibrary.onclick = () => {
            renderFloatingMenu(container.parentElement, 'inject');
          };
        }

        const btnDismiss = container.querySelector('#success-close');
        if (btnDismiss) {
          btnDismiss.onclick = () => closeFloatingMenu();
        }
      } else {
        button.disabled = false;
        button.style.opacity = '1';
        button.innerHTML = label;
        showFloatingToast('Failed to save context: ' + (response?.error || 'unknown error'), 'error');
      }
    });
  };

  // Re-extract button
  const btnReextract = document.createElement('button');
  btnReextract.textContent = 'Re-extract';
  btnReextract.style.cssText = `
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 100%;
    background: transparent;
    color: var(--text-main);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 12px 16px;
    cursor: pointer;
    font-family: inherit;
    font-weight: 500;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 8px;
    transition: all 0.2s;
    box-sizing: border-box !important;
    outline: none !important;
  `;
  btnReextract.onmouseover = () => { btnReextract.style.background = 'var(--bg-hover)'; };
  btnReextract.onmouseout = () => { btnReextract.style.background = 'transparent'; };
  btnReextract.onclick = () => runFloatingExtraction(container, mode);

  container.appendChild(btnSave);
  container.appendChild(btnReextract);

  // Same chat saved before: offer to update that capsule instead
  chrome.storage.local.get(['contextos_capsules'], (r) => {
    const existing = findCapsuleForUrl(r.contextos_capsules || [], window.location.href);
    if (!existing || !btnSave.isConnected) return;
    const btnUpdate = btnSave.cloneNode(false);
    btnUpdate.style.cssText = btnSave.style.cssText;
    btnUpdate.textContent = `Update "${existing.projectName || 'saved context'}"`;
    btnUpdate.onclick = () => saveWith(btnUpdate, existing.id);
    btnSave.innerHTML = 'Save as New';
    btnSave.style.background = 'transparent';
    btnSave.style.color = 'var(--text-main)';
    btnSave.style.border = '1px solid var(--border)';
    container.insertBefore(btnUpdate, btnSave);
  });
}

function showFloatingConfirm(menu, message, onConfirm, onCancel) {
  const overlay = document.createElement('div');
  overlay.id = 'contextos-confirm-overlay';
  overlay.style.cssText = `
    position: absolute;
    inset: 0;
    background: var(--bg);
    opacity: 0.98;
    z-index: 100;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    padding: 24px;
    text-align: center;
    border-radius: 8px;
    box-sizing: border-box;
    animation: contexts-fade-in 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  `;

  overlay.innerHTML = `
    <svg style="width: 28px; height: 28px; color: var(--warning); margin-bottom: 16px; flex-shrink: 0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01"/></svg>
    <div style="font-size: 13px; color: var(--text-main); font-weight: 500; line-height: 1.5; margin-bottom: 16px; font-family: inherit;">
      ${message}
    </div>
    <label style="display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 11px; color: var(--text-muted); cursor: pointer; margin-bottom: 20px; user-select: none;">
      <input type="checkbox" id="contextos-skip-warning" style="cursor: pointer; margin: 0; accent-color: var(--text-main);" />
      <span>Don't show this warning again</span>
    </label>
  `;

  const btnContainer = document.createElement('div');
  btnContainer.style.cssText = 'display: flex; gap: 10px; width: 100%; box-sizing: border-box;';

  const btnConfirm = document.createElement('button');
  btnConfirm.textContent = 'Inject Anyway';
  btnConfirm.style.cssText = `
    flex: 1;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    background: var(--text-main);
    color: var(--bg-card);
    border: none;
    border-radius: 6px;
    padding: 12px 14px;
    cursor: pointer;
    font-family: inherit;
    font-weight: 600;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    transition: opacity 0.2s;
    box-sizing: border-box !important;
    outline: none !important;
  `;
  btnConfirm.onmouseover = () => { btnConfirm.style.opacity = '0.9'; };
  btnConfirm.onmouseout = () => { btnConfirm.style.opacity = '1'; };
  btnConfirm.onclick = () => {
    const skipCheckbox = uiEl('contextos-skip-warning');
    const skipChecked = skipCheckbox ? skipCheckbox.checked : false;
    overlay.remove();
    onConfirm(skipChecked);
  };

  const btnCancel = document.createElement('button');
  btnCancel.textContent = 'Cancel';
  btnCancel.style.cssText = `
    flex: 1;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    background: transparent;
    color: var(--text-muted);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 12px 14px;
    cursor: pointer;
    font-family: inherit;
    font-weight: 500;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    transition: all 0.2s;
    box-sizing: border-box !important;
    outline: none !important;
  `;
  btnCancel.onmouseover = () => {
    btnCancel.style.background = 'var(--bg-hover)';
    btnCancel.style.color = 'var(--text-main)';
  };
  btnCancel.onmouseout = () => {
    btnCancel.style.background = 'transparent';
    btnCancel.style.color = 'var(--text-muted)';
  };
  btnCancel.onclick = () => {
    overlay.remove();
    if (onCancel) onCancel();
  };

  btnContainer.appendChild(btnCancel);
  btnContainer.appendChild(btnConfirm);
  overlay.appendChild(btnContainer);
  menu.appendChild(overlay);
}

function showFloatingToast(message, type = 'success') {
  let toastContainer = uiEl('contextos-toast-container');
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.id = 'contextos-toast-container';
    toastContainer.setAttribute('role', 'status');
    toastContainer.setAttribute('aria-live', 'polite');
    toastContainer.style.cssText = `
      position: fixed;
      top: 24px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 9999999;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      pointer-events: none;
    `;
    getUIRoot().appendChild(toastContainer);
  }

  const toast = document.createElement('div');
  toast.style.cssText = `
    background: var(--bg-card, #0a0a0a);
    color: var(--text-main, #f5f5f5);
    border: 1px solid ${type === 'error' ? 'var(--danger, #ef4444)' : 'var(--border, #262626)'};
    border-radius: 6px;
    padding: 12px 18px;
    font-family: 'ContextOS Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 12px;
    font-weight: 500;
    box-shadow: 0 10px 30px rgba(0,0,0,0.3);
    display: flex;
    align-items: center;
    gap: 10px;
    max-width: 320px;
    transform: translateY(20px);
    opacity: 0;
    transition: all 0.35s cubic-bezier(0.16, 1, 0.3, 1);
    pointer-events: none;
  `;

  toast.innerHTML = type === 'error'
    ? `<svg style="width: 14px; height: 14px; color: var(--danger, #ef4444); flex-shrink: 0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`
    : `<svg style="width: 14px; height: 14px; color: #10b981; flex-shrink: 0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;
  const text = document.createElement('span');
  text.textContent = message;
  toast.appendChild(text);

  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.transform = 'translateY(0)';
    toast.style.opacity = '1';
  }, 10);

  setTimeout(() => {
    toast.style.transform = 'translateY(-20px)';
    toast.style.opacity = '0';
    setTimeout(() => {
      toast.remove();
    }, 350);
  }, 2800);
}
