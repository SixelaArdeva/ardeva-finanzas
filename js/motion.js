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
  function getPrismIconSVG(size = 64) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="prismBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#11151B"/><stop offset="100%" stop-color="#1B212A"/>
        </linearGradient>
        <linearGradient id="emeraldEdge" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#10B981"/><stop offset="100%" stop-color="#22D3EE"/>
        </linearGradient>
        <linearGradient id="coralEdge" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#F43F5E"/><stop offset="100%" stop-color="#FB7185"/>
        </linearGradient>
        <linearGradient id="facet" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="rgba(255,255,255,0.12)"/><stop offset="100%" stop-color="rgba(255,255,255,0.03)"/>
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#prismBg)"/>
      <rect x="1" y="1" width="62" height="62" rx="15" fill="none" stroke="#334155" stroke-width="1.5" opacity="0.6"/>
      <path d="M20 44 L32 18 L44 44" fill="none" stroke="url(#emeraldEdge)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M44 44 L32 18 L20 44" fill="none" stroke="url(#coralEdge)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M22 42 L32 22 L42 42 Z" fill="url(#facet)"/>
      <path d="M20 44 L44 44" stroke="#334155" stroke-width="2" stroke-linecap="round"/>
      <ellipse cx="24" cy="28" rx="8" ry="4" fill="rgba(255,255,255,0.1)" transform="rotate(-20 24 28)"/>
    </svg>`;
  }

  function getArdevaWordmarkSplash() {
    const isDark = document.documentElement.classList.contains('dark');
    const strokeColor = isDark ? '#ECFEFF' : '#1E242B';
    const accentColor = isDark ? '#10B981' : '#059669';
    const accentColor2 = isDark ? '#22D3EE' : '#0284C7';
    return `<svg width="280" height="56" viewBox="0 0 140 28" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M4 24 L14 4 L24 24" stroke="${strokeColor}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M32 24 V4 h8 a6 6 0 0 1 0 12 h-8" stroke="${accentColor}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="38" cy="16" r="1.8" fill="${accentColor}"/>
      <path d="M50 24 V4 h10 a8 8 0 0 1 0 16 h-10" stroke="${accentColor2}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M72 24 V4 h16 M72 14 h12 M72 24 h16" stroke="${strokeColor}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M96 4 L106 24 L116 4" stroke="${accentColor}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M124 24 L134 4 L144 24" stroke="${strokeColor}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }

  function startSplash() {
    const scale = getTimeScale();
    if (scale === 0 || reduced()) return;
    const isAgile = scale < 1;
    const splash = document.createElement('div');
    splash.id = 'ardeva-splash';
    splash.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;background-color:#F2F0EA;transition:opacity 320ms ease;';
    if (document.documentElement.classList.contains('dark')) splash.style.backgroundColor = '#0D1014';
    // Prism icon + ΛRDEVΛ + FINΛNZΛS
    splash.innerHTML = `
      <div id="splash-prism" style="opacity:0;transform:scale(0.9);transition:opacity ${isAgile ? '400' : '600'}ms ease,transform ${isAgile ? '500' : '800'}ms cubic-bezier(0.22,1,0.36,1);">${getPrismIconSVG(isAgile ? 48 : 64)}</div>
      <div id="splash-logo" style="margin-top:${isAgile ? '12' : '16'}px;opacity:0;transform:scale(0.95);transition:opacity ${isAgile ? '400' : '600'}ms ease,transform ${isAgile ? '500' : '800'}ms cubic-bezier(0.22,1,0.36,1);">${getArdevaWordmarkSplash()}</div>
      <div id="splash-sub" style="margin-top:${isAgile ? '10' : '14'}px;font-family:'Orbitron',sans-serif;font-size:${isAgile ? '1rem' : '1.2rem'};font-weight:700;letter-spacing:0.34em;color:#334155;opacity:0;transition:opacity ${isAgile ? '300' : '400'}ms ease,letter-spacing ${isAgile ? '400' : '800'}ms ease;">FINΛNZΛS</div>
    `;
    document.body.appendChild(splash);
    const mainTitle = document.getElementById('sidebar-brand-mark') || document.getElementById('mobile-brand-mark');
    if (!mainTitle) { splash.remove(); return; }

    // Fase 1: reveal prism + wordmark (0-950ms cinematic / 0-450ms agile)
    const t1 = isAgile ? 150 : 350;
    setTimeout(() => {
      const prism = splash.querySelector('#splash-prism');
      const logo = splash.querySelector('#splash-logo');
      const sub = splash.querySelector('#splash-sub');
      if (prism) { prism.style.opacity = '1'; prism.style.transform = 'scale(1)'; }
      if (logo) { logo.style.opacity = '1'; logo.style.transform = 'scale(1)'; }
      setTimeout(() => {
        if (sub) sub.style.opacity = '1';
      }, t1);
    }, isAgile ? 50 : 100);

    // Fase 2: FINΛNZΛS expande y disuelve (950-1750ms cinematic)
    const t2 = isAgile ? 450 : 950;
    setTimeout(() => {
      const sub = splash.querySelector('#splash-sub');
      if (sub) {
        sub.style.letterSpacing = isAgile ? '0.5em' : '0.6em';
        sub.style.opacity = '0';
      }
    }, t2);

    // Fase 3: vuelo al brand mark (1750-2750ms cinematic)
    const t3 = isAgile ? 700 : 1750;
    setTimeout(() => {
      const splashR = splash.getBoundingClientRect();
      const brandR = mainTitle.getBoundingClientRect();
      const dx = brandR.left - splashR.left, dy = brandR.top - splashR.top;
      const dur = isAgile ? 500 : 1000;
      splash.style.transition = `transform ${dur}ms cubic-bezier(0.22,1,0.36,1), opacity ${isAgile ? 200 : 320}ms ease`;
      splash.style.transform = `translate(${dx}px, ${dy}px) scale(0.6)`;
      splash.style.opacity = '0';
      setTimeout(() => splash.remove(), dur + 100);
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

    // Cumulative area chart (Inicio) — línea dibuja + clip reveal del área + dot pop
    scope.querySelectorAll('svg[data-chart-svg="area"]').forEach(svg => {
      if (svg.dataset.areaSeen) return;
      svg.dataset.areaSeen = '1';
      const poly = svg.querySelector('.chart-line-poly');
      const clip = svg.querySelector('.chart-area-clip');
      const dot = svg.querySelector('.chart-end-dot');
      const dur = 1400 * scale;
      if (poly) {
        const len = poly.getTotalLength ? poly.getTotalLength() : 1200;
        poly.style.strokeDasharray = len;
        poly.style.strokeDashoffset = len;
        poly.style.transition = `stroke-dashoffset ${dur}ms cubic-bezier(0.22,1,0.36,1)`;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          poly.style.strokeDashoffset = '0';
          setTimeout(() => { poly.style.strokeDasharray = ''; poly.style.strokeDashoffset = ''; poly.style.transition = ''; }, dur + 120);
        }));
      }
      if (clip) {
        clip.style.clipPath = 'inset(0% 100% 0% 0%)';
        clip.style.transition = `clip-path ${dur}ms cubic-bezier(0.22,1,0.36,1) ${150 * scale}ms`;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          clip.style.clipPath = 'inset(0% 0% 0% 0%)';
          setTimeout(() => { clip.style.clipPath = ''; clip.style.transition = ''; }, dur + 300);
        }));
      }
      if (dot) {
        dot.style.transform = 'scale(0)';
        dot.style.transformBox = 'fill-box';
        dot.style.transformOrigin = 'center';
        dot.style.transition = `transform ${420 * scale}ms cubic-bezier(0.34,1.56,0.64,1) ${dur * 0.9}ms`;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          dot.style.transform = 'scale(1)';
          setTimeout(() => { dot.style.transition = ''; dot.style.transform = ''; }, dur + 200);
        }));
      }
    });

    // Pace bar
    scope.querySelectorAll('[data-pace-bar]').forEach(el => {
      const targetW = el.dataset.paceFill || el.style.width;
      el.style.width = '0%';
      el.style.transition = `width ${1100 * scale}ms cubic-bezier(0.22,1,0.36,1)`;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.style.width = targetW;
        setTimeout(() => { el.style.transition = ''; }, 1100 * scale + 100);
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
  // API: window.ARDEVA_MOTION
  // ------------------------------------------------------------------
  window.ARDEVA_MOTION = {
    getTimeScale,
    animateOdometer,
    animateNumbers,
    textSweep,
    chartEntrances,
    rowSweep,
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
    // M3/F5-4: cortinillas de pestaña cinematográficas (~1000-1150ms)
    transitionToTab(nextTab, onSwap) {
      const stage = document.createElement('div');
      stage.id = 'ardeva-tab-stage';
      stage.style.cssText = 'position:fixed;inset:0;z-index:9996;display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity 140ms ease;pointer-events:auto;';
      stage.setAttribute('aria-hidden', 'true');

      const scale = getTimeScale();
      const reducedMode = reduced() || scale === 0;
      // swap ≈ fin de la escena CSS para que la cortinilla completa se vea
      const timings = {
        inicio: { swap: reducedMode ? 0 : Math.round(500 * scale), total: reducedMode ? 150 : Math.round(750 * scale) },
        cuentas: { swap: reducedMode ? 0 : Math.round(2000 * scale), total: reducedMode ? 150 : Math.round(2350 * scale) },
        resumen: { swap: reducedMode ? 0 : Math.round(1700 * scale), total: reducedMode ? 150 : Math.round(2050 * scale) },
        presupuesto: { swap: reducedMode ? 0 : Math.round(2100 * scale), total: reducedMode ? 150 : Math.round(2450 * scale) },
        metas: { swap: reducedMode ? 0 : Math.round(1800 * scale), total: reducedMode ? 150 : Math.round(2150 * scale) },
      };
      const t = timings[nextTab] || timings.inicio;

      // Contenido de escena por pestaña
      let sceneHtml = '';
      if (nextTab === 'cuentas') {
        sceneHtml = `
          <div class="ardeva-scene ardeva-scene-cuentas" style="position:absolute;inset:0;">
            <div class="scene-cuentas" style="display:flex;flex-direction:column;align-items:center;gap:28px;">
              <div class="scene-cards" style="display:flex;gap:24px;position:relative;">
                <div class="scene-card scene-card-ok" style="width:140px;height:88px;border-radius:16px;background:linear-gradient(135deg,#10b981,#059669);display:flex;align-items:center;justify-content:center;font-size:2.4rem;box-shadow:0 12px 48px rgba(16,185,129,0.4);">💳</div>
                <div class="scene-card scene-card-debt" style="width:140px;height:88px;border-radius:16px;background:linear-gradient(135deg,#f43f5e,#be123c);display:flex;align-items:center;justify-content:center;font-size:2.4rem;box-shadow:0 12px 48px rgba(244,63,94,0.4);position:relative;overflow:hidden;">
                  📉
                  <div class="scene-crack-line" style="position:absolute;top:0;left:50%;width:3px;height:100%;background:rgba(255,255,255,0.8);transform:translateX(-50%);transform-origin:top;"></div>
                  <div class="scene-crack-line" style="position:absolute;top:40%;left:30%;width:60%;height:2px;background:rgba(255,255,255,0.6);transform:rotate(-15deg);"></div>
                </div>
              </div>
              <div class="scene-wipe" style="width:100%;height:4px;background:linear-gradient(90deg,transparent,#10b981,transparent);"></div>
            </div>
          </div>`;
      } else if (nextTab === 'resumen') {
        sceneHtml = `
          <div class="ardeva-scene" style="position:absolute;inset:0;">
            <div class="scene-wheel-wrap" style="perspective:700px;">
              <div class="scene-wheel" style="width:160px;height:160px;border-radius:50%;background:conic-gradient(#10b981 0 33%,#f59e0b 33% 55%,#3b82f6 55% 78%,#8b5cf6 78% 100%);box-shadow:0 16px 64px rgba(16,185,129,0.4);border:6px solid rgba(255,255,255,0.15);"></div>
            </div>
          </div>`;
      } else if (nextTab === 'presupuesto') {
        sceneHtml = `
          <div class="ardeva-scene" style="position:absolute;inset:0;">
            <div style="display:flex;flex-direction:column;align-items:center;gap:20px;">
              <div class="scene-bars" style="display:flex;align-items:flex-end;gap:16px;height:140px;">
                <div class="scene-bar" style="width:20px;height:90px;background:#10b981;border-radius:5px 5px 0 0;"></div>
                <div class="scene-bar" style="width:20px;height:115px;background:#f59e0b;border-radius:5px 5px 0 0;"></div>
                <div class="scene-bar" style="width:20px;height:70px;background:#3b82f6;border-radius:5px 5px 0 0;"></div>
              </div>
              <div class="scene-budget-line" style="width:140px;height:3px;background:#334155;border-radius:2px;"></div>
              <div class="scene-budget-word" style="font-family:'Orbitron',sans-serif;font-size:1.8rem;font-weight:800;color:#10b981;letter-spacing:0.12em;text-shadow:0 0 20px rgba(16,185,129,0.3);">Presupuesto</div>
            </div>
          </div>`;
      } else if (nextTab === 'metas') {
        sceneHtml = `
          <div class="ardeva-scene" style="position:absolute;inset:0;">
            <div class="scene-target" style="position:relative;width:160px;height:160px;">
              <div class="scene-ring" style="position:absolute;inset:0;border:10px solid #10b981;border-radius:50%;"></div>
              <div class="scene-ring r2" style="position:absolute;inset:24px;border:8px solid #f43f5e;border-radius:50%;"></div>
              <div class="scene-ring r3" style="position:absolute;inset:44px;border:6px solid #fff;border-radius:50%;"></div>
              <div class="scene-ring r4" style="position:absolute;inset:60px;border:5px solid #f43f5e;border-radius:50%;"></div>
              <div class="scene-ring r5" style="position:absolute;inset:72px;border-radius:50%;background:#f43f5e;"></div>
              <div class="scene-dart" style="position:absolute;top:-30px;left:50%;width:5px;height:60px;background:#334155;transform-origin:top center;"></div>
              <div class="scene-ripple" style="position:absolute;inset:60px;border-radius:50%;border:3px solid #10b981;"></div>
              <div class="scene-ripple" style="position:absolute;inset:60px;border-radius:50%;border:2px solid #f43f5e;animation-delay:150ms;"></div>
            </div>
          </div>`;
      } else {
        // inicio: barrido suave con sweep-panel
        sceneHtml = `
          <div class="ardeva-scene ardeva-scene-inicio" style="position:absolute;inset:0;">
            <div class="sweep-panel"></div>
          </div>`;
      }

      stage.innerHTML = sceneHtml;
      document.body.appendChild(stage);

      // Fondo según tema
      const isDark = document.documentElement.classList.contains('dark');
      stage.style.background = isDark ? 'rgba(13,16,20,0.92)' : 'rgba(242,240,234,0.92)';
      stage.style.backdropFilter = 'blur(8px)';

      // Entrada
      requestAnimationFrame(() => requestAnimationFrame(() => {
        stage.classList.add('ardeva-stage-in');
        stage.style.opacity = '1';
      }));

      // Skip instantáneo
      let skipped = false;
      const skip = () => {
        if (skipped) return;
        skipped = true;
        if (onSwap) onSwap();
        stage.classList.add('ardeva-stage-out');
        setTimeout(() => stage.remove(), 200);
      };
      stage.addEventListener('click', skip, { once: true });
      const escHandler = e => { if (e.key === 'Escape') skip(); };
      document.addEventListener('keydown', escHandler, { once: true });

      // Swap programado
      let swapTimer = null;
      let outTimer = null;
      swapTimer = setTimeout(() => {
        if (skipped) return;
        if (onSwap) onSwap();
        stage.classList.add('ardeva-stage-out');
        outTimer = setTimeout(() => {
          stage.remove();
          document.removeEventListener('keydown', escHandler);
        }, reducedMode ? 100 : 220);
      }, t.swap);

      // Limpieza de seguridad
      setTimeout(() => {
        if (stage.parentNode) {
          stage.remove();
          document.removeEventListener('keydown', escHandler);
        }
      }, t.total + 400);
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
