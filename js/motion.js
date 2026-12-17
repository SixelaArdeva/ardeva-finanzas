/* ARDEVA · M1 — Motion: splash de apertura, tema suave y micro-destellos */
(function () {
  'use strict';

  window.ARDEVA_MOTION = { highlightTxId: null };

  const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

  // ------------------------------------------------------------------
  // 1. SPLASH DE APERTURA (una sola vez por carga)
  // ------------------------------------------------------------------
  function logoSVG(size) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3L3 20h18L12 3z"/><path d="M8.5 14h7"/></svg>`;
  }

  function pickBrandMark() {
    const candidates = ['#sidebar-brand-mark', '#mobile-brand-mark'];
    let best = null;
    candidates.forEach(sel => {
      const el = document.querySelector(sel);
      if (!el) return;
      const r = el.getBoundingClientRect();
      const visible = r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
      if (visible && (!best || r.width > best.width)) best = { el, rect: r };
    });
    return best;
  }

  function flyToBrand(logo, overlay, done) {
    const target = pickBrandMark();
    if (!target) { finishSplash(overlay, done); return; }
    const lr = logo.getBoundingClientRect();
    const tr = target.rect;
    // Crear clon que vuela desde el centro hacia el icono real
    const ghost = logo.cloneNode(true);
    ghost.classList.remove('splash-logo');
    ghost.style.cssText = `position:fixed;left:${lr.left}px;top:${lr.top}px;width:${lr.width}px;height:${lr.height}px;z-index:99998;border-radius:${getComputedStyle(logo).borderRadius};background:#059669;color:#fff;display:flex;align-items:center;justify-content:center;pointer-events:none;transition:transform 520ms ${EASE}, border-radius 520ms ${EASE}, opacity 300ms ease 200ms;`;
    document.body.appendChild(ghost);
    logo.style.opacity = '0';
    overlay.classList.add('ardeva-splash-out');
    requestAnimationFrame(() => {
      const dx = (tr.left + tr.width / 2) - (lr.left + lr.width / 2);
      const dy = (tr.top + tr.height / 2) - (lr.top + lr.height / 2);
      const scale = Math.max(0.2, Math.min(tr.width / lr.width, tr.height / lr.height));
      ghost.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
      ghost.style.borderRadius = getComputedStyle(target.el).borderRadius || '16px';
    });
    setTimeout(() => {
      ghost.remove();
      done();
    }, 560);
  }

  function finishSplash(overlay, done) {
    overlay.classList.add('ardeva-splash-out');
    setTimeout(() => { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); done && done(); }, 520);
  }

  function startSplash() {
    const overlay = document.createElement('div');
    overlay.id = 'ardeva-splash';
    overlay.innerHTML = `
      <div class="splash-logo">${logoSVG(52)}</div>
      <div class="splash-word">FINANZAS</div>`;
    document.body.appendChild(overlay);

    let finished = false;
    const skip = () => { if (!finished) { finished = true; flyToBrand(overlay.querySelector('.splash-logo'), overlay, () => overlay.remove()); } };
    const quickOut = () => { if (!finished) { finished = true; finishSplash(overlay); } };
    overlay.addEventListener('click', quickOut);
    document.addEventListener('keydown', function escSkip(e) {
      if (e.key === 'Escape') { document.removeEventListener('keydown', escSkip); quickOut(); }
    });

    const logo = overlay.querySelector('.splash-logo');
    const word = overlay.querySelector('.splash-word');
    setTimeout(() => {
      if (finished) return;
      word.classList.add('out'); // FINANZAS se desvanece con tracking expansivo
      setTimeout(() => {
        if (finished) return;
        finished = true;
        flyToBrand(logo, overlay, () => overlay.remove());
      }, 330);
    }, 900);
  }

  // ------------------------------------------------------------------
  // 2. TRANSICIÓN DE TEMA SUAVE (hook sobre toggle-theme existente)
  // ------------------------------------------------------------------
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-action="toggle-theme"]');
    if (!btn) return;
    const root = document.documentElement;
    root.classList.add('theme-transitioning');
    setTimeout(() => root.classList.remove('theme-transitioning'), 400);
  });

  // ------------------------------------------------------------------
  // 3. DESTELLO DE MOVIMIENTO RECIÉN AGREGADO (detecta nuevas filas tx)
  // ------------------------------------------------------------------
  function flashNewTxRows() {
    const main = document.getElementById('main-content');
    if (!main) return;
    const seen = new Set(Array.from(main.querySelectorAll('[data-edit-tx]')).map(b => b.dataset.editTx));
    const mo = new MutationObserver(muts => {
      for (const m of muts) {
        m.addedNodes.forEach(node => {
          if (!(node instanceof HTMLElement)) return;
          const btn = node.matches?.('[data-edit-tx]') ? node : node.querySelector?.('[data-edit-tx]');
          if (!btn) return;
          const id = btn.dataset.editTx;
          if (!id || seen.has(id)) return;
          seen.add(id);
          window.ARDEVA_MOTION.highlightTxId = id;
          const row = btn.closest('div.rounded-2xl, div.rounded-3xl, li, article') || btn.parentElement;
          if (row) {
            row.classList.remove('tx-flash');
            void row.offsetWidth;
            row.classList.add('tx-flash');
            setTimeout(() => row.classList.remove('tx-flash'), 950);
          }
        });
      }
    });
    mo.observe(main, { childList: true, subtree: true });
  }

  // ------------------------------------------------------------------
  // 4. SALIDA SUAVE DEL MODAL (clase leaving antes de ocultar)
  // ------------------------------------------------------------------
  function hookModalClose() {
    const root = document.getElementById('modal-root');
    if (!root) return;
    const mo = new MutationObserver(() => {
      if (!root.classList.contains('hidden')) root.classList.remove('ardeva-modal-leaving');
    });
    mo.observe(root, { attributes: true, attributeFilter: ['class'] });
  }

  // ------------------------------------------------------------------
  // INIT
  // ------------------------------------------------------------------
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  function init() {
    startSplash();
    flashNewTxRows();
    hookModalClose();
    // Toasts: marca salida suave antes de remover (el app los remueve a los ~2.8s)
    const toastRoot = document.getElementById('toast-root');
    if (toastRoot) {
      const tmo = new MutationObserver(muts => {
        muts.forEach(m => m.removedNodes.forEach(() => {}));
      });
      tmo.observe(toastRoot, { childList: true });
    }
  }
})();

/* ===== ARDEVA · M2 — Pantalla viva: números, gráficas, filas y banner de mes ===== */
(function () {
  'use strict';
  const M = window.ARDEVA_MOTION = window.ARDEVA_MOTION || {};

  const reduced = () => document.body.classList.contains('reduced-motion')
    || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const easeOutExpo = t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const fmtCLP = n => {
    const neg = n < 0;
    const s = Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '-$' : '$') + s;
  };

  // --- Efecto roll: 180ms dígitos al azar → convergencia easeOutExpo (480ms) ---
  function animateNumbers(container) {
    if (reduced()) return;
    if (document.activeElement && document.activeElement.id === 'tx-search-input') return;
    (container || document).querySelectorAll('[data-anim-num]').forEach(el => {
      const target = parseFloat(el.dataset.animNum);
      const finalText = el.dataset.animText || el.textContent;
      if (!isFinite(target)) { el.textContent = finalText; return; }
      const plus = finalText.trim().startsWith('+') ? '+' : '';
      const hasCLP = /CLP/.test(finalText);
      const dur = 480, mixEnd = 180, t0 = performance.now();
      const mask = finalText.replace(/\d/g, () => String(Math.floor(Math.random() * 10)));
      (function drive(now) {
        const t = now - t0;
        if (t < mixEnd) {
          el.textContent = mask;
        } else {
          const p = easeOutExpo(Math.min(1, (t - mixEnd) / (dur - mixEnd)));
          el.textContent = p >= 1 ? finalText : plus + fmtCLP(target * p) + (hasCLP ? ' CLP' : '');
        }
        if (t < dur) requestAnimationFrame(drive); else el.textContent = finalText;
      })(performance.now());
    });
  }

  // --- Gráficas de Inicio ---
  function animateCharts(container) {
    if (reduced()) return;
    const root = container || document;
    root.querySelectorAll('svg[aria-label="Flujo de caja de 6 meses"] g').forEach((g, gi) => {
      g.querySelectorAll('rect').forEach(r => {
        r.classList.add('anim-bar-grow');
        r.style.setProperty('--stagger-i', Math.min(gi, 11));
      });
    });
    root.querySelectorAll('svg[aria-label="Curva de gastos frente a presupuesto"]').forEach(svg => {
      const area = svg.querySelector('path[fill^="url"]');
      const line = svg.querySelector('polyline');
      const dot = svg.querySelector('circle');
      if (area) area.classList.add('anim-area-fill');
      if (line) line.classList.add('anim-line-draw');
      if (dot) dot.classList.add('anim-point-pop');
    });
    root.querySelectorAll('[data-pace-bar]').forEach(bar => {
      const pct = parseFloat(bar.dataset.paceFill || '0') || 0;
      bar.classList.add('anim-pace-fill');
      bar.style.width = '0%';
      requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = Math.min(100, pct) + '%'; }));
      const exceeded = !!(container || document).querySelector('[data-pace-exceeded]');
      if (exceeded) {
        const wrap = bar.closest('.space-y-2') || bar.parentElement;
        if (wrap && wrap.parentElement) wrap.parentElement.classList.add('pace-heartbeat');
      }
    });
  }

  // --- Filas de movimientos: sweep de abajo hacia arriba (cap 12) ---
  function animateRows(container) {
    if (reduced()) return;
    const root = container || document;
    const rows = [];
    root.querySelectorAll('#main-content [data-edit-tx]').forEach(btn => {
      const row = btn.closest('div.rounded-2xl, div.rounded-3xl, li, article') || btn.parentElement;
      if (row && !rows.includes(row)) rows.push(row);
    });
    rows.slice(0, 12).forEach((el, i) => {
      el.classList.add('anim-row-up');
      el.style.setProperty('--stagger-i', i);
    });
  }

  // --- Barrido de letras en títulos clave de Inicio ---
  function animateSweep(container) {
    if (reduced()) return;
    const main = document.getElementById('main-content');
    if (!main || !main.querySelector('svg[aria-label="Flujo de caja de 6 meses"]')) return;
    const els = main.querySelectorAll('h1, h2, h3, [class*="text-2xl"], [class*="text-3xl"]');
    Array.from(els).slice(0, 4).forEach((el, i) => {
      el.classList.add('anim-text-sweep');
      el.style.animationDelay = (i * 60) + 'ms';
    });
  }

  // --- Orquestador de entrada (solo cuando el render es de Inicio) ---
  let pending = false;
  function runEntrance() {
    if (pending) return;
    pending = true;
    setTimeout(() => {
      pending = false;
      const main = document.getElementById('main-content');
      if (!main || !main.querySelector('svg[aria-label="Flujo de caja de 6 meses"]')) return;
      animateNumbers(main);
      animateCharts(main);
      animateRows(main);
      animateSweep(main);
    }, 60);
  }

  // --- Banner de mes (glassmorphism, no bloquea) ---
  let bannerEl = null;
  function showMonthBanner(label) {
    if (!bannerEl) {
      bannerEl = document.createElement('div');
      bannerEl.id = 'ardeva-month-banner';
      document.body.appendChild(bannerEl);
    }
    const now = new Date();
    const cur = now.toLocaleDateString('es-CL', { month: 'long', year: 'numeric' });
    const norm = s => String(s || '').toLowerCase().replace(/\s+de\s+/g, ' ').replace(/\./g, '').replace(/\s+/g, ' ').trim();
    const clean = String(label || '').trim();
    const isCur = norm(clean) === norm(cur);
    const pretty = clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : clean;
    bannerEl.textContent = (isCur ? '📅 Bienvenido a ' : '📅 Mes de ') + pretty;
    bannerEl.classList.remove('ardeva-banner-out', 'ardeva-banner-in');
    void bannerEl.offsetWidth;
    bannerEl.classList.add('ardeva-banner-in');
    clearTimeout(bannerEl._t1);
    clearTimeout(bannerEl._t2);
    bannerEl._t1 = setTimeout(() => {
      bannerEl.classList.add('ardeva-banner-out');
      bannerEl._t2 = setTimeout(() => bannerEl.classList.remove('ardeva-banner-out', 'ardeva-banner-in'), 380);
    }, 1100);
  }

  // --- Detección de cambio de mes por el label del header ---
  let lastMonthLabel = '';
  function pollMonth() {
    const lab = document.querySelector('.js-month-label');
    const txt = lab ? lab.textContent.trim() : '';
    if (txt && txt !== lastMonthLabel) {
      const first = !lastMonthLabel;
      lastMonthLabel = txt;
      showMonthBanner(txt);
      if (!first) runEntrance();
    }
  }

  // --- INIT M2 ---
  function initM2() {
    const main = document.getElementById('main-content');
    if (main) {
      new MutationObserver(muts => {
        for (const m of muts) {
          for (const n of m.addedNodes) {
            if (n instanceof HTMLElement && (n.id === 'main-content' || n.querySelector && n.querySelector('#main-content'))) {
              runEntrance();
              return;
            }
          }
        }
      }).observe(main, { childList: true });
      // innerHTML swap = childList en main; también por si renderiza dentro de wrapper
      new MutationObserver(() => runEntrance()).observe(main, { childList: true, subtree: false });
    }
    setInterval(pollMonth, 700);
    pollMonth();
    runEntrance();
  }

  M.animateNumbers = animateNumbers;
  M.animateCharts = animateCharts;
  M.animateRows = animateRows;
  M.animateSweep = animateSweep;
  M.showMonthBanner = showMonthBanner;
  M.runEntrance = runEntrance;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initM2);
  else initM2();
})();

/* ===== ARDEVA · M3 — Escenas de transición por pestaña ===== */
(function () {
  'use strict';
  const M = window.ARDEVA_MOTION = window.ARDEVA_MOTION || {};

  const reduced = () => document.body.classList.contains('reduced-motion')
    || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  function accentColor() {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--ardeva-accent');
    return (v && v.trim()) || '#10b981';
  }
  function stageBg() {
    return document.documentElement.classList.contains('dark') ? '#0D1014' : '#F2F0EA';
  }

  // --- Constructores de escena (innerHTML ligero) ---
  const scenes = {
    inicio(inner) {
      return `<div class="sweep-panel" style="--sc-accent:${inner};--sc-accent2:#059669"></div>`;
    },
    cuentas(inner) {
      return `<div class="ardeva-scene ardeva-scene-cuentas scene-cuentas">
        <div class="scene-card scene-card-ok">💳 Cuentas</div>
        <div class="scene-card scene-card-debt">📉 Deudas<span class="scene-crack-line"></span></div>
        <div class="scene-wipe"></div>
      </div>`;
    },
    resumen(inner) {
      return `<div class="ardeva-scene"><div class="scene-wheel-wrap"><div class="scene-wheel"></div></div></div>`;
    },
    presupuesto(inner) {
      return `<div class="ardeva-scene" style="flex-direction:column;gap:26px">
        <div class="scene-bars">
          <div class="scene-bar"></div><div class="scene-bar"></div><div class="scene-bar"></div>
        </div>
        <div class="scene-budget-line"></div>
        <div class="scene-budget-word">Presupuesto</div>
      </div>`;
    },
    metas(inner) {
      return `<div class="ardeva-scene"><div class="scene-target scene-target-hit">
        <div class="scene-ring"></div><div class="scene-ring r2"></div><div class="scene-ring r3"></div>
        <div class="scene-ring r4"></div><div class="scene-ring r5"></div>
        <div class="scene-dart"></div><div class="scene-ripple"></div>
      </div></div>`;
    }
  };

  let activeStage = null; // {el, swapped, timers:[]}

  function killStage() {
    if (!activeStage) return;
    const s = activeStage; activeStage = null;
    s.timers.forEach(clearTimeout);
    if (s.onSwap && !s.swapped) { s.swapped = true; try { s.onSwap(); } catch (e) {} }
    if (s.el && s.el.parentNode) s.el.remove();
  }

  /**
   * transitionToTab(nextTab, onSwap)
   * Muestra la escena de `nextTab`, ejecuta onSwap() justo antes del reveal
   * y desvanece el overlay. ~680ms total. Clic sobre el overlay = skip.
   */
  function transitionToTab(nextTab, onSwap) {
    if (reduced() || !scenes[nextTab]) {
      if (typeof onSwap === 'function') onSwap();
      return;
    }
    // Si hay una transición en curso, la completamos al instante y seguimos
    if (activeStage) killStage();

    const accent = accentColor();
    const el = document.createElement('div');
    el.id = 'ardeva-tab-stage';
    el.innerHTML = scenes[nextTab](accent);
    el.style.background = stageBg();
    document.body.appendChild(el);
    // fade-in
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('ardeva-stage-in')));

    const stage = { el, swapped: false, onSwap, timers: [] };
    activeStage = stage;
    const later = (fn, ms) => stage.timers.push(setTimeout(fn, ms));

    // onSwap justo antes del reveal (~470ms; inicio usa 180ms por su barrido corto)
    const swapAt = nextTab === 'inicio' ? 180 : 470;
    later(() => {
      if (!stage.swapped) { stage.swapped = true; try { onSwap(); } catch (e) {} }
      el.classList.add('ardeva-stage-out');
    }, swapAt);
    // Retiro total del overlay (~700ms; inicio ~300ms)
    later(() => { if (activeStage === stage) killStage(); }, nextTab === 'inicio' ? 320 : 700);

    // Clic = saltar: completa swap pendiente y retira ya
    el.addEventListener('click', () => {
      if (activeStage !== stage) return;
      if (!stage.swapped) { stage.swapped = true; try { onSwap(); } catch (e) {} }
      killStage();
    }, { once: true });
    // Escape también salta
    const onKey = ev => {
      if (ev.key === 'Escape' && activeStage === stage) { killStage(); document.removeEventListener('keydown', onKey, true); }
    };
    document.addEventListener('keydown', onKey, true);
    stage.timers.push(setTimeout(() => document.removeEventListener('keydown', onKey, true), 800));
  }

  M.transitionToTab = transitionToTab;
})();

/* ===== ARDEVA · M6 — Cartola: escaneo, entrada review ===== */
(function () {
  'use strict';
  const M = window.ARDEVA_MOTION = window.ARDEVA_MOTION || {};
  const reduced = () => document.body.classList.contains('reduced-motion')
    || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // Micro-escaneo ~320ms sobre el modal antes de analizar
  M.impScan = function (done) {
    const card = document.getElementById('modal-card');
    if (!card || reduced()) { if (done) done(); return; }
    card.style.position = card.style.position || 'relative';
    const ov = document.createElement('div');
    ov.className = 'imp-scan-overlay';
    ov.innerHTML = '<div class="imp-scan-line"></div>';
    card.appendChild(ov);
    setTimeout(() => { ov.remove(); if (done) done(); }, 320);
  };

  // Entrada del review: KPIs con pop escalonado + conteo rápido + filas sweep
  M.animateImportReview = function () {
    if (reduced()) return;
    const card = document.getElementById('modal-card');
    if (!card) return;
    // KPIs: pop + conteo numérico rápido (480ms)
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
    // Filas visibles: sweep escalonado (cap 14)
    const rows = card.querySelectorAll('#imp-rows-scroll > div, #imp-rows-scroll .rounded-2xl, #imp-rows-scroll article');
    Array.from(rows).slice(0, 14).forEach((el, i) => {
      el.classList.add('anim-row-up');
      el.style.setProperty('--stagger-i', i);
    });
  };
})();
