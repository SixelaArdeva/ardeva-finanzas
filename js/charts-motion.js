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
  function showTip(html, ax, ay, accent) {
    const t = ensureTip();
    t.innerHTML = html;
    t.classList.add('tip-on');
    t.classList.remove('tip-below');
    const tw = t.offsetWidth, th = t.offsetHeight;
    const margin = 12;
    const rawLeft = ax - tw / 2;
    const left = Math.max(margin, Math.min(window.innerWidth - tw - margin, rawLeft));
    const placeBelow = (ay - th - 16) < margin;
    const top = placeBelow ? ay + 16 : ay - th - 14;
    t.style.left = left + 'px';
    t.style.top = top + 'px';
    const arrowLeft = Math.max(16, Math.min(tw - 16, ax - left));
    t.style.setProperty('--arrow-x', arrowLeft + 'px');
    t.style.setProperty('--tip-accent', accent || '#10B981');
    t.classList.toggle('tip-below', placeBelow);
  }
  function hideTip() { if (tip) tip.classList.remove('tip-on', 'tip-below'); }

  // HTML estructurado: nuevo formato data-tip-* o fallback legado
  function tipHtmlFor(el) {
    const d = el.dataset || {};
    if (d.tipTitle !== undefined || d.tipKind !== undefined || d.tipAmount !== undefined) {
      let h = '<div class="tip-accent-line"></div>';
      if (d.tipTitle) h += `<div class="tip-head"><span class="tip-dot"></span><span class="tip-title">${d.tipTitle}</span></div>`;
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

  // V6.3: coordenada SVG → pantalla PIXEL-EXACTA vía getScreenCTM (maneja letterboxing de viewBox)
  function svgPointToScreen(svg, x, y) {
    try {
      const pt = svg.createSVGPoint();
      pt.x = Number(x) || 0;
      pt.y = Number(y) || 0;
      const ctm = svg.getScreenCTM();
      if (ctm) {
        const sp = pt.matrixTransform(ctm);
        return { x: sp.x, y: sp.y };
      }
    } catch (e) { /* fallback abajo */ }
    const r = svg.getBoundingClientRect();
    const vb = svg.viewBox && svg.viewBox.baseVal;
    const hasVb = vb && vb.width > 0;
    return {
      x: r.left + ((x || 0) - (hasVb ? vb.x : 0)) * (r.width / (hasVb ? vb.width : r.width)),
      y: r.top + ((y || 0) - (hasVb ? vb.y : 0)) * (r.height / (hasVb ? vb.height : r.height))
    };
  }

  // V6.4: formato CLP local es-CL para tooltips compuestos (formatCLP vive en el IIFE principal)
  function clp(v, opts) {
    opts = opts || {};
    const n = Math.round(Number(v) || 0);
    const s = Math.abs(n).toLocaleString('es-CL');
    let p = '$';
    if (n < 0) p = '-$';
    else if (opts.sign && n > 0) p = '+$';
    return p + s + (opts.suffix ? ' CLP' : '');
  }

  // ---------- Hitboxes de columna: highlight + guía + halo + tooltip anclado ----------
  let activeHit = null;
  let haloEl = null;
  function clearCurveHit() {
    if (!activeCurveSvg) return;
    const svg = activeCurveSvg;
    const guide = svg.querySelector('.summary-hover-guide');
    if (guide) guide.classList.remove('is-on');
    const dot = svg.querySelector('.inicio-scrub-dot');
    const halo = svg.querySelector('.inicio-scrub-halo');
    if (dot) dot.setAttribute('opacity', '0');
    if (halo) halo.classList.remove('is-on');
    activeCurveSvg = null;
  }
  let activeCurveSvg = null;
  function clearHit() {
    clearCurveHit();
    if (activeHit) {
      const svg = activeHit.svg;
      svg.querySelectorAll('.is-lit').forEach(el => el.classList.remove('is-lit'));
      svg.querySelectorAll('.chart-bar-rect.is-dim').forEach(el => el.classList.remove('is-dim'));
      const guide = svg.querySelector('.summary-hover-guide');
      if (guide) guide.classList.remove('is-on');
      if (svg._barPulse && svg._barPulse.parentNode) svg._barPulse.remove();
      svg._barPulse = null;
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
    let accent = null;
    const mode = svg.dataset.chartSvg;

    // Modo barras: aura "pálpito" expandida 3px (solo arriba, jamás bajo $0) + dim de hermanas
    if (mode === 'bar' && target) {
      placeBarPulse(svg, target);
      svg.querySelectorAll('.chart-bar-rect').forEach(b => b.classList.toggle('is-dim', b !== target));
      accent = target.getAttribute('fill');
    }

    // Guía vertical en x_i exacto
    const gx = parseFloat(col.dataset.tipX);
    const guide = svg.querySelector('.summary-hover-guide');
    if (guide && !isNaN(gx)) {
      guide.setAttribute('x1', gx.toFixed(1));
      guide.setAttribute('x2', gx.toFixed(1));
      guide.classList.add('is-on');
    }

    // Halo concéntrico para puntos de línea (coords SVG exactas → 0px deriva)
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
        accent = dot.getAttribute('stroke');
      }
    }

    // Tooltip anclado al punto/dato exacto (getScreenCTM → pantalla, pixel-perfect)
    let ax = parseFloat(col.dataset.tipX);
    let ay = parseFloat(col.dataset.tipY);
    if (mode === 'bar' && target) {
      const th = parseFloat(target.getAttribute('height')) || 0;
      if (th < 10) ay -= 8; // barras diminutas/$0: anclar un poco sobre la baseline
    }
    const pt = svgPointToScreen(svg, isNaN(ax) ? 0 : ax, isNaN(ay) ? 0 : ay);
    showTip(tipHtmlFor(col), pt.x, pt.y, accent);
  }

  // Aura "pálpito" detrás de una barra (Resumen barras y Flujo de 6 meses)
  function placeBarPulse(svg, target) {
    let pulse = svg._barPulse;
    if (!pulse || pulse.parentNode !== svg) {
      pulse = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      pulse.setAttribute('class', 'summary-bar-pulse');
      pulse.setAttribute('pointer-events', 'none');
      svg._barPulse = pulse;
    }
    const bx = parseFloat(target.getAttribute('x')) || 0;
    const by = parseFloat(target.getAttribute('y')) || 0;
    const bw = parseFloat(target.getAttribute('width')) || 0;
    const bh = parseFloat(target.getAttribute('height')) || 0;
    pulse.setAttribute('x', (bx - 3).toFixed(1));
    pulse.setAttribute('y', Math.max(0, by - 3).toFixed(1));
    pulse.setAttribute('width', (bw + 6).toFixed(1));
    pulse.setAttribute('height', (bh + 3).toFixed(1)); // +3 solo arriba: el fondo queda en la baseline
    pulse.setAttribute('rx', '6');
    pulse.setAttribute('fill', target.getAttribute('fill') || '#10B981');
    pulse.setAttribute('opacity', '0.5');
    // Insertar detrás de la primera barra: las .flow-bar viven dentro de <g>, hay que subir al hijo directo del svg
    let anchor = svg.querySelector('.chart-bar-rect, .flow-bar');
    while (anchor && anchor.parentNode !== svg) anchor = anchor.parentNode;
    if (anchor) svg.insertBefore(pulse, anchor);
    else svg.appendChild(pulse);
  }

  // ---------- V6.4 · Scrubbing día a día en la curva de Inicio ----------
  function curveTipHtml(col) {
    const d = col.dataset || {};
    const day = +d.day || 0, total = +d.totalDays || 0;
    const cum = +d.cum || 0, daily = +d.daily || 0, cnt = +d.count || 0, budget = +d.budget || 0;
    let h = '<div class="tip-accent-line"></div>';
    h += `<div class="tip-head"><span class="tip-dot"></span><span class="tip-title">${d.label || ''}</span></div>`;
    h += `<div class="tip-kind">Día ${day} de ${total} · Acumulado</div>`;
    h += `<div class="tip-amount">${clp(cum, { suffix: true })}</div>`;
    h += daily > 0
      ? `<div class="tip-count">+${clp(daily)} ese día · ${cnt} ${cnt === 1 ? 'movimiento' : 'movimientos'}</div>`
      : `<div class="tip-count">Sin gastos ese día · curva estable</div>`;
    if (budget > 0) {
      if (cum <= budget) h += `<div class="tip-delta tip-delta-pos">Quedan ${clp(budget - cum)} de tu presupuesto</div>`;
      else h += `<div class="tip-delta tip-delta-neg">Excedido en ${clp(cum - budget)} ese día</div>`;
    }
    return h;
  }

  function applyCurveHit(col) {
    const svg = col.closest('svg');
    if (!svg) return;
    clearHit();
    activeCurveSvg = svg;
    const x = parseFloat(col.dataset.x) || 0;
    const y = parseFloat(col.dataset.y) || 0;
    // Guía vertical + scrubber dot/halo deslizándose al punto exacto de la curva
    const guide = svg.querySelector('.summary-hover-guide');
    if (guide) {
      guide.setAttribute('x1', x.toFixed(1));
      guide.setAttribute('x2', x.toFixed(1));
      guide.classList.add('is-on');
    }
    const dot = svg.querySelector('.inicio-scrub-dot');
    const halo = svg.querySelector('.inicio-scrub-halo');
    if (dot) {
      dot.setAttribute('cx', x.toFixed(1));
      dot.setAttribute('cy', y.toFixed(1));
      dot.setAttribute('opacity', '1');
    }
    if (halo) {
      halo.setAttribute('cx', x.toFixed(1));
      halo.setAttribute('cy', y.toFixed(1));
      halo.classList.add('is-on');
    }
    // Tooltip clavado al punto exacto de la curva (getScreenCTM)
    const pt = svgPointToScreen(svg, x, y);
    showTip(curveTipHtml(col), pt.x, pt.y, col.dataset.accent || '#d97706');
  }

  // ---------- V6.4 · Barras de flujo de 6 meses (Ingresos/Gastos/Flujo neto) ----------
  function flowTipHtml(bar) {
    const d = bar.dataset || {};
    const inc = +d.flowInc || 0, exp = +d.flowExp || 0, net = inc - exp;
    let h = '<div class="tip-accent-line"></div>';
    h += `<div class="tip-head"><span class="tip-dot"></span><span class="tip-title">${d.flowMonth || ''}</span></div>`;
    h += `<div class="tip-kind">Flujo del mes</div>`;
    h += `<div class="tip-amount">${net >= 0 ? '+' : ''}${clp(net, { suffix: true })}</div>`;
    h += `<div class="tip-count">Ingresos ${clp(inc, { suffix: true })} · Gastos ${clp(exp, { suffix: true })}</div>`;
    return h;
  }

  function applyFlowHit(bar) {
    const svg = bar.closest('svg');
    if (!svg) return;
    clearHit();
    activeHit = { svg, col: bar, idx: bar.dataset.flowBar };
    placeBarPulse(svg, bar);
    const bx = parseFloat(bar.getAttribute('x')) || 0;
    const by = parseFloat(bar.getAttribute('y')) || 0;
    const bw = parseFloat(bar.getAttribute('width')) || 0;
    const bh = parseFloat(bar.getAttribute('height')) || 0;
    const ay = bh < 10 ? by - 6 : by; // barras de $0: anclar apenas sobre la base
    const pt = svgPointToScreen(svg, bx + bw / 2, ay);
    showTip(flowTipHtml(bar), pt.x, pt.y, bar.getAttribute('fill'));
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

  // ---------- Dona: arco de pulso concéntrico + punto medio exacto (V6.3) ----------
  let donutPulse = null;
  function updateDonutPulse(catId) {
    const svg = document.querySelector('svg[data-chart-svg="donut"]');
    if (!svg) return null;
    const seg = svg.querySelector(`.donut-seg[data-donut-slice="${CSS.escape(catId)}"]`);
    if (!seg) return null;
    if (!donutPulse || donutPulse.parentNode !== svg) {
      donutPulse = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      donutPulse.setAttribute('class', 'donut-pulse-arc');
      donutPulse.setAttribute('pointer-events', 'none');
      svg.appendChild(donutPulse);
    }
    const rSeg = parseFloat(seg.getAttribute('r'));
    const r = rSeg + 8;
    const scale = r / rSeg;
    donutPulse.setAttribute('cx', seg.getAttribute('cx'));
    donutPulse.setAttribute('cy', seg.getAttribute('cy'));
    donutPulse.setAttribute('r', r);
    donutPulse.setAttribute('fill', 'none');
    donutPulse.setAttribute('stroke', seg.getAttribute('stroke'));
    donutPulse.setAttribute('stroke-width', '5');
    donutPulse.setAttribute('stroke-linecap', 'butt');
    // Escalar dasharray al nuevo radio para cubrir exactamente el mismo arco angular
    const dashParts = (seg.getAttribute('stroke-dasharray') || '').trim().split(/\s+/).map(Number);
    if (dashParts.length >= 2) {
      donutPulse.setAttribute('stroke-dasharray', `${(dashParts[0] * scale).toFixed(2)} ${(dashParts[1] * scale).toFixed(2)}`);
      donutPulse.setAttribute('stroke-dashoffset', ((parseFloat(seg.getAttribute('stroke-dashoffset')) || 0) * scale).toFixed(2));
    }
    donutPulse.setAttribute('opacity', '0.6');
    return { seg, svg };
  }
  function clearDonutPulse() {
    if (donutPulse && donutPulse.parentNode) donutPulse.remove();
    donutPulse = null;
  }
  // Punto medio del arco en coords SVG: dist = -dashoffset + dash/2, ángulo desde arriba (rotate -90)
  function donutMidpoint(seg) {
    const cx = parseFloat(seg.getAttribute('cx')) || 0;
    const cy = parseFloat(seg.getAttribute('cy')) || 0;
    const r = parseFloat(seg.getAttribute('r')) || 0;
    const parts = (seg.getAttribute('stroke-dasharray') || '').trim().split(/\s+/).map(Number);
    const dash = parts[0] || 0;
    const off = parseFloat(seg.getAttribute('stroke-dashoffset')) || 0;
    const startDist = -off;
    const midDist = startDist + dash / 2;
    const ang = -Math.PI / 2 + midDist / r;
    return { x: cx + r * Math.cos(ang), y: cy + r * Math.sin(ang) };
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
      const poly = clone.querySelector('.chart-line-poly, .ardeva-line-stroke, polyline');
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

  // ---------- Motor unificado de dibujo progresivo de líneas (V6.2) ----------
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function popLineDot(el) {
    if (!el) return;
    // Estado final subyacente ANTES del pop → al cancelar WAAPI queda visible y el hover/is-lit (CSS) funciona
    el.style.opacity = '1';
    el.style.transform = '';
    el.style.transition = 'none';
    if (el.animate) {
      const a = el.animate([
        { transform: 'scale(0)', opacity: 0 },
        { transform: 'scale(1.28)', opacity: 1, offset: 0.7 },
        { transform: 'scale(1)', opacity: 1 }
      ], { duration: 240, easing: 'cubic-bezier(0.22,1.4,0.36,1)', fill: 'both' });
      a.onfinish = () => { try { a.cancel(); } catch (e) {} el.style.transition = ''; };
    } else {
      el.style.transition = '';
    }
  }

  function fadeTracer(tracer) {
    if (!tracer) return;
    if (tracer.animate) {
      const a = tracer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-in', fill: 'forwards' });
      a.onfinish = () => { try { tracer.remove(); } catch (e) {} };
    } else {
      tracer.remove();
    }
  }

  // animateLineChart(svg, { duration, delay }) — dibujo rAF con dots sincronizados por vértice
  function animateLineChart(svg, opts) {
    opts = opts || {};
    const stroke = svg.querySelector('.ardeva-line-stroke');
    if (!stroke || typeof stroke.getTotalLength !== 'function') { finalizeLineChart(svg); return; }

    const scale = timeScale();
    const reducedMode = reduced() || scale === 0;
    const dur = (opts.duration || 1900) * scale;
    const delayMs = (opts.delay || 0) * scale;

    // Cancelar animación previa del mismo SVG (re-entries, periodos, morphs)
    if (svg._lineAnim) {
      if (svg._lineAnim.raf) cancelAnimationFrame(svg._lineAnim.raf);
      if (svg._lineAnim.tracer) fadeTracer(svg._lineAnim.tracer);
      svg._lineAnim = null;
    }

    const dots = Array.from(svg.querySelectorAll('.ardeva-line-dot'));
    const clipRect = svg.querySelector('.ardeva-area-clip-rect');
    const vbW = (svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width) || svg.clientWidth || 1000;

    // Distancias acumuladas euclidianas por vértice (= longitud real del path de segmentos rectos)
    const cum = [];
    let acc = 0;
    dots.forEach((d, i) => {
      if (i === 0) { cum.push(0); return; }
      const p0 = dots[i - 1], p1 = d;
      acc += Math.hypot((parseFloat(p1.dataset.px) || 0) - (parseFloat(p0.dataset.px) || 0),
                        (parseFloat(p1.dataset.py) || 0) - (parseFloat(p0.dataset.py) || 0));
      cum.push(acc);
    });

    const totalLen = stroke.getTotalLength();

    // Estado final inmediato (reduced-motion / sin duración)
    if (reducedMode || dur <= 0) { finalizeLineChart(svg); return; }

    // Trazador brillante montado en la punta de dibujo
    let tracer = svg.querySelector('.ardeva-line-tracer');
    if (!tracer) {
      tracer = document.createElementNS(SVG_NS, 'circle');
      tracer.setAttribute('class', 'ardeva-line-tracer');
      tracer.setAttribute('r', '5.5');
      const strokeColor = stroke.getAttribute('stroke') || '#10B981';
      tracer.setAttribute('fill', strokeColor);
      tracer.setAttribute('stroke', '#FAF9F5');
      tracer.setAttribute('stroke-width', '1.6');
      tracer.style.filter = `drop-shadow(0 0 6px ${strokeColor})`;
      svg.appendChild(tracer);
    }

    // Frame 0 ANTES del primer paint: línea 100% oculta, área en 0, dots ocultos en su centro
    stroke.style.strokeDasharray = `${totalLen} ${totalLen}`;
    stroke.style.strokeDashoffset = String(totalLen);
    dots.forEach(d => { d.style.opacity = '0'; d.style.transform = 'scale(0)'; d.style.transition = 'none'; });
    if (clipRect) clipRect.setAttribute('width', '0');
    tracer.setAttribute('opacity', '0');

    const ease = t => 0.5 - 0.5 * Math.cos(Math.PI * t); // easeInOutSine: cada cima y valle se siente
    const popped = new Set();
    const t0 = performance.now() + delayMs;

    function frame(now) {
      const state = svg._lineAnim;
      if (!state) return; // cancelado externamente
      const t = Math.min(1, Math.max(0, (now - t0) / dur));
      const e = ease(t);
      const drawn = totalLen * e;
      stroke.style.strokeDashoffset = String(totalLen - drawn);
      const tipPt = stroke.getPointAtLength(Math.max(0, Math.min(totalLen, drawn)));
      tracer.setAttribute('cx', tipPt.x.toFixed(2));
      tracer.setAttribute('cy', tipPt.y.toFixed(2));
      tracer.setAttribute('opacity', t > 0 ? '1' : '0');
      // Área pixel-locked bajo el trazo (nunca se adelanta ni se atrasa)
      if (clipRect) clipRect.setAttribute('width', Math.max(0, tipPt.x).toFixed(1));
      // Dots: pop exacto cuando la línea llega a su vértice
      for (let i = 0; i < cum.length; i++) {
        if (!popped.has(i) && drawn >= cum[i] - 0.5) {
          popped.add(i);
          popLineDot(dots[i]);
        }
      }
      if (t < 1) {
        state.raf = requestAnimationFrame(frame);
      } else {
        // Finalización limpia
        stroke.style.strokeDasharray = 'none';
        stroke.style.strokeDashoffset = '0';
        if (clipRect) clipRect.setAttribute('width', String(vbW));
        fadeTracer(tracer);
        dots.forEach(d => { d.style.opacity = '1'; d.style.transform = ''; d.style.transition = ''; });
        svg._lineAnim = null;
      }
    }

    svg._lineAnim = { raf: requestAnimationFrame(frame), tracer };
  }

  function finalizeLineChart(svg) {
    const stroke = svg.querySelector('.ardeva-line-stroke');
    if (stroke) { stroke.style.strokeDasharray = 'none'; stroke.style.strokeDashoffset = '0'; }
    const clipRect = svg.querySelector('.ardeva-area-clip-rect');
    if (clipRect) clipRect.setAttribute('width', String((svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width) || 1000));
    svg.querySelectorAll('.ardeva-line-dot').forEach(d => { d.style.opacity = '1'; d.style.transform = ''; d.style.transition = ''; });
    const tr = svg.querySelector('.ardeva-line-tracer');
    if (tr) tr.remove();
    if (svg._lineAnim && svg._lineAnim.raf) cancelAnimationFrame(svg._lineAnim.raf);
    svg._lineAnim = null;
  }

  // ---------- Entrada barras/línea ----------
  function initTrend(svg) {
    const scale = timeScale();
    const mode = svg.dataset.chartSvg;
    const hasLineStroke = !!svg.querySelector('.ardeva-line-stroke');
    // Firma estable: no depende de innerHTML (el motor muta estilos inline y re-dispararía el scan)
    const probe = svg.querySelector('.summary-hit-col, .ardeva-line-dot, .chart-end-dot');
    const probeKey = probe ? (probe.dataset.tipAmount || probe.dataset.px || probe.dataset.idx || '') : '';
    const sig = mode + ':' + svg.querySelectorAll('.chart-bar-rect').length + ':' + svg.querySelectorAll('.chart-line-dot, .ardeva-line-dot').length + ':' + probeKey;
    if (svg.dataset.chartSig === sig) return;
    svg.dataset.chartSig = sig;

    // Motor unificado de dibujo progresivo (Resumen línea + cualquier línea futura)
    if (hasLineStroke) {
      animateLineChart(svg, { duration: mode === 'area' ? 1700 : 1900 });
      return;
    }

    if (scale === 0 || reduced()) return;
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
    // 0) V6.4: hitboxes por día de la curva de Inicio (scrubbing exacto)
    const curveHit = e.target.closest && e.target.closest('.inicio-curve-hit');
    if (curveHit) { applyCurveHit(curveHit); return; }
    // 0b) V6.4: barras de flujo de 6 meses (tooltip mes completo + pulso)
    const flowBar = e.target.closest && e.target.closest('.flow-bar');
    if (flowBar) { applyFlowHit(flowBar); return; }

    // 1) Hitbox de columna de tendencia: highlight + guía + tooltip anclado al dato
    const hit = e.target.closest && e.target.closest('.summary-hit-col');
    if (hit) { applyHit(hit); return; }

    const t = e.target.closest && e.target.closest('[data-tip-title], [data-tip-label], [data-donut-slice]');
    if (!t) return;
    if (t.dataset.donutSlice) {
      previewCat = t.dataset.donutSlice;
      applyFocusVisual(previewCat, false);
      // Pulso concéntrico + tooltip clavado al punto medio exacto del arco (getScreenCTM)
      const info = updateDonutPulse(previewCat);
      if (info) {
        const mid = donutMidpoint(info.seg);
        const sp = svgPointToScreen(info.svg, mid.x, mid.y);
        showTip(tipHtmlFor(t), sp.x, sp.y, info.seg.getAttribute('stroke'));
      }
    }
    if (t.dataset.donutSlice === undefined && (t.dataset.tipLabel !== undefined || t.dataset.tipTitle !== undefined)) {
      showTip(tipHtmlFor(t), e.clientX, e.clientY);
    }
  }
  function onOut(e) {
    // V6.4: salida de hitbox de curva — si entra a otra columna del mismo SVG, applyCurveHit se encarga
    const curveHit = e.target.closest && e.target.closest('.inicio-curve-hit');
    if (curveHit) {
      const rel = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.inicio-curve-hit');
      if (rel && rel.closest('svg') === curveHit.closest('svg')) return;
      clearCurveHit();
      hideTip();
      return;
    }
    // V6.4: salida de barra de flujo — misma lógica entre barras del mismo mes
    const flowBar = e.target.closest && e.target.closest('.flow-bar');
    if (flowBar) {
      const rel = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.flow-bar');
      if (rel && rel.closest('svg') === flowBar.closest('svg')) return;
      clearHit();
      hideTip();
      return;
    }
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
      clearDonutPulse();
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
    if (t && !t.classList.contains('summary-hit-col') && !t.classList.contains('flow-bar') && !t.classList.contains('inicio-curve-hit') && tip && tip.classList.contains('tip-on')) {
      showTip(tipHtmlFor(t), e.clientX, e.clientY);
    }
  }

  function init() {
    document.addEventListener('mouseover', onOver, true);
    document.addEventListener('mouseout', onOut, true);
    document.addEventListener('mousemove', onMove, true);
    // Ocultar limpio en scroll, cambio de pestaña o Escape
    window.addEventListener('scroll', () => { hideTip(); clearHit(); clearDonutPulse(); }, { passive: true, capture: true });
    document.addEventListener('click', e => {
      if (e.target.closest && e.target.closest('[data-tab]')) { hideTip(); clearHit(); clearDonutPulse(); }
    }, true);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { hideTip(); clearHit(); clearDonutPulse(); } }, true);
    scan(document);
  }

  CH.transitionChart = transitionChart;
  CH.scan = scan;
  CH.applyFocusVisual = applyFocusVisual;
  CH.animateLineChart = animateLineChart;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
