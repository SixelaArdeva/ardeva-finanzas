/* ARDEVA · motion.js — Splash, micro-interacciones y M2–M6 sin MutationObservers */
(function () {
  'use strict';

  if (window.__ardevaMotion) return;
  window.__ardevaMotion = true;

  const reduced = () => document.body.classList.contains('reduced-motion')
    || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ------------------------------------------------------------------
  // 1. SPLASH DE APERTURA
  // ------------------------------------------------------------------
  function startSplash() {
    if (reduced()) return;
    const splash = document.createElement('div');
    splash.id = 'ardeva-splash';
    splash.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background-color:#F2F0EA;transition:opacity 340ms ease';
    if (document.documentElement.classList.contains('dark')) splash.style.backgroundColor = '#0D1014';
    splash.innerHTML = `
      <div style="font-size:3.5rem;font-weight:900;letter-spacing:0.04em;color:#10b981;transform:scale(1.8);">ARDEVA</div>
      <div style="margin-top:14px;font-size:1.4rem;font-weight:700;letter-spacing:0.16em;color:#334155;">FINANZAS</div>
    `;
    document.body.appendChild(splash);
    const mainTitle = document.getElementById('sidebar-brand-mark') || document.getElementById('mobile-brand-mark');
    if (!mainTitle) { splash.remove(); return; }
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const word = splash.querySelector('div:nth-child(2)');
      if (word) word.style.transition = 'opacity 220ms ease, letter-spacing 320ms ease';
      if (word) word.style.opacity = '0';
      if (word) word.style.letterSpacing = '0.4em';
      setTimeout(() => {
        const splashR = splash.getBoundingClientRect();
        const brandR = mainTitle.getBoundingClientRect();
        const dx = brandR.left - splashR.left, dy = brandR.top - splashR.top;
        splash.style.transition = 'transform 520ms cubic-bezier(0.22,1,0.36,1), opacity 380ms ease';
        splash.style.transform = `translate(${dx}px, ${dy}px) scale(0.6)`;
        splash.style.opacity = '0';
        setTimeout(() => splash.remove(), 620);
      }, 260);
    }));
    splash.addEventListener('click', () => splash.remove(), { once: true });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') splash.remove(); }, { once: true });
  }

  // ------------------------------------------------------------------
  // 2. HOOK DE TRANSICIÓN DE TEMA
  // ------------------------------------------------------------------
  function hookThemeTransition() {
    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-action="toggle-theme"]');
      if (!btn) return;
      document.documentElement.classList.add('theme-transitioning');
      setTimeout(() => document.documentElement.classList.remove('theme-transitioning'), 380);
    }, true);
  }

  // ------------------------------------------------------------------
  // API: window.ARDEVA_MOTION
  // ------------------------------------------------------------------
  window.ARDEVA_MOTION = {
    enhanceRoot(root) {
      // Placeholder: si en el futuro se necesita enhance desde motion
    },
    // M6: escaneo al abrir review
    animateImportReview() {
      if (reduced()) return;
      const card = document.getElementById('modal-card');
      if (!card) return;
      card.querySelectorAll('[data-imp-kpi]').forEach((el, i) => {
        el.classList.add('imp-kpi-pop');
        el.style.animationDelay = (i * 70) + 'ms';
        const finalText = el.textContent;
        const numMatch = finalText.replace(/[^\d-]/g, '');
        const target = numMatch ? parseInt(numMatch.replace('-', ''), 10) : NaN;
        const neg = finalText.includes('-$') || /^-/.test(finalText.trim());
        const hasPlus = finalText.trim().startsWith('+');
        const suffix = finalText.includes(' CLP') ? ' CLP' : '';
        if (!isFinite(target)) return;
        const t0 = performance.now(), dur = 480;
        (function drive(now) {
          const p = Math.min(1, (now - t0) / dur);
          const e = 1 - Math.pow(1 - p, 3);
          const v = Math.round(target * e);
          const sign = neg ? '-' : (hasPlus ? '+' : '');
          el.textContent = sign + '$' + v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + suffix;
          if (p < 1) requestAnimationFrame(drive); else el.textContent = finalText;
        })(t0);
      });
      const rows = card.querySelectorAll('#imp-rows-scroll > div, #imp-rows-scroll .rounded-2xl, #imp-rows-scroll article');
      Array.from(rows).slice(0, 14).forEach((el, i) => {
        el.classList.add('anim-row-up');
        el.style.setProperty('--stagger-i', i);
      });
    },
    // M6: escaneo antes de analizar
    impScan(done) {
      const card = document.getElementById('modal-card');
      if (!card || reduced()) { if (done) done(); return; }
      card.style.position = card.style.position || 'relative';
      const ov = document.createElement('div');
      ov.className = 'imp-scan-overlay';
      ov.innerHTML = '<div class="imp-scan-line"></div>';
      card.appendChild(ov);
      setTimeout(() => { ov.remove(); if (done) done(); }, 320);
    },
    // M3: cortinillas de pestaña
    transitionToTab(nextTab, onSwap) {
      if (reduced()) { if (onSwap) onSwap(); return; }
      // Implementación simplificada: solo callback, sin overlay complejo por ahora
      if (onSwap) onSwap();
    },
    // M2: banner de mes
    showMonthBanner(label) {
      if (!document.getElementById('ardeva-month-banner')) {
        const banner = document.createElement('div');
        banner.id = 'ardeva-month-banner';
        document.body.appendChild(banner);
      }
      const banner = document.getElementById('ardeva-month-banner');
      const now = new Date();
      const cur = now.toLocaleDateString('es-CL', { month: 'long', year: 'numeric' });
      const norm = s => String(s || '').toLowerCase().replace(/\s+de\s+/g, ' ').replace(/\./g, '').replace(/\s+/g, ' ').trim();
      const clean = String(label || '').trim();
      const isCur = norm(clean) === norm(cur);
      const pretty = clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : clean;
      banner.textContent = (isCur ? '📅 Bienvenido a ' : '📅 Mes de ') + pretty;
      banner.classList.remove('ardeva-banner-out', 'ardeva-banner-in');
      void banner.offsetWidth;
      banner.classList.add('ardeva-banner-in');
      clearTimeout(banner._t1);
      clearTimeout(banner._t2);
      banner._t1 = setTimeout(() => {
        banner.classList.add('ardeva-banner-out');
        banner._t2 = setTimeout(() => banner.classList.remove('ardeva-banner-out', 'ardeva-banner-in'), 380);
      }, 1100);
    }
  };

  // ------------------------------------------------------------------
  // INIT
  // ------------------------------------------------------------------
  function init() {
    startSplash();
    hookThemeTransition();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
