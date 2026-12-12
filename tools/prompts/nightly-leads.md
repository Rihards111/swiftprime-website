# Nightly leads – scheduled task instructions (copy)

Scheduled task: "Swiftprime nightly leads" (trig_01UyUAMWsvds9wUVhaG538Dd), 04:37 Europe/Stockholm daily.
This file is a copy for safekeeping. The live text is in the scheduled task.
Last change: 12 Dec 2026, 18:40 – DEPLOYED: D5, E2 C/E and F1–F3 (four niches, store database source 5) are now in the live task; pushes go to ntfy via the panel push action. Earlier:  6 Dec 2026, 18:15 – line checks + C6: caps 32 words (complaint line 25) – the earlier 25 / 20 were shorter than the approved patterns; brand name exactly as the company field; follow the angle pattern; ONLY WHAT WE CAN SEE (no claims about sales / money / customers' thoughts / struggles / needs, no design criticism; verified label rules OK); Latvian C6 list (pārdošanas apjomi, ieņēmumi, peļņa, zaudē, klienti domā, vajag, neveicas, novecojis, neprofesionāls, lēts izskats); niche names their main products. Before that, 18:05 – C5: STAGE WORDING bullet (not selling yet: no customers / buyers / fans / reviews / ratings / shelf / sales / current label / redesign-refresh-update-improve; selling under 12 months: no established / for years / long-time / loyal customers / older 'since'); angle-2 line for brands under 12 months ends 'look as finished as it is'; USPTO lines follow stage wording. Before that, 17:45 – C2: personal lines only for the angles in settings.lineAngles (default [2,3] = BAB / Value-First; 1 or 4 only while a batch uses a mix with BAB or Value-First for them); fallback for today's campaigns: no line from the rule → the angle-1 line (else dropped 'no personal line'); angle-4 lines only when 4 is in lineAngles. Before that, 17:35 – C1 guardrails: every personal line max 25 words (email stays 50–70, 45–55 Direct Question); only products named in site.products / site.text / filing goods, never guessed (no known product → no line for that angle); angle-4 complaint line only with a real complaint fact + known product, max 20 words, never shelf wording, never names the review; the server sends a line only when the batch's email uses one. Before that, 17:30 – C1: ENGLISH PERSONAL LINES rewritten – one line per angle with a qualifying fact into personalLines {"1":…,"3":…} (angle 1 approved shelf line; angle 2 story line; angle 3 running: 'reach the shelf right away' only with a proven physical shelf, otherwise 'be in your customers' hands right away'; angle 3 new brand: launch line, no shelf; angle 4 special rule: Drug Facts / TTB line; angle 4 complaint: plain compliment, never mentions the review); personalLine = the line of the angle with most facts (the server picks the sent one); USPTO: angle-3 line always + angle-4 line for special-rule goods; Latvian: one personalLine as before. Before that, 17:15 – B2: every fact gets a "kind" from a fixed list (A label-family / competitors / other-place / amazon-rank / chains; B story / press; C new-product / filing / launch / seasonal / event, always dated; D special-rule (OTC Drug Facts: sunscreen, acne, anti-dandruff, antiperspirant; TTB: beer, wine, spirits) / complaint / big / recall; 'rating' and 'note' = no points). The server counts the angle points – the nightly run never picks the angle. Before that, 16:15 – A7 options 2–3: new section MARKETPLACES & GOOGLE (one Amazon run junglee~Amazon-crawler + one Google run compass~crawler-google-places per night for the running leads being added; proof = exact brand name on Amazon, same website domain on Google; Etsy only through links on their own site; budget stop at $16, max 25 brands, caps $0.60 / $0.40 per run; run log amazonFound / googleFound / marketplacesUsd). Before that, 12:35 – A7 option 1: source 0 items now carry site.about, site.reviews, site.rating (+ aboutNote / reviewsNote) from the bigger website reader; B uses site.about first, D uses site.rating first; company type also reads site.about. Before that, 6 Dec – A6 facts A–D for every lead (all four letters, each a fact or "checked – nothing found"; competitor comparison from the panel's photo pool). Earlier the same day: two niches only (A5), nicheGroup field. Before that: A3 company type (own brands only; resellers, services and manufacturers dropped; unclear → on hold "TYPE UNCLEAR" until the Queue exists); big own brands no longer dropped (A2).

## A3 section as added on 6 Dec 2026

COMPANY TYPE (A3 – Rihards' rule 6 Dec 2026; applies to EVERY source; check it BEFORE scoring): only OWN PRODUCT BRANDS get in – a company that sells physical products under its own brand name. Decide only from the text you have (site.text / site.products for source 0, the farm's description and products for Novada Garša, the filing's goods and owner for USPTO). Never guess. Write the sentence you based it on into scoreReasons as: Type: own brand – "<short quote>".
- Own product brand → continue (score, personal line, add).
- Reseller / shop or marketplace of other companies' brands → drop (reason "reseller").
- Service business (salon, spa, café, restaurant, agency, consultant, events, courses) → drop (reason "service").
- Manufacturer / private label / white label / contract manufacturer / co-packer (makes products for other brands) → drop (reason "manufacturer").
- Not clear from the text → do NOT guess: add the lead with status "on_hold" (it still needs a real email; score and personal line may be empty) and scoreReasons starting "TYPE UNCLEAR (waits for the Queue): <what is unclear>". Count these as "type unclear (on hold)", not as dropped.
- Size is NOT a reason to drop: a big own brand is kept (the website server marks big / small and new / running itself, with proof).
- USPTO: a filing that lists goods = own product brand, unless the owner name or email clearly shows a manufacturer / private-label company (e.g. "… Private Label …", "… Contract Manufacturing …") → drop "manufacturer".
- Novada Garša: a farm or producer selling its own products = own brand; a shop selling other producers' goods → drop "reseller".

## Other lines changed on 6 Dec 2026

- HARD RULE: "(no exceptions except TYPE UNCLEAR leads, see COMPANY TYPE)".
- TARGET: "big corporations" removed from the skip list.
- Source 0: "Decide the COMPANY TYPE (rule above) from site.text and site.products, quoting the sentence. Also drop medical / pharma ("not a product brand")." (was: drop reseller/service/salon/big company/medical).
- Source 0 scoreReasons now include: Type: own brand – "<quote>".
- Sources 1 (USPTO) and 2 (Novada Garša): "Apply COMPANY TYPE" added; USPTO scoreReasons include: Type: own brand – goods "<short goods text>".
- upsertLead: for TYPE UNCLEAR leads add "status":"on_hold".
- Change-log line and run entry: "K type unclear (on hold)", droppedReasons reseller / service / manufacturer, "typeUnclear":K.
- finderDone: emails "added, put on hold or dropped".
- Final check: TYPE UNCLEAR leads = email + status on_hold + the TYPE UNCLEAR note.

Everything else (keys, morning safety check, sources, personal-line rules in English and Latvian, end of run) is unchanged from the 4 Dec version.

## Change on 6 Dec 2026, 12:08 – two niches only
- TARGET: only "food & drink" and "cosmetics & personal care"; everything else (candles, supplements, clothing/merch, pet, household…) dropped as "not our niche".
- NICHE GROUP (A5): every added lead gets nicheGroup from proof (USPTO class 003 = cosmetics, 029/030/032/033 = food & drink; Novada categories; lead-finder product names quoted); unclear → on hold "NICHE UNCLEAR".
- USPTO classes now ["003","029","030","032","033"] (004, 005, 025 removed).
- Run log: "niches" counts, droppedReasons "not our niche"; final check includes nicheGroup.
- Clothing/merch personal-line rule removed.
- Lead finder keywords (website code, not deployed yet): food & drink and cosmetics alternating; candles and pet treats removed.

## A6 section as added on 6 Dec 2026 (afternoon)

FACTS A–D (A6 – Rihards' rule 6 Dec 2026; every added lead): try ALL FOUR letters for every lead, from every source you have; never stop at the first fact. Save them in lead field "facts" as a list. A found fact: {"letter":"A|B|C|D","date":"YYYY-MM-DD","source":"<where>","text":"<short fact, with a short quote where possible>"}. A letter with nothing: {"letter":"…","none":true,"sources":"<what you checked>"}. One to three facts per letter at most; never invent. The website server adds its own proven facts separately (newest shop product date, trademark filing, retail chains named on the site, big producer) – don't repeat those.
- A – shelf & competitors (online shops = their own shop + anywhere else they sell): (1) own shop as a shelf – do the labels look like one family or all different; (2) other places they sell named in site.text (Amazon, Etsy, Walmart, Faire, stores); (3) COMPETITORS: GET <BASE>&comp=1 → pool per search word; pick 3–5 OTHER companies with the lead's search word, download and LOOK at their photos, write one A fact comparing the lead's packaging with them, naming the brands. Fewer than 3 others → {"letter":"A","none":true,"sources":"no comparison pool yet"}.
- B – brand image: what the brand says about itself in site.text (story, handmade, ingredients, values, founder). Novada Garša: farm description. USPTO without a website: none.
- C – news & speed: new products/flavours, "just launched", limited/seasonal, events or markets, with a date if shown.
- D – complaints & trust: reviews shown in site.text (one quote, stars if shown), especially about packaging; certifications or label rules (organic, FDA drug facts for sunscreen).

Other lines changed with A6: upsertLead includes nicheGroup and facts; source 0 / USPTO / Novada Garša each say how to fill facts; change-log line adds "facts A/B/C/D found on a/b/c/d leads"; run entry adds "factsFound"; final check requires facts with all four letters.

## A5 section (6 Dec 2026)

TARGET = two niches only: "food & drink" and "cosmetics & personal care"; everything else dropped as "not our niche". NICHE GROUP from proof (USPTO class 003 = cosmetics, 029/030/032/033 = food & drink; Novada Garša categories; lead finder product names); unclear → on hold "NICHE UNCLEAR (waits for the Queue)". USPTO classes ["003","029","030","032","033"]. Run entry adds "niches".

## A7 options 2–3 section (6 Dec 2026, 16:15) – see the live task for the full text

MARKETPLACES & GOOGLE: only for running businesses being added from source 0. Budget check (> $16 → skip). ONE Amazon run (junglee~Amazon-crawler, search https://www.amazon.com/s?k=<brand> or the site.markets.amazon link, 3 items, details on, cap $0.60) and ONE Google run (compass~crawler-google-places, "<brand> <city>", 1 place, 5 reviews, cap $0.40). Proof: Amazon brand/seller name = lead brand (lowercase, no spaces/punctuation) or from their own link; Google website domain = lead's domain exactly. Facts: A = sells on Amazon + best seller rank + monthly sales; D = Amazon stars/reviews/1–2-star share/AI summary quote about packaging; D = Google stars/reviews/one quote. Etsy: no search; A fact only from a link on their own site.

## D5 section – drafted 6 Dec 2026, 21:50, NOT yet in the live task (goes in with the deploy)

LINE REVIEWS (D5 – Rihards 6 Dec 2026): Rihards marks personal lines Good / Generic / Wrong (with an optional note). Before writing any personal line, read lineExamples from the panel data (good: lines he approved; bad: lines he marked Generic or Wrong, with his note) and write like the good ones; never repeat what the bad ones did (same opening, same vague compliment, a product the brand doesn't make, a fact that isn't theirs). Every lead whose lineReviews[angle].verdict is "generic" or "wrong" and whose personalLines[angle] is still that same text: write a NEW line for that angle tonight, following the same rules as every line (angle pattern, only products we can see, stage wording, only what we can see, word cap) – the server blocks the old one until it changes. Lines Rihards edited himself (personalLinesEdited) stay untouched.

## E2 sections – drafted 7 Dec 2026, 13:30, NOT yet in the live task (goes in with the deploy, together with D5)

C – DROPS PER SOURCE (Rihards 7 Dec 2026): in the run entry, next to "droppedReasons", add "droppedBySource": {"Warmerly finder": {<reason>: n, …}, "USPTO": {…}, "Novada Garša": {…}, "Kickstarter": {…}, "Indiegogo": {…}} – the same reasons as droppedReasons, split by the source each dropped company came from (sources with no drops can be left out). The totals must add up to "dropped". The panel shows a "Where leads get lost" table from it.

E – LAWYER-FILED USPTO TEST (Rihards 7 Dec 2026; a test on 20 leads in total, then Rihards decides): in source 1 step c, records WITH an attorneyName are normally dropped ("lawyer-filed"). While fewer than 20 leads in the panel have scoreReasons containing "LAWYER-FILED TEST" (count them in the first GET, any status), take up to 5 such records per night (two niches only, owner is a company, not an individual) and instead of dropping them:
- From TSDR read "Owner Name:" and the mark. Do up to 2 web searches for the brand's own website ("<mark> <owner name>", then "<mark> <goods word>"). Open only pages that came back as WebSearch results (never type an address yourself). The website must clearly belong to the owner or the mark (same brand name on the site, or the owner's name in its footer / about page). Not sure → drop "lawyer-filed – no own site".
- Email: only an address shown on that website (contact page, footer, about page) on the brand's own domain or a plain inbox the site names as its contact. Never the attorney's or correspondent's email, never a guessed address (info@… that is not shown on the site). None shown → drop "lawyer-filed – no email".
- Then handle it exactly like any other USPTO lead (COMPANY TYPE, NICHE GROUP, score – 2 for an own-domain email, facts, personal lines, STAGE WORDING), with scoreReasons starting "LAWYER-FILED TEST · own site <domain> · email from <page>" and the same campaign rules.
- Run log: "lawyerTest": {"tried": n, "added": n, "noSite": n, "noEmail": n}; change-log line adds "lawyer-filed test: added a of t". Once 20 test leads exist, stop trying and keep dropping lawyer-filed records as before.

---
## 12 Dec 2026 – FOUR NICHES + STORE DATABASE SOURCE (Rihards 17:06; applied to the live nightly prompt on deploy day)

F1 – TARGET (replaces the "two niches" TARGET block): independent OWN brands with a physical product in one of FOUR niches
(nicheGroup value in quotes):
- "cosmetics & personal care" – skincare, SPF / sunscreen, body care, hair care, lip care, deodorant, body fragrance, makeup, nail care.
- "beverages" – ready-to-drink, craft drinks, cold brew, coffee and tea brands, botanical / functional drinks, kombucha, sodas, juices, beer, wine, cider, spirits.
- "specialty food & snacks" – specialty food, snacks and pantry goods: sauces, spices, honey, jams, baked goods, chocolate, sweets, oils, jerky, granola.
- "candles & home fragrance" – STRICTLY candles and home fragrance: candles and candle jars, wax melts, diffusers, room sprays, incense (Rihards 12 Dec 17:33: no "wellness / merch drops" unless he decides it explicitly).
Everything else is dropped with reason "not our niche": supplements and vitamins, wellness products, clothing and merch (incl. T-shirts and apparel drops), pet products, household goods – unless Rihards later adds one of them as a separate niche.

F2 – NICHE GROUP from proof: USPTO classes 003 = cosmetics & personal care (unless the goods are home fragrance – room sprays, diffusers, incense → candles & home fragrance); 004 = candles & home fragrance; 029 = specialty food & snacks; 030 = beverages when the goods are coffee, tea, cold brew or drinks, otherwise specialty food & snacks; 032 and 033 = beverages. The USPTO run uses "internationalClasses":["003","004","029","030","032","033"].

F3 – SOURCE 5: STORE DATABASE (Apify "ecommerce_leads~store-leads-14m-e-commerce-leads", tested 12 Dec: 75 of 200 usable, $0.49):
- Budget: skip this source if Apify monthlyUsageUsd > 18 (it runs before the marketplaces check).
- One run a night, 100 stores: POST https://api.apify.com/v2/acts/ecommerce_leads~store-leads-14m-e-commerce-leads/runs?token=<token>&waitForFinish=240&maxItems=100&maxTotalChargeUsd=0.25 with {"platform":"shopify","country":"US","emails":true,"category":"<word>","page":<page>}.
- The word rotates one per night through: skin, sunscreen, hair · beverage, coffee, tea, drink · snack, sauce, chocolate, gourmet · candle, home fragrance – starting where settings.storeDb.next points; page = settings.storeDb.pages[<word>] (start 1, +1 after each run). Save both with a settings action {"storeDb":{"next":<index of the next word>,"pages":{…}}}.
- Before adding, drop: pet stores and anything outside the four niches, clear resellers / dropshippers / mixed goods, emails that are legal@ / noreply / on another company's domain, and stores already in the panel (email or domain).
- Add the rest with ONE POST {"actions":[{"type":"finderAdd","items":[{email, company, website, city, country:"US", search:"<word> · US · store database", source:"Store database", niche:"<nicheGroup>"}…]}]}. The server reads their websites; source 0 scores them on a later night like the Warmerly finder companies.
- In source 0, an item with source "Store database" becomes a lead with id "sd"+domain, source "Store database", stage "running", campaign "EN – running businesses (not in Warmerly yet)", nicheGroup from the item's niche when the site text confirms it.
- Run log: "storeDb": {"word": "<word>", "page": n, "returned": n, "added": n, "usd": X}.

---
## 12 Dec 2026, 21:34 – SOURCE 6 OLD WAITING LEADS (Rihards: option A) – LIVE in the scheduled task
Leads found before facts A–D existed have no angle points. Each night after sources 0–5: (b) leads that already have facts but no points → re-send their facts unchanged (kinds added only where the text clearly fits) so the server counts them; (c) up to 15 old leads without facts: USPTO from TSDR (C "filing" fact, new/running from the record with stageNote), Warmerly finder / store database from Amazon + Google only (no website), Novada Garša like source 2; (d) save only facts, lines, stage(+note), oldResearchAt, scoreReasons + " · researched <date>" – never email, status, campaign, score, niche. Run log "oldLeads". Also: store database items carry "nicheHint" (the server's field name).
