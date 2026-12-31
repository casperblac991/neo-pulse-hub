/* NEO PULSE HUB — catalog: ONLY products with a verified exact real photo AND a verified direct
   Amazon product link are shown. Everything else stays hidden in products.json. No static prices, ratings,
   review counts or add-to-cart: affiliate guide only, price at the seller. */
(() => {
  const VERSION = '2026.12.24.phoneqa1';
  const CFG = window.NEO_CONFIG || {};
  let allProducts = [];
  let visibleProducts = [];
  let currentCategory = 'all';
  let searchTerm = '';
  let sortMode = 'featured';
  const PAGE_SIZE = 24; /* perf 2026-12-21: never render all visible cards at once */
  let shownCount = PAGE_SIZE;
  let lastFiltered = [];
    let currentLang = (() => { const q = new URLSearchParams(location.search).get('lang'); if (q === 'en' || q === 'ar') { try { localStorage.setItem('nph_lang', q); } catch (e) {} return q; } return localStorage.getItem('nph_lang') || 'ar'; })(); /* neo-products-inline-fix-20261221-inline1 */

  const $ = (id) => document.getElementById(id);
  const text = (id, value) => { const el = $(id); if (el) el.textContent = value; };
  const copy = () => currentLang === 'en' ? {
    loadingTitle: 'Loading the catalog', loadingBody: 'We are bringing the verified direct-link products into the guide.',
    errorTitle: 'The catalog could not be loaded', errorBody: 'Please check your connection and try again. Your filters are ready once the catalog returns.', retry: 'Try again',
    empty: 'No verified direct-link products match yet. Try another term or category.', visible: 'verified direct-link products', visibleOne: 'verified direct-link product',
    checkPrice: 'Check price at seller', buyAmazon: 'Check price at seller', details: 'Read guide', compare: '⚖️ Compare',
    exactPhoto: '✓ Exact product photo — verified', featured: 'Featured', showMore: 'Show more products', showingOf: (a,b)=>`Showing ${a} of ${b}`,
    notice: (shown, hidden) => `Showing ${shown} ${shown === 1 ? 'product' : 'products'} with verified exact photos and direct Amazon product links only. ${hidden} more catalog ${hidden === 1 ? 'item stays' : 'items stay'} hidden until both are verified — no search links, placeholder images, unverified prices or ratings. Links are affiliate links; we may earn a commission at no extra cost to you. Check price, availability and shipping at the seller.`
  } : {
    loadingTitle: 'جارٍ تحميل الكتالوج', loadingBody: 'نحضّر المنتجات ذات الصور الموثقة لعرضها في الدليل.',
    errorTitle: 'تعذر تحميل الكتالوج', errorBody: 'تحقق من اتصالك ثم حاول مجدداً. ستصبح الفلاتر جاهزة فور عودة الكتالوج.', retry: 'إعادة المحاولة',
    empty: 'لا توجد منتجات موثقة برابط مباشر مطابقة حالياً. جرّب كلمة أو فئة أخرى.', visible: 'منتجاً بصورة موثقة ورابط مباشر',
    checkPrice: 'تحقق من السعر عند البائع', buyAmazon: 'تحقق من السعر عند البائع', details: 'اقرأ الدليل', compare: '⚖️ قارن',
    exactPhoto: '✓ صورة المنتج نفسه — موثقة', featured: 'مميز', showMore: 'عرض المزيد من المنتجات', showingOf: (a,b)=>`عرض ${a} من ${b}`,
    notice: (shown, hidden) => `نعرض ${shown} ${shown === 1 ? 'منتج' : shown === 2 ? 'منتجين' : 'منتجاً'} بصورة دقيقة موثقة ورابط Amazon مباشر فقط. ${hidden} ${hidden === 1 ? 'منتج آخر' : hidden === 2 ? 'منتجان آخران' : 'منتجاً آخر'} في الكتالوج ${hidden === 2 ? 'مخفيان' : 'مخفي'} حتى يتوفر له الاثنان — بلا روابط بحث وبلا صور عامة وبلا أسعار أو تقييمات غير موثقة. الروابط أفلييت؛ قد نحصل على عمولة بدون تكلفة إضافية عليك. تحقق من السعر والتوفر والشحن عند البائع.`
  };

  const sellerLink = (url, network) => {
    if (window.NeoAffiliateLinks?.sellerUrl) return window.NeoAffiliateLinks.sellerUrl(url, network) || '';
    try { const u = new URL(String(url || '')); const hosts = network === 'amazon' ? ['www.amazon.com','link.amazon'] : ['s.click.aliexpress.com'];
      if (u.protocol !== 'https:' || !hosts.includes(u.hostname.toLowerCase())) return '';
      if (network === 'amazon' && u.hostname.toLowerCase() === 'www.amazon.com' && !u.searchParams.get('tag')) u.searchParams.set('tag', 'neopulsehub09-20');
      return u.toString(); } catch (e) { return ''; }
  };
  const escapeHTML = (value) => String(value ?? '').replace(/[&<>'"]/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[char]));
  const localize = (value, lang = currentLang) => {
    if (value && typeof value === 'object' && !Array.isArray(value)) return lang === 'en' ? (value.en || '') : (value.ar || value.en || '');
    return value || '';
  };
  const hasExactPhoto = (product) => product?.catalog_visible === true && product?.affiliate_verified === true && product?.image_exact === true && Boolean(product?.image_source) && ((String(product?.affiliate_amazon || '').startsWith('https://www.amazon.com/dp/') || String(product?.affiliate_amazon || '').startsWith('https://link.amazon/')) || String(product?.affiliate_amazon || '').startsWith('https://link.amazon/')) && /^(?:https:\/\/|images\/products\/|data:image\/)/.test(String(product?.image || ''));
  const normalize = (product) => ({
    ...product,
    id: product.id || '',
    name: typeof product.name === 'object' ? product.name : { ar: product.name_ar || product.name || '', en: product.name_en || '' },
    category_ar: product.category_ar || product.category || '',
    category_en: product.category_en || product.category || '',
    image: product.image || '',
  });
  const supportedData = (payload) => Array.isArray(payload) ? payload : (Array.isArray(payload?.data) ? payload.data : []);
  /* Phone QA 2026-12-24: multiword search must match every word in any order
     (the old whole-phrase includes() failed e.g. "wireless earbuds" /
     "سماعات لاسلكية" when words were not adjacent). Normalise Arabic
     diacritics/tatweel and common letter variants on both sides. */
  const normalizeSearch = (value) => String(value ?? '').toLowerCase()
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[إأآا]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const searchTokens = (value) => normalizeSearch(value).split(' ').filter(Boolean);
  const productHaystack = (product) => {
    const specs = [product.specifications, product.specs].flatMap((s) => {
      if (!s || typeof s !== 'object') return [];
      return Object.values(s).flatMap((v) => (v && typeof v === 'object') ? [...Object.keys(v), ...Object.values(v).map((x) => localize(x, 'ar') + ' ' + localize(x, 'en'))] : [String(v)]);
    });
    return normalizeSearch([localize(product.name, 'ar'), localize(product.name, 'en'), product.category, product.category_ar, product.category_en, ...specs].join(' '));
  };
  /* A card whose exact photo fails to load is removed; drop it from the
     visible set too so printed counts always match rendered cards. */
  window.__neoCatalogImageError = (img) => {
    const card = img?.closest?.('.product-card'); const id = card?.getAttribute('data-product-id');
    card?.remove();
    if (id && visibleProducts.some((p) => String(p.id) === id)) {
      visibleProducts = visibleProducts.filter((p) => String(p.id) !== id);
      text('totalMetric', visibleProducts.length.toLocaleString());
      text('categoryMetric', new Set(visibleProducts.map((p) => p.category).filter(Boolean)).size.toLocaleString());
      text('featuredMetric', visibleProducts.filter((p) => p.featured).length.toLocaleString());
      renderProducts();
    }
  };

  function showStatus(state, detail = '') {
    const grid = $('productsGrid');
    if (!grid) return;
    const lang = copy();
    grid.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false');
    if (state === 'loading') {
      grid.innerHTML = '<div class="product-skeleton"></div><div class="product-skeleton"></div><div class="product-skeleton"></div>';
      return;
    }
    if (state === 'error') {
      grid.innerHTML = `<section class="catalog-status" role="alert"><div class="catalog-status-inner"><div class="catalog-status-icon">!</div><h3>${lang.errorTitle}</h3><p>${escapeHTML(detail || lang.errorBody)}</p><button type="button" class="status-retry" id="retryCatalog">↻ ${lang.retry}</button></div></section>`;
      $('retryCatalog')?.addEventListener('click', fetchProducts);
    }
  }

  async function loadFrom(url) {
    const response = await fetch(url, { cache: 'default', headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = supportedData(await response.json());
    if (!data.length) throw new Error('empty catalog');
    return data.map(normalize);
  }

  async function fetchProducts() {
    showStatus('loading');
    const sources = [`${CFG.productsUrl || './products.json'}?v=${VERSION}`, `/api/products?limit=100`];
    let lastError = null;
    for (const source of sources) {
      try {
        allProducts = await loadFrom(source);
        visibleProducts = allProducts.filter(hasExactPhoto);
        const requestedCategory = new URLSearchParams(window.location.search).get('category') || (location.hash.match(/category=([a-z-]+)/) || [])[1];
        const requestedSearch = new URLSearchParams(window.location.search).get('search');
        if (requestedSearch) { searchTerm = requestedSearch.trim(); const si = document.getElementById('productSearch'); if (si) si.value = searchTerm; }
        if (requestedCategory && visibleProducts.some((product) => product.category === requestedCategory)) {
          currentCategory = requestedCategory;
          document.querySelectorAll('.category-btn').forEach((item) => item.classList.toggle('active', item.getAttribute('onclick')?.includes(`'${requestedCategory}'`)));
        }
        text('totalMetric', visibleProducts.length.toLocaleString());
        text('categoryMetric', new Set(visibleProducts.map((p) => p.category).filter(Boolean)).size.toLocaleString());
        text('featuredMetric', visibleProducts.filter((p) => p.featured).length.toLocaleString());
        document.querySelectorAll('[data-cat-count]').forEach((el) => {
          const cat = el.getAttribute('data-cat-count');
          const n = cat === 'all' ? visibleProducts.length : visibleProducts.filter((p) => p.category === cat).length;
          el.textContent = n;
          const btn = el.closest('.category-btn');
          if (btn && cat !== 'all') btn.style.display = n ? '' : 'none';
        });
        window.NeoStore?.setCatalog(visibleProducts);
        renderProducts();
        return;
      } catch (error) { lastError = error; }
    }
    console.error('Catalog loading failed:', lastError);
    showStatus('error');
  }

  function renderProducts(append = false) {
    const grid = $('productsGrid');
    if (!grid) return;
    if (!visibleProducts.length) { const lang0 = copy(); const n0 = parseInt(($('visibleCount')?.textContent||'').replace(/[^0-9]/g,''),10)||0; text('visibleCount', `${n0} ${n0===1&&lang0.visibleOne?lang0.visibleOne:lang0.visible}`); text('toolbarCount', `${n0} ${currentLang === 'en' ? 'of' : 'من'} ${n0}`); return; }
    const lang = copy();
    const tokens = searchTokens(searchTerm);
    let filtered = visibleProducts.filter((product) => {
      if (currentCategory !== 'all' && product.category !== currentCategory) return false;
      if (!tokens.length) return true;
      const haystack = productHaystack(product);
      return tokens.every((token) => haystack.includes(token));
    });
    if (sortMode === 'name') filtered.sort((a, b) => localize(a.name).localeCompare(localize(b.name), currentLang));
    else filtered.sort((a, b) => ((b.featured ? 1 : 0) - (a.featured ? 1 : 0)) || localize(a.name).localeCompare(localize(b.name), currentLang));
    text('visibleCount', `${filtered.length} ${filtered.length === 1 && lang.visibleOne ? lang.visibleOne : lang.visible}`);
    /* Toolbar shows cards actually rendered now (first page) of the filtered
       total, so it never disagrees with what is on screen. */
    text('toolbarCount', lang.showingOf(Math.min(shownCount, filtered.length), filtered.length));
    grid.setAttribute('aria-busy', 'false');
    if (!filtered.length) {
      grid.innerHTML = `<section class="catalog-status"><div class="catalog-status-inner"><div class="catalog-status-icon">⌕</div><h3>${lang.empty}</h3><p>${currentLang === 'en' ? 'Clear one of the active filters to see more products.' : 'أزل أحد عوامل التصفية الحالية لعرض خيارات أكثر.'}</p></div></section>`;
      return;
    }
    lastFiltered = filtered;
    const pageItems = append ? filtered.slice(Math.max(0, shownCount - PAGE_SIZE), shownCount) : filtered.slice(0, shownCount);
    const hidden = Math.max(0, allProducts.length - visibleProducts.length);
    const notice = `<div class="catalog-notice" role="status">● ${escapeHTML(lang.notice(visibleProducts.length, hidden))}</div>`;
    const cardsHTML = pageItems.map((product, idx) => {
      const name = escapeHTML(localize(product.name));
      const category = escapeHTML(currentLang === 'en' ? product.category_en : product.category_ar);
      const badge = product.featured ? lang.featured : '';
      const specs = Object.entries(localize(product.specifications) || localize(product.specs) || {}).slice(0, 3).map(([key, value]) => `<span dir="auto">${escapeHTML(key)}: ${escapeHTML(localize(value))}</span>`).join('');
      const amazon = sellerLink(product.affiliate_amazon, 'amazon');
      const aliexpress = /\/item\//.test(String(product.affiliate_aliexpress || '')) ? sellerLink(product.affiliate_aliexpress, 'aliexpress') : '';
      return `<article class="product-card" data-product-id="${escapeHTML(product.id)}"><div class="product-image"><img src="${escapeHTML(window.NeoPulseVisuals?.resolveImageUrl(product.image) || product.image)}" alt="${name}" loading="${!append && idx < 2 ? 'eager' : 'lazy'}" ${!append && idx < 2 ? 'fetchpriority="high"' : ''} width="640" height="480" decoding="async" referrerpolicy="no-referrer" onerror="window.__neoCatalogImageError&&window.__neoCatalogImageError(this)"><span class="visual-status">${escapeHTML(lang.exactPhoto)}</span>${badge ? `<span class="badge">${escapeHTML(badge)}</span>` : ''}</div><div class="product-info"><div class="product-category" dir="auto">${category}</div><h3 class="product-name" dir="auto">${name}</h3><div class="check-price">${escapeHTML(lang.checkPrice)}</div>${specs ? `<div class="spec-preview">${specs}</div>` : ''}<div class="card-actions card-actions-primary">${amazon ? `<a href="${escapeHTML(amazon)}" target="_blank" rel="sponsored nofollow noopener" class="buy-btn" data-placement="products-catalog" data-product-id="${escapeHTML(product.id)}" data-category="${escapeHTML(product.category || '')}" data-link-type="direct">${escapeHTML(lang.buyAmazon)}</a>` : ''}${aliexpress ? `<a href="${escapeHTML(aliexpress)}" target="_blank" rel="sponsored nofollow noopener" class="buy-btn buy-btn-alt" data-placement="products-catalog" data-product-id="${escapeHTML(product.id)}" data-category="${escapeHTML(product.category || '')}" data-link-type="direct">${currentLang==='en'?'Check price at seller (AliExpress)':'تحقق من السعر عند البائع (AliExpress)'}</a>` : ''}</div><div class="card-actions"><a href="${product.canonical_path || '/products'}" class="details-btn">${escapeHTML(lang.details)}</a><button type="button" class="details-btn" data-compare-id="${escapeHTML(product.id)}" aria-pressed="false" onclick="window.NeoStore.toggleCompare('${escapeHTML(product.id)}')">${escapeHTML(lang.compare)}</button></div></div></article>`;
    }).join('');
    if (append && grid.querySelector('.product-card')) {
      grid.querySelector('.catalog-more')?.remove();
      grid.insertAdjacentHTML('beforeend', cardsHTML);
    } else {
      grid.innerHTML = notice + cardsHTML;
    }
    if (filtered.length > shownCount) {
      const more = document.createElement('div');
      more.className = 'catalog-more';
      more.innerHTML = `<button type="button" class="details-btn catalog-more-btn" id="showMoreBtn">${escapeHTML(lang.showMore)} (${escapeHTML(lang.showingOf(Math.min(shownCount, filtered.length), filtered.length))})</button><div id="catalogSentinel" aria-hidden="true"></div>`;
      grid.appendChild(more);
      $('showMoreBtn')?.addEventListener('click', loadMore);
      /* No IntersectionObserver auto-load: Show More click only (reader/perf). */
    }
    window.NeoStore?.renderCompareBar();
  }
  function loadMore() {
    if (shownCount >= lastFiltered.length) return;
    shownCount += PAGE_SIZE;
    renderProducts(true);
  }
  function resetAndRender() { shownCount = PAGE_SIZE; renderProducts(); }

  let searchTimer = null;
  window.updateSearch = (value) => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { searchTerm = value.trim(); resetAndRender(); }, 150); };
  window.sortCatalog = (mode) => { sortMode = mode; resetAndRender(); };
  window.filterCategory = (category, button) => { currentCategory = category; shownCount = PAGE_SIZE; const g=$('productsGrid'); if(g) g.innerHTML=''; document.querySelectorAll('.category-btn').forEach((item) => item.classList.remove('active')); button?.classList.add('active'); button?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); resetAndRender(); };
  window.switchLanguage = (lang) => {
    currentLang = lang; localStorage.setItem('nph_lang', lang);
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; document.title = lang === 'en' ? 'Global Products | NEO PULSE HUB' : 'المنتجات العالمية | NEO PULSE HUB'; const pv=document.getElementById('neo-privacy-settings'); if(pv) pv.textContent = lang==='en' ? 'Privacy & measurement settings' : 'إعدادات الخصوصية والقياس';
    $('langAr')?.classList.toggle('active', lang === 'ar'); $('langEn')?.classList.toggle('active', lang === 'en');
    document.querySelectorAll('[data-ar][data-en]').forEach((el) => { el.textContent = lang === 'en' ? el.getAttribute('data-en') : el.getAttribute('data-ar'); });
    document.querySelectorAll('img[data-alt-ar][data-alt-en]').forEach((el) => { el.alt = lang === 'en' ? el.getAttribute('data-alt-en') : el.getAttribute('data-alt-ar'); });
    document.querySelectorAll('[data-ar-ph][data-en-ph]').forEach((el) => { el.placeholder = lang === 'en' ? el.getAttribute('data-en-ph') : el.getAttribute('data-ar-ph'); });
    const ft = document.getElementById('nphFreeTools'); if (ft) ft.setAttribute('aria-label', lang === 'en' ? 'Free tools' : 'أدوات مجانية');
    /* Preserve active language on every internal link (product guides,
       disclosure, free tools) so EN mode never lands on an Arabic page.
       External seller links (Amazon / link.amazon) are untouched. */
    document.querySelectorAll('a[href^="/"]').forEach((a) => {
      const p = a.getAttribute('href').split(/[?#]/)[0];
      if (p.startsWith('/blog/')) return;
      try { const u = new URL(a.getAttribute('href'), location.origin); u.searchParams.set('lang', lang); a.href = u.pathname + u.search + u.hash; } catch (e) {}
    });
    text('pageTitle', lang === 'en' ? 'Verified Direct-Link Tech Guide' : 'دليل تقنية بروابط مباشرة موثقة');
    text('pageSub', lang === 'en' ? 'Only products with a verified exact photo and direct Amazon product link are shown. Affiliate links; check price, availability and shipping at the seller.' : 'نعرض فقط المنتجات ذات الصورة الدقيقة الموثقة ورابط Amazon المباشر. روابط أفلييت؛ تحقق من السعر والتوفر والشحن عند البائع.');
    text('heroKicker', lang === 'en' ? 'Global Affiliate Guide' : 'دليل أفلييت عالمي');
    window.NeoStore?.renderCompareBar(); window.NeoConsent?.refresh(); /* auth-client.js not loaded on catalog (static Login link) */
    renderProducts();
  };
  const initCatalog = () => { window.switchLanguage(currentLang); fetchProducts(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initCatalog, { once: true }); else initCatalog();
})();
