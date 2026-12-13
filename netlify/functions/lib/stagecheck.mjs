// Cohort check – new vs running (Rihards' rule, decided 5 Dec 2026). Proof only, never a guess.
// running = any recorded proof of selling 12+ months ago (oldest shop product, trademark first use,
//           company register date, start of selling on Novada Garša)
// new     = officially not selling yet (US trademark "intent to use", no use yet), or every proof under 12 months
// no proof found = no stage; the lead gets stageNote saying exactly what could not be matched (shown in the panel).
// Plain code on the website server – no AI. A few leads per run, so the free public sources are not overloaded.
import { readJSON, writeJSON } from './common.mjs';
import { applyAngles } from './angles.mjs';
import { routeLeads } from './batches.mjs';
import { runSelfCheck } from './selfcheck.mjs';
import firstNames from './first-names.json' with { type: 'json' };
const FIRST_NAMES = new Set(firstNames);   // 5,190 real first names (MIT list), non-name words removed

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const PER_RUN = 6, BUDGET_MS = 22000, RECHECK_DAYS = 30, DAY = 864e5;
const NG = 'https://tirgus.novadagarsa.lv/api/v2/farms/';
const UR = 'https://data.gov.lv/dati/api/3/action/datastore_search?resource_id=25e80bf3-f107-4ab4-89ef-251b5b9374e9';
const SKIP_STATUS = new Set(['bad_lead', 'rejected', 'dnc']);

async function get(url, ms, json = false) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: json ? 'application/json' : 'text/html,*/*;q=0.8' }, redirect: 'follow', signal: ac.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return json ? await r.json() : await r.text();
  } finally { clearTimeout(t); }
}

const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
// "Jan. 05, 2026" / "May 18, 2023" -> "2026-01-05"
export function usDate(s) {
  const m = String(s || '').match(/([A-Z][a-z]{2})[a-z]*\.?\s+(\d{1,2}),\s+(\d{4})/);
  if (!m || MON[m[1].toLowerCase()] == null) return null;
  return new Date(Date.UTC(+m[3], MON[m[1].toLowerCase()], +m[2])).toISOString().slice(0, 10);
}
const fmt = (d) => { const x = new Date(d + 'T00:00:00Z'); return x.getUTCDate() + ' ' + 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[x.getUTCMonth()] + ' ' + x.getUTCFullYear(); };

// ---------- the rule ----------
// proofs: [{ date: 'YYYY-MM-DD', what: 'oldest shop product' }], notSelling: { what } or null
export function decide(proofs, notSelling, now = new Date()) {
  const cut = new Date(now.getTime() - 365 * DAY).toISOString().slice(0, 10);
  const dated = proofs.filter((p) => p && p.date).sort((a, b) => a.date.localeCompare(b.date));
  const old = dated.find((p) => p.date <= cut);
  if (old) return { stage: 'running', proof: old.what + ' ' + fmt(old.date) };
  if (dated.length) return { stage: 'new', proof: 'all proof under 12 months – oldest: ' + dated[0].what + ' ' + fmt(dated[0].date) };
  if (notSelling) return { stage: 'new', proof: notSelling.what };
  return null;
}

// ---------- proof sources ----------
// 1) US trademark record (TSDR)
export function parseTsdr(text) {
  const t = String(text || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  if (!/Serial Number/i.test(t)) return { error: 'record not readable' };
  const filed = usDate((t.match(/Application Filing Date:\s*([A-Z][a-z]{2}\.? \d{1,2}, \d{4})/) || [])[1]);
  const firstUse = usDate((t.match(/First Use:\s*([A-Z][a-z]{2}\.? \d{1,2}, \d{4})/) || [])[1]);
  const useComm = usDate((t.match(/Use in Commerce:\s*([A-Z][a-z]{2}\.? \d{1,2}, \d{4})/) || [])[1]);
  const curUse = /Currently Use:\s*Yes/i.test(t), curItu = /Currently ITU:\s*Yes/i.test(t);
  const mark = ((t.match(/Mark:\s*(.+?)\s+US Serial Number/) || [])[1] || '').trim();
  const use = [firstUse, useComm].filter(Boolean).sort()[0] || null;
  return { mark, filed, use, curUse, curItu };
}
export function serialOf(l) {
  const s = (String(l.tsdr || '').match(/caseNumber=(\d{8})/) || String(l.scoreReasons || '').match(/USPTO filing (\d{8})/) || [])[1];
  return s || null;
}
async function tsdrProof(l, out) {
  const sn = serialOf(l); if (!sn) { out.notes.push('USPTO serial number missing'); return; }
  let t; try { t = await get('https://tsdr.uspto.gov/statusview/sn' + sn, 8000); }
  catch (e) { out.notes.push('USPTO record ' + sn + ' not reachable (' + e.message + ')'); out.tsdrBlocked = true; return; }
  const r = parseTsdr(t);
  if (!r.error) out.tsdr = r;
  if (r.error) { out.notes.push('USPTO record ' + sn + ' ' + r.error); out.tsdrBlocked = true; return; }
  if (r.use) out.proofs.push({ date: r.use, what: 'USPTO: selling since (first use)' });
  else if (r.curItu) out.notSelling = { what: 'USPTO: filed "intent to use" ' + (r.filed ? fmt(r.filed) : '') + ' – not selling yet' };
  else out.notes.push('USPTO record ' + sn + ' has no use date and no intent-to-use');
}

// 2) Latvia: Novada Garša e-market (reg. number + date they started selling there) and the company register
export function farmIdOf(l) {
  const m = String(l.shop || '').match(/novadagarsa\.lv\/saimnieciba\/[^/]+\/(\d+)/) || String(l.id || '').match(/^ng(\d+)$/);
  return m ? m[1] : null;
}
const isCompanyCode = (c) => /^[45]\d{10}$/.test(String(c || ''));   // 0-3… = a person's code (not in the company register)
async function registerByCode(code) {
  const j = await get(UR + '&limit=5&filters=' + encodeURIComponent(JSON.stringify({ regcode: Number(code) })), 8000, true);
  const r = ((j.result && j.result.records) || [])[0];
  return r ? { date: String(r.registered || '').slice(0, 10), type: r.type, closed: !!(r.terminated || String(r.closed || '').trim()) } : null;
}
async function registerByName(name) {
  const base = String(name || '').replace(/\(.*?\)/g, '').trim(); if (!base) return { count: 0 };
  const j = await get(UR + '&limit=20&filters=' + encodeURIComponent(JSON.stringify({ name_in_quotes: base })), 8000, true);
  const live = ((j.result && j.result.records) || []).filter((r) => !r.terminated && !String(r.closed || '').trim());
  return { count: live.length, rec: live.length === 1 ? { date: String(live[0].registered).slice(0, 10), type: live[0].type, code: String(live[0].regcode) } : null, base };
}
async function latviaProof(l, out, siteHtml) {
  let code = null;
  const fid = farmIdOf(l);
  if (fid) {
    try {
      const j = await get(NG + fid + '?marketType=EMARKET', 8000, true); const d = j.data || j;
      code = d.reg_nr || null;
      if (d.contract_date) out.proofs.push({ date: String(d.contract_date).slice(0, 10), what: 'selling on Novada Garša since' });
    } catch (e) { out.notes.push('Novada Garša page ' + fid + ' not readable (' + e.message + ')'); }
  }
  if (!code && siteHtml) {   // Latvian shops must show their reg. number
    const m = siteHtml.replace(/<[^>]+>/g, ' ').match(/reģ[^0-9]{0,25}([45]\d{10})/i) || siteHtml.match(/\b([45]\d{10})\b/);
    if (m) code = m[1];
  }
  if (code && isCompanyCode(code)) {
    out.regcode = code;
    try {
      const r = await registerByCode(code);
      if (r) out.proofs.push({ date: r.date, what: 'company register (' + r.type + ' ' + code + ') registered' });
      else out.notes.push('reg. nr ' + code + ' not in the company register');
    } catch (e) { out.notes.push('company register not reachable (' + e.message + ')'); }
  } else if (!code) {
    try {
      const r = await registerByName(l.company);
      if (r.rec) { out.regcode = r.rec.code; out.proofs.push({ date: r.rec.date, what: 'company register (' + r.rec.type + ' ' + r.rec.code + ', matched by name) registered' }); }
      else if (r.count > 1) out.notes.push('company register: ' + r.count + ' companies named "' + r.base + '" – add the reg. nr to the lead');
      else out.notes.push('no reg. nr found and no company named "' + r.base + '" in the register');
    } catch (e) { out.notes.push('company register not reachable (' + e.message + ')'); }
  }
}

// 3) Shop product dates (Shopify, WordPress/WooCommerce) – the oldest product proves selling since then
async function shopProof(l, out, deadline) {
  if (!l.website || /facebook\.com|instagram\.com/i.test(l.website)) return null;
  const start = /^https?:/i.test(l.website) ? l.website : 'https://' + l.website;
  let html = '', origin;
  try { html = await get(start, 7000); origin = new URL(start).origin; } catch (e) { out.notes.push('website not reachable (' + e.message + ')'); return null; }
  if (/cdn\.shopify\.com|Shopify\.theme|\/cdn\/shop\//.test(html) && deadline - Date.now() > 5000) {
    try {
      let oldest = null;
      for (let p = 1; p <= 4 && deadline - Date.now() > 3000; p++) {
        const j = await get(origin + '/products.json?limit=250&page=' + p, 7000, true);
        const ps = j.products || []; if (!ps.length) break;
        for (const x of ps) {
          const d = String(x.created_at || '').slice(0, 10); if (d && (!oldest || d < oldest)) oldest = d;
          if (d && (!out.newest || d > out.newest.date)) out.newest = { date: d, title: String(x.title || '').slice(0, 80) };
        }
        if (ps.length < 250) break;
      }
      if (oldest) out.proofs.push({ date: oldest, what: 'oldest shop product added' });
    } catch (e) { out.notes.push('Shopify product list not readable'); }
  } else if (/wp-content|woocommerce/i.test(html) && deadline - Date.now() > 5000) {
    try {
      const j = await get(origin + '/wp-json/wp/v2/product?orderby=date&order=asc&per_page=1&_fields=date', 7000, true);
      const d = Array.isArray(j) && j[0] && String(j[0].date || '').slice(0, 10);
      if (d) out.proofs.push({ date: d, what: 'oldest shop product added' });
      else out.notes.push('shop product dates not public');
    } catch (e) { out.notes.push('shop product dates not public'); }
  } else out.notes.push('shop type without public product dates');
  return html;
}


// ---------- big or small producer (A2, decided 6 Dec) – proof only, no proof = small ----------
// Latvia: 10+ employees in the latest annual report (official open data). US/other: the company's own site says it
// sells in retail chains, makes private label or manufactures for others (the matching sentence is stored as proof).
const GP = 'https://data.gov.lv/dati/api/3/action/datastore_search?resource_id=27fcc5ec-c63b-4bfd-bb08-01f073a52d04';
export const BIG_EMPLOYEES = 10;
async function employeesOf(code) {
  const j = await get(GP + '&limit=1&sort=' + encodeURIComponent('year desc') + '&filters=' + encodeURIComponent(JSON.stringify({ legal_entity_registration_number: String(code) })), 8000, true);
  const r = ((j.result && j.result.records) || [])[0];
  return r && r.employees != null ? { year: r.year, n: Number(r.employees) } : null;
}
const CHAINS = ['Walmart', 'Target', 'Whole Foods', 'Costco', 'Kroger', 'Sprouts', "Trader Joe's", 'CVS', 'Walgreens', 'Ulta', 'Sephora', 'Wegmans', 'Publix', 'H-E-B', 'Safeway', 'Albertsons', 'Meijer', 'Rite Aid', 'Nordstrom', "Macy's", 'TJ Maxx', 'T.J. Maxx', 'HomeGoods', 'Marshalls', "Kohl's", 'Hy-Vee', 'Harris Teeter', 'Stop & Shop', 'Erewhon', 'Natural Grocers', 'The Fresh Market', 'Earth Fare', "Fred Meyer", 'Food Lion', 'Giant Eagle', 'ShopRite', 'Hannaford', "Dillard's", 'Anthropologie', 'Urban Outfitters', 'Bed Bath', "Lowe's", 'Home Depot', 'PetSmart', 'Petco', 'Tractor Supply', 'Rimi', 'Maxima', 'Drogas', 'Douglas'];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const CHAIN_RE = new RegExp('\\b(available (?:at|in)|find us (?:at|in)|sold (?:at|in)|stocked (?:at|in|by)|carried (?:at|in|by)|now (?:at|in)|on (?:the )?shelves (?:at|of))\\b[^.]{0,80}\\b(' + CHAINS.map(esc).join('|') + ')\\b', 'i');
const MAKER_RE = /\b(private[- ]label|white[- ]label|contract manufactur\w*|co-?pack\w*|OEM manufactur\w*|our (?:own )?(?:factory|manufacturing facility|production facility)|we manufacture for)\b/i;
const plain = (h) => String(h || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
export function bigFromText(text) {
  const t = plain(text);
  const m = t.match(CHAIN_RE) || t.match(MAKER_RE);
  if (!m) return null;
  const i = Math.max(0, m.index - 60);
  return '"' + t.slice(i, m.index + m[0].length + 40).trim() + '"';
}
async function sizeProof(l, out, html, deadline) {
  if (out.regcode) {   // Latvian company with a register code
    try {
      const e = await employeesOf(out.regcode);
      if (e && e.n >= BIG_EMPLOYEES) return { size: 'big', sizeProof: e.n + ' employees (annual report ' + e.year + ')' };
      return { size: 'small', sizeProof: e ? e.n + ' employees (annual report ' + e.year + ')' : 'no annual report with employees – no proof of big' };
    } catch (err) { return { size: null, sizeProof: 'annual report data not reachable (' + err.message + ')' }; }
  }
  if (html) {
    let hit = bigFromText(html);
    if (!hit && deadline - Date.now() > 6000) {   // one "where to buy / stockists / retailers" page, if the homepage links one
      const a = String(html).match(/href=["']([^"']*(?:where-to-buy|wheretobuy|stockist|retailer|store-locator|storelocator|find-us|find-a-store)[^"']*)["']/i);
      if (a) { try { const u = new URL(a[1], /^https?:/i.test(l.website) ? l.website : 'https://' + l.website).href; hit = bigFromText(await get(u, 6000)); } catch (e) { /* page not readable – no proof */ } }
    }
    if (hit) return { size: 'big', sizeProof: 'own website: ' + hit };
    return { size: 'small', sizeProof: 'no retail chain / private label / manufacturing on its website – no proof of big' };
  }
  return { size: 'small', sizeProof: 'no website to check – no proof of big' };
}


// ---------- first name (A4, decided 6 Dec) – only from the email address itself, never guessed ----------
// "anna@…", "anna.smith@…", "anna_smith@…" → Anna. Generic addresses (info@, shop@ …) and joined names ("brookfrank@") → no name.
// English leads only; Latvian leads keep "Labdien!" (Rihards' decision). Existing names are never overwritten.
export function nameFromEmail(email) {
  const local = String(email || '').split('@')[0].toLowerCase();
  if (!local) return null;
  const first = local.split(/[._-]/)[0];
  if (!/^[a-z]{2,14}$/.test(first) || !FIRST_NAMES.has(first)) return null;
  return first.charAt(0).toUpperCase() + first.slice(1);
}


// ---------- facts the server can prove by itself (A6, decided 6 Dec) ----------
// letter · date · source · text. The nightly run adds the rest (B website text, A own shop + competitors, D reviews).
export function autoFacts(l, out, html, size, now = new Date()) {
  const today = now.toISOString().slice(0, 10), f = [];
  if (out.newest) f.push({ letter: 'C', date: out.newest.date, source: 'shop product list', kind: 'new-product', text: out.newest.title ? 'newest product added: "' + out.newest.title + '"' : 'newest product added' });
  if (out.tsdr) {
    const t = out.tsdr;
    if (t.curItu && !t.use) f.push({ letter: 'C', date: t.filed, source: 'USPTO record', kind: 'filing', text: 'trademark "' + t.mark + '" filed as intent to use – launch coming' });
    else if (t.filed) f.push({ letter: 'C', date: t.filed, source: 'USPTO record', kind: 'filing', text: 'trademark "' + t.mark + '" filed' + (t.use ? ' (selling since ' + t.use + ')' : '') });
  }
  if (html) { const m = plain(html).match(CHAIN_RE); if (m) { const tx = plain(html); f.push({ letter: 'A', date: today, source: 'own website', kind: 'chains', text: '"' + tx.slice(Math.max(0, m.index - 40), m.index + m[0].length + 30).trim() + '"' }); } }
  if (size && size.size === 'big') f.push({ letter: 'D', date: today, source: 'size check', kind: 'big', text: 'big producer – ' + size.sizeProof });
  return f;
}

// ---------- one lead ----------
export async function checkLead(l, deadline) {
  const out = { proofs: [], notSelling: null, notes: [], tsdrBlocked: false };
  const lv = l.country === 'LV' || /^LV/.test(l.campaign || '') || l.source === 'Novada Garša';
  if (l.source === 'USPTO') await tsdrProof(l, out);
  let html = null;
  if (deadline - Date.now() > 8000) html = await shopProof(l, out, deadline);
  if (lv && deadline - Date.now() > 5000) await latviaProof(l, out, html);
  const d = decide(out.proofs, out.notSelling);
  const sz = deadline - Date.now() > 4000 ? await sizeProof(l, out, html, deadline) : { size: null, sizeProof: 'not checked (time)' };
  const nm = !lv && !l.firstName ? nameFromEmail(l.email) : null;
  return { ...out, result: d, size: sz, firstName: nm, facts: autoFacts(l, out, html, sz) };
}

// 13 Dec 2026 (Rihards): (1) a check that could not run never clears a mark – it keeps what the lead had;
// (2) a lead-finder / store-database shop that sells now but shows no product dates counts as "running" for the tests,
//     marked stageUnproven, so its wording stays at the "selling under 12 months" level (no "established", "for years").
const RUNNING_SOURCES = new Set(['Warmerly finder', 'Store database']);
const COULD_NOT_RUN = /not reachable|HTTP \d|fetch failed|abort|timed? ?out|blocked/i;
export function stageOutcome(l, r) {
  const note = (r.notes || []).join(' · ') || 'no proof found';
  if (r.result) return { stage: r.result.stage, stageProof: r.result.proof, stageNote: null, stageUnproven: false };
  if (r.tsdrBlocked || COULD_NOT_RUN.test(note)) return { stage: l.stage || null, stageProof: l.stageProof || null, stageNote: 'check could not run (' + note + ')' + (l.stage ? ' – kept ' + l.stage : ''), stageUnproven: !!l.stageUnproven };
  if (!r.notSelling && RUNNING_SOURCES.has(l.source)) return { stage: 'running', stageProof: 'selling now on its own shop – age not proven (' + note + ')', stageNote: null, stageUnproven: true };
  return { stage: null, stageProof: null, stageNote: note, stageUnproven: false };
}

function due(l, now) {
  if (SKIP_STATUS.has(l.status) || l.source === 'Test' || /^test-/.test(l.id)) return false;
  if (!l.stageCheckedAt) return true;
  if (!l.stage && !l.stageFix13 && /product dates|not reachable|HTTP \d|fetch failed|abort/i.test(l.stageNote || '')) return true;   // 13 Dec: re-check once with the fixed rule
  if (l.status === 'queued' && l.recheckAt && Date.parse(l.recheckAt) <= now) return true;   // B3: Queue re-check (21 / 30 days)
  if (l.stage === 'running') return false;                           // running never turns back into new
  return now - new Date(l.stageCheckedAt) > RECHECK_DAYS * DAY;      // new (may grow past 12 months) and unproven leads: monthly
}

export async function stageCheck({ force = false, ids = null } = {}) {
  const now = Date.now(), deadline = now + BUDGET_MS;
  if (!force && new Date().getUTCHours() === 3) return { skipped: 'nightly hour' };
  const leads = await readJSON('leads', []);
  const todo = leads.filter((l) => (ids ? ids.includes(l.id) : due(l, now)))
    .sort((a, b) => (a.stageCheckedAt ? 1 : 0) - (b.stageCheckedAt ? 1 : 0)).slice(0, ids ? ids.length : PER_RUN);
  const results = {}; let blocked = false;
  for (const l of todo) {
    if (deadline - Date.now() < 9000) break;
    try {
      const r = await checkLead(l, deadline);
      if (r.tsdrBlocked) blocked = true;
      results[l.id] = Object.assign(stageOutcome(l, r), { stageFix13: true },
        { size: r.size.size, sizeProof: r.size.sizeProof },
        (() => {                                                    // C5: the stage wording level is computed from these, never guessed
          const dated = (r.proofs || []).filter((p) => p && p.date).map((p) => p.date).sort();
          return { firstProofDate: dated[0] || null, selling: dated.length ? true : (r.notSelling ? false : null) };
        })(),
        r.firstName ? { firstName: r.firstName, firstNameProof: 'from the email address ' + l.email } : {},
        { factsAuto: r.facts });
    } catch (e) { results[l.id] = { stage: l.stage || null, stageProof: l.stageProof || null, stageNote: 'check failed: ' + (e.message || e) }; }
  }
  const done = Object.keys(results);
  if (done.length) {   // write only the stage fields onto a fresh copy, so nothing else is overwritten
    const fresh = await readJSON('leads', []); const at = new Date().toISOString();
    for (const f of fresh) if (results[f.id]) { Object.assign(f, results[f.id], { stageCheckedAt: at }); applyAngles(f); }   // B2 points follow every fact change
    const bs = (await readJSON('settings', {})).batches;
    routeLeads(fresh, bs);   // B3: re-checked leads may now fit a batch
    runSelfCheck(fresh, bs); // C8
    await writeJSON('leads', fresh);
  }
  const left = leads.filter((l) => due(l, now)).length - done.length;
  return { checked: done.length, left: Math.max(0, left), tsdrBlocked: blocked,
    results: Object.fromEntries(done.map((id) => [id, results[id].stage || ('none: ' + results[id].stageNote)])) };
}
