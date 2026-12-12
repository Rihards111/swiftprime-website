// C3 (Rihards, 6 Dec 2026, 17:50): the sample shown as proof matches the lead's niche – only in the Improver's batch emails.
// Today's live campaigns keep MILL unchanged (their text names MILL – they are the A version).
// Every sample is an unsolicited concept: always "a concept I made for …", never a client.
export const PROOF = {
  'food & drink': { name: 'MILL Coffee & Roasters', url: 'https://swiftprimedesign.com/mill', note: 'unsolicited concept – logo and coffee bag' },
  'cosmetics & personal care': { name: 'BB Factory', url: 'https://swiftprimedesign.com/bbfactory', note: 'unsolicited concept – logo for natural cosmetics' },
  // 12 Dec 2026: the four niches. Beverages and specialty food use the MILL coffee concept until Rihards has a closer sample;
  // candles & home fragrance has no sample yet → portfolio.
  'beverages': { name: 'MILL Coffee & Roasters', url: 'https://swiftprimedesign.com/mill', note: 'unsolicited concept – logo and coffee bag' },
  'specialty food & snacks': { name: 'MILL Coffee & Roasters', url: 'https://swiftprimedesign.com/mill', note: 'unsolicited concept – logo and coffee bag' }
};
export const PORTFOLIO = { name: 'portfolio', url: 'https://swiftprimedesign.com/', note: 'no sample in this niche – portfolio only' };
export const proofFor = (nicheGroup) => PROOF[nicheGroup] || PORTFOLIO;
