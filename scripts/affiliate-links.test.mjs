import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';

await import('./affiliate-links.js');
const api = globalThis.NeoAffiliateLinks;
let assertions = 0;
const eq = (a, b, m) => { assertions++; assert.equal(a, b, m); };
const ok = (v, m) => { assertions++; assert.ok(v, m); };
const match = (s, r, m) => { assertions++; assert.match(s, r, m); };
const noMatch = (s, r, m) => { assertions++; assert.doesNotMatch(s, r, m); };

/* ---- shared validator: valid domain ---- */
eq(api.networkFor('https://www.amazon.com/s?k=x&tag=neopulsehub09-20'), 'amazon');
eq(api.networkFor('https://s.click.aliexpress.com/e/_x'), 'aliexpress');
match(api.withAmazonTag('https://www.amazon.com/s?k=a b&utm_source=neo'), /tag=neopulsehub09-20/);
match(api.withAmazonTag('https://www.amazon.com/s?k=x&utm_source=neo'), /utm_source=Neo|utm_source=neo/);
match(api.sellerUrl('https://www.amazon.com/s?k=x&utm_source=Neo', 'amazon'), /tag=neopulsehub09-20/);
match(api.sellerUrl('https://www.amazon.com/s?k=x&utm_source=Neo', 'amazon'), /utm_source=Neo/);
match(api.sellerUrl('https://s.click.aliexpress.com/e/_x?utm_medium=m', 'aliexpress'), /utm_medium=m/);

/* ---- shared validator: disallowed domain / scheme / network ---- */
eq(api.networkFor('https://amazon.com.evil.example/s?k=x'), null);
eq(api.networkFor('https://www.amazon.com.evil.example/s?k=x'), null);
eq(api.networkFor('https://www.amazon.com@evil.example/s?k=x'), null);
eq(api.networkFor('https://evil.example/?u=amazon.com'), null);
eq(api.networkFor('http://www.amazon.com/s?k=x'), null);
eq(api.networkFor('javascript:alert(1)'), null);
eq(api.networkFor('https://amazon.com/s?k=x'), null);
eq(api.networkFor('https://www.aliexpress.com/wholesale'), null);
eq(api.isValidAffiliateUrl('https://www.amazon.com/dp/B0', 'aliexpress'), false);
eq(api.withAmazonTag('https://evil.example/'), null);
eq(api.sellerUrl('https://www.amazon.com.evil.example/s?k=x', 'amazon'), null);
eq(api.sellerUrl('https://evil.example/', 'aliexpress'), null);
eq(api.sellerUrl('https://s.click.aliexpress.com/e/_x', 'amazon'), null);
eq(api.sellerUrl('https://www.aliexpress.com/wholesale?SearchText=x', 'aliexpress'), null);

/* ---- shared validator: HTML injection escaping ---- */
eq(api.escapeHtml('"><script>'), '&quot;&gt;&lt;script&gt;');
eq(api.escapeHtml(`a&b'c`), 'a&amp;b&#39;c');
const injected = api.sellerUrl('https://www.amazon.com/s?k="><script>alert(1)</script>', 'amazon');
ok(injected && !injected.includes('"><script>'), 'sellerUrl must encode injection');
ok(!api.escapeHtml(injected).includes('"><script>'), 'escaped href must not break out');

/* ---- every seller-link generator delegates to the validator + escaping ----
   Behaviour (valid / disallowed / injection) is proven on the shared
   sellerUrl/escapeHtml above and, for React/server/Python, in their own
   unit tests; here each generator is pinned to that shared path and
   forbidden from raw href interpolation of seller fields. */
const root = new URL('../', import.meta.url);
const read = (rel) => readFileSync(new URL(rel, root), 'utf8');
const generators = [
  'scripts/catalog-page.js',
  'scripts/deals-page.js',
  'scripts/gift-recommender.js',
  'scripts/storefront.js',
  'index.html',
  'black-friday.html',
  'price-comparison.html',
  'buying-checklist.html',
  'travel-kit.html',
  'gift-finder.html',
  'product-detail.html',
  'client/src/pages/Home.tsx',
  'client/src/pages/Landing.tsx',
  'client/src/pages/Products.tsx',
];
for (const gen of generators) {
  const src = read(gen);
  match(src, /sellerUrl/, gen + ' must route seller links through sellerUrl');
  if (gen.endsWith('.tsx')) {
    // React escapes href/text; no raw HTML injection surface allowed.
    noMatch(src, /dangerouslySetInnerHTML/, gen + ' must not inject raw HTML');
    noMatch(src, /href=\{(p|product)\.(url|affiliate_url)\}/, gen + ' must not render raw seller href');
  } else {
    match(src, /escapeHtml|escapeHTML|esc\(/, gen + ' must escape rendered seller links/fields');
  }
  noMatch(src, /affiliate_amazon \|\| ''\) \?/, gen + ' must not accept any https seller link');
  noMatch(src, /href="'\s*\+\s*(p\.url|ali|amazon)\s*\+/, gen + ' must not interpolate raw seller href');
  noMatch(src, /href="\$\{(product\.amazon_link|p\.url)\}"/, gen + ' must not interpolate raw seller href');
  noMatch(src, /href="https:\/\/www\.aliexpress\.com\//, gen + ' must not link www.aliexpress.com directly');
}
noMatch(read('index.html'), /\/\^https:\\\/\\\//, 'home grid must not use https-only seller check');
noMatch(read('price-comparison.html'), /%27%20%2B%20[as]\.url/, 'price-comparison hrefs must be real validated links');
noMatch(read('clicks-analytics.html'), /href="https:\/\/www\.aliexpress\.com\//, 'click test link must use s.click host');

/* ---- Python comparison dataset generator: valid / disallowed / injection ---- */
const py = spawnSync('python3', ['-c', `
import importlib.util, pathlib
spec = importlib.util.spec_from_file_location("bpc", "scripts/build_price_comparison.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
assert "tag=neopulsehub09-20" in mod.seller_url("https://www.amazon.com/s?k=x&utm_source=Neo", "amazon")
assert "utm_source=Neo" in mod.seller_url("https://www.amazon.com/s?k=x&utm_source=Neo", "amazon")
assert mod.seller_url("https://s.click.aliexpress.com/e/_x", "aliexpress")
assert mod.seller_url("https://www.amazon.com.evil.example/s?k=x", "amazon") is None
assert mod.seller_url("https://www.aliexpress.com/wholesale", "aliexpress") is None
assert mod.seller_url("javascript:alert(1)", "amazon") is None
out = mod.seller_url('https://www.amazon.com/s?k="><script>alert(1)</script>', "amazon")
assert '"><script>' not in out, out
entry = mod.build_comparison_entry({"id": "x", "price": 10,
  "affiliate_amazon": "https://evil.example/item",
  "affiliate_aliexpress": "https://s.click.aliexpress.com/e/_x"})
assert entry is None
print("python seller_url ok")
`], { cwd: new URL('.', root), encoding: 'utf8' });
if (py.error && py.error.code === 'ENOENT') {
  console.log('python3 not found: Python generator covered by source assertions only');
  match(read('scripts/build_price_comparison.py'), /SELLER_HOSTS/, 'python generator must pin seller hosts');
} else {
  eq(py.status, 0, 'python seller_url tests: ' + (py.stderr || py.stdout));
  assertions += 8;
}

/* ---- consent: refusal / no-choice writes NO click log, link still works ---- */
const linksSrc = read('scripts/affiliate-links.js');
const trackerSrc = read('scripts/affiliate-tracker.js');
match(trackerSrc, /neo_measurement_consent/);
match(trackerSrc, /if \(!hasConsent\(\)\) return; \/\/ no local click log/);

function runTracker(initialStorage) {
  const store = new Map(Object.entries(initialStorage));
  const writes = [];
  const handlers = [];
  const gtagCalls = [];
  const sandbox = {
    console, URL, URLSearchParams, Date, JSON, Math,
    location: { hostname: 'neo-pulse-hub.it.com', pathname: '/products.html', search: '' },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => { writes.push([k, String(v)]); store.set(k, String(v)); },
      removeItem: (k) => { store.delete(k); },
    },
    document: { addEventListener: (type, fn) => handlers.push(fn) },
    gtag: (...args) => gtagCalls.push(args),
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(linksSrc, sandbox);
  vm.runInContext(trackerSrc, sandbox);
  // Simulate a click on a valid seller link.
  const attrs = {
    href: 'https://www.amazon.com/s?k=smartwatch&utm_source=Neo',
    'data-placement': 'test', 'data-product-id': 'p1', 'data-category': 'smartwatch',
  };
  const anchor = {
    href: attrs.href,
    getAttribute: (n) => attrs[n] ?? null,
    closest: () => null,
  };
  let prevented = false;
  const ev = {
    target: { closest: (sel) => (sel === 'a[href]' ? anchor : null) },
    preventDefault: () => { prevented = true; },
  };
  for (const fn of handlers) fn(ev);
  return { store, writes, gtagCalls, anchor, prevented };
}

for (const [label, initial] of [
  ['no-choice', { nph_affiliate_log_v1: '{"clicks":[{"network":"amazon"}]}' }],
  ['refused', { neo_measurement_consent: 'denied', nph_affiliate_log_v1: '{"clicks":[{"network":"amazon"}]}' }],
]) {
  const r = runTracker(initial);
  eq(r.store.has('nph_affiliate_log_v1'), false, label + ': no click log may exist after click');
  eq(r.writes.filter(([k]) => k === 'nph_affiliate_log_v1').length, 0, label + ': click log must never be written');
  eq(r.gtagCalls.length, 0, label + ': no affiliate_click measurement without consent');
  eq(r.prevented, false, label + ': seller link navigation must not be blocked');
  match(r.anchor.href, /^https:\/\/www\.amazon\.com\//, label + ': seller link still points at Amazon');
  match(r.anchor.href, /tag=neopulsehub09-20/, label + ': seller link still carries the tag');
  match(r.anchor.href, /utm_source=Neo/, label + ': seller link preserves UTM');
}

/* Positive control: granted consent does log exactly one click. */
const granted = runTracker({ neo_measurement_consent: 'granted' });
eq(granted.prevented, false, 'granted: navigation not blocked');
ok(granted.store.has('nph_affiliate_log_v1'), 'granted: click log written');
eq(JSON.parse(granted.store.get('nph_affiliate_log_v1')).clicks.length, 1, 'granted: exactly one click logged');
eq(granted.gtagCalls.length, 1, 'granted: one affiliate_click event');

console.log(`affiliate-links: ${assertions} assertions passed (validator, ${generators.length} generators, python, consent no-choice/refused/granted)`);
