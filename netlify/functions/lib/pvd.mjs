// PVD source (Rihards 23 Dec 2026): Latvian food & drink producers from the PVD open data (UR-CSV.ZIP → ur-dati.csv).
// The website server downloads the register once a month and keeps only registered PRODUCERS that are companies
// (reg. nr 4xxxxxxxxxx / 5xxxxxxxxxx – no private persons). The nightly run takes ~15 untried names a night, looks for a
// website + public email, and marks each one tried, so nothing is searched twice.
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { readJSON, writeJSON } from './common.mjs';

export const PVD_PAGE = 'https://pakalpojumi.pvd.gov.lv/lv/opendata_files/ipvd_object_opendata';

// activities that make a product with a label (same filter as the hand test of 23 Dec: 2,088 companies)
const KEEP = /Ražošanas uzņēmums mājas|Biškopības|Augu izcelsmes produktu pārstrāde|Dzērienu ražošanas|Augļu, dārzeņu|Jaukto un dažādas|Vīna, sidra|Stipro alkoholisko|Alus|konditorej|Piena produktu ražošana mājas|Gaļas izstrādājumu ražošana|Gaļas produktu un izstrādājumu ražošana mājas|Cukura ražošan|Bezalkoholisko/i;
const DROP = /akvakult|audzētav|dzīvnieku turēšan|barīb|veterin|materiālu|primārās ražošanas/i;
const COMPANY = /^[45]\d{10}$/;

// one file out of a zip (central directory, ZIP64 sizes/offsets supported)
export function unzipEntry(buf, nameRe) {
  buf = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('zip: end record not found');
  let count = buf.readUInt16LE(eocd + 10), cdOff = buf.readUInt32LE(eocd + 16);
  if (cdOff === 0xffffffff || count === 0xffff) {                       // ZIP64 end record
    const loc = eocd - 20;
    if (loc >= 0 && buf.readUInt32LE(loc) === 0x07064b50) {
      const z64 = Number(buf.readBigUInt64LE(loc + 8));
      count = Number(buf.readBigUInt64LE(z64 + 32)); cdOff = Number(buf.readBigUInt64LE(z64 + 48));
    }
  }
  let p = cdOff;
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('zip: bad central entry');
    const method = buf.readUInt16LE(p + 10);
    let csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24), loff = buf.readUInt32LE(p + 42);
    const nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32);
    const name = buf.toString('utf8', p + 46, p + 46 + nl);
    let x = p + 46 + nl; const xEnd = x + xl;
    while (x + 4 <= xEnd) {                                               // ZIP64 extra field: only the fields that were 0xffffffff
      const id = buf.readUInt16LE(x), sz = buf.readUInt16LE(x + 2); let q = x + 4;
      if (id === 0x0001) {
        if (usize === 0xffffffff) { usize = Number(buf.readBigUInt64LE(q)); q += 8; }
        if (csize === 0xffffffff) { csize = Number(buf.readBigUInt64LE(q)); q += 8; }
        if (loff === 0xffffffff) { loff = Number(buf.readBigUInt64LE(q)); q += 8; }
      }
      x += 4 + sz;
    }
    if (nameRe.test(name)) {
      if (buf.readUInt32LE(loff) !== 0x04034b50) throw new Error('zip: bad local header');
      const start = loff + 30 + buf.readUInt16LE(loff + 26) + buf.readUInt16LE(loff + 28);
      const data = buf.subarray(start, start + csize);
      return method === 0 ? Buffer.from(data) : zlib.inflateRawSync(data);
    }
    p += 46 + nl + xl + cl;
  }
  throw new Error('zip: ' + nameRe + ' not found');
}

const town = (addr) => String(addr || '').split(',').map((s) => s.trim()).filter((s) => s && !/^LV-\d+$/.test(s)).slice(-1)[0] || '';
const short = (a) => String(a || '').replace(/uzņēmums|ražošana|izstrādājumu|produktu/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);

// ur-dati.csv (tab separated) → one item per company: {reg, name, acts[], town}
export function parsePvd(text) {
  const rows = String(text).replace(/^\uFEFF/, '').split(/\r?\n/).map((l) => l.split('\t'));   // the PVD file starts with a UTF-8 BOM (seen 26 Dec)
  const h = rows[0] || [], ix = (k) => h.indexOf(k);
  const iName = ix('Nosaukums'), iReg = ix('UznemumaRegistracijasNr'), iAddr = ix('ObjektaAdrese'), iAct = ix('DarbibasVeidaNosaukums');
  if ([iName, iReg, iAddr, iAct].some((i) => i < 0)) throw new Error('PVD file: columns changed – ' + h.slice(0, 8).join(','));
  const m = new Map();
  for (const r of rows.slice(1)) {
    const reg = String(r[iReg] || '').trim(), act = String(r[iAct] || '');
    if (!COMPANY.test(reg) || !KEEP.test(act) || DROP.test(act)) continue;
    const it = m.get(reg) || { reg, name: String(r[iName] || '').trim().slice(0, 120), acts: [], town: town(r[iAddr]) };
    const s = short(act); if (s && !it.acts.includes(s) && it.acts.length < 4) it.acts.push(s);
    m.set(reg, it);
  }
  return [...m.values()];
}

export async function refreshPvd(fetchFn = fetch) {
  const page = await (await fetchFn(PVD_PAGE)).text();
  // the link text is "UR-CSV.ZIP" and its href is ".../ipvd_object_opendata/download" (seen 23 Dec) – take the last href before that text
  const at = page.search(/UR-CSV/i), before = at > 0 ? page.slice(0, at) : '';
  const hrefs = [...before.matchAll(/href="([^"]+)"/gi)].map((m) => m[1]);
  const href = hrefs.length ? hrefs[hrefs.length - 1] : PVD_PAGE + '/download';
  const url = new URL(href.replace(/&amp;/g, '&'), PVD_PAGE).toString();
  const zip = Buffer.from(await (await fetchFn(url)).arrayBuffer());
  return savePvdZip(zip, url);
}

// the same file, uploaded by Rihards in the panel (the PVD site does not answer servers outside Latvia – 23 Dec)
export async function savePvdZip(zip, from = 'panel upload') {
  const items = parsePvd(unzipEntry(zip, /ur-dati\.csv$/i).toString('utf8'));
  if (items.length < 200) throw new Error('PVD file: only ' + items.length + ' producers – not saved');
  const pool = { at: new Date().toISOString(), from, items };
  await writeJSON('pvd-pool', pool);
  return { producers: items.length, at: pool.at };
}

export const PVD_REMIND = '📥 PVD file for this month (30 seconds): 1) open ' + PVD_PAGE + ' 2) click UR-CSV.ZIP (it downloads) 3) panel → "PVD file" button at the top → choose that file. Then the nightly run finds Latvian producers again.';
export const poolAgeDays = (pool, now = Date.now()) => (pool && pool.at ? (now - Date.parse(pool.at)) / 864e5 : Infinity);

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\b(sia|zs|ik|as|z\/s)\b/g, '').replace(/[^a-z0-9]/g, '');
const order = (reg) => crypto.createHash('md5').update('pvd' + reg).digest('hex');   // fixed shuffle: mixed regions/kinds, same order every night

// the next n untried producers that are not already leads (by name)
export function nextPvd(pool, tried, leads, n = 15) {
  const known = new Set((leads || []).map((l) => norm(l.company)).filter(Boolean));
  return (pool.items || []).filter((x) => !tried[x.reg] && !known.has(norm(x.name)))
    .sort((a, b) => (order(a.reg) < order(b.reg) ? -1 : 1)).slice(0, Math.max(1, Math.min(30, n)));
}

const RESULTS = ['added', 'waiting-list', 'on-hold', 'no-email', 'no-site', 'private-person', 'not-our-niche', 'reseller', 'duplicate', 'other'];
export function markTried(tried, items, now = new Date().toISOString()) {
  let n = 0;
  for (const it of Array.isArray(items) ? items : []) {
    const reg = String(it.reg || '').trim(); if (!COMPANY.test(reg)) continue;
    tried[reg] = { at: now, result: RESULTS.includes(it.result) ? it.result : 'other' }; n++;
  }
  return n;
}

export async function pvdStatus(leads, n) {
  const pool = await readJSON('pvd-pool', null);
  if (!pool || !pool.items || !pool.items.length) return { poolSize: 0, needsFile: true, note: 'no PVD file yet – Rihards uploads it in the panel', items: [] };
  const tried = await readJSON('pvd-tried', {});
  const results = {}; for (const v of Object.values(tried)) results[v.result] = (results[v.result] || 0) + 1;
  return { poolAt: pool.at, poolAgeDays: Math.round(poolAgeDays(pool)), poolSize: pool.items.length, tried: Object.keys(tried).length, results, items: nextPvd(pool, tried, leads, n) };
}

// panel line (23 Dec): file age, size, how far the nightly search got
export async function pvdSummary(leads) {
  const pool = await readJSON('pvd-pool', null), tried = await readJSON('pvd-tried', {});
  const results = {}; for (const v of Object.values(tried)) results[v.result] = (results[v.result] || 0) + 1;
  return { poolAt: pool && pool.at || null, poolSize: pool && pool.items ? pool.items.length : 0, tried: Object.keys(tried).length, results,
    leads: (leads || []).filter((l) => l.source === 'PVD').length };
}
