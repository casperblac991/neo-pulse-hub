/* NEO PULSE HUB — shared storefront: client-side compare and a client-side
   catalog assistant. Affiliate guide only: no cart, no static prices,
   ratings or review counts — check price at the seller. */
(function (global) {
  'use strict';
  var cfg = function () { return global.NEO_CONFIG || {}; };
  var COMPARE_KEY = function () { return cfg().compareKey || 'nph_compare'; };
  var catalog = [];

  function lang() {
    try {
      var q = new URLSearchParams(location.search).get('lang');
      if (q === 'en' || q === 'ar') return q;
      try{var q=new URLSearchParams(location.search).get('lang');if(q==='en'||q==='ar'){localStorage.setItem('nph_lang',q);return q;}}catch(e){}
      var s=localStorage.getItem('nph_lang'); return (s==='en'||s==='ar')?s:(cfg().defaultLang||'ar');
    } catch (e) { return cfg().defaultLang || 'ar'; }
  }
  function sellerLink(url, network) {
    if (global.NeoAffiliateLinks && global.NeoAffiliateLinks.sellerUrl) return global.NeoAffiliateLinks.sellerUrl(url, network) || '';
    try { var u = new URL(String(url || '')); var hosts = network === 'amazon' ? ['www.amazon.com','link.amazon'] : ['s.click.aliexpress.com'];
      if (u.protocol !== 'https:' || hosts.indexOf(u.hostname.toLowerCase()) === -1) return '';
      if (network === 'amazon' && u.hostname.toLowerCase() === 'www.amazon.com' && !u.searchParams.get('tag')) u.searchParams.set('tag', 'neopulsehub09-20');
      return u.toString(); } catch (e) { return ''; }
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>'"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c];
    });
  }
  function localize(v, l) {
    l = l || lang();
    if (v && typeof v === 'object' && !Array.isArray(v)) return l === 'en' ? (v.en || '') : (v.ar || v.en || '');
    return v || '';
  }
  function nameOf(p, l) { l = l || lang(); return localize(p && p.name, l) || (p && (l === 'en' ? p.name_en : (p.name_ar || p.name_en))) || ''; }
  function readJSON(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key) || 'null'); return v == null ? fallback : v; }
    catch (e) { return fallback; }
  }
  function writeJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }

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
      /* Compact tray on the opposite side from the assistant button
         (inline-start vs the widget's inline-end), capped so the two
         never meet; body padding is measured in renderCompareBar so
         page-end content can always scroll clear of the tray. */
      '#nphCompareBar{position:fixed;bottom:calc(16px + env(safe-area-inset-bottom,0px));inset-inline-start:12px;z-index:490;width:max-content;max-width:min(440px,calc(100vw - 96px));max-height:32dvh;overflow:auto;display:none;gap:.6rem;align-items:center;justify-content:center;flex-wrap:wrap;background:rgba(10,13,26,.97);border:1px solid rgba(96,165,250,.4);border-radius:14px;padding:.6rem .9rem;color:#e2e8f0;font-size:.85rem;box-shadow:0 14px 40px rgba(0,0,0,.5);box-sizing:border-box}' +
      '#nphCompareBar .nph-cmp-names{max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom}' +
      '#nphCompareBar button{background:linear-gradient(135deg,#3b82f6,#7c3aed);color:#fff;border:0;border-radius:10px;padding:.45rem 1rem;font-weight:700;cursor:pointer}' +
      '#nphCompareBar .nph-clear{background:transparent;border:1px solid rgba(226,232,240,.35)}' +
      '#nphCompareModal{position:fixed;inset:0;z-index:700;display:none;align-items:center;justify-content:center;padding:.5rem;background:rgba(2,5,16,.8)}' +
      '#nphCompareModal.open{display:flex}.nph-cmp-box{background:#0f1423;border:1px solid rgba(96,165,250,.35);border-radius:18px;max-width:920px;width:100%;max-height:calc(100dvh - 1rem);overflow:auto;padding:1rem;color:#e2e8f0;box-sizing:border-box}' +
      '.nph-cmp-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}.nph-cmp-box table{width:100%;min-width:520px;border-collapse:collapse;font-size:.88rem}.nph-cmp-box th,.nph-cmp-box td{border:1px solid rgba(99,179,237,.18);padding:.55rem;text-align:start;vertical-align:top;unicode-bidi:plaintext;overflow-wrap:anywhere}' +
      '@media(max-width:900px),(pointer:coarse) and (max-width:1200px){#nphCompareBar{left:12px;right:auto;inset-inline-start:auto;inset-inline-end:auto;max-width:calc(100vw - 96px);bottom:calc(16px + env(safe-area-inset-bottom,0px));font-size:.8rem;padding:.5rem .6rem;gap:.45rem;flex-wrap:nowrap;white-space:nowrap}#nphCompareBar .nph-cmp-names{display:none}.nph-cmp-box{padding:.8rem}.nph-cmp-box table{min-width:480px;font-size:.82rem}}' +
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
    /* Never sit over the open assistant: hide while its bubble is open,
       however it was opened (click, keyboard, programmatic). */
    var syncTray = function () {
      var bubble = document.querySelector('.chat-bubble');
      var open = document.body.classList.contains('chat-open') || (bubble && (bubble.classList.contains('show') || bubble.style.display === 'flex' || bubble.style.display === 'block'));
      bar.style.visibility = open ? 'hidden' : '';
    };
    document.addEventListener('click', function () { setTimeout(syncTray, 60); });
    try {
      var mo = new MutationObserver(syncTray);
      mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
      var bubbleEl = document.querySelector('.chat-bubble');
      if (bubbleEl) mo.observe(bubbleEl, { attributes: true, attributeFilter: ['class', 'style'] });
    } catch (e) {}
    document.body.appendChild(modal);
  }
  function renderCompareBar() {
    if (typeof document === 'undefined' || !document.body) return;
    ensureCompareUI();
    var bar = document.getElementById('nphCompareBar');
    var ids = getCompare();
    var l = lang();
    if (!ids.length || !catalog.length) { bar.style.display = 'none'; if (!ids.length) bar.innerHTML = ''; document.body.classList.remove('nph-compare-open'); document.body.style.paddingBottom = ''; document.documentElement.style.scrollPaddingBottom = ''; return; }
    /* No stale pre-filled compare: prune saved ids that are not in the
       loaded catalog, and hide the bar if nothing valid remains. */
    var valid = ids.filter(function (id) { return catalog.some(function (p) { return p.id === id; }); });
    if (valid.length !== ids.length) { writeJSON(COMPARE_KEY(), valid); ids = valid; }
    if (!ids.length) { bar.style.display = 'none'; bar.innerHTML = ''; document.body.classList.remove('nph-compare-open'); document.body.style.paddingBottom = ''; document.documentElement.style.scrollPaddingBottom = ''; return; }
    document.body.classList.add('nph-compare-open');
    var names = compareProducts().map(function (p) { return esc(nameOf(p, l)); }).join(' · ');
    bar.style.display = 'flex';
    bar.innerHTML = '<span>⚖️ ' + (l === 'en' ? 'Compare' : 'المقارنة') + ' (' + ids.length + '/' +
      (cfg().compareMax || 3) + ')' + (names ? '<span class="nph-cmp-names" dir="auto">: ' + names + '</span>' : '') + '</span>' +
      '<button type="button" id="nphCompareOpen">' + (l === 'en' ? 'Compare now' : 'قارن الآن') + '</button>' +
      '<button type="button" class="nph-clear" id="nphCompareClear">' + (l === 'en' ? 'Clear' : 'مسح') + '</button>';
    document.getElementById('nphCompareOpen').addEventListener('click', openCompare);
    document.getElementById('nphCompareClear').addEventListener('click', clearCompare);
    /* Reserve exactly the tray's measured height so the last content and
       its buttons can scroll fully clear of it at any width. */
    requestAnimationFrame(function () {
      var h = bar.offsetHeight + 32;
      document.body.style.paddingBottom = h + 'px';
      document.documentElement.style.scrollPaddingBottom = h + 'px';
    });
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
      return '<tr><th dir="auto">' + esc(label) + '</th>' + items.map(function (p) {
        return '<td dir="auto">' + fn(p) + '</td>';
      }).join('') + '</tr>';
    };
    box.innerHTML =
      '<button class="nph-cmp-close" aria-label="Close" onclick="document.getElementById(\'nphCompareModal\').classList.remove(\'open\')">✕</button>' +
      '<h3 style="margin-bottom:.8rem">⚖️ ' + (l === 'en' ? 'Product comparison' : 'مقارنة المنتجات') + '</h3>' +
      '<div class="nph-cmp-scroll"><table><tr><th></th>' + items.map(function (p) {
        return '<th dir="auto">' + esc(nameOf(p, l)) + '</th>';
      }).join('') + '</tr>' +
      row(l === 'en' ? 'Exact photo' : 'الصورة الدقيقة', function (p) { return p.image_exact ? (l === 'en' ? '✓ Verified exact product photo' : '✓ صورة المنتج نفسه موثقة') : '—'; }) +
      row(l === 'en' ? 'Photo' : 'الصورة', function (p) { return p.image ? '<img src="'+esc(global.NeoPulseVisuals && global.NeoPulseVisuals.resolveImageUrl ? global.NeoPulseVisuals.resolveImageUrl(p.image) : p.image)+'" alt="'+esc(nameOf(p,l))+'" style="width:96px;height:96px;object-fit:contain;background:#fff;border-radius:10px">' : '—'; }) +
      row(l === 'en' ? 'Featured pick' : 'اختيار مميز', function (p) { return p.featured ? (l==='en'?'Yes':'نعم') : (l==='en'?'No':'لا'); }) +
      row(l === 'en' ? 'Best for / summary' : 'لمن يناسب / ملخص', function (p) { var d=(p.description&&(p.description[l]||p.description.en||p.description.ar))||p.description_en||p.description_ar||''; return esc(String(d).slice(0,180)||'—'); }) +
      row(l === 'en' ? 'Category' : 'الفئة', function (p) {
        return esc(l === 'en' ? (p.category_en || p.category || '') : (p.category_ar || p.category || ''));
      }) +
      specKeys.slice(0, 10).map(function (k) {
        return row(k, function (p) { return esc(specRows(p, l)[k] || '—'); });
      }).join('') +
      row('', function (p) {
        var amazonUrl = sellerLink(p.affiliate_amazon, 'amazon');
        var buy = amazonUrl
          ? ' · <a href="' + esc(amazonUrl) + '" target="_blank" rel="sponsored nofollow noopener" data-placement="compare" data-product-id="' + esc(p.id || '') + '" data-category="' + esc(p.category || '') + '" data-link-type="direct">' + (l === 'en' ? 'Check price at seller' : 'تحقق من السعر عند البائع') + '</a>' : '';
        return '<a href="' + esc(p.canonical_path || '/products') + '">' +
          (l === 'en' ? 'Details' : 'التفاصيل') + '</a>' + buy;
      }) +
      '</table></div><p style="margin-top:.7rem;font-size:.75rem;opacity:.75">' +
      (l === 'en' ? 'Affiliate links: check price, availability and shipping at the seller.'
                  : 'روابط أفلييت: تحقق من السعر والتوفر والشحن عند البائع.') + '</p>';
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
    // Only verified exact-photo direct-link products are recommended; prices are not
    // verified here, so a budget cannot be used to filter honestly.
    list = list.filter(function (p) {
      return p && p.catalog_visible === true && p.affiliate_verified === true && p.image_exact === true && Boolean(p.image_source) &&
        ((String(p.affiliate_amazon || '').startsWith('https://www.amazon.com/dp/') || String(p.affiliate_amazon || '').startsWith('https://link.amazon/')) || String(p.affiliate_amazon || '').startsWith('https://link.amazon/')) &&
        /^(?:https:\/\/|images\/products\/|data:image\/)/.test(String(p.image || ''));
    });
    var category = null;
    CATEGORY_KEYWORDS.forEach(function (pair) {
      if (!category && pair[1].some(function (k) { return q.indexOf(k) >= 0; })) category = pair[0];
    });
    var pool = list.filter(function (p) { return !category || p.category === category; });
    var wantsCompare = /قارن|مقارنة|compare|vs/.test(q);
    pool = pool.slice().sort(function (a, b) {
      return ((b.featured ? 1 : 0) - (a.featured ? 1 : 0)) ||
             nameOf(a, l).localeCompare(nameOf(b, l), l);
    });
    var top = pool.slice(0, wantsCompare ? 2 : 3);
    if (!top.length) {
      return l === 'en' ? 'No verified direct-link products match yet. Try another category.'
                        : 'لا توجد منتجات موثقة برابط مباشر مطابقة حالياً. جرّب فئة أخرى.';
    }
    var lines = top.map(function (p, i) {
      return (i + 1) + '. ' + nameOf(p, l) + ' — ' +
        (l === 'en' ? 'check price at seller' : 'تحقق من السعر عند البائع') +
        '\n   ' + (p.canonical_path || '/products');
    });
    var head = wantsCompare
      ? (l === 'en' ? 'Here is a quick comparison of the top two:' : 'إليك مقارنة سريعة بين أفضل خيارين:')
      : (l === 'en' ? 'From our catalog, I suggest:' : 'من كتالوجنا أقترح عليك:');
    var tail = l === 'en'
      ? 'Use the ⚖️ Compare button on any product for a side-by-side table.' +
        (budget ? ' We do not show unverified prices, so please check your budget at the seller.' : ' Check price at the seller.')
      : 'استخدم زر ⚖️ قارن على أي منتج لجدول مقارنة كامل.' +
        (budget ? ' لا نعرض أسعاراً غير موثقة، فتحقق من ميزانيتك عند البائع.' : ' تحقق من السعر عند البائع.');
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
    lang: lang, esc: esc, localize: localize, nameOf: nameOf,
    getCompare: getCompare, toggleCompare: toggleCompare, clearCompare: clearCompare,
    openCompare: openCompare, renderCompareBar: renderCompareBar,
    setCatalog: setCatalog, ensureCatalog: ensureCatalog,
    answerCatalogQuery: answerCatalogQuery
  };
  global.NeoStore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', function () {
      renderCompareBar();
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
