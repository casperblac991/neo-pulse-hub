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
console.log('affiliate-links: 13 assertions passed');
