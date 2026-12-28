/* NEO PULSE HUB — privacy consent (2026-12-21, CF apex site token 2026-12-25)
   No cookie popup. Cloudflare Web Analytics is cookieless (no cookies,
   no fingerprinting, aggregate counts only) and loads by default so
   visit counts are not consent-skewed. Google Analytics and AdSense
   stay OFF by default: nothing is loaded and no measurement cookie is
   set until the visitor explicitly accepts from the small footer
   settings link. Refusing is one click and never blocks content. */
(() => {
  const GA_ID = 'G-JSJYQX8V65';
  const ADSENSE_CLIENT = 'ca-pub-5154456531537651';
  const CF_BEACON_TOKEN = 'bb7f4881b22f4087980a75f4bb86de1f'; // public site token, public site token, cookieless beacon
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
    ar: { link: 'إعدادات الخصوصية والقياس', title: 'إعدادات الخصوصية والقياس', body: 'Google Analytics والإعلانات مطفأة افتراضياً ولا تُحمَّل إلا بموافقتك الصريحة. عدّاد Cloudflare Web Analytics يعمل بدون كوكيز وبدون تتبع فردي لأعداد مجمّعة فقط. الرفض لا يحجب أي محتوى.', accept: 'أوافق على القياس', refuse: 'أرفض القياس', close: 'إغلاق', statusOn: 'القياس يعمل بموافقتك.', statusOff: 'القياس مطفأ.' },
    en: { link: 'Privacy & measurement settings', title: 'Privacy & measurement settings', body: 'Google Analytics and ads are off by default and load only with your explicit consent. Cloudflare Web Analytics counts aggregate visits cookielessly, with no individual tracking. Refusing never blocks content.', accept: 'Accept measurement', refuse: 'Refuse measurement', close: 'Close', statusOn: 'Measurement is on with your consent.', statusOff: 'Measurement is off.' }
  };
  let loaded = false;
  function stopMeasurement() {
    // Withdrawal takes effect immediately on this page: GA opt-out flag,
    // Consent Mode denied update, and clearing measurement storage.
    // Already-loaded gtag.js cannot be unloaded, but ga-disable stops
    // every further hit/event from this page.
    window['ga-disable-' + GA_ID] = true;
    window.__analyticsLoaded = false;
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
    }
    try { sessionStorage.removeItem('wnw_utm'); } catch (e) {}
    try { localStorage.removeItem('nph_affiliate_log_v1'); localStorage.removeItem('nph_affiliate_clicks'); } catch (e) {}
    if (window.__wnwUtmMemory) window.__wnwUtmMemory = {};
  }
  function loadMeasurement() {
    if (choice() !== 'granted') return;
    window['ga-disable-' + GA_ID] = false;
    // Global guard, not just the closure flag: if consent.js executes
    // twice (duplicate include, versioned + unversioned URL, re-inject),
    // a second closure would otherwise send a second gtag('config')
    // and GA would record a double page_view for one page load.
    if (loaded || window.__neoGaConfigured === GA_ID) {
      loaded = true; window.__analyticsLoaded = true;
      if (typeof window.gtag === 'function') window.gtag('consent', 'update', { analytics_storage: 'granted', ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted' });
      return;
    }
    loaded = true; window.__analyticsLoaded = true; window.__neoGaConfigured = GA_ID;
    if (!document.querySelector('script[src*="googletagmanager.com/gtag/js?id=' + GA_ID + '"]')) {
      const ga = document.createElement('script');
      ga.async = true; ga.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
      document.head.appendChild(ga);
    }
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date()); window.gtag('config', GA_ID, window.wnwGaConfig ? window.wnwGaConfig({}) : {});
    if (document.querySelector('ins.adsbygoogle, [data-neo-adsense]')) {
      const ads = document.createElement('script');
      ads.async = true; ads.crossOrigin = 'anonymous';
      ads.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + ADSENSE_CLIENT;
      document.head.appendChild(ads);
    }
  }
  function loadCookieless() {
    if (document.querySelector('script[src*="cloudflareinsights.com/beacon"]')) return;
    const cf = document.createElement('script');
    cf.defer = true; cf.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    cf.setAttribute('data-cf-beacon', JSON.stringify({ token: CF_BEACON_TOKEN }));
    document.head.appendChild(cf);
  }
  loadCookieless();
  function choice() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  if (choice() === 'granted') loadMeasurement();

  function openSettings() {
    const t = T[lang()];
    let dlg = document.getElementById('neo-consent-dialog');
    if (!dlg) {
      dlg = document.createElement('div');
      dlg.id = 'neo-consent-dialog';
      dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true');
      dlg.style.cssText = 'position:fixed;inset:auto 12px calc(96px + env(safe-area-inset-bottom,0px)) 12px;max-width:520px;margin:auto;z-index:99999;background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:16px;padding:18px;font-family:system-ui,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.5)';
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
      if (v === 'granted' || v === 'denied') { try { localStorage.setItem(KEY, v); } catch (e) {} if (v === 'granted') { if (window.wnwPersistUtm) window.wnwPersistUtm(); loadMeasurement(); } else stopMeasurement(); }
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
  window.NeoConsent = { openSettings, choice, refresh, stopMeasurement };
  /* No MutationObserver: language switches call NeoConsent.refresh() / reload link text. */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addLink); else addLink();
})();

/* GA measurement standard 2026-12-22: one qualified lead event.
   qualify_lead fires ONLY after a consented email signup is stored
   successfully by the server (subscribe_to_newsletter or /api/subscribe).
   It never fires on click/submit attempt. Fable additionally requires the
   parents-only checkbox in its form before that request is sent.
   Internal QA: open any page once with ?ga_internal=1 (and ?ga_internal=0
   to clear); GA config then carries traffic_type=internal for the GA4
   Internal Traffic data filter. UTM values are captured for the session
   and attached to the lead event without any email/PII. */
(function () {
  var PLATFORM = 'neo';
  try {
    var q = new URLSearchParams(location.search);
    if (q.get('ga_internal') === '1') localStorage.setItem('wnw_internal_traffic', '1');
    if (q.get('ga_internal') === '0') localStorage.removeItem('wnw_internal_traffic');
    var utm = {};
    ['utm_source','utm_medium','utm_campaign','utm_content','utm_term'].forEach(function (k) {
      var v = q.get(k); if (v) utm[k] = String(v).slice(0, 100); /* preserve UTM case */
    });
    // UTM values stay in memory only until measurement consent is
    // granted; nothing is written to sessionStorage before consent.
    window.__wnwUtmMemory = utm;
    window.wnwPersistUtm = function () {
      try {
        if (localStorage.getItem('neo_measurement_consent') !== 'granted') return;
        if (window.__wnwUtmMemory && Object.keys(window.__wnwUtmMemory).length) sessionStorage.setItem('wnw_utm', JSON.stringify(window.__wnwUtmMemory));
      } catch (e) {}
    };
    window.wnwPersistUtm();
  } catch (e) {}
  window.wnwInternalTraffic = function () {
    try { return localStorage.getItem('wnw_internal_traffic') === '1' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname); }
    catch (e) { return false; }
  };
  window.wnwGaConfig = function (extra) {
    var cfg = extra || {};
    if (window.wnwInternalTraffic()) cfg.traffic_type = 'internal';
    try { if (new URLSearchParams(location.search).get('ga_debug') === '1') cfg.debug_mode = true; } catch (e) {}
    return cfg;
  };
  /* Shared consent-gated GA event helper (2026-12-28). Conversion
     clicks such as affiliate_click go through here so that no event
     fires before analytics consent is granted or after it is
     withdrawn, the session UTM/campaign params are attached, and no
     PII (email/phone/token/address/user id) is ever sent. There is
     still no cookie popup: consent is the footer settings control. */
  window.wnwGaEvent = function (eventName, params) {
    if (!eventName || typeof window.gtag !== 'function') return false;
    var consent = null;
    try { consent = localStorage.getItem('analytics_consent_' + location.hostname) || localStorage.getItem('neo_measurement_consent') || localStorage.getItem('fable_ga_consent'); } catch (e) {}
    if (consent !== 'granted') return false; // withdrawal stops events immediately
    var utm = {};
    try { utm = JSON.parse(sessionStorage.getItem('wnw_utm') || '{}'); } catch (e) {}
    if (!utm || typeof utm !== 'object') utm = {};
    var mem = window.__wnwUtmMemory || {};
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (k) {
      if (mem[k]) utm[k] = String(mem[k]).slice(0, 100);
    });
    var clean = {};
    Object.keys(params || {}).forEach(function (k) {
      if (/email|phone|password|token|address|user_?id/i.test(k)) return; // no PII
      var v = params[k];
      if (v === undefined || v === null || v === '') return;
      clean[k] = typeof v === 'string' ? v.slice(0, 100) : v;
    });
    var merged = Object.assign({}, utm, clean, {
      platform: PLATFORM,
      page_path: location.pathname,
      transport_type: 'beacon'
    });
    if (merged.utm_campaign && !merged.campaign) merged.campaign = merged.utm_campaign;
    if (window.wnwInternalTraffic()) merged.traffic_type = 'internal';
    window.gtag('event', String(eventName).slice(0, 40), merged);
    return true;
  };
  var lastLeadAt = 0;
  window.wnwQualifyLead = function (leadType, qualification) {
    var now = Date.now();
    if (now - lastLeadAt < 30000) return false;
    if (typeof window.gtag !== 'function') return false;
    var consent = null;
    try { consent = localStorage.getItem('analytics_consent_' + location.hostname) || localStorage.getItem('neo_measurement_consent') || localStorage.getItem('fable_ga_consent'); } catch (e) {}
    if (consent !== 'granted') return false; // withdrawal stops lead events immediately
    lastLeadAt = now;
    var utm = {};
    try { utm = JSON.parse(sessionStorage.getItem('wnw_utm') || '{}'); } catch (e) {}
    var params = Object.assign({}, utm, {
      platform: PLATFORM,
      lead_type: leadType || 'email_signup',
      qualification: qualification || 'successful_consented_signup',
      page_path: location.pathname,
      transport_type: 'beacon'
    });
    if (window.wnwInternalTraffic()) params.traffic_type = 'internal';
    // One lead event only: firing generate_lead + qualify_lead for the
    // same signup double-counted every gift/newsletter lead.
    window.gtag('event', 'qualify_lead', params);
    return true;
  };
  if (!window.__wnwLeadFetchWrapped && typeof window.fetch === 'function') {
    window.__wnwLeadFetchWrapped = true;
    var originalFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      var url = '';
      try { url = typeof input === 'string' ? input : (input && input.url) || ''; } catch (e) {}
      var isLead = /subscribe_to_newsletter|\/api\/subscribe(?:\?|$)/.test(url);
      return originalFetch(input, init).then(function (response) {
        if (isLead && response && response.ok) {
          window.wnwQualifyLead('email_signup', PLATFORM === 'fable' ? 'parent_confirmed_consented_signup' : 'successful_consented_signup');
        }
        return response;
      });
    };
  }
})();
