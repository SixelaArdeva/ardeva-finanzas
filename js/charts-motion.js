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
  function showTip(html, x, y) {
    const t = ensureTip();
    t.innerHTML = html;
    t.classList.add('tip-on');
    const r = t.getBoundingClientRect();
    let tx = x + 14, ty = y - r.height - 10;
    if (tx + r.width > innerWidth - 8) tx = x - r.width - 14;
    if (ty < 8) ty = y + 18;
    t.style.left = tx + 'px';
    t.style.top = ty + 'px';
  }
  function hideTip() { if (tip) tip.classList.remove('tip-on'); }

  function tipHtmlFor(el) {
    const label = el.dataset.tipLabel || el.dataset.donutLabel || '';
    const value = el.dataset.tipValue || el.dataset.donutAmount || '';
    const pct = el.dataset.donutPct || '';
    const count = el.dataset.tipCount || el.dataset.donutCount || '';
    const prev = el.dataset.tipPrev || '';
    let h = `<div style="font-weight:800">${label}</div><div>${value}${pct ? ' · ' + pct : ''}</div>`;
    if (count) h += `<div style="opacity:.75">${count} mov.</div>`;
    if (prev) h += `<div style="opacity:.75;margin-top:2px">vs anterior: ${prev}</div>`;
    return h;
  }

  // ---------- Dona: secuencial con leyenda sincronizada ----------
  let donutSig = '';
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
    svg.dataset.lastDonutSig = sig;
    if (sig === donutSig) return;
    donutSig = sig;

    // Base track visible
    const baseTrack = svg.querySelector('.donut-base-track');
    if (baseTrack) baseTrack.style.opacity = '1';

    // Secuencia: cada segmento dibuja su arco + leyenda
    sorted.forEach((s, i) => {
      const delay = i * 260 * scale;
      const drawDur = (420 - i * 20) * scale;
      const dashArray = s.getAttribute('stroke-dasharray') || '';
      const dashOffset = s.getAttribute('stroke-dashoffset') || '0';
      const circ = parseFloat(dashArray.split(' ')[1] || '0') + parseFloat(dashArray.split(' ')[0] || '0');
      const segLen = parseFloat(dashArray.split(' ')[0] || '0');
      const startOffset = parseFloat(dashOffset) || 0;

      // Estado inicial: arco vacío
      s.style.strokeDasharray = `0 ${circ}`;
      s.style.strokeDashoffset = startOffset;
      s.style.opacity = '1';

      // Animar dibujo
      setTimeout(() => {
        s.style.transition = `stroke-dasharray ${drawDur}ms cubic-bezier(0.22,1,0.36,1), stroke-dashoffset ${drawDur}ms cubic-bezier(0.22,1,0.36,1), stroke-width 220ms ease, opacity 220ms ease, filter 220ms ease`;
        s.style.strokeDasharray = `${segLen} ${circ - segLen}`;
        s.style.strokeDashoffset = startOffset;
      }, delay);

      // Leyenda sincronizada (~140ms después)
      const row = document.querySelector(`.donut-legend-row[data-donut-slice="${CSS.escape(s.dataset.donutSlice)}"]`);
      if (row && !row.classList.contains('leg-in')) {
        setTimeout(() => row.classList.add('leg-in'), delay + 140 * scale);
      }
    });

    // Asegurar que todas las filas sin match aparezcan
    document.querySelectorAll('.donut-legend-row:not(.leg-in)').forEach((r, i) => {
      setTimeout(() => r.classList.add('leg-in'), sorted.length * 260 * scale + i * 50);
    });
  }

  function ensureLegend() {
    document.querySelectorAll('.donut-legend-row:not(.leg-in)').forEach((r, i) => {
      setTimeout(() => r.classList.add('leg-in'), i * 30);
    });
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

    // Clone del SVG saliente
    morphClone = document.createElement('div');
    morphClone.id = 'ardeva-chart-morph';
    morphClone.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;`;
    const clone = svg.cloneNode(true);
    clone.removeAttribute('id');
    clone.style.cssText = 'width:100%;height:100%;';
    morphClone.appendChild(clone);
    document.body.appendChild(morphClone);

    // Animación de salida según tipo
    const exitDur = (currentType === 'donut' ? 420 : currentType === 'bar' ? 350 : 380) * scale;
    morphClone.style.transition = `opacity ${exitDur}ms ease, transform ${exitDur}ms cubic-bezier(0.22,1,0.36,1), filter ${exitDur}ms ease`;

    if (currentType === 'donut') {
      // Dona → se desenrolla hacia abajo
      morphClone.style.transform = 'scaleY(0.3) translateY(20px)';
      morphClone.style.filter = 'blur(2px)';
    } else if (currentType === 'bar') {
      // Barras → se comprimen hacia los picos
      morphClone.style.transform = 'scaleY(0.6)';
      morphClone.style.filter = 'brightness(1.2)';
    } else {
      // Línea → se desvanece
      morphClone.style.opacity = '0.6';
      morphClone.style.transform = 'scaleX(0.9)';
    }

    requestAnimationFrame(() => requestAnimationFrame(() => {
      morphClone.style.opacity = '0';
      morphClone.style.transform = currentType === 'donut' ? 'scaleY(0.1) translateY(40px)' : 'scale(0.95)';
    }));

    // Swap a mitad de la transición
    const swapDelay = exitDur * 0.6;
    setTimeout(() => { try { done(); } catch (e) {} }, swapDelay);

    // Limpieza
    setTimeout(() => {
      if (morphClone && morphClone.parentNode) morphClone.remove();
      morphClone = null;
    }, exitDur + 200);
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
    setTimeout(() => svg.classList.remove('chart-enter'), 1100 * scale);
  }

  // ---------- Scan explícito ----------
  function scan(root) {
    const scope = root || document;
    scope.querySelectorAll('svg[data-chart-svg="donut"]').forEach(initDonut);
    scope.querySelectorAll('svg[data-chart-svg="bar"], svg[data-chart-svg="line"]').forEach(initTrend);
    ensureLegend();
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
    const t = e.target.closest('[data-donut-slice], [data-tip-label]');
    if (!t) return;
    if (t.dataset.donutSlice) {
      previewCat = t.dataset.donutSlice;
      applyFocusVisual(previewCat, false);
    }
    if (t.dataset.tipLabel !== undefined) {
      t.classList.add('tip-hot');
      showTip(tipHtmlFor(t), e.clientX, e.clientY);
    }
  }
  function onOut(e) {
    const t = e.target.closest('[data-donut-slice], [data-tip-label]');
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
    if (t.dataset.tipLabel !== undefined) {
      t.classList.remove('tip-hot');
      hideTip();
    }
  }
  function onMove(e) {
    const t = e.target.closest('[data-tip-label]');
    if (t && tip && tip.classList.contains('tip-on')) showTip(tipHtmlFor(t), e.clientX, e.clientY);
  }

  function init() {
    document.addEventListener('mouseover', onOver, true);
    document.addEventListener('mouseout', onOut, true);
    document.addEventListener('mousemove', onMove, true);
    scan(document);
  }

  CH.transitionChart = transitionChart;
  CH.scan = scan;
  CH.applyFocusVisual = applyFocusVisual;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
