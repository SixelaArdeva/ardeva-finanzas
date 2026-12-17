/* ARDEVA · charts-motion.js — Dona secuencial, foco con engrisado, tooltips y morphing (M4) */
(function () {
  'use strict';
  const CH = window.ARDEVA_CHARTS = {};
  const reduced = () => document.body.classList.contains('reduced-motion')
    || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ---------- Tooltip flotante ----------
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
    const pct = el.dataset.tipPrev !== undefined ? el.dataset.donutPct : (el.dataset.donutPct || '');
    const count = el.dataset.tipCount || el.dataset.donutCount || '';
    const prev = el.dataset.tipPrev || '';
    let h = `<div style="font-weight:800">${label}</div><div>${value}${pct ? ' · ' + pct : ''}</div>`;
    if (count) h += `<div style="opacity:.75">${count} mov.</div>`;
    if (prev) h += `<div style="opacity:.75;margin-top:2px">vs anterior: ${prev}</div>`;
    return h;
  }

  // ---------- Dona: secuencial + hover preview ----------
  let donutSig = '';
  function initDonut(svg) {
    const slices = Array.from(svg.querySelectorAll('.donut-seg'));
    if (!slices.length) return;
    const sig = slices.map(s => s.dataset.donutSlice + ':' + s.getAttribute('stroke-dasharray')).join('|');
    if (sig === donutSig) return; // mismo dataset: no repetir animación (p.ej. foco)
    donutSig = sig;
    if (reduced()) { slices.forEach(s => s.classList.add('leg-in')); return; }

    // Aparición secuencial color por color (opacity + scale elástico, stagger 90ms)
    slices.forEach((s, i) => {
      s.style.opacity = '0';
      s.style.transformBox = 'fill-box';
      s.style.transformOrigin = 'center';
      s.style.transform = 'scale(0.55)';
      s.style.transition = 'opacity 480ms ease, transform 520ms cubic-bezier(0.34,1.56,0.64,1), stroke-width 220ms ease, filter 220ms ease';
      s.style.transitionDelay = (i * 90) + 'ms, ' + (i * 90) + 'ms, 0ms, 0ms';
      requestAnimationFrame(() => requestAnimationFrame(() => {
        s.style.opacity = '';
        s.style.transform = '';
        setTimeout(() => { s.style.transitionDelay = ''; s.style.transition = 'stroke-width 220ms ease, opacity 220ms ease, filter 220ms ease'; }, i * 90 + 560);
      }));
    });
    // Leyenda: leg-in siempre (sobrevive re-renders por foco); stagger solo en 1ra vez
    const rows = document.querySelectorAll('.donut-legend-row');
    rows.forEach((r, i) => {
      if (r.classList.contains('leg-in')) return;
      const fresh = !r.dataset.legSeen;
      r.dataset.legSeen = '1';
      setTimeout(() => r.classList.add('leg-in'), fresh ? (140 + i * 90 + 40) : (i * 30));
    });
  }

  function ensureLegend() {
    document.querySelectorAll('.donut-legend-row:not(.leg-in)').forEach((r, i) => {
      setTimeout(() => r.classList.add('leg-in'), i * 30);
    });
  }

  // Hover preview (sin re-render): engrisa hermanos y actualiza centro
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
      // restaurar centro al total
      const totalVal = svg.querySelector('.donut-seg');
      // El total real no está en attrs; lo leemos del primer render vía data en svg
      const tv = svg.dataset.totalValue, tp = svg.dataset.totalPct;
      if (tv !== undefined) {
        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        set('donut-center-label', 'Total');
        set('donut-center-value', tv);
        set('donut-center-pct', tp || '100%');
      }
    }
  }

  // ---------- Morph entre gráficas ----------
  let morphClone = null;
  function transitionChart(nextId, done) {
    const svg = document.querySelector('svg[data-chart-svg]');
    if (!svg || reduced() || typeof done !== 'function') { done && done(); return; }
    const r = svg.getBoundingClientRect();
    morphClone = document.createElement('div');
    morphClone.id = 'ardeva-chart-morph';
    morphClone.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;`;
    const clone = svg.cloneNode(true);
    clone.removeAttribute('id');
    clone.style.cssText = 'width:100%;height:100%;';
    morphClone.appendChild(clone);
    document.body.appendChild(morphClone);
    requestAnimationFrame(() => requestAnimationFrame(() => morphClone.classList.add('morph-out')));
    setTimeout(() => { try { done(); } catch (e) {} }, 140);
    setTimeout(() => { if (morphClone && morphClone.parentNode) morphClone.remove(); morphClone = null; }, 560);
  }

  // ---------- Entrada de barras/línea ----------
  function initTrend(svg) {
    if (reduced()) return;
    const mode = svg.dataset.chartSvg;
    const sig = mode + ':' + svg.innerHTML.length + ':' + (svg.querySelector('.chart-bar-rect') ? svg.querySelectorAll('.chart-bar-rect').length : svg.querySelectorAll('.chart-line-dot').length);
    if (svg.dataset.chartSig === sig) return;
    svg.dataset.chartSig = sig;
    svg.classList.add('chart-enter');
    setTimeout(() => svg.classList.remove('chart-enter'), 1100);
  }

  // ---------- Scan principal ( MutationObserver ) ----------
  function scan(root) {
    const scope = root || document;
    scope.querySelectorAll('svg[data-chart-svg="donut"]').forEach(initDonut);
    scope.querySelectorAll('svg[data-chart-svg="bar"], svg[data-chart-svg="line"]').forEach(initTrend);
    ensureLegend();
    // Guardar totales del donut para restaurar preview
    const d = scope.querySelector('svg[data-chart-svg="donut"]');
    if (d && d.dataset.totalValue === undefined) {
      const tv = document.getElementById('donut-center-value');
      const tp = document.getElementById('donut-center-pct');
      if (tv) d.dataset.totalValue = tv.textContent;
      if (tp) d.dataset.totalPct = tp.textContent;
    }
  }

  // ---------- Event delegation ----------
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
    // Ignorar mouseout hacia un hijo del mismo elemento (botones con spans)
    if (e.relatedTarget && t.contains(e.relatedTarget)) return;
    if (t.dataset.donutSlice) {
      previewCat = null;
      // Si hay foco confirmado (panel abierto), restaurar a ese; si no, limpiar
      const panel = document.querySelector('[data-cat-focus-panel]');
      if (panel) {
        // re-aplicar foco confirmado desde el DOM server-rendered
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
    const main = document.getElementById('main-content');
    if (main) {
      new MutationObserver(() => scan(main)).observe(main, { childList: true });
    }
    document.addEventListener('mouseover', onOver, true);
    document.addEventListener('mouseout', onOut, true);
    document.addEventListener('mousemove', onMove, true);
    scan(document);
  }

  CH.transitionChart = transitionChart;
  CH.scan = scan;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
