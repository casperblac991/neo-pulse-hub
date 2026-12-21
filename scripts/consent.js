/* NEO PULSE HUB — privacy consent (2026-12-21)
   No cookie popup. Google Analytics and AdSense stay OFF by default:
   nothing is loaded and no measurement cookie is set until the visitor
   explicitly accepts from the small footer settings link.
   Refusing is one click and never blocks content. */
(() => {
  const GA_ID = 'G-JSJYQX8V65';
  const ADSENSE_CLIENT = 'ca-pub-5154456531537651';
  const CF_BEACON_TOKEN = 'd969794039a64dc9ad1487624f0f6b61'; // public site token, loaded only after consent
  const KEY = 'neo_measurement_consent';
  const lang = () => {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'en' || q === 'ar') return q;
    let saved=null; try{saved=localStorage.getItem('nph_lang')}catch(e){} return ((saved==='en'||saved==='ar') ? saved : (document.documentElement.lang || 'ar')).startsWith('en') ? 'en' : 'ar'; /* neo-products-inline-fix-20261221-inline1 */
  };
  function refresh() {
    const a = document.getElementById('neo-privacy-settings');
    if (a) a.textContent = T[lang()].link;
  }
  const T = {
    ar: { link: 'إعدادات الخصوصية والقياس', title: 'إعدادات الخصوصية والقياس', body: 'القياس (Google Analytics) والإعلانات مطفأة افتراضياً ولا تُحمَّل إلا بموافقتك الصريحة. الرفض لا يحجب أي محتوى.', accept: 'أوافق على القياس', refuse: 'أرفض القياس', close: 'إغلاق', statusOn: 'القياس يعمل بموافقتك.', statusOff: 'القياس مطفأ.' },
    en: { link: 'Privacy & measurement settings', title: 'Privacy & measurement settings', body: 'Measurement (Google Analytics) and ads are off by default and load only with your explicit consent. Refusing never blocks content.', accept: 'Accept measurement', refuse: 'Refuse measurement', close: 'Close', statusOn: 'Measurement is on with your consent.', statusOff: 'Measurement is off.' }
  };
  let loaded = false;
  function loadMeasurement() {
    if (loaded) return; loaded = true;
    const ga = document.createElement('script');
    ga.async = true; ga.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(ga);
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date()); window.gtag('config', GA_ID);
    const cf = document.createElement('script');
    cf.defer = true; cf.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    cf.setAttribute('data-cf-beacon', JSON.stringify({ token: CF_BEACON_TOKEN }));
    document.head.appendChild(cf);
    if (document.querySelector('ins.adsbygoogle, [data-neo-adsense]')) {
      const ads = document.createElement('script');
      ads.async = true; ads.crossOrigin = 'anonymous';
      ads.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + ADSENSE_CLIENT;
      document.head.appendChild(ads);
    }
  }
  function choice() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  if (choice() === 'granted') loadMeasurement();

  function openSettings() {
    const t = T[lang()];
    let dlg = document.getElementById('neo-consent-dialog');
    if (!dlg) {
      dlg = document.createElement('div');
      dlg.id = 'neo-consent-dialog';
      dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true');
      dlg.style.cssText = 'position:fixed;inset:auto 12px 12px 12px;max-width:520px;margin:auto;z-index:99999;background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:16px;padding:18px;font-family:system-ui,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.5)';
      document.body.appendChild(dlg);
    }
    const current = choice() === 'granted' ? t.statusOn : t.statusOff;
    dlg.innerHTML = '<strong style="font-size:1.05rem"></strong><p style="line-height:1.7"></p><p class="neo-consent-status" style="opacity:.85"></p>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
      '<button type="button" data-neo-consent="granted" style="min-height:48px;padding:10px 18px;border-radius:12px;border:0;background:#0284c7;color:#fff;cursor:pointer"></button>' +
      '<button type="button" data-neo-consent="denied" style="min-height:48px;padding:10px 18px;border-radius:12px;border:1px solid #64748b;background:transparent;color:#e2e8f0;cursor:pointer"></button>' +
      '<button type="button" data-neo-consent="close" style="min-height:48px;padding:10px 18px;border-radius:12px;border:0;background:transparent;color:#94a3b8;cursor:pointer"></button></div>';
    dlg.querySelector('strong').textContent = t.title;
    dlg.querySelector('p').textContent = t.body;
    dlg.querySelector('.neo-consent-status').textContent = current;
    dlg.querySelector('[data-neo-consent="granted"]').textContent = t.accept;
    dlg.querySelector('[data-neo-consent="denied"]').textContent = t.refuse;
    dlg.querySelector('[data-neo-consent="close"]').textContent = t.close;
    dlg.style.display = 'block';
    dlg.querySelectorAll('button').forEach((btn) => btn.addEventListener('click', () => {
      const v = btn.getAttribute('data-neo-consent');
      if (v === 'granted' || v === 'denied') { try { localStorage.setItem(KEY, v); } catch (e) {} if (v === 'granted') loadMeasurement(); }
      dlg.style.display = 'none';
    }));
  }
  function addLink() {
    if (document.getElementById('neo-privacy-settings')) return;
    const t = T[lang()];
    const wrap = document.createElement('div');
    wrap.style.cssText = 'text-align:center;padding:14px 10px 22px;font-family:system-ui,sans-serif';
    const a = document.createElement('a');
    a.id = 'neo-privacy-settings'; a.href = '#privacy-settings'; a.textContent = t.link;
    a.style.cssText = 'color:#7dd3fc;font-size:.85rem;text-decoration:underline';
    a.addEventListener('click', (e) => { e.preventDefault(); openSettings(); });
    wrap.appendChild(a);
    (document.querySelector('footer') || document.body).appendChild(wrap);
  }
  // Favicon: pages without a declared icon get the site icon.
  if (!document.querySelector('link[rel~="icon"]')) {
    const icon = document.createElement('link');
    icon.rel = 'icon'; icon.type = 'image/svg+xml'; icon.href = '/favicon.svg';
    document.head.appendChild(icon);
  }
  window.NeoConsent = { openSettings, choice, refresh };
  new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addLink); else addLink();
})();
