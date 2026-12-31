#!/usr/bin/env python3
"""Generate canonical indexable product pages product/<slug>.html from
products.json (visible, exact-image, verified-direct-link products only).

Indexing rules (2026-12-25): every visible product gets ONE canonical
extensionless URL /product/<slug> (self-canonical, index,follow, in
sitemap, linked from /products + /site-index + related products).
Products with a dedicated richer guide canonicalise there instead of a
duplicate page. The legacy /product-detail?id= shell stays noindex and
redirects known ids to the canonical page. Affiliate links are copied
exactly from products.json; no price/rating is invented.

Usage: python3 scripts/generate_product_pages.py --write | --check
"""
from __future__ import annotations
import html, json, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
SITE = "https://neo-pulse-hub.it.com"
GUIDE = {  # products with a dedicated richer guide: canonical there, no duplicate page
 "NPH-Q20I-2026": "/soundcore-q20i",
 "NPH-ACER-OHR815-2026": "/acer-ohr815",
 "NPH-MUSICOZY-2026": "/musicozy-sleep-mask",
}
CHECK = {
 "smartwatch": ["توافق الساعة مع هاتفك ونظام تشغيله قبل أي شيء آخر","مقاس الشاشة والحزام على معصمك، وخيارات الحزام البديل","عمر البطارية المعلن عند البائع مقابل استخدامك اليومي الفعلي","مقاومة الماء المطلوبة لاستخدامك: رذاذ أم سباحة","توفر الشاحن والملحقات الأصلية في بلدك"],
 "headphones": ["نوع الاتصال: سلكي أم Bluetooth، وتوافقه مع أجهزتك","راحة الوسائد ووزن السماعة عند اللبس الطويل","وجود إلغاء ضوضاء فعلي من عدمه في صفحة البائع","عمر البطارية ووقت الشحن كما يعلنهما البائع","سياسة الإرجاع عند البائع إن لم تناسبك الراحة"],
 "earbuds": ["مقاس السماعة وثباتها في أذنك أثناء الحركة","توافق Bluetooth مع هاتفك ودعم الترميزات التي تستخدمها","عمر بطارية العلبة والسماعات كما يعلنه البائع","مقاومة العرق والماء لاستخدامك الرياضي","توفر قطع أذن بديلة بأحجام مختلفة"],
 "cameras": ["الدقة ومعدل الإطارات المناسبان لتصويرك الفعلي","التثبيت: بصري أم إلكتروني، كما يصفه البائع","بطاقات الذاكرة والبطاريات الإضافية وتكلفتها","مقاومة الماء والغبار إن كنت تصور خارجياً","الملحقات المشمولة في العلبة مقابل ما ستشتريه منفصلاً"],
 "sports": ["المقاس والوزن المناسبان لجسمك ومساحتك","خامات التحمل والاستخدام الخارجي أم الداخلي","متطلبات التجميع والأدوات اللازمة","توفر قطع الغيار والملحقات في بلدك","شروط الشحن والإرجاع للقطع الكبيرة عند البائع"],
 "kids": ["العمر الموصى به من المصنّع كما يظهر عند البائع","حدود الصوت أو السلامة المناسبة للأطفال","الخامات وخلوها مما يقلقك كوالد","متانة التحمل لاستخدام طفل يومي","إشراف الكبار المطلوب أثناء الاستخدام"],
 "smart-home": ["توافق الجهاز مع منصتك: Alexa أو Google أو غيرهما","تردد الواي فاي المطلوب في منزلك","الحاجة إلى جسر أو تطبيق إضافي للتشغيل","استهلاك الطاقة وتكلفة التشغيل","دعم اللغة العربية في التطبيق إن كان يهمك"],
 "car": ["توافق المنتج مع موديل سيارتك وسنتها","طريقة التركيب: هل تحتاج فنياً أم تركيباً ذاتياً","مصدر الطاقة والجهد المناسب لسيارتك","مقاومة الحرارة داخل السيارة صيفاً","ضمان البائع وشروط الإرجاع"],
 "health": ["الغرض الصحي الدقيق وحدود ما يقيسه أو يعالجه الجهاز","هل يحتاج مستهلكات دورية وتكلفتها","سهولة التنظيف والصيانة اليومية","حجم الجهاز ومساحة التخزين عندك","تنبيه: الجهاز لا يغني عن استشارة طبية مختصة"],
 "kitchen": ["السعة المناسبة لعدد أفراد أسرتك","أبعاد الجهاز ومساحة سطح العمل عندك","الجهد الكهربائي ونوع القابس في بلدك","سهولة فك القطع وتنظيفها","توفر قطع الغيار والملحقات"],
 "gaming": ["توافق المنصة والإصدار مع ألعابك وحسابك","سعة التخزين والحاجة لتوسعتها","الملحقات المشمولة: يد تحكم وكابلات","متطلبات الشاشة والاتصال بالإنترنت","ضمان المنطقة وشروط الإرجاع عند البائع"],
 "accessories": ["التوافق الدقيق مع موديل جهازك","الخامة والمتانة مقابل السعر عند البائع","المقاس والأبعاد كما يعلنها البائع","هل تحتاج قطعة إضافية ليعمل كما تريد","سياسة الإرجاع إن أخطأت في التوافق"],
 "productivity": ["التوافق مع نظام تشغيلك وأجهزتك","طريقة الاتصال والبطارية إن كان لاسلكياً","راحة الاستخدام اليومي الطويل","البرمجيات المصاحبة ودعمها للعربية","الضمان وتوفر البدائل عند البائع"],
}
def slugify(s): return re.sub(r'-+','-',re.sub(r'[^a-z0-9]+','-',s.lower())).strip('-')[:80].strip('-')
def esc(s): return html.escape(str(s), quote=True)

def page(p):
    ar, en = p["name"]["ar"], p["name"]["en"]
    url = SITE + p["canonical_path"]
    # Related ring (2026-12-31): first-4 gave every page the same targets
    # (27/85 product pages had <=5 inlinks). Ring neighbours at fixed
    # strides within the same-category list balance inlinks.
    _cat = [q for q in vis if q["category"] == p["category"]]
    _n = len(_cat)
    _i = next((idx for idx, q in enumerate(_cat) if q["id"] == p["id"]), 0)
    rel = []
    for _off in (1, 1 + _n // 3, 1 + 2 * _n // 3, 2, 3, 4, 5, 6):
        if len(rel) >= min(4, _n - 1):
            break
        _q = _cat[(_i + _off) % _n] if _n else None
        if _q is not None and _q["id"] != p["id"] and _q not in rel:
            rel.append(_q)
    checks = CHECK.get(p["category"], CHECK["accessories"])
    desc = (p.get("description") or {}).get("ar") or f"{ar} — دليل شراء أفلييت؛ تحقق من السعر والتوفر والشحن والضمان عند البائع قبل الشراء."
    specs = (p.get("specifications") or {}).get("ar") or {}
    spec_html = ""
    if specs:
        rows = "".join(f"<tr><th>{esc(k)}</th><td>{esc(v)}</td></tr>" for k, v in specs.items())
        spec_html = f"<h2>مواصفات من الكتالوج</h2><table>{rows}</table>"
    ld = {"@context":"https://schema.org","@graph":[
      {"@type":"Product","name":en,"alternateName":ar,"image":p["image"],"category":p.get("category_en") or p["category"],
       "sku":p["id"],"mpn":p.get("asin") or p["id"],"url":url,
       "description":(p.get("description") or {}).get("en") or f"{en} — affiliate buying guide; check price, availability, shipping and warranty at the seller."},
      {"@type":"BreadcrumbList","itemListElement":[
        {"@type":"ListItem","position":1,"name":"الرئيسية","item":SITE+"/"},
        {"@type":"ListItem","position":2,"name":"المنتجات","item":SITE+"/products"},
        {"@type":"ListItem","position":3,"name":ar,"item":url}]}]}
    rel_html = "".join(f'<li><a href="{q["canonical_path"]}">{esc(q["name"]["ar"])}</a></li>' for q in rel)
    checks_html = "".join(f"<li>{esc(c)}</li>" for c in checks)
    credit = f'<p class="credit">الصورة: {esc(p.get("image_credit") or "موثقة")} — <a href="{esc(p.get("image_source") or "#")}" rel="nofollow noopener" target="_blank">مصدر الصورة</a></p>' if p.get("image_source") else ""
    return f"""<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{esc(ar)} | دليل شراء NEO PULSE HUB</title>
<meta name="description" content="{esc(desc)}">
<meta name="robots" content="index,follow">
<link rel="canonical" href="{url}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="product">
<meta property="og:title" content="{esc(ar)} | NEO PULSE HUB">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{esc(p['image'])}">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
<style>body{{font-family:system-ui,Tahoma,sans-serif;background:#020510;color:#e2e8f0;margin:0;padding:1.2rem;line-height:1.9}}main{{max-width:860px;margin:auto}}a{{color:#60a5fa}}img.hero{{width:100%;max-height:420px;object-fit:contain;background:#fff;border-radius:14px}}.buy{{display:inline-block;background:#f59e0b;color:#111;font-weight:800;padding:.8rem 1.4rem;border-radius:10px;text-decoration:none}}.disc{{background:rgba(245,158,11,.12);border:1px solid rgba(245,158,11,.4);border-radius:10px;padding:.6rem 1rem}}table{{border-collapse:collapse}}th,td{{border:1px solid #334155;padding:.4rem .8rem;text-align:right}}.credit{{font-size:.85rem;color:#94a3b8}}</style>
</head>
<body>
<main>
<nav aria-label="breadcrumb"><a href="/">الرئيسية</a> › <a href="/products">المنتجات</a> › {esc(ar)}</nav>
<h1>{esc(ar)}</h1>
<p lang="en" dir="ltr" style="text-align:left">{esc(en)} — {esc(p.get('category_en') or '')}</p>
<p class="disc">⚠️ إفصاح أفلييت: الرابط التالي رابط أفلييت مباشر لصفحة المنتج عند البائع — قد نحصل على عمولة بدون تكلفة إضافية عليك. NEO لا يبيع ولا يشحن؛ السعر والتوفر والشحن والضمان عند البائع. <a href="/affiliate-disclosure">الإفصاح الكامل</a></p>
<img class="hero" src="{esc(p['image'])}" alt="{esc(ar)}" loading="lazy" width="640" height="480" referrerpolicy="no-referrer">
{credit}
<p>{esc(desc)}</p>
<p>الفئة: {esc(p.get('category_ar') or p['category'])}{(' · ASIN: ' + esc(p['asin'])) if p.get('asin') else ''} · صورة المنتج نفسه — موثقة، ورابط بائع مباشر موثق.</p>
<p><a class="buy" href="{esc(p['affiliate_amazon'])}" target="_blank" rel="sponsored nofollow noopener" data-product-id="{esc(p['id'])}">تحقق من السعر عند البائع</a></p>
<h2>قبل شراء {esc(ar)}: قائمة فحص</h2>
<ul>{checks_html}</ul>
{spec_html}
<h2>عند البائع تحقق من</h2>
<p>السعر النهائي بعملتك، التوفر، تكلفة ومدة الشحن لبلدك، شروط الإرجاع، والضمان المحلي. لا نعرض سعراً أو تقييماً ثابتاً هنا لأنها تتغير عند البائع؛ الرقم الذي يلزمك هو ما تراه في صفحة البائع قبل الدفع.</p>
<h2>منتجات قريبة للمقارنة</h2>
<ul>{rel_html}</ul>
<p><a href="/products">كل المنتجات الموثقة</a> · <a href="/guides">أدلة الشراء</a> · <a href="/buying-checklist">قائمة فحص الشراء</a> · <a href="/blog">المدونة</a> · <a href="/site-index">فهرس الموقع</a></p>
</main>
<!-- neo-en-toggle: bilingual EN toggle injected by 2026-12-28 fix; see product pages -->
</body>
</html>
"""


def main() -> int:
    args = set(sys.argv[1:])
    if not ({"--write", "--check"} & args):
        print("Usage: generate_product_pages.py --write | --check"); return 2
    global vis
    products = json.loads((ROOT / "products.json").read_text(encoding="utf-8"))
    vis = [p for p in products if p.get("catalog_visible")]
    for p in vis:
        p["slug"] = p.get("slug") or slugify(p["name"]["en"])
        p["canonical_path"] = GUIDE.get(p["id"], f"/product/{p['slug']}")
    stale = 0
    for p in vis:
        if p["id"] in GUIDE:
            continue
        path = ROOT / "product" / f"{p['slug']}.html"
        content = page(p)
        if "--check" in args:
            if not path.exists() or path.read_text(encoding="utf-8") != content:
                stale += 1
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(content, encoding="utf-8")
    print(json.dumps({"product_pages": sum(1 for p in vis if p["id"] not in GUIDE), "stale": stale}))
    return 1 if stale else 0

if __name__ == "__main__":
    sys.exit(main())
