/* NEO PULSE HUB — public runtime config with safe fallbacks.
   No secrets here. Every consumer must also work when this file is
   missing/blocked: read `(window.NEO_CONFIG || {})` and fall back. */
(function () {
  var defaults = {
    productsUrl: './products.json',
    // Empty = fully client-side catalog assistant (no external API call).
    chatApiUrl: '/api/chat',
    defaultLang: 'ar',
    defaultCurrency: 'USD',
    currencySymbols: { USD: '$', SAR: 'ر.س', AED: 'د.إ', EUR: '€' },
    currencyRates: { USD: 1, SAR: 3.75, AED: 3.67, EUR: 0.92 },
    cartKey: 'nph_cart',
    compareKey: 'nph_compare',
    compareMax: 3,
    featuredLimit: 18
  };
  var existing = (typeof window !== 'undefined' && window.NEO_CONFIG) || {};
  var merged = {};
  Object.keys(defaults).forEach(function (k) { merged[k] = defaults[k]; });
  Object.keys(existing).forEach(function (k) {
    if (existing[k] !== undefined && existing[k] !== null) merged[k] = existing[k];
  });
  merged.currencySymbols = Object.assign({}, defaults.currencySymbols, existing.currencySymbols || {});
  merged.currencyRates = Object.assign({}, defaults.currencyRates, existing.currencyRates || {});
  window.NEO_CONFIG = merged;
  window.NEO_CONFIG_DEFAULTS = defaults;
})();
