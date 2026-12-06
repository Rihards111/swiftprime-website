import { scoreAngles } from '../../netlify/functions/lib/angles.mjs';
const now = Date.parse('2026-12-06');
const t = (name, lead, exp) => { const r = scoreAngles(lead, now); const ok = r.angle === exp.angle && JSON.stringify(r.angleScores) === JSON.stringify(exp.scores);
  console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(r.angleScores), 'angle', r.angle, '–', r.angleWhy); if (!ok) process.exitCode = 1; };
// 1 soap shop: labels not one family (A), About page (B), new product Nov (C) → 2/2/2/0, angle 1
t('soap shop', { factsAuto:[{letter:'C',kind:'new-product',date:'2026-11-12',source:'shop product list'}],
  facts:[{letter:'A',kind:'label-family',date:'2026-12-06',source:'own shop photos'},{letter:'B',kind:'story',date:'2026-12-06',source:'About page'},{letter:'D',none:true,sources:'site'}] },
  { angle:1, scores:{1:2,2:2,3:2,4:0} });
// 2 new sunscreen: filing + special rule → 0/0/2/2 → angle 4
t('new sunscreen', { factsAuto:[{letter:'C',kind:'filing',date:'2026-07-24',source:'USPTO record'}], facts:[{letter:'D',kind:'special-rule',date:'2026-12-06',source:'FDA OTC sunscreen rule'}] },
  { angle:4, scores:{1:0,2:0,3:2,4:2} });
// 3 tie 3/4 without special rule (complaint) → angle 3
t('tie 3/4 no rule', { facts:[{letter:'C',kind:'launch',date:'2026-12-20',source:'homepage'},{letter:'D',kind:'complaint',date:'2026-11-01',source:'Google x'}] },
  { angle:3, scores:{1:0,2:0,3:2,4:2} });
// 4 baseline stuff never counts → NO_FACTS
t('no facts', { facts:[{letter:'A',kind:'own-shop',date:'2026-12-06',source:'photos'},{letter:'D',kind:'rating',date:'2026-12-06',source:'Amazon'},{letter:'B',none:true}] }, { angle:null, scores:{1:0,2:0,3:0,4:0} });
// 5 same source counted once; separate sources add +1; max 5
t('separate facts', { facts:[{letter:'A',kind:'amazon-rank',date:'2026-12-06',source:'Amazon https://www.amazon.com/dp/X'},{letter:'A',kind:'other-place',date:'2026-12-06',source:'Amazon https://amazon.com/dp/X/'},
  {letter:'A',kind:'competitors',date:'2026-12-06',source:'comparison pool'},{letter:'A',kind:'chains',date:'2026-12-06',source:'own website'},{letter:'A',kind:'label-family',date:'2026-12-06',source:'photos'},{letter:'A',kind:'other-place',date:'2026-12-06',source:'Etsy link'}] },
  { angle:1, scores:{1:5,2:0,3:0,4:0} });
// 6 old C (>12 months) does not count
t('old product', { factsAuto:[{letter:'C',kind:'new-product',date:'2024-01-01',source:'shop product list'}], facts:[{letter:'B',kind:'story',date:'2026-12-06',source:'About'}] }, { angle:2, scores:{1:0,2:2,3:0,4:0} });
// 7 big producer, top angle 3 → override to next angle
t('big override', { size:'big', factsAuto:[{letter:'C',kind:'filing',date:'2026-08-01',source:'USPTO record'},{letter:'C',kind:'new-product',date:'2026-11-01',source:'shop'},{letter:'D',kind:'big',date:'2026-12-06',source:'size check'}] },
  { angle:4, scores:{1:0,2:0,3:3,4:2} });
// 8 three-way tie 2/3 → order 1,3,2,4 → angle 3
t('tie 2/3', { facts:[{letter:'B',kind:'story',date:'2026-12-06',source:'About'},{letter:'C',kind:'seasonal',date:'2026-11-20',source:'homepage'}] }, { angle:3, scores:{1:0,2:2,3:2,4:0} });
