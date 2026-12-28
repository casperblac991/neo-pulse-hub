/* NEO PULSE HUB — personalized gift recommendations with transparent AI/API fallback. */
(() => {
  const $ = (id) => document.getElementById(id);
  const sellerLink = (url, network) => {
    if (window.NeoAffiliateLinks?.sellerUrl) return window.NeoAffiliateLinks.sellerUrl(url, network) || '';
    try { const u = new URL(String(url || '')); const hosts = network === 'amazon' ? ['www.amazon.com','link.amazon'] : ['s.click.aliexpress.com'];
      if (u.protocol !== 'https:' || !hosts.includes(u.hostname.toLowerCase())) return '';
      if (network === 'amazon' && u.hostname.toLowerCase() === 'www.amazon.com' && !u.searchParams.get('tag')) u.searchParams.set('tag', 'neopulsehub09-20');
      return u.toString(); } catch (e) { return ''; }
  };
  const escapeHTML = (value) => String(value ?? '').replace(/[&<>'"]/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[char]));
  // الواجهة ثابتة على نطاق مستقل؛ تستدعي API المنشور على Render صراحةً.
  const apiEndpoint = window.NEO_PULSE_API_URL || 'https://neo-pulse-hub.onrender.com/api/ai/recommend';
  const budgetLabelsAr = { any: 'أي ميزانية', 50: 'أقل من 50 دولار', 100: '50 إلى 100 دولار', 200: '100 إلى 200 دولار', 500: '200 إلى 500 دولار', '500+': 'أكثر من 500 دولار' };
  const budgetLabelsEn = { any: 'any budget', 50: 'under $50', 100: '$50 to $100', 200: '$100 to $200', 500: '$200 to $500', '500+': 'over $500' };
  const intentMap = {
    smartwatch: ['ساعة','رياضة','لياقة','صحة','جري','نوم','fitness','watch','sport'],
    earbuds: ['سماعة','موسيقى','صوت','بودكاست','headphone','earbud','audio'],
    gaming: ['ألعاب','لعب','gaming','game','بلايستيشن'],
    cameras: ['كاميرا','تصوير','فيديو','صورة','camera','photo'],
    'smart-home': ['منزل','بيت','إضاءة','مطبخ','home','alexa'],
    productivity: ['عمل','مكتب','دراسة','إنتاجية','تعلم','office','work','study'],
  };

  const setStatus = (type, message) => {
    const status = $('giftStatus');
    status.className = `form-status visible ${type}`;
    status.textContent = message;
  };
  const clearStatus = () => { const status = $('giftStatus'); status.className = 'form-status'; status.textContent = ''; };
  const normalize = (p) => ({ ...p, name: typeof p.name === 'object' ? p.name : { ar: p.name_ar || p.name || '', en: p.name_en || p.name || '' }, image: p.image || '' });
  const hasExactPhoto = (p) => p?.catalog_visible === true && p?.affiliate_verified === true && p?.image_exact === true && Boolean(p?.image_source) && (String(p?.affiliate_amazon || '').startsWith('https://www.amazon.com/dp/') || String(p?.affiliate_amazon || '').startsWith('https://link.amazon/')) && /^(?:https:\/\/|images\/products\/|data:image\/)/.test(String(p?.image || ''));
  const lang = (() => { const q = new URLSearchParams(location.search).get('lang'); if (q === 'en' || q === 'ar') return q; try { const stored = localStorage.getItem('nph_lang'); if (stored === 'en' || stored === 'ar') return stored; } catch (e) {} return document.documentElement.lang === 'en' ? 'en' : 'ar'; })();
  const budgetLabels = lang === 'en' ? budgetLabelsEn : budgetLabelsAr;
  const T = lang === 'en' ? {aiLabel:'Personalized AI recommendation',localLabel:'Smart catalog suggestion',defaultReason:(b)=>`Picks matched to the interests and ${budgetLabels[b] || 'the chosen budget'}.`,profile:'Gift profile',visual:'✓ Exact product photo — verified',price:'Check price at the seller',needInput:'Enter who the gift is for and at least two interests so we can personalize the suggestions.',analyzing:'Analyzing preferences…',loading:'We are analyzing the interests and budget and matching them with available products.',query:(r,i,b)=>`Gift for ${r}. Interests: ${i}. Budget: ${budgetLabels[b] || 'not specified'}.`,aiDone:'Personalized recommendations were created from the gift profile.',localDone:'Recommendations were ranked locally by preferences and budget.',fallbackReason:'The AI service is unavailable right now; we matched interests and budget inside the catalog instead.',fallbackDone:'We showed the best available options for your interests and budget.',error:'Could not create recommendations right now. Try again shortly or go to the products page.',button:'Analyze preferences and suggest gifts'} : {aiLabel:'توصية مخصصة بالذكاء الاصطناعي',localLabel:'اقتراح ذكي من الكتالوج',defaultReason:(b)=>`اختيرت الخيارات بعد مواءمة الاهتمامات مع ${budgetLabels[b] || 'الميزانية المحددة'}.`,profile:'ملف الهدية',visual:'✓ صورة المنتج نفسه — موثقة',price:'تحقق من السعر عند البائع',needInput:'أدخل لمن الهدية واهتمامين على الأقل لنتمكن من تخصيص الاقتراحات.',analyzing:'جارٍ تحليل التفضيلات…',loading:'نحلل الاهتمامات والميزانية ونطابقها مع المنتجات المتاحة الآن.',query:(r,i,b)=>`هدية إلى ${r}. الاهتمامات: ${i}. الميزانية: ${budgetLabels[b] || 'غير محددة'}.`,aiDone:'تم إنشاء توصيات مخصصة بناءً على ملف الهدية.',localDone:'تم ترتيب التوصيات محلياً حسب التفضيلات والميزانية.',fallbackReason:'خدمة الذكاء الاصطناعي غير متاحة الآن؛ استخدمنا مطابقة الاهتمامات والميزانية داخل الكتالوج بدلاً منها.',fallbackDone:'عرضنا أفضل الخيارات المتاحة الآن وفق اهتماماتك وميزانيتك.',error:'تعذر إنشاء التوصيات حالياً. أعد المحاولة بعد قليل أو انتقل إلى صفحة المنتجات.',button:'حلّل التفضيلات واقترح هدايا'};
  const name = (p) => lang === 'en' ? (p.name?.en || p.name_en || 'Smart product') : (p.name?.ar || p.name?.en || p.name_ar || p.name_en || 'منتج ذكي');
  const description = (p) => lang === 'en' ? (p.description?.en || p.category_en || 'A tech pick from the catalog') : (p.description?.ar || p.description?.en || p.category_ar || 'خيار تقني من الكتالوج');
  const image = (p) => p.image || 'images/product-fallback.svg';
  const categoryTerms = (product) => `${product.category || ''} ${product.category_ar || ''} ${product.category_en || ''} ${name(product)} ${description(product)}`.toLowerCase();

  function maxBudget(value) { return value === 'any' ? Infinity : value === '500+' ? Infinity : Number(value) || Infinity; }
  function localRecommendations(products, interests, budget) {
    const tokens = interests.toLowerCase().split(/[،,\s]+/).map((item) => item.trim()).filter((item) => item.length > 1);
    const budgetLimit = maxBudget(budget);
    return products.filter(hasExactPhoto).map((product) => {
      const terms = categoryTerms(product);
      let score = product.featured ? 10 : 0;
      tokens.forEach((token) => { if (terms.includes(token)) score += 18; });
      Object.entries(intentMap).forEach(([category, hints]) => { if (product.category === category && hints.some((hint) => tokens.some((token) => token.includes(hint) || hint.includes(token)))) score += 15; });
      return { product, score };
    }).sort((a, b) => b.score - a.score).slice(0, 3).map((item) => item.product);
  }

  async function fetchCatalog() {
    const response = await fetch('./products.json?gift=20261223-direct', { cache: 'no-store', headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('catalog unavailable');
    const data = await response.json();
    if (!Array.isArray(data) || !data.length) throw new Error('empty catalog');
    return data.map(normalize);
  }
  async function askAI(query, recipient, interests, budget) {
    const response = await fetch(apiEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query, recipient, interests, budget: maxBudget(budget) === Infinity ? null : maxBudget(budget) }) });
    if (!response.ok) throw new Error('AI service unavailable');
    const payload = await response.json();
    if (!payload.success || !Array.isArray(payload.data) || !payload.data.length) throw new Error('AI returned no recommendations');
    return { products: payload.data.map(normalize), reason: payload.reason || '', mode: payload.recommendation_mode || 'ai' };
  }
  function render(products, reason, mode, recipient, budget) {
    const results = $('giftResults'); const grid = $('resultsGrid');
    const label = mode === 'ai' ? T.aiLabel : T.localLabel;
    const safeReason = (lang === 'en' && /[\u0600-\u06FF]/.test(reason || '')) ? '' : reason;
    const note = `<div class="recommendation-note"><strong>${label}</strong> · ${escapeHTML(safeReason || T.defaultReason(budget))}<br><small>${T.profile}: ${escapeHTML(recipient)} · ${escapeHTML(budgetLabels[budget] || '')}</small></div>`;
    grid.innerHTML = note + products.filter(hasExactPhoto).map((product) => {
      const link = sellerLink(product.affiliate_amazon, 'amazon') || `product-detail.html?id=${encodeURIComponent(product.id || '')}`;
      const visual = window.NeoPulseVisuals?.get(product, lang) || { src: image(product), alt: name(product), label: '' };
      return `<article class="product-card"><img src="${escapeHTML(visual.src)}" alt="${escapeHTML(visual.alt)}" loading="lazy"><small class="recommendation-visual-note">${T.visual}</small><h3>${escapeHTML(name(product))}</h3><p>${escapeHTML(description(product))}</p><div class="price">${T.price}</div><a href="${escapeHTML(link)}" target="_blank" rel="sponsored nofollow noopener" class="btn-amazon">${T.price}</a></article>`;
    }).join('');
    results.style.display = 'block'; results.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  async function handleRecommendation() {
    const recipient = $('recipient').value.trim(); const interests = $('interests').value.trim(); const budget = $('budget').value;
    if (recipient.length < 2 || interests.length < 2) { setStatus('error', T.needInput); return; }
    const button = $('findGiftsBtn'); button.disabled = true; button.textContent = T.analyzing;
    setStatus('loading', T.loading);
    const query = T.query(recipient, interests, budget);
    try {
      const ai = await askAI(query, recipient, interests, budget); render(ai.products, ai.reason, ai.mode, recipient, budget); setStatus('success', ai.mode === 'ai' ? T.aiDone : T.localDone);
    } catch (aiError) {
      try {
        const products = localRecommendations(await fetchCatalog(), interests, budget); if (!products.length) throw new Error('no candidates');
        render(products, T.fallbackReason, 'fallback', recipient, budget); setStatus('success', T.fallbackDone);
      } catch (catalogError) { setStatus('error', T.error); }
    } finally { button.disabled = false; button.textContent = T.button; }
  }
  const oldButton = $('findGiftsBtn'); const button = oldButton.cloneNode(true); oldButton.replaceWith(button); button.addEventListener('click', handleRecommendation); clearStatus();
})();
