import assert from 'node:assert';
await import('./affiliate-links.js');
const api = globalThis.NeoAffiliateLinks;

assert.equal(api.networkFor('https://www.amazon.com/s?k=x&tag=neopulsehub09-20'), 'amazon');
assert.equal(api.networkFor('https://s.click.aliexpress.com/e/_x'), 'aliexpress');
assert.equal(api.networkFor('https://amazon.com.evil.example/s?k=x'), null);
assert.equal(api.networkFor('https://evil.example/?u=amazon.com'), null);
assert.equal(api.networkFor('http://www.amazon.com/s?k=x'), null);
assert.equal(api.networkFor('javascript:alert(1)'), null);
assert.equal(api.isValidAffiliateUrl('https://www.amazon.com/dp/B0', 'aliexpress'), false);
assert.match(api.withAmazonTag('https://www.amazon.com/s?k=a b&utm_source=neo'), /tag=neopulsehub09-20/);
assert.match(api.withAmazonTag('https://www.amazon.com/s?k=x&utm_source=neo'), /utm_source=neo/);
assert.equal(api.withAmazonTag('https://evil.example/'), null);
assert.equal(api.escapeHtml('"><script>'), '&quot;&gt;&lt;script&gt;');
assert.equal(api.networkFor('https://amazon.com/s?k=x'), null);
assert.equal(api.networkFor('https://www.aliexpress.com/wholesale'), null);
assert.match(api.sellerUrl('https://www.amazon.com/s?k=x&utm_source=Neo', 'amazon'), /tag=neopulsehub09-20/);
assert.match(api.sellerUrl('https://www.amazon.com/s?k=x&utm_source=Neo', 'amazon'), /utm_source=Neo/);
assert.equal(api.sellerUrl('https://www.amazon.com.evil.example/s?k=x', 'amazon'), null);
assert.equal(api.sellerUrl('https://evil.example/', 'aliexpress'), null);
assert.equal(api.sellerUrl('https://s.click.aliexpress.com/e/_x', 'amazon'), null);
assert.match(api.sellerUrl('https://s.click.aliexpress.com/e/_x?utm_medium=m', 'aliexpress'), /utm_medium=m/);
import { readFileSync } from 'node:fs';
for (const gen of ['catalog-page.js','deals-page.js','gift-recommender.js','storefront.js']) {
  const src = readFileSync(new URL('./'+gen, import.meta.url), 'utf8');
  assert.match(src, /NeoAffiliateLinks/, gen+' must route seller links through validator');
  assert.doesNotMatch(src, /affiliate_amazon \|\| ''\) \?/, gen+' must not accept any https seller link');
}
const tracker = readFileSync(new URL('./affiliate-tracker.js', import.meta.url), 'utf8');
assert.match(tracker, /neo_measurement_consent/);
assert.match(tracker, /if \(!hasConsent\(\)\) return; \/\/ no local click log/);
console.log('affiliate-links: 21 assertions + generator/tracker smoke passed');
