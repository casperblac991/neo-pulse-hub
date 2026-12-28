/* NEO PULSE HUB — exact photos require image_exact=true plus source metadata; otherwise honest category visual. */
(() => {
  const categories = {
    smartwatch: { icon: '⌚', ar: 'ساعات ذكية', en: 'Smart watches' },
    earbuds: { icon: '🎧', ar: 'سماعات لاسلكية', en: 'Wireless audio' },
    headphones: { icon: '🎧', ar: 'سماعات رأس', en: 'Headphones' },
    'smart-home': { icon: '⌂', ar: 'منزل ذكي', en: 'Smart home' },
    health: { icon: '♥', ar: 'صحة ذكية', en: 'Smart health' },
    productivity: { icon: '▣', ar: 'إنتاجية', en: 'Productivity' },
    gaming: { icon: '🎮', ar: 'ألعاب', en: 'Gaming' },
    cameras: { icon: '📷', ar: 'كاميرات', en: 'Cameras' },
    'smart-glasses': { icon: '👓', ar: 'نظارات ذكية', en: 'Smart glasses' },
    accessories: { icon: '◇', ar: 'ملحقات', en: 'Accessories' },
    kitchen: { icon: '◍', ar: 'مطبخ ذكي', en: 'Smart kitchen' },
    sports: { icon: '◈', ar: 'رياضة', en: 'Sports' },
    car: { icon: '▱', ar: 'سيارة ذكية', en: 'Smart car' },
    kids: { icon: '★', ar: 'تقنية للأطفال', en: 'Kids tech' },
  };

  const escape = (value) => String(value ?? '').replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
  const localizedName = (product, lang) => lang === 'en' ? ((typeof product?.name === 'object' ? product.name.en : '') || product?.name_en || '') : ((typeof product?.name === 'object' ? (product.name.ar || product.name.en) : '') || product?.name_ar || product?.name || '');
  const isVerifiedLocal = (product) => /^images\/products\/[\w.-]+\.(?:png|jpe?g|webp)$/i.test(String(product?.image || ''));
  const isVerifiedExact = (product) => product?.image_exact === true && Boolean(product?.image_source) && /^(?:https:\/\/|images\/products\/[\w.-]+\.(?:png|jpe?g|webp)$|data:image\/(?:jpeg|png|webp);base64,)/i.test(String(product?.image || ''));
  const category = (product, lang = 'ar') => categories[product?.category] || { icon: '✦', ar: product?.category_ar || 'تقنية مختارة', en: product?.category_en || 'Curated tech' };

  function categoryVisual(product, lang = 'ar') {
    const meta = category(product, lang);
    const label = lang === 'en' ? meta.en : meta.ar;
    const note = lang === 'en' ? 'Category visual' : 'صورة توضيحية للفئة';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800" role="img" aria-label="${escape(label)}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#12385a"/><stop offset="1" stop-color="#0b1024"/></linearGradient><radialGradient id="r"><stop stop-color="#40d9ff" stop-opacity=".36"/><stop offset="1" stop-color="#40d9ff" stop-opacity="0"/></radialGradient></defs><rect width="800" height="800" fill="url(#g)"/><circle cx="610" cy="160" r="270" fill="url(#r)"/><rect x="72" y="72" width="656" height="656" rx="48" fill="none" stroke="#60a5fa" stroke-opacity=".38" stroke-width="3"/><text x="400" y="360" text-anchor="middle" font-family="Arial, sans-serif" font-size="176" fill="#dff8ff">${meta.icon}</text><text x="400" y="510" text-anchor="middle" font-family="Arial, sans-serif" font-size="42" fill="#dbeafe">${escape(label)}</text><text x="400" y="575" text-anchor="middle" font-family="Arial, sans-serif" font-size="28" fill="#7dd3fc">${escape(note)}</text></svg>`;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  }


  /* MD5 (RFC 1321) — needed to derive Wikimedia thumbnail paths locally.
     commons.wikimedia.org/wiki/Special:FilePath/... hotlinks are rate-limited
     (HTTP 429) and render as blank cards; the same exact photo served from
     thumb.wikimedia.org/.../500px-<file> loads reliably. Catalog data is
     untouched: only the display URL is rewritten to the identical image. */
  function md5hex(input) {
    const bytes = new TextEncoder().encode(input);
    const S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
    const K = []; for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296);
    const origLen = bytes.length;
    const padded = new Uint8Array(((origLen + 9 + 63) >> 6) << 6);
    padded.set(bytes); padded[origLen] = 0x80;
    const dv = new DataView(padded.buffer);
    dv.setUint32(padded.length - 8, (origLen << 3) >>> 0, true);
    dv.setUint32(padded.length - 4, Math.floor(origLen / 536870912), true);
    let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    const rot = (x, c) => (x << c) | (x >>> (32 - c));
    for (let off = 0; off < padded.length; off += 64) {
      const M = []; for (let i = 0; i < 16; i++) M[i] = dv.getUint32(off + i * 4, true);
      let A = a0, B = b0, C = c0, D = d0;
      for (let i = 0; i < 64; i++) {
        let F, g;
        if (i < 16) { F = (B & C) | (~B & D); g = i; }
        else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
        else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
        else { F = C ^ (B | ~D); g = (7 * i) % 16; }
        F = (F + A + K[i] + M[g]) >>> 0;
        A = D; D = C; C = B;
        B = (B + rot(F, S[i])) >>> 0;
      }
      a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
    }
    return [a0, b0, c0, d0].map((n) => [0, 8, 16, 24].map((sh) => ((n >>> sh) & 0xff).toString(16).padStart(2, '0')).join('')).join('');
  }
  function resolveImageUrl(url) {
    const raw = String(url || '');
    /* Same exact photo, smaller documented rendition: Wikimedia only serves
       standard thumb widths (800px 400s; 500px works), and a 3.9MB Shopify
       packshot renders as a blank thumbnail — cap display width at 800. */
    const thumb = raw.match(/^(https:\/\/thumb\.wikimedia\.org\/wikipedia\/commons\/thumb\/[^?#]+\/)\d+px-([^?#]+)(?:\?.*)?$/);
    if (thumb) return thumb[1] + '500px-' + thumb[2];
    if (/^https:\/\/cdn\.shopify\.com\//.test(raw) && !/[?&]width=/.test(raw)) return raw + (raw.includes('?') ? '&' : '?') + 'width=800';
    const m = raw.match(/^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/([^?#]+)/);
    if (!m) return url;
    let file; try { file = decodeURIComponent(m[1]); } catch (_) { return url; }
    file = file.replace(/ /g, '_');
    if (!/\.(?:jpe?g|png|webp|gif)$/i.test(file)) return url;
    const h = md5hex(file);
    const enc = encodeURIComponent(file);
    return `https://thumb.wikimedia.org/wikipedia/commons/thumb/${h[0]}/${h.slice(0, 2)}/${enc}/500px-${enc}`;
  }

  function get(product, lang = document.documentElement.lang || 'ar') {
    const verified = isVerifiedExact(product); const badge = lang === 'en' ? product?.image_badge_en : product?.image_badge_ar; const useImage = verified || Boolean(badge && /^https:\/\//.test(String(product?.image || '')));
    return {
      verified,
      src: useImage ? resolveImageUrl(product.image) : categoryVisual(product, lang),
      alt: useImage ? localizedName(product, lang) : `${localizedName(product, lang)} — ${lang === 'en' ? 'category visual' : 'صورة توضيحية للفئة'}`,
      label: verified ? '' : (badge || (lang === 'en' ? 'Category visual — product photo pending verification' : 'صورة الفئة — صورة المنتج قيد التحقق')),
    };
  }

  window.NeoPulseVisuals = { get, isVerifiedLocal, isVerifiedExact, localizedName, resolveImageUrl };
})();
