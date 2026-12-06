# Swiftprime – system audit

Dec 2, 2026 · @Rihards

## At a glance

The lead-to-reply machine runs by itself today; the Improver is designed but not built, and needs about 8 pieces built first. It should be built after the first 300 contacted, around mid to late January (estimate).

- **Runs today:** lead search (04:37), your approval, cloud sync on the website server (hourly: import, progress, daily split, safety stop, holidays; lead finder weekdays 11:00), website reader (:10/:30/:50), 5 campaigns, reply doorbell + Gmail draft writer (every 10 min), evening safety check (17:53), stats (14:23) and the monthly report (1st of the month).
- **The Improver adds:** a weekly loop. The playbook's diagnosis finds the leak; System part one writes the fix with fixed rules (fact → angle → framework → offer); the subject check limits it to 30 characters; you approve; an A/B test proves it; the winner stays.
- **Biggest gaps:** the 27 items in "Improver – work list" (A/B tracking, facts A–D, new / running on every lead, batch lock and queues, measuring per version, the diagnosis step). Open tracking stays blind until Warmerly's tracking domain works.

## Today: how one lead moves

A lead needs only one act from you before any email, your approval; everything else runs on a schedule (Stockholm time).

1. **Found** (04:37, nightly lead search): new brands from USPTO trademark filings, plus the Warmerly lead-finder waiting list (US online stores, websites read by the website server since 4 Dec). Novada Garša is used up and Kickstarter is offline. Each lead gets a score (2–3) and a personal line; without email + score + line it is dropped. New / running: from proof by the website server (built 5 Dec, not deployed yet).
2. **Approved (you, before 12:37):** panel → Leads to approve.
3. **Imported** (hourly, cloud sync on the website server since 3 Dec – no laptop): email checked with Warmerly's Verify; Safe → imported with its personal example link; Unknown → retried daily up to 3 times; otherwise on hold or bad lead. The lead finder exports up to 20 US companies on weekdays at 11:00. The 12:37 Chrome check is only a second opinion during the test week (3–11 Dec).
4. **Emailed** (Warmerly): email 1, follow-up 1 (with the tracked MILL example link), follow-up 2. Warmerly allows up to 30 campaign emails a day on the mailbox (follow-ups included; 15 allowed on 5 Dec); the daily split shares them half LV / half EN. Starter plan: no monthly cap.
5. **Reply** (doorbell, every 10 minutes since 3 Dec): sorts yes / no / later / stop, saves their words, sets reasons, queues the "why no?" draft and pushes to ntfy. The 17:53 evening check is the safety net and also does prices, brief reminders, concept follow-ups, the "later" check-in and silent → lost. The Gmail draft writer writes each draft within 10 minutes; you press Send.
6. **Yes → you take over:** brief link from the panel → brief form → concepts within 48 h → concept link → price → paid.
7. **Reported (14:23 daily, stats):** alerts at 100 and 300 contacted per campaign; the monthly report on the 1st.

## Data: where it comes from and who uses it

All data lands in the panel; the stats, the monthly report and the Improver only read the panel, and the Improver checks it against Gmail and Warmerly first.

| Data | Comes from | Status | Used for |
| --- | --- | --- | --- |
| Score, source, stage | Nightly lead search | Collected | Targeting split, stage test |
| Personal line | Nightly lead search | Collected | Email 1; line review |
| Facts A–D with source letter | Nightly lead search | **Not built** (only the website today) | System part one, steps 1–2 |
| Email check (Safe / Caution) | Warmerly sync | Collected | List quality |
| Steps sent (1 / 2 / 3 of 3) | Warmerly sync | Collected | Funnel: contacted |
| Bounces, spam test | Warmerly | Read when needed | Reply checklist lines 0–1 |
| Opens | Warmerly | **Not tracked** (paused; check 15 Dec) | Reply checklist lines 2–3 |
| Reply, which email it answered | Reply check | Collected | "Which email works" |
| Their own words (quote) | Reply check | Collected | Ideas, angle choice |
| Why-no reason (1–5) | Reply check | Collected | Reply → interested checklist |
| Later date | Reply check | Collected | Check-in draft |
| Brief answers incl. budget | Brief forms | Collected | Price vs budget |
| Brief / concept / example link opens | Tracked links | Collected | Brief and concept checklists |
| Price quoted / paid | Reply check / you | Collected | Money, price check |
| Your speed | Panel, from link times | Collected | Your-speed check |
| A or B version per lead | Warmerly + panel | **Not built** | Every A/B test |
| Change log | All workers | Collected | "Never judge a step mid-change" |

## How the Improver works (agreed 5 Dec)

The Improver is not built yet; this is the agreed design, start to end. Each part has one owner, so nothing is decided twice. The status of every piece is in "Improver – work list" below.

**1. Nightly run – finds and prepares every lead (owner: nightly run + website server)**

- Finds leads: USPTO trademark filings, Warmerly lead finder (US online shops), Latvian producers (Novada Garša).
- Scores the label: 3 = home-made / basic, 2 = semi-pro, 1 = professional → dropped. Running businesses only from a product photo where the label is visible; startups by their filing and email (no product yet).
- New or running from proof only (website server, no AI): USPTO record · Latvian company register + Novada Garša · shop product dates. A lead without proof is named in the panel, never guessed.
- Facts A–D, each with letter, date and source: A shelf & competitors · B brand image · C news & speed (new product, launch, filing) · D complaints & trust (reviews, registers, large / cautious producer). Nothing found in a source = left empty.
- Angle (1 of 4) from the strongest fact: 1 Money / shelf · 2 Status / brand · 3 Time / speed · 4 Risk / mistakes. Tie → 1, 3, 2, 4 (open point B2: "fit to the offer").
- Big or small producer (open point A2), niche group, first name only from a matching source, personal line written to fit the angle.
- Where the lead goes: angle = the batch's locked angle → "Leads to approve"; other angle → Queue (re-checked after 21 days); no facts → Queue (re-checked every 30 days).

**2. You approve → cloud import (owner: website server)**

- You approve in the panel. The hourly import verifies the email and imports only leads of the locked batch, half with version A and half with version B, and records which one each got.

**3. Sending and replies (owner: Warmerly, doorbell)**

- Warmerly sends the batch template: email 1, follow-up 1, follow-up 2, with each lead's fields filled in.
- Replies: the doorbell sorts them within 10 minutes (yes / no / later / stop + their words); the 17:53 check is the safety net.

**4. Measuring (owner: panel)**

- Per email, per version A/B and per cohort (new / running): sent, answered, yes, no, later, stop, clients, plus bounces, spam placement, opens, reply reasons and your line reviews.

**5. Diagnosis – once a week (owner: Improver)**

- Data check: 5 random leads, panel vs Gmail and Warmerly; any mismatch stops it.
- Find the leak: the funnel step furthest below its target (replied 4% of contacted, interested 30% of replies, brief 50% of interested, concept 90% of briefs, paid 30% of concepts). Too few leads = "too early", no change.
- Checks in order, stop at the first that fails: 0 list quality (bounce over 2%) · 1 spam · 2 opens · 3 opened but no reply · 4 personal line accuracy · 5 targeting · 6 which email. If the cause is not the email (spam, targeting, brief form, speed), the fix is that, not new text.
- Writes "which email + why" into the panel.

**6. Writing version B (owner: Improver, System part one rules)**

- One batch = one language + one cohort + one angle (+ size for angle 4) (open point B1).
- Framework from the angle, offer from the framework; proof matches the niche, otherwise portfolio only.
- Personal line kept for #3 BAB and #4 Value-First, cleared for all others.
- Intro line (System part one wording) right before the offer, never sentence 1.
- Wording by cohort: never as if a startup's product already exists; claims only about what is visible.
- One template per batch: email 1 + follow-up 1 + follow-up 2; per lead only the lead fields. A and B differ in one tested part.
- Self-check in code: 50–70 words (45–55 Direct Question) with the fields filled in, subject 30 characters or fewer (counted in code; FLAG goes to you), no forbidden mix, personal line on/off, cohort wording.

**7. You decide (owner: you)**

- In the panel's Improvements section: old and new side by side with the data behind it. Go, or say what to change; it rewrites until Go.

**8. A/B test → winner stays → repeat**

- About 100 sent per version at the same time (about one month per round at 30 emails a day), judged on replies, positive replies and "stop"s. The winner stays; then the next leak, one change at a time.

**What the Improver never does:** search for leads, score or drop them, guess facts, send email, or change Warmerly on its own.

## Progress plan

Each phase starts on a trigger in the data, not on a date; the dates are estimates from the mailbox limit (Warmerly allows up to 30 campaign emails a day, follow-ups included). The pieces to build are listed in "Improver – work list".

| Phase | Trigger | What happens | Estimate |
| --- | --- | --- | --- |
| 1. Collect | Now | Campaigns send, replies are sorted, all data lands in the panel. No changes to emails. | Dec |
| 2. Early warning | 100 contacted in a campaign | Stats sends an alarm only if replies are near zero (run a spam test) or clearly great. | Mid–late Dec |
| 3. Build | Before 300 contacted | Build the missing pieces (audit section): A/B tracking, facts A–D, angle queues, subject check, Improvements section in the panel. | Late Dec – Jan |
| 4. First verdict | 300 contacted in a campaign | Stats verdict: reply rate vs 4%, message vs targeting split, top "no" reasons, stage test. | Mid–late Jan |
| 5. Improver live | Verdict + build done | First diagnosis; first version B written by System part one; you approve. | Late Jan |
| 6. First test | \~100 sent per version | A vs B judged; winner stays; table row scores. | Feb |
| 7. Repeat | Every finished test | Next leak, next single change. Stage test result when two stages reach 300 each. | Monthly |

The monthly report on the 1st shows where you are in this table.

## Audit

The collect-and-sort part is solid; 9 pieces must be built before the Improver can run without guessing.

**Solid today**

- One place for all data (the panel); stats, report and Improver all count the same way.
- Replies sorted the same way every time, with the lead's own words saved.
- Drafts only, never sent by a worker; clean links through the Gmail script.
- Legal footer, "stop" handling, privacy policy in EN and LV.
- Test data removed; change log records every change.

**Must be built before the Improver is live**

| # | Piece | Why it is needed |
| --- | --- | --- |
| 1 | A/B version tracking (which lead got A or B) | Without it no test can be judged |
| 2 | Fact collection A → B → C → D in the nightly run, saved with letter and date | System part one starts from facts |
| 3 | Angle per lead, batch lock, queues, 21-day and 30-day re-checks | Keeps batches single-angle and facts current |
| 4 | Subject check with code counting and FLAG handling | Enforces the 30-character rule |
| 5 | Panel section "Improvements" (old vs new, Approve / Reject) | Your approval step |
| 6 | Line review buttons (Good / Generic / Wrong product) | Check 4 of the reply checklist |
| 7 | Version B through a lead field (decided 3 Dec), so Warmerly's own "winner takes over" is never used | Otherwise Warmerly may switch versions before 100 |
| 8 | Remove the playbook's old "Idea bank" and "Writing and checks" | Only one writing method |
| 9 | Reply doorbell (Gmail script + Claude API) – built 3 Dec | Drafts within \~10 min instead of at 17:53 |

**Risks**

- **Opens not tracked:** reply checklist lines 2–3 stay "can't tell" until Warmerly's custom tracking domains return.
- **Volume:** one mailbox, shared by all campaigns; tests take weeks, not days.
- **Facts A, C, D for new brands:** many pre-launch brands have nothing yet, so more leads will wait under the 30-day rule.
- **Latvian consent:** 34 of 41 LV leads use personal-style addresses; the DVI answer is pending.
- Christmas pause on 18 Dec: the holiday retry is built but not live – it must be deployed before 18 Dec, or one Warmerly error that morning means the campaigns don't pause.

## Decisions still open

Rihards decided four points on 3 Dec 2026; two are still open, and neither blocks today's sending.

**Decided 3 Dec 2026**

- **Reply doorbell:** built and live. A Gmail script sorts each reply within 10 minutes with Sonnet 5.5; notifications go to ntfy, not email. The 17:53 evening check is the safety net: it handles only replies that are 30+ minutes old and still unhandled, and claims each one first.
- **Version B into Warmerly:** Warmerly's own versions are not used, because the version with the most replies takes over on its own. The tested part (opener or subject) sits in a lead field, like the personal line. Step 1 gets that field once, with Rihards' OK. The Improver writes version B into the panel; Rihards presses Go or says what to change, and it rewrites until Go. After Go, the cloud import gives half the new leads A and half B and records which one each got.
- **Length:** the greeting counts toward the 50–70 words (45–55 for the Direct Question); sign-off, footer and P.S. do not.
- **Build order:** 1. A/B through the lead field, with tracking per version · 2. facts A → B → C → D with letter and date, plus the 30-day and 21-day re-checks · 3. subject check in code with FLAG · 4. the "Improvements" section in the panel; the playbook's old sections are removed only at go-live · 5. line review buttons.
- **Product photo is a must (decided 5 Dec):** a lead can only be qualified (scored) from a product photo where the label can be seen. A logo, banner, lifestyle shot or unlabelled product doesn't count. Today such leads get score 2 "labels not visible" as a placeholder; that ends with the clean-up: the website reader learns to pick real product photos (more product pages, single-product shots, also on non-Shopify shops). Still to decide: what happens to a lead that still has no usable product photo (drop or hold).
- **Photo rule is for running businesses only (decided 5 Dec):** a startup before launch (e.g. a USPTO filing) has no product yet, so it qualifies by its filing and email, without a photo.
- **Who does what – nightly vs. Improver (decided 5 Dec):** the nightly run owns score, facts A–D (with letter and date), angle and stage (new / running). The Improver does no searching and no scoring or dropping: it reads those and only chooses framework → offer → personal line on/off → writes.
- **Personal line (decided 5 Dec):** the nightly run always writes it. The Improver keeps it when the batch framework needs it (#3 BAB, #4 Value-First) and clears the field otherwise. The Warmerly email of a "no personal line" batch has no `{{personal_line}}` in it, so a cleared field leaves no gap.
- **Cohort new / running – proof only, no guessing (decided 5 Dec, 17:08; replaces the Wayback rule):** every lead gets new or running from a recorded date, never from a guess. **USPTO:** the trademark record. Filed "intent to use" with no statement of use = not selling yet → **new**; a first-use date under 12 months ago → **new**; 12 months or more → **running**. **Latvian companies** (Novada Garša, LV emails – all already selling): the public company register date. Registered under 12 months ago → **new**, 12 months or more → **running**. **Warmerly lead finder** (US online shops – all already selling): the oldest product publish date in the shop (Shopify / WooCommerce), otherwise the US state company register date. Under 12 months → **new**, 12 months or more → **running**. Any product or proof older than 12 months = running. The website server checks this for every lead (no AI) and stores the stage, the proof (e.g. "USPTO: intent to use, filed 25 Jul 2026") and the check date. A lead it cannot match to a record is named in the panel, never guessed. Wayback website age is not used to decide. Still open: which Warmerly campaign gets which cohort, and the counter in the panel (new X/100 · running X/100).
- **Every change is saved to GitHub at once (decided 5 Dec):** after each code change it is pushed to the GitHub branch "waiting", so nothing is lost if a chat session ends. That branch is never built (Netlify, checked 5 Dec: only main is deployed; previews only for pull requests, and none are opened). Deploy day = merge "waiting" into main, only with Rihards' OK (15 credits).
- **Saved in the same reply (decided 5 Dec, 17:26):** every decision goes into this doc in the same reply where Rihards makes it, and every reply that changes something ends with one line "Saved: …". Code changes go to GitHub "waiting" at the same time.
- **Queue (decided 5 Dec):** when the nightly run finds a lead whose angle isn't the batch's locked angle, or a lead with no facts, it goes straight into a Queue section in the panel, not into "Leads to approve". Angle waiting → re-check after 21 days; no facts → re-check every 30 days (the nightly run redoes the facts). The import takes only leads of the locked batch angle.
- **What the Improver writes (decided 5 Dec):** per batch, one template (email 1 + follow-up 1 + follow-up 2) = version B, sent to Rihards for Go. Per lead, only the lead fields (personal line if on, and any per-lead fact line). A and B differ in one tested part; half the leads get each. Word count (50–70 / 45–55) is checked on each lead's email with its fields filled in.
- **Intro line (decided 5 Dec):** the wording agreed in System part one is used; the live emails change to it only with Rihards' OK.

**Still open**

- [ ] **Follow-ups:** System part one writes email 1. When the diagnosis points at follow-up 1 or 2, does the same system write that email too?
- [ ] **DVI question:** sent? The answer decides the 34 Latvian leads with personal-style addresses.
- [x] **Cohort check for USPTO leads (from the 5 Dec samples):** Wayback marked all 14 checked sites "running", even USPTO "early brands" (Klar & Co site since 2021). Proposal: USPTO leads use the trademark filing basis (TSDR): intent-to-use = new, a first-use date over 12 months ago = running; Wayback for all other leads. Example: Bees' Pantry was scored "likely pre-launch", but TSDR shows first use Jan 2024.
- [ ] **Angle tie-break vs. fit:** the tie-break (Money → Time → Status → Risk) puts almost every startup in angle 3, because a filing is always a C fact. Angles 2 and 4 only won in the samples where fit to the offer was judged by hand (Klar & Co, Sunbug). Decide: make "fit to the offer" a written rule, or keep the tie-break as it is.
- [ ] **"Big producer" rule:** "more than 30 products" makes a one-person herbalist (Kerstin's, 81 products) a big producer. Needs a better test (e.g. retail chains / private label / staff size).
- [ ] **Nightly labels can be wrong:** Klar & Co was called an "early brand"; its site says it makes private-label lines for major retail chains.
- [ ] **Old personal lines:** every current personal line ends with "…stand out even more on the shelf" (angle 1 wording), also for startups with no shelf. They must follow the lead's angle.
- [ ] **First names (worker review):** all 6 sample leads had no first name, so every greeting falls back. Proposal: the nightly run fills the first name only from a source tied to that email: the email's own name part (joseph@… → Joseph), the trademark filing's signatory, or the website's About/contact page. No sure match → fallback greeting (EN "Hi there," / LV "Labdien!"), never a guess.
- [ ] **Proof must match the niche (worker review):** MILL coffee is weak proof for a sunscreen brand. Proposal: Social Proof uses a sample piece from the same niche group (food & drink / cosmetics & skin care / other); if none exists, the offer is the portfolio only. Rihards decides whether to make one sample piece per niche group.
- [ ] **Wording by cohort (worker review):** for new / intent-to-use leads never write as if the product already exists or sells ("on a jar" → "how Ferment To Be could look on a label"). For brand facts say only what the site visibly shows ("your site shows…"), never who uses it unless the site says so. Add both to the self-check (step 6).
- [ ] **Score on paper vs. real replies (worker review):** the samples are judged on paper only; the 100 new vs. 100 running test decides what really works.

**Idea for later (3 Dec 2026)**

- **Gated brief form:** the first answer (e.g. product type) decides which questions, examples and wording the client sees next. Start when there are enough filled briefs (about 30 per product type) to see which questions and answers matter, and once targeting is decided. Google Forms can do it with "go to section based on answer"; our own form on swiftprimedesign.com would also show where people quit.

**Next deploy – waiting list** (one deploy, 15 credits, Rihards is asked before it goes out; must be live before 18 Dec)

- [ ] Warmerly retry + Christmas pause retry: every Warmerly request retried up to 3 times; the holiday pause only counts as done when every campaign paused, otherwise retried hourly until 11:00, then the ⛔ push
- [ ] Thank-you draft after a "why no?" answer (approved 4 Dec): once per lead, never after "stop", draft only. EN: "Hi {{firstName}}, / Thank you for taking the time to answer – it really helps me improve. / Rihards" · LV: "Labdien, {{firstName}}! / Paldies, ka veltījāt laiku atbildei – tas man ļoti palīdz uzlaboties. / Rihards" (sign-off and footer added as on every draft)
- [ ] Remove the panel's own "draft ready" push (the Gmail draft writer sends it itself since 4 Dec) so it never comes twice
- [ ] "Talk later" draft when a reply moves the lead to "later" (approved 4 Dec): once per lead, never for stop. EN: "Hi {{firstName}}, / Thanks for letting me know – I'll get back to you around {{date}}. / Rihards" · LV: "Labdien, {{firstName}}! / Paldies, ka atbildējāt – atkal sazināšos ap {{date}}. / Rihards" (LV date like 30.03.2027)
- [ ] "Brief received" draft when a lead becomes "Brief in" (approved 4 Dec): EN: "Hi {{firstName}}, / Thank you – I've got your brief. You'll have 2 concepts within 48 hours. / Rihards" · LV: "Labdien, {{firstName}}! / Paldies – brīfu saņēmu. 48 stundu laikā saņemsiet 2 koncepcijas. / Rihards"
- [ ] "Brief filled" push to the phone: "📋 \<company> filled the brief – make 2 concepts within 48 h"
- [ ] New / running proof check (A1, built 5 Dec)
- [ ] After the deploy: save the three new texts in the panel's reply rules; Rihards updates one line (KIND labels) in the Gmail draft writer; the 17:53 check learns the new drafts; the nightly run stops setting the stage itself
- [ ] Code for all of the above is on GitHub branch "waiting" (commits up to 649eb16); deploy = merge into main with Rihards' OK

## Improver – work list (5 Dec)

The full list of what makes the batches and emails stronger, in the agreed order. Status is kept up to date here. Decisions behind each item are in Decisions above.

**Rihards' final Improver prompt (5 Dec) – what changed after review:** the writing part stays (fact → angle → framework → offer → personal line → intro → 50–70 words → subject ≤ 30 in code). Moved out of the Improver to the nightly run: scoring, dropping, intake checks, facts A–D, angle, stage. Changed: the Improver writes one template per batch (email 1 + follow-up 1 + follow-up 2) plus lead fields, not full emails per lead, so the A/B test stays clean. Removed: the 60 emails/month cap (not a Warmerly limit; Starter = no monthly cap, Warmerly allows up to 30 campaign emails a day on the mailbox; the daily split owns sending limits).

**A. Lead data – decides which batch a lead lands in**

- [ ] A1 New / running from proof only (USPTO record · Latvian register + Novada Garša · shop product dates) – BUILT, on GitHub "waiting", not deployed. Open holes: Klar & Co comes out new (fixed by A3), US shops without public product dates, Mežinieki needs its reg. nr
- [ ] A2 "Big producer" from proof only (decided 6 Dec, 11:02): Latvian company with 10+ employees (latest annual report, official open data) = big; US company = big only when its own site says it sells in retail chains, makes private label or does manufacturing for others. No proof = small. Product count is no longer used. Status: BUILT 6 Dec, on GitHub "waiting" (54fe68c), not deployed. Real data: 25 of 33 Latvian companies have official employee numbers, 1 is big (ZS Kotiņi, 37 employees in 2025); 8 file no annual report (mostly farms) = small. US: Klar & Co comes out big (its site: "Private label for major retail chains").
- [ ] A3 Company type from proof (decided 6 Dec, 11:21 + 11:25): only own product brands get in. Dropped: resellers / shops of other brands, service businesses (salon, agency, spa, consultant) and manufacturers / private label (e.g. Klar & Co) – no separate list, so the system stays simple. Type not clear from the site = Queue, never guessed. The nightly run quotes the sentence it based the type on; USPTO leads without a website = own brand when the filing lists goods. The three signs: own brand (who gets in) · early or established from A1 (which batch) · big or small from A2 (only angle 4: Direct Question vs Social Proof). A and B are two email versions inside one batch, half the leads each. Status: decisions taken, not built

  A3 needs the Queue section in the panel (B3) – that is where "type not clear" leads wait. Until B3 is built they wait as "on hold" with the note "type unclear". Order: nightly run = company type (own brand or not) → score → personal line → panel; then the website server adds early / established (A1) and big / small (A2) with proof.

  Status 6 Dec, 11:32: LIVE in the nightly run (first run 7 Dec 04:37). Copy of the change on GitHub "waiting" (tools/prompts/nightly-leads.md). Big own brands are no longer dropped as "big company".
- [ ] A4 First names (decided 6 Dec, 11:39): a name only with proof – the email address itself (anna@…, anna.smith@… → Anna; checked against a list of 5,190 real first names, so info@, shop@, honey@ or joined names like brookfrank@ give no name), or the owner's name when a US founder filed the trademark in their own name (nightly run, as before). No names from About pages. Never overwrites a name already there. Latvian leads: no change, "Labdien!" (Rihards: correct Latvian grammar would be nice, but Latvian leads will probably be dropped later). No name → the English emails show "Hi there," today (import fills "there"); plain "Hi," would need a small change to the English templates in Warmerly – Rihards to decide. Status: BUILT 6 Dec, GitHub "waiting" (12c51b5), not deployed. Note: leads already imported into Warmerly keep the greeting they were imported with.

  Greeting decided 6 Dec, 11:43: English emails without a proven name say just "Hi,". How: each English lead gets a field "greeting" ("Hi Anna," or "Hi,"); the English templates then start with {{greeting}}. Order: 1) new leads get the field (BUILT, GitHub "waiting" 57fff4b, not deployed); 2) leads already in Warmerly get it too (first check that Warmerly's API can update an existing lead); 3) only then the 9 English templates (3 campaigns × 3 emails) switch – with Rihards' OK that day, since it touches live emails. Until step 3, emails keep "Hi there," for leads without a name.

  Checked 6 Dec, 11:55 in Warmerly's own API docs (warmerly.com/docs): step 1 is NOT possible – updating a lead that is already in a campaign only allows its email address, research link or website summary, not custom fields or the first name. Step 2 is possible – a campaign's emails can be replaced on a running campaign (only removing a step that leads are waiting at is refused). Merge tags have no fallback: a missing field is sent as nothing, so switching the live templates now would give already-loaded leads an email with no greeting. Proposal: keep "Hi there," in the current campaigns; "Hi," starts with the Improver's first batch, whose new template uses {{greeting}} for new leads only. Waiting for Rihards' decision.

  DECIDED 6 Dec, 11:52: current campaigns keep "Hi there," until their leads finish; "Hi," starts with the Improver's first batch template ({{greeting}}, new leads only). Live emails are not touched. A4 done (code built, not deployed).
- [ ] A5 Niche group on every lead (decided 6 Dec, 11:56): 3 groups – food & drink · cosmetics & personal care · other (candles, supplements, clothing, merch, the rest). From proof only: USPTO = the trademark class in the filing; Novada Garša = its product categories; lead finder = the nightly run quoting product names from the shop (a word-matching test sorted several leads wrong, so no guessing from descriptions). Current 157 leads: about half food & drink, a fifth cosmetics. Used for the matching proof (C3), and it means 3 sample pieces: food & drink has MILL, cosmetics and other need one each (C4). PROPOSED, not decided: the niche as part of the batch lock, so each template speaks that niche's language. Drawing: [Whiteboard – how a lead becomes a niched batch](https://claude.ai/artifact/RgKEQMoz8LDQ3crHDCmsuF). Status: not built

  DECIDED 6 Dec, 12:02: niche batches start with food & drink (the biggest group); cosmetics and "other" get the general copy meanwhile. Goal: learn whether tailored copy beats more leads. Samples: food & drink = MILL coffee concept, cosmetics & personal care = Rihards already has a sample, other = general portfolio (no tailored sample) – so C4 is covered for the two big groups. Supply (rough, panel since 26 Nov): about 3–4 new food & drink leads a day → about 4 weeks per 100; faster if the lead finder's keywords are pointed at food & drink. Proposed (waiting for OK): run the test inside food & drink – half general email (A), half food-tailored (B) – so the niche itself is not mixed into the result.

  DECIDED 6 Dec, 12:05 – TWO NICHES ONLY: the search looks only for food & drink and cosmetics & personal care (the best-paying likely clients); "other" is dropped from the search (leads already in Warmerly finish their emails). Two A/B tests side by side, 100 food & drink leads and 100 cosmetics leads: A = the emails sent today, unchanged; B = the version tailored to that niche. No extra samples. Done: nightly run instructions changed (LIVE from 7 Dec 04:37: USPTO classes 003, 029, 030, 032, 033 only; "not our niche" drop; nicheGroup with proof on every lead); lead finder keywords narrowed to the two niches (code, GitHub "waiting", not deployed).
- [ ] A6 Facts A–D saved with letter, date and source on every lead

  DECIDED 6 Dec, 12:18: for every lead the run tries ALL four letters (every source it can reach), saves each as a fact (letter · date · source · short quote) or as "checked – nothing found (sources tried: …)", then picks the strongest fact, which decides the angle (how "strongest" is chosen = B2, open). Reachable for Warmerly online shops today: A partly (chains named on their own site; Amazon / Etsy in A7), B website text, C exact date each product was added to the shop, D reviews shown on their own product pages + big producer (A2); Amazon / Etsy / Google reviews in A7. New brands without a website: no B, C (filing) is the main fact, D empty. Rihards' plan: after these fixes, leads mostly from Warmerly only (Novada Garša / Latvia likely cut). OPEN: 1) define A for online shops as "their own shop + anywhere else they sell"; 2) keep USPTO for new brands, or drop the new-vs-running test (Warmerly gives only running businesses). Status: not built

  DECIDED 6 Dec, 12:20: A for online shops = their own shop + anywhere else they sell. USPTO stays the source of new brands (the new-vs-running test keeps both). PROPOSED (waiting for OK): competitors for the A comparison come from the lead finder itself – 3–5 other brands from the same search word, their stored product photos compared with the lead's, the A fact names them (e.g. "stands out: hand-drawn label, while 4 of 5 other hot sauce brands use plain black-and-white labels"). Needs one code change: the server keeps 5 brands' photos per search word as a comparison pool instead of deleting all photos of dropped companies. Amazon best sellers per category later (A7).

  DECIDED 6 Dec ("Okay to build it") and BUILT: 1) Website server adds proven facts by itself on every check: C = newest shop product with its exact date, or the USPTO filing (intent-to-use = "launch coming"); A = retail chains named on the brand's own site; D = big producer (A2). 2) Comparison pool: the server keeps the photos of the newest 5 companies per lead-finder search word (the other photos of dropped companies are still deleted); the nightly run reads them through the panel. 3) Nightly run (LIVE from 7 Dec 04:37) tries all four letters on every new lead and saves each as a fact (letter · date · source · short quote) or "checked – nothing found (sources)"; A includes the competitor comparison naming 3–5 brands from the same search word. 4) Panel shows the facts under each lead. Code: GitHub "waiting" (1836fdd), not deployed – until the deploy the nightly run writes "no comparison pool yet" for the comparison. Prompt copy: tools/prompts/nightly-leads.md (da8763a). Still open: how the strongest fact is picked (B2).
- [ ] A7 Fact sources the cloud can reach (bigger website reader, official APIs, Apify) – LAST, after everything else for the Improver

  6 Dec: options shown to Rihards (no decision yet): 1) bigger website reader – the server also reads the About / Our story page and a reviews page (free, code only; helps B and D); 2) marketplaces – Amazon / Etsy / Walmart listings and their reviews (A and D) through Apify (paid; price per run to be checked before building; shares the $19 a month with USPTO) or Etsy's own free API (Rihards creates the key); 3) Google reviews through Google's Places API (Rihards creates the key; cost to be checked). Planned order was: A7 last.

  DECIDED 6 Dec, 12:31: option 1 (bigger website reader) now; options 2 and 3 (marketplaces, Google reviews) stay last – after the first A/B test shows which facts win replies. BUILT: the website server also reads the About / Our story page (B), a reviews page and the star rating + one review from a product page (D), and notes what it looked for and did not find; photos are still read first. Code: GitHub "waiting" (41803d5), not deployed. Nightly run told to use these fields (LIVE from 7 Dec; they only appear after the deploy). Not known yet: how many shops show their rating in the page (some review apps load only in the browser) – the first week after the deploy shows it.

  WHERE EACH ANGLE GETS ITS INPUT (6 Dec, after option 1):
  - Angle 1 Money / shelf (fact A). Running: own shop photos (one label family or not), other places they sell named on their site, retail chains on their own site (server), comparison with 3–5 brands from the same search word (photo pool). New (USPTO): usually nothing – no shop yet.
  - Angle 2 Status / brand (fact B). Running: About / Our story page (new) + homepage text. New: nothing without a website (their brand story is on Instagram / TikTok – not reachable).
  - Angle 3 Time / speed (fact C). Running: exact date the newest product was added (server, Shopify / WordPress shops) + "new / limited / seasonal" on the site. New: trademark filing date and "intent to use" (server).
  - Angle 4 Risk / mistakes (fact D). Running: star rating + one review (new), reviews page (new), label rules (organic, FDA), big or small (A2 – picks Direct Question or Social Proof). New: label rules from the filing's goods (e.g. sunscreen = FDA Drug Facts); no reviews.
  - Holes left: new brands have no input for angles 1 and 2; Amazon / Etsy / Google reviews only with options 2–3.

  DECIDED 6 Dec, 15:57: options 2–3 (Amazon, Etsy, Google reviews) are brought forward – they make angles 1 and 4 strong for running businesses. (They do not help angle 2, and new brands that do not sell yet have no shelf or reviews anywhere.) Checked 6 Dec: Apify has ready tools for Amazon reviews, Etsy reviews and Google Maps reviews, priced per 1,000 reviews (from well under $1 to several $ depending on the tool); we need about 20 reviews per lead, so cost is small – measured on the first real runs, not guessed. Etsy's own API needs an app approved by Etsy, and Etsy has refused data uses like ours, so Etsy goes through Apify too. Google's own Places API would need a Google Cloud account with a card from Rihards; Apify avoids a new key. PROPOSED PLAN (waiting for OK): 1) website reader collects links on the brand's own site to its Amazon store, Etsy shop or Google listing (free; strongest proof it is the same brand); 2) test 2–3 Apify tools on 5–10 real leads (cost: cents) and pick the one that returns correct data; 3) nightly run: link found → use it; no link → search by brand name and accept only with proof (brand name on the listing + a product that is also on their site; Google: the listing's website = their domain), else "checked – nothing found"; a nightly cap so Apify stays under budget; cost written in the run log. Facts: A = sells on Amazon / Etsy, rating, how they look next to the brands beside them; D = star rating, number of reviews, one review quote (packaging complaints first).

  6 Dec, 16:00 – Rihards asked to skip Apify (too few leads for the money). Checked (no decision yet): last 11 runs (26 Nov–6 Dec) added 113 leads = about 10 a run; USPTO 59 (about 5 a night), Warmerly lead finder 29, Novada Garša 25. Apify usage this month $3.66 (about $0.20 a night). USPTO leads are few because of the filters (most filings are filed by lawyers: 62 of 114 dropped on 5 Dec, 23 of 51 on 6 Dec), not because of Apify. The 20-a-day source is the Warmerly lead finder (up to 20 companies each weekday, Warmerly export limit 480 a month) – its leads are lost later in the checks (score 1, niche, type). Without Apify: USPTO = the free official daily USPTO file (needs a free USPTO API key Rihards creates; same leads, no cost); Google reviews = Google's own Places API (free monthly allowance; Rihards' Google Cloud account with a card); Amazon = official API needs an Amazon affiliate account with 10 sales in the last 30 days – not possible; Etsy = Etsy refuses uses like ours. Amazon and Etsy only through a paid scraper (pay per result, cents) or not at all.

  DECIDED 6 Dec, 16:04: keep Apify for now for Amazon and Etsy (and Google), do the 3-step plan. DONE: 1) website reader collects links to their Amazon store / Etsy shop / Google listing from their own pages (GitHub "waiting" 758b86f, not deployed). 2) TESTED on 10 real lead-finder brands (cost $0.43 for all three tools): Amazon (junglee Amazon-crawler) found 2 with exact brand proof – Bold Beautiful Cosmetics (4.1 stars, 58 reviews) and Tallowbourn (4.6 stars, 2,225 reviews, #1 in Handmade Beauty & Personal Care, "4K+ bought in past month"); the other 8 searches returned other brands and the proof rule rejected all of them. Google (compass Google Maps) found 2 with same-domain proof – Naked Mermaid Soapery (5 stars, 16 reviews) and Kerstin's Nature Products (5 stars, 1 review); 7 wrong businesses rejected, 1 near miss rejected (boldbeautifulcosmetic.com vs boldbeautifulcosmetics.com – no guessing). Etsy search (epctex) returned unrelated listings without shop names – not usable; Etsy only through links on their own site. Cost for live use: about 2 cents per added lead (Amazon + Google). 3) Nightly run (LIVE from 7 Dec): one Amazon run + one Google run per night for the running businesses being added, proof rules above, budget stop at $16 of $19, max 25 brands, run log shows amazonFound / googleFound / cost. Expect roughly 2 in 10 leads with an Amazon or Google fact.

**B. Batch rules – make a test mean something**

- [ ] B1 Batch lock = language + cohort + angle (+ size for angle 4)

  DECIDED 6 Dec, 16:27 (Rihards): the angle is the main lock of a batch, because framework, offer and personal line follow from it – one template per batch. Batch = English + niche + cohort (new / running) + angle (+ size for angle 4). Test at most TWO angles per niche + cohort, so nothing gets stuck waiting; leads with other angles wait in the Queue (B3). The A/B winner moves forward. The first round also shows which cohort (new or running) works better. Next round: rather than testing the weaker angles 3rd and 4th in the same niche, take a NEW niche with its two strongest angles – a better bet than staying on the old one. (6 Dec, 16:22: Claude's earlier "option 2 – angle per lead inside one template" was withdrawn: it breaks the fact → angle → framework → offer chain.) OPEN: (1) what A and B are inside a batch now – angle 1 vs angle 2, or today's email vs the niche-tailored email (A5); (2) "two strongest angles" = the two that most leads get (fills fastest) or chosen another way; (3) round size: 2 niches × 2 cohorts × 2 angles = up to 8 batches – at about 10 leads a day, 100 per batch is a long wait (real split seen in the run log after a few nights). Status: not built.

  6 Dec, 16:33 – Rihards' workflow: when the Improver is ready, improve the existing emails by going niche (food & drink, cosmetics) → cohort → fact → angle → framework → offer → personal line on/off, and create the emails. Asked: how many emails give valid A/B data, and how the two strongest angles are picked. Answered with numbers (no decision yet): today only 21 emails have been sent in total (1 reply), so there is no real reply rate yet. Emails needed PER VERSION to prove a difference (usual 95% / 80% test): 2% vs 4% replies = about 1,140; 3% vs 6% = about 750; 2% vs 6% = about 380; 3% vs 9% = about 245. So 100 per version only shows very big differences. With about 10 new leads a day, \~380 per version × 2 versions = \~76 days of leads for one niche + cohort. Proposed way to pick the two angles for round 1 (no reply data exists yet): the angles that most leads in that niche + cohort have a STRONG fact for (counts from the run log + the B2 strength rule); from round 2 on, real replies decide.

  6 Dec, 16:42 – Rihards: A/B runs niche by niche, side by side (food & drink and cosmetics at the same time). Claude: valid as long as INSIDE each niche + cohort the two versions get a random half of the leads in the same days; comparing food vs cosmetics tells which niche replies better (targeting), not which email is better. Sending math (Rihards plans to add a second mailbox): 1 mailbox = 30 emails a day including follow-ups; each lead gets up to 3 emails, so 30 a day = about 10 new leads a day – exactly today's lead supply. A second mailbox only helps when there are more than \~10 new leads a day. One test of \~380 leads per version = \~760 leads ≈ 2,280 emails ≈ 76 days at 30 a day, about 38 days with two mailboxes AND \~20 leads a day. A new mailbox normally needs a few weeks of warm-up before full volume.

  AGREED 6 Dec, 16:49: A/B runs niche by niche, side by side; inside each niche + cohort the two versions get a random half of the leads, sent on the same days. Food vs cosmetics = targeting lesson, not an email test.
- [ ] B2 Decide "fit to the offer" vs. the strict tie-break (today almost every startup lands in angle 3)

  6 Dec, 16:42 – PROPOSED by Rihards: points per angle (0–5 each) from verified facts only; highest wins; offer / business-model fit guard with the override logged; ties 1 → 3 → 2 → 4; all 0 = NO\_FACTS (re-check in 30 days); winner ≠ batch angle → that angle's Queue (21-day re-check). Angle 1: +2 verified A (product / label seen where shelf appeal matters), +1 score 3 or 2, +1 running, +1 multi-SKU / retail competition. Angle 2: +2 verified B (or A) brand positioning, +1 public presence / identity, +1 visible brand mismatch, +1 fits #3 BAB. Angle 3: +2 verified C trigger (launch, new product, filing, recent date), +1 launch momentum (not selling yet / recent date), +1 #4 Value-First fits, +1 fresh dated fact. Angle 4: +2 verified D (or C) risk (label rules, big / complex producer), +1 costly-mistake stage, +1 fits #6 Direct Question or #5 Social Proof (MILL as a sample only), +1 supporting verified C/D. Claude's review: (1) for NEW brands the trademark filing is counted three times (+2 trigger, +1 momentum, +1 fresh date) → angle 3 always gets 4–5 and wins every tie, so new brands never get angle 4 – the same problem B2 was meant to fix; (2) several +1 lines are judgments, not facts ("fits the offer", "public presence", "running") – they give points to angles with no fact; (3) "score 3 or 2" means labels only for the lead finder – for USPTO the score means email type. Proposed fixes: an angle can only score if its own +2 fact exists; one fact counts once; USPTO score not used for angle 1; for new brands decide whether a label-rule fact (D) goes before the filing date (C). Waiting for Rihards.

  6 Dec, 16:49 – PROPOSED by Rihards: separate NEW-BRAND points. Angle 1: +2 verified prototype / early packaging / label asset, +1 score 3/2 on visible early packaging, +1 recorded retail intention, +1 dated verified packaging detail (usually 0–1). Angle 2: +2 verified B or early brand asset (website, brand name / identity, positioning), +1 shaping public identity, +1 visible presentation gap, +1 fits #3 BAB. Angle 3: +2 verified C trigger (recent filing, not selling yet, launch window), +1 actively preparing to launch, +1 #4 Value-First fits, +1 filing / launch date verified. Angle 4: +2 verified D or C concrete risk (strict label / regulatory rule, e.g. OTC / FDA, or costly first-run print mistakes), +1 first-run exposure, +1 fits #6 (only real big brand / factory / chain) or #5 (MILL as sample only), +1 risk grounded in verified input. Picking: verified facts only; all 0 = NO\_FACTS (30-day re-check); offer / business-model fit FIRST (e.g. strict label rule → angle 4 over speed, override logged); ties 1 → 3 → 2 → 4; then route by batch match. Claude's review: the "fit first" step fixes the main problem – new brands now split into angle 3 (filing only) and angle 4 (special label rule), which gives exactly the two angles per cohort Rihards wants. Still to fix: (1) angle 3 counts the filing three times (+2 trigger, +1 preparing, +1 date verified) → every new brand gets 5; (2) angle 2 gives +2 for a brand name – every filing has one, so it needs real B (website text); (3) angle 4 "+2 costly first-run print mistakes" and "+1 first-run exposure" fit every new brand – +2 should need a NAMED special label rule for the product type (beyond normal labels every product has), from an agreed list; (4) the "fits the offer" +1 lines are judgments, not facts. Waiting for Rihards.

  6 Dec, 16:53 – PROPOSED by Rihards: cleaned rubric for all leads with the four fixes (filing counted once; angle 2 needs real B text, never a brand name; angle 4 +2 only for a NAMED special label rule, +1 for verified big producer; no generic "every new business" points). Ties: offer / context fit first, then 1 → 3 → 2 → 4. Claude's review: new brands now work (filing only → angle 3; special label rule → angle 4). New problem for RUNNING businesses: angle 1 gets points every lead has anyway – shop photos (+2), score 2 or 3 (+1; every added lead must have score 2–3), "active selling" (+1; every running lead) and several products (+1) → angle 1 scores 4–5 on almost every running lead and wins every tie, so running leads would almost all get angle 1. The "+1 supporting / verified detail" lines in angles 2–4 are vague and overlap with the +2 fact. Suggested simpler rule: per angle, +2 for its first verified fact, +1 for each further SEPARATE verified fact of that letter, max 5; points only for things not every lead has (shop photos, score and running count for nobody). Waiting for Rihards.

  6 Dec, 16:55 – PROPOSED by Rihards (revised rubric, running + new): no points for being running or for passing score 2–3; angle 1 +2 verified labels / packaging in shelf or listing context, +1 score 3 when label appeal is the issue, +1 D shelf / listing competition, +1 direct storefront selling; angle 2 +2 real About / story text, +1 visible brand-consistency gap, +1 actively building identity, +1 trust signals; angle 3 +2 time trigger counted once, +1 separate stated deadline, +1 recent activity / product addition, +1 near-term window tied to a date; angle 4 +2 named special rule, +1 negative / mixed review themes, +1 true big scale, +1 active compliance / recall / reformulation risk. Its own soap-shop example: angle 1 = 4, angles 2 and 3 = 2, angle 4 = 0. Claude's review: (1) angle 1 still wins almost every running lead – every lead-finder lead has label photos (+2), score 3 means exactly home-made labels (+1), and most shops have several products (+1); (2) angle 3 can still count one fact twice ("new product in November" is the +2 trigger AND the +1 "recent product addition"); (3) four lines are judgment, not countable facts ("actively building identity", "trust signals", "near-term window", "storefront where presentation drives conversion") – the nightly run will score them differently night to night. Idea for running batches: test angles on the SAME leads – leads that have facts for both angles (e.g. 1 and 3) are split at random, half get the angle-1 email, half the angle-3 email – a cleaner angle test than waiting for leads whose top angle is 3. Waiting for Rihards.

  6 Dec, 16:57 – PROPOSED by Rihards (strict fact-only rubric + test-slot routing): every line = a countable fact; for running batches decide the 2 test angles up front and split qualifying leads by alternating; a lead whose top angle is outside the test goes to its angle Queue (21-day re-check); organic top-score routing stays the default otherwise. Claude's review – close, five fixes: (1) the letters don't match our A–D (A = shelf & competitors, B = brand image, C = news & speed, D = complaints & trust): "storefront" is put under B and "several products" under D; (2) baseline points are back – every lead-finder lead has A photos and a storefront, so angle 1 +1 storefront and angle 2 +1 "A present alongside B" go to everyone; (3) new brands: the filing date gives angle 3 +2 (filing) and +1 (cohort new comes from the same date) – counted twice; (4) angle 4 +2 lists "food / cosmetic label rule" and "filing requirement" without the agreed "beyond the normal labels every product has" – every food brand would get +2 for nutrition facts; use the agreed special-rule list; (5) it mentions a "60 emails/month mailbox cap" – wrong, removed on 5 Dec (Warmerly: 30 emails a day per mailbox). Routing: test-slot split is good; it must only use leads that have a verified fact for BOTH test angles, or one half gets an email without a fact. Claude offered to write the final version with these fixes for approval.

  FINAL B2 PROPOSAL (Claude, 6 Dec 17:05, Rihards' structure + the 5 fixes) – WAITING FOR APPROVAL, nothing built:
  - **Counting (same for every angle):** each angle has its own letter – angle 1 = A (shelf & competitors), angle 2 = B (brand image), angle 3 = C (news & speed), angle 4 = D (complaints & trust, risk facts only). No qualifying fact = 0 points. First qualifying fact = 2 points; each further SEPARATE qualifying fact = +1; max 5. Separate = a different source (page, listing, record) or a different event / date – one About page or one filing is always one fact.
  - **Never counts (every lead has it):** having shop photos, having a storefront, score 2 or 3, being new or running, a brand / trademark name, having several products, "fits the offer".
  - **Angle 1 counts (A):** labels across their products are visibly not one family (from the photos, described); competitor comparison naming 3–5 brands; sells in another named place (Amazon, Etsy, Walmart, Faire, a store); Amazon best-seller rank; retail chains named on their own site.
  - **Angle 2 counts (B):** About / Our story / founder / mission text, quoted; a press mention, award or certification shown on their site (each a separate fact).
  - **Angle 3 counts (C):** a dated event from the last 12 months or upcoming: newest product added (date), trademark filing, a launch date they state, a dated limited / seasonal product, a dated market or event. Older than 12 months = no points.
  - **Angle 4 counts (D, risk only):** a special label rule from the agreed list (OTC Drug Facts: sunscreen, acne, anti-dandruff, antiperspirant; alcohol label approval TTB: beer, wine, spirits – Rihards may add more; normal nutrition facts / ingredient lists never count); a complaint or negative / mixed review (packaging, leaking, broken, label first); proven big producer (A2); a recall or reformulation on record. Good ratings alone = no points (used only when writing).
  - **Picking:** all four 0 → NO\_FACTS, re-check in 30 days. Highest score wins. Written override (logged): a proven big producer / chain manufacturer never gets the angle-3 48-hour concept offer → next angle. Ties: if angles 3 and 4 tie and the D fact is a special label rule → angle 4; otherwise 1 → 3 → 2 → 4.
  - **Routing:** winner = the batch's angle → that batch; otherwise its angle Queue (21-day re-check).
  - **Two-angle test (B1):** running batches – the two test angles are chosen up front; a lead joins the test only if it has at least 2 points in BOTH test angles; joining leads alternate (A half / B half) on the same days. New brands – they split by themselves (filing only → angle 3, special label rule → angle 4); this compares different products, so it is a guide, not a pure test.
  - **Sending:** 30 emails a day per mailbox (no monthly cap).

  APPROVED AND LOCKED 6 Dec, 17:04 (Rihards) with three wording fixes: (1) "first fact = 2 points" applies to EACH angle's own first qualifying fact – the soap shop scores angle 1 = 2, angle 2 = 2, angle 3 = 2, angle 4 = 0; winner angle 1, joins a "1 vs 3" test; (2) examples always show scores (2 / 2 / 2 / 0) apart from the winner (angle number); (3) tie between angles 3 and 4 WITHOUT a special label rule → the standard order 1 → 3 → 2 → 4, so angle 3 wins. Build starts now.

  BUILT 6 Dec, 17:15: (1) website server counts the points itself, no AI judgment – netlify/functions/lib/angles.mjs; recounted every time facts arrive (nightly run) or the server check adds its own facts; saved on the lead as angleScores, angle, angleWhy (and angleOverride / angleNoFacts); 8 tests pass (soap shop 2/2/2/0 → angle 1; new sunscreen 0/0/2/2 + special rule → angle 4; tie 3/4 without rule → 3; baseline only → NO\_FACTS; same Amazon listing counted once, max 5; product older than 12 months = 0; big producer skips angle 3; tie 2/3 → 3). GitHub "waiting" 6f2e179, not deployed. (2) Nightly run (LIVE from 7 Dec) writes a "kind" on every fact from the fixed list and never picks the angle; the server's own facts carry kinds too. (3) Panel shows "Angle: \<n> (points 1:x · 2:x · 3:x · 4:x – why)" under each lead. Until the deploy, the points are not counted yet (the facts with kinds are already saved and get counted on the first check after the deploy).
- [ ] B3 Leads go to the Queue section when their angle does not match the batch or they have no facts

  6 Dec, 17:10 – B3 started. Already decided (5–6 Dec): Queue section in the panel; angle ≠ open batch → Queue, re-check after 21 days; NO\_FACTS → Queue, re-check every 30 days; TYPE / NICHE UNCLEAR leads wait there (today "on hold"). PROPOSED (waiting for Rihards): (1) open batches are set by Rihards in the panel – niche + cohort + the two test angles (this is the B1 batch lock in code); (2) a new lead goes to "Leads to approve" only if it fits an open batch (for the two-angle test: 2+ points in BOTH test angles); otherwise Queue with the reason shown: "waiting for an angle-X batch", "NO\_FACTS" or "type / niche unclear – your decision"; (3) a queued lead moves to "Leads to approve" the same day a batch that fits it opens; (4) the re-check (day 21 / day 30) = the website server reads the lead's website again, refreshes its own facts and recounts the points (free); the nightly run's photo / review facts are kept; (5) while NO batch is open, everything works as today (nothing goes to the Queue), so nothing changes before the Improver's first batch; only NEW leads are routed – leads already in Warmerly or further on are not touched; (6) open question: maximum wait in the Queue (e.g. 90 days, then "Re-contact later").

  DECIDED 6 Dec, 17:13 (Rihards): maximum 90 days in the Queue, then the lead moves to "Re-contact later". Rihards asked what "opening a batch" means – explained (proposal): a Batches box in the panel; to open one, pick niche, cohort and the two test angles (the box shows how many leads each angle has, so the two biggest are easy to pick) and the target size per half; once open it shows per half: leads waiting to approve, approved, sent, replies, progress to the target; buttons Pause and Close (close = no new leads; leads already sent finish). Opening routes the leads only; sending starts when the Improver has written that batch's email (a Warmerly campaign per half).

**C. Email rules – how good each email reads**

- [ ] C1 Personal lines follow the lead's angle (today all say "…on the shelf")
- [ ] C2 The Improver clears the personal line when the framework does not use it
- [ ] C3 Proof matches the niche (same-niche sample, otherwise portfolio only)
- [ ] C4 Rihards decides whether to make one sample piece per niche group (cosmetics first)
- [ ] C5 Wording by cohort: never write as if a startup's product already exists or sells
- [ ] C6 Claims only about what is visible ("your site shows…")
- [ ] C7 Intro line in the System part one wording in the live emails
- [ ] C8 Self-check in code: words, subject ≤ 30, no forbidden mix, personal line, cohort wording
- [ ] C9 One template per batch for email 1 + follow-ups 1–2; decide whether System part one also writes the follow-ups

**D. Measuring – what the Improver needs to improve the emails**

- [ ] D1 Numbers per email split by version A/B and by cohort (needs the A/B field and the stage on every lead)
- [ ] D2 Bounce rate per batch connected to the diagnosis (check 0)
- [ ] D3 Spam placement score and the DNS "warn" checked (check 1)
- [ ] D4 Open tracking on – tracking domain verified (checks 2–3)
- [ ] D5 Line review buttons – Rihards marks wrong personal lines (check 4)
- [ ] D6 Reply reasons counted per batch (check 5: wrong leads vs. wrong email)
- [ ] D7 One diagnosis step that runs checks 0–6 in order and writes "which email + why" into the panel – the Improver's input

**E. The test**

- [ ] E1 100 new vs. 100 running, then the A/B versions (about one month per round at 30 emails a day)
- [ ] E2 More leads per day: find out why most of the lead finder's up to 20 companies a weekday get dropped (score 1, niche, type, site down…) and fix what can be fixed – leads, not mailboxes, are the limit (10 leads a day ≈ 30 emails a day = one mailbox). Added 6 Dec, 16:49 (Rihards)

The per-email table with sent / answered / yes / no / later / stop and a verdict already exists in the panel; D1–D7 connect it to the diagnosis.

**Other things found in the 5 Dec audit (not decided yet – for the clean-up after the test week)**

- Holidays are handled in 4 places (server 06:00, 12:41 Chrome worker, 08:35 and 19:13 reminders); the server should be the only one.
- Stale reminders: 08:35 "laptop on for 12:37", 19:13 "laptop at 12:41", and the Warmerly checks of 4 Dec and 8 Dec still assume the Free plan.
- The 12:37 test-week check compares nothing (it looks for cloud verdicts that only appear after a final verdict).
- Three fields for one result: verify / wmVerdict / verifyCheck.
- Two push channels: ntfy (server) and the Claude app (scheduled tasks); proposal: all alerts through ntfy.
- Reply texts live in two places: the 17:53 prompt and the panel's reply rules.
- "approved" means two things: 104 of 110 approved leads are already in Warmerly; proposal: a status "in Warmerly".
- Kickstarter / Indiegogo are dead sources; old code paths (CSV export, push to Warmerly, old finder add, panel inbox tool) can go.
- Live emails break System part one limits: US email 1 about 86 words, follow-up 2 subjects 42–45 characters, intro line worded differently.
- Score meaning differs by source (USPTO = email type, lead finder / Novada = labels); 5 leads with score 1 sit in the panel.
- Website reader picks logos or unlabelled photos on non-Shopify shops (11 of 13 score-2 leads on 5 Dec).
- Brief form scripts' code has never been seen.
- Still to test: doorbell steps yes / later / stop from the test address, then delete the test lead test-doorbell-2 (ask first); first real Safe import; real holidays on 18 Dec.

**Sample emails from real leads (5 Dec, rated good by Rihards and his worker)** – reference for the Improver. Intro line = System part one wording. Worker's fixes still to apply: first names, proof per niche (Sunbug), "could look on a label" for startups, "your site shows…" for DMglamour.

- Running · LV · angle 1 · #1 PAS · Sabiles Sidrs · subject "Jūsu sidrs plauktā" · 59 words: "Labdien! Redzēju, ka Sabiles un Gardener's sidri ir nopērkami lielajos tirdzniecības tīklos. Veikala plauktā pircējs izvēlas dažās sekundēs, un pat lielisks produkts var palikt nepamanīts, ja etiķeti nenolasa ātri. Esmu Rihards, dizainers, kas veido etiķetes un iepakojumus maziem ražotājiem. Varu bez maksas sagatavot 3 punktu plaukta mini-auditu vienai pudelei: ko pircējs ierauga pirmo, otro un trešo. Vai tas noderētu?"
- Running · EN · angle 2 · #3 BAB · DMglamour · subject "Before and after" · 68 words: "Hi {{firstName}}, Your Diamond Top Coat and 5in1 Rhinestone Gel are made for nail artists who work on clients every day. Before: pros choose DM once they've tried the gels. After: they recognise it as a pro brand at first glance, before they've tried anything. I'm Rihards, a designer who makes labels and packaging for small producers. Can I send you a few before/after examples from small producers?"
- Running · EN · angle 3 · #4 Value-First · Kerstin's Nature Products · subject "2 label ideas in 48h" · 63 words: "Hi {{firstName}}, I saw the new Wild Lettuce capsules you added in October. With over 80 remedies, every new product also needs its own label, and that step can slow a launch down. I'm Rihards, a designer who makes labels and packaging for small producers. I can make 2 initial label concepts for the capsules within 48 hours, with no obligation. Should I?"
- Running · EN · angle 4 big · #6 Direct Question · Klar & Co · subject "Quick question" · 53 words: "Hi {{firstName}}, I saw Klar & Co filed the DERMAÉON skin care trademark this summer, and that you develop private label lines for major retail chains. I'm Rihards, a label designer. When a new line or retail program starts, who handles the label and packaging design: your own team or an outside agency?"
- New · EN · angle 3 · #4 Value-First · Ferment To Be · subject "Labels before launch" · 70 words: "Hi {{firstName}}, I saw you filed the Ferment To Be trademark for fermented vegetables in July. Before the first jar reaches a shelf, the label is often one of the last things ready. I'm Rihards, a designer who makes labels and packaging for small producers. I can make 2 initial label concepts within 48 hours, with no obligation, so you see Ferment To Be on a jar early. Shall I?"
- New · EN · angle 4 small · #5 Social Proof · Sunbug · subject "Sunbug's first label" · 67 words: "Hi {{firstName}}, I saw you filed the Sunbug trademark for sunscreen in July. In the US, sunscreen is an over-the-counter drug, so its label needs an FDA Drug Facts panel, and a mistake means a costly reprint. I'm Rihards, a designer who makes labels and packaging for small producers. I can share a concept piece I made for MILL Coffee & Roasters and my portfolio. Want them?"
- Not filled with reachable facts: running angle 4 small (no D facts – reviews are on Amazon / Etsy) and new angle 2 (startup brand facts are on Instagram / TikTok).

## Change log

Every change, addition and decision to the system is recorded here, newest first; this doc is the source of truth when the Improver is built.

| Date | What changed | Why / effect |
| --- | --- | --- |
| 6 Dec | B2 angle points approved and locked (17:04) and built: server counts facts per letter (first 2, each separate +1, max 5), ties 1-3-2-4 with the special-label 3/4 rule, big-producer override, NO\_FACTS; nightly run writes fact kinds (live 7 Dec); panel shows points; code not deployed (6f2e179). Also: B1 angle = main batch lock, max two angles per niche + cohort; A/B side by side per niche; E2 added (more leads per day) | Rihards: the angle must come from countable facts only, no double counting, no night-to-night drift; two-angle tests must not starve |
| 6 Dec | A7 options 2–3 built: reader collects Amazon / Etsy / Google links (not deployed); Apify tools tested on 10 real leads ($0.43): Amazon 2 found, Google 2 found, 0 wrong after proof rules, Etsy search unusable; nightly run does Amazon + Google with proof rules and a budget stop (live 7 Dec) | Rihards: keep Apify for now so the fact sequence is complete; strong facts for angles 1 and 4 |
| 6 Dec | A7 options 2–3 (Amazon, Etsy, Google reviews) brought forward; prices and access checked; 3-step plan proposed (links from their site → test Apify tools on real leads → nightly run with proof rules and a cap). Nothing built | Rihards: facts must be strong; marketplaces and Google make angles 1 and 4 strong for running businesses |
| 6 Dec | A7 option 1 built: website server also reads About / Our story page, reviews page, star rating + one review from a product page (GitHub waiting 41803d5, not deployed); nightly run uses them for B and D (live 7 Dec). Map of where each angle gets its input added under A7. Options 2–3 stay last | Rihards chose option 1: free, helps B and D for every lead; paid sources only once the test shows which facts win |
| 6 Dec | A6 built: server facts (newest product date / USPTO filing, chains on own site, big producer), comparison pool of 5 brands' photos per search word, panel shows facts (GitHub waiting 1836fdd, not deployed); nightly run collects all four letters with "checked – nothing found" and the competitor comparison (live 7 Dec) | Rihards: every lead needs as many of the four facts as possible so the strongest can be chosen; competitors judged by their packaging photos |
| 6 Dec | Two niches only: nightly run (live 7 Dec) searches USPTO classes 003 + 029/030/032/033, drops "not our niche", sets nicheGroup with proof; lead finder keywords food & drink + cosmetics (code, not deployed). Tests: A = today's emails, B = niche-tailored, 100 per niche | Rihards: food & drink and cosmetics are where the best-paying clients are; no more samples to make; simpler system |
| 6 Dec | A5 decided: 3 niche groups from proof (trademark class, Novada categories, shop products). 3 sample pieces needed. Niche in the batch lock proposed. Whiteboard drawn: how a lead becomes a niched batch | Matching proof per niche and niche-specific wording make the copy stronger; a word-matching test misfiled leads, so the group comes from proof |
| 6 Dec | Checked Warmerly API docs for the "Hi," switch: loaded leads can't get new fields (only email / research link / website summary can be changed); emails of a running campaign can be replaced; no merge-tag fallback | Switching live templates now would send loaded leads an email with no greeting. Proposal: "Hi," starts with the Improver's first batch template |
| 6 Dec | A4 greeting: "Hi," without a proven name (decided). Import now sends a "greeting" field for English leads (NOT deployed, GitHub "waiting" 57fff4b); template switch waits for the back-fill of leads already in Warmerly | Template "Hi {{firstName}}," with an empty name would print "Hi ,"; switching templates before every lead has the field would leave an empty first line |
| 6 Dec | A4 built (NOT deployed, GitHub "waiting" 12c51b5): the server's lead check fills a first name only from the email address itself (English leads, real-name list, never overwrites). Latvian unchanged. Idea noted: after the Improver, simplify – start with Warmerly leads only, Latvian leads probably dropped | Rihards: no guessed names, no About-page names. Tested: 13 name cases right (Joseph@klarandco.com → Joseph; info@ / brookfrank@ / honey@ → no name). Trademark records only name the company as contact, so they give no person's name |
| 6 Dec | Nightly run instructions changed (A3, live from 7 Dec 04:37): company type checked first for every source with a quoted sentence – own brand continues; reseller / service / manufacturer dropped; unclear → on hold "TYPE UNCLEAR (waits for the Queue)". Big own brands kept. Copy on GitHub "waiting" | Rihards' decision: only own product brands; no guessing. No deploy needed (scheduled task text). Check the 7 Dec run log for the new counts |
| 6 Dec | A3: manufacturers / private label are dropped too (no separate list) | They would need their own batch and offer; mixing them in would slow and muddy the own-brand A/B tests. Rihards wants the system simple |
| 6 Dec | A3 decided: own product brands are the target; resellers dropped; service businesses dropped; unclear type → Queue. Manufacturers / private label still open | Klar & Co was labelled an early brand but makes private label for retail chains. Own brands are where size and stage can be read correctly and the offer fits best |
| 6 Dec | A2 built (NOT deployed, GitHub "waiting" 54fe68c): the server's new/running check now also sets big/small with its proof – LV employees from the official annual report data (data.gov.lv), US from the company's own site (retail chains, private label, manufacturing; also one "where to buy / stockists" page). Panel shows 🏭 Big / Small with the proof | Tested: 16 of 16 cases right on real data (10 new/running + 6 big/small). 33 Latvian companies checked: 1 big (Kotiņi, 37), 24 with 1–6 employees, 8 without a report = small |
| 6 Dec | A2 decided: big producer = Latvian company with 10+ employees; US = own site says retail chains / private label / manufacturing; no proof = small. Replaces "more than 30 products" | Product count made a one-person herbalist (81 products) "big". Big decides Direct Question vs Social Proof in angle 4 |
| 5 Dec | Doc checked against everything agreed today: "How the Improver works" written start to end (replaces "With the Improver live"); outdated facts fixed (import is the hourly cloud sync, replies by the doorbell, 30 emails a day, stage from proof, 18 Dec risk); deploy waiting list completed (talk-later and brief-received drafts with texts, brief-filled push, new/running check, after-deploy steps); 5 Dec audit findings and the 6 real-lead sample emails added; "Saved:" rule added | Rihards asked for proof that nothing agreed is lost; these were only in the chat or out of date |
| 5 Dec | All undeployed code pushed to the GitHub branch "waiting" (5 commits: the waiting bundle + the new/running check); main unchanged | Code in the chat's workspace could be lost if the session ends; GitHub keeps it. No deploy, no credits |
| 5 Dec | New/running proof check built (NOT deployed – in the waiting bundle): server checks 6 leads every :20/:40 (skips 04:xx), sources = USPTO record, Novada Garša data (reg. nr + selling since), Latvian company register (data.gov.lv), Shopify/WordPress product dates. Panel shows the stage with its proof and a counter (new · running · no proof yet). A lead without proof is named with the reason. Push once a day if USPTO records can't be read from the server | Tested on real data: all 33 Latvian reg. numbers matched the register; 10/10 test cases right. Known limits: the USPTO check judges the filed brand (Klar & Co comes out new); US shops not on Shopify/WordPress have no public product dates; Mežinieki needs its reg. nr (3 companies with that name) |
| 5 Dec | Cohort rule decided: proof only (USPTO trademark record · Latvian company register date · shop product dates or US company register), no unknowns guessed; replaces the Wayback rule. Build started | Wayback marked all 14 checked sites running and only shows website age, not when sales started. The 100 new vs. 100 running test needs a correct label on every lead |
| 5 Dec | 9 open points added from the real-lead samples and the worker review: cohort check for USPTO leads, tie-break vs. fit, big-producer rule, wrong nightly labels, old personal lines, first names, proof per niche, wording by cohort, paper vs. live test (nothing built) | 6 real leads ran through System part one (6 emails, 3 batches could not be filled: running angle 4 small, new angle 2, and new angle 4 only by judgment). These points decide how good the Improver's emails can get |
| 5 Dec | Improver decisions recorded (nothing built): nightly owns score / facts A–D / angle / stage; photo rule only for running businesses; personal line keep-or-clear by framework; cohort by Wayback Machine (12 months); Queue section in the panel (21 / 30-day re-checks); Improver writes one batch template + lead fields; intro line from System part one | Review of Rihards' final Improver prompt: it mixed lead-search jobs (scoring, dropping, intake) into the Improver and wrote full emails per lead, which breaks the per-batch A/B test. One owner per decision now |
| 5 Dec | Decision recorded: a product photo with a visible label is required to qualify a lead (nothing built yet) | First nightly run with the website reader (5 Dec): 11 of 13 score-2 lead-finder leads were scored without any label seen (the reader stored logos or unlabelled photos). Fix goes into the clean-up deploy, asked first |
| 4 Dec 2026 | Day-1 verdict of the cloud system: core sending loop PASSED (daily split 7 = LV 3 + EN 4 matched Warmerly limits; 6 sent, EU had nothing queued; hourly sync ran; 19 leads' progress correct, none backwards; 11:00 lead finder exported 20 → 19 new; morning safety check ok; drills passed; doorbell + draft writer + ntfy working after today's fixes) | NOT PASSED: nightly could not open lead-finder websites (fixed today with the website reader, first run tonight); 12:37 second opinion compared nothing (no cloud verdicts exist yet). NOT TESTED YET: first real Safe import (6 leads stuck on Unknown, 2 of 3 tries), bounce re-check (no bounce), real holidays (18 Dec), doorbell steps yes / later / stop |
| 4 Dec 2026 | P.S. changed in Warmerly, all 5 campaigns (6 emails, 14:55): EN "P.S. Not for you right now? Just reply "no" – that's completely fine." · LV "P.S. Ja tas nav aktuāli, vienkārši atbildiet „nē“ – tas ir pilnīgi normāli." Footer "stop" opt-out unchanged (legally required). Verified in the 15:01 snapshot | Before, "stop" was the only answer offered, so people who meant "not for me" became Do not contact and gave no reason. Now "no" → one "why no?" question → thank-you draft; "stop" stays the opt-out. Compare no/stop counts before and after this date |
| 4 Dec 2026 | Gmail draft writer fixed (v2, in the work Google account; official copy tools/draft-writer.gs): backup address first, never writes a draft twice, retries its report, pushes "draft ready" to ntfy itself (script property NTFY\_TOPIC) | Most of its runs failed (Google could not reach swiftprimedesign.com): late and double drafts, no "draft ready" push. Tested 4 Dec: "no" → push + draft + draft-ready push all arrived |
| 4 Dec 2026 | Rule: deploys are batched. No deploy without asking Rihards first; changes are collected and deployed together (about one a day unless something is broken); each ask lists what is in it and the cost (15 credits) | 49 production deploys from Claude's side 20 Nov – 4 Dec (≈735 credits), 13 of them on 3–4 Dec; several could have been one |
| 4 Dec 2026 | Site reader built: the website server (schedule :10/:30/:50 every hour, 4 companies a run, skips 04:xx) reads each lead-finder company's homepage + shop pages (Shopify / WooCommerce product lists, or product links), saves the text and up to 4 product photos; nightly run (04:37) instructions changed for source 0 only: no website visits, it looks at the stored photos and scores the labels from them | 4 Dec 04:37 run could not open any website (Claude's web tool needs a person's OK for addresses from data; nobody awake). Before this, lead-finder scores came from page text only, not from the labels. Failed sites retried next day, then "not reachable". Photos of dropped companies deleted, of added leads kept. Cost \~15 credits deploy + est. 10–30 credits/month |
| 3 Dec 2026 | Drill – holiday pause/resume (23:20): NOT PASSED on 1st try, PASSED on retry | 1st try: Warmerly API errors on reading the campaigns, so nothing was paused (nothing left paused either). Retry: all 5 paused, then resumed. Weak spot: the real holiday run has no retry and marks the day done even when it fails – fix proposed, waiting for Rihards' OK |
| 3 Dec 2026 | Drill – automatic stop (23:16): PASSED | Hourly check found the test problem, paused all 5 campaigns, ⛔ push sent; all 5 resumed |
| 3 Dec 2026 | Drill – manual stop (23:15): PASSED | All 5 campaigns paused, ⛔ push sent, all 5 resumed |
| 3 Dec 2026 | Decisions on the Improver recorded (see Decisions: A/B through a lead field, greeting counts toward length, build order 1–5) | Build starts after the test week and the clean-up, before 300 contacted |
| 3 Dec 2026 | EN – running businesses started in Warmerly (3 leads queued, first sends 4 Dec 09:00 New York) | Third group of the stage test is now sending; joins the English side of the daily split |
| 3 Dec 2026 | ntfy fixed: pushes are sent as JSON | Before this, every push with an emoji or "–" in its title was silently dropped (reply pings, warnings, stop alerts) |
| 3 Dec 2026 | 17:53 evening reply check changed to safety net | Handles only replies 30+ min old that the doorbell has not handled; claims each reply first; does not re-report replies already pushed |
| 3 Dec 2026 | Reply doorbell built: Gmail script "Swiftprime Doorbell" (work account, every 10 min) + panel claim/apply + rulebook in panel settings (Sonnet 5.5) | Replies sorted and pushed within \~10 min; panel guards: never backwards, no draft for dnc, "why no?" once, no past check-back dates; duplicate drafts refused; "draft ready" push when the Gmail draft writer finishes |
| 3 Dec 2026 | Warmerly reply ping changed to backup only | Pings only if a reply is still unsorted after 30 min |
| 3 Dec 2026 | Cloud sync (website server, hourly, no laptop): Warmerly API snapshot, verify + import, progress sync, daily split LV/EN, lead finder, holidays, safety stop, health section in the panel, ntfy alerts | Replaces the laptop/Chrome 12:37 sync; test week 3–11 Dec with the 12:37 Chrome worker as second opinion only |
| 3 Dec 2026 | Bounce rule: invalid address → bad lead; valid address → "our sending blocked" alert; cannot tell → on hold | Bounces during the domain suspension were authentication blocks, not bad addresses |
| 3 Dec 2026 | Holiday reminders merged into one scheduled task | 16 separate reminder tasks disabled, not deleted |
