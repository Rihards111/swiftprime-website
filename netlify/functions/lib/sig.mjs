// "Clearly better" (Rihards 8 Dec 2026, 16:50): a challenger only wins when luck alone would give a gap this big
// less than 1 time in 10 (90 % sure; one-sided Fisher exact test on replies). Otherwise the champion stays.
const lf = []; const logf = (n) => { for (let i = lf.length; i <= n; i++) lf[i] = i < 2 ? 0 : lf[i - 1] + Math.log(i); return lf[n]; };
const lchoose = (n, k) => logf(n) - logf(k) - logf(n - k);
// P(the second half gets >= b of the a+b replies by luck, when both emails are equally good)
export function pBetter(a, n1, b, n2) {
  const tot = a + b, N = n1 + n2; let p = 0;
  for (let k = b; k <= Math.min(tot, n2); k++) p += Math.exp(lchoose(n2, k) + lchoose(n1, tot - k) - lchoose(N, tot));
  return Math.min(1, p);
}
export const clearlyBetter = (b, n2, a, n1, level = 0.10) => n1 > 0 && n2 > 0 && b / n2 > a / n1 && pBetter(a, n1, b, n2) < level;
