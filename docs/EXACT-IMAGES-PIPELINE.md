# NEO exact product images — permanent pipeline (2026-12-21)

## Why Amazon photos cannot be used today
- SiteStripe image / text+image links were removed by Amazon in Dec 2023.
- Amazon product images may only be displayed as Program Content served through
  the Amazon Creators API (PA-API 5 replacement). Downloading, hosting, caching
  or hotlinking Amazon listing photos violates the Associates Operating Agreement
  ("will not store or cache Product Advertising Content consisting of an image").
- Creators API eligibility: enrolled Associate + **at least 10 qualifying sales
  within the past 30 days** + registration in Associates Central. Access is lost
  after 30 consecutive days with no qualified referring sales.
- NEO today: 0 orders / $0 earnings (2026-12-20/21 reports) → not eligible.
- Permanent unlock: reach 10 qualifying sales/30 days, register for Creators API,
  then serve Amazon images live from the API (refresh <24h, never store). Until
  then the sources below are the legal route. No self-purchases to qualify.

## Legal sources used, in order
1. **Wikimedia Commons** — per-file license verified via API extmetadata.
   Accepted: CC0, Public domain, CC BY, CC BY-SA. Rejected: NC, ND, unknown.
   Attribution (credit + license + file page) recorded in catalog fields and
   `images/products/ATTRIBUTION.md`.
2. **Openverse API** `license_type=commercial` — same license filter.
3. **Wikipedia article pageimage** — only when article title = exact model and
   the Commons file license passes the same filter.
4. **Manufacturer official product/press image** — manufacturer's own site/CDN/
   newsroom only, exact model in URL/page title/alt, used for nominative product
   identification on an affiliate guide, credit + source recorded. Press-kit
   terms vary by brand; if a brand objects, replace with a Commons image.
   Never retailer/Amazon/marketplace photos.

## Exactness rules (no generic, no similar)
- Title/description must contain every distinctive model token.
- Variant guard: title may not add classic/ultra/max/plus/mini/lite/slim/fold/
  flip/note/fe/se/pro/air/digital/kids unless the product name has it.
- Numbers in dates/file ids do not prove a generation (e.g. "Galaxy Watch (7)"
  is a photo count, not Watch 7 — rejected).
- Every accepted image is visually verified on a contact sheet before
  `image_exact=true`. Logos/diagrams/screenshots/branding rejected.
- Products with no brand/model in the catalog name (e.g. "Smart Food Scale",
  "Samsung Smart TV 55 inch", "LeapFrog LeapTable") cannot have an exact photo
  by definition; they stay hidden until renamed to a real specific model.

## Repeatable run
```
python3 scripts/find_exact_images.py products.json      # Commons + Openverse
python3 scripts/find_exact_v2.py products.json          # + multi-query + Wikipedia, title-exact ranking
# visually verify candidates on a contact sheet, then apply selected only
```
Scripts: `scripts/find_exact_images.py`, `scripts/find_exact_v2.py`.
Catalog fields set per verified product: `image`, `gallery=[image]`,
`image_exact=true`, `image_source` (file/product page), `image_license`,
`image_credit`. Homepage/catalog only display `image_exact=true` products.


## Round 2 — 2026-12-21
- Manufacturer official product/press/support images extracted via search + page
  Images footnotes for real models; vague/no-model catalog entries renamed to a
  specific real equivalent model (name AR/EN, Amazon/AliExpress search links,
  description) before marking exact. IDs unchanged so blog/detail links keep working.
- Every accepted image visually verified on contact sheets; rejected: case-only
  AirPods shot, WF-1000XM5 banner strip, Anker lifestyle frame without the power
  bank, ESR checkmark icon, Arlo labelled diagram, LEGO SPIKE (retired).
- Result: 67 -> 107/134 exact visible,
  27 hidden. Remaining hidden need a
  live-browser extraction from JS-heavy manufacturer galleries or Creators API
  eligibility (10 qualifying sales/30 days); never retailer/Amazon images.
- Newly visible entries: price/rating/reviews/original_price/discount/stock
  nulled, templated warranty/shipping description replaced with honest
  affiliate wording.

## Round 3 — 2026-12-22
- Attempted 11 hidden specific models on official manufacturer pages/CDNs;
  added 9 manufacturer official exact images, each visually verified on a
  contact sheet and hotlink-checked with a cross-origin referer:
  Bose QuietComfort Ultra Headphones (QCUH, 1st gen — not QCUH2),
  Garmin fenix 7X Pro (part 010-02778-01), GoPro HERO12 Black,
  Sony WF-1000XM5, Audio-Technica ATH-M50x, Jabra Elite 85t,
  Arlo Essential Spotlight, Garmin Drive 52 (part 010-02036-10),
  Omron Evolv (BP7000).
- Rejected/still hidden: Amazfit GTR 4 (no manufacturer image verifiable as
  GTR 4 vs GTS 4), Ring Video Doorbell 4 (no manufacturer image URL exposed),
  plus all vague/no-model entries. Never retailer/Amazon images.
- Result: 107 -> 116/134 exact visible, 18 hidden. Newly visible entries:
  price/rating/reviews/original_price/discount/stock/badge/features nulled,
  templated warranty/shipping description replaced with honest affiliate
  wording; static counts updated (index/products).
