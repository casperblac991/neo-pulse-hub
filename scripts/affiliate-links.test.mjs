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
eq(api.networkFor('https://link.amazon/B0fv3rBbM'), 'amazon');
eq(api.sellerUrl('https://link.amazon/B0fv3rBbM', 'amazon'), 'https://link.amazon/B0fv3rBbM');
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
assert mod.seller_url("https://user:pass@www.amazon.com/s?k=x", "amazon") is None
assert mod.seller_url("https://www.amazon.com:8443/s?k=x", "amazon") is None
assert mod.seller_url("https://s.click.aliexpress.com:8443/e/_x", "aliexpress") is None
forced_py = mod.seller_url("https://www.amazon.com/s?k=x&tag=foreign-20&utm_source=Neo", "amazon")
assert "tag=neopulsehub09-20" in forced_py and "foreign-20" not in forced_py and "utm_source=Neo" in forced_py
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
  assertions += 12;
}

/* ---- consent: refusal / no-choice writes NO click log, link still works ---- */
const linksSrc = read('scripts/affiliate-links.js');
const trackerSrc = read('scripts/affiliate-tracker.js');
match(trackerSrc, /neo_measurement_consent/);
match(trackerSrc, /if \(!hasConsent\(\)\) return; \/\/ no local click log/);

function runTracker(initialStorage, opts = {}) {
  const store = new Map(Object.entries(initialStorage));
  const session = new Map(Object.entries(opts.session || {}));
  const writes = [];
  const handlers = [];
  const gtagCalls = [];
  const gaEventCalls = [];
  const sandbox = {
    console, URL, URLSearchParams, Date, JSON, Math,
    location: { hostname: 'neo-pulse-hub.it.com', pathname: opts.pathname || '/products.html', search: opts.search || '' },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => { writes.push([k, String(v)]); store.set(k, String(v)); },
      removeItem: (k) => { store.delete(k); },
    },
    sessionStorage: {
      getItem: (k) => (session.has(k) ? session.get(k) : null),
      setItem: (k, v) => { session.set(k, String(v)); },
      removeItem: (k) => { session.delete(k); },
    },
    document: { addEventListener: (type, fn) => handlers.push(fn) },
    gtag: (...args) => gtagCalls.push(args),
  };
  if (opts.withGaEvent) sandbox.wnwGaEvent = (name, params) => { gaEventCalls.push([name, params]); return true; };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(linksSrc, sandbox);
  vm.runInContext(trackerSrc, sandbox);
  // Simulate a click on a valid seller link.
  const attrs = Object.assign({
    href: 'https://www.amazon.com/s?k=smartwatch&utm_source=Neo',
    'data-placement': 'test', 'data-product-id': 'p1', 'data-category': 'smartwatch',
  }, opts.attrs || {});
  const card = opts.cardName ? {
    getAttribute: () => null,
    querySelector: (sel) => (sel.includes('product-name')
      ? { textContent: opts.cardName }
      : { getAttribute: () => '/product/test-product-slug' }),
  } : null;
  const anchor = {
    href: attrs.href,
    getAttribute: (n) => attrs[n] ?? null,
    closest: (sel) => (sel.includes('product-card') ? card : null),
  };
  let prevented = false;
  const ev = {
    target: { closest: (sel) => (sel === 'a[href]' ? anchor : null) },
    preventDefault: () => { prevented = true; },
  };
  for (const fn of handlers) fn(ev);
  return { store, writes, gtagCalls, gaEventCalls, anchor, prevented };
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

/* affiliate_click params (2026-12-28): product_id/product_name,
   placement, campaign/UTM, no PII, via wnwGaEvent when present. */
{
  const search = '?utm_source=facebook&utm_medium=social&utm_campaign=neo_q20i_dec28&utm_content=hook_b';
  const r = runTracker({ neo_measurement_consent: 'granted' }, {
    search, attrs: { 'data-product-name': 'Soundcore Q20i Headphones' },
  });
  eq(r.gtagCalls.length, 1, 'params: one affiliate_click');
  const [kind, name, params] = r.gtagCalls[0];
  eq(kind, 'event', 'params: gtag event');
  eq(name, 'affiliate_click', 'params: event name');
  eq(params.product_id, 'p1', 'params: product_id');
  eq(params.product_name, 'Soundcore Q20i Headphones', 'params: product_name');
  eq(params.placement, 'test', 'params: placement');
  eq(params.utm_source, 'facebook', 'params: utm_source');
  eq(params.utm_medium, 'social', 'params: utm_medium');
  eq(params.utm_campaign, 'neo_q20i_dec28', 'params: utm_campaign');
  eq(params.campaign, 'neo_q20i_dec28', 'params: campaign mirrors utm_campaign');
  eq(params.utm_content, 'hook_b', 'params: utm_content');
  ok(!('email' in params) && !JSON.stringify(params).includes('@'), 'params: no PII');

  // Product name falls back to the card heading; session UTM is used
  // when the landing URL no longer carries it.
  const card = runTracker({ neo_measurement_consent: 'granted' }, {
    cardName: '  Card   Product Name ',
    session: { wnw_utm: JSON.stringify({ utm_source: 'tiktok', utm_campaign: 'neo_tiktok_dec28' }) },
  });
  eq(card.gtagCalls[0][2].product_name, 'Card Product Name', 'params: product_name from card heading');
  eq(card.gtagCalls[0][2].campaign, 'neo_tiktok_dec28', 'params: campaign from session UTM');
  eq(card.gtagCalls[0][2].utm_source, 'tiktok', 'params: utm_source from session UTM');

  // With consent.js present the tracker delegates to wnwGaEvent
  // (which re-checks consent) instead of calling gtag directly.
  const delegated = runTracker({ neo_measurement_consent: 'granted' }, { search, withGaEvent: true });
  eq(delegated.gaEventCalls.length, 1, 'wnwGaEvent: tracker delegates once');
  eq(delegated.gaEventCalls[0][0], 'affiliate_click', 'wnwGaEvent: event name');
  eq(delegated.gaEventCalls[0][1].campaign, 'neo_q20i_dec28', 'wnwGaEvent: campaign param');
  eq(delegated.gtagCalls.length, 0, 'wnwGaEvent: no direct gtag bypass');

  // Refused consent: wnwGaEvent path also sends nothing.
  const refused = runTracker({ neo_measurement_consent: 'denied' }, { search, withGaEvent: true });
  eq(refused.gaEventCalls.length, 0, 'refused: no wnwGaEvent affiliate_click');
  eq(refused.gtagCalls.length, 0, 'refused: no gtag affiliate_click');
}

/* consent.js wnwGaEvent: consent gate, UTM/campaign merge, PII strip. */
{
  const consentSrc = read('scripts/consent.js');
  match(consentSrc, /window\.wnwGaEvent = function/, 'consent defines wnwGaEvent');
  const runConsent = (initial, sessionInit = {}, search = '') => {
    const store = new Map(Object.entries(initial));
    const session = new Map(Object.entries(sessionInit));
    const gtagCalls = [];
    const el = () => ({
      style: {}, dataset: {}, textContent: '', href: '',
      setAttribute() {}, addEventListener() {}, appendChild() {},
      querySelector: () => el(), querySelectorAll: () => [],
    });
    const sandbox = {
      console, URL, URLSearchParams, Date, JSON, Math, Object,
      location: { hostname: 'neo-pulse-hub.it.com', pathname: '/products.html', search },
      localStorage: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
      },
      sessionStorage: {
        getItem: (k) => (session.has(k) ? session.get(k) : null),
        setItem: (k, v) => session.set(k, String(v)),
        removeItem: (k) => session.delete(k),
      },
      document: {
        readyState: 'complete',
        documentElement: { lang: 'en' },
        head: el(), body: el(),
        createElement: () => el(),
        getElementById: () => null,
        querySelector: (sel) => (sel.includes('cloudflareinsights') || sel.includes('googletagmanager') ? el() : null),
        addEventListener() {},
      },
      gtag: (...args) => gtagCalls.push(args),
    };
    sandbox.window = sandbox; sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(consentSrc, sandbox);
    return { sandbox, gtagCalls };
  };
  const denied = runConsent({ neo_measurement_consent: 'denied' });
  eq(denied.sandbox.wnwGaEvent('affiliate_click', { product_id: 'p1' }), false, 'wnwGaEvent denied: returns false');
  eq(denied.gtagCalls.length, 0, 'wnwGaEvent denied: no gtag event');
  const noChoice = runConsent({});
  eq(noChoice.sandbox.wnwGaEvent('affiliate_click', { product_id: 'p1' }), false, 'wnwGaEvent no-choice: returns false');
  eq(noChoice.gtagCalls.length, 0, 'wnwGaEvent no-choice: no gtag event');
  const okRun = runConsent(
    { neo_measurement_consent: 'granted' },
    { wnw_utm: JSON.stringify({ utm_source: 'facebook', utm_campaign: 'neo_q20i_dec28' }) },
  );
  okRun.gtagCalls.length = 0; // drop config/consent calls from load
  eq(okRun.sandbox.wnwGaEvent('affiliate_click', {
    product_id: 'p1', product_name: 'Soundcore Q20i', placement: 'products-catalog',
    email: 'someone@example.com', phone: '123',
  }), true, 'wnwGaEvent granted: returns true');
  eq(okRun.gtagCalls.length, 1, 'wnwGaEvent granted: one event');
  const params = okRun.gtagCalls[0][2];
  eq(okRun.gtagCalls[0][1], 'affiliate_click', 'wnwGaEvent granted: event name');
  eq(params.product_name, 'Soundcore Q20i', 'wnwGaEvent granted: product_name kept');
  eq(params.placement, 'products-catalog', 'wnwGaEvent granted: placement kept');
  eq(params.utm_campaign, 'neo_q20i_dec28', 'wnwGaEvent granted: utm_campaign merged');
  eq(params.campaign, 'neo_q20i_dec28', 'wnwGaEvent granted: campaign set');
  ok(!('email' in params) && !('phone' in params), 'wnwGaEvent granted: PII stripped');
}


/* ---- credentials / non-standard port rejected; foreign tag forced ---- */
for (const bad of [
  'https://user:pass@www.amazon.com/s?k=x',
  'https://user@www.amazon.com/s?k=x',
  'https://www.amazon.com:8443/s?k=x',
  'https://user:pass@s.click.aliexpress.com/e/_x',
  'https://s.click.aliexpress.com:8443/e/_x',
]) {
  eq(api.networkFor(bad), null, 'credentials/port must be rejected: ' + bad);
  eq(api.sellerUrl(bad), null, 'sellerUrl must reject: ' + bad);
  eq(api.withAmazonTag(bad), null, 'withAmazonTag must reject: ' + bad);
}
const forced = api.sellerUrl('https://www.amazon.com/s?k=x&tag=foreign-20&utm_source=Neo&utm_campaign=C', 'amazon');
match(forced, /tag=neopulsehub09-20/, 'foreign tag must be forced to ours');
noMatch(forced, /foreign-20/, 'foreign tag must not survive');
match(forced, /utm_source=Neo/, 'UTM preserved when forcing tag');
match(forced, /utm_campaign=C/, 'UTM campaign preserved when forcing tag');
match(api.withAmazonTag('https://www.amazon.com/dp/B0?tag=other-20&utm_medium=m'), /tag=neopulsehub09-20/);
noMatch(api.withAmazonTag('https://www.amazon.com/dp/B0?tag=other-20'), /other-20/);

/* ---- index.html trackAffiliateClick: consent gate, legacy clear, no fetch ---- */
{
  const indexSrc = read('index.html');
  const start = indexSrc.indexOf('function neoMeasurementGranted()');
  const end = indexSrc.indexOf('// Filter products', start);
  ok(start !== -1 && end > start, 'index.html must define consent-gated trackAffiliateClick');
  const fn = [indexSrc.slice(start, end)];
  const runIndex = (initial) => {
    const store = new Map(Object.entries(initial));
    const fetches = [];
    const sandbox = {
      console: { log() {} }, Date, JSON,
      location: { hostname: 'neo-pulse-hub.it.com' },
      localStorage: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
      },
      fetch: (...a) => { fetches.push(a); return Promise.resolve({}); },
    };
    sandbox.window = sandbox; sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(fn[0] + '\ntrackAffiliateClick("p1", "amazon");', sandbox);
    return { store, fetches };
  };
  for (const [label, initial] of [
    ['no-choice', { nph_affiliate_clicks: '{"old":1}' }],
    ['refused', { neo_measurement_consent: 'denied', nph_affiliate_clicks: '{"old":1}' }],
  ]) {
    const r = runIndex(initial);
    eq(r.store.has('nph_affiliate_clicks'), false, label + ': legacy nph_affiliate_clicks cleared');
    eq(r.fetches.length, 0, label + ': no fetch without consent');
  }
  const g = runIndex({ neo_measurement_consent: 'granted' });
  ok(g.store.has('nph_affiliate_clicks'), 'granted: click stored');
  eq(g.fetches.length, 1, 'granted: exactly one tracking fetch');
}

/* ---- blog guide + client shell: no unconditional GA, consent/tracker only ---- */
{
  const blog = read('blog/en/best-power-bank-for-travel-2026-global-guide.html');
  noMatch(blog, /gtag|googletagmanager/, 'blog guide must not load GA inline/unconditionally');
  match(blog, /scripts\/consent\.js/, 'blog guide loads consent.js');
  match(blog, /scripts\/affiliate-links\.js/, 'blog guide loads affiliate-links.js');
  match(blog, /scripts\/affiliate-tracker\.js/, 'blog guide loads affiliate-tracker.js');
  const shell = read('client/index.html');
  noMatch(shell, /googletagmanager|gtag\(/, 'client shell must not load GA unconditionally');
  match(shell, /\/scripts\/consent\.js/, 'client shell loads consent.js');
}

/* ---- catalog: visible = exact photo + verified direct Amazon link only ---- */
{
  const catalog = JSON.parse(read('products.json'));
  const visible = catalog.filter((p) => p.catalog_visible === true);
  ok(visible.length > 0, 'catalog has visible products');
  for (const p of visible) {
    eq(p.image_exact, true, p.id + ' visible exact photo');
    ok(p.image_source && !String(p.image).includes('placehold.co'), p.id + ' visible exact source');
    eq(p.affiliate_verified, true, p.id + ' visible verified affiliate');
    match(String(p.affiliate_amazon), /^(?:https:\/\/www\.amazon\.com\/dp\/[A-Z0-9]{10}\?tag=neopulsehub09-20|https:\/\/link\.amazon\/[A-Za-z0-9]+)$/, p.id + ' visible direct Amazon link');
    if (String(p.affiliate_amazon).includes('/dp/')) eq(p.asin, String(p.affiliate_amazon).match(/\/dp\/([A-Z0-9]{10})/)[1], p.id + ' ASIN matches link');
    eq(p.affiliate_aliexpress, '', p.id + ' no AliExpress search link');
  }
  for (const p of catalog.filter((x) => x.featured)) eq(p.catalog_visible, true, p.id + ' featured must be visible');
  for (const gen of ['scripts/catalog-page.js','scripts/deals-page.js','scripts/gift-recommender.js','scripts/storefront.js','index.html','product-detail.html','black-friday.html']) {
    match(read(gen), /catalog_visible/, gen + ' filters hidden catalog products');
  }
  for (const page of ['products.html','buying-checklist.html','travel-kit.html','gift-finder.html','index.html']) {
    noMatch(read(page), /amazon\.com\/s\?/, page + ' has no Amazon search links');
    noMatch(read(page), /SearchText=/, page + ' has no AliExpress search links');
  }
}


/* ---- claims 2026-12-24: --check purity, consent withdrawal, UTM, lead ---- */
{
  const norm = read('scripts/normalize_catalog.py');
  const checkBlock = norm.slice(norm.indexOf('if args.check:'), norm.indexOf('run_helper_script("inject_affiliate_assets.py")'));
  ok(checkBlock.includes('return 1 if changed else 0'), 'normalize --check returns before helpers');
  noMatch(checkBlock, /run_helper_script|run_flag_script|write_text|subprocess/, 'normalize --check writes nothing / runs no helper');
  match(norm, /git\("add", "-A", "--", "\.", ":\(exclude\)node_modules", ":\(exclude\)dist"\)/, 'CI auto-commit excludes node_modules/dist');
  const consent = read('scripts/consent.js');
  match(consent, /ga-disable-/, 'withdrawal sets GA opt-out immediately');
  match(consent, /'consent', 'update'.*analytics_storage: 'denied'/s, 'withdrawal sends Consent Mode denied');
  match(consent, /else stopMeasurement\(\)/, 'refuse button stops measurement');
  noMatch(consent, /consent !== 'granted' && !window\.__analyticsLoaded/, 'lead event has no loaded-flag bypass after withdrawal');
  match(consent, /__wnwUtmMemory = utm/, 'UTM held in memory before consent');
  noMatch(consent, /if \(Object\.keys\(utm\)\.length\) sessionStorage\.setItem/, 'UTM not written to sessionStorage before consent');
  match(consent, /wnwPersistUtm[\s\S]*neo_measurement_consent'\) !== 'granted'\) return/, 'UTM persisted only after grant');
  eq((consent.match(/gtag\('event', 'generate_lead'/g) || []).length, 0, 'no duplicate generate_lead');
  eq((consent.match(/gtag\('event', 'qualify_lead'/g) || []).length, 1, 'exactly one qualify_lead');
}

console.log(`affiliate-links: ${assertions} assertions passed (validator, ${generators.length} generators, python, consent no-choice/refused/granted)`);
