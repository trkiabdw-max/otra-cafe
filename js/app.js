/**
 * ============================================================================
 * OTRA (أوترا) — Main Interactive Application Controller
 * ============================================================================
 * Features:
 * - Bilingual Arabic/English (RTL/LTR) & Dark/Light Mode
 * - Sticky Category Filtering & Live Search
 * - Interactive Drink Customization Modal with dynamic SAR calculation
 * - Smart Cart Drawer & Floating Bar -> Supabase / Demo Sync Order Creation
 * - Real-Time Digital Pager Screen with 3-step tracker, golden pulse overlay,
 *   synthesized cafe chime, and smartphone vibration
 * - Barista Dashboard with one-tap status progression & Branded QR Code Studio
 */

(() => {
  const STORAGE_CART = 'otra_cart_v1';
  const STORAGE_THEME = 'otra_theme_v1';
  const STORAGE_LANG = 'otra_lang_v1';
  const STORAGE_ACTIVE_ORDER = 'otra_active_order_id_v1';

  const state = {
    lang: localStorage.getItem(STORAGE_LANG) || window.OTRA_CONFIG.DEFAULT_LANG || 'ar',
    theme: localStorage.getItem(STORAGE_THEME) || window.OTRA_CONFIG.DEFAULT_THEME || 'dark',
    view: 'menu', // 'menu' | 'pager' | 'barista'
    baristaTab: 'queue', // 'queue' | 'qr' | 'setup'
    queueFilter: 'active',
    category: 'all',
    search: '',
    tableNumber: null,
    orderType: 'dine_in',
    menu: [],
    orders: [],
    cart: loadCart(),
    activeOrderId: localStorage.getItem(STORAGE_ACTIVE_ORDER) || null,
    activeOrder: null,
    lastAlertedReadyAt: null,
    // Customization modal state
    customItem: null,
    customSelection: null,
    customQty: 1,
    qrModalOrder: null,
  };

  // ---------- Helpers ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function t(key) {
    const dict = window.OTRA_I18N[state.lang] || window.OTRA_I18N.ar;
    return dict[key] ?? key;
  }

  function formatSAR(amount) {
    const val = Number(amount || 0);
    const formatted = Number.isInteger(val) ? String(val) : val.toFixed(2);
    return `${formatted} ${t('currency')}`;
  }

  function loadCart() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_CART) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveCart() {
    localStorage.setItem(STORAGE_CART, JSON.stringify(state.cart));
  }

  function showToast(msg) {
    const wrap = $('#toast-container');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'toast-item px-4 py-2.5 rounded-full bg-[#14110F] dark:bg-[#F7F3EE] text-[#F7F3EE] dark:text-[#14110F] text-xs font-semibold shadow-xl border border-[var(--copper)]/40 whitespace-nowrap';
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 2600);
  }

  function timeAgo(iso) {
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (diffSec < 60) return state.lang === 'ar' ? 'الآن' : 'Just now';
    const min = Math.floor(diffSec / 60);
    if (min < 60) return state.lang === 'ar' ? `منذ ${min} د` : `${min}m ago`;
    const hr = Math.floor(min / 60);
    return state.lang === 'ar' ? `منذ ${hr} س` : `${hr}h ago`;
  }

  // ---------- Theme & Language ----------
  function applyTheme(theme) {
    state.theme = theme;
    localStorage.setItem(STORAGE_THEME, theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
    $('#theme-icon-sun')?.classList.toggle('hidden', theme !== 'dark');
    $('#theme-icon-moon')?.classList.toggle('hidden', theme === 'dark');
  }

  function applyLang(lang) {
    state.lang = lang;
    localStorage.setItem(STORAGE_LANG, lang);
    const dict = window.OTRA_I18N[lang];
    document.documentElement.lang = lang;
    document.documentElement.dir = dict.dir;
    $('#lang-toggle').textContent = lang === 'ar' ? 'EN' : 'عربي';

    $$('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (dict[key] !== undefined) el.textContent = dict[key];
    });
    $$('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (dict[key] !== undefined) el.setAttribute('placeholder', dict[key]);
    });

    const brandSub = $('[data-i18n-brand="sub"]');
    if (brandSub) brandSub.textContent = lang === 'ar' ? 'أوترا · قهوة مختصة' : 'Specialty Coffee';

    const sig = state.menu.find((m) => m.slug === 'otra-spanish-latte') || state.menu[0];
    if (sig) {
      $('#hero-sig-name').textContent = lang === 'ar' ? sig.name_ar : sig.name_en;
      $('#hero-sig-desc').textContent = lang === 'ar' ? sig.description_ar : sig.description_en;
      const heroPrice = $('#hero-sig-price');
      if (heroPrice) heroPrice.textContent = formatSAR(sig.price);
    }

    updateConnectionBadge();
    renderCategories();
    renderMenuGrid();
    renderCart();
    renderContextBanner();
    renderPagerView();
    renderBaristaQueue();
    populateQrOrderDropdown();
    updateQrStudioPreviews();
    updateNavStyles();
  }

  function updateConnectionBadge() {
    const live = window.OTRA_DB.isLive();
    const dot = $('#conn-dot');
    const label = $('#conn-label');
    const setupPill = $('#setup-mode-pill');
    if (dot) {
      dot.style.background = live ? 'var(--success)' : 'var(--amber)';
    }
    if (label) label.textContent = live ? t('modeLive') : t('modeDemo');
    if (setupPill) {
      setupPill.textContent = live ? 'Live Supabase Connected' : 'Demo Sync Mode (Local + BroadcastChannel)';
      setupPill.className = `px-3 py-1 rounded-full text-xs font-semibold ${live ? 'status-ready' : 'status-received'}`;
    }
  }

  function renderContextBanner() {
    const banner = $('#context-banner');
    const tablePill = $('#table-context-pill');
    const tableText = $('#table-context-text');
    const demoHint = $('#demo-context-hint');

    const showTable = Boolean(state.tableNumber);
    const showDemo = !window.OTRA_DB.isLive();

    banner.classList.toggle('hidden', !showTable && !showDemo);
    tablePill.classList.toggle('hidden', !showTable);
    tablePill.classList.toggle('inline-flex', showTable);
    if (showTable) {
      tableText.textContent = `${t('tableBadge')} ${state.tableNumber}`;
    }
    demoHint.classList.toggle('hidden', !showDemo);
  }

  // ---------- Navigation / Routing ----------
  function setView(viewName, updateHash = true) {
    state.view = viewName;
    $('#view-menu').classList.toggle('hidden', viewName !== 'menu');
    $('#view-pager').classList.toggle('hidden', viewName !== 'pager');
    $('#view-barista').classList.toggle('hidden', viewName !== 'barista');

    if (updateHash) {
      const targetHash = viewName === 'menu' ? '#menu' : viewName === 'pager' ? '#pager' : '#barista';
      if (window.location.hash !== targetHash) {
        history.replaceState(null, '', targetHash);
      }
    }

    updateNavStyles();
    updateFloatingCart();

    if (viewName === 'pager') {
      renderPagerView();
    } else if (viewName === 'barista') {
      renderBaristaQueue();
      if (state.baristaTab === 'qr') updateQrStudioPreviews();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updateNavStyles() {
    $$('.nav-tab').forEach((btn) => {
      const active = btn.dataset.nav === state.view;
      btn.className = `nav-tab px-4 py-1.5 rounded-full text-sm font-medium transition-all flex items-center gap-2 ${
        active
          ? 'bg-[var(--bg-elevated)] text-[var(--text)] shadow-sm border border-[var(--border)]'
          : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
      }`;
    });
    $$('.nav-tab-mobile').forEach((btn) => {
      const active = btn.dataset.nav === state.view;
      btn.className = `nav-tab-mobile flex-1 min-w-fit px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
        active
          ? 'bg-[var(--text)] text-[var(--bg)] shadow-sm'
          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
      }`;
    });

    const activeOrdersCount = state.orders.filter((o) => o.status !== 'completed').length;
    const deskCount = $('#nav-barista-count');
    const mobCount = $('#mobile-barista-count');
    [deskCount, mobCount].forEach((el) => {
      if (!el) return;
      el.textContent = String(activeOrdersCount);
      el.classList.toggle('hidden', activeOrdersCount === 0);
    });

    const hasActivePager = state.activeOrder && state.activeOrder.status !== 'completed';
    $('#nav-pager-dot')?.classList.toggle('hidden', !hasActivePager);
    $('#mobile-pager-dot')?.classList.toggle('hidden', !hasActivePager);
  }

  function setBaristaTab(tabName) {
    state.baristaTab = tabName;
    $$('.barista-tab').forEach((btn) => {
      const active = btn.dataset.btab === tabName;
      btn.className = `barista-tab px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
        active
          ? 'border-[var(--copper)] text-[var(--copper)]'
          : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text)]'
      }`;
    });
    $('#btab-queue').classList.toggle('hidden', tabName !== 'queue');
    $('#btab-qr').classList.toggle('hidden', tabName !== 'qr');
    $('#btab-setup').classList.toggle('hidden', tabName !== 'setup');

    if (tabName === 'qr') {
      populateQrOrderDropdown();
      updateQrStudioPreviews();
    }
  }

  // ---------- Menu Rendering ----------
  function renderCategories() {
    const bar = $('#category-bar');
    if (!bar) return;
    bar.innerHTML = window.OTRA_CATEGORIES.map((cat) => {
      const active = state.category === cat.id;
      const label = state.lang === 'ar' ? cat.label_ar : cat.label_en;
      return `<button type="button" role="tab" aria-selected="${active}" data-cat="${cat.id}" class="cat-pill ${active ? 'active' : ''}">${label}</button>`;
    }).join('');

    $$('.cat-pill', bar).forEach((btn) => {
      btn.addEventListener('click', () => {
        state.category = btn.dataset.cat;
        renderCategories();
        renderMenuGrid();
        window.OTRA_AUDIO.playSoftTap();
      });
    });
  }

  function renderMenuGrid() {
    const grid = $('#menu-grid');
    const empty = $('#menu-empty');
    if (!grid) return;

    const q = state.search.trim().toLowerCase();
    const filtered = state.menu.filter((item) => {
      if (state.category !== 'all' && item.category !== state.category) return false;
      if (!q) return true;
      return (
        item.name_ar.toLowerCase().includes(q) ||
        item.name_en.toLowerCase().includes(q) ||
        (item.description_ar || '').toLowerCase().includes(q) ||
        (item.description_en || '').toLowerCase().includes(q)
      );
    });

    empty.classList.toggle('hidden', filtered.length > 0);
    grid.innerHTML = filtered
      .map((item, idx) => {
        const name = state.lang === 'ar' ? item.name_ar : item.name_en;
        const subName = state.lang === 'ar' ? item.name_en : item.name_ar;
        const desc = state.lang === 'ar' ? item.description_ar : item.description_en;
        const badge = state.lang === 'ar' ? item.badge_ar : item.badge_en;
        const delay = Math.min(idx * 45, 360);

        return `
        <article data-item-id="${item.id}" class="menu-card stagger-item flex flex-col ${!item.is_available ? 'opacity-60 pointer-events-none' : ''}" style="animation-delay:${delay}ms">
          <div class="relative aspect-[4/3] overflow-hidden bg-[var(--bg-surface)]">
            <img src="${item.image_url}" alt="${name}" class="card-img w-full h-full object-cover" />
            ${
              badge
                ? `<span class="absolute top-3 start-3 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#14110F]/72 text-[#F7F3EE] backdrop-blur-md border border-white/15">${badge}</span>`
                : ''
            }
            <span class="absolute bottom-3 end-3 px-2.5 py-1 rounded-full text-xs font-bold bg-[#14110F]/78 text-[#F7F3EE] backdrop-blur-md tabular-nums">${formatSAR(item.price)}</span>
          </div>
          <div class="p-4 sm:p-5 flex-1 flex flex-col">
            <div class="flex items-start justify-between gap-2">
              <div>
                <h3 class="text-base sm:text-[1.06rem] font-bold text-[var(--text)] leading-snug">${name}</h3>
                <p class="text-[11px] text-[var(--text-muted)] font-display mt-0.5">${subName}</p>
              </div>
            </div>
            <p class="text-xs sm:text-[13px] text-[var(--text-secondary)] leading-relaxed mt-2.5 line-clamp-2 flex-1">${desc}</p>
            <div class="flex items-center justify-between gap-2 mt-4 pt-3.5 border-t border-[var(--border)]">
              <div class="flex items-center gap-3 text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                <span class="inline-flex items-center gap-1">
                  <svg class="w-3.5 h-3.5 text-[var(--copper)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M12 2c.5 3.5-2 5.5-2 8.5a4 4 0 0 0 8 0c0-3-2-5.5-2-8.5"></path>
                    <path d="M8.5 14.5a3.5 3.5 0 0 0 7 0"></path>
                  </svg>
                  ${item.calories} ${t('calUnit')}
                </span>
                <span class="inline-flex items-center gap-1">
                  <svg class="w-3.5 h-3.5 text-[var(--text-muted)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"></circle>
                    <polyline points="12 6 12 12 16 14"></polyline>
                  </svg>
                  ${item.prep_time_min || 3} ${t('minUnit')}
                </span>
              </div>
              <button type="button" class="quick-open-btn px-3.5 py-1.5 rounded-full text-xs font-bold bg-[var(--copper-soft)] text-[var(--copper)] hover:bg-[var(--copper)] hover:text-white transition-colors">
                ${item.is_available ? (item.customizable ? t('addToOrder') : t('quickAdd')) : t('soldOut')}
              </button>
            </div>
          </div>
        </article>`;
      })
      .join('');

    $$('.menu-card', grid).forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.itemId;
        const item = state.menu.find((m) => String(m.id) === String(id));
        if (item && item.is_available) openCustomizationModal(item);
      });
    });
  }

  // ---------- Customization Modal ----------
  function openCustomizationModal(item) {
    window.OTRA_AUDIO.unlock();
    state.customItem = item;
    state.customQty = 1;
    state.customSelection = {
      temp: item.category === 'cold_matcha' || item.slug === 'otra-spanish-latte' ? 'iced' : 'hot',
      size: 'regular',
      milk: item.slug === 'kyoto-ceremonial-matcha' ? 'oat' : 'regular',
      sugar: 'regular',
      extraShot: false,
      notes: '',
    };

    $('#modal-item-img').src = item.image_url;
    $('#modal-item-img').alt = state.lang === 'ar' ? item.name_ar : item.name_en;
    $('#modal-item-name').textContent = state.lang === 'ar' ? item.name_ar : item.name_en;
    $('#modal-item-desc').textContent = state.lang === 'ar' ? item.description_ar : item.description_en;
    $('#modal-item-base-price').textContent = formatSAR(item.price);
    $('#modal-notes-input').value = '';
    $('#modal-qty-val').textContent = '1';

    $('#opt-group-temp').classList.toggle('hidden', !item.allow_temp);
    $('#opt-group-size').classList.toggle('hidden', !item.customizable);
    $('#opt-group-milk').classList.toggle('hidden', !item.allow_milk);
    $('#opt-group-sugar').classList.toggle('hidden', !item.customizable);
    $('#opt-group-shot').classList.toggle('hidden', !item.allow_shot);

    renderCustomizationChoices();
    recalcModalTotals();

    $('#custom-modal-backdrop').classList.add('open');
    $('#custom-modal-sheet').classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeCustomizationModal() {
    $('#custom-modal-backdrop').classList.remove('open');
    $('#custom-modal-sheet').classList.remove('open');
    document.body.style.overflow = '';
  }

  function renderCustomizationChoices() {
    const opts = window.OTRA_CUSTOMIZATIONS;
    const isAr = state.lang === 'ar';

    // Temp
    $('#opt-temp-choices').innerHTML = opts.temperature
      .map((o) => `<button type="button" data-group="temp" data-val="${o.id}" class="opt-chip ${state.customSelection.temp === o.id ? 'selected' : ''}">${isAr ? o.label_ar : o.label_en}</button>`)
      .join('');

    // Size
    $('#opt-size-choices').innerHTML = opts.sizes
      .map((o) => {
        const delta = o.priceDelta > 0 ? ` <span class="text-xs text-[var(--copper)] font-bold">+${o.priceDelta} ${t('currency')}</span>` : '';
        return `<button type="button" data-group="size" data-val="${o.id}" class="opt-chip flex items-center justify-center gap-1.5 ${state.customSelection.size === o.id ? 'selected' : ''}">${isAr ? o.label_ar : o.label_en}${delta}</button>`;
      })
      .join('');

    // Milk
    $('#opt-milk-choices').innerHTML = opts.milks
      .map((o) => {
        const delta = o.priceDelta > 0 ? `<div class="text-[11px] text-[var(--copper)] font-bold tabular-nums">+${o.priceDelta} ${t('currency')}</div>` : '';
        return `<button type="button" data-group="milk" data-val="${o.id}" class="opt-chip text-center leading-tight ${state.customSelection.milk === o.id ? 'selected' : ''}"><div>${isAr ? o.label_ar : o.label_en}</div>${delta}</button>`;
      })
      .join('');

    // Sugar
    $('#opt-sugar-choices').innerHTML = opts.sugar
      .map((o) => `<button type="button" data-group="sugar" data-val="${o.id}" class="opt-chip text-xs ${state.customSelection.sugar === o.id ? 'selected' : ''}">${isAr ? o.label_ar : o.label_en}</button>`)
      .join('');

    // Extra Shot
    const shotBtn = $('#opt-extra-shot-btn');
    $('#opt-extra-shot-label').textContent = isAr ? opts.extraShot.label_ar : opts.extraShot.label_en;
    shotBtn.classList.toggle('selected', state.customSelection.extraShot);

    $$('[data-group]', $('#custom-modal-sheet')).forEach((btn) => {
      btn.addEventListener('click', () => {
        state.customSelection[btn.dataset.group] = btn.dataset.val;
        renderCustomizationChoices();
        recalcModalTotals();
        window.OTRA_AUDIO.playSoftTap();
      });
    });
  }

  function computeCustomPriceAndCal() {
    const item = state.customItem;
    const sel = state.customSelection;
    const opts = window.OTRA_CUSTOMIZATIONS;
    let unitPrice = Number(item.price);
    let calories = Number(item.calories || 0);

    if (item.customizable) {
      const sizeObj = opts.sizes.find((s) => s.id === sel.size);
      if (sizeObj) {
        unitPrice += sizeObj.priceDelta;
        calories += sizeObj.calDelta;
      }
    }
    if (item.allow_milk) {
      const milkObj = opts.milks.find((m) => m.id === sel.milk);
      if (milkObj) {
        unitPrice += milkObj.priceDelta;
        calories += milkObj.calDelta;
      }
    }
    if (item.allow_shot && sel.extraShot) {
      unitPrice += opts.extraShot.priceDelta;
      calories += opts.extraShot.calDelta;
    }

    return { unitPrice, calories: Math.max(0, calories) };
  }

  function recalcModalTotals() {
    if (!state.customItem) return;
    const { unitPrice, calories } = computeCustomPriceAndCal();
    $('#modal-calc-price').textContent = formatSAR(unitPrice * state.customQty);
    $('#modal-item-meta').textContent = `${calories} ${t('calUnit')} · ${state.customItem.prep_time_min || 3} ${t('minUnit')}`;
  }

  function addCustomizedItemToCart() {
    const item = state.customItem;
    if (!item) return;
    const sel = state.customSelection;
    const opts = window.OTRA_CUSTOMIZATIONS;
    const { unitPrice } = computeCustomPriceAndCal();

    const partsAr = [];
    const partsEn = [];

    if (item.allow_temp) {
      const o = opts.temperature.find((x) => x.id === sel.temp);
      if (o) { partsAr.push(o.label_ar); partsEn.push(o.label_en); }
    }
    if (item.customizable) {
      const s = opts.sizes.find((x) => x.id === sel.size);
      if (s) { partsAr.push(s.label_ar); partsEn.push(s.label_en); }
    }
    if (item.allow_milk) {
      const m = opts.milks.find((x) => x.id === sel.milk);
      if (m) { partsAr.push(m.label_ar); partsEn.push(m.label_en); }
    }
    if (item.customizable) {
      const sg = opts.sugar.find((x) => x.id === sel.sugar);
      if (sg && sg.id !== 'regular') { partsAr.push(sg.label_ar); partsEn.push(sg.label_en); }
    }
    if (item.allow_shot && sel.extraShot) {
      partsAr.push(opts.extraShot.label_ar);
      partsEn.push(opts.extraShot.label_en);
    }

    const noteVal = $('#modal-notes-input').value.trim();
    if (noteVal) {
      partsAr.push(noteVal);
      partsEn.push(noteVal);
    }

    const entry = {
      cartKey: `${item.id}|${partsEn.join('|')}`,
      item_id: item.id,
      name_ar: item.name_ar,
      name_en: item.name_en,
      image_url: item.image_url,
      unit_price: unitPrice,
      qty: state.customQty,
      options_ar: partsAr.join(' · '),
      options_en: partsEn.join(' · '),
    };

    const existing = state.cart.find((c) => c.cartKey === entry.cartKey);
    if (existing) {
      existing.qty += entry.qty;
    } else {
      state.cart.push(entry);
    }

    saveCart();
    renderCart();
    closeCustomizationModal();
    showToast(state.lang === 'ar' ? `تمت إضافة ${item.name_ar}` : `Added ${item.name_en}`);
  }

  // ---------- Smart Cart ----------
  function getCartTotals() {
    const count = state.cart.reduce((sum, i) => sum + i.qty, 0);
    const total = state.cart.reduce((sum, i) => sum + i.qty * i.unit_price, 0);
    return { count, total };
  }

  function updateFloatingCart() {
    const { count, total } = getCartTotals();
    $('#header-cart-count').textContent = String(count);
    $('#float-cart-count').textContent = String(count);
    $('#float-cart-total').textContent = formatSAR(total);

    const showBar = count > 0 && state.view === 'menu';
    $('#floating-cart-bar').classList.toggle('visible', showBar);
  }

  function renderCart() {
    const { count, total } = getCartTotals();
    updateFloatingCart();

    const list = $('#cart-items-list');
    const empty = $('#cart-empty-state');
    const fields = $('#cart-checkout-fields');
    const footer = $('#cart-footer');

    empty.classList.toggle('hidden', count > 0);
    fields.classList.toggle('hidden', count === 0);
    footer.classList.toggle('hidden', count === 0);

    $('#cart-subtotal-text').textContent = formatSAR(total);
    $('#cart-total-text').textContent = formatSAR(total);

    // Order type buttons
    $$('.otype-btn').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.otype === state.orderType);
    });
    $('#cart-table-wrap').classList.toggle('hidden', state.orderType !== 'dine_in');
    if (state.tableNumber) {
      $('#cart-table-input').value = String(state.tableNumber);
    }

    list.innerHTML = state.cart
      .map((item, idx) => {
        const name = state.lang === 'ar' ? item.name_ar : item.name_en;
        const opts = state.lang === 'ar' ? item.options_ar : item.options_en;
        return `
        <div class="flex items-start gap-3 p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border)]">
          <img src="${item.image_url}" alt="${name}" class="w-16 h-16 rounded-xl object-cover shrink-0" />
          <div class="flex-1 min-w-0">
            <div class="flex items-start justify-between gap-2">
              <h4 class="text-sm font-bold text-[var(--text)] leading-snug truncate">${name}</h4>
              <span class="text-xs font-bold text-[var(--copper)] tabular-nums shrink-0">${formatSAR(item.unit_price * item.qty)}</span>
            </div>
            ${opts ? `<p class="text-[11px] text-[var(--text-muted)] mt-0.5 leading-relaxed">${opts}</p>` : ''}
            <div class="flex items-center gap-2 mt-2.5">
              <button data-cidx="${idx}" data-delta="-1" class="cart-qty-btn w-6 h-6 rounded-full bg-[var(--bg-elevated)] border border-[var(--border)] text-xs font-bold flex items-center justify-center">−</button>
              <span class="text-xs font-bold tabular-nums w-5 text-center">${item.qty}</span>
              <button data-cidx="${idx}" data-delta="1" class="cart-qty-btn w-6 h-6 rounded-full bg-[var(--bg-elevated)] border border-[var(--border)] text-xs font-bold flex items-center justify-center">+</button>
            </div>
          </div>
        </div>`;
      })
      .join('');

    $$('.cart-qty-btn', list).forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.cidx);
        const delta = Number(btn.dataset.delta);
        state.cart[idx].qty += delta;
        if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
        saveCart();
        renderCart();
      });
    });
  }

  function openCart() {
    window.OTRA_AUDIO.unlock();
    renderCart();
    $('#cart-backdrop').classList.add('open');
    $('#cart-drawer').classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeCart() {
    $('#cart-backdrop').classList.remove('open');
    $('#cart-drawer').classList.remove('open');
    document.body.style.overflow = '';
  }

  async function submitCartOrder() {
    if (state.cart.length === 0) return;
    window.OTRA_AUDIO.unlock();
    const submitBtn = $('#cart-submit-btn');
    submitBtn.disabled = true;
    submitBtn.querySelector('span').textContent = t('submitting');

    try {
      const { total } = getCartTotals();
      const tableNum = state.orderType === 'dine_in' ? parseInt($('#cart-table-input').value || '1', 10) : null;
      const customerName = $('#cart-name-input').value.trim();
      const notes = $('#cart-notes-input').value.trim();

      const created = await window.OTRA_DB.createOrder({
        table_number: tableNum,
        order_type: state.orderType,
        customer_name: customerName,
        items: state.cart.map((c) => ({
          item_id: c.item_id,
          name_ar: c.name_ar,
          name_en: c.name_en,
          qty: c.qty,
          unit_price: c.unit_price,
          options_ar: c.options_ar,
          options_en: c.options_en,
        })),
        total_price: total,
        notes,
      });

      // Clear cart & open Live Digital Pager immediately!
      state.cart = [];
      saveCart();
      $('#cart-notes-input').value = '';
      setActiveOrder(created);
      upsertOrderInList(created);
      closeCart();
      renderCart();

      // Update URL cleanly so refreshing keeps tracking the order
      const url = new URL(window.location.href);
      url.searchParams.set('order_id', String(created.order_number));
      history.replaceState(null, '', url.toString());

      setView('pager');
      showToast(state.lang === 'ar' ? `تم إرسال طلبك #${created.order_number}` : `Order #${created.order_number} received!`);
    } finally {
      submitBtn.disabled = false;
      submitBtn.querySelector('span').textContent = t('submitOrder');
    }
  }

  // ---------- Live Digital Pager ----------
  function setActiveOrder(order) {
    state.activeOrder = order;
    state.activeOrderId = order ? String(order.id) : null;
    if (order) {
      localStorage.setItem(STORAGE_ACTIVE_ORDER, String(order.id));
    } else {
      localStorage.removeItem(STORAGE_ACTIVE_ORDER);
    }
    updateNavStyles();
  }

  function renderPagerView() {
    const activePanel = $('#pager-active-panel');
    const emptyPanel = $('#pager-empty-panel');
    const order = state.activeOrder;

    if (!order) {
      activePanel.classList.add('hidden');
      emptyPanel.classList.remove('hidden');
      // Quick demo chips from existing orders
      const demoWrap = $('#pager-quick-demos');
      if (demoWrap) {
        demoWrap.innerHTML = state.orders
          .slice(0, 4)
          .map((o) => `<button type="button" data-quick-order="${o.order_number}" class="btn-ghost px-3.5 py-1.5 rounded-full text-xs font-semibold tabular-nums">OTRA #${o.order_number}</button>`)
          .join('');
        $$('[data-quick-order]', demoWrap).forEach((btn) => {
          btn.addEventListener('click', () => loadOrderIntoPager(btn.dataset.quickOrder));
        });
      }
      return;
    }

    emptyPanel.classList.add('hidden');
    activePanel.classList.remove('hidden');

    $('#pager-order-number').textContent = `#${order.order_number}`;
    const locChip = $('#pager-location-chip');
    locChip.textContent = order.table_number
      ? `${t('tableBadge')} ${order.table_number}`
      : t('takeawayLabel');

    const status = order.status || 'received';
    const ring1 = $('#pager-ring-1');
    const ring2 = $('#pager-ring-2');
    const disc = $('#pager-disc');
    const glow = $('#pager-glow');

    const stepMap = { received: 1, preparing: 2, ready: 3, completed: 4 };
    const step = stepMap[status] || 1;

    // Status text & orb colors
    const titleEl = $('#pager-status-title');
    const subEl = $('#pager-status-sub');

    if (status === 'received') {
      titleEl.textContent = t('pagerStep1');
      subEl.textContent = t('pagerStep1Sub');
      disc.style.borderColor = 'var(--copper)';
      glow.style.background = 'var(--copper)';
      ring1.classList.remove('ready');
      ring2.classList.remove('ready');
    } else if (status === 'preparing') {
      titleEl.textContent = t('pagerStep2');
      subEl.textContent = t('pagerStep2Sub');
      disc.style.borderColor = 'var(--amber)';
      glow.style.background = 'var(--amber)';
      ring1.classList.remove('ready');
      ring2.classList.remove('ready');
    } else if (status === 'ready') {
      titleEl.textContent = t('pagerStep3');
      subEl.textContent = t('pagerStep3Sub');
      disc.style.borderColor = 'var(--gold)';
      glow.style.background = 'var(--gold)';
      ring1.classList.add('ready');
      ring2.classList.add('ready');
    } else {
      titleEl.textContent = t('pagerCompleted');
      subEl.textContent = t('pagerCompletedSub');
      disc.style.borderColor = 'var(--success)';
      glow.style.background = 'var(--success)';
      ring1.classList.remove('ready');
      ring2.classList.remove('ready');
    }

    // 3-step tracker visuals
    [1, 2, 3].forEach((n) => {
      const circle = $(`#step-circle-${n}`);
      const active = step >= n;
      const isCurrent = step === n;
      circle.className = `w-10 h-10 rounded-full flex items-center justify-center border-2 text-sm font-bold transition-all duration-300 ${
        active
          ? n === 3
            ? 'bg-[var(--gold)] border-[var(--gold)] text-[#14110F] shadow-lg'
            : 'bg-[var(--copper)] border-[var(--copper)] text-white shadow-md'
          : 'bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--text-muted)]'
      } ${isCurrent ? 'scale-110' : ''}`;
      circle.innerHTML = step > n || status === 'completed'
        ? `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`
        : String(n);
    });
    $('#step-line-1').style.width = step >= 2 ? '100%' : '0%';
    $('#step-line-2').style.width = step >= 3 ? '100%' : '0%';

    // Items list
    $('#pager-items-list').innerHTML = (order.items || [])
      .map((it) => {
        const name = state.lang === 'ar' ? it.name_ar : it.name_en;
        const opts = state.lang === 'ar' ? it.options_ar : it.options_en;
        return `
        <div class="flex items-start justify-between gap-3 text-sm">
          <div>
            <span class="font-bold text-[var(--copper)] tabular-nums">${it.qty}×</span>
            <span class="font-semibold text-[var(--text)] ms-1">${name}</span>
            ${opts ? `<p class="text-[11px] text-[var(--text-muted)] mt-0.5">${opts}</p>` : ''}
          </div>
          <span class="text-xs font-bold tabular-nums text-[var(--text-secondary)] shrink-0">${formatSAR((it.unit_price || 0) * it.qty)}</span>
        </div>`;
      })
      .join('');

    const notesWrap = $('#pager-notes-wrap');
    if (order.notes) {
      notesWrap.textContent = order.notes;
      notesWrap.classList.remove('hidden');
    } else {
      notesWrap.classList.add('hidden');
    }

    $('#pager-total-price').textContent = formatSAR(order.total_price);

    // Pager QR code
    const pagerUrl = window.OTRA_QR.buildPagerUrl(order.order_number);
    $('#pager-qr-url-label').textContent = pagerUrl;
    window.OTRA_QR.renderQr($('#pager-qr-box'), pagerUrl, 136);
  }

  function triggerReadyOverlay(orderNumber) {
    $('#ready-overlay-number').textContent = `#${orderNumber}`;
    $('#ready-alert-overlay').classList.add('active');
    window.OTRA_AUDIO.playReadyChime();
  }

  async function loadOrderIntoPager(identifier) {
    const found = await window.OTRA_DB.fetchOrderByIdOrNumber(identifier);
    if (!found) {
      showToast(state.lang === 'ar' ? 'لم يتم العثور على هذا الطلب' : 'Order not found');
      return false;
    }
    setActiveOrder(found);
    renderPagerView();
    return true;
  }

  // ---------- Barista Dashboard ----------
  function upsertOrderInList(order) {
    const idx = state.orders.findIndex((o) => String(o.id) === String(order.id));
    if (idx >= 0) {
      state.orders[idx] = order;
    } else {
      state.orders.unshift(order);
    }
    state.orders.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    updateNavStyles();
  }

  function renderBaristaQueue() {
    const countReceived = state.orders.filter((o) => o.status === 'received').length;
    const countPreparing = state.orders.filter((o) => o.status === 'preparing').length;
    const countReady = state.orders.filter((o) => o.status === 'ready').length;
    const countCompleted = state.orders.filter((o) => o.status === 'completed').length;

    $('#stat-received').textContent = String(countReceived);
    $('#stat-preparing').textContent = String(countPreparing);
    $('#stat-ready').textContent = String(countReady);
    $('#stat-completed').textContent = String(countCompleted);

    const grid = $('#barista-orders-grid');
    const empty = $('#barista-empty');

    const filtered = state.orders.filter((o) => {
      if (state.queueFilter === 'active') return o.status !== 'completed';
      return o.status === state.queueFilter;
    });

    empty.classList.toggle('hidden', filtered.length > 0);
    grid.innerHTML = filtered
      .map((order) => {
        const statusLabelMap = {
          received: t('filterReceived'),
          preparing: t('filterPreparing'),
          ready: t('filterReady'),
          completed: t('filterCompleted'),
        };
        const loc = order.table_number
          ? `${t('tableBadge')} ${order.table_number}`
          : t('takeawayLabel');

        let primaryAction = '';
        if (order.status === 'received') {
          primaryAction = `<button data-act="preparing" data-oid="${order.id}" class="barista-act-btn btn-copper flex-1 py-2.5 rounded-full text-xs font-bold">${t('btnStartPrep')}</button>`;
        } else if (order.status === 'preparing') {
          primaryAction = `<button data-act="ready" data-oid="${order.id}" class="barista-act-btn flex-1 py-2.5 rounded-full text-xs font-bold bg-[#D4A15C] hover:bg-[#E4B570] text-[#14110F] transition-colors">${t('btnMarkReady')}</button>`;
        } else if (order.status === 'ready') {
          primaryAction = `
            <button data-act="realert" data-oid="${order.id}" class="barista-act-btn btn-ghost px-3.5 py-2.5 rounded-full text-xs font-bold">${t('btnReAlert')}</button>
            <button data-act="completed" data-oid="${order.id}" class="barista-act-btn flex-1 py-2.5 rounded-full text-xs font-bold bg-[var(--success)] text-white hover:opacity-90 transition-opacity">${t('btnComplete')}</button>`;
        }

        return `
        <article class="surface-card rounded-[1.5rem] p-5 flex flex-col justify-between gap-4">
          <div>
            <div class="flex items-start justify-between gap-2 pb-3 border-b border-[var(--border)]">
              <div>
                <div class="flex items-center gap-2">
                  <h3 class="text-xl font-extrabold font-display tabular-nums text-[var(--text)]">#${order.order_number}</h3>
                  <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold status-${order.status}">${statusLabelMap[order.status]}</span>
                </div>
                <p class="text-xs text-[var(--text-muted)] mt-1">
                  ${loc}${order.customer_name ? ` · ${order.customer_name}` : ''} · ${timeAgo(order.created_at)}
                </p>
              </div>
              <span class="text-sm font-bold tabular-nums text-[var(--copper)]">${formatSAR(order.total_price)}</span>
            </div>

            <div class="space-y-2 mt-3.5">
              ${(order.items || [])
                .map((it) => {
                  const name = state.lang === 'ar' ? it.name_ar : it.name_en;
                  const opts = state.lang === 'ar' ? it.options_ar : it.options_en;
                  return `
                  <div class="text-sm">
                    <span class="font-bold text-[var(--copper)] tabular-nums">${it.qty}×</span>
                    <span class="font-semibold text-[var(--text)] ms-1">${name}</span>
                    ${opts ? `<p class="text-[11px] text-[var(--text-muted)] ms-5">${opts}</p>` : ''}
                  </div>`;
                })
                .join('')}
            </div>

            ${
              order.notes
                ? `<div class="mt-3 p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] text-xs text-[var(--text-secondary)]">“${order.notes}”</div>`
                : ''
            }
          </div>

          <div class="space-y-2 pt-2 border-t border-[var(--border)]">
            ${primaryAction ? `<div class="flex items-center gap-2">${primaryAction}</div>` : ''}
            <div class="flex items-center gap-2">
              <button data-qr-oid="${order.id}" class="btn-show-qr btn-ghost flex-1 py-2 rounded-full text-[11px] font-semibold">${t('btnShowQr')}</button>
              <button data-pager-onum="${order.order_number}" class="btn-open-pager btn-ghost flex-1 py-2 rounded-full text-[11px] font-semibold">${t('btnOpenPager')}</button>
            </div>
          </div>
        </article>`;
      })
      .join('');

    $$('.barista-act-btn', grid).forEach((btn) => {
      btn.addEventListener('click', async () => {
        window.OTRA_AUDIO.unlock();
        const oid = btn.dataset.oid;
        const act = btn.dataset.act;
        if (act === 'realert') {
          const order = state.orders.find((o) => String(o.id) === String(oid));
          await window.OTRA_DB.sendReAlert(order);
          showToast(state.lang === 'ar' ? `تم إرسال تنبيه جديد لـ #${order.order_number}` : `Ring sent to #${order.order_number}`);
          return;
        }
        const updated = await window.OTRA_DB.updateOrderStatus(oid, act);
        if (updated) {
          upsertOrderInList(updated);
          renderBaristaQueue();
          showToast(
            state.lang === 'ar'
              ? `تم تحديث الطلب #${updated.order_number}`
              : `Order #${updated.order_number} updated to ${act}`
          );
        }
      });
    });

    $$('.btn-show-qr', grid).forEach((btn) => {
      btn.addEventListener('click', () => {
        const order = state.orders.find((o) => String(o.id) === String(btn.dataset.qrOid));
        if (order) openOrderQrModal(order);
      });
    });

    $$('.btn-open-pager', grid).forEach((btn) => {
      btn.addEventListener('click', async () => {
        await loadOrderIntoPager(btn.dataset.pagerOnum);
        setView('pager');
      });
    });
  }

  async function createQuickCounterOrder() {
    window.OTRA_AUDIO.unlock();
    const signature = state.menu[0];
    const order = await window.OTRA_DB.createOrder({
      table_number: null,
      order_type: 'takeaway',
      customer_name: state.lang === 'ar' ? 'عميل الكاونتر' : 'Counter Guest',
      items: [
        {
          item_id: signature.id,
          name_ar: signature.name_ar,
          name_en: signature.name_en,
          qty: 1,
          unit_price: signature.price,
          options_ar: 'بارد · وسط · حليب طازج',
          options_en: 'Iced · Regular · Regular Milk',
        },
      ],
      total_price: signature.price,
      notes: state.lang === 'ar' ? 'طلب سريع من الكاشير' : 'Quick POS counter ticket',
    });
    upsertOrderInList(order);
    renderBaristaQueue();
    populateQrOrderDropdown();
    $('#qr-order-input').value = String(order.order_number);
    openOrderQrModal(order);
  }

  // ---------- QR Code Studio ----------
  function populateQrOrderDropdown() {
    const sel = $('#qr-order-select');
    if (!sel) return;
    const currentVal = sel.value;
    const statusLabelMap = {
      received: t('filterReceived'),
      preparing: t('filterPreparing'),
      ready: t('filterReady'),
      completed: t('filterCompleted'),
    };
    sel.innerHTML =
      `<option value="">${state.lang === 'ar' ? 'اختر طلباً حالياً...' : 'Select an order...'}</option>` +
      state.orders
        .slice(0, 20)
        .map((o) => `<option value="${o.order_number}">#${o.order_number} · ${o.table_number ? `${t('tableBadge')} ${o.table_number}` : t('takeawayLabel')} (${statusLabelMap[o.status] || o.status})</option>`)
        .join('');
    if (currentVal) sel.value = currentVal;
  }

  function updateQrStudioPreviews() {
    const tableNum = Math.max(1, parseInt($('#qr-table-input')?.value || '1', 10));
    const tableUrl = window.OTRA_QR.buildTableUrl(tableNum);
    $('#qr-table-badge').textContent = state.lang === 'ar' ? `طاولة رقم ${tableNum}` : `TABLE ${tableNum}`;
    $('#qr-table-url').textContent = tableUrl;
    $('#btn-open-table-qr').href = tableUrl;
    window.OTRA_QR.renderQr($('#qr-table-preview'), tableUrl, 168);

    const orderNum = ($('#qr-order-input')?.value || '101').trim().replace(/^#/, '');
    const pagerUrl = window.OTRA_QR.buildPagerUrl(orderNum);
    $('#qr-pager-badge').textContent = `OTRA #${orderNum}`;
    $('#qr-pager-url').textContent = pagerUrl;
    window.OTRA_QR.renderQr($('#qr-pager-preview'), pagerUrl, 168);
  }

  function openOrderQrModal(order) {
    state.qrModalOrder = order;
    const url = window.OTRA_QR.buildPagerUrl(order.order_number);
    $('#qr-modal-order-label').textContent = `OTRA #${order.order_number}`;
    $('#qr-modal-url').textContent = url;
    window.OTRA_QR.renderQr($('#qr-modal-canvas'), url, 196);
    $('#qr-modal-backdrop').classList.add('open');
    $('#qr-modal-sheet').classList.add('open');
  }

  function closeOrderQrModal() {
    $('#qr-modal-backdrop').classList.remove('open');
    $('#qr-modal-sheet').classList.remove('open');
  }

  // ---------- Realtime Event Handler ----------
  function handleRealtimeEvent(eventType, payload) {
    if (eventType === 'SYNC' && Array.isArray(payload)) {
      state.orders = payload.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      if (state.activeOrder) {
        const refreshed = state.orders.find((o) => String(o.id) === String(state.activeOrder.id));
        if (refreshed) {
          const becameReady = refreshed.status === 'ready' && state.activeOrder.status !== 'ready';
          setActiveOrder(refreshed);
          if (state.view === 'pager') renderPagerView();
          if (becameReady) triggerReadyOverlay(refreshed.order_number);
        }
      }
      if (state.view === 'barista') renderBaristaQueue();
      updateNavStyles();
      return;
    }

    const order = payload;
    if (!order || !order.id) return;

    if (eventType === 'INSERT') {
      upsertOrderInList(order);
      if (state.view === 'barista') {
        renderBaristaQueue();
        populateQrOrderDropdown();
        window.OTRA_AUDIO.playNewOrderTick();
        showToast(state.lang === 'ar' ? `طلب جديد وصل: #${order.order_number}` : `New order arrived: #${order.order_number}`);
      }
      return;
    }

    if (eventType === 'UPDATE' || eventType === 'RE_ALERT') {
      const prevStatus = state.orders.find((o) => String(o.id) === String(order.id))?.status;
      upsertOrderInList(order);
      if (state.view === 'barista') renderBaristaQueue();

      // Is this the order currently tracked on this customer's Digital Pager?
      const isMyOrder =
        state.activeOrder &&
        (String(state.activeOrder.id) === String(order.id) ||
          String(state.activeOrder.order_number) === String(order.order_number));

      if (isMyOrder) {
        setActiveOrder(order);
        renderPagerView();
        const shouldRing =
          eventType === 'RE_ALERT' ||
          (order.status === 'ready' && prevStatus !== 'ready');
        if (shouldRing) {
          triggerReadyOverlay(order.order_number);
        }
      }
    }
  }

  // ---------- Event Bindings ----------
  function bindEvents() {
    // Theme & Language
    $('#theme-toggle').addEventListener('click', () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });
    $('#lang-toggle').addEventListener('click', () => {
      applyLang(state.lang === 'ar' ? 'en' : 'ar');
    });

    // Primary Navigation
    $$('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        setView(btn.dataset.nav);
      });
    });

    // Hero featured signature click
    $('#hero-featured-card').addEventListener('click', () => {
      const sig = state.menu.find((m) => m.slug === 'otra-spanish-latte') || state.menu[0];
      if (sig) openCustomizationModal(sig);
    });

    // Search
    $('#menu-search').addEventListener('input', (e) => {
      state.search = e.target.value;
      renderMenuGrid();
    });

    // Customization modal
    $('#modal-close-btn').addEventListener('click', closeCustomizationModal);
    $('#custom-modal-backdrop').addEventListener('click', (e) => {
      if (e.target === $('#custom-modal-backdrop')) closeCustomizationModal();
    });
    $('#opt-extra-shot-btn').addEventListener('click', () => {
      state.customSelection.extraShot = !state.customSelection.extraShot;
      renderCustomizationChoices();
      recalcModalTotals();
      window.OTRA_AUDIO.playSoftTap();
    });
    $('#modal-qty-minus').addEventListener('click', () => {
      if (state.customQty > 1) {
        state.customQty -= 1;
        $('#modal-qty-val').textContent = String(state.customQty);
        recalcModalTotals();
      }
    });
    $('#modal-qty-plus').addEventListener('click', () => {
      state.customQty += 1;
      $('#modal-qty-val').textContent = String(state.customQty);
      recalcModalTotals();
    });
    $('#modal-add-btn').addEventListener('click', addCustomizedItemToCart);

    // Cart Drawer
    $('#header-cart-btn').addEventListener('click', openCart);
    $('#floating-cart-btn').addEventListener('click', openCart);
    $('#cart-close-btn').addEventListener('click', closeCart);
    $('#cart-backdrop').addEventListener('click', closeCart);
    $$('.otype-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.orderType = btn.dataset.otype;
        renderCart();
      });
    });
    $('#cart-submit-btn').addEventListener('click', submitCartOrder);

    // Pager Controls
    $('#btn-enable-sound').addEventListener('click', () => {
      const ok = window.OTRA_AUDIO.unlock();
      window.OTRA_AUDIO.playNewOrderTick();
      $('#sound-btn-label').textContent = ok ? t('pagerSoundEnabled') : t('pagerSoundEnable');
      showToast(t('pagerSoundEnabled'));
    });
    $('#btn-test-alert').addEventListener('click', () => {
      window.OTRA_AUDIO.unlock();
      triggerReadyOverlay(state.activeOrder ? state.activeOrder.order_number : '104');
    });
    $('#btn-acknowledge-ready').addEventListener('click', () => {
      $('#ready-alert-overlay').classList.remove('active');
    });
    $('#pager-copy-link-btn').addEventListener('click', async () => {
      if (!state.activeOrder) return;
      const url = window.OTRA_QR.buildPagerUrl(state.activeOrder.order_number);
      await navigator.clipboard?.writeText(url).catch(() => {});
      showToast(t('qrCopied'));
    });
    $('#pager-lookup-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const val = $('#pager-lookup-input').value.trim();
      if (val) await loadOrderIntoPager(val);
    });

    // Barista Tabs & Filters
    $$('.barista-tab').forEach((btn) => {
      btn.addEventListener('click', () => setBaristaTab(btn.dataset.btab));
    });
    $$('.qfilter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.queueFilter = btn.dataset.qfilter;
        $$('.qfilter-pill').forEach((b) => b.classList.toggle('active', b === btn));
        renderBaristaQueue();
      });
    });
    $('#btn-quick-counter-order').addEventListener('click', createQuickCounterOrder);

    // QR Studio Inputs & Downloads
    $('#qr-table-input').addEventListener('input', updateQrStudioPreviews);
    $$('[data-qtable]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('#qr-table-input').value = btn.dataset.qtable;
        updateQrStudioPreviews();
      });
    });
    $('#qr-order-select').addEventListener('change', (e) => {
      if (e.target.value) {
        $('#qr-order-input').value = e.target.value;
        updateQrStudioPreviews();
      }
    });
    $('#qr-order-input').addEventListener('input', updateQrStudioPreviews);

    $('#btn-download-table-qr').addEventListener('click', () => {
      const tableNum = Math.max(1, parseInt($('#qr-table-input').value || '1', 10));
      window.OTRA_QR.downloadBrandedCard({
        qrContainer: $('#qr-table-preview'),
        badgeText: `TABLE ${tableNum}`,
        titleAr: `قائمة طاولة رقم ${tableNum}`,
        titleEn: `Scan to Order · Table ${tableNum}`,
        subtitleAr: 'امسح الرمز لطلب قهوتك المختصة ومتابعة البيجر مباشرة',
        subtitleEn: 'Specialty coffee menu & real-time digital pager',
        filename: `otra-table-${tableNum}-qr.png`,
      });
      showToast(state.lang === 'ar' ? 'تم تحميل بطاقة الطاولة' : 'Table QR card downloaded');
    });

    $('#btn-download-pager-qr').addEventListener('click', () => {
      const orderNum = ($('#qr-order-input').value || '101').trim().replace(/^#/, '');
      window.OTRA_QR.downloadBrandedCard({
        qrContainer: $('#qr-pager-preview'),
        badgeText: `OTRA #${orderNum}`,
        titleAr: 'البيجر الرقمي لمتابعة طلبك',
        titleEn: `Track Your Order #${orderNum}`,
        subtitleAr: 'امسح الرمز ليصلك تنبيه صوتي فور جاهزية قهوتك',
        subtitleEn: 'Instant chime & vibration when your coffee is ready',
        filename: `otra-pager-${orderNum}-qr.png`,
      });
      showToast(state.lang === 'ar' ? 'تم تحميل بطاقة البيجر' : 'Pager QR card downloaded');
    });

    $('#btn-copy-pager-qr').addEventListener('click', async () => {
      const orderNum = ($('#qr-order-input').value || '101').trim().replace(/^#/, '');
      const url = window.OTRA_QR.buildPagerUrl(orderNum);
      await navigator.clipboard?.writeText(url).catch(() => {});
      showToast(t('qrCopied'));
    });

    // Barista QR Modal
    $('#qr-modal-close').addEventListener('click', closeOrderQrModal);
    $('#qr-modal-backdrop').addEventListener('click', (e) => {
      if (e.target === $('#qr-modal-backdrop')) closeOrderQrModal();
    });
    $('#qr-modal-download').addEventListener('click', () => {
      if (!state.qrModalOrder) return;
      window.OTRA_QR.downloadBrandedCard({
        qrContainer: $('#qr-modal-canvas'),
        badgeText: `OTRA #${state.qrModalOrder.order_number}`,
        titleAr: 'البيجر الرقمي لمتابعة طلبك',
        titleEn: `Track Your Order #${state.qrModalOrder.order_number}`,
        filename: `otra-pager-${state.qrModalOrder.order_number}-qr.png`,
      });
    });

    // SQL Copy Button
    $('#btn-copy-sql').addEventListener('click', async () => {
      const text = $('#sql-snippet-block').textContent;
      await navigator.clipboard?.writeText(text).catch(() => {});
      showToast('SQL schema copied!');
    });

    // Close modals with Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeCustomizationModal();
        closeCart();
        closeOrderQrModal();
        $('#ready-alert-overlay').classList.remove('active');
      }
    });

    // Connection badge opens Supabase setup tab
    $('#conn-badge').addEventListener('click', () => {
      setView('barista');
      setBaristaTab('setup');
    });
  }

  // ---------- Bootstrap ----------
  async function init() {
    applyTheme(state.theme);

    // Fetch Menu & Orders
    state.menu = await window.OTRA_DB.fetchMenu();
    state.orders = await window.OTRA_DB.fetchOrders();

    // Parse URL parameters (?table=X, ?order_id=Y, ?view=barista)
    const params = new URLSearchParams(window.location.search);
    const tableParam = params.get('table');
    const orderParam = params.get('order_id');
    const viewParam = params.get('view');

    if (tableParam && /^\d+$/.test(tableParam)) {
      state.tableNumber = parseInt(tableParam, 10);
      state.orderType = 'dine_in';
    }

    if (orderParam) {
      await loadOrderIntoPager(orderParam);
    } else if (state.activeOrderId) {
      const saved = await window.OTRA_DB.fetchOrderByIdOrNumber(state.activeOrderId);
      if (saved) setActiveOrder(saved);
    }

    bindEvents();
    applyLang(state.lang);
    setBaristaTab('queue');

    // Subscribe to real-time updates (Supabase Realtime or BroadcastChannel)
    window.OTRA_DB.subscribeOrders(handleRealtimeEvent);

    // Determine initial view
    if (orderParam) {
      setView('pager', false);
    } else if (viewParam === 'barista' || window.location.hash === '#barista') {
      setView('barista', false);
    } else if (window.location.hash === '#pager') {
      setView('pager', false);
    } else {
      setView('menu', false);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
