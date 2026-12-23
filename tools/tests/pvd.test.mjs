// 23 Dec: PVD source – unzip (ZIP64), producer filter, next untried, mark tried
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { unzipEntry, parsePvd, nextPvd, markTried } from '../../netlify/functions/lib/pvd.mjs';
const zipPath = '/tmp/pvdtest/UR-CSV.ZIP';
if (!fs.existsSync(zipPath)) { console.log('pvd skipped (no test zip)'); process.exit(0); }
const csv = unzipEntry(fs.readFileSync(zipPath), /ur-dati\.csv$/i).toString('utf8');
const items = parsePvd(csv);
assert.deepEqual(items.map((x) => x.reg).sort(), ['40103513188', '50000000002'], 'only producer companies (no person, fish farm or shop)');
const t = items.find((x) => x.reg === '40103513188');
assert.equal(t.acts.length, 2); assert.equal(t.town, 'Tukuma nov.');
let next = nextPvd({ items }, {}, [{ company: 'Medus SIA' }], 15);
assert.deepEqual(next.map((x) => x.reg), ['40103513188'], 'skips a company already in the leads');
const tried = {}; assert.equal(markTried(tried, [{ reg: '40103513188', result: 'no-email' }, { reg: 'bad' }]), 1);
assert.equal(nextPvd({ items }, tried, [], 15).length, 1, 'tried one is not offered again');
assert.throws(() => parsePvd('a\tb\n1\t2'), /columns changed/);
// refresh with the real page shape (link text UR-CSV.ZIP, href .../download)
import('../../netlify/functions/lib/pvd.mjs').then(async ({ refreshPvd }) => {
  const zip = fs.readFileSync(zipPath); let asked = [];
  const page = '<a href="/lv/x">X</a><li><a class="btn" href="/lv/opendata_files/ipvd_object_opendata/download"><span>UR-CSV.ZIP</span></a>';
  const fake = async (u) => { asked.push(u); return u.endsWith('/download') ? { arrayBuffer: async () => zip } : { text: async () => page }; };
  await assert.rejects(refreshPvd(fake), /only 2 producers/);       // tiny test file is refused, never saved
  assert.equal(asked[1], 'https://pakalpojumi.pvd.gov.lv/lv/opendata_files/ipvd_object_opendata/download');
  console.log('pvd ok');
});
