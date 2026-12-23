/**
 * NEO PULSE HUB — Affiliate Link Tracker
 * Records affiliate clicks in localStorage ONLY after measurement consent.
 * Zero external services, zero PII, works offline. ~1KB.
 * Usage (on any page): <script src="scripts/affiliate-tracker.js" defer></script>
 */
(function () {
  'use strict';
  var STORAGE_KEY = 'nph_affiliate_log_v1';
  var HOSTS = { amazon: ['www.amazon.com', 'link.amazon'], aliexpress: ['s.click.aliexpress.com'] };
  function detectNetwork(url) {
    if (window.NeoAffiliateLinks) return window.NeoAffiliateLinks.networkFor(url) || 'other';
    try { var u = new URL(String(url||'')); if (u.protocol !== 'https:' || u.username || u.password || u.port) return 'other';
      for (var id in HOSTS) if (HOSTS[id].indexOf(u.hostname.toLowerCase()) !== -1) return id;
    } catch (e) {}
    return 'other';
  }

  function hasConsent() {
    try { return localStorage.getItem('neo_measurement_consent') === 'granted'
      || localStorage.getItem('analytics_consent_' + location.hostname) === 'granted'; }
    catch (e) { return false; }
  }
  // Privacy-safe prior handling: a log written before this gate (or after
  // consent was refused/withdrawn) is deleted, never kept or sent.
  if (!hasConsent()) { try { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem('nph_affiliate_clicks'); } catch (e) {} }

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

    var today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    var page = location.pathname.split('/').pop() || 'index';

    // Repair untagged Amazon links (e.g. dynamically rendered ones) so
    // the click still carries the Associates tag.
    if (network === 'amazon') {
      var tagged = window.NeoAffiliateLinks ? window.NeoAffiliateLinks.withAmazonTag(href) : null;
      if (tagged) { a.href = tagged; href = tagged; }
    }
    // Placement tracking (2026-12-23): Amazon sub-tags need an approved
    // sub-tag ID and AliExpress custom strings are unverified for the
    // current s.click format, so outbound URLs are left untouched apart
    // from the Associates tag repair above. Placement/product instead go
    // to GA as affiliate_click params. gtag exists only after the visitor
    // grants measurement consent in consent.js, so this stays consent-gated.
    var placement = a.getAttribute('data-placement') || (a.closest('[data-placement]') || {}).dataset?.placement || page;
    var productId = a.getAttribute('data-product-id') || a.getAttribute('data-product') || new URLSearchParams(location.search).get('id') || '';
    var category = a.getAttribute('data-category') || '';
    var linkType = a.getAttribute('data-link-type') || (/\/s\?|wholesale|SearchText/.test(href) ? 'search' : 'direct');
    var dedupeKey = href + '|' + placement + '|' + productId;
    var now = Date.now();
    if (window.__nphAffLast && window.__nphAffLast.key === dedupeKey && now - window.__nphAffLast.ts < 1000) return;
    window.__nphAffLast = { key: dedupeKey, ts: now };
    if (hasConsent() && typeof window.gtag === 'function') { window.gtag('event', 'affiliate_click', { network: network, affiliate_network: network, placement: placement, product_id: String(productId).slice(0, 80), category: category, link_type: linkType, page_path: location.pathname, link_url: href.split('?')[0], transport_type: 'beacon' }); }
    if (!hasConsent()) return; // no local click log without consent
    var log = readLog();
    log.clicks.push({
      network: network,
      placement: placement,
      product_id: String(productId).slice(0, 80),
      link_type: linkType,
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
    if (!hasConsent() || typeof window.gtag !== 'function') return;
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
    if (!hasConsent()) { try { localStorage.removeItem(STORAGE_KEY); } catch (e) {} return { totalClicks: 0, clicksByNetwork: {}, clicksByDay: {}, lastClicks: [] }; }
    var log = readLog();
    return {
      totalClicks: log.clicks.length,
      clicksByNetwork: log.byNetwork || {},
      clicksByDay: log.daily || {},
      lastClicks: log.clicks.slice(-10)
    };
  };
})();

