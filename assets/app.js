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
  const catIndex = (c) => P.categories.indexOf(c);
  const catColor = (c) => (catIndex(c) >= 0 ? `var(--series-${catIndex(c) + 1})` : "var(--text-2)");
  const toolCategory = new Map(P.tools.map((t) => [t.name.toLowerCase(), t.category]));
  const KIND_COLOR = { Work: "var(--series-7)", Education: "var(--series-6)", Certificate: "var(--series-6)" };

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
    tip.replaceChildren(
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
    container.replaceChildren(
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
  function renderHeader() {
    const initials = P.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
    const avatar = $("#avatar");
    if (P.photo) avatar.style.backgroundImage = `url("${encodeURI(P.photo)}")`;
    else avatar.textContent = initials;
    $("#side-name").textContent = P.name;
    $("#side-role").textContent = P.role;
    $("#name").textContent = P.name;
    $("#tagline").textContent = P.tagline;
    $("#updated").textContent = P.updated ? `Updated ${fmtYM(P.updated)}` : "";

    const linkEl = (l, cls) => {
      const url = safeUrl(l.url);
      return url ? h("a", { class: cls, href: url, target: isExternal(url) ? "_blank" : null, rel: "noopener" }, l.label) : null;
    };
    $("#side-links").replaceChildren(
      ...P.links.map((l) => linkEl(l)),
      emailAddress() ? h("a", { href: "#", class: "internal", onclick: (e) => { e.preventDefault(); copyEmail(); } }, "Copy email") : null);
    $("#contact").replaceChildren(
      emailAddress() ? h("a", { class: "btn primary", href: "#", onclick: (e) => { e.preventDefault(); location.href = `mailto:${emailAddress()}`; } }, "Email me") : null,
      emailAddress() ? h("button", { class: "btn", type: "button", onclick: copyEmail }, "Copy email") : null,
      ...P.links.map((l) => linkEl(l, "btn")));
    $("#footer-text").textContent = `© ${NOW.getFullYear()} ${P.name} · Built with plain HTML, CSS and SVG`;
  }

  function renderKpis() {
    const roles = allRoles();
    const firstStart = roles.map((r) => r.start).sort()[0];
    const months = unionMonths(roles);
    const atWork = P.tools.filter((t) => t.where?.includes("Work")).length;
    const latestCert = [...P.certificates].sort((a, b) => b.end.localeCompare(a.end))[0];
    const study = P.education.find((e) => !e.end && e.expectedEnd);

    const tile = (label, value, unit, foot, extra) =>
      h("article", { class: "card kpi" },
        h("div", { class: "kpi-label" }, label),
        h("div", { class: "kpi-value" }, value, unit ? h("small", {}, unit) : null),
        extra || null,
        h("div", { class: "kpi-foot" }, h("span", {}, foot)));

    const tiles = [
      tile("Experience in data", (months / 12).toFixed(1), "years",
        firstStart ? `In data roles since ${fmtYM(firstStart)}` : ""),
      tile("Tools in my stack", P.tools.length, null, `${atWork} used at work`),
      tile("Certificates", P.certificates.length, null, latestCert ? `Latest: ${latestCert.org}, ${fmtYM(latestCert.end)}` : ""),
    ];
    if (study) {
      const pct = Math.round(progressByTime(study.start, study.expectedEnd) * 100);
      tiles.push(tile("Postgraduate progress", pct, "%", `${study.org} · ends ${fmtYM(study.expectedEnd)}`,
        h("div", { class: "meter" },
          h("div", { class: "meter-track", role: "progressbar", "aria-label": `${study.title} progress`,
            "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": pct },
            h("div", { class: "meter-fill", style: `width:${pct}%` })))));
    }
    $("#kpis").replaceChildren(...tiles);
  }

  function renderAbout() {
    $("#about").replaceChildren(...P.about.map((p) => h("p", {}, p)));
    const current = allRoles().find((r) => !r.end);
    const studying = P.education.find((e) => !e.end);
    const facts = [
      ["Location", P.location],
      ["Currently", current && `${current.title}${current.team ? `, ${current.team}` : ""} · ${current.employer}`],
      ["Studying", studying && `${studying.title}, ${studying.org}`],
      ["Languages", P.languages],
      ["Outside work", P.outside],
    ].filter(([, v]) => v);
    $("#facts").replaceChildren(...facts.flatMap(([k, v]) => [h("dt", {}, k), h("dd", {}, v)]));

    const hd = P.heading || {};
    $("#heading").replaceChildren(
      ...(hd.target ? [h("dt", {}, "Target"), h("dd", { class: "target" }, hd.target)] : []),
      ...(hd.now?.length ? [h("dt", {}, "Now"), h("dd", {}, h("ul", {}, hd.now.map((n) => h("li", {}, n))))] : []),
      ...(hd.next ? [h("dt", {}, "Next milestone"), h("dd", {}, hd.next)] : []));
  }

  // ═════════════════════════ Career timeline ═════════════════════════
  function timelineItems() {
    return [
      ...allRoles().map((r) => ({ kind: "Work", title: r.title, org: r.employer, start: r.start, end: r.end })),
      ...P.education.map((e) => ({ kind: "Education", title: e.title, org: e.org, start: e.start, end: e.end, expectedEnd: e.expectedEnd, note: e.note })),
      ...P.certificates.map((c) => ({ kind: "Certificate", title: c.title, org: c.org, start: c.start, end: c.end })),
    ].sort((a, b) => b.start.localeCompare(a.start) || a.kind.localeCompare(b.kind)); // most recent first
  }

  function renderTimeline() {
    const box = $("#timeline-chart");
    const W = box.clientWidth;
    if (!W) return;
    const items = timelineItems();
    const labelW = Math.min(280, Math.round(W * 0.36));
    const top = 22, rowH = 38, axisH = 24, right = 8;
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
      const bar = s("rect", { class: "mark", x: xa, y: cy - barH / 2, width: Math.max(6, xb - xa), height: barH, rx: Math.min(4, barH / 2), style: `fill:${color}` });
      const marks = [bar];
      svg.append(t1El, t2El, bar);
      if (!it.end && it.expectedEnd) {
        const xe = x(endDate(it.expectedEnd));
        const rest = s("rect", { class: "mark", x: xb + 2, y: cy - barH / 2 + 0.75, width: Math.max(0, xe - xb - 2.75), height: barH - 1.5, rx: 4,
          style: `fill:none;stroke:${color};stroke-width:1.5;stroke-dasharray:4 3` });
        svg.append(rest);
        marks.push(rest);
      }
      const hit = s("rect", { class: "hit", x: 0, y: cy - rowH / 2, width: W, height: rowH,
        "aria-label": `${it.kind}: ${it.title}, ${it.org}, ${dateRange(it.start, it.end, it.expectedEnd)}` });
      svg.append(hit);
      truncate(t1El, labelW - 14);
      truncate(t2El, labelW - 14);
      interactive(hit, marks, () => ({
        title: it.kind,
        rows: [{ color, value: it.title }],
        notes: [it.org, `${dateRange(it.start, it.end, it.expectedEnd)} · ${fmtDuration(monthsSpan(it.start, it.end))}`, it.note],
      }));
    });

    const tx = x(NOW);
    svg.append(
      s("line", { x1: tx, x2: tx, y1: top - 4, y2: plotBottom, style: "stroke:var(--text-2);stroke-width:1.5;stroke-dasharray:6 4;pointer-events:none" }),
      s("text", { x: tx, y: top - 9, "text-anchor": tx > W - 70 ? "end" : "middle" }, `Today · ${MONTHS[NOW.getMonth()]} ${NOW.getFullYear()}`));
  }

  function renderTimelineStatic() {
    const legend = [
      ["Work", KIND_COLOR.Work, 10],
      ["Education", KIND_COLOR.Education, 10],
      ["Certificate", KIND_COLOR.Certificate, 5],
    ];
    $("#timeline-legend").replaceChildren(
      ...legend.map(([k, c, hgt]) => h("span", {}, h("i", { style: `background:${c};height:${hgt}px` }), k)),
      h("span", {}, h("i", { style: `border:1.5px dashed ${KIND_COLOR.Education};background:none;box-sizing:border-box` }), "Expected"));
    tableView($("#timeline-table"), ["Type", "Title", "Organisation", "From", "To", "Duration"],
      timelineItems().map((i) => [i.kind, i.title + (i.note ? ` (${i.note.toLowerCase()})` : ""), i.org, fmtYM(i.start),
        !i.end && i.expectedEnd ? `${fmtYM(i.expectedEnd)} (expected)` : fmtYM(i.end), fmtDuration(monthsSpan(i.start, i.end))]));
  }

  // ═════════════════════════ Filtered: toolkit + projects ═════════════════════════
  let filter = "All";

  const filteredTools = () => P.tools
    .filter((t) => filter === "All" || t.category === filter)
    .sort((a, b) => catIndex(a.category) - catIndex(b.category) || a.since.localeCompare(b.since) || a.name.localeCompare(b.name));

  function renderFilters() {
    $("#filters").replaceChildren(...["All", ...P.categories].map((c) =>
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
    const labelW = Math.min(150, Math.round(W * 0.34));
    const rowH = 38, barH = 16, axisH = 24, right = 56, top = 20;
    const H = top + list.length * rowH + axisH;
    const y0 = Math.min(...P.tools.map((t) => startDate(t.since).getFullYear())); // fixed across filters
    const t0 = new Date(y0, 0, 1);
    const plotW = W - labelW - right;
    const x = (d) => labelW + ((d - t0) / (NOW - t0)) * plotW;
    const plotBottom = top + list.length * rowH;

    const svg = s("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Toolkit: time since first use of each tool" });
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

    list.forEach((t, i) => {
      const cy = top + i * rowH + rowH / 2;
      const months = monthsSpan(t.since, null);
      const name = s("text", { class: "label-strong", x: 0, y: cy - 3 }, t.name);
      const where = s("text", { x: 0, y: cy + 12, style: "font-size:11px" }, (t.where || []).join(" · "));
      const xa = x(startDate(t.since));
      const bar = s("path", { class: "mark", d: barRoundLeft(xa, cy - barH / 2, Math.max(4, bx - xa), barH), style: `fill:${catColor(t.category)}` });
      const val = s("text", { x: bx + 8, y: cy + 4 }, shortDuration(months));
      const hit = s("rect", { class: "hit", x: 0, y: cy - rowH / 2, width: W, height: rowH,
        "aria-label": `${t.name}: used since ${fmtYM(t.since)}, ${fmtDuration(months)}, at ${(t.where || []).join(", ")}` });
      svg.append(name, where, bar, val, hit);
      truncate(name, labelW - 12);
      truncate(where, labelW - 12);
      interactive(hit, [bar], () => ({
        title: t.name,
        rows: [{ color: catColor(t.category), value: fmtDuration(months), label: `since ${fmtYM(t.since)}` }],
        notes: [t.category, t.where?.length ? `Used at: ${t.where.join(", ")}` : null],
      }));
    });

    const cats = [...new Set(list.map((t) => t.category))];
    $("#tools-legend").replaceChildren(...(cats.length > 1 ? cats : []).map((c) =>
      h("span", {}, h("i", { style: `background:${catColor(c)}` }), c)));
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
            h("td", {}, h("div", { class: "uses" }, (p.tools || []).map((t) => {
              const cat = toolCategory.get(t.toLowerCase());
              return h("div", { class: "cat" }, h("i", { style: `background:${cat ? catColor(cat) : "var(--axis)"}` }), t);
            }))),
            h("td", {}, h("span", { class: "status-pill" }, statusIcon(p.status), p.status)));
        })
      : [h("tr", {}, h("td", { class: "empty", colspan: 3 }, "No projects use these tools yet."))];

    $("#projects-table").replaceChildren(h("thead", {}, head), h("tbody", {}, body));
  }

  // ═════════════════════════ Experience & education ═════════════════════════
  function renderExperience() {
    const latest = (emp) => emp.roles.map((r) => r.start).sort().at(-1);
    const employers = [...P.experience].sort((a, b) => latest(b).localeCompare(latest(a)));
    $("#experience-list").replaceChildren(...employers.map((emp) => {
      const roles = [...emp.roles].sort((a, b) => b.start.localeCompare(a.start));
      return h("div", { class: "employer-block" },
        h("div", { class: "employer" },
          h("div", { class: "employer-name" }, emp.employer),
          h("div", { class: "employer-meta" }, `${emp.location ? `${emp.location} · ` : ""}${fmtDuration(unionMonths(emp.roles))} in total`)),
        h("div", { class: "roles" }, roles.map((r) =>
          h("div", { class: `job${r.end ? "" : " current"}` },
            h("div", { class: "job-head" },
              h("div", {}, h("span", { class: "job-role" }, r.title), r.type ? h("span", { class: "job-type" }, r.type) : null),
              h("span", { class: "job-dates" }, `${dateRange(r.start, r.end)} · ${fmtDuration(monthsSpan(r.start, r.end))}`)),
            r.team ? h("div", { class: "job-org" }, r.team) : null,
            r.highlights?.length ? h("ul", {}, r.highlights.map((t) => h("li", {}, t))) : null))));
    }));
  }

  function renderEducation() {
    const items = [...P.education].sort((a, b) => (!a.end ? -1 : !b.end ? 1 : b.start.localeCompare(a.start)));
    $("#education-list").replaceChildren(...items.map((e) => {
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
    $("#certificate-list").replaceChildren(...certs.map((c) =>
      h("div", { class: "cert" },
        h("div", {}, h("div", { class: "cert-title" }, c.title), h("div", { class: "edu-meta" }, c.org)),
        h("div", { class: "edu-meta", style: "white-space:nowrap" }, fmtYM(c.end)))));
  }

  // ═════════════════════════ Chrome: theme, views, nav, resize ═════════════════════════
  function setupTheme() {
    const btn = $("#theme-toggle"), label = $("#theme-label");
    const sync = () => { label.textContent = document.documentElement.dataset.theme === "light" ? "Dark mode" : "Light mode"; };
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

  function setupNav() {
    const links = [...document.querySelectorAll(".nav a")];
    const targets = links.map((a) => document.getElementById(a.getAttribute("href").slice(1))).filter(Boolean);
    const io = new IntersectionObserver((entries) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (!visible) return;
      links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${visible.target.id}`));
    }, { rootMargin: "-10% 0px -70% 0px" });
    targets.forEach((t) => io.observe(t));
  }

  function setupResize() {
    const charts = [["#timeline-chart", renderTimeline], ["#tools-chart", renderTools]];
    const widths = new Map();
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.round(entry.contentRect.width);
        if (widths.get(entry.target) === w) continue;
        widths.set(entry.target, w);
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
  renderFilters();
  renderToolsStatic();
  renderProjects();
  renderExperience();
  renderEducation();
  setupTheme();
  setupViews();
  setupNav();
  setupResize(); // also does the first chart render
  addEventListener("scroll", hideTip, { passive: true });
})();
