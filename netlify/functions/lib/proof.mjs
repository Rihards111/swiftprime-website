// C3 (Rihards, 6 Dec 2026, 17:50): the sample shown as proof matches the lead's niche – only in the Improver's batch emails.
// Today's live campaigns keep MILL unchanged (their text names MILL – they are the A version).
// Every sample is an unsolicited concept: always "a concept I made for …", never a client.
export const PROOF = {
  'food & drink': { name: 'MILL Coffee & Roasters', url: 'https://swiftprimedesign.com/mill', note: 'unsolicited concept – logo and coffee bag' },
  'cosmetics & personal care': { name: 'BB Factory', url: 'https://swiftprimedesign.com/bbfactory', note: 'unsolicited concept – logo for natural cosmetics' },
  // 12 Dec 2026: the four niches. Beverages and specialty food use the MILL coffee concept until Rihards has a closer sample;
  // candles & home fragrance: Rihards' own concept candle brand Rain on Cedar (12 Dec 17:42) – a concept, never a client;
  // named in emails as "Rain on Cedar, a concept candle brand" so it never reads like a real company (Rihards 17:45, option A).
  'beverages': { name: 'MILL Coffee & Roasters', url: 'https://swiftprimedesign.com/mill', note: 'unsolicited concept – logo and coffee bag' },
  'specialty food & snacks': { name: 'MILL Coffee & Roasters', url: 'https://swiftprimedesign.com/mill', note: 'unsolicited concept – logo and coffee bag' },
  'candles & home fragrance': { name: 'Rain on Cedar, a concept candle brand', url: 'https://swiftprimedesign.com/rainoncedar', note: 'self-initiated concept candle brand – front and back label on an amber jar' }
};
export const PORTFOLIO = { name: 'portfolio', url: 'https://swiftprimedesign.com/', note: 'no sample in this niche – portfolio only' };
export const proofFor = (nicheGroup) => PROOF[nicheGroup] || PORTFOLIO;
