// Site reader (4 Dec 2026): reads the websites of the Warmerly lead-finder waiting list so the 04:37 nightly run
// never has to open websites itself (Claude's web tool needs a person's OK for unchecked addresses; nobody is awake).
// For each waiting company: homepage text + product names + up to 4 product photos, stored in the panel.
// The nightly run reads the text and looks at the photos (GET /api/data?src=task&photo=<key>) to score the labels.
import { getStore } from '@netlify/blobs';
import { readJSON, writeJSON } from './common.mjs';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const PER_RUN = 4, MAX_PHOTOS = 4, MAX_TRIES = 2, BUDGET_MS = 21000;
export const photos = () => getStore({ name: 'site-photos', consistency: 'strong' });

async function get(url, ms, img = false) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: img ? 'image/avif,image/webp,image/*' : 'text/html,application/json;q=0.9,*/*;q=0.8' }, redirect: 'follow', signal: ac.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    if (img) {
      const type = r.headers.get('content-type') || '';
      if (!/^image\//.test(type)) throw new Error('not an image');
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 2.5e6 || buf.length < 3000) throw new Error('bad size');
      return { buf, type };
    }
    return { text: await r.text(), url: r.url };
  } finally { clearTimeout(t); }
}

const decode = (s) => String(s || '').replace(/&amp;/g, '&').replace(/&#39;|&#x27;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n));
const strip = (h) => decode(String(h || '').replace(/<(script|style|noscript|svg|nav|footer|template)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
function meta(h, name) {
  const a = h.match(new RegExp('<meta[^>]+(?:property|name)=["\']' + name + '["\'][^>]*content=["\']([^"\']*)', 'i'))
    || h.match(new RegExp('<meta[^>]+content=["\']([^"\']*)["\'][^>]*(?:property|name)=["\']' + name + '["\']', 'i'));
  return a ? decode(a[1]) : '';
}
const title = (h) => decode((h.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').replace(/\s+/g, ' ').trim();
const abs = (u, base) => { try { return new URL(decode(u), base).href; } catch { return null; } };
const badImg = (u) => !u || /logo|icon|favicon|sprite|placeholder|badge|payment|flag/i.test(u);
const sized = (u) => /cdn\.shopify\.com|\/cdn\/shop\//.test(u) ? u + (u.includes('?') ? '&' : '?') + 'width=700' : u;
const domainOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

const sameLinks = (html, b) => [...new Set([...String(html).matchAll(/href=["']([^"'#]+)["']/gi)].map((m) => abs(m[1], b)).filter((u) => u && domainOf(u) === domainOf(b)))];
const ABOUT_RE = /\/(pages\/)?(about[-_]?(us)?|our[-_]?story|story|who[-_]?we[-_]?are|our[-_]?(team|mission|founders?)|meet[-_]?the[-_]?(maker|founders?|team)|mission)\/?$/i;
const REVIEWS_RE = /\/(pages\/)?(reviews?|testimonials?|customer[-_]?reviews?)\/?$/i;

// Star rating + one review from schema.org data on a product page (written by most review apps and shop themes).
export function ratingFrom(html) {
  const out = {};
  for (const m of String(html).matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let j; try { j = JSON.parse(m[1].trim()); } catch { continue; }
    const stack = [j];
    while (stack.length) {
      const x = stack.pop();
      if (!x || typeof x !== 'object') continue;
      if (Array.isArray(x)) { stack.push(...x); continue; }
      const ar = x.aggregateRating;
      if (ar && ar.ratingValue && !out.value) { out.value = +(+ar.ratingValue).toFixed(2); out.count = +(ar.reviewCount || ar.ratingCount || 0); }
      const rv = [].concat(x.review || []).find((r) => r && r.reviewBody);
      if (rv && !out.quote) { out.quote = strip(rv.reviewBody).slice(0, 240); const rr = rv.reviewRating && rv.reviewRating.ratingValue; if (rr) out.quoteStars = +rr; }
      for (const k of Object.keys(x)) if (x[k] && typeof x[k] === 'object' && k !== 'review') stack.push(x[k]);
    }
  }
  return out.value || out.quote ? out : null;
}

// A7 options 2–3 (Rihards 6 Dec): links on the brand's own site to its Amazon store, Etsy shop or Google listing –
// the strongest proof that a marketplace page belongs to this brand. Any page we read is searched.
const MARKET_RE = { amazon: /^https?:\/\/(www\.)?(amazon\.[a-z.]+|amzn\.(to|com))\//i, etsy: /^https?:\/\/(www\.)?(etsy\.com\/(shop|listing)\/|etsy\.me\/)/i,
  google: /^https?:\/\/((www\.|maps\.)?google\.[a-z.]+\/maps|maps\.app\.goo\.gl\/|g\.page\/|goo\.gl\/maps\/|share\.google\/)/i };
export function marketLinks(html, base) {
  const found = {};
  for (const m of String(html).matchAll(/href=["']([^"'#\s]+)["']/gi)) {
    const u = abs(m[1], base); if (!u) continue;
    for (const [k, re] of Object.entries(MARKET_RE)) if (re.test(u) && !(found[k] || []).includes(u) && (found[k] || []).length < 3) (found[k] = found[k] || []).push(u.slice(0, 300));
  }
  return found;
}
const mergeLinks = (a, b) => { for (const k of Object.keys(b)) a[k] = [...new Set([...(a[k] || []), ...b[k]])].slice(0, 3); return a; };

async function readExtras(h, base, cand, out, left) {
  out.markets = marketLinks(h, base);
  const all = sameLinks(h, base);
  const about = all.find((u) => ABOUT_RE.test(new URL(u).pathname));
  const reviews = all.find((u) => REVIEWS_RE.test(new URL(u).pathname));
  const origin = new URL(base).origin;
  const prodUrl = out.productHtml ? null : (cand.find((c) => c.handle) ? origin + '/products/' + cand.find((c) => c.handle).handle : null);
  const jobs = [];
  if (about && left() > 4000) jobs.push(get(about, 4000).then((r) => { out.pages.push(about); out.about = strip(r.text).slice(0, 2000); mergeLinks(out.markets, marketLinks(r.text, about)); }).catch(() => {}));
  if (reviews && left() > 4000) jobs.push(get(reviews, 4000).then((r) => { out.pages.push(reviews); out.reviews = strip(r.text).slice(0, 1500); }).catch(() => {}));
  if (prodUrl && left() > 4000) jobs.push(get(prodUrl, 4000).then((r) => { out.pages.push(prodUrl); out.productHtml = [r.text, prodUrl]; }).catch(() => {}));
  await Promise.all(jobs);
  if (out.productHtml) { const rt = ratingFrom(out.productHtml[0]); if (rt) out.rating = { ...rt, page: out.productHtml[1] }; }
  if (!about) out.aboutNote = 'no About page linked from the homepage';
  if (!reviews && !out.rating) out.reviewsNote = 'no reviews page or product rating found';
}

export async function readSite(item, deadline) {
  const start = item.website && /^https?:/i.test(item.website) ? item.website : 'https://' + String(item.website || '').replace(/^\/+/, '');
  const home = await get(start, 7000);
  const base = home.url || start, h = home.text;
  const out = { pages: [base], text: '', products: [] };
  out.text = [title(h), meta(h, 'og:description') || meta(h, 'description'), strip(h)].filter(Boolean).join(' · ').slice(0, 3000);
  const origin = new URL(base).origin;
  const cand = [];   // {name, desc, img}
  const left = () => deadline - Date.now();

  // 1) Shopify: built-in product list
  if (/cdn\.shopify\.com|Shopify\.theme|\/cdn\/shop\//.test(h) && left() > 6000) {
    try {
      const j = JSON.parse((await get(origin + '/products.json?limit=12', 6000)).text);
      out.pages.push(origin + '/products.json');
      for (const p of j.products || []) cand.push({ handle: p.handle, name: p.title, desc: strip(p.body_html).slice(0, 200), type: p.product_type || '', img: (p.images && p.images[0] && p.images[0].src) || '' });
    } catch (e) { /* fall through */ }
  }
  // 2) WooCommerce: public store list
  if (!cand.length && /woocommerce|wp-content/i.test(h) && left() > 6000) {
    try {
      const j = JSON.parse((await get(origin + '/wp-json/wc/store/v1/products?per_page=12', 6000)).text);
      out.pages.push(origin + '/wp-json/wc/store/v1/products');
      for (const p of j || []) cand.push({ name: decode(p.name), desc: strip(p.short_description || p.description).slice(0, 200), img: (p.images && p.images[0] && p.images[0].src) || '' });
    } catch (e) { /* fall through */ }
  }
  // 3) Any shop: follow product links (or one shop/collection page first)
  if (!cand.length && left() > 6000) {
    const links = (html, b) => [...new Set([...html.matchAll(/href=["']([^"'#]+)["']/gi)].map((m) => abs(m[1], b)).filter((u) => u && domainOf(u) === domainOf(b)))];
    let prod = links(h, base).filter((u) => /\/(products?|item|shop\/[^/]+\/[^/]+|p)\/[^/?]+/i.test(new URL(u).pathname));
    if (!prod.length) {
      const shop = links(h, base).find((u) => /\/(shop|store|collections?|products)\/?$/i.test(new URL(u).pathname));
      if (shop && left() > 6000) {
        try { const s = await get(shop, 6000); out.pages.push(shop); prod = links(s.text, s.url || shop).filter((u) => /\/(products?|item|p)\/[^/?]+/i.test(new URL(u).pathname)); } catch (e) { /* none */ }
      }
    }
    for (const u of prod.slice(0, 3)) {
      if (left() < 5000) break;
      try { const p = await get(u, 5000); out.pages.push(u); if (!out.productHtml) out.productHtml = [p.text, u]; cand.push({ name: meta(p.text, 'og:title') || title(p.text), desc: (meta(p.text, 'og:description') || '').slice(0, 200), img: abs(meta(p.text, 'og:image'), u) || '' }); } catch (e) { /* skip */ }
    }
  }
  // 4) Last resort: the homepage's own share image (may be a banner, not a label)
  if (!cand.some((c) => c.img)) { const og = abs(meta(h, 'og:image'), base); if (og) cand.push({ name: '(homepage image)', desc: '', img: og }); }

  // Download up to 4 product photos, skipping logos/icons
  const domain = domainOf(base) || domainOf(start);
  const pick = cand.filter((c) => c.img && !badImg(c.img)).slice(0, MAX_PHOTOS + 2);
  const got = await Promise.all(pick.map(async (c, i) => {
    if (left() < 2500) return null;
    try { const im = await get(sized(abs(c.img, base)), Math.min(6000, left() - 1000), true); const key = domain + '/' + i; await photos().set(key, im.buf, { metadata: { type: im.type } }); return key; } catch (e) { return null; }
  }));
  // 5) A7 option 1 (Rihards 6 Dec): bigger reader – About / Our story page (fact B), reviews page and the star
  //    rating + one review from a product page (fact D). Own site only; runs after the photos so photos come first.
  await readExtras(h, base, cand, out, left);
  delete out.productHtml;
  let n = 0;
  for (let i = 0; i < pick.length; i++) if (got[i] && n < MAX_PHOTOS) { pick[i].photo = got[i]; n++; }
  out.products = cand.slice(0, 12).map((c) => ({ name: String(c.name || '').slice(0, 120), desc: c.desc || '', ...(c.type ? { type: c.type } : {}), ...(c.photo ? { photo: c.photo } : {}) }));
  out.photos = n;
  return out;
}

export async function siteReader({ force = false } = {}) {
  const now = new Date();
  if (!force && now.getUTCHours() === 3) return { skipped: 'nightly run window' };       // 04:xx Stockholm: the nightly run is clearing the list
  const fi = await readJSON('finder-inbox', []);
  const today = now.toISOString().slice(0, 10);
  const todo = fi.filter((x) => x.website && (!x.site || (x.site.status === 'retry' && (x.site.next || '') <= today))).slice(0, PER_RUN);
  if (!todo.length) return { done: 0 };
  const deadline = Date.now() + BUDGET_MS;
  const results = await Promise.all(todo.map(async (x) => {
    try {
      const r = await Promise.race([readSite(x, deadline), new Promise((_, rej) => setTimeout(() => rej(new Error('too slow')), BUDGET_MS + 1500))]);
      return [x.email, { status: r.photos ? 'ok' : 'nophotos', at: now.toISOString(), pages: r.pages, text: r.text, products: r.products, photos: r.photos,
        ...(r.about ? { about: r.about } : {}), ...(r.reviews ? { reviews: r.reviews } : {}), ...(r.rating ? { rating: r.rating } : {}),
        ...(r.markets && Object.keys(r.markets).length ? { markets: r.markets } : {}),
        ...(r.aboutNote ? { aboutNote: r.aboutNote } : {}), ...(r.reviewsNote ? { reviewsNote: r.reviewsNote } : {}) }];
    } catch (e) {
      const tries = ((x.site && x.site.tries) || 0) + 1;
      const next = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
      return [x.email, tries >= MAX_TRIES ? { status: 'unreachable', tries, at: now.toISOString(), error: String(e.message || e).slice(0, 120) }
        : { status: 'retry', tries, next, at: now.toISOString(), error: String(e.message || e).slice(0, 120) }];
    }
  }));
  // merge into a FRESH copy (the lead finder or the nightly run may have changed the list meanwhile)
  const fresh = await readJSON('finder-inbox', []);
  const byEmail = Object.fromEntries(results);
  let n = 0;
  for (const x of fresh) if (byEmail[x.email]) { x.site = byEmail[x.email]; n++; }
  await writeJSON('finder-inbox', fresh);
  return { done: n, results: results.map(([e, s]) => [e, s.status, s.photos || 0, s.error || '']) };
}

// Photos of companies the nightly run dropped are deleted; photos of added leads are kept.
// A6 (Rihards 6 Dec): competitors for the A fact = other brands from the same lead-finder search word.
// Instead of deleting every dropped company's photos, the newest POOL_SIZE companies per search word (added or
// dropped) keep their photos in a comparison pool; a company pushed out of the pool loses its photos unless it is a lead.
export const POOL_SIZE = 5;
export const searchWord = (x) => String((x && x.search) || '').split(' · ')[0].trim().toLowerCase();
export async function cleanupPhotos(items, leads) {
  const keep = new Set(leads.map((l) => String(l.email || '').toLowerCase()));
  const pool = await readJSON('comp-pool', {});
  const drop = [];
  for (const x of items) {
    const ph = ((x.site && x.site.products) || []).filter((p) => p.photo);
    const w = searchWord(x);
    if (w && ph.length) {
      const list = (pool[w] || []).filter((c) => c.email !== String(x.email || '').toLowerCase());
      list.unshift({ email: String(x.email || '').toLowerCase(), company: x.company || '', website: x.website || '', at: new Date().toISOString(),
        photos: ph.slice(0, 4).map((p) => ({ key: p.photo, name: p.name || '' })) });
      while (list.length > POOL_SIZE) drop.push(list.pop());
      pool[w] = list;
    } else if (!keep.has(String(x.email || '').toLowerCase())) drop.push({ email: x.email, photos: ph.map((p) => ({ key: p.photo })) });
  }
  await writeJSON('comp-pool', pool);
  const inPool = new Set(Object.values(pool).flat().flatMap((c) => c.photos.map((p) => p.key)));
  for (const c of drop) {
    if (keep.has(String(c.email || '').toLowerCase())) continue;
    for (const p of c.photos || []) if (p.key && !inPool.has(p.key)) { try { await photos().delete(p.key); } catch (e) { /* ignore */ } }
  }
}
