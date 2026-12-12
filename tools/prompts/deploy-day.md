# Deploy day – scheduled task changes (drafted 8 Dec 2026)

Everything below goes live only after Rihards' yes to the deploy. Order on the day:

1. Deploy (15 credits) → check the panel loads, the hourly sync runs once without errors, the Improver endpoint answers.
2. Rihards removes the 104 waiting leads (0 sent) from the live Warmerly campaigns; then POST {"actions":[{"type":"releaseFromLive","ids":[…]}]} so they go through the batches.
3. POST {"actions":[{"type":"nicheSort"}]} once (old leads get a niche group from what they sell; mixed / unknown stay unset).
4. Panel: "Lead finder looks for" → cosmetics & personal care.
5. Scheduled tasks (below).

## Every scheduled task: pushes go to the ntfy app

Replace each `PushNotification` step with a panel POST, so every push lands in ntfy with what to do:
`{"actions":[{"type":"push","level":"info|warn|stop|reply","title":"…","text":"… what Rihards should do"}]}`
Keep `SendUserMessage` for the long text where a task already sends one.
Tasks: nightly leads, evening reply check, stats, 12:37 Warmerly check, holiday pause, holiday reminder, laptop reminder, Apify renewal reminder, date reminders.

## Nightly leads – add
- D5 section (learn from lineExamples; rewrite lines reviewed generic / wrong) – see nightly-leads.md.
- E2 C: "droppedBySource" in the run entry – see nightly-leads.md.
- E2 E: lawyer-filed USPTO test (20 leads) – see nightly-leads.md.
- 12 Dec F1–F3: four niches (TARGET, NICHE GROUP, USPTO classes incl. 004) + source 5 store database – see nightly-leads.md. Run nicheSort once after the deploy: it also splits the old "food & drink" leads into beverages / specialty food & snacks.
- 12 Dec: panel settings.niches stays empty (= the four niches); settings.opensReady only after the tracking test passes.
- Lead finder focus: process the waiting list as before; the server already exports only the focus niche.

## Stats worker – add to the monthly report
- 4c. RESULTS BY SLICE: GET the panel normally; use the "slices" answer (grouped by niche · new/running · angle · framework; GET …&dims=niche,cohort,angle,framework,lane for the lane too): one table (Sent · Replied % · Interested · Brief in · Paid · € paid · € per 100 sent · strength) + the "before batches" row apart + one plain line on the best slice by € per 100 sent, with its strength. Never call a slice better under "moderate".

## New: Improver (tools/prompts/improver.md)
Weekdays 09:41, 13:41, 16:41 Europe/Stockholm. Silent when no half needs an email.

## New: Friday diagnosis (D7)
Fridays 17:00 Europe/Stockholm. Prompt:

You are the weekly diagnosis worker for Swiftprime Design. Read only; never change leads, campaigns or emails; never print keys.
KEY: Google Doc 1ktIys-flPp9croTcVz0qf-RWV5WJpFOf3Ydg7ux1SJg (remove "\_" escapes; value after "PANEL_API_KEY=").
1) GET https://swiftprimedesign.com/api/data?src=task. For every batch that is not closed, for each half: pick 5 random leads of that half that got email 1 and check them – the panel status vs Gmail (Rihards' sent mail / replies, read only) and vs Warmerly progress in the panel (wm). A mismatch = the data check fails for that half: {"ok":false,"note":"<company: panel says X, Gmail says Y>"}; otherwise {"ok":true}.
2) POST {"actions":[{"type":"diagnose","dataChecks":{"<batchId>|<half>":{"ok":…,"note":…}}}]}. The server runs checks 0–6 for every half, stores the result on the batch and pushes one ntfy line per half ("Weekly diagnosis – <batch>, angle <n> half: <conclusion>").
3) Send nothing else. If the panel can't be read: push "⚠️ Friday diagnosis skipped – panel not reachable".
