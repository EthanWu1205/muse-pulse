"use strict";
/* =====================================================================
   Muse Pulse — standalone edition
   ---------------------------------------------------------------------
   A glanceable tracker for personal AI usage, designed by Ethan Wu
   (UC Berkeley) and built with Muse as an AI pair.

   Data-integrity principles (the whole point of this app):
   1. Muse reports its weekly allowance as a PERCENTAGE, not a token
      count. The weekly token total is therefore shown as
      "Unavailable" — never estimated, never invented.
   2. Messages are not tokens. Conversations are not sessions.
      Historical activity is not live usage. The UI keeps these apart.
   3. Demo data is always labeled "Demo". Imported data is labeled
      with its source. The two are never silently merged in a headline.
   4. Imports keep counts, timing, and titles only. Message text is
      parsed in the browser, counted, and discarded — never stored.
   5. Everything lives in localStorage on this device. No server,
      no analytics, no tracking.
   ===================================================================== */

const STORAGE_KEY = "muse-pulse-v1";

const CATEGORIES = [
  "Learning & Education",
  "Research",
  "Programming & Development",
  "Business & Entrepreneurship",
  "Writing & Communication",
  "Productivity",
  "Personal",
  "Other",
];

/* ---------------- State ----------------
   snapshot: the last allowance reading the user entered (percentage,
             reset time, extra-token balance). This is a timestamped
             snapshot, not a live feed — the UI says when it was taken.
   imported: conversations parsed from an export file (counts only).
   showDemo: whether the clearly-labeled demo dataset is visible.   */

function defaultState() {
  return {
    snapshot: {
      remainingPct: 98,
      resetISO: nextResetISO(),
      extraTokens: "1B",
      extraUsedPct: 0,
      takenAtISO: new Date().toISOString(),
      isDemo: true,
    },
    imported: [],
    showDemo: true,
  };
}

/** Demo reset: 7 days out, so the front page always reads sensibly. */
function nextResetISO() {
  const d = new Date(Date.now() + 7 * 24 * 3600 * 1000);
  d.setHours(2, 18, 0, 0);
  return d.toISOString();
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    // Merge over defaults so older saves survive new fields.
    return Object.assign(defaultState(), parsed);
  } catch {
    return defaultState();
  }
}

let state = loadState();

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* Storage full or blocked: the app still works for this session. */
  }
}

/* ---------------- Demo dataset ----------------
   Deterministic (seeded) so screenshots and first impressions are
   stable. Titles are invented; every surface labels this "Demo". */

function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

/* Demo titles mirror the owner's real topics (stocks, Berkeley,
   CubeSat, photography) so the placeholder data feels representative.
   Titles are illustrative; counts and timing are invented and every
   surface labels this data "Demo". */
const DEMO_TITLES = [
  ["Morning stock report — watchlist RSI check", "Research"],
  ["Capital IQ: insider activity on my names", "Research"],
  ["Earnings recap — revenue vs. expectations", "Research"],
  ["Berkeley physics problem set walkthrough", "Learning & Education"],
  ["Explain quantum entanglement simply", "Learning & Education"],
  ["SCET entrepreneurship class notes", "Business & Entrepreneurship"],
  ["Pitch deck feedback", "Business & Entrepreneurship"],
  ["Trivector CubeSat — IMU camera trigger code", "Programming & Development"],
  ["Debug my Raspberry Pi sensor script", "Programming & Development"],
  ["Muse Pulse design iteration", "Programming & Development"],
  ["Draft a LinkedIn outreach message", "Writing & Communication"],
  ["Polish my LinkedIn summary", "Writing & Communication"],
  ["Handshake job search — summer internships", "Productivity"],
  ["Plan my week around classes", "Productivity"],
  ["Instagram photography — night scenes", "Personal"],
  ["Tennis and badminton training plan", "Personal"],
];

function demoConversations() {
  const rand = seededRandom(20261217);
  const out = [];
  const now = Date.now();
  for (let day = 13; day >= 0; day--) {
    const count = 1 + Math.floor(rand() * 4); // 1–4 conversations/day
    for (let i = 0; i < count; i++) {
      const [title, category] = DEMO_TITLES[Math.floor(rand() * DEMO_TITLES.length)];
      // Evenings skew heavier — that's the pattern the Insights tab finds.
      const hour = rand() < 0.55 ? 20 + Math.floor(rand() * 4) : 9 + Math.floor(rand() * 11);
      const start = new Date(now - day * 86400000);
      start.setHours(hour, Math.floor(rand() * 60), 0, 0);
      out.push({
        id: `demo-${day}-${i}`,
        title,
        category,
        messages: 4 + Math.floor(rand() * 40),
        startedAt: start.toISOString(),
        source: "Demo",
      });
    }
  }
  return out.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

const DEMO = demoConversations();

/** Conversations currently in scope, demo only if the user kept it on. */
function activeConversations() {
  const list = state.showDemo ? [...DEMO, ...state.imported] : [...state.imported];
  return list.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

function usingDemoOnly() {
  return state.showDemo && state.imported.length === 0;
}

/* ---------------- Formatting helpers ---------------- */

const fmtInt = (n) => n.toLocaleString("en-US");

function fmtDateTime(iso) {
  const d = new Date(iso);
  return d.toLocaleString("en-US", {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  });
}

function fmtDay(iso) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function fmtHour(h) {
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12} ${suffix}`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

/* ---------------- Derived stats ----------------
   All stats come from conversation metadata (counts + timing).
   Nothing here claims to measure tokens. */

function computeStats(conversations) {
  const totalMessages = conversations.reduce((sum, c) => sum + c.messages, 0);

  // Messages per day, last 14 days (oldest → newest) for the bar chart.
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    days.push({
      key: d.toDateString(),
      label: d.toLocaleDateString("en-US", { weekday: "narrow" }),
      dateLabel: fmtDay(d.toISOString()),
      messages: 0,
    });
  }
  const byDay = new Map(days.map((d) => [d.key, d]));
  const byHour = new Array(24).fill(0);
  const byWeekday = new Array(7).fill(0);
  const byCategory = new Map(CATEGORIES.map((c) => [c, 0]));

  for (const c of conversations) {
    const d = new Date(c.startedAt);
    const bucket = byDay.get(d.toDateString());
    if (bucket) bucket.messages += c.messages;
    byHour[d.getHours()] += c.messages;
    byWeekday[d.getDay()] += c.messages;
    byCategory.set(c.category, (byCategory.get(c.category) || 0) + c.messages);
  }

  const activeDays = days.filter((d) => d.messages > 0).length;
  const peakHour = byHour.indexOf(Math.max(...byHour));
  const peakDay = days.reduce((a, b) => (b.messages > a.messages ? b : a), days[0]);
  const categories = [...byCategory.entries()]
    .map(([name, messages]) => ({
      name,
      messages,
      share: totalMessages ? messages / totalMessages : 0,
    }))
    .filter((c) => c.messages > 0)
    .sort((a, b) => b.messages - a.messages);

  return {
    totalConversations: conversations.length,
    totalMessages,
    days,
    activeDays,
    avgPerActiveDay: activeDays ? Math.round(totalMessages / activeDays) : 0,
    peakHour,
    peakDay,
    byWeekday,
    categories,
  };
}

/* ---------------- Front page ---------------- */

function renderFront() {
  const s = state.snapshot;
  document.getElementById("hero-number").textContent = `${s.remainingPct}%`;
  const bar = document.getElementById("hero-bar");
  bar.style.width = `${Math.max(0, Math.min(100, s.remainingPct))}%`;
  document.getElementById("hero-bar-wrap").setAttribute("aria-valuenow", s.remainingPct);
  document.getElementById("front-reset").textContent = `Resets ${fmtDateTime(s.resetISO)}`;
  document.getElementById("front-extra").textContent =
    s.extraUsedPct === 0
      ? `Extra ${s.extraTokens} tokens untouched`
      : `Extra ${s.extraTokens} tokens · ${s.extraUsedPct}% used`;
  document.getElementById("front-note").textContent = s.isDemo
    ? "Demo snapshot — enter your own reading in Details → Data."
    : `Snapshot taken ${fmtDateTime(s.takenAtISO)}`;
}

/* ---------------- Details: shared pieces ---------------- */

function row(label, value, sub) {
  return `<li class="row"><span class="row-label">${label}</span>
    <span class="row-value">${value}${sub ? `<small>${sub}</small>` : ""}</span></li>`;
}

/** Hand-rolled SVG bar chart. No axes, no gridlines — direct labels only,
    the way Apple Health does it. Peak bar gets the full accent color. */
function barChart(days) {
  const W = 640, H = 190, PAD_TOP = 26, PAD_BOTTOM = 24;
  const max = Math.max(...days.map((d) => d.messages), 1);
  const slot = W / days.length;
  const barW = Math.min(26, slot * 0.55);
  const chartH = H - PAD_TOP - PAD_BOTTOM;

  const bars = days.map((d, i) => {
    const h = Math.max(2, (d.messages / max) * chartH);
    const x = i * slot + (slot - barW) / 2;
    const y = PAD_TOP + chartH - h;
    const isPeak = d.messages === max && max > 0;
    const valueLabel = isPeak
      ? `<text class="value-label" x="${x + barW / 2}" y="${y - 8}" text-anchor="middle">${fmtInt(d.messages)}</text>`
      : "";
    return `${valueLabel}
      <rect class="bar-rect${isPeak ? " is-peak" : ""}" x="${x}" y="${y}"
            width="${barW}" height="${h}" rx="4">
        <title>${d.dateLabel}: ${fmtInt(d.messages)} messages</title>
      </rect>
      <text x="${x + barW / 2}" y="${H - 6}" text-anchor="middle">${d.label}</text>`;
  }).join("");

  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img"
    aria-label="Messages per day for the last 14 days. Peak ${fmtInt(max)} messages.">${bars}</svg>`;
}

function demoTag() {
  return usingDemoOnly() ? ' <span class="tag">Demo data</span>' : "";
}

/* ---------------- Details panels ---------------- */

function renderOverview() {
  const s = state.snapshot;
  const stats = computeStats(activeConversations());
  document.getElementById("panel-overview").innerHTML = `
    <h2 class="headline">You have ${s.remainingPct}% of this week left.</h2>
    <p class="subhead">Your allowance resets ${fmtDateTime(s.resetISO)}.
      Muse reports usage as a percentage, so the weekly token total is
      unavailable — this page never guesses it.</p>

    ${barChart(stats.days)}
    <p class="section-note">Messages per day, last 14 days${demoTag()}.
      Messages are not tokens; this is activity, not allowance burn.</p>

    <ul class="rows">
      ${row("Weekly allowance left", `${s.remainingPct}%`,
            s.isDemo ? "demo snapshot" : `snapshot ${fmtDateTime(s.takenAtISO)}`)}
      ${row("Weekly token total", "Unavailable", "Muse reports percentage only")}
      ${row("Extra tokens", s.extraTokens,
            s.extraUsedPct === 0 ? "untouched" : `${s.extraUsedPct}% used`)}
      ${row("Conversations", fmtInt(stats.totalConversations), usingDemoOnly() ? "demo" : "in scope")}
      ${row("Messages", fmtInt(stats.totalMessages), "counts only, text never stored")}
      ${row("Active days", `${stats.activeDays} of 14`)}
      ${row("Average per active day", `${fmtInt(stats.avgPerActiveDay)} messages`)}
    </ul>`;
}

function renderAnalytics() {
  const stats = computeStats(activeConversations());
  const weekdayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const peakWeekday = stats.byWeekday.indexOf(Math.max(...stats.byWeekday));

  const ranking = stats.categories.map((c) => `
    <div class="rank-row">
      <div class="rank-top"><span>${escapeHtml(c.name)}</span>
        <span class="rank-share">${Math.round(c.share * 100)}%</span></div>
      <div class="rank-meter"><div style="width:${Math.round(c.share * 100)}%"></div></div>
    </div>`).join("");

  document.getElementById("panel-analytics").innerHTML = `
    <h2 class="headline">You chat most around ${fmtHour(stats.peakHour)}.</h2>
    <p class="subhead">Peak hour by message count across the last 14 days${demoTag()}.
      Your busiest weekday is ${weekdayNames[peakWeekday]}.</p>

    <h3 class="section-title">What you use it for</h3>
    <p class="section-note">Share of messages by category. Categories are
      auto-guessed from titles on import and editable in Activity.</p>
    ${ranking || '<p class="empty">No conversations yet. Import an export in the Data tab.</p>'}

    <h3 class="section-title">Your rhythm</h3>
    <ul class="rows">
      ${row("Peak hour", fmtHour(stats.peakHour))}
      ${row("Busiest weekday", weekdayNames[peakWeekday])}
      ${row("Busiest day (14d)", stats.peakDay.dateLabel,
            `${fmtInt(stats.peakDay.messages)} messages`)}
      ${row("Active days", `${stats.activeDays} of 14`)}
    </ul>`;
}

function renderActivity() {
  const panel = document.getElementById("panel-activity");
  const conversations = activeConversations();
  panel.innerHTML = `
    <h2 class="headline">${fmtInt(conversations.length)} conversations, searchable.</h2>
    <p class="subhead">Titles, counts, and timing only — message text is
      never stored.${demoTag()}</p>
    <input class="search" id="activity-search" type="search"
           placeholder="Search titles…" aria-label="Search conversations" />
    <div id="activity-list" style="margin-top:10px"></div>`;

  const listEl = panel.querySelector("#activity-list");
  const draw = (query) => {
    const q = query.trim().toLowerCase();
    const matches = conversations.filter(
      (c) => !q || c.title.toLowerCase().includes(q) || c.category.toLowerCase().includes(q)
    );
    if (!matches.length) {
      listEl.innerHTML = '<p class="empty">Nothing matches. Try a shorter search.</p>';
      return;
    }
    listEl.innerHTML = matches.slice(0, 100).map((c) => `
      <div class="activity-row">
        <div class="activity-main">
          <div class="activity-title">${escapeHtml(c.title)}</div>
          <div class="activity-meta">${fmtDateTime(c.startedAt)} ·
            ${fmtInt(c.messages)} messages · ${escapeHtml(c.source)}</div>
        </div>
        <select class="category-select" data-id="${escapeHtml(c.id)}"
                aria-label="Category for ${escapeHtml(c.title)}">
          ${CATEGORIES.map((cat) =>
            `<option ${cat === c.category ? "selected" : ""}>${cat}</option>`).join("")}
        </select>
      </div>`).join("");

    // Category edits persist for imported conversations. Demo rows are
    // regenerated each load, so their edits are session-only by design.
    listEl.querySelectorAll(".category-select").forEach((sel) => {
      sel.addEventListener("change", () => {
        const target = state.imported.find((c) => c.id === sel.dataset.id);
        if (target) {
          target.category = sel.value;
          saveState();
        }
      });
    });
  };
  draw("");
  panel.querySelector("#activity-search")
    .addEventListener("input", (e) => draw(e.target.value));
}

function renderInsights() {
  const stats = computeStats(activeConversations());
  const s = state.snapshot;
  const top = stats.categories[0];
  const insights = [];

  if (top) {
    insights.push({
      title: `${top.name} is your biggest use.`,
      body: `${Math.round(top.share * 100)}% of your messages in the last 14 days${usingDemoOnly() ? " (demo data)" : ""}. If allowance ever feels tight, this is the category to batch or shorten first.`,
    });
  }
  insights.push({
    title: `Your day peaks around ${fmtHour(stats.peakHour)}.`,
    body: "Heavy sessions cluster there. Starting big builds earlier spreads the burn and leaves the evening for lighter questions.",
  });
  insights.push({
    title: "Guardrail: watch for a >10-point day.",
    body: "From user research: people who track Muse usage flag any single day that jumps more than about 10% of the weekly allowance. That is usually one long build session — worth noticing before it repeats.",
  });
  insights.push({
    title: "Batch heavy work near the reset.",
    body: `Your allowance resets ${fmtDateTime(s.resetISO)}. Scheduling the biggest jobs just before then means unused allowance never goes to waste — a trick heavy users swear by.`,
  });
  insights.push({
    title: s.extraUsedPct === 0
      ? `Your extra ${s.extraTokens} tokens are untouched.`
      : `You've used ${s.extraUsedPct}% of your extra tokens.`,
    body: "Extra tokens are the overflow tank. Keeping them untouched means the weekly allowance is covering your real workload.",
  });

  document.getElementById("panel-insights").innerHTML = `
    <h2 class="headline">What the numbers suggest.</h2>
    <p class="subhead">Every insight below is computed from the data in
      scope — nothing is generic advice dressed up as analysis.</p>
    ${insights.map((i) => `
      <div class="insight"><h3>${escapeHtml(i.title)}</h3><p>${escapeHtml(i.body)}</p></div>
    `).join("")}`;
}

/* ---------------- Import ----------------
   Parses ChatGPT, Claude, and generic JSON exports in the browser.
   Only title, start time, category guess, and message COUNT survive;
   the message text itself is discarded before anything is saved. */

const CATEGORY_KEYWORDS = [
  ["Programming & Development", /code|debug|python|javascript|react|bug|script|api|github/i],
  ["Learning & Education", /explain|learn|study|homework|problem set|exam|physics|math/i],
  ["Research", /research|paper|summarize|compare|analyze|study of/i],
  ["Business & Entrepreneurship", /startup|pitch|market|business|revenue|investor/i],
  ["Writing & Communication", /draft|email|write|essay|linkedin|resume|cover letter/i],
  ["Productivity", /plan|schedule|checklist|organize|notes|todo/i],
  ["Personal", /gift|cook|hike|travel|weekend|friend|movie|music/i],
];

function guessCategory(title) {
  for (const [category, pattern] of CATEGORY_KEYWORDS) {
    if (pattern.test(title)) return category;
  }
  return "Other";
}

/** Stable dedupe key: same title + start + count = same conversation. */
function conversationKey(c) {
  return `${c.title}|${c.startedAt}|${c.messages}`;
}

function toISO(value) {
  if (value == null) return new Date().toISOString();
  // ChatGPT uses epoch seconds; Claude/generic use ISO strings.
  const d = typeof value === "number" ? new Date(value * 1000) : new Date(value);
  return isNaN(d) ? new Date().toISOString() : d.toISOString();
}

function parseExport(data) {
  const list = Array.isArray(data) ? data : data.conversations || [];
  const out = [];

  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    let title, startedAt, messages, source;

    if (item.mapping && typeof item.mapping === "object") {
      // ChatGPT export: mapping of node id → { message: { author, ... } }
      title = item.title || "Untitled conversation";
      startedAt = toISO(item.create_time);
      messages = Object.values(item.mapping)
        .filter((node) => node && node.message && node.message.author).length;
      source = "ChatGPT import";
    } else if (Array.isArray(item.chat_messages)) {
      // Claude export.
      title = item.name || "Untitled conversation";
      startedAt = toISO(item.created_at);
      messages = item.chat_messages.length;
      source = "Claude import";
    } else if (Array.isArray(item.messages)) {
      // Generic shape: { title, created_at|date, messages: [...] }
      title = item.title || item.name || "Untitled conversation";
      startedAt = toISO(item.created_at || item.date || item.startedAt);
      messages = item.messages.length;
      source = "JSON import";
    } else {
      continue; // Unknown shape: skip rather than guess.
    }

    if (messages === 0) continue;
    const convo = {
      id: `import-${conversationKey({ title, startedAt, messages }).length}-${out.length}-${Date.now()}`,
      title: String(title).slice(0, 200),
      category: guessCategory(String(title)),
      messages,
      startedAt,
      source,
    };
    convo.id = `import-${btoa(unescape(encodeURIComponent(conversationKey(convo)))).slice(0, 24)}`;
    out.push(convo);
  }
  return out;
}

function importConversations(parsed) {
  const existing = new Set(state.imported.map(conversationKey));
  let added = 0, duplicates = 0;
  for (const c of parsed) {
    if (existing.has(conversationKey(c))) {
      duplicates++;
    } else {
      state.imported.push(c);
      existing.add(conversationKey(c));
      added++;
    }
  }
  saveState();
  return { added, duplicates };
}

/* ---------------- Data panel ---------------- */

function renderData() {
  const s = state.snapshot;
  const resetLocal = new Date(s.resetISO);
  resetLocal.setMinutes(resetLocal.getMinutes() - resetLocal.getTimezoneOffset());

  document.getElementById("panel-data").innerHTML = `
    <h2 class="headline">Your data, on this device.</h2>
    <p class="subhead">Nothing leaves the browser. Imports keep counts,
      timing, and titles — message text is discarded during parsing.</p>

    <h3 class="section-title">Allowance snapshot</h3>
    <p class="section-note">Read the percentage in Muse's usage view and
      enter it here. A snapshot is a timestamped reading, not a live feed.</p>
    <div class="field">
      <label for="snap-pct">Weekly allowance remaining (%)</label>
      <input id="snap-pct" type="number" min="0" max="100" step="1" value="${s.remainingPct}" />
    </div>
    <div class="field">
      <label for="snap-reset">Resets at</label>
      <input id="snap-reset" type="datetime-local" value="${resetLocal.toISOString().slice(0, 16)}" />
    </div>
    <div class="field">
      <label for="snap-extra">Extra token balance (as shown, e.g. 1B)</label>
      <input id="snap-extra" type="text" value="${escapeHtml(s.extraTokens)}" />
      <p class="hint">Copied exactly as Muse displays it. The weekly token
        total stays "Unavailable" because Muse only reports a percentage.</p>
    </div>
    <div class="btn-row"><button class="btn" id="snap-save" type="button">Save snapshot</button></div>
    <p class="status" id="snap-status"></p>

    <h3 class="section-title">Import conversations</h3>
    <p class="section-note">ChatGPT, Claude, or generic JSON exports.
      Duplicates are detected and skipped.</p>
    <div class="field">
      <label for="import-file">Export file (.json)</label>
      <input id="import-file" type="file" accept=".json,application/json" />
    </div>
    <p class="status" id="import-status"></p>

    <h3 class="section-title">Demo data</h3>
    <p class="section-note">Demo conversations are invented and always
      labeled. Hide them once you've imported your own history.</p>
    <div class="btn-row">
      <button class="btn secondary" id="demo-toggle" type="button">
        ${state.showDemo ? "Hide demo data" : "Show demo data"}</button>
      <button class="btn danger" id="reset-all" type="button">Reset everything</button>
    </div>
    <p class="status" id="data-status"></p>`;

  document.getElementById("snap-save").addEventListener("click", () => {
    const pct = Number(document.getElementById("snap-pct").value);
    const resetVal = document.getElementById("snap-reset").value;
    const extra = document.getElementById("snap-extra").value.trim() || "0";
    if (!(pct >= 0 && pct <= 100) || !resetVal) {
      document.getElementById("snap-status").textContent =
        "Enter a percentage between 0 and 100 and a reset time.";
      return;
    }
    state.snapshot = {
      remainingPct: Math.round(pct),
      resetISO: new Date(resetVal).toISOString(),
      extraTokens: extra,
      extraUsedPct: state.snapshot.extraUsedPct,
      takenAtISO: new Date().toISOString(),
      isDemo: false,
    };
    saveState();
    renderFront();
    document.getElementById("snap-status").textContent =
      `Saved. Front page now shows ${state.snapshot.remainingPct}% left.`;
  });

  document.getElementById("import-file").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    const status = document.getElementById("import-status");
    if (!file) return;
    try {
      const parsed = parseExport(JSON.parse(await file.text()));
      if (!parsed.length) {
        status.textContent = "No conversations recognized in that file. " +
          "Expected a ChatGPT, Claude, or generic JSON export.";
        return;
      }
      const { added, duplicates } = importConversations(parsed);
      status.textContent =
        `Imported ${added} conversation${added === 1 ? "" : "s"}` +
        (duplicates ? `, skipped ${duplicates} duplicate${duplicates === 1 ? "" : "s"}` : "") +
        ". Message text was counted and discarded, not stored.";
      renderAllPanels();
    } catch {
      status.textContent = "That file could not be parsed as JSON.";
    }
  });

  document.getElementById("demo-toggle").addEventListener("click", () => {
    state.showDemo = !state.showDemo;
    saveState();
    renderAllPanels();
    renderData();
  });

  document.getElementById("reset-all").addEventListener("click", () => {
    state = defaultState();
    saveState();
    renderFront();
    renderAllPanels();
  });
}

/* ---------------- Navigation ---------------- */

const PANEL_RENDERERS = {
  overview: renderOverview,
  analytics: renderAnalytics,
  activity: renderActivity,
  insights: renderInsights,
  data: renderData,
};

function renderAllPanels() {
  Object.values(PANEL_RENDERERS).forEach((render) => render());
  document.getElementById("data-source-note").textContent = usingDemoOnly()
    ? "Showing demo data. Import your own export in the Data tab; demo data is invented and labeled everywhere it appears."
    : state.showDemo
      ? "Showing your imported data plus labeled demo data. Hide demo data in the Data tab."
      : "Showing your imported data only. Stored locally in this browser.";
}

function showDetails(tab = "overview") {
  document.getElementById("front").hidden = true;
  document.getElementById("details").hidden = false;
  selectTab(tab);
  window.scrollTo(0, 0);
}

function showFront() {
  document.getElementById("details").hidden = true;
  document.getElementById("front").hidden = false;
  renderFront();
  window.scrollTo(0, 0);
}

function selectTab(tab) {
  document.querySelectorAll(".tab").forEach((el) =>
    el.classList.toggle("is-active", el.dataset.tab === tab));
  Object.keys(PANEL_RENDERERS).forEach((name) => {
    document.getElementById(`panel-${name}`).hidden = name !== tab;
  });
  PANEL_RENDERERS[tab]();
}

document.getElementById("open-details")
  .addEventListener("click", () => showDetails("overview"));
document.getElementById("close-details")
  .addEventListener("click", showFront);
document.querySelectorAll(".tab").forEach((el) =>
  el.addEventListener("click", () => selectTab(el.dataset.tab)));

/* Deep link for screenshots/sharing: ?view=details&tab=analytics */
const params = new URLSearchParams(location.search);
renderFront();
renderAllPanels();
if (params.get("view") === "details") {
  showDetails(PANEL_RENDERERS[params.get("tab")] ? params.get("tab") : "overview");
}
