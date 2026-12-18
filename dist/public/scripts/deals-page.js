/* NEO PULSE HUB — verified deal cards with local image fallback and matching destinations. */
(() => {
  const deals = [
    { name: 'ساعة أبل واتش ألترا 2', category: 'smartwatch', description: 'ساعة متينة للمغامرات والتمارين مع تتبع متقدم للنشاط.', image: 'images/products/Lf6rD7HuugSb.jpg', price: 799, link: 'https://www.amazon.com/s?k=Apple+Watch+Ultra+2&tag=neopulsehub09-20' },
    { name: 'ساعة سامسونج جالكسي ووتش 7', category: 'smartwatch', description: 'ساعة ذكية للصحة واللياقة مع متابعة يومية واضحة.', image: 'images/products/Nwz8VU3re2bv.jpg', price: 329, link: 'https://www.amazon.com/s?k=Samsung+Galaxy+Watch+7&tag=neopulsehub09-20' },
    { name: 'ساعة Garmin Fenix 7X برو', category: 'smartwatch', description: 'خيار قوي للرياضة في الهواء الطلق والتمارين الطويلة.', image: 'images/products/TvEXUBnP9BjG.jpg', price: 899, link: 'https://www.amazon.com/s?k=Garmin+Fenix+7X+Pro&tag=neopulsehub09-20' },
  ];
  const escapeHTML = (value) => String(value).replace(/[&<>'"]/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[char]));
  const grid = document.getElementById('dealsGrid');
  if (!grid) return;
  grid.innerHTML = `<div class="deals-notice" role="status">● مختارات من الكتالوج؛ تُؤكَّد الأسعار والتوفر على أمازون عند الشراء.</div>` + deals.map((deal) => { const visual = window.NeoPulseVisuals?.get(deal, document.documentElement.lang || 'ar') || { src: 'images/product-fallback.svg', alt: deal.name }; return `<article class="deal-card"><img src="${escapeHTML(visual.src)}" alt="${escapeHTML(visual.alt)}" loading="lazy">${visual.label ? `<small class="deal-visual-note">${escapeHTML(visual.label)}</small>` : ''}<h3>${escapeHTML(deal.name)}</h3><p>${escapeHTML(deal.description)}</p><div><span class="price-new">$${deal.price}</span></div><a href="${escapeHTML(deal.link)}" target="_blank" rel="sponsored nofollow noopener" class="btn-buy-deal">عرض المنتج</a></article>`; }).join('');
})();
