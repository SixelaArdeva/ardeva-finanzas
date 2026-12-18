/* ARDEVA · charts-motion.js — Dona, tooltips y morphing sin MutationObserver */
(function () {
  'use strict';
  const CH = window.ARDEVA_CHARTS = {};
  const reduced = () => document.body.classList.contains('reduced-motion')
    || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  function timeScale() {
    try {
      const raw = localStorage.getItem('ardeva_finanzas_v2');
      const lv = raw ? (JSON.parse(raw)?.settings?.motionLevel || 'cinematic') : 'cinematic';
      if (lv === 'subtle') return 0;
      if (lv === 'agile') return 0.48;
      return 1.0;
    } catch (e) { return 1.0; }
  }

  // ---------- Tooltip ----------
  let tip = null;
  function ensureTip() {
    if (!tip) {
      tip = document.createElement('div');
      tip.id = 'ardeva-chart-tooltip';
      document.body.appendChild(tip);
    }
    return tip;
  }
  // Ancla = punto exacto en coords de pantalla; la flecha (--arrow-x) apunta siempre a él
  function showTip(html, ax, ay) {
    const t = ensureTip();
    t.innerHTML = html;
    t.classList.add('tip-on');
    t.classList.remove('tip-below');
    const r = t.getBoundingClientRect();
    const w = r.width, h = r.height;
    let top = ay - h - 14;
    let below = false;
    if (top < 8) { top = ay + 16; below = true; }
    if (top + h > innerHeight - 8) top = Math.max(8, innerHeight - h - 8);
    let left = Math.max(12, Math.min(ax - w / 2, innerWidth - w - 12));
    t.style.left = left + 'px';
    t.style.top = top + 'px';
    t.style.setProperty('--arrow-x', Math.max(10, Math.min(ax - left, w - 10)) + 'px');
    t.classList.toggle('tip-below', below);
  }
  function hideTip() { if (tip) tip.classList.remove('tip-on', 'tip-below'); }

  // HTML estructurado: nuevo formato data-tip-* o fallback legado
  function tipHtmlFor(el) {
    const d = el.dataset || {};
    if (d.tipTitle !== undefined || d.tipKind !== undefined || d.tipAmount !== undefined) {
      let h = '';
      if (d.tipTitle) h += `<div class="tip-title">${d.tipTitle}</div>`;
      if (d.tipKind) h += `<div class="tip-kind">${d.tipKind}</div>`;
      if (d.tipAmount) h += `<div class="tip-amount">${d.tipAmount}</div>`;
      if (d.tipCount) h += `<div class="tip-count">${d.tipCount}</div>`;
      if (d.tipDelta) h += `<div class="tip-delta ${d.tipDeltaCls || ''}">${d.tipDelta}</div>`;
      if (h) return h;
    }
    const label = d.tipLabel || d.donutLabel || '';
    const value = d.tipValue || d.donutAmount || '';
    const pct = d.donutPct || '';
    const count = d.tipCount || d.donutCount || '';
    const prev = d.tipPrev || '';
    let h = `<div class="tip-title">${label}</div><div class="tip-amount">${value}${pct ? ' · ' + pct : ''}</div>`;
    if (count) h += `<div class="tip-count">${count} mov.</div>`;
    if (prev) h += `<div class="tip-delta tip-delta-pos">vs anterior: ${prev}</div>`;
    return h;
  }

  // Convierte coords del viewBox SVG a píxeles de pantalla (sin depender de transforms)
  function svgPointToScreen(svg, x, y) {
    const r = svg.getBoundingClientRect();
    const vb = svg.viewBox && svg.viewBox.baseVal;
    const hasVb = vb && vb.width > 0;
    const scaleX = r.width / (hasVb ? vb.width : r.width);
    const scaleY = r.height / (hasVb ? vb.height : r.height);
    return {
      x: r.left + ((x || 0) - (hasVb ? vb.x : 0)) * scaleX,
      y: r.top + ((y || 0) - (hasVb ? vb.y : 0)) * scaleY
    };
  }

  // ---------- Hitboxes de columna: highlight + guía + halo + tooltip anclado ----------
  let activeHit = null;
  let haloEl = null;
  function clearHit() {
    if (activeHit) {
      const svg = activeHit.svg;
      svg.querySelectorAll('.is-lit').forEach(el => el.classList.remove('is-lit'));
      const guide = svg.querySelector('.summary-hover-guide');
      if (guide) guide.classList.remove('is-on');
    }
    if (haloEl && haloEl.parentNode) haloEl.remove();
    haloEl = null;
    activeHit = null;
  }
  function applyHit(col) {
    const svg = col.closest('svg');
    if (!svg) return;
    const idx = col.dataset.idx;
    clearHit();
    activeHit = { svg, col, idx };

    // Resaltar SOLO la barra/punto de esa columna
    const target = svg.querySelector(`.chart-bar-rect[data-idx="${idx}"], .chart-line-dot[data-idx="${idx}"]`);
    if (target) target.classList.add('is-lit');

    // Guía vertical en x_i exacto
    const gx = parseFloat(col.dataset.tipX);
    const guide = svg.querySelector('.summary-hover-guide');
    if (guide && !isNaN(gx)) {
      guide.setAttribute('x1', gx.toFixed(1));
      guide.setAttribute('x2', gx.toFixed(1));
      guide.classList.add('is-on');
    }

    // Halo concéntrico para puntos de línea (coords SVG exactas → 0px deriva)
    const mode = svg.dataset.chartSvg;
    if (mode === 'line') {
      const dot = svg.querySelector(`.chart-line-dot[data-idx="${idx}"]`);
      if (dot) {
        haloEl = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        haloEl.setAttribute('class', 'summary-dot-halo');
        haloEl.setAttribute('cx', dot.getAttribute('cx'));
        haloEl.setAttribute('cy', dot.getAttribute('cy'));
        haloEl.setAttribute('r', '9');
        haloEl.setAttribute('stroke', dot.getAttribute('stroke') || '#10B981');
        haloEl.style.transformBox = 'fill-box';
        haloEl.style.transformOrigin = 'center';
        svg.appendChild(haloEl);
      }
    }

    // Tooltip anclado al punto/dato exacto (coords viewBox → pantalla)
    const ax = parseFloat(col.dataset.tipX);
    const ay = parseFloat(col.dataset.tipY);
    const pt = svgPointToScreen(svg, isNaN(ax) ? 0 : ax, isNaN(ay) ? 0 : ay);
    showTip(tipHtmlFor(col), pt.x, pt.y);
  }

  // ---------- Dona: secuencial con leyenda sincronizada ----------
  function initDonut(svg) {
    const slices = Array.from(svg.querySelectorAll('.donut-seg'));
    if (!slices.length) return;
    const scale = timeScale();
    if (scale === 0 || reduced()) {
      slices.forEach(s => s.style.opacity = '1');
      document.querySelectorAll('.donut-legend-row').forEach(r => r.classList.add('leg-in'));
      return;
    }
    // Ordenar por tamaño (mayor primero)
    const sorted = slices.slice().sort((a, b) => {
      const da = parseFloat(a.getAttribute('stroke-dasharray') || '0');
      const db = parseFloat(b.getAttribute('stroke-dasharray') || '0');
      return db - da;
    });
    const sig = sorted.map(s => s.dataset.donutSlice + ':' + s.getAttribute('stroke-dasharray')).join('|');
    // Replay por elemento SVG: cada re-render/reentrada dibuja de nuevo
    if (svg.dataset.donutSigDone === sig) return;
    svg.dataset.donutSigDone = sig;

    // Base track visible
    const baseTrack = svg.querySelector('.donut-base-track');
    if (baseTrack) baseTrack.style.opacity = '1';

    // Secuencia: cada segmento dibuja su arco + leyenda (~320ms stagger, ~2s total)
    sorted.forEach((s, i) => {
      const delay = i * 320 * scale;
      const drawDur = Math.max(280, (430 - i * 15)) * scale;
      const parts = (s.getAttribute('stroke-dasharray') || '').trim().split(/\s+/).map(Number);
      const segLen = parts[0] || 0;
      const rest = parts.slice(1).reduce((a, b) => a + b, 0);
      const circ = segLen + rest;
      const startOffset = parseFloat(s.getAttribute('stroke-dashoffset')) || 0;

      // Estado inicial: arco vacío (nunca invisible tras fallback)
      s.style.strokeDasharray = `0 ${circ}`;
      s.style.strokeDashoffset = startOffset;
      s.style.opacity = '1';

      const from = { strokeDasharray: `0 ${circ}`, strokeDashoffset: startOffset };
      const to = { strokeDasharray: `${segLen} ${Math.max(0, circ - segLen)}`, strokeDashoffset: startOffset };
      if (s.animate) {
        // WAAPI fill:'both' → backwards durante el delay (arco vacío) y forwards al terminar (visible)
        s.animate([from, to], { duration: drawDur, delay, easing: 'cubic-bezier(0.22,1,0.36,1)', fill: 'both' });
      } else {
        // Fallback: transición CSS con delay
        s.style.transition = `stroke-dasharray ${drawDur}ms cubic-bezier(0.22,1,0.36,1) ${delay}ms, stroke-dashoffset ${drawDur}ms cubic-bezier(0.22,1,0.36,1) ${delay}ms, stroke-width 220ms ease, opacity 220ms ease, filter 220ms ease`;
        s.style.strokeDasharray = `${segLen} ${Math.max(0, circ - segLen)}`;
        setTimeout(() => { s.style.transition = ''; }, delay + drawDur + 80);
      }

      // Leyenda sincronizada (~140ms después del inicio del arco)
      const row = document.querySelector(`.donut-legend-row[data-donut-slice="${CSS.escape(s.dataset.donutSlice)}"]`);
      if (row && !row.classList.contains('leg-in')) {
        setTimeout(() => row.classList.add('leg-in'), delay + 140 * scale);
      }
    });

    // Remate: cualquier fila de leyenda sin segmento aparece al final de la secuencia
    setTimeout(() => {
      document.querySelectorAll('.donut-legend-row:not(.leg-in)').forEach(r => r.classList.add('leg-in'));
    }, sorted.length * 320 * scale + 700 * scale);
  }

  // ---------- Foco dona ----------
  let previewCat = null;
  function applyFocusVisual(catId, committed) {
    const svg = document.querySelector('svg[data-chart-svg="donut"]');
    if (!svg) return;
    const slices = svg.querySelectorAll('.donut-seg');
    const rows = document.querySelectorAll('.donut-legend-row');
    slices.forEach(s => {
      const id = s.dataset.donutSlice;
      s.classList.toggle('is-active', id === catId);
      s.classList.toggle('is-dim', !!catId && id !== catId);
    });
    rows.forEach(r => {
      const id = r.dataset.donutSlice;
      r.classList.toggle('is-active', id === catId);
      r.classList.toggle('is-dim', !!catId && id !== catId);
    });
    if (catId) {
      const src = svg.querySelector(`.donut-seg[data-donut-slice="${CSS.escape(catId)}"]`) || document.querySelector(`.donut-legend-row[data-donut-slice="${CSS.escape(catId)}"]`);
      if (src) {
        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        set('donut-center-label', src.dataset.donutLabel || '');
        set('donut-center-value', src.dataset.donutAmount || '');
        set('donut-center-pct', src.dataset.donutPct || '');
      }
      svg.classList.add('has-donut-focus');
    } else {
      svg.classList.remove('has-donut-focus');
      const tv = svg.dataset.totalValue, tp = svg.dataset.totalPct;
      if (tv !== undefined) {
        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        set('donut-center-label', 'Total');
        set('donut-center-value', tv);
        set('donut-center-pct', tp || '100%');
      }
    }
  }

  // ---------- Morph real entre gráficas ----------
  let morphClone = null;
  function transitionChart(nextId, done) {
    const svg = document.querySelector('svg[data-chart-svg]');
    const scale = timeScale();
    if (!svg || scale === 0 || reduced() || typeof done !== 'function') { done && done(); return; }

    const currentType = svg.dataset.chartSvg;
    const r = svg.getBoundingClientRect();

    // Clone del SVG saliente dentro del stage
    morphClone = document.createElement('div');
    morphClone.id = 'ardeva-chart-morph';
    morphClone.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;`;
    const clone = svg.cloneNode(true);
    clone.removeAttribute('id');
    clone.style.cssText = 'width:100%;height:100%;';
    morphClone.appendChild(clone);
    document.body.appendChild(morphClone);

    const exitDur = ({ donut: 460, bar: 400, line: 430, area: 430 })[currentType] || 420;
    const dur = exitDur * scale;

    // ---- Salida direccional del clon (WAAPI, fill forwards) ----
    if (currentType === 'donut') {
      // La dona se desenrolla: cada arco se vacía de derecha a izquierda
      clone.querySelectorAll('.donut-seg').forEach((s, i) => {
        const parts = (s.getAttribute('stroke-dasharray') || '').trim().split(/\s+/).map(Number);
        const segLen = parts[0] || 0;
        const rest = parts.slice(1).reduce((a, b) => a + b, 0);
        const circ = segLen + rest;
        const off = s.getAttribute('stroke-dashoffset') || '0';
        if (s.animate) {
          s.animate(
            [{ strokeDasharray: `${segLen} ${rest}`, strokeDashoffset: off },
             { strokeDasharray: `0 ${circ}`, strokeDashoffset: off }],
            { duration: dur * 0.8, delay: i * 30 * scale, easing: 'cubic-bezier(0.55,0,0.85,0.4)', fill: 'forwards' });
        }
      });
    } else if (currentType === 'bar') {
      // Las barras se comprimen hacia la base en ola (se convierten en puntos bajos)
      clone.querySelectorAll('.chart-bar-rect').forEach((b) => {
        const bi = parseInt(b.style.getPropertyValue('--bar-i'), 10) || 0;
        if (b.animate) {
          b.animate([{ transform: 'scaleY(1)', opacity: 0.9 }, { transform: 'scaleY(0.1)', opacity: 0.4 }],
            { duration: dur * 0.75, delay: bi * 28 * scale, easing: 'cubic-bezier(0.5,0,0.75,0.4)', fill: 'forwards' });
        }
      });
    } else {
      // Línea/área: el trazo se retrae de derecha a izquierda y los puntos se apagan
      const poly = clone.querySelector('.chart-line-poly, polyline');
      if (poly && poly.getTotalLength) {
        const len = poly.getTotalLength();
        poly.style.strokeDasharray = len;
        poly.style.strokeDashoffset = 0;
        if (poly.animate) {
          poly.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: len }],
            { duration: dur * 0.9, easing: 'cubic-bezier(0.6,0,0.8,0.4)', fill: 'forwards' });
        }
      }
      clone.querySelectorAll('.chart-line-dot, .chart-end-dot').forEach((d, i) => {
        const di = parseInt(d.style.getPropertyValue('--dot-i'), 10) || i;
        if (d.animate) {
          d.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0)', opacity: 0 }],
            { duration: dur * 0.45, delay: di * 22 * scale, easing: 'ease-in', fill: 'forwards' });
        }
      });
    }

    // Fundido del contenedor: solapa con la entrada del nuevo gráfico
    morphClone.style.transition = `opacity ${Math.round(dur * 0.85)}ms ease ${Math.round(dur * 0.3)}ms, transform ${Math.round(dur * 0.85)}ms cubic-bezier(0.22,1,0.36,1) ${Math.round(dur * 0.3)}ms`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      morphClone.style.opacity = '0';
      morphClone.style.transform = (currentType === 'line' || currentType === 'area') ? 'scaleX(0.94)' : 'scale(0.94) translateY(10px)';
    }));

    // Swap a ~55% para que la entrada del nuevo gráfico se solape con la salida
    const swapDelay = dur * 0.55;
    setTimeout(() => { try { done(); } catch (e) {} }, swapDelay);

    // Limpieza garantizada
    setTimeout(() => {
      if (morphClone && morphClone.parentNode) morphClone.remove();
      morphClone = null;
    }, dur + 320);
  }

  // ---------- Entrada barras/línea ----------
  function initTrend(svg) {
    const scale = timeScale();
    if (scale === 0 || reduced()) return;
    const mode = svg.dataset.chartSvg;
    const sig = mode + ':' + svg.innerHTML.length + ':' + (svg.querySelector('.chart-bar-rect') ? svg.querySelectorAll('.chart-bar-rect').length : svg.querySelectorAll('.chart-line-dot').length);
    if (svg.dataset.chartSig === sig) return;
    svg.dataset.chartSig = sig;
    svg.classList.add('chart-enter');

    // Línea: dibujo progresivo por longitud real del trazo
    const poly = svg.querySelector('.chart-line-poly');
    if (poly && poly.getTotalLength) {
      const len = poly.getTotalLength();
      poly.style.strokeDasharray = len;
      poly.style.strokeDashoffset = len;
      poly.style.transition = `stroke-dashoffset ${Math.round(700 * scale)}ms cubic-bezier(0.22,1,0.36,1) ${Math.round(150 * scale)}ms`;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        poly.style.strokeDashoffset = '0';
        setTimeout(() => { poly.style.strokeDasharray = ''; poly.style.strokeDashoffset = ''; poly.style.transition = ''; }, 700 * scale + 500);
      }));
    }

    setTimeout(() => svg.classList.remove('chart-enter'), 1100 * scale);
  }

  // ---------- Scan explícito ----------
  function scan(root) {
    const scope = root || document;
    scope.querySelectorAll('svg[data-chart-svg="donut"]').forEach(initDonut);
    scope.querySelectorAll('svg[data-chart-svg="bar"], svg[data-chart-svg="line"]').forEach(initTrend);
    const d = scope.querySelector('svg[data-chart-svg="donut"]');
    if (d && d.dataset.totalValue === undefined) {
      const tv = document.getElementById('donut-center-value');
      const tp = document.getElementById('donut-center-pct');
      if (tv) d.dataset.totalValue = tv.textContent;
      if (tp) d.dataset.totalPct = tp.textContent;
    }
  }

  // ---------- Delegación ----------
  function onOver(e) {
    // 1) Hitbox de columna de tendencia: highlight + guía + tooltip anclado al dato
    const hit = e.target.closest && e.target.closest('.summary-hit-col');
    if (hit) { applyHit(hit); return; }

    const t = e.target.closest && e.target.closest('[data-tip-title], [data-tip-label], [data-donut-slice]');
    if (!t) return;
    if (t.dataset.donutSlice) {
      previewCat = t.dataset.donutSlice;
      applyFocusVisual(previewCat, false);
    }
    if (t.dataset.tipLabel !== undefined || t.dataset.tipTitle !== undefined || t.dataset.donutLabel !== undefined) {
      showTip(tipHtmlFor(t), e.clientX, e.clientY);
    }
  }
  function onOut(e) {
    // Salida de hitbox: si el puntero entra a otra columna del mismo SVG, applyHit se encarga
    const hit = e.target.closest && e.target.closest('.summary-hit-col');
    if (hit) {
      const rel = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.summary-hit-col');
      if (rel && rel.closest('svg') === hit.closest('svg')) return;
      clearHit();
      hideTip();
      return;
    }
    const t = e.target.closest && e.target.closest('[data-tip-title], [data-tip-label], [data-donut-slice]');
    if (!t) return;
    if (e.relatedTarget && t.contains(e.relatedTarget)) return;
    if (t.dataset.donutSlice) {
      previewCat = null;
      const panel = document.querySelector('[data-cat-focus-panel]');
      if (panel) {
        const active = document.querySelector('.donut-legend-row.is-active, .donut-seg.is-active');
        applyFocusVisual(active ? active.dataset.donutSlice : null, true);
      } else {
        applyFocusVisual(null, false);
      }
    }
    hideTip();
  }
  function onMove(e) {
    // Tooltip sigue al cursor SOLO en elementos genéricos (nunca en hitcols ya ancladas al dato)
    const t = e.target.closest && e.target.closest('[data-tip-title], [data-tip-label]');
    if (t && !t.classList.contains('summary-hit-col') && tip && tip.classList.contains('tip-on')) {
      showTip(tipHtmlFor(t), e.clientX, e.clientY);
    }
  }

  function init() {
    document.addEventListener('mouseover', onOver, true);
    document.addEventListener('mouseout', onOut, true);
    document.addEventListener('mousemove', onMove, true);
    // Ocultar limpio en scroll, cambio de pestaña o Escape
    window.addEventListener('scroll', () => { hideTip(); clearHit(); }, { passive: true, capture: true });
    document.addEventListener('click', e => {
      if (e.target.closest && e.target.closest('[data-tab]')) { hideTip(); clearHit(); }
    }, true);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { hideTip(); clearHit(); } }, true);
    scan(document);
  }

  CH.transitionChart = transitionChart;
  CH.scan = scan;
  CH.applyFocusVisual = applyFocusVisual;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
