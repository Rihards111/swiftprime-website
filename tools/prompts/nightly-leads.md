# Nightly leads – scheduled task instructions (copy)

Scheduled task: "Swiftprime nightly leads" (trig_01UyUAMWsvds9wUVhaG538Dd), 04:37 Europe/Stockholm daily.
This file is a copy for safekeeping. The live text is in the scheduled task.
Last change: 6 Dec 2026 – A3 company type (own brands only; resellers, services and manufacturers dropped; unclear → on hold "TYPE UNCLEAR" until the Queue exists); big own brands no longer dropped (A2).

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
