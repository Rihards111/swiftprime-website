// 16 Dec 2026 (Rihards): the daily split keeps climbing (+1 per sending day, up to the mailbox limit) when no active campaign has a ramp
import assert from 'node:assert';
import { splitPlan, ownRamp } from '../../netlify/functions/lib/warmerly.mjs';
const day = (s) => new Date(s + 'T12:00:00Z');
const camp = (name, side, ramp, q) => ({ name, side, stats: { leads: { queued: q, active: 0 } },
  settings: { status: 'active', rampEnabled: ramp, startedAt: '2026-12-01T09:00:00Z', rampStartPerSender: 3, rampStepPerDay: 1, rampMaxPerSender: 30, sendingDays: [1, 2, 3, 4, 5] } });
const mb = { dailyCampaignLimit: 30 };
// 1) an old campaign still has its ramp → the total comes from Warmerly's ramp, as before
let p = splitPlan({ mailbox: mb, campaigns: { a: camp('Old', 'EN', true, 5), b: camp('Test', 'EN', false, 9) } }, day('2026-12-17'), { date: '2026-12-16', T: 14 });
assert.strictEqual(p.source, 'warmerly ramp'); assert.ok(p.T >= 3 && p.T <= 30);
// 2) no ramp left → the panel climbs: Wed 14 → Thu 15
p = splitPlan({ mailbox: mb, campaigns: { b: camp('Test B', 'EN', false, 9), c: camp('Test C', 'EN', false, 12) } }, day('2026-12-17'), { date: '2026-12-16', T: 14 });
assert.strictEqual(p.source, 'panel climb'); assert.strictEqual(p.T, 15);
assert.strictEqual(Object.values(p.limits).reduce((a, b) => a + b, 0), 15, 'the whole total is split');
// 3) weekends do not count: Fri 20 → Mon 21
assert.strictEqual(ownRamp({ date: '2026-12-18', T: 20 }, day('2026-12-21'), 30), 21);
// 4) never above the mailbox limit, never a jump
assert.strictEqual(ownRamp({ date: '2027-01-20', T: 30 }, day('2027-01-21'), 30), 30);
assert.strictEqual(ownRamp({ date: '2026-12-16', T: 14 }, day('2026-12-16'), 30), 14);
// 5) nothing to go on → a safe 15
assert.strictEqual(ownRamp(null, day('2026-12-17'), 30), 15);
// 6) no active campaign with leads → no plan (as before)
assert.strictEqual(splitPlan({ mailbox: mb, campaigns: {} }, day('2026-12-17'), { date: '2026-12-16', T: 14 }), null);
console.log('OK own climb', p.T, p.limits);
