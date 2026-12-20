/**
 * NEO PULSE HUB — Affiliate Link Tracker
 * Records affiliate clicks & estimated revenue attribution in localStorage.
 * Zero external services, zero PII, works offline. ~1KB.
 * Usage (on any page): <script src="scripts/affiliate-tracker.js" defer></script>
 */
(function () {
  'use strict';
  var STORAGE_KEY = 'nph_affiliate_log_v1';
  var NETWORKS = [
    { id: 'amazon', match: 'amazon.com', tagParam: 'tag', tag: 'neopulsehub09-20' },
    { id: 'aliexpress', match: 'aliexpress.com' },
    { id: 'ebay', match: 'ebay.com' },
    { id: 'walmart', match: 'walmart.com' },
    { id: 'banggood', match: 'banggood.com' }
  ];

  function detectNetwork(url) {
    var lower = String(url || '').toLowerCase();
    for (var i = 0; i < NETWORKS.length; i++) {
      if (lower.indexOf(NETWORKS[i].match) !== -1) return NETWORKS[i].id;
    }
    return 'other';
  }

  function readLog() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{"clicks":[],"daily":{}}'); }
    catch (e) { return { clicks: [], daily: {} }; }
  }

  function writeLog(log) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(log)); }
    catch (e) { /* storage full — ignore */ }
  }

  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var network = detectNetwork(href);
    if (network === 'other') return;

    var log = readLog();
    var today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    var page = location.pathname.split('/').pop() || 'index';

    // Repair untagged Amazon links (e.g. dynamically rendered ones) so
    // the click still carries the Associates tag.
    if (network === 'amazon' && href.indexOf('tag=') === -1) {
      a.href = href + (href.indexOf('?') === -1 ? '?' : '&') + 'tag=neopulsehub09-20';
      href = a.href;
    }
    if (typeof window.gtag === 'function') { window.gtag('event', 'affiliate_click', { network: network, affiliate_network: network, page_path: location.pathname, link_url: href.split('?')[0], transport_type: 'beacon' }); }
    log.clicks.push({
      network: network,
      page: page,
      date: today,
      ts: Date.now()
    });
    // Keep only last 500 clicks to stay within localStorage limits
    if (log.clicks.length > 500) log.clicks = log.clicks.slice(-500);

    log.daily[today] = (log.daily[today] || 0) + 1;

    // Aggregate counts per network for quick admin view
    log.byNetwork = log.byNetwork || {};
    log.byNetwork[network] = (log.byNetwork[network] || 0) + 1;

    writeLog(log);
  }, true); // capture phase so it fires before any navigation


  // Conversion events beyond affiliate: Gumroad purchase + PayPal/checkout.
  document.addEventListener('click', function (ev) {
    if (typeof window.gtag !== 'function') return;
    var el = ev.target && ev.target.closest ? ev.target.closest('a[href],button') : null;
    if (!el) return;
    var href = el.getAttribute('href') || '';
    var evName = null;
    if (/gumroad\.com\//i.test(href)) evName = 'purchase_click';
    else if (/paypal\.com/i.test(href) || el.id === 'paypalBtn' || /checkout\.html/i.test(href)) evName = 'checkout_click';
    else if (/free-sample/i.test(href)) evName = 'free_sample_click';
    if (evName) window.gtag('event', evName, { page_path: location.pathname, link_url: href.split('?')[0].slice(0, 120), transport_type: 'beacon' });
  }, true);

  // Expose a tiny admin helper: window.NPH_AFFILIATE_STATS()
  window.NPH_AFFILIATE_STATS = function () {
    var log = readLog();
    return {
      totalClicks: log.clicks.length,
      clicksByNetwork: log.byNetwork || {},
      clicksByDay: log.daily || {},
      lastClicks: log.clicks.slice(-10)
    };
  };
})();

