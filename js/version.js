/* ARDEVA · VER-1 — Versión única de verdad + historial + forzar recarga de caché */
(function () {
  'use strict';

  window.ARDEVA_VERSION = {
    major: 8,
    fix: 0,
    tag: 'v8.0',
    shortTag: 'v8.0',
    updatedAt: '22 dic 2026',
    changelog: [
      { ver: 'v8.0', summary: 'Consejo Financiero ARDEVA (LLM Council con 5 asesores, War Room animado y modo IA opcional Gemini gratis) + Regla de Ahorro 70/20/10 con perfil laboral y racha de 6 meses.' },
      { ver: 'v7 · fix 7.4', summary: 'Intro animada de Regla de Ahorro (cápsulas 70/20/10 + título REGLA DE AHORRO), barras de cumplimiento animadas 0%→target% con stagger, odómetros en fórmulas, historial de 6 meses con pills clickeables y tooltips.' },
      { ver: 'v7 · fix 7.3', summary: 'Pestaña Regla de Ahorro (70/20/10): perfil laboral con sueldo esperado/real, registro 1-clic de pago de sueldo, 5 fórmulas financieras (libertad S×300, emergencia S×6, inversión S×0.1, gustitos S×0.2, esenciales S×0.7), cumplimiento mensual vs real, largo plazo (emergencia/libertad) y conexión viva con Consejo Financiero.' },
      { ver: 'v7 · fix 7.2', summary: 'Fix raíz de carga del Consejo Financiero: error de sintaxis en template literal de Peer Review que impedía inicializar window.ARDEVA_COUNCIL + creación de meta prefilled funcionando correctamente.' },
      { ver: 'v7 · fix 7.1', summary: 'Consejo Financiero ARDEVA (5 asesores independientes, peer review, veredicto del presidente, simulador de impacto real, exportador de prompt anónimo para LLM Council e historial de veredictos).' },
      { ver: 'v6 · fix 6.9', summary: 'Presupuesto en 4 etapas físicas: ola calma <80%, presión ámbar 80-94%, vibración y fracturas 95-99%, y al 100%+ explosión con onda de choque radial y toda la página tiñéndose de rojo elegante en modo claro y oscuro.' },
      { ver: 'v6 · fix 6.8', summary: 'Retiro de ahorro 🏦 sincronizado en Nuevo movimiento e Importar Cartola (descuenta del Fondo de Ahorro y revierte limpio), atajo Saqué del ahorro, pills Del ahorro/Desde ahorro y cobertura de metas contra el ahorro real con % cubierto y ritmo mensual recalculado.' },
      { ver: 'v6 · fix 6.7', summary: 'Match 1-clic por monto exacto en Nuevo movimiento e Importar Cartola (Devolver/Cobrar justo esta), fix extracción de nombres desde cartolas bancarias, auto-modo Abono en préstamos y botón Cruzar pendientes para compensar deudas mutuas.' },
      { ver: 'v6 · fix 6.6', summary: 'Sincronización bidireccional ingreso/gasto ↔ préstamos sin duplicar movimientos ni saldos, conversión a regalo (🎁), Balance Real coherente con préstamos por devolver/por cobrar, categorías Préstamo recibido y Regalo/Aporte y soporte en importador de cartola.' },
      { ver: 'v6 · fix 6.5', summary: 'Todos los montos CLP ahora aceptan 1.500.000 con formato automático de puntos (adiós al bloqueo step=1000), icono prisma unificado sin fondo verde en móvil, preview de ahorro mensual en metas y barras de meta animadas.' },
      { ver: 'v6 · fix 6.3', summary: 'Tooltips clavados con getScreenCTM pixel-exact, línea de acento y punto de estado por color, delta semántico en Gastos y pálpito sutil en Barras y Dona.' },
      { ver: 'v6 · fix 6.2', summary: 'Motor de dibujo progresivo sincronizado para gráficas lineales: trazador luminoso, área pixel-locked y dots que aparecen en el instante exacto de cada vértice + nitidez garantizada en Inicio.' },
      { ver: 'v6 · fix 6.1', summary: 'Fix saltos de transform-origin en puntos/barras SVG, hitboxes de columna completa para puntos bajos, flecha de tooltip pixel-perfect y tema oscuro/claro unificado.' },
      { ver: 'v6.0', summary: 'Major Update de Identidad y Animaciones: wordmark SVG ΛRDEVΛ unificado, ícono prisma, cortinillas rediseñadas (tarjeta única, vuelo al gráfico real, barras→línea SVG, engranaje en Metas y Configuración), odómetro mecánico y visor Satisfactory.' },
      { ver: 'v5 · fix 5.14', summary: 'Intros exactas por pestaña: tarjeta única que se agrieta en deudas, dona que vuela al gráfico vivo, barras que aplanan a línea SVG y engranaje en Metas y Configuración.' },
      { ver: 'v5 · fix 5.13', summary: 'Wordmark SVG ΛRDEVΛ monocromo de geometría exacta, icono prisma unificado en toda la app y splash cinematográfico coherente.' },
      { ver: 'v5 · fix 5.12', summary: 'Cierre v5: identidad oficial Prisma ARDEVA, odómetro rueda de auto, tanque sin cortes, intros y morphing final verificados.' },
      { ver: 'v5 · fix 5.11', summary: 'Gráficas elaboradas desde vacío (barras, área, dona WAAPI) y morphing coreografiado real Dona↔Barras↔Línea con tooltips.' },
      { ver: 'v5 · fix 5.10', summary: 'Odometer mecánico rueda de auto con tambores verticales y intros de pestaña garantizadas en modo cinematográfico.' },
      { ver: 'v5 · fix 5.9', summary: 'Fix corte lateral tanque presupuesto (ondas 400px seamless), icono prisma esmeralda-coral y wordmark SVG ΛRDEVΛ.' },
      { ver: 'v5 · fix 5.8', summary: 'Presupuesto Satisfactory con ondas calmadas, paleta roja integral en modo reventado, cortinilla cinematográfica y limpieza final.' },
      { ver: 'v5 · fix 5.7', summary: 'Resumen obra maestra: dona secuencial sincronizada, foco segregado, morphing real entre gráficas y tooltips ricos.' },
      { ver: 'v5 · fix 5.6', summary: 'Inicio con cascada cinematográfica completa, cortinillas pausadas en Cuentas/Metas y banner de bienvenida de mes automático.' },
      { ver: 'v5 · fix 5.5', summary: 'Marca oficial ARDEVA FINANZAS con tipografía Orbitron, splash cinematográfico y selector de 3 niveles de animación.' },
      { ver: 'v5 · fix 5.4', summary: 'Cortinillas de pestaña pausadas (~1000-1150ms) y pulido final de animaciones cinematográficas.' },
      { ver: 'v5 · fix 5.3', summary: 'Visor fluido estilo Satisfactory sin costuras, barra de ritmo roja y latido doble exacto en Inicio.' },
      { ver: 'v5 · fix 5.2', summary: 'Dona siempre visible, gap visual entre segmentos, tamaño más grande y animaciones robustas en Resumen.' },
      { ver: 'v5 · fix 5.1', summary: 'Rediseño crítico anti-congelamiento: eliminación total de MutationObservers globales, selectores determinísticos y blindaje de modales.' },
      { ver: 'v5.0', summary: 'Mega Update de Animaciones: splash ARDEVA, odómetro numérico, gráficas y morphing en Resumen, tanque con oleaje y alerta roja en Presupuesto, cortinillas por pestaña y limpieza de código.' },
      { ver: 'v4 · fix 4.5', summary: 'Fix scroll en revisión de cartola (66+ mov.), filtro Por clasificar y sistema de versiones.' },
      { ver: 'v4 · fix 4.4', summary: 'Selectores desplegables custom estilo ARDEVA, datepicker adaptado y textos pulidos.' },
      { ver: 'v4 · fix 4.3', summary: 'PWA modular offline (manifest + Service Worker) y despliegue en GitHub Pages.' },
      { ver: 'v4 · fix 4.2', summary: 'Emojis/colores coherentes, cierre de mes guiado y turbo-importador Chile.' },
      { ver: 'v4.0', summary: 'Categorías de ocio/control (Cine, Steam, Regalos, Alcohol) y préstamos bidireccionales.' }
    ]
  };

  const V = window.ARDEVA_VERSION;
  let modalEl = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function fillLabels() {
    document.querySelectorAll('[data-ardeva-version]').forEach(el => { el.textContent = V.tag; });
  }

  function closeModal() {
    if (modalEl && modalEl.parentNode) modalEl.parentNode.removeChild(modalEl);
    modalEl = null;
  }

  function openVersionModal() {
    closeModal();
    modalEl = document.createElement('div');
    modalEl.className = 'fixed inset-0 z-[9998] flex items-end sm:items-center justify-center bg-paper-900/45 dark:bg-black/60 p-4';
    modalEl.innerHTML = `
      <div class="w-full max-w-sm rounded-3xl bg-paper-50 dark:bg-obsidian-900 border border-paper-300/80 dark:border-slate-700 shadow-2xl p-5 space-y-4" role="dialog" aria-modal="true">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3 class="text-base font-extrabold text-paper-900 dark:text-white">ARDEVA · ${esc(V.tag)}</h3>
            <p class="text-[11px] text-paper-500 dark:text-slate-400 mt-0.5">Actualizado: ${esc(V.updatedAt)}</p>
          </div>
          <button type="button" data-ardeva-version-close class="p-2 rounded-xl hover:bg-paper-200 dark:hover:bg-obsidian-800 text-paper-500">✕</button>
        </div>
        <div class="space-y-2 max-h-[46vh] overflow-y-auto pr-1">
          ${V.changelog.map(c => `
            <div class="rounded-2xl bg-paper-100 dark:bg-obsidian-800/70 border border-paper-300/60 dark:border-slate-700/70 px-3.5 py-2.5">
              <div class="text-[11px] font-extrabold ${c.ver === V.tag ? 'text-emerald-700 dark:text-emerald-400' : 'text-paper-700 dark:text-slate-300'}">${esc(c.ver)}</div>
              <div class="text-[11px] text-paper-600 dark:text-slate-400 mt-0.5 leading-snug">${esc(c.summary)}</div>
            </div>`).join('')}
        </div>
        <button type="button" data-ardeva-version-reload class="w-full py-2.5 rounded-2xl bg-paper-200/80 hover:bg-paper-200 dark:bg-obsidian-800 dark:hover:bg-obsidian-700 text-xs font-bold text-paper-700 dark:text-slate-200 transition">🔄 Forzar recarga de caché</button>
      </div>`;
    document.body.appendChild(modalEl);
    modalEl.addEventListener('click', e => {
      if (e.target === modalEl || e.target.closest('[data-ardeva-version-close]')) closeModal();
      if (e.target.closest('[data-ardeva-version-reload]')) forceCacheReload();
    });
  }

  async function forceCacheReload() {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) await reg.update();
      }
    } catch (e) { /* silencioso */ }
    location.reload();
  }

  document.addEventListener('DOMContentLoaded', () => {
    fillLabels();
    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-ardeva-version-btn]');
      if (btn) { e.preventDefault(); openVersionModal(); }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && modalEl) { e.stopPropagation(); closeModal(); }
    }, true);
  });
})();
