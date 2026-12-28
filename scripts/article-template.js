/* NEO PULSE HUB — unified blog article template (2026-12-21)
   Preserves every article, URL and content. Adds one consistent header:
   honest publication date/time (real recorded values only — never invented),
   author/source, affiliate disclosure, table of contents, share, related.
   If an article records only a date, the time is shown as not recorded. */
(() => {
  if (document.getElementById('neo-article-meta')) return;
  const path = location.pathname;
  if (/\/(index|blog|blog_index_ar|blog_index_en)\.html$/.test(path) || path.endsWith('/blog/')) return;
  const isEn = /\/blog\/en\//.test(path) || (document.documentElement.lang || '').startsWith('en'); try { localStorage.setItem('nph_lang', isEn ? 'en' : 'ar'); } catch (e) {} if(isEn){document.documentElement.lang='en';document.documentElement.dir='ltr';if(document.body){document.body.dir='ltr';document.body.style.textAlign='left';}}
  const T = isEn ? {
    author: 'By: NEO PULSE HUB editorial team', published: 'Published:', updated: 'Updated:',
    noDate: 'Publication date not recorded', noTime: 'time not recorded',
    disclosure: 'Affiliate disclosure: some links on this page are affiliate links. We may earn a small commission at no extra cost to you. Price, stock, shipping and warranty are set by the seller — check the seller page before buying. No hands-on testing is claimed unless stated in the article.',
    toc: 'Contents', share: 'Share', copy: 'Copy link', copied: 'Link copied',
    related: 'Keep exploring', blog: 'All articles', products: 'Product guide', disclosureLink: 'Full affiliate disclosure'
  } : {
    author: 'بقلم: فريق تحرير NEO PULSE HUB', published: 'تاريخ النشر:', updated: 'آخر تحديث:',
    noDate: 'تاريخ النشر غير مسجل', noTime: 'الوقت غير مسجل',
    disclosure: 'إفصاح أفلييت: بعض الروابط في هذه الصفحة روابط تسويق بالعمولة، وقد نحصل على عمولة صغيرة دون تكلفة إضافية عليك. السعر والتوفر والشحن والضمان يحددها البائع — تحقق في صفحة البائع قبل الشراء. لا ندّعي اختباراً عملياً إلا إذا ذُكر صراحة في المقال.',
    toc: 'محتويات المقال', share: 'مشاركة', copy: 'نسخ الرابط', copied: 'تم نسخ الرابط',
    related: 'تابع الاستكشاف', blog: 'كل المقالات', products: 'دليل المنتجات', disclosureLink: 'الإفصاح الكامل عن الأفلييت'
  };
  function recordedDate() {
    const meta = document.querySelector('meta[property="article:published_time"], meta[name="date"], meta[name="publish-date"]');
    if (meta && meta.content) return meta.content.trim();
    for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const data = JSON.parse(s.textContent);
        const items = Array.isArray(data) ? data : [data];
        for (const item of items) if (item && item.datePublished) return String(item.datePublished);
      } catch (e) { /* ignore malformed JSON-LD */ }
    }
    const time = document.querySelector('time[datetime]');
    if (time) return time.getAttribute('datetime');
    const bodyText = document.body ? document.body.innerText : '';
    const iso = bodyText.match(/(?:📅|Date|التاريخ)[^0-9]{0,30}(20\d\d-\d\d-\d\d)/);
    if (iso) return iso[1];
    const arMonths = {'يناير':1,'فبراير':2,'مارس':3,'أبريل':4,'مايو':5,'يونيو':6,'يوليو':7,'أغسطس':8,'سبتمبر':9,'أكتوبر':10,'نوفمبر':11,'ديسمبر':12};
    const ar = bodyText.match(/(\d{1,2})\s+(يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر)\s+(20\d\d)/);
    if (ar) return ar[3] + '-' + String(arMonths[ar[2]]).padStart(2,'0') + '-' + String(ar[1]).padStart(2,'0');
    const fileDate = path.match(/(20\d\d-\d\d-\d\d)/);
    if (fileDate) return fileDate[1];
    return '';
  }
  function formatDate(raw) {
    if (!raw) return T.noDate;
    const hasTime = /T\d\d:\d\d/.test(raw);
    const d = new Date(raw);
    if (isNaN(d)) return raw + ' · ' + T.noTime;
    const locale = isEn ? 'en-GB' : 'ar-EG-u-nu-latn';
    const datePart = d.toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Europe/Madrid' });
    if (!hasTime) return datePart + ' · ' + T.noTime;
    const timePart = d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
    return datePart + ' · ' + timePart + ' (Europe/Madrid)';
  }
  const h1 = document.querySelector('h1');
  if (!h1) return;
  const meta = document.createElement('section');
  meta.id = 'neo-article-meta'; meta.className = 'neo-article-meta';
  meta.setAttribute('dir', isEn ? 'ltr' : 'rtl');
  const raw = recordedDate();
  meta.innerHTML = '<div class="neo-meta-row"><span class="neo-author"></span><span class="neo-published"></span></div><p class="neo-disclosure"></p>';
  meta.querySelector('.neo-author').textContent = T.author;
  const pub = meta.querySelector('.neo-published');
  pub.textContent = T.published + ' ';
  const timeEl = document.createElement('time');
  if (raw) timeEl.setAttribute('datetime', raw);
  timeEl.textContent = formatDate(raw);
  pub.appendChild(timeEl);
  meta.querySelector('.neo-disclosure').textContent = T.disclosure;
  h1.insertAdjacentElement('afterend', meta);

  const seenH=new Set(); const headings = [...document.querySelectorAll('h2, h3')].filter((h) => {const k=h.textContent.trim().toLowerCase(); if(!k||seenH.has(k))return false; seenH.add(k); return true;});
  if (headings.length >= 2 && !document.querySelector('.toc-section, .neo-article-toc')) {
    const toc = document.createElement('nav');
    toc.className = 'neo-article-toc'; toc.setAttribute('dir', isEn ? 'ltr' : 'rtl');
    toc.innerHTML = '<strong></strong><ol></ol>';
    toc.querySelector('strong').textContent = T.toc;
    const list = toc.querySelector('ol');
    headings.slice(0, 12).forEach((h, i) => {
      if (!h.id) h.id = 'neo-section-' + (i + 1);
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = '#' + h.id; a.textContent = h.textContent.trim().replace(/^\d+\s*[.)]\s*/, ''); /* the <ol> already numbers it */
      li.appendChild(a); list.appendChild(li);
    });
    meta.insertAdjacentElement('afterend', toc);
  }
  const share = document.createElement('div');
  share.className = 'neo-article-share'; share.setAttribute('dir', isEn ? 'ltr' : 'rtl');
  const url = encodeURIComponent(location.href);
  const title = encodeURIComponent(document.title);
  share.innerHTML =
    '<a target="_blank" rel="noopener" href="https://wa.me/?text=' + title + '%20' + url + '">WhatsApp</a>' +
    '<a target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=' + url + '">Facebook</a>' +
    '<a target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=' + title + '&url=' + url + '">X</a>' +
    '<button type="button"></button>';
  const copyBtn = share.querySelector('button');
  copyBtn.textContent = T.copy;
  copyBtn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.href); copyBtn.textContent = T.copied; } catch (e) { copyBtn.textContent = location.href; }
  });
  const related = document.createElement('section');
  related.className = 'neo-article-related'; related.setAttribute('dir', isEn ? 'ltr' : 'rtl');
  related.innerHTML = '<strong></strong><br>' + '<a href="'+(isEn?'/blog/en/':'/blog/ar/')+'"></a> · <a href="/products'+(isEn?'?lang=en':'')+'"></a> · <a href="/affiliate-disclosure' + (isEn ? '?lang=en' : '') + '"></a>';
  related.querySelector('strong').textContent = T.related;
  const links = related.querySelectorAll('a');
  links[0].textContent = T.blog; links[1].textContent = T.products; links[2].textContent = T.disclosureLink;
  document.body.appendChild(share);
  if(!document.querySelector('.nph-related,.neo-article-related')) document.body.appendChild(related);
})();
