# Muse Pulse

**One number for your Muse usage.**

Muse tells you what percentage of your weekly allowance is left — but
not how many tokens that is, when it resets relative to your habits, or
what you've actually been using it for. Muse Pulse turns that single
percentage into something you can glance at and trust: one huge number
up front, everything else behind a tap.

**Live demo:** https://ethanwu1205.github.io/muse-pulse/
*(GitHub Pages — if this 404s, Pages just needs enabling in repo settings.)*

![status](https://img.shields.io/badge/status-working-brightgreen)
![stack](https://img.shields.io/badge/stack-vanilla%20HTML%2FCSS%2FJS-blue)
![build](https://img.shields.io/badge/build-none%20required-lightgrey)
![license](https://img.shields.io/badge/license-MIT-green)

---

## The problem

AI assistants meter usage, but the meter is hard to read:

- Muse reports a **weekly percentage**, not a token count. You can see
  the drain but not the size of the battery.
- There's no built-in view of *patterns*: what categories of work eat
  the allowance, what hours you peak, or whether today was abnormal.
- Generic analytics dashboards answer this with walls of charts —
  exactly what you don't want to look at when the question is just
  "how much do I have left?"

## User research

Before designing anything, I studied how people actually talk about
Muse usage in public Threads discussions (hundreds of replies across
several threads). The patterns were consistent:

1. **People want a glance, not a dashboard.** The most-loved usage
   tools were home-screen widgets: a ring, two mini-cards, one number
   with a tiny trend. Nobody asked for more charts.
2. **The battery metaphor rules.** Users compare the weekly percentage
   to a phone battery — visible drain, unknown capacity — and plan
   around the reset the way they'd plan around a charger.
3. **Guardrails beat analytics.** The habits heavy users described:
   flag any day that jumps more than ~10% of the weekly allowance,
   batch heavy builds near the reset so allowance isn't wasted, and
   prefer summaries over full logs.
4. **Delegation is the real use case.** The most common workflows were
   follow-ups, reminders, briefings, and turning messy saved material
   into a tidy Space — background work that's easy to lose track of
   without a usage view.

Those findings became the spec: glanceable first, guardrails built in,
details available but never in the way.

## Design iterations

This went through three versions, each killed or kept by direct
feedback (mine — I'm the user):

| Version | What it looked like | Verdict |
|---|---|---|
| v1 | Dark, violet, Linear-style analytics dashboard: sidebar, KPI cards, chart grid | ❌ "Too dark, too much like a website, too many things to look at." |
| v2 | **One Number**: white page, one huge remaining-%, thin progress bar, reset + extra-token lines, a single Details button | ✅ "I love this front page." Kept unchanged ever since. |
| v3 | Details redesigned block-free after studying Apple Health / Notion / Airbnb: sentence headlines, borderless charts, hairline rows, one reading column | ✅ "Perfect, I like it." |

Two design rules survived every iteration:

- **The first view shows only the key number(s).** Advanced features
  sit behind one button, never on the first screen.
- **No blocks.** Major-company product pages don't put every metric in
  a card. Whitespace and typography provide the structure; headlines
  state findings ("You chat most around 11 PM"), not widget names.

## Design rationale

The interface is built around a single behavioral observation: checking
AI usage is a **micro-interaction**, not an analytical session. The user
arrives with one question — "how much do I have left?" — and wants the
answer in under two seconds, usually mid-task, often on a phone. Every
design decision below follows from optimizing for that moment first and
treating deeper analysis as a secondary, opt-in mode.

### 1. Progressive disclosure as information architecture

The app uses a two-layer architecture. Layer one (the front page) is a
**status surface**: remaining percentage, reset timing, and extra-token
balance — the three values that determine whether the user can start a
heavy task now or should wait. Layer two (Details) is an **analysis
surface**: trends, categories, activity, and insights. The layers are
separated by a single explicit action (the Details button), which keeps
the status surface free of analytical clutter while making depth one tap
away. This mirrors how Apple Health separates today's ring from its
trend views, and how banking apps separate balance from statements.

### 2. Typographic hierarchy instead of containers

The first version used the conventional SaaS pattern — KPI cards, chart
panels, a sidebar — and it failed because containers create visual
competition: every bordered box claims equal importance, so nothing
reads first. The redesign removes containers entirely and lets
**typography carry the hierarchy**:

- One display-size numeral (the remaining percentage) at roughly 10×
  body size, so the answer is legible at arm's length.
- Sentence headlines that state findings ("You chat most around
  11 PM") rather than naming widgets ("Activity by Hour"). The headline
  *is* the insight; the chart below it is evidence.
- Hairline rules (1px, low-contrast) as the only separators — enough to
  group rows, never enough to box them in.
- A single reading column with generous vertical rhythm, so the eye
  moves in one direction and sections are distinguished by whitespace
  and type scale, not borders.

This is the pattern major consumer products converged on — Apple
Health, Notion, Airbnb — because whitespace scales better than cards:
it survives small screens, localization, and content growth without
redesign.

### 3. Color as signal, not decoration

The palette is near-monochrome (white ground, near-black text, gray
secondary text) with a single violet accent reserved for the progress
bar, chart marks, and interactive affordances. Restricting color to one
accent makes it meaningful: wherever violet appears, it indicates
*your data* or *something tappable*. Category rankings reuse the accent
at varying opacity rather than introducing a categorical palette, which
keeps comparisons ordinal (more/less) instead of implying distinct
kinds. The light theme was a deliberate rejection of the dark
"developer dashboard" aesthetic — this is a consumer status check, and
it should feel like checking the weather, not opening an admin panel.

### 4. Chart grammar

Charts follow a minimal, direct-label grammar:

- **No gridlines, no axes boxes, no legends.** Values are labeled at
  the mark itself, eliminating the eye travel between plot and key.
- **One series per chart.** Comparison happens across sections, not
  within a plot, so no chart ever needs a legend.
- **Bars over lines for daily activity**, because usage is discrete
  (conversations happen on days) and bars make zero-days honestly
  visible as gaps.
- Hand-rolled SVG instead of a chart library, specifically to enforce
  this grammar — libraries default to gridlines, tooltips, and legends
  that would reintroduce the dashboard feel.

### 5. Interaction design

- **One primary action per surface.** Front page: Details. Details:
  underline text tabs (Overview / Analytics / Activity / Insights /
  Data) that read as navigation, not buttons competing for attention.
- **Controls sit next to the question they affect** (range pills above
  the chart they rescale), never in a global filter bar.
- **Category editing happens in place** on the activity row, because
  correcting a label is a micro-task that shouldn't require a settings
  screen.
- The icon follows the same rule as the UI: a single thin pulse line.
  An earlier 3D bar-chart icon was rejected for implying "analytics
  dashboard" — the product is a pulse check, and the mark says so.

### 6. Trust as a design material

Because the underlying platform exposes only a percentage, the biggest
design risk was *false precision* — inventing token totals or presenting
stale snapshots as live. The interface therefore treats provenance as a
visual element: demo data is labeled "Demo" wherever it appears,
snapshots carry timestamps, the weekly token total reads "Unavailable"
rather than an estimate, and imported activity is never conflated with
allowance burn. In a meter people plan real work around, honest
uncertainty is a feature, and the design surfaces it instead of hiding
it behind confident-looking numbers.

### 7. What was rejected, and why

- **Dark dashboard (v1):** signaled "admin tool," maximized information
  density at the exact moment the user wants minimum.
- **Character/secretary layout:** personality competed with the number;
  charm is welcome in a companion, not in a meter.
- **Card grids in Details:** equal-weight boxes flattened hierarchy and
  made five sections feel like fifteen.
- **3D iconography:** skeuomorphic weight contradicted the flat,
  typographic system inside.

## Features

- **Front page** — one huge remaining-% number, thin progress bar,
  reset time, extra-token balance, one Details button.
- **Overview** — sentence headline, borderless 14-day activity chart
  (hand-rolled SVG, direct labels, no gridlines), hairline stat rows.
- **Analytics** — peak hour, busiest weekday, Screen-Time-style
  category ranking with share meters.
- **Activity** — searchable conversation list with per-conversation
  category editing.
- **Insights** — computed from your data, plus the research-backed
  guardrails (>10-point day flag, batch-before-reset).
- **Import** — ChatGPT, Claude, and generic JSON exports, parsed
  entirely in the browser with duplicate detection.
- **Manual snapshots** — enter the percentage Muse shows you; it's
  stored as a timestamped reading, never presented as a live feed.
- **Demo data** — invented, deterministic, and labeled "Demo"
  everywhere it appears; hideable in one tap.

## Data-integrity principles

This app is strict about not lying with numbers:

1. **Percentage only.** Muse doesn't publish a weekly token total, so
   the app shows it as **Unavailable** — never estimated.
2. **Messages ≠ tokens, conversations ≠ sessions.** Activity counts
   are labeled as activity, not allowance burn.
3. **Demo ≠ imported ≠ live.** Every surface labels its data source;
   snapshots show when they were taken.
4. **Message text is never stored.** Imports keep counts, timing, and
   titles only; the text is counted and discarded during parsing.
5. **Local only.** Everything lives in `localStorage`. No server, no
   analytics, no tracking.

## Tech

Deliberately boring, on purpose:

- **Vanilla HTML/CSS/JS** — no framework, no build step, no
  dependencies. GitHub Pages serves it as-is.
- **Hand-rolled SVG charts** — full control over the borderless,
  direct-label style; zero chart-library weight.
- **`localStorage` persistence** with a versioned key and
  merge-over-defaults loading, so old saves survive new fields.
- **Seeded demo data** — deterministic, so first impressions and
  screenshots are stable.
- ~1,100 lines total across three files, commented where the *why*
  isn't obvious.

### Run it

```bash
git clone https://github.com/EthanWu1205/muse-pulse.git
cd muse-pulse
python3 -m http.server 8000   # or just open index.html
```

Then open http://localhost:8000. Deep links work too:
`?view=details&tab=analytics`.

## How this was built

Honest process note, because it matters: **I designed and directed
this; Muse (Meta's AI agent) wrote the code with me as an AI pair.**

My contribution was the product work — the user research on Threads,
the spec (including the data-integrity rules), three rounds of design
direction and rejection, and the final calls on layout, icon, and
copy. The original version lives as a Muse Space with a home-screen
widget; this repo is the standalone, runnable recreation of that
design so anyone can open, read, and fork it.

## Self-updating (the Muse Space version)

The live Space doesn't run on demo data anymore. Two scheduled jobs
keep it current without me touching it:

1. **Daily allowance refresh** — checks the real remaining weekly
   percentage and saves a timestamped snapshot.
2. **Daily activity sync** — the agent reads my actual Muse chats
   and writes real activity metadata into the app: chat titles,
   timestamps, message counts, and auto-categories. Message text is
   never stored; deduplication uses stable chat/message IDs, so
   re-syncing is idempotent. The sync is silent on success and only
   reports failures.

The first sync (2026-12-17) imported 6 real conversations / 476
messages and then deleted the demo dataset, so every chart, peak
hour, and category ranking in the live version is computed from real
usage. This standalone repo keeps clearly labeled demo data (modeled
on my real topics) because it has no connection to my account — by
design, for privacy. Import your own export in the Data tab to see
your patterns instead.

I think that's the right way to show AI-era product work: the human
owns the problem, the research, and the taste; the AI accelerates the
build. The commit history and this README don't pretend otherwise.

## Roadmap

- [ ] Allowance history chart (snapshot-over-time, with reset markers)
- [ ] >10-point-day alerting from snapshot deltas
- [ ] ZIP import for full ChatGPT exports
- [ ] PWA manifest + offline support
- [ ] Per-category allowance attribution (clearly labeled as estimate)

## License

MIT — see [LICENSE](LICENSE).

---

*Ethan Wu · UC Berkeley (Physics / SCET Entrepreneurship)*
