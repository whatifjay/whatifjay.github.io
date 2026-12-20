/*
 * Renders the dashboard from window.PROFILE (site/data/profile.js).
 * No dependencies: plain DOM + hand-built SVG charts.
 */
(() => {
  "use strict";

  const P = window.PROFILE;
  const $ = (sel, root = document) => root.querySelector(sel);
  const SVGNS = "http://www.w3.org/2000/svg";
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const NOW = new Date();

  // ── Element helpers (all text goes in as text nodes, never HTML) ──
  function build(make, tag, attrs, kids) {
    const el = make(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "class") el.setAttribute("class", v);
      else if (k === "style") el.style.cssText = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v);
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }
  // replaceChildren() would turn null into the text "null"; skip empty kids.
  const fill = (el, ...kids) => el.replaceChildren(...kids.flat().filter((k) => k != null && k !== false));
  const h = (tag, attrs, ...kids) => build((t) => document.createElement(t), tag, attrs, kids);
  const s = (tag, attrs, ...kids) => build((t) => document.createElementNS(SVGNS, t), tag, attrs, kids);

  const safeUrl = (url) => (url && !/^\s*javascript:/i.test(url) ? url : null);
  const isExternal = (url) => /^https?:/i.test(url);

  // ── Dates ("YYYY-MM" or "YYYY") ──
  const ymParts = (ym) => { const [y, m] = String(ym).split("-").map(Number); return [y, m || 1, !m]; };
  const startDate = (ym) => { const [y, m] = ymParts(ym); return new Date(y, m - 1, 1); };
  const endDate = (ym) => { if (!ym) return NOW; const [y, m] = ymParts(ym); return new Date(y, m, 1); }; // end of that month
  const fmtYM = (ym, open = "Present") => {
    if (!ym) return open;
    const [y, m, yearOnly] = ymParts(ym);
    return yearOnly ? String(y) : `${MONTHS[m - 1]} ${y}`;
  };
  const monthIndex = (d) => d.getFullYear() * 12 + d.getMonth();
  function monthsSpan(start, end) {
    const a = monthIndex(startDate(start));
    const b = end ? monthIndex(startDate(end)) : monthIndex(NOW);
    return Math.max(1, b - a + 1);
  }
  function fmtDuration(months) {
    const y = Math.floor(months / 12), m = months % 12;
    return [y && `${y} yr`, m && `${m} mo`].filter(Boolean).join(" ") || "1 mo";
  }
  const shortDuration = (months) => (months < 12 ? `${months} mo` : `${(months / 12).toFixed(1)} yr`);
  const dateRange = (start, end, expectedEnd) =>
    `${fmtYM(start)} – ${!end && expectedEnd ? `${fmtYM(expectedEnd)} (expected)` : fmtYM(end)}`;
  function progressByTime(start, expectedEnd) {
    const a = startDate(start), b = endDate(expectedEnd);
    return Math.max(0, Math.min(1, (NOW - a) / (b - a)));
  }

  // ── Categories → fixed colour slots (colour follows the category, never its rank) ──
  // Colours are validated in style.css. Category colour follows the category, never its rank.
  const catIndex = (c) => P.categories.indexOf(c);
  const catColor = (c) => (catIndex(c) >= 0 ? `var(--cat-${catIndex(c) + 1})` : "var(--text-2)");
  const toolCategory = new Map(P.tools.map((t) => [t.name.toLowerCase(), t.category]));
  const KIND_COLOR = { Work: "var(--mark-work)", Education: "var(--mark-edu)", Certificate: "var(--mark-edu)" };
  // Certificates may only have a completion month.
  const itemDates = (it) => (it.pointInTime
    ? `Completed ${fmtYM(it.end)}`
    : `${dateRange(it.start, it.end, it.expectedEnd)} · ${fmtDuration(monthsSpan(it.start, it.end))}`);

  const allRoles = () => P.experience.flatMap((e) => e.roles.map((r) => ({ ...r, employer: e.employer })));

  function unionMonths(items) {
    const months = new Set();
    for (const it of items) {
      const a = monthIndex(startDate(it.start));
      for (let i = 0; i < monthsSpan(it.start, it.end); i++) months.add(a + i);
    }
    return months.size;
  }

  function truncate(textEl, maxWidth) {
    if (textEl.getComputedTextLength() <= maxWidth) return;
    const full = textEl.textContent;
    let lo = 0, hi = full.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      textEl.textContent = full.slice(0, mid) + "…";
      if (textEl.getComputedTextLength() <= maxWidth) lo = mid; else hi = mid - 1;
    }
    textEl.textContent = full.slice(0, lo).trimEnd() + "…";
    textEl.append(s("title", {}, full));
  }

  // ── Tooltip ──
  const tip = $("#tooltip");
  function showTip(pos, { title, rows = [], notes = [] }) {
    fill(tip, 
      title ? h("div", { class: "tt-title" }, title) : null,
      ...rows.map((r) =>
        h("div", { class: "tt-row" },
          r.color ? h("span", { class: "tt-key", style: `background:${r.color}` }) : null,
          h("span", { class: "tt-value" }, r.value),
          r.label ? h("span", { class: "tt-note" }, r.label) : null)),
      ...notes.filter(Boolean).map((n) => h("div", { class: "tt-note" }, n)),
    );
    tip.hidden = false;
    let x, y;
    if (pos.clientX != null) { x = pos.clientX + 14; y = pos.clientY + 14; }
    else { const r = pos.getBoundingClientRect(); x = r.left + Math.min(r.width / 2, 200); y = r.bottom + 6; }
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    if (x + tw > innerWidth - 8) x = Math.max(8, (pos.clientX ?? x) - tw - 14);
    if (y + th > innerHeight - 8) y = Math.max(8, (pos.clientY ?? y) - th - 14);
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;
  }
  const hideTip = () => { tip.hidden = true; };

  function interactive(hit, marks, content) {
    hit.setAttribute("tabindex", "0");
    const on = (e) => { marks.forEach((m) => m?.classList.add("hover")); showTip(e.type === "focus" ? hit : e, content()); };
    const off = () => { marks.forEach((m) => m?.classList.remove("hover")); hideTip(); };
    hit.addEventListener("pointermove", on);
    hit.addEventListener("focus", on);
    hit.addEventListener("pointerleave", off);
    hit.addEventListener("blur", off);
  }

  // Horizontal bar: 4px rounded data end on the left, square baseline end on the right.
  function barRoundLeft(x0, y, w, hgt, r = 4) {
    r = Math.min(r, w / 2, hgt / 2);
    const x1 = x0 + w;
    return `M${x1},${y}H${x0 + r}A${r},${r} 0 0 0 ${x0},${y + r}V${y + hgt - r}A${r},${r} 0 0 0 ${x0 + r},${y + hgt}H${x1}Z`;
  }

  function tableView(container, headers, rows, numericCols = []) {
    fill(container, 
      h("div", { class: "table-wrap" },
        h("table", { class: "data-table" },
          h("thead", {}, h("tr", {}, headers.map((t, i) => h("th", { class: numericCols.includes(i) ? "num" : null }, t)))),
          h("tbody", {}, rows.map((r) => h("tr", {}, r.map((c, i) => h("td", { class: numericCols.includes(i) ? "num" : null }, c))))))));
  }

  // ── Email (assembled at runtime) ──
  const emailAddress = () => (P.email ? `${P.email.user}@${P.email.domain}` : null);
  const toast = $("#toast");
  let toastTimer;
  function showToast(msg) {
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 2200);
  }
  async function copyEmail() {
    const addr = emailAddress();
    try { await navigator.clipboard.writeText(addr); showToast(`Copied ${addr}`); }
    catch { showToast(addr); }
  }

  // ═════════════════════════ Header, KPIs, About ═════════════════════════
  function linkEl(l, cls) {
    const url = safeUrl(l.url);
    return url ? h("a", { class: cls, href: url, target: isExternal(url) ? "_blank" : null, rel: "noopener" }, l.label) : null;
  }

  function renderHeader() {
    const initials = P.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
    const avatar = $("#avatar");
    if (P.photo) avatar.style.backgroundImage = `url("${encodeURI(P.photo)}")`;
    else avatar.textContent = initials;
    $("#brand-name").textContent = P.name;
    $("#brand-role").textContent = P.role;
    fill($("#top-links"), ...P.links.map((l) => linkEl(l)));
  }

  function renderKpis() {
    const roles = allRoles();
    const firstStart = roles.map((r) => r.start).sort()[0];
    const months = unionMonths(roles);
    const atWork = P.tools.filter((t) => t.where?.includes("Work")).length;
    const latestCert = [...P.certificates].sort((a, b) => b.end.localeCompare(a.end))[0];
    const study = P.education.find((e) => !e.end && e.expectedEnd);

    // A tile with `more` is a button that opens a detail box under it, so the card seems to grow.
    const tile = (key, label, value, unit, foot, extra, more) => {
      const face = [
        h("span", { class: "kpi-label" }, label, more ? h("span", { class: "kpi-chevron", "aria-hidden": "true" }) : null),
        h("span", { class: "kpi-value" }, value, unit ? h("small", {}, unit) : null),
        extra || null,
        h("span", { class: "kpi-foot" }, foot)];
      if (!more) return h("div", { class: "kpi-wrap" }, h("article", { class: "card kpi" }, face));
      return h("div", { class: "kpi-wrap", "data-kpi": key },
        h("button", { type: "button", class: "card kpi", "aria-expanded": "false", "aria-controls": `kpi-more-${key}` }, face),
        h("div", { class: "card kpi-more", id: `kpi-more-${key}`, role: "region", "aria-label": `${label}: details`, hidden: "" },
          more.body,
          h("button", { type: "button", class: "kpi-jump", "data-jump": more.tab }, more.jump, " →")));
    };
    const row = (main, sub, aside, dot, inline) => h("li", { class: inline ? "kpi-row inline" : "kpi-row" },
      dot ? h("i", { class: "kpi-dot", style: `background:${dot}` }) : null,
      h("span", { class: "kpi-row-main" }, main, [].concat(sub || []).map((line) => h("span", { class: "kpi-row-sub" }, line))),
      aside ? h("span", { class: "kpi-row-aside" }, aside) : null);

    const byStartDesc = (a, b) => b.start.localeCompare(a.start);
    const experienceMore = {
      tab: "career", jump: "Open the career timeline",
      body: [
        h("ul", { class: "kpi-list" }, [...roles].sort(byStartDesc).map((r) =>
          row(r.title, [r.employer, dateRange(r.start, r.end)], shortDuration(monthsSpan(r.start, r.end)),
            r.end ? null : "var(--mark-work)"))),
        h("p", { class: "kpi-note" }, `${fmtDuration(months)} in total. Months where roles overlap are counted once.`)],
    };
    const toolsMore = {
      tab: "toolkit", jump: "Open the toolkit chart",
      body: P.categories.flatMap((c) => {
        const list = P.tools.filter((t) => t.category === c).sort((a, b) => a.since.localeCompare(b.since) || a.name.localeCompare(b.name));
        return list.length ? [
          h("div", { class: "kpi-group" }, c),
          h("ul", { class: "kpi-list" }, list.map((t) =>
            row(t.name, (t.where || []).join(" · "), `since ${fmtYM(t.since)}`, catColor(c), true)))] : [];
      }),
    };
    const certsMore = {
      tab: "education", jump: "Open education & certificates",
      body: h("ul", { class: "kpi-list" }, [...P.certificates].sort((a, b) => b.end.localeCompare(a.end)).map((c) =>
        row(safeUrl(c.url) ? h("a", { href: safeUrl(c.url), target: "_blank", rel: "noopener" }, c.title, " ↗") : c.title,
          c.org, fmtYM(c.end)))),
    };

    const tiles = [
      tile("experience", "Experience in data", (months / 12).toFixed(1), "years", firstStart ? `In data roles since ${fmtYM(firstStart)}` : "", null, experienceMore),
      tile("tools", "Tools in my stack", P.tools.length, null, `${atWork} used at work`, null, toolsMore),
      tile("certificates", "Certificates", P.certificates.length, null, latestCert ? `Latest: ${latestCert.org}, ${fmtYM(latestCert.end)}` : "", null, certsMore),
    ];
    if (study) {
      const pct = Math.round(progressByTime(study.start, study.expectedEnd) * 100);
      tiles.push(tile("study", "Postgraduate progress", pct, "%", `${study.org} · ends ${fmtYM(study.expectedEnd)}`,
        h("span", { class: "meter" },
          h("span", { class: "meter-track", role: "progressbar", "aria-label": `${study.title} progress`,
            "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": pct },
            h("span", { class: "meter-fill", style: `width:${pct}%` })))));
    }
    fill($("#kpis"), ...tiles);
  }

  // One tile open at a time; closes on a second click, Escape, a click elsewhere or a tab change.
  function closeKpi({ focus = false } = {}) {
    const open = $(".kpi-wrap.open");
    if (!open) return;
    open.classList.remove("open");
    const btn = open.querySelector(".kpi");
    btn.setAttribute("aria-expanded", "false");
    open.querySelector(".kpi-more").hidden = true;
    if (focus) btn.focus();
  }
  function openKpi(wrap) {
    closeKpi();
    wrap.classList.add("open");
    wrap.querySelector(".kpi").setAttribute("aria-expanded", "true");
    const more = wrap.querySelector(".kpi-more");
    more.hidden = false;
  }
  function setupKpis() {
    $("#kpis").addEventListener("click", (e) => {
      const jump = e.target.closest("[data-jump]");
      if (jump) { closeKpi(); showTab(jump.dataset.jump); return; }
      const btn = e.target.closest("button.kpi");
      if (!btn) return;
      const wrap = btn.closest(".kpi-wrap");
      if (wrap.classList.contains("open")) closeKpi(); else openKpi(wrap);
    });
    document.addEventListener("pointerdown", (e) => { if (!e.target.closest(".kpi-wrap.open")) closeKpi(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $(".kpi-wrap.open")) closeKpi({ focus: true }); });
  }

  function renderAbout() {
    $("#tagline").textContent = P.tagline;
    fill($("#about"), ...P.about.map((p) => h("p", {}, p)));
    const current = allRoles().find((r) => !r.end);
    const studying = P.education.find((e) => !e.end);
    const facts = [
      ["Location", P.location],
      ["Currently", current && `${current.title}${current.team ? `, ${current.team}` : ""} · ${current.employer}`],
      ["Studying", studying && `${studying.title}, ${studying.org}`],
      ["Languages", P.languages],
      ["Outside work", P.outside],
    ].filter(([, v]) => v);
    fill($("#facts"), ...facts.flatMap(([k, v]) => [h("dt", {}, k), h("dd", {}, v)]));
    fill($("#contact"), 
      emailAddress() ? h("a", { class: "btn primary", href: "#", onclick: (e) => { e.preventDefault(); location.href = `mailto:${emailAddress()}`; } }, "Email me") : null,
      emailAddress() ? h("button", { class: "btn", type: "button", onclick: copyEmail }, "Copy email") : null,
      ...P.links.map((l) => linkEl(l, "btn")));

    const hd = P.heading || {};
    fill($("#heading"), 
      ...(hd.target ? [h("dt", {}, "Target role"), h("dd", { class: "target" }, hd.target)] : []),
      ...(hd.interests?.length ? [h("dt", {}, "Interests"), h("dd", {}, h("div", { class: "pills" }, hd.interests.map((i) => h("span", { class: "pill" }, i))))] : []),
      ...(hd.now?.length ? [h("dt", {}, "Now"), h("dd", {}, h("ul", {}, hd.now.map((n) => h("li", {}, n))))] : []),
      ...(hd.next ? [h("dt", {}, "Next milestone"), h("dd", {}, hd.next)] : []));
  }

  // ═════════════════════════ Career: timeline + detail ═════════════════════════
  function timelineItems() {
    return [
      ...P.experience.flatMap((emp) => emp.roles.map((r) => ({
        kind: "Work", title: r.title, org: emp.employer, start: r.start, end: r.end,
        type: r.type, team: r.team, location: emp.location, highlights: r.highlights, employer: emp,
      }))),
      ...P.education.map((e) => ({
        kind: "Education", title: e.title, org: e.org, start: e.start, end: e.end,
        type: e.kind, expectedEnd: e.expectedEnd, note: e.note, research: e.research,
      })),
      ...P.certificates.map((c) => ({ kind: "Certificate", title: c.title, org: c.org, start: c.start || c.end, end: c.end, pointInTime: !c.start, url: c.url })),
    ]
      .map((it) => ({ ...it, key: `${it.kind}|${it.title}|${it.start}` }))
      .sort((a, b) => b.start.localeCompare(a.start) || a.kind.localeCompare(b.kind)); // most recent first
  }

  const TIMELINE = timelineItems();
  let selectedKey = (TIMELINE.find((i) => i.kind === "Work" && !i.end) || TIMELINE[0]).key;

  function select(key, { focus = false } = {}) {
    selectedKey = key;
    renderTimeline();
    renderDetail();
    if (focus) $(`#timeline-chart [data-key="${CSS.escape(key)}"]`)?.focus();
  }

  function renderTimeline() {
    const box = $("#timeline-chart");
    const W = box.clientWidth;
    if (!W) return;
    const items = TIMELINE;
    const labelW = Math.min(280, Math.round(W * 0.36));
    const top = 22, axisH = 24, right = 8;
    const avail = box.clientHeight;
    const rowH = avail > 120 ? Math.max(30, Math.min(64, Math.floor((avail - top - axisH) / items.length))) : 38;
    const H = top + items.length * rowH + axisH;
    const y0 = Math.min(...items.map((i) => startDate(i.start).getFullYear()));
    const lastDate = new Date(Math.max(NOW, ...items.filter((i) => i.expectedEnd && !i.end).map((i) => endDate(i.expectedEnd))));
    const y1 = lastDate.getFullYear() + 1;
    const t0 = new Date(y0, 0, 1), t1 = new Date(y1, 0, 1);
    const plotW = W - labelW - right;
    const x = (d) => labelW + ((d - t0) / (t1 - t0)) * plotW;
    const plotBottom = top + items.length * rowH;

    const svg = s("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Career timeline of work, education and certificates" });
    box.replaceChildren(svg);

    // Row bands first so they sit under everything.
    const bands = items.map((it, i) => {
      const band = s("rect", { class: `row-band${it.key === selectedKey ? " selected" : ""}`, x: -6, y: top + i * rowH + 1, width: W + 6, height: rowH - 2, rx: 6 });
      svg.append(band);
      return band;
    });

    const bandW = plotW / (y1 - y0);
    const step = Math.max(1, Math.ceil(40 / bandW));
    for (let yr = y0; yr <= y1; yr++) {
      const gx = x(new Date(yr, 0, 1));
      svg.append(s("line", { class: yr === y0 ? "baseline" : "gridline", x1: gx, x2: gx, y1: top, y2: plotBottom }));
      if (yr < y1 && (yr - y0) % step === 0) {
        svg.append(s("text", { class: "tick", x: gx + (bandW * Math.min(step, y1 - yr)) / 2, y: plotBottom + 17, "text-anchor": "middle" }, yr));
      }
    }

    items.forEach((it, i) => {
      const cy = top + i * rowH + rowH / 2;
      const color = KIND_COLOR[it.kind];
      const barH = it.kind === "Certificate" ? 8 : 16;
      const t1El = s("text", { class: "label-strong", x: 0, y: cy - 3 }, it.title);
      const t2El = s("text", { x: 0, y: cy + 12, style: "font-size:11px" }, it.kind === "Certificate" ? `${it.org} · Certificate` : it.org);
      const xa = x(startDate(it.start)), xb = x(endDate(it.end));
      const bar = it.pointInTime
        ? s("circle", { class: "mark", cx: (xa + xb) / 2, cy, r: 5, style: `fill:${color};stroke:var(--surface);stroke-width:2` })
        : s("rect", { class: "mark", x: xa, y: cy - barH / 2, width: Math.max(6, xb - xa), height: barH, rx: Math.min(4, barH / 2), style: `fill:${color}` });
      const marks = [bar];
      svg.append(t1El, t2El, bar);
      if (!it.end && it.expectedEnd) {
        const xe = x(endDate(it.expectedEnd));
        const rest = s("rect", { class: "mark", x: xb + 2, y: cy - barH / 2 + 0.75, width: Math.max(0, xe - xb - 2.75), height: barH - 1.5, rx: 4,
          style: `fill:none;stroke:${color};stroke-width:1.5;stroke-dasharray:4 3` });
        svg.append(rest);
        marks.push(rest);
      }
      const hit = s("rect", { class: "hit clickable", x: 0, y: cy - rowH / 2, width: W, height: rowH, "data-key": it.key, role: "button",
        "aria-pressed": String(it.key === selectedKey),
        "aria-label": `${it.kind}: ${it.title}, ${it.org}, ${itemDates(it)}. Press Enter for details.` });
      svg.append(hit);
      truncate(t1El, labelW - 14);
      truncate(t2El, labelW - 14);
      interactive(hit, marks, () => ({
        title: it.kind,
        rows: [{ color, value: it.title }],
        notes: [it.org, itemDates(it), it.note],
      }));
      hit.addEventListener("pointerenter", () => bands[i].classList.add("hovered"));
      hit.addEventListener("pointerleave", () => bands[i].classList.remove("hovered"));
      hit.addEventListener("click", () => select(it.key));
      hit.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(it.key, { focus: true }); }
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const next = items[i + (e.key === "ArrowDown" ? 1 : -1)];
          if (next) select(next.key, { focus: true });
        }
      });
    });

    const tx = x(NOW);
    svg.append(
      s("line", { x1: tx, x2: tx, y1: top - 4, y2: plotBottom, style: "stroke:var(--text-2);stroke-width:1.5;stroke-dasharray:6 4;pointer-events:none" }),
      s("text", { x: tx, y: top - 9, "text-anchor": tx > W - 70 ? "end" : "middle" }, `Today · ${MONTHS[NOW.getMonth()]} ${NOW.getFullYear()}`));
  }

  function renderDetail() {
    const items = TIMELINE;
    const i = items.findIndex((it) => it.key === selectedKey);
    const it = items[i];
    const orgLine = [it.org, it.team, it.location].filter(Boolean).join(" · ");

    let context = null;
    if (it.kind === "Work" && it.employer) {
      const n = it.employer.roles.length;
      context = n > 1
        ? `One of ${n} roles at ${it.employer.employer} · ${fmtDuration(unionMonths(it.employer.roles))} there in total`
        : null;
    }
    const pct = !it.end && it.expectedEnd ? Math.round(progressByTime(it.start, it.expectedEnd) * 100) : null;

    fill($("#detail"), 
      h("div", { class: "detail-kicker" }, h("i", { style: `background:${KIND_COLOR[it.kind]}` }), [it.kind, it.type].filter(Boolean).join(" · ")),
      h("h2", { class: "detail-title" }, it.title),
      h("div", { class: "detail-org" }, orgLine),
      h("div", { class: "detail-dates" }, itemDates(it)),
      safeUrl(it.url) ? h("div", { class: "detail-link" }, h("a", { class: "btn", href: safeUrl(it.url), target: "_blank", rel: "noopener" }, "View certificate ↗")) : null,
      pct != null
        ? h("div", { class: "meter" },
            h("div", { class: "meter-track", role: "progressbar", "aria-label": `${it.title} progress`, "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": pct },
              h("div", { class: "meter-fill", style: `width:${pct}%` })),
            h("strong", {}, `${pct}%`), "through")
        : null,
      it.note ? h("div", { class: "edu-note" }, it.note) : null,
      it.highlights?.length ? h("ul", {}, it.highlights.map((t) => h("li", {}, t))) : null,
      ...(it.research || []).map((r) =>
        h("div", { class: "research" },
          h("div", { class: "research-label" }, `Research · ${r.year}`),
          h("div", { class: "research-title" }, r.title),
          h("div", { class: "research-venue" }, `${r.authors} ${r.venue}`))),
      context ? h("div", { class: "detail-context" }, context) : null,
      h("div", { class: "detail-nav" },
        h("button", { class: "btn", type: "button", disabled: i === 0, onclick: () => select(items[i - 1].key) }, "↑ Newer"),
        h("button", { class: "btn", type: "button", disabled: i === items.length - 1, onclick: () => select(items[i + 1].key) }, "↓ Older")));
  }

  function renderTimelineStatic() {
    const legend = [
      ["Work", KIND_COLOR.Work, 10],
      ["Education", KIND_COLOR.Education, 10],
      ["Certificate", KIND_COLOR.Certificate, 5],
    ];
    fill($("#timeline-legend"), 
      ...legend.map(([k, c, hgt]) => h("span", {}, h("i", { style: `background:${c};height:${hgt}px` }), k)),
      h("span", {}, h("i", { style: `border:1.5px dashed ${KIND_COLOR.Education};background:none;box-sizing:border-box` }), "Expected"));
    tableView($("#timeline-table"), ["Type", "Title", "Organisation", "From", "To", "Duration"],
      TIMELINE.map((i) => [i.kind, i.title + (i.note ? ` (${i.note.toLowerCase()})` : ""), i.org, i.pointInTime ? "—" : fmtYM(i.start),
        !i.end && i.expectedEnd ? `${fmtYM(i.expectedEnd)} (expected)` : fmtYM(i.end), i.pointInTime ? "—" : fmtDuration(monthsSpan(i.start, i.end))]));
  }

  // ═════════════════════════ Filtered: toolkit + projects ═════════════════════════
  let filter = "All";

  const filteredTools = () => P.tools
    .filter((t) => filter === "All" || t.category === filter)
    .sort((a, b) => catIndex(a.category) - catIndex(b.category) || a.since.localeCompare(b.since) || a.name.localeCompare(b.name));

  function renderFilters() {
    fill($("#filters"), ...["All", ...P.categories].map((c) =>
      h("button", {
        type: "button", class: "chip", "aria-pressed": String(c === filter),
        onclick: () => { filter = c; renderFilters(); renderTools(); renderToolsStatic(); renderProjects(); },
      }, c === "All" ? null : h("i", { style: `background:${catColor(c)}` }), c)));
  }

  function renderTools() {
    const box = $("#tools-chart");
    const W = box.clientWidth;
    if (!W) return;
    const list = filteredTools();
    // Rows: a label row per category, then its tools.
    const rows = [];
    let prev = null;
    for (const tool of list) { // list is sorted by category
      if (tool.category !== prev) { rows.push({ header: tool.category }); prev = tool.category; }
      rows.push(tool);
    }
    const heads = rows.filter((r) => r.header).length;
    const labelW = Math.min(150, Math.round(W * 0.34));
    const barH = 16, axisH = 24, right = 56, top = 20, headH = 26;
    const avail = box.clientHeight;
    const rowH = avail > 120
      ? Math.max(30, Math.min(60, Math.floor((avail - top - axisH - heads * headH) / Math.max(list.length, 6))))
      : 36;
    const plotBottom = top + heads * headH + list.length * rowH;
    const H = plotBottom + axisH;
    const y0 = Math.min(...P.tools.map((t) => startDate(t.since).getFullYear())); // fixed across filters
    const t0 = new Date(y0, 0, 1);
    const plotW = W - labelW - right;
    const x = (d) => labelW + ((d - t0) / (NOW - t0)) * plotW;

    const svg = s("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Toolkit: time since first use of each tool, grouped by category" });
    box.replaceChildren(svg);

    const years = NOW.getFullYear() - y0 + 1;
    const step = Math.max(1, Math.ceil(years / Math.max(1, Math.floor(plotW / 44))));
    for (let yr = y0; yr <= NOW.getFullYear(); yr++) {
      const gx = x(new Date(yr, 0, 1));
      svg.append(s("line", { class: "gridline", x1: gx, x2: gx, y1: top, y2: plotBottom }));
      if ((yr - y0) % step === 0) svg.append(s("text", { class: "tick", x: gx, y: plotBottom + 17, "text-anchor": "middle" }, yr));
    }
    const bx = x(NOW);
    svg.append(
      s("line", { class: "baseline", x1: bx, x2: bx, y1: top - 4, y2: plotBottom }),
      s("text", { x: bx, y: top - 8, "text-anchor": "middle" }, "Today"));

    let y = top;
    for (const r of rows) {
      if (r.header) {
        svg.append(s("text", { class: "group-label", x: 0, y: y + headH - 8 }, r.header));
        y += headH;
        continue;
      }
      const t = r;
      const cy = y + rowH / 2;
      const months = monthsSpan(t.since, null);
      const name = s("text", { class: "label-strong", x: 0, y: cy - 3 }, t.name);
      const where = s("text", { x: 0, y: cy + 12, style: "font-size:11px" }, (t.where || []).join(" · "));
      const xa = x(startDate(t.since));
      const bar = s("path", { class: "mark", d: barRoundLeft(xa, cy - barH / 2, Math.max(4, bx - xa), barH), style: `fill:${catColor(t.category)}` });
      const val = s("text", { x: bx + 8, y: cy + 4 }, shortDuration(months));
      const hit = s("rect", { class: "hit", x: 0, y, width: W, height: rowH,
        "aria-label": `${t.name} (${t.category}): used since ${fmtYM(t.since)}, ${fmtDuration(months)}, at ${(t.where || []).join(", ")}` });
      svg.append(name, where, bar, val, hit);
      truncate(name, labelW - 12);
      truncate(where, labelW - 12);
      interactive(hit, [bar], () => ({
        title: t.name,
        rows: [{ color: catColor(t.category), value: fmtDuration(months), label: `since ${fmtYM(t.since)}` }],
        notes: [t.category, t.where?.length ? `Used at: ${t.where.join(", ")}` : null],
      }));
      y += rowH;
    }
  }

  function renderToolsStatic() {
    tableView($("#tools-table"), ["Tool", "Category", "Since", "Experience", "Used at"],
      filteredTools().map((t) => [t.name, t.category, fmtYM(t.since), fmtDuration(monthsSpan(t.since, null)), (t.where || []).join(", ")]), [3]);
  }

  const STATUSES = ["Shipped", "Building", "Planned"];
  function statusIcon(status) {
    const svg = s("svg", { viewBox: "0 0 10 10", "aria-hidden": "true" },
      s("circle", { cx: 5, cy: 5, r: 4, style: "fill:none;stroke:currentColor;stroke-width:1.5" }));
    if (status === "Shipped") svg.append(s("circle", { cx: 5, cy: 5, r: 4, style: "fill:currentColor" }));
    if (status === "Building") svg.append(s("path", { d: "M5,1A4,4 0 0 1 5,9Z", style: "fill:currentColor" }));
    return svg;
  }

  function renderProjects() {
    const projCats = (p) => new Set((p.tools || []).map((t) => toolCategory.get(t.toLowerCase())).filter(Boolean));
    const list = P.projects
      .filter((p) => filter === "All" || projCats(p).has(filter))
      .sort((a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status));

    const counts = STATUSES.map((st) => `${P.projects.filter((p) => p.status === st).length} ${st.toLowerCase()}`);
    $("#projects-sub").textContent = filter === "All"
      ? [...counts].reverse().join(" · ")
      : `${list.length} of ${P.projects.length} projects use ${filter.toLowerCase()} tools`;

    const head = h("tr", {}, h("th", {}, "Project"), h("th", {}, "Uses"), h("th", {}, "Status"));
    const body = list.length
      ? list.map((p) => {
          const url = safeUrl(p.url);
          return h("tr", {},
            h("td", {},
              h("div", { class: "project-title" }, url ? h("a", { href: url, target: "_blank", rel: "noopener" }, p.title, " ↗") : p.title),
              h("div", { class: "muted" }, p.goal),
              p.dataset ? h("div", { class: "project-meta" }, "Data: ", h("b", {}, p.dataset)) : null,
              h("div", { class: "tags" }, (p.techniques || []).map((t) => h("span", { class: "tag" }, t)))),
            h("td", {}, h("div", { class: "uses" }, (p.tools || []).map((t) => toolCategory.has(t.toLowerCase())
              ? h("span", { class: "tag strong" }, h("i", { style: `background:${catColor(toolCategory.get(t.toLowerCase()))}` }), t)
              : h("span", { class: "tag", title: "Not in my toolkit yet: learning it for this project" }, t)))),
            h("td", {}, h("span", { class: "status-pill" }, statusIcon(p.status), p.status)));
        })
      : [h("tr", {}, h("td", { class: "empty", colspan: 3 }, "No projects use these tools yet."))];

    fill($("#projects-table"), h("thead", {}, head), h("tbody", {}, body));
  }

  // ═════════════════════════ Education ═════════════════════════
  function renderEducation() {
    const items = [...P.education].sort((a, b) => (!a.end ? -1 : !b.end ? 1 : b.start.localeCompare(a.start)));
    fill($("#education-list"), ...items.map((e) => {
      const pct = !e.end && e.expectedEnd ? Math.round(progressByTime(e.start, e.expectedEnd) * 100) : null;
      return h("div", { class: "edu" },
        h("div", { class: "edu-head" },
          h("div", {}, h("div", { class: "edu-title" }, e.title),
            h("div", { class: "edu-meta" }, `${e.org} · ${dateRange(e.start, e.end, e.expectedEnd)}`)),
          e.kind ? h("span", { class: "edu-kind" }, e.kind) : null),
        e.note ? h("div", { class: "edu-note" }, e.note) : null,
        pct != null
          ? h("div", { class: "meter" },
              h("div", { class: "meter-track", role: "progressbar", "aria-label": `${e.title} progress`,
                "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": pct },
                h("div", { class: "meter-fill", style: `width:${pct}%` })),
              h("strong", {}, `${pct}%`), "through")
          : null,
        ...(e.research || []).map((r) =>
          h("div", { class: "research" },
            h("div", { class: "research-label" }, `Research · ${r.year}`),
            h("div", { class: "research-title" }, r.title),
            h("div", { class: "research-venue" }, `${r.authors} ${r.venue}`))));
    }));

    const certs = [...P.certificates].sort((a, b) => b.end.localeCompare(a.end));
    fill($("#certificate-list"), ...certs.map((c) =>
      h("div", { class: "cert" },
        h("div", {},
          h("div", { class: "cert-title" }, safeUrl(c.url) ? h("a", { href: safeUrl(c.url), target: "_blank", rel: "noopener" }, c.title, " ↗") : c.title),
          h("div", { class: "edu-meta" }, c.start ? `${c.org} · ${fmtDuration(monthsSpan(c.start, c.end))}` : c.org)),
        h("div", { class: "edu-meta", style: "white-space:nowrap" }, `Completed ${fmtYM(c.end)}`))));
  }

  // ═════════════════════════ Chrome: tabs, theme, views, resize ═════════════════════════
  const TABS = [...document.querySelectorAll('[role="tab"]')];

  function showTab(id, { focus = false } = {}) {
    if (!TABS.some((t) => t.dataset.tab === id)) id = TABS[0].dataset.tab;
    for (const t of TABS) {
      const on = t.dataset.tab === id;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(`panel-${t.dataset.tab}`).hidden = !on; // panel ids differ from the hash, so the browser never jumps
      if (on && focus) t.focus();
    }
    hideTip();
    closeKpi();
    if (location.hash.slice(1) !== id) history.replaceState(null, "", `#${id}`);
    scrollTo(0, 0); // the hash would otherwise jump past the top bar on small screens
  }

  function setupTabs() {
    TABS.forEach((t, i) => {
      t.addEventListener("click", () => showTab(t.dataset.tab));
      t.addEventListener("keydown", (e) => {
        const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 }[e.key];
        if (to == null) return;
        e.preventDefault();
        showTab(TABS[(to + TABS.length) % TABS.length].dataset.tab, { focus: true });
      });
    });
    addEventListener("hashchange", () => showTab(location.hash.slice(1)));
    showTab(location.hash.slice(1));
  }

  function setupTheme() {
    const btn = $("#theme-toggle");
    const sync = () => {
      const light = document.documentElement.dataset.theme === "light";
      btn.setAttribute("aria-label", light ? "Switch to dark mode" : "Switch to light mode");
    };
    btn.addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch { /* private mode */ }
      sync();
    });
    sync();
  }

  function setupViews() {
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-set-view]");
      if (!btn) return;
      const card = btn.closest("[data-view]");
      card.dataset.view = btn.dataset.setView;
      card.querySelectorAll("[data-set-view]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    });
  }

  // Charts re-render when their box changes size (window resize, tab shown, view toggled).
  function setupResize() {
    const charts = [["#timeline-chart", renderTimeline], ["#tools-chart", renderTools]];
    const sizes = new Map();
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const key = `${Math.round(entry.contentRect.width)}x${Math.round(entry.contentRect.height)}`;
        if (sizes.get(entry.target) === key) continue;
        sizes.set(entry.target, key);
        const render = charts.find(([sel]) => $(sel) === entry.target)?.[1];
        if (render) requestAnimationFrame(render);
      }
    });
    charts.forEach(([sel]) => ro.observe($(sel)));
  }

  // ── Go ──
  renderHeader();
  renderKpis();
  renderAbout();
  renderTimelineStatic();
  renderDetail();
  renderFilters();
  renderToolsStatic();
  renderProjects();
  renderEducation();
  setupKpis();
  setupTabs();
  setupTheme();
  setupViews();
  setupResize(); // also does the first chart render
  addEventListener("scroll", hideTip, { passive: true, capture: true });
})();
