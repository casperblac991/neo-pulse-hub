/* NEO affiliate link validation: only catalog domains, https only. */
(function (root) {
  'use strict';
  var HOSTS = {
    amazon: ['www.amazon.com', 'link.amazon'],
    aliexpress: ['s.click.aliexpress.com']
  };
  function networkFor(url) {
    try {
      var u = new URL(String(url || ''));
      if (u.protocol !== 'https:' || u.username || u.password || u.port) return null; // no credentials, no non-standard port
      var host = u.hostname.toLowerCase();
      for (var id in HOSTS) if (HOSTS[id].indexOf(host) !== -1) return id;
      return null;
    } catch (e) { return null; }
  }
  function isValidAffiliateUrl(url, network) {
    var found = networkFor(url);
    return !!found && (!network || found === network);
  }
  function withAmazonTag(url) {
    if (networkFor(url) !== 'amazon') return null;
    var u = new URL(url);
    if (u.hostname.toLowerCase() === 'link.amazon') return u.toString(); // Creator Connections exact link: preserve as issued
    u.searchParams.set('tag', 'neopulsehub09-20'); // force our tag, preserve UTM/other params
    return u.toString();
  }
  function sellerUrl(url, network) {
    var found = networkFor(url);
    if (!found || (network && found !== network)) return null;
    if (found === 'amazon') return withAmazonTag(url); // preserves UTM, adds tag if missing
    return new URL(url).toString();
  }
  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  var api = { HOSTS: HOSTS, networkFor: networkFor, isValidAffiliateUrl: isValidAffiliateUrl, withAmazonTag: withAmazonTag, sellerUrl: sellerUrl, escapeHtml: escapeHtml };
  root.NeoAffiliateLinks = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
