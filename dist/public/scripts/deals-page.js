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
  grid.innerHTML = '<div class="deals-notice" role="status">● جارٍ تحميل مختارات موثقة برابط مباشر…</div>';
  fetch('./products.json?v=2026.12.23.direct-verified', { cache: 'no-store', headers: { Accept: 'application/json' } })
    .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then((data) => {
      const items = (Array.isArray(data) ? data : []).filter(hasExactPhoto)
        .sort((a, b) => ((b.featured ? 1 : 0) - (a.featured ? 1 : 0))).slice(0, 6);
      if (!items.length) throw new Error('no verified products');
      grid.innerHTML = '<div class="deals-notice" role="status">● مختارات بصورة دقيقة ورابط Amazon مباشر فقط؛ تحقق من السعر والتوفر عند البائع. روابط أفلييت.</div>' + items.map((p) => {
        const name = localized(p.name, p.name_ar, p.name_en);
        const desc = localized(p.description, p.category_ar, p.category_en);
        const link = sellerLink(p.affiliate_amazon, 'amazon') || `product-detail.html?id=${encodeURIComponent(p.id || '')}`;
        return `<article class="deal-card"><img src="${escapeHTML(p.image)}" alt="${escapeHTML(name)}" loading="lazy"><small class="deal-visual-note">✓ صورة المنتج نفسه — موثقة</small><h3>${escapeHTML(name)}</h3><p>${escapeHTML(desc)}</p><div><span class="price-new">تحقق من السعر عند البائع</span></div><a href="${escapeHTML(link)}" target="_blank" rel="sponsored nofollow noopener" class="btn-buy-deal" data-placement="deals" data-product-id="${escapeHTML(p.id || '')}" data-category="${escapeHTML(p.category || '')}" data-link-type="direct">تحقق من السعر عند البائع</a></article>`;
      }).join('');
    })
    .catch(() => {
      grid.innerHTML = '<div class="deals-notice" role="status">تعذر تحميل المختارات حالياً. <a href="products.html">تصفح المنتجات الموثقة</a></div>';
    });
})();
