/* NEO PULSE HUB — featured picks: ONLY verified exact-photo products from
   products.json. No static prices: check price at the seller. */
(() => {
  const sellerLink = (url, network) => {
    if (window.NeoAffiliateLinks?.sellerUrl) return window.NeoAffiliateLinks.sellerUrl(url, network) || '';
    try { const u = new URL(String(url || '')); const hosts = network === 'amazon' ? ['www.amazon.com','link.amazon'] : ['s.click.aliexpress.com'];
      if (u.protocol !== 'https:' || !hosts.includes(u.hostname.toLowerCase())) return '';
      if (network === 'amazon' && u.hostname.toLowerCase() === 'www.amazon.com' && !u.searchParams.get('tag')) u.searchParams.set('tag', 'neopulsehub09-20');
      return u.toString(); } catch (e) { return ''; }
  };
  const escapeHTML = (value) => String(value ?? '').replace(/[&<>'"]/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[char]));
  const lang = (() => { const q = new URLSearchParams(location.search).get('lang'); if (q === 'en' || q === 'ar') return q; try { const stored = localStorage.getItem('nph_lang'); if (stored === 'en' || stored === 'ar') return stored; } catch (e) {} return document.documentElement.lang === 'en' ? 'en' : 'ar'; })();
  const localized = (value, arFallback, enFallback) => lang === 'en' ? ((value && value.en) || enFallback || (typeof value === 'string' ? value : '')) : ((value && (value.ar || value.en)) || arFallback || enFallback || (typeof value === 'string' ? value : ''));
  const grid = document.getElementById('dealsGrid');
  if (!grid) return;
  const hasExactPhoto = (p) => p?.catalog_visible === true && p?.affiliate_verified === true && p?.image_exact === true && Boolean(p?.image_source) && (String(p?.affiliate_amazon || '').startsWith('https://www.amazon.com/dp/') || String(p?.affiliate_amazon || '').startsWith('https://link.amazon/')) && /^(?:https:\/\/|images\/products\/|data:image\/)/.test(String(p?.image || ''));
  const T = lang === 'en' ? {loading:'● Loading verified picks with direct links…',notice:'● Picks with an exact product photo and a direct Amazon link only; check price and availability at the seller. Affiliate links.',visual:'✓ Exact product photo — verified',price:'Check price at the seller',error:'Could not load the picks right now. ',browse:'Browse verified products'} : {loading:'● جارٍ تحميل مختارات موثقة برابط مباشر…',notice:'● مختارات بصورة دقيقة ورابط Amazon مباشر فقط؛ تحقق من السعر والتوفر عند البائع. روابط أفلييت.',visual:'✓ صورة المنتج نفسه — موثقة',price:'تحقق من السعر عند البائع',error:'تعذر تحميل المختارات حالياً. ',browse:'تصفح المنتجات الموثقة'};
  grid.innerHTML = '<div class="deals-notice" role="status">' + T.loading + '</div>';
  fetch('./products.json?v=2026.12.23.direct-verified', { cache: 'no-store', headers: { Accept: 'application/json' } })
    .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then((data) => {
      const items = (Array.isArray(data) ? data : []).filter(hasExactPhoto)
        .sort((a, b) => ((b.featured ? 1 : 0) - (a.featured ? 1 : 0))).slice(0, 6);
      if (!items.length) throw new Error('no verified products');
      grid.innerHTML = '<div class="deals-notice" role="status">' + T.notice + '</div>' + items.map((p) => {
        const name = localized(p.name, p.name_ar, p.name_en);
        const desc = localized(p.description, p.category_ar, p.category_en);
        const link = sellerLink(p.affiliate_amazon, 'amazon') || `product-detail.html?id=${encodeURIComponent(p.id || '')}`;
        return `<article class="deal-card"><img src="${escapeHTML(p.image)}" alt="${escapeHTML(name)}" loading="lazy"><small class="deal-visual-note">${T.visual}</small><h3>${escapeHTML(name)}</h3><p>${escapeHTML(desc)}</p><div><span class="price-new">${T.price}</span></div><a href="${escapeHTML(link)}" target="_blank" rel="sponsored nofollow noopener" class="btn-buy-deal" data-placement="deals" data-product-id="${escapeHTML(p.id || '')}" data-category="${escapeHTML(p.category || '')}" data-link-type="direct">${T.price}</a></article>`;
      }).join('');
    })
    .catch(() => {
      grid.innerHTML = '<div class="deals-notice" role="status">' + T.error + '<a href="products.html?lang=' + lang + '">' + T.browse + '</a></div>';
    });
})();
