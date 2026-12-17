/* ARDEVA · UI-1 — Select personalizado (drop-in enhancer, sin tocar <select> originales) */
(function () {
  'use strict';

  if (window.__ardevaCustomSelect) return;
  window.__ardevaCustomSelect = true;

  const ACCENT_MAP = {
    emerald: '#059669', ocean: '#0284c7', graphite: '#334155', indigo: '#4f46e5',
    '#059669': '#059669', '#0284c7': '#0284c7', '#334155': '#334155', '#4f46e5': '#4f46e5'
  };
  function currentAccent() {
    try {
      const raw = localStorage.getItem('ardeva_finanzas_v2');
      const accent = raw ? (JSON.parse(raw)?.settings?.accent || 'emerald') : 'emerald';
      return ACCENT_MAP[accent] || ACCENT_MAP[accent?.replace('#', '').toLowerCase()] || ACCENT_MAP[accent] || '#059669';
    } catch (e) { return '#059669'; }
  }
  function applyAccent() {
    document.documentElement.style.setProperty('--ardeva-accent', currentAccent());
  }
  applyAccent();
  window.addEventListener('storage', applyAccent);

  let openMenu = null; // { select, trigger, menu, opts }

  function selectedText(select) {
    const opt = select.options[select.selectedIndex];
    return opt ? opt.textContent.trim() : '';
  }

  function closeMenu(restoreFocus) {
    if (!openMenu) return;
    const { menu, trigger } = openMenu;
    openMenu = null;
    if (menu && menu.parentNode) menu.parentNode.removeChild(menu);
    document.querySelectorAll('.ardeva-select-trigger.is-open').forEach(t => t.classList.remove('is-open'));
    if (restoreFocus && trigger) {
      try { trigger.focus({ preventScroll: true }); } catch (err) { trigger.focus(); }
    }
  }

  function buildMenu(select, trigger) {
    const menu = document.createElement('div');
    menu.className = 'ardeva-select-menu';
    menu.setAttribute('role', 'listbox');

    const opts = Array.from(select.options).map(o => ({
      value: o.value,
      text: o.textContent.trim(),
      disabled: o.disabled,
      raw: o
    }));

    if (opts.length >= 9) {
      const search = document.createElement('input');
      search.type = 'text';
      search.className = 'ardeva-select-search';
      search.placeholder = 'Buscar…';
      search.addEventListener('input', () => {
        const q = search.value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
        menu.querySelectorAll('.ardeva-select-option').forEach(el => {
          const t = el.dataset.text.normalize('NFD').replace(/[̀-ͯ]/g, '');
          el.style.display = !q || t.includes(q) ? '' : 'none';
        });
      });
      search.addEventListener('keydown', e => e.stopPropagation());
      menu.appendChild(search);
    }

    const list = document.createElement('div');
    list.className = 'ardeva-select-list';
    opts.forEach(o => {
      const el = document.createElement('div');
      el.className = 'ardeva-select-option' + (o.value === select.value ? ' is-selected' : '');
      el.dataset.value = o.value;
      el.dataset.text = o.text;
      el.setAttribute('role', 'option');
      el.innerHTML = `<span class="opt-text"></span><span class="opt-check">✓</span>`;
      el.querySelector('.opt-text').textContent = o.text;
      if (o.disabled) el.classList.add('is-disabled');
      el.addEventListener('click', () => {
        if (o.disabled) return;
        select.value = o.value;
        select.dispatchEvent(new Event('input', { bubbles: true }));
        select.dispatchEvent(new Event('change', { bubbles: true }));
        syncTriggerText(select, trigger);
        closeMenu(true);
      });
      list.appendChild(el);
    });
    menu.appendChild(list);

    // Teclado
    menu.tabIndex = -1;
    let activeIdx = Math.max(0, opts.findIndex(o => o.value === select.value));
    function visibleOpts() {
      return Array.from(list.querySelectorAll('.ardeva-select-option:not(.is-disabled)')).filter(el => el.style.display !== 'none');
    }
    function setActive(el) {
      list.querySelectorAll('.ardeva-select-option.is-active').forEach(x => x.classList.remove('is-active'));
      if (el) { el.classList.add('is-active'); el.scrollIntoView({ block: 'nearest' }); }
    }
    menu.addEventListener('keydown', e => {
      const vis = visibleOpts();
      if (!vis.length) return;
      const cur = vis.indexOf(list.querySelector('.is-active'));
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(vis[Math.min(vis.length - 1, (cur < 0 ? -1 : cur) + 1)]); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(vis[Math.max(0, (cur < 0 ? vis.length : cur) - 1)]); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        const act = list.querySelector('.is-active');
        if (act) act.click();
      }
    });
    setTimeout(() => setActive(visibleOpts()[Math.min(activeIdx, visibleOpts().length - 1)] || visibleOpts()[0]), 0);

    return menu;
  }

  function positionMenu(select, trigger, menu) {
    const r = trigger.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    const menuH = Math.min(menu.offsetHeight || 280, vh * 0.45);
    const spaceBelow = vh - r.bottom;
    const spaceAbove = r.top;
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
    let left = r.left;
    const w = Math.max(r.width, 180);
    if (left + w > vw - 8) left = Math.max(8, vw - w - 8);
    if (left < 8) left = 8;
    menu.style.minWidth = w + 'px';
    menu.style.left = left + 'px';
    if (openUp) {
      menu.style.top = 'auto';
      menu.style.bottom = (vh - r.top + 6) + 'px';
    } else {
      menu.style.bottom = 'auto';
      menu.style.top = (r.bottom + 6) + 'px';
    }
    menu.style.maxHeight = 'min(300px, 45vh)';
  }

  function openMenuFor(select, trigger) {
    closeMenu(false);
    const menu = buildMenu(select, trigger);
    document.body.appendChild(menu);
    positionMenu(select, trigger, menu);
    trigger.classList.add('is-open');
    openMenu = { select, trigger, menu };
    const search = menu.querySelector('.ardeva-select-search');
    if (search) search.focus();
    else menu.focus();
  }

  function syncTriggerText(select, trigger) {
    const label = trigger.querySelector('.ardeva-select-label');
    if (label) label.textContent = selectedText(select);
  }

  function enhance(select) {
    if (select.dataset.nativeSelect !== undefined) return;
    select.dataset.nativeSelect = '1';

    // Ocultar el <select> original sin sacarlo del DOM
    select.classList.add('ardeva-native-hidden');
    select.setAttribute('aria-hidden', 'true');
    select.tabIndex = -1;

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'ardeva-select-trigger';
    trigger.innerHTML = `<span class="ardeva-select-label"></span><svg class="ardeva-select-chevron" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8l4 4 4-4"/></svg>`;
    syncTriggerText(select, trigger);

    // Insertar el trigger justo después del select (mismo contenedor/flujo)
    select.insertAdjacentElement('afterend', trigger);

    trigger.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      if (openMenu && openMenu.select === select) { closeMenu(true); return; }
      openMenuFor(select, trigger);
    });

    // Mantener el texto del trigger sincronizado con cambios externos
    select.addEventListener('change', () => syncTriggerText(select, trigger));
    select.addEventListener('input', () => syncTriggerText(select, trigger));

    // Observar si las <option> cambian dinámicamente
    const optObserver = new MutationObserver(() => syncTriggerText(select, trigger));
    optObserver.observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ['value', 'selected'] });
  }

  // Escaneo inicial + MutationObserver global
  function scan(root) {
    (root || document).querySelectorAll('select:not([data-native-select])').forEach(enhance);
    if (root && root.tagName === 'SELECT' && !root.dataset.nativeSelect) enhance(root);
  }
  scan(document);

  let rafId = 0;
  let isScanning = false;
  const mo = new MutationObserver(mutations => {
    // Ignorar mutaciones generadas por este script (elementos con clase ardeva-select-*)
    for (const m of mutations) {
      for (const n of m.addedNodes) {
        if (n instanceof HTMLElement && (n.matches?.('.ardeva-select-*') || n.closest?.('.ardeva-select-*'))) return;
      }
    }
    if (isScanning) return;
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      isScanning = true;
      try { scan(document); } finally { isScanning = false; }
    });
  });
  mo.observe(document.body, { childList: true, subtree: true });

  // Respaldo: rescan ligero periódico por si algún render escapa al observer
  setInterval(() => scan(document), 1200);

  // Cierre global: click fuera, resize, scroll de contenedores (no el menú)
  document.addEventListener('click', e => {
    if (!openMenu) return;
    if (openMenu.menu.contains(e.target) || openMenu.trigger.contains(e.target)) return;
    closeMenu(false);
  }, true);
  window.addEventListener('resize', () => closeMenu(false));
  window.addEventListener('scroll', e => {
    if (openMenu && openMenu.menu.contains(e.target)) return;
    closeMenu(false);
  }, true);

  // Escape en captura: cierra SOLO el menú, no el modal padre
  document.addEventListener('keydown', e => {
    if (!openMenu) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      closeMenu(true);
    }
  }, true);

  // Re-aplicar acento cuando cambie el tema (por si settings.accent cambia sin recargar)
  const accentPoll = setInterval(applyAccent, 4000);
  window.addEventListener('pagehide', () => clearInterval(accentPoll));
})();
