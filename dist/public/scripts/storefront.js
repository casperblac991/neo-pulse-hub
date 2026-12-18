/* NEO PULSE HUB — shared storefront: real cart, client-side compare,
   and a client-side catalog assistant. Works with or without config.js. */
(function (global) {
  'use strict';
  var cfg = function () { return global.NEO_CONFIG || {}; };
  var CART_KEY = function () { return cfg().cartKey || 'nph_cart'; };
  var COMPARE_KEY = function () { return cfg().compareKey || 'nph_compare'; };
  var catalog = [];

  function lang() {
    try { return localStorage.getItem('nph_lang') || cfg().defaultLang || 'ar'; }
    catch (e) { return cfg().defaultLang || 'ar'; }
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>'"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c];
    });
  }
  function localize(v, l) {
    l = l || lang();
    if (v && typeof v === 'object' && !Array.isArray(v)) return v[l] || v.ar || v.en || '';
    return v || '';
  }
  function nameOf(p, l) { return localize(p && p.name, l) || (p && (p.name_ar || p.name_en)) || ''; }
  function readJSON(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key) || 'null'); return v == null ? fallback : v; }
    catch (e) { return fallback; }
  }
  function writeJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }

  /* ---------- cart (real, persisted, quantity-aware) ---------- */
  function getCart() {
    var c = readJSON(CART_KEY(), []);
    return Array.isArray(c) ? c.filter(function (i) { return i && i.id; }) : [];
  }
  function saveCart(c) { writeJSON(CART_KEY(), c); updateCartBadges(); return c; }
  function cartCount(c) { return (c || getCart()).reduce(function (s, i) { return s + (Number(i.qty) || 1); }, 0); }
  function addToCart(product, qty) {
    if (!product || !product.id) return getCart();
    qty = Math.max(1, Number(qty) || 1);
    var cart = getCart();
    var found = null;
    cart.forEach(function (i) { if (i.id === product.id) found = i; });
    if (found) found.qty = (Number(found.qty) || 1) + qty;
    else cart.push({
      id: product.id,
      name_ar: localize(product.name, 'ar') || product.name_ar || '',
      name_en: localize(product.name, 'en') || product.name_en || '',
      price: Number(product.price) || 0,
      image: product.image || '',
      qty: qty
    });
    return saveCart(cart);
  }
  function setCartQty(id, qty) {
    var cart = getCart();
    qty = Number(qty) || 0;
    if (qty <= 0) cart = cart.filter(function (i) { return i.id !== id; });
    else cart.forEach(function (i) { if (i.id === id) i.qty = qty; });
    return saveCart(cart);
  }
  function removeFromCart(id) { return setCartQty(id, 0); }
  function updateCartBadges() {
    if (typeof document === 'undefined') return;
    var n = cartCount();
    document.querySelectorAll('[data-cart-count], #cartCount').forEach(function (el) {
      el.textContent = n;
      el.style.display = n > 0 ? 'inline-flex' : 'none';
    });
    document.querySelectorAll('[data-cart-label]').forEach(function (el) {
      var base = lang() === 'en' ? '🛒 Cart' : '🛒 السلة';
      el.textContent = n > 0 ? base + ' (' + n + ')' : base;
    });
  }

  /* ---------- compare (real, client-side, max 3) ---------- */
  function getCompare() {
    var c = readJSON(COMPARE_KEY(), []);
    return Array.isArray(c) ? c.filter(Boolean).slice(0, cfg().compareMax || 3) : [];
  }
  function setCatalog(products) { if (Array.isArray(products)) catalog = products; renderCompareBar(); }
  function toggleCompare(id) {
    var list = getCompare();
    var idx = list.indexOf(id);
    if (idx >= 0) list.splice(idx, 1);
    else {
      if (list.length >= (cfg().compareMax || 3)) list.shift();
      list.push(id);
    }
    writeJSON(COMPARE_KEY(), list);
    renderCompareBar();
    return list;
  }
  function clearCompare() { writeJSON(COMPARE_KEY(), []); renderCompareBar(); }
  function compareProducts() {
    return getCompare().map(function (id) {
      return catalog.filter(function (p) { return p.id === id; })[0];
    }).filter(Boolean);
  }
  function priceText(p) {
    var cur = 'USD';
    try { cur = localStorage.getItem('nph_currency') || cfg().defaultCurrency || 'USD'; } catch (e) {}
    var symbols = cfg().currencySymbols || { USD: '$', SAR: 'ر.س', AED: 'د.إ', EUR: '€' };
    var rates = cfg().currencyRates || { USD: 1, SAR: 3.75, AED: 3.67, EUR: 0.92 };
    var v = (p.global_prices && p.global_prices[cur] != null)
      ? Number(p.global_prices[cur]) : (Number(p.price) || 0) * (rates[cur] || 1);
    return (symbols[cur] || '$') + ' ' + v.toFixed(2);
  }
  function specRows(p, l) {
    var specs = (p.specifications && (p.specifications[l] || p.specifications.en || p.specifications.ar)) || {};
    if (!specs || typeof specs !== 'object') return {};
    var out = {};
    Object.keys(specs).slice(0, 6).forEach(function (k) { out[k] = localize(specs[k], l); });
    return out;
  }
  function ensureCompareUI() {
    if (typeof document === 'undefined' || document.getElementById('nphCompareBar')) return;
    var style = document.createElement('style');
    style.textContent =
      '#nphCompareBar{position:fixed;bottom:64px;inset-inline:12px;z-index:650;display:none;gap:.6rem;align-items:center;justify-content:center;flex-wrap:wrap;background:rgba(10,13,26,.96);border:1px solid rgba(96,165,250,.4);border-radius:14px;padding:.6rem .9rem;color:#e2e8f0;font-size:.85rem;box-shadow:0 14px 40px rgba(0,0,0,.5)}' +
      '#nphCompareBar button{background:linear-gradient(135deg,#3b82f6,#7c3aed);color:#fff;border:0;border-radius:10px;padding:.45rem 1rem;font-weight:700;cursor:pointer}' +
      '#nphCompareBar .nph-clear{background:transparent;border:1px solid rgba(226,232,240,.35)}' +
      '#nphCompareModal{position:fixed;inset:0;z-index:700;display:none;align-items:center;justify-content:center;padding:1rem;background:rgba(2,5,16,.8)}' +
      '#nphCompareModal.open{display:flex}.nph-cmp-box{background:#0f1423;border:1px solid rgba(96,165,250,.35);border-radius:18px;max-width:920px;width:100%;max-height:88vh;overflow:auto;padding:1.2rem;color:#e2e8f0}' +
      '.nph-cmp-box table{width:100%;border-collapse:collapse;font-size:.88rem}.nph-cmp-box th,.nph-cmp-box td{border:1px solid rgba(99,179,237,.18);padding:.55rem;text-align:start;vertical-align:top}' +
      '.nph-cmp-box a{color:#22d3ee}.nph-cmp-close{float:inline-end;background:rgba(255,255,255,.08);color:#fff;border:0;border-radius:50%;width:32px;height:32px;cursor:pointer}';
    document.head.appendChild(style);
    var bar = document.createElement('div');
    bar.id = 'nphCompareBar';
    bar.setAttribute('role', 'region');
    document.body.appendChild(bar);
    var modal = document.createElement('div');
    modal.id = 'nphCompareModal';
    modal.innerHTML = '<div class="nph-cmp-box" role="dialog" aria-modal="true"></div>';
    modal.addEventListener('click', function (e) { if (e.target === modal) modal.classList.remove('open'); });
    document.body.appendChild(modal);
  }
  function renderCompareBar() {
    if (typeof document === 'undefined' || !document.body) return;
    ensureCompareUI();
    var bar = document.getElementById('nphCompareBar');
    var ids = getCompare();
    var l = lang();
    if (!ids.length) { bar.style.display = 'none'; bar.innerHTML = ''; return; }
    var names = compareProducts().map(function (p) { return esc(nameOf(p, l)); }).join(' · ');
    bar.style.display = 'flex';
    bar.innerHTML = '<span>⚖️ ' + (l === 'en' ? 'Compare' : 'المقارنة') + ' (' + ids.length + '/' +
      (cfg().compareMax || 3) + ')' + (names ? ': ' + names : '') + '</span>' +
      '<button type="button" id="nphCompareOpen">' + (l === 'en' ? 'Compare now' : 'قارن الآن') + '</button>' +
      '<button type="button" class="nph-clear" id="nphCompareClear">' + (l === 'en' ? 'Clear' : 'مسح') + '</button>';
    document.getElementById('nphCompareOpen').addEventListener('click', openCompare);
    document.getElementById('nphCompareClear').addEventListener('click', clearCompare);
    document.querySelectorAll('[data-compare-id]').forEach(function (btn) {
      var active = ids.indexOf(btn.getAttribute('data-compare-id')) >= 0;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.textContent = active ? (l === 'en' ? '✓ In compare' : '✓ في المقارنة')
                               : (l === 'en' ? '⚖️ Compare' : '⚖️ قارن');
    });
  }
  function openCompare() {
    var l = lang();
    var items = compareProducts();
    ensureCompareUI();
    var modal = document.getElementById('nphCompareModal');
    var box = modal.querySelector('.nph-cmp-box');
    if (items.length < 2) {
      box.innerHTML = '<button class="nph-cmp-close" onclick="document.getElementById(\'nphCompareModal\').classList.remove(\'open\')">✕</button>' +
        '<p>' + (l === 'en' ? 'Pick at least two products to compare.' : 'اختر منتجين على الأقل للمقارنة.') + '</p>';
      modal.classList.add('open');
      return;
    }
    var specKeys = [];
    items.forEach(function (p) {
      Object.keys(specRows(p, l)).forEach(function (k) { if (specKeys.indexOf(k) < 0) specKeys.push(k); });
    });
    var row = function (label, fn) {
      return '<tr><th>' + esc(label) + '</th>' + items.map(function (p) {
        return '<td>' + fn(p) + '</td>';
      }).join('') + '</tr>';
    };
    box.innerHTML =
      '<button class="nph-cmp-close" aria-label="Close" onclick="document.getElementById(\'nphCompareModal\').classList.remove(\'open\')">✕</button>' +
      '<h3 style="margin-bottom:.8rem">⚖️ ' + (l === 'en' ? 'Product comparison' : 'مقارنة المنتجات') + '</h3>' +
      '<table><tr><th></th>' + items.map(function (p) {
        return '<th>' + esc(nameOf(p, l)) + '</th>';
      }).join('') + '</tr>' +
      row(l === 'en' ? 'Price' : 'السعر', function (p) { return esc(priceText(p)); }) +
      row(l === 'en' ? 'Rating' : 'التقييم', function (p) {
        return p.rating ? esc(p.rating) + '/5' + (p.reviews ? ' (' + Number(p.reviews).toLocaleString() + ')' : '') : '—';
      }) +
      row(l === 'en' ? 'Category' : 'الفئة', function (p) {
        return esc(l === 'en' ? (p.category_en || p.category || '') : (p.category_ar || p.category || ''));
      }) +
      specKeys.slice(0, 6).map(function (k) {
        return row(k, function (p) { return esc(specRows(p, l)[k] || '—'); });
      }).join('') +
      row('', function (p) {
        var buy = /^https:\/\//.test(p.affiliate_amazon || '')
          ? ' · <a href="' + esc(p.affiliate_amazon) + '" target="_blank" rel="sponsored nofollow noopener">Amazon</a>' : '';
        return '<a href="product-detail.html?id=' + encodeURIComponent(p.id) + '">' +
          (l === 'en' ? 'Details' : 'التفاصيل') + '</a>' + buy;
      }) +
      '</table><p style="margin-top:.7rem;font-size:.75rem;opacity:.75">' +
      (l === 'en' ? 'Prices are confirmed on Amazon at checkout.'
                  : 'تُؤكَّد الأسعار على أمازون عند إتمام الشراء.') + '</p>';
    modal.classList.add('open');
  }

  /* ---------- client-side catalog assistant ---------- */
  var CATEGORY_KEYWORDS = [
    ['headphones', ['سماعات رأس', 'headphone']],
    ['smartwatch', ['ساعة', 'ساعات', 'ساعتين', 'ساعتان', 'watch', 'smartwatch']],
    ['earbuds', ['سماعات أذن', 'سماعات', 'سماعة', 'ايربودز', 'موسيقى', 'earbud', 'airpods', 'music']],
    ['smart-home', ['منزل ذكي', 'منزلي', 'smart home', 'إضاءة', 'كاميرا منزلية']],
    ['health', ['صحة', 'لياقة', 'نوم', 'health', 'fitness', 'رياضة']],
    ['gaming', ['ألعاب', 'العاب', 'gaming', 'game']],
    ['cameras', ['كاميرا', 'camera']],
    ['smart-glasses', ['نظارات', 'glasses']],
    ['productivity', ['إنتاجية', 'مكتب', 'productivity']],
    ['kitchen', ['مطبخ', 'kitchen']],
    ['sports', ['رياضي', 'sports']],
    ['car', ['سيارة', 'car']],
    ['kids', ['أطفال', 'اطفال', 'kids']],
    ['accessories', ['شاحن', 'ملحقات', 'charger', 'accessor']]
  ];
  function answerCatalogQuery(message, products, l) {
    l = l || lang();
    var list = Array.isArray(products) && products.length ? products : catalog;
    var q = String(message || '').toLowerCase();
    if (!list.length) {
      return l === 'en' ? 'The catalog is still loading — try again in a moment.'
                        : 'الكتالوج ما زال يُحمَّل — حاول بعد لحظات.';
    }
    var budgetMatch = q.match(/(\d+(?:[.,]\d+)?)/);
    var budget = budgetMatch ? parseFloat(budgetMatch[1].replace(',', '.')) : null;
    var category = null;
    CATEGORY_KEYWORDS.forEach(function (pair) {
      if (!category && pair[1].some(function (k) { return q.indexOf(k) >= 0; })) category = pair[0];
    });
    var pool = list.filter(function (p) { return !category || p.category === category; });
    if (budget) {
      var under = pool.filter(function (p) { return Number(p.price) <= budget; });
      if (under.length) pool = under;
    }
    var wantsCompare = /قارن|مقارنة|compare|vs/.test(q);
    var wantsCheap = /أرخص|ارخص|cheap|lowest|أقل سعر/.test(q);
    pool = pool.slice().sort(function (a, b) {
      if (wantsCheap) return (a.price || 0) - (b.price || 0);
      return ((b.featured ? 1 : 0) - (a.featured ? 1 : 0)) ||
             ((b.rating || 0) - (a.rating || 0)) || ((a.price || 0) - (b.price || 0));
    });
    var top = pool.slice(0, wantsCompare ? 2 : 3);
    if (!top.length) {
      return l === 'en' ? 'No matching products in the catalog yet. Try another category or budget.'
                        : 'لا توجد منتجات مطابقة في الكتالوج حالياً. جرّب فئة أو ميزانية أخرى.';
    }
    var lines = top.map(function (p, i) {
      return (i + 1) + '. ' + nameOf(p, l) + ' — ' + priceText(p) +
        (p.rating ? ' · ⭐ ' + p.rating + '/5' : '') +
        '\n   product-detail.html?id=' + p.id;
    });
    var head = wantsCompare
      ? (l === 'en' ? 'Here is a quick comparison of the top two:' : 'إليك مقارنة سريعة بين أفضل خيارين:')
      : (l === 'en' ? 'From our catalog, I suggest:' : 'من كتالوجنا أقترح عليك:');
    var tail = l === 'en'
      ? 'Use the ⚖️ Compare button on any product for a side-by-side table. Prices are confirmed on Amazon.'
      : 'استخدم زر ⚖️ قارن على أي منتج لجدول مقارنة كامل. تُؤكَّد الأسعار على أمازون.';
    return head + '\n' + lines.join('\n') + '\n' + tail;
  }
  function ensureCatalog() {
    if (catalog.length) return Promise.resolve(catalog);
    var url = cfg().productsUrl || './products.json';
    return fetch(url, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        var list = Array.isArray(data) ? data : (data && data.data) || [];
        setCatalog(list);
        return list;
      })
      .catch(function () { return []; });
  }

  var api = {
    lang: lang, esc: esc, localize: localize, nameOf: nameOf, priceText: priceText,
    getCart: getCart, saveCart: saveCart, addToCart: addToCart, setCartQty: setCartQty,
    removeFromCart: removeFromCart, cartCount: cartCount, updateCartBadges: updateCartBadges,
    getCompare: getCompare, toggleCompare: toggleCompare, clearCompare: clearCompare,
    openCompare: openCompare, renderCompareBar: renderCompareBar,
    setCatalog: setCatalog, ensureCatalog: ensureCatalog,
    answerCatalogQuery: answerCatalogQuery
  };
  global.NeoStore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', function () {
      updateCartBadges();
      renderCompareBar();
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
