/* ARDEVA · motion.js — Splash, micro-interacciones y M2–M6 sin MutationObservers */
(function () {
  'use strict';

  if (window.__ardevaMotion) return;
  window.__ardevaMotion = true;

  const reduced = () => document.body.classList.contains('reduced-motion')
    || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // Time scale según motionLevel: cinematic=1.0, agile=0.48, subtle=0
  function getTimeScale() {
    try {
      const raw = localStorage.getItem('ardeva_finanzas_v2');
      const lv = raw ? (JSON.parse(raw)?.settings?.motionLevel || 'cinematic') : 'cinematic';
      if (lv === 'subtle') return 0;
      if (lv === 'agile') return 0.48;
      if (lv === 'full' || lv === 'cinematic' || !lv) return 1.0;
      return 1.0;
    } catch (e) { return 1.0; }
  }

  // ------------------------------------------------------------------
  // 1. SPLASH DE APERTURA
  // ------------------------------------------------------------------
  // Icono y wordmark oficiales: fuente única en index.html (window.*)
  function getPrismIconSVG(size = 64) {
    return window.getArdevaIconSVG ? window.getArdevaIconSVG(size) : '';
  }
  function getArdevaWordmarkSplash() {
    return window.getArdevaWordmarkSVG ? window.getArdevaWordmarkSVG(44, true) : '';
  }

  function startSplash() {
    const scale = getTimeScale();
    if (scale === 0 || reduced()) return;
    const isAgile = scale < 1;
    const isDark = document.documentElement.classList.contains('dark');
    const splash = document.createElement('div');
    splash.id = 'ardeva-splash';
    splash.style.cssText = `position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;background-color:${isDark ? '#0D1014' : '#F2F0EA'};transition:background-color ${isAgile ? 300 : 600}ms ease;`;
    splash.innerHTML = `
      <div id="splash-prism" style="opacity:0;transform:scale(0.9);transition:opacity ${isAgile ? '350' : '600'}ms ease,transform ${isAgile ? '450' : '800'}ms cubic-bezier(0.22,1,0.36,1);">${getPrismIconSVG(isAgile ? 48 : 64)}</div>
      <div id="splash-logo" style="margin-top:${isAgile ? '12' : '16'}px;opacity:0;transform:scale(0.95);color:${isDark ? '#ECFEFF' : '#1E242B'};transition:opacity ${isAgile ? '350' : '600'}ms ease ${isAgile ? '100' : '250'}ms,transform ${isAgile ? '450' : '800'}ms cubic-bezier(0.22,1,0.36,1) ${isAgile ? '100' : '250'}ms;">${getArdevaWordmarkSplash()}</div>
    `;
    document.body.appendChild(splash);
    const sub = splash.querySelector('.ardeva-wm-sub');
    if (sub) { sub.style.opacity = '0'; sub.style.transition = `opacity ${isAgile ? '300' : '450'}ms ease ${isAgile ? '200' : '350'}ms, letter-spacing ${isAgile ? '500' : '800'}ms ease`; }
    const mainTitle = document.getElementById('sidebar-brand-mark') || document.getElementById('mobile-brand-mark');
    if (!mainTitle) { splash.remove(); return; }

    // Fase 1 (0-950ms): reveal prisma + ΛRDEVΛ; FINΛNZΛS aparece ~300ms
    setTimeout(() => {
      const prism = splash.querySelector('#splash-prism');
      const logo = splash.querySelector('#splash-logo');
      if (prism) { prism.style.opacity = '1'; prism.style.transform = 'scale(1)'; }
      if (logo) { logo.style.opacity = '1'; logo.style.transform = 'scale(1)'; }
      if (sub) setTimeout(() => { sub.style.opacity = '0.72'; }, isAgile ? 200 : 350);
    }, isAgile ? 50 : 100);

    // Fase 2 (950-1750ms): FINΛNZΛS se expande y disuelve; ΛRDEVΛ se apaga suave
    const t2 = isAgile ? 480 : 950;
    setTimeout(() => {
      if (sub) { sub.style.letterSpacing = isAgile ? '0.55em' : '0.62em'; sub.style.opacity = '0'; }
      const logo = splash.querySelector('#splash-logo');
      if (logo) logo.style.opacity = '0';
    }, t2);

    // Fase 3 (1750-2650ms): el prisma vuela al brand mark y el fondo se disuelve
    const t3 = isAgile ? 750 : 1750;
    setTimeout(() => {
      const prismEl = splash.querySelector('#splash-prism');
      splash.style.backgroundColor = 'transparent';
      if (!prismEl) { splash.remove(); return; }
      const pRect = prismEl.getBoundingClientRect();
      const bRect = mainTitle.getBoundingClientRect();
      const dx = (bRect.left + bRect.width / 2) - (pRect.left + pRect.width / 2);
      const dy = (bRect.top + bRect.height / 2) - (pRect.top + pRect.height / 2);
      const scaleTarget = Math.max(0.4, bRect.width / pRect.width);
      const dur = isAgile ? 550 : 950;
      prismEl.style.transition = `transform ${dur}ms cubic-bezier(0.22,1,0.36,1), opacity ${isAgile ? 250 : 450}ms ease ${Math.round(dur * 0.5)}ms`;
      prismEl.style.transformOrigin = 'center center';
      prismEl.style.transform = `translate(${dx}px, ${dy}px) scale(${scaleTarget})`;
      prismEl.style.opacity = '0';
      setTimeout(() => splash.remove(), dur + 120);
    }, t3);

    // Skip instantáneo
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
      setTimeout(() => document.documentElement.classList.remove('theme-transitioning'), 560);
    }, true);
  }

  // ------------------------------------------------------------------
  // C2/V5-10: animateOdometer — rueda de auto con tambores verticales
  // ------------------------------------------------------------------
  function fmtNum(n, suffix) {
    const sign = n < 0 ? '-' : '';
    const abs = Math.abs(Math.round(n));
    const grouped = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return sign + '$' + grouped + (suffix ? ' CLP' : '');
  }

  function buildOdoStrip(targetDigit, extraCycles = 2) {
    // Strip con 2 ciclos de 0-9 para giro suave
    const digits = '0123456789'.repeat(extraCycles + 1);
    return digits.split('').map(d => `<span style="display:block;height:1.15em;line-height:1.15em;text-align:center;">${d}</span>`).join('');
  }

  function animateOdometer(root) {
    const scale = getTimeScale();
    if (scale === 0 || reduced()) return;
    const scope = root || document;
    // No re-animar si está escribiendo en búsqueda
    const searchInput = document.getElementById('tx-search-input');
    if (searchInput && document.activeElement === searchInput) return;

    scope.querySelectorAll('[data-anim-num]').forEach((el, idx) => {
      if (el.dataset.odoDone) return;
      el.dataset.odoDone = '1';
      const target = parseInt(el.dataset.animNum, 10);
      const finalText = el.dataset.animText || fmtNum(target);
      if (!isFinite(target)) { el.textContent = finalText; return; }

      const isNeg = target < 0;
      const absTarget = Math.abs(Math.round(target));
      const digits = absTarget.toString();
      const hasSuffix = finalText.includes('CLP');
      const hasSign = finalText.trim().startsWith('+') || finalText.trim().startsWith('-');

      // Construir HTML con tambores para cada dígito
      let html = '';
      if (isNeg || hasSign) html += `<span>${isNeg ? '-' : (hasSign && finalText.trim().startsWith('+') ? '+' : '')}</span>`;
      html += '<span>$</span>';

      // Agrupar dígitos con separadores de miles
      const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      const chars = grouped.split('');

      chars.forEach((ch, ci) => {
        if (ch === '.') {
          html += '<span style="display:inline-block;width:0.3em;">.</span>';
        } else {
          const d = parseInt(ch, 10);
          // Cada tambor: ventana + strip vertical
          const strip = buildOdoStrip(d, 2);
          // Posición final: último ciclo, dígito d → translateY(-(d + 10) * 1.15em)
          const finalY = -(d + 10) * 1.15;
          // Inicio: posición aleatoria en el primer ciclo
          const startY = -(Math.floor(Math.random() * 10)) * 1.15;
          const delay = (idx * 60 + ci * 45) * scale;
          const dur = (1100 + ci * 50) * scale;

          html += `<span class="odo-window" style="display:inline-flex;overflow:hidden;height:1.15em;vertical-align:bottom;">
            <span class="odo-strip" data-odo-target="${finalY}" data-odo-dur="${dur}" data-odo-delay="${delay}" style="display:flex;flex-direction:column;transform:translateY(${startY}em);transition:transform ${dur}ms cubic-bezier(0.16,1,0.3,1) ${delay}ms;">
              ${strip}
            </span>
          </span>`;
        }
      });
      if (hasSuffix) html += '<span> CLP</span>';

      el.innerHTML = html;

      // Animar cada strip a su posición final
      const strips = el.querySelectorAll('.odo-strip');
      strips.forEach(strip => {
        const targetY = strip.dataset.odoTarget;
        const sDur = Number(strip.dataset.odoDur) || 1100;
        const sDelay = Number(strip.dataset.odoDelay) || 0;
        setTimeout(() => {
          strip.style.transition = `transform ${sDur}ms cubic-bezier(0.16,1,0.3,1) ${sDelay}ms`;
          strip.style.transform = `translateY(${targetY}em)`;
        }, 50);
      });

      // Limpiar a texto plano al terminar
      const totalDur = (idx * 60 + chars.filter(c => c !== '.').length * 45 + 1100 + chars.filter(c => c !== '.').length * 50) * scale + 100;
      setTimeout(() => {
        el.textContent = finalText;
        delete el.dataset.odoDone;
      }, totalDur);
    });
  }

  // Mantener animateNumbers como alias para compatibilidad
  function animateNumbers(root) {
    return animateOdometer(root);
  }

  // ------------------------------------------------------------------
  // C2: text sweep — headings sweep left-to-right
  // ------------------------------------------------------------------
  function textSweep(root) {
    const scale = getTimeScale();
    if (scale === 0 || reduced()) return;
    const scope = root || document;
    scope.querySelectorAll('h1, h2, h3, .font-bold, .font-extrabold').forEach((el, i) => {
      if (el.dataset.swept) return;
      // V6.2: nunca atenuar odómetros, tambores ni tarjetas de ritmo — deben verse nítidos siempre
      if (el.dataset.animNum !== undefined || el.querySelector('.odo-window') || el.closest('.pace-block')) return;
      el.dataset.swept = '1';
      el.style.opacity = '0';
      el.style.transform = 'translateX(-12px)';
      el.style.transition = `opacity ${650 * scale}ms ease ${i * 40}ms, transform ${650 * scale}ms cubic-bezier(0.22,1,0.36,1) ${i * 40}ms`;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.style.opacity = '1';
        el.style.transform = 'translateX(0)';
        setTimeout(() => { el.style.transition = ''; el.style.opacity = ''; el.style.transform = ''; }, 650 * scale + i * 40 + 50);
      }));
    });
  }

  // ------------------------------------------------------------------
  // C2: chart entrances — bars, area, pace
  // ------------------------------------------------------------------
  function chartEntrances(root) {
    const scale = getTimeScale();
    if (scale === 0 || reduced()) return;
    const scope = root || document;

    // 6-month flow bars — suben desde vacío, stagger 100ms por mes, overshoot ease
    scope.querySelectorAll('[data-flow-bar]').forEach(el => {
      const i = Number(el.dataset.flowBar) || 0;
      if (el.dataset.flowSeen) return;
      el.dataset.flowSeen = '1';
      el.style.transform = 'scaleY(0)';
      el.style.transition = `transform ${1200 * scale}ms cubic-bezier(0.22,1.15,0.36,1) ${i * 100 * scale}ms`;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.style.transform = 'scaleY(1)';
        setTimeout(() => { el.style.transition = ''; el.style.transform = ''; }, 1200 * scale + i * 100 * scale + 140);
      }));
    });

    // Cumulative area chart (Inicio) — motor unificado de dibujo progresivo V6.2
    scope.querySelectorAll('svg[data-chart-svg="area"]').forEach(svg => {
      if (svg.dataset.areaSeen) return;
      svg.dataset.areaSeen = '1';
      if (window.ARDEVA_CHARTS && ARDEVA_CHARTS.animateLineChart && svg.querySelector('.ardeva-line-stroke')) {
        ARDEVA_CHARTS.animateLineChart(svg, { duration: 1700 });
      }
    });

    // Pace bar — V6.4: data-pace-fill viene SIN '%' → normalizar o style.width='100' es inválido y la barra queda pegada en 0%
    scope.querySelectorAll('[data-pace-bar]').forEach(el => {
      const raw = String(el.dataset.paceFill || el.style.width || '0%').trim();
      const targetW = raw.endsWith('%') ? raw : raw + '%';
      el.style.width = '0%';
      el.style.transition = `width ${1100 * scale}ms cubic-bezier(0.22,1,0.36,1)`;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.style.width = targetW;
        // Garantía absoluta: tras el asentamiento el ancho final queda fijado aunque la transición se interrumpa
        setTimeout(() => { el.style.transition = ''; el.style.width = targetW; }, 1100 * scale + 100);
      }));
    });
  }

  // ------------------------------------------------------------------
  // C2: row sweep for movements
  // ------------------------------------------------------------------
  function rowSweep(root) {
    const scale = getTimeScale();
    if (scale === 0 || reduced()) return;
    const scope = root || document;
    scope.querySelectorAll('#tx-list > div, .tx-row, [data-tx-id]').forEach((el, i) => {
      if (i >= 14) return;
      if (el.dataset.rowSeen) return;
      el.dataset.rowSeen = '1';
      el.style.opacity = '0';
      el.style.transform = 'translateY(18px)';
      el.style.transition = `opacity ${650 * scale}ms ease ${i * 55 * scale}ms, transform ${650 * scale}ms cubic-bezier(0.22,1,0.36,1) ${i * 55 * scale}ms`;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.style.opacity = '1';
        el.style.transform = 'translateY(0)';
        setTimeout(() => { el.style.transition = ''; el.style.opacity = ''; el.style.transform = ''; }, 650 * scale + i * 55 * scale + 100);
      }));
    });
  }

  // ------------------------------------------------------------------
  // C5: goal entrances — barras de meta + card recién creada (V6.5)
  // ------------------------------------------------------------------
  function goalEntrances(root) {
    const scale = getTimeScale();
    if (scale === 0 || reduced()) return;
    const scope = root || document;

    // Barras de progreso: llenado suave 0% → % real
    scope.querySelectorAll('[data-goal-bar]').forEach(el => {
      if (el.dataset.goalSeen) return;
      el.dataset.goalSeen = '1';
      const raw = String(el.dataset.goalPct || el.style.width || '0').trim();
      const targetW = raw.endsWith('%') ? raw : raw + '%';
      el.style.width = '0%';
      el.style.transition = `width ${900 * scale}ms cubic-bezier(0.22,1,0.36,1)`;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.style.width = targetW;
        setTimeout(() => { el.style.transition = ''; el.style.width = targetW; }, 900 * scale + 80);
      }));
    });

    // Meta recién creada: entrada translateY+scale + rim glow esmeralda suave
    const hl = window.ARDEVA_MOTION && window.ARDEVA_MOTION.highlightGoalId;
    if (hl) {
      window.ARDEVA_MOTION.highlightGoalId = null;
      const card = scope.querySelector(`[data-goal-card="${CSS.escape(hl)}"]`);
      if (card) {
        card.style.transition = `transform ${900 * scale}ms cubic-bezier(0.22,1,0.36,1), box-shadow ${900 * scale}ms ease`;
        card.style.transform = 'translateY(14px) scale(0.98)';
        card.style.boxShadow = '0 0 0 2px rgba(16,185,129,0.55), 0 14px 34px rgba(16,185,129,0.20)';
        requestAnimationFrame(() => requestAnimationFrame(() => {
          card.style.transform = 'translateY(0) scale(1)';
          card.style.boxShadow = '0 0 0 2px rgba(16,185,129,0.35), 0 8px 22px rgba(16,185,129,0.12)';
          setTimeout(() => { card.style.transition = ''; card.style.transform = ''; card.style.boxShadow = ''; }, 900 * scale + 120);
        }));
      }
    }
  }

  // ------------------------------------------------------------------
  // API: window.ARDEVA_MOTION
  // ------------------------------------------------------------------
  window.ARDEVA_MOTION = {
    getTimeScale,
    animateOdometer,
    animateNumbers,
    textSweep,
    chartEntrances,
    rowSweep,
    goalEntrances,
    highlightGoalId: null,
    // (reservado para futuras extensiones)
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
    // V6-2: cortinillas de pestaña cinematográficas — escenas SVG exactas por WAAPI
    transitionToTab(nextTab, onSwap) {
      const scale = getTimeScale();
      const reducedMode = reduced() || scale === 0;
      // Modo sutil / reduced-motion: swap instantáneo sin cortinilla
      if (reducedMode) { try { if (onSwap) onSwap(); } catch (e) {} return; }

      const isDark = document.documentElement.classList.contains('dark');
      const ink = isDark ? '#ECFEFF' : '#1E242B';

      // Detección ligera de mes sobre presupuesto (solo para paleta de escena)
      const budgetMonthOver = () => {
        try {
          const raw = localStorage.getItem('ardeva_finanzas_v2');
          if (!raw) return false;
          const d = JSON.parse(raw);
          const now = new Date();
          const key = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
          let expense = 0;
          (d.transactions || []).forEach(tx => {
            if (tx.type === 'expense' && String(tx.dateYMD || '').startsWith(key)) expense += Number(tx.amount) || 0;
          });
          const est = Number(d.settings && d.settings.estimatedIncome) || 0;
          const sav = Number(d.settings && d.settings.savingsGoal) || 0;
          let budget = Math.max(0, est - sav);
          if (!(budget > 0)) budget = (d.categories || []).filter(c => c.type === 'expense').reduce((a, c) => a + (Number(c.budgetLimit) || 0), 0);
          return budget > 0 && expense > budget;
        } catch (e) { return false; }
      };

      const prev = document.getElementById('ardeva-tab-stage');
      if (prev) prev.remove();

      const stage = document.createElement('div');
      stage.id = 'ardeva-tab-stage';
      stage.style.cssText = 'position:fixed;inset:0;z-index:9996;display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity 140ms ease;pointer-events:auto;';
      stage.setAttribute('aria-hidden', 'true');
      stage.style.background = isDark ? 'rgba(13,16,20,0.94)' : 'rgba(242,240,234,0.94)';
      stage.style.backdropFilter = 'blur(10px)';
      stage.style.color = ink;

      let cleaned = false, swapDone = false;
      const timers = [];
      const later = (fn, ms) => {
        const id = setTimeout(() => { if (!cleaned) fn(); }, Math.max(0, ms * scale));
        timers.push(id); return id;
      };
      const doSwap = () => { if (!swapDone) { swapDone = true; try { if (onSwap) onSwap(); } catch (e) {} } };
      const anim = (el, frames, opts) => {
        if (!el) return null;
        return el.animate(frames, Object.assign({ fill: 'both' }, opts || {}));
      };
      const escHandler = e => { if (e.key === 'Escape') skip(); };
      const finish = () => {
        if (cleaned) return;
        cleaned = true;
        timers.forEach(clearTimeout);
        document.removeEventListener('keydown', escHandler);
        stage.classList.add('ardeva-stage-out');
        setTimeout(() => stage.remove(), 200);
      };
      const skip = () => { doSwap(); finish(); };
      stage.addEventListener('click', skip, { once: true });
      document.addEventListener('keydown', escHandler, { once: true });
      later(finish, 9000); // limpieza de seguridad absoluta

      requestAnimationFrame(() => requestAnimationFrame(() => {
        stage.classList.add('ardeva-stage-in');
        stage.style.opacity = '1';
      }));

      const wrap = document.createElement('div');
      wrap.className = 'scene-wrap';
      wrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:14px;';
      stage.appendChild(wrap);
      document.body.appendChild(stage);

      // ==================== CUENTAS Y DEUDAS (~2400ms) ====================
      if (nextTab === 'cuentas') {
        const halfHtml = (side) => `
          <g class="cc-half cc-${side}" clip-path="url(#ccClip${side === 'left' ? 'L' : 'R'})" opacity="0" style="transform-box:fill-box;transform-origin:center;">
            <g class="cc-em">
              <rect x="45" y="15" width="110" height="80" rx="10" fill="rgba(16,185,129,0.10)" stroke="url(#ccEmerald)" stroke-width="3"/>
              <rect x="56" y="27" width="88" height="7" rx="3.5" fill="url(#ccEmerald)" opacity="0.85"/>
              <rect x="56" y="41" width="18" height="13" rx="2.5" fill="none" stroke="url(#ccEmerald)" stroke-width="2.4"/>
              <rect x="56" y="60" width="58" height="4" rx="2" fill="url(#ccEmerald)" opacity="0.55"/>
              <rect x="56" y="69" width="42" height="4" rx="2" fill="url(#ccEmerald)" opacity="0.4"/>
            </g>
            <g class="cc-cr" opacity="0">
              <rect x="45" y="15" width="110" height="80" rx="10" fill="rgba(244,63,94,0.10)" stroke="url(#ccCrimson)" stroke-width="3"/>
              <rect x="56" y="27" width="88" height="7" rx="3.5" fill="url(#ccCrimson)" opacity="0.85"/>
              <rect x="56" y="41" width="18" height="13" rx="2.5" fill="none" stroke="url(#ccCrimson)" stroke-width="2.4"/>
              <rect x="56" y="60" width="58" height="4" rx="2" fill="url(#ccCrimson)" opacity="0.55"/>
              <rect x="56" y="69" width="42" height="4" rx="2" fill="url(#ccCrimson)" opacity="0.4"/>
            </g>
          </g>`;
        wrap.innerHTML = `
          <svg viewBox="0 0 200 140" width="250" height="175" style="overflow:visible">
            <defs>
              <clipPath id="ccClipL"><path d="M0 0 L100 15 L93 38 L105 60 L95 82 L102 95 L0 140 Z"/></clipPath>
              <clipPath id="ccClipR"><path d="M200 0 L200 140 L102 95 L95 82 L105 60 L93 38 L100 15 Z"/></clipPath>
              <linearGradient id="ccEmerald" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34D399"/><stop offset="1" stop-color="#059669"/></linearGradient>
              <linearGradient id="ccCrimson" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FB7185"/><stop offset="1" stop-color="#BE123C"/></linearGradient>
            </defs>
            ${halfHtml('left')}
            ${halfHtml('right')}
            <polyline class="cc-crack" points="100,15 93,38 105,60 95,82 102,95" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="0"/>
          </svg>
          <div class="cc-label" style="font-family:'Orbitron','Inter',sans-serif;font-size:13px;font-weight:700;letter-spacing:0.3em;color:${ink};">CUENTAS</div>`;

        const halves = stage.querySelectorAll('.cc-half');
        const crack = stage.querySelector('.cc-crack');
        const label = stage.querySelector('.cc-label');

        // Fase 1 (0-750): tarjeta esmeralda intacta aparece
        halves.forEach(h => anim(h, [
          { opacity: 0, transform: 'translateY(16px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ], { duration: 700 * scale, easing: 'cubic-bezier(0.22,1,0.36,1)' }));
        anim(label, [{ opacity: 0 }, { opacity: 1 }], { duration: 500 * scale, delay: 250 * scale });

        // Fase 2 (750-1550): verde→carmesí + crack rayo + mitades se separan
        later(() => {
          stage.querySelectorAll('.cc-em').forEach(g => anim(g, [{ opacity: 1 }, { opacity: 0.22 }], { duration: 500 * scale, easing: 'ease-in-out' }));
          stage.querySelectorAll('.cc-cr').forEach(g => anim(g, [{ opacity: 0 }, { opacity: 1 }], { duration: 500 * scale, easing: 'ease-in-out' }));
          const len = crack.getTotalLength ? crack.getTotalLength() : 300;
          crack.style.strokeDasharray = len;
          crack.style.strokeDashoffset = len;
          crack.style.opacity = '1';
          anim(crack, [{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 550 * scale, easing: 'cubic-bezier(0.5,0,0.3,1)' });
          later(() => { crack.style.strokeDasharray = ''; crack.style.strokeDashoffset = ''; }, 620);
        }, 750);

        later(() => {
          anim(stage.querySelector('.cc-left'), [{ transform: 'translate(0px,0px) rotate(0deg)' }, { transform: 'translate(-14px,6px) rotate(-9deg)' }], { duration: 420 * scale, easing: 'cubic-bezier(0.22,1,0.36,1)' });
          anim(stage.querySelector('.cc-right'), [{ transform: 'translate(0px,0px) rotate(0deg)' }, { transform: 'translate(14px,10px) rotate(9deg)' }], { duration: 420 * scale, easing: 'cubic-bezier(0.22,1,0.36,1)' });
          anim(crack, [{ opacity: 1 }, { opacity: 0.5 }], { duration: 300 * scale });
          label.textContent = 'CUENTAS Y DEUDAS';
          anim(label, [{ opacity: 0.5 }, { opacity: 1 }], { duration: 350 * scale });
        }, 1330);

        // Fase 3 (1800-2400): hold 250ms → barrido descendente revelando la pestaña
        later(() => {
          doSwap();
          anim(wrap, [
            { transform: 'translateY(0px)', opacity: 1 },
            { transform: 'translateY(36px)', opacity: 0 }
          ], { duration: 620 * scale, easing: 'cubic-bezier(0.22,1,0.36,1)' });
          later(finish, 700);
        }, 1800);
      }

      // ==================== RESUMEN (~2200ms) ====================
      else if (nextTab === 'resumen') {
        const segs = [[0.34, '#10B981'], [0.24, '#F59E0B'], [0.18, '#3B82F6'], [0.14, '#8B5CF6'], [0.10, '#F43F5E']];
        const C = 2 * Math.PI * 56;
        let acc = 0;
        const segSvg = segs.map(([f, c]) => {
          const el = `<circle cx="70" cy="70" r="56" fill="none" stroke="${c}" stroke-width="15" stroke-dasharray="0 ${C.toFixed(2)}" stroke-dashoffset="${(-acc * C).toFixed(2)}" transform="rotate(-90 70 70)" class="rs-seg"/>`;
          acc += f; return el;
        }).join('');
        wrap.innerHTML = `
          <div id="rs-donut" style="width:140px;height:140px;">
            <svg viewBox="0 0 140 140" width="140" height="140" style="overflow:visible">
              <circle cx="70" cy="70" r="56" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="15"/>
              ${segSvg}
            </svg>
          </div>
          <div id="rs-label" style="font-family:'Orbitron','Inter',sans-serif;font-size:15px;font-weight:700;letter-spacing:0.34em;color:${ink};">RESUMEN</div>`;

        const donutEl = wrap.querySelector('#rs-donut');
        const label = wrap.querySelector('#rs-label');
        const segsEls = wrap.querySelectorAll('.rs-seg');

        // Fase 1 (0-900): dona dibuja segmentos + label RESUMEN
        segsEls.forEach((s, i) => {
          const f = segs[i][0];
          anim(s, [
            { strokeDasharray: `0 ${C.toFixed(2)}` },
            { strokeDasharray: `${(f * C).toFixed(2)} ${(C - f * C).toFixed(2)}` }
          ], { duration: 520 * scale, delay: (150 + i * 80) * scale, easing: 'cubic-bezier(0.22,1,0.36,1)' });
        });
        anim(label, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 500 * scale, delay: 400 * scale });

        // Fase 2 (900-1650): swap real → la dona intro vuela al gráfico vivo
        later(() => {
          doSwap();
          anim(label, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 * scale, easing: 'ease-in' });
          const target = document.getElementById('summary-donut-svg') || document.getElementById('summary-chart-stage');
          if (target && donutEl) {
            const ir = donutEl.getBoundingClientRect();
            const tr = target.getBoundingClientRect();
            const dx = (tr.left + tr.width / 2) - (ir.left + ir.width / 2);
            const dy = (tr.top + tr.height / 2) - (ir.top + ir.height / 2);
            const s = Math.max(0.3, Math.min(tr.width / ir.width, tr.height / ir.height) * 0.98);
            anim(donutEl, [
              { transform: 'translate(0px,0px) scale(1)', opacity: 1 },
              { transform: `translate(${dx}px,${dy}px) scale(${s})`, opacity: 1 }
            ], { duration: 750 * scale, easing: 'cubic-bezier(0.22,1,0.36,1)' });
            later(() => anim(donutEl, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 * scale, easing: 'ease-in' }), 800);
          }
          later(finish, 1300);
        }, 900);
      }

      // ==================== PRESUPUESTO (~2400ms) ====================
      else if (nextTab === 'presupuesto') {
        const over = budgetMonthOver();
        const bars = over ? ['#FB7185', '#F43F5E', '#FDA4AF'] : ['#10B981', '#F59E0B', '#3B82F6'];
        wrap.innerHTML = `
          <svg viewBox="0 0 320 140" width="300" height="131" style="overflow:visible">
            <rect class="pb-bar" x="122" y="38" width="16" height="56" rx="6" fill="${bars[0]}"/>
            <rect class="pb-bar" x="152" y="22" width="16" height="72" rx="6" fill="${bars[1]}"/>
            <rect class="pb-bar" x="182" y="50" width="16" height="44" rx="6" fill="${bars[2]}"/>
            <rect class="pb-line" x="60" y="92.5" width="200" height="3" rx="1.5" fill="${ink}" opacity="0"/>
            <g class="pb-word" opacity="0">
              <text x="160" y="88" text-anchor="middle" font-family="'Orbitron','Inter',sans-serif" font-size="30" font-weight="800" letter-spacing="7" fill="${ink}">PRESUPUESTO</text>
            </g>
          </svg>`;

        const barEls = stage.querySelectorAll('.pb-bar');
        const lineEl = stage.querySelector('.pb-line');
        const wordG = stage.querySelector('.pb-word');
        barEls.forEach(b => { b.style.transformBox = 'fill-box'; b.style.transformOrigin = '50% 100%'; });
        lineEl.style.transformBox = 'fill-box';
        lineEl.style.transformOrigin = '50% 50%';

        // Fase 1 (0-800): 3 barras oscilan ancladas a la misma baseline y=94
        barEls.forEach((b, i) => anim(b, [
          { transform: 'translateY(0px)' }, { transform: 'translateY(-9px)' },
          { transform: 'translateY(0px)' }, { transform: 'translateY(-5px)' },
          { transform: 'translateY(0px)' }
        ], { duration: 800 * scale, easing: 'ease-in-out', delay: i * 80 * scale }));

        // Fase 2 (800-1350): barras colapsan a height 0 + línea central crece
        later(() => {
          barEls.forEach((b, i) => anim(b, [
            { transform: 'translateY(0px) scaleY(1)' },
            { transform: 'translateY(0px) scaleY(0)' }
          ], { duration: 480 * scale, delay: i * 60 * scale, easing: 'cubic-bezier(0.5,0,0.75,0.4)' }));
          anim(lineEl, [{ opacity: 0, transform: 'scaleX(0)' }, { opacity: 0.85, transform: 'scaleX(1)' }], { duration: 520 * scale, delay: 120 * scale, easing: 'cubic-bezier(0.22,1,0.36,1)' });
        }, 800);

        // Fase 3 (1350-2000): PRESUPUESTO emerge de la línea (clip reveal inferior→superior) + línea se disuelve
        later(() => {
          wordG.style.clipPath = 'inset(100% 0% 0% 0)';
          wordG.style.transition = `clip-path ${680 * scale}ms cubic-bezier(0.22,1,0.36,1), opacity ${500 * scale}ms ease ${150 * scale}ms`;
          requestAnimationFrame(() => requestAnimationFrame(() => {
            wordG.style.clipPath = 'inset(0% 0% 0% 0)';
            wordG.style.opacity = '1';
          }));
          later(() => { wordG.style.clipPath = ''; wordG.style.transition = ''; }, 900);
          anim(lineEl, [{ opacity: 0.85 }, { opacity: 0 }], { duration: 400 * scale, delay: 250 * scale, easing: 'ease-in' });
        }, 1350);

        // Fase 4 (2000-2400): fade revelando Presupuesto
        later(() => {
          doSwap();
          anim(wrap, [{ opacity: 1 }, { opacity: 0 }], { duration: 380 * scale, easing: 'ease-in' });
          later(finish, 450);
        }, 2020);
      }

      // ==================== REGLA DE AHORRO (~2000ms) ====================
      else if (nextTab === 'regla') {
        // V7.4 · Intro: 3 cápsulas 70/20/10 → REGLA DE AHORRO → reveal
        const segs = [
          { pct: 70, color: '#38BDF8', x: 10, w: 126, label: '70%' },
          { pct: 20, color: '#F59E0B', x: 150, w: 36, label: '20%' },
          { pct: 10, color: '#10B981', x: 198, w: 18, label: '10%' },
        ];
        wrap.innerHTML = `
          <svg viewBox="0 0 260 120" width="260" height="120" style="overflow:visible">
            ${segs.map(s => `
              <rect class="rg-seg" x="${s.x}" y="42" width="${s.w}" height="22" rx="11" fill="${s.color}" opacity="0"/>
              <text class="rg-lbl" x="${s.x + s.w / 2}" y="30" text-anchor="middle" font-family="'Inter',sans-serif" font-size="13" font-weight="700" fill="${ink}" opacity="0">${s.label}</text>
            `).join('')}
            <g class="rg-title" opacity="0">
              <text x="130" y="92" text-anchor="middle" font-family="'Orbitron','Inter',sans-serif" font-size="22" font-weight="800" letter-spacing="4" fill="${ink}">REGLA DE AHORRO</text>
            </g>
          </svg>`;

        const segEls = stage.querySelectorAll('.rg-seg');
        const lblEls = stage.querySelectorAll('.rg-lbl');
        const titleG = stage.querySelector('.rg-title');

        // Fase 1 (0-900): cápsulas aparecen y labels suben
        segEls.forEach((el, i) => {
          anim(el, [
            { opacity: 0, transform: 'scaleX(0)' },
            { opacity: 1, transform: 'scaleX(1)' }
          ], { duration: 600 * scale, delay: i * 120 * scale, easing: 'cubic-bezier(0.22,1,0.36,1)' });
          el.style.transformBox = 'fill-box';
          el.style.transformOrigin = 'left center';
        });
        lblEls.forEach((el, i) => {
          anim(el, [
            { opacity: 0, transform: 'translateY(8px)' },
            { opacity: 1, transform: 'translateY(0)' }
          ], { duration: 500 * scale, delay: 200 * scale + i * 120 * scale, easing: 'cubic-bezier(0.22,1,0.36,1)' });
          el.style.transformBox = 'fill-box';
          el.style.transformOrigin = 'center bottom';
        });

        // Fase 2 (900-1550): título emerge
        later(() => {
          anim(titleG, [
            { opacity: 0, transform: 'translateY(14px)' },
            { opacity: 1, transform: 'translateY(0)' }
          ], { duration: 650 * scale, easing: 'cubic-bezier(0.22,1,0.36,1)' });
        }, 900);

        // Fase 3 (1550-2000): fade reveal de la pestaña
        later(() => {
          doSwap();
          anim(wrap, [
            { opacity: 1, transform: 'translateY(0px)' },
            { opacity: 0, transform: 'translateY(-24px)' }
          ], { duration: 450 * scale, easing: 'cubic-bezier(0.22,1,0.36,1)' });
          later(finish, 500);
        }, 1550);
      }

      // ==================== METAS Y CONFIGURACIÓN (~1950ms) ====================
      else if (nextTab === 'metas') {
        // V6.4 · Engranajes engranados: trapezoides reales, dist. centros 49.7px > rTip1+rRoot2 (46.5) → cero colisión, dientes entrelazados
        const buildGearPath = (cx, cy, teeth, rRoot, rTip) => {
          const pitch = (Math.PI * 2) / teeth;
          const P = (r, a) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
          let d = `M ${P(rRoot, 0.28 * pitch)}`;
          for (let k = 0; k < teeth; k++) {
            const a = k * pitch;
            d += ` L ${P(rTip, a + 0.40 * pitch)}`;
            d += ` A ${rTip} ${rTip} 0 0 1 ${P(rTip, a + 0.60 * pitch)}`;
            d += ` L ${P(rRoot, a + 0.72 * pitch)}`;
            d += ` A ${rRoot} ${rRoot} 0 0 1 ${P(rRoot, a + pitch + 0.28 * pitch)}`;
          }
          return d + ' Z';
        };
        const bigGear = buildGearPath(54, 58, 10, 25, 33);
        const smallGear = buildGearPath(97, 83, 6, 13.5, 21.5);
        wrap.innerHTML = `
          <svg viewBox="0 0 156 136" width="156" height="136" style="overflow:visible;filter:drop-shadow(0 0 14px rgba(16,185,129,0.30));">
            <g class="mt-gearbox" opacity="0" style="transform-box:fill-box;transform-origin:center;">
              <g class="mt-main" style="transform-box:view-box;transform-origin:54px 58px;">
                <path d="${bigGear}" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>
                <circle cx="54" cy="58" r="16" fill="none" stroke="${ink}" stroke-width="2.4" opacity="0.85"/>
                <circle cx="54" cy="58" r="6" fill="${ink}"/>
              </g>
              <g class="mt-sub" style="transform-box:view-box;transform-origin:97px 83px;transform:rotate(30deg);">
                <path d="${smallGear}" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
                <circle cx="97" cy="83" r="8" fill="none" stroke="${ink}" stroke-width="2.2" opacity="0.85"/>
                <circle cx="97" cy="83" r="3.2" fill="${ink}"/>
              </g>
            </g>
          </svg>
          <div class="mt-label" style="font-family:'Orbitron','Inter',sans-serif;font-size:12px;font-weight:700;letter-spacing:0.26em;color:${ink};opacity:0.9;">METAS Y CONFIGURACIÓN</div>`;

        const gearbox = wrap.querySelector('.mt-gearbox');
        const gearMain = wrap.querySelector('.mt-main');
        const gearSub = wrap.querySelector('.mt-sub');
        const mLabel = wrap.querySelector('.mt-label');

        // Fase 1 (0-450): engranajes + label aparecen
        anim(gearbox, [{ opacity: 0, transform: 'scale(0.82)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 450 * scale, easing: 'cubic-bezier(0.22,1,0.36,1)' });
        anim(mLabel, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 * scale, delay: 200 * scale });

        // Fase 2 (450-1500): engranaje grande 0→180°, pequeño 30°→-270° (ratio 10:6, dientes engranan)
        later(() => {
          anim(gearMain, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(180deg)' }], { duration: 1050 * scale, easing: 'cubic-bezier(0.35,0,0.25,1)' });
          anim(gearSub, [{ transform: 'rotate(30deg)' }, { transform: 'rotate(-270deg)' }], { duration: 1050 * scale, easing: 'cubic-bezier(0.35,0,0.25,1)' });
        }, 450);

        // Fase 3 (1600-1950): scale-out + fade revelando la pestaña
        later(() => {
          anim(mLabel, [{ opacity: 0.9 }, { opacity: 0 }], { duration: 300 * scale });
          anim(gearbox, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.88)' }], { duration: 400 * scale, easing: 'ease-in' });
          doSwap();
          later(finish, 450);
        }, 1600);
      }

      // ==================== INICIO (~700ms) ====================
      else {
        const veil = document.createElement('div');
        veil.style.cssText = `position:absolute;inset:0;background:linear-gradient(to bottom, ${isDark ? 'rgba(16,185,129,0.10)' : 'rgba(16,185,129,0.07)'}, transparent);transform:translateY(-100%);pointer-events:none;`;
        stage.appendChild(veil);
        anim(veil, [{ transform: 'translateY(-100%)' }, { transform: 'translateY(0%)' }], { duration: 600 * scale, easing: 'cubic-bezier(0.22,1,0.36,1)' });
        later(() => anim(veil, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 * scale }), 600);
        later(() => { doSwap(); later(finish, 260); }, 560);
      }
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
