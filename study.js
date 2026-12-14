/* Fellowscript · study.js (v3.9)
   My study: one home for everything you've written and marked
   Linked references: "Ezek 36:26" in a note becomes a link, and the verse it points to links back
   Questions: a note can be a question, kept open until you answer it; leaders see the group's before Wednesday */
"use strict";

/* ---------- references inside notes ---------- */
const REF_RX = /(^|[^\w>])((?:[1-3]\s?)?[A-Z][A-Za-z]{1,14}\.?)\s?(\d{1,3})[:.](\d{1,3})(?:\s?[–-]\s?(\d{1,3}))?(?![\d:])/g;
function refFind(text) {
  const out = []; let m; REF_RX.lastIndex = 0;
  while ((m = REF_RX.exec(text))) {
    const p = typeof parseRef === "function" ? parseRef(m[2] + " " + m[3]) : null;
    if (!p || p.c !== +m[3]) continue;
    const v = +m[4], v2 = m[5] ? +m[5] : 0;
    if (!v || v > 200 || (v2 && (v2 <= v || v2 > 200))) continue;
    out.push({ at: m.index + m[1].length, len: m[0].length - m[1].length, b: p.b, c: p.c, v, v2, text: m[0].slice(m[1].length) });
  }
  return out;
}
/* called from fmtInline: wraps references in already-escaped note text */
function linkRefs(html) {
  return String(html).replace(REF_RX, (all, pre, bk, c, v, v2) => {
    const p = typeof parseRef === "function" ? parseRef(bk + " " + c) : null;
    if (!p || p.c !== +c || !+v || +v > 200 || (v2 && (+v2 <= +v || +v2 > 200))) return all;
    return `${pre}<a class="rl" href="#" role="button" data-rl="${p.b}.${p.c}.${+v}"${v2 ? ` data-e="${+v2}"` : ""}>${all.slice(pre.length)}</a>`;
  });
}
async function refText(b, c, v, v2) {
  try {
    const K = await book(b), ch = (K.BSB || [])[c - 1] || [], out = [];
    for (let i = v; i <= (v2 || v) && i <= ch.length; i++) out.push(`<b class="vno">${i}</b> ${esc(ch[i - 1])}`);
    return out.join(" ") || "";
  } catch (e) { return ""; }
}
function rlPopClose() { const p = $("#rlpop"); if (p) p.remove(); }
async function rlPop(anchor, html) {
  rlPopClose();
  const p = document.createElement("div"); p.id = "rlpop"; p.setAttribute("role", "dialog"); p.dataset.t = Date.now(); p.innerHTML = html;
  document.body.append(p);
  const r = anchor.getBoundingClientRect(), w = Math.min(380, innerWidth - 20);
  p.style.width = w + "px";
  p.style.left = Math.max(10, Math.min(innerWidth - w - 10, r.left + r.width / 2 - w / 2)) + "px";
  const below = r.bottom + 8, h = p.offsetHeight;
  p.style.top = (below + h < innerHeight - 10 ? below : Math.max(10, r.top - h - 8)) + "px";
  return p;
}
document.addEventListener("click", async e => {
  const a = e.target.closest && e.target.closest("a.rl");
  if (a) {
    e.preventDefault(); e.stopPropagation();
    const [b, c, v] = a.dataset.rl.split(".").map(Number), v2 = +a.dataset.e || 0;
    const p = await rlPop(a, `<div class="rlh"><b>${esc(refLabel(b, c, v, v2))}</b><button class="rlgo" data-go="${b}.${c}.${v}">Open ›</button></div><div class="rlt">Loading…</div>`);
    const t = await refText(b, c, v, v2); const el = $(".rlt", p); if (el) el.innerHTML = t || "This verse isn't available.";
    return;
  }
  const g = e.target.closest && e.target.closest("#rlpop [data-go]");
  if (g) { e.preventDefault(); e.stopPropagation(); const [b, c, v] = g.dataset.go.split(".").map(Number); trailPush(b, c, v); rlPopClose(); if (typeof closeOv === "function" && $("#ov.open,.ov.open")) closeOv(); if (typeof closeSheet === "function" && narrow()) closeSheet(); go(b, c, v); return; }
  if (!(e.target.closest && e.target.closest("#rlpop,.bkl"))) rlPopClose();
}, true);
addEventListener("keydown", e => { if (e.key === "Escape") rlPopClose(); });
addEventListener("scroll", e => { const p = $("#rlpop"); if (!p || (e.target && e.target.nodeType === 1 && p.contains(e.target))) return; if (Date.now() - (+p.dataset.t || 0) < 400) return; rlPopClose(); }, true);

/* ---------- links back: the verse a note points to shows "↩ John 3:5" ---------- */
function backIndex() {
  const idx = {};
  const list = typeof noteList === "function" ? noteList() : [];
  for (const n of list) {
    const from = String(n.ref).split(".").map(Number);
    for (const r of refFind(String(n.body || ""))) {
      if (r.b === from[0] && r.c === from[1]) continue;   // links inside the same chapter don't need a way back
      for (let v = r.v; v <= (r.v2 || r.v); v++) (idx[`${r.b}.${r.c}.${v}`] ||= []).push(n);
    }
  }
  return idx;
}
function applyBacklinks() {
  renderTrail();
  if (typeof readEl === "undefined" || !readEl) return;
  $$(".bkl", readEl).forEach(x => x.remove());
  const idx = backIndex(), seen = new Set();
  $$(".v", readEl).forEach(el => {
    const v = +el.dataset.v, key = `${S.b}.${S.c}.${v}`, list = idx[key];
    if (!list || seen.has(v)) return; seen.add(v);
    const uniq = [...new Map(list.map(n => [n.id, n])).values()], f = uniq[0], fp = String(f.ref).split(".").map(Number);
    const b = document.createElement("button"); b.className = "bkl"; b.type = "button"; b.dataset.k = key;
    b.setAttribute("aria-label", `${uniq.length} note${uniq.length === 1 ? "" : "s"} link here, from ${refLabel(fp[0], fp[1], fp[2])}`);
    b.textContent = `↩ ${refLabel(fp[0], fp[1], fp[2] || 0)}${uniq.length > 1 ? " +" + (uniq.length - 1) : ""}`;
    el.append(b);
  });
}
document.addEventListener("click", async e => {
  const b = e.target.closest && e.target.closest(".bkl"); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  if ($("#rlpop") && $("#rlpop").dataset.k === b.dataset.k) { rlPopClose(); return; }
  const list = [...new Map((backIndex()[b.dataset.k] || []).map(n => [n.id, n])).values()];
  const who = n => n.mine ? "Your note" : (typeof nameOf === "function" ? nameOf(n.author) + "’s note" : "A note");
  const p = await rlPop(b, `<div class="rlh"><b>Notes that link here</b></div>${list.map(n => { const r = String(n.ref).split(".").map(Number); const t = String(n.body || "").replace(/\s+/g, " "); return `<div class="bkn"><div class="bkr">${esc(who(n))} on <b>${esc(refLabel(r[0], r[1], r[2] || 0, n.vend))}</b></div><div class="bkt">${esc(t.length > 160 ? t.slice(0, 160) + "…" : t)}</div><button class="rlgo" data-go="${r[0]}.${r[1]}.${r[2] || 1}">Go to ${esc(refLabel(r[0], r[1], r[2] || 0))}</button></div>`; }).join("")}`);
  p.dataset.k = b.dataset.k;
}, true);

/* ---------- questions ---------- */
let QANS = null;   // the question being marked answered (shows an answer box under it)
const QIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 014.8.9c0 1.7-2.4 2.1-2.4 3.6"/><path d="M12 17.2h.01"/></svg>';
function qTag(n) {
  if (n.kind !== "q") return "";
  return n.resolved ? `<span class="tag qa">✓ Answered</span>` : `<span class="tag qq">${QIC}Question</span>`;
}
function qAfter(n) {
  if (n.kind !== "q") return "";
  let h = "";
  if (n.resolved && n.answer) h += `<div class="qans"><b>What I found</b>${fmtNote(n.answer)}</div>`;
  if (QANS === n.id) h += `<div class="qform"><textarea id="qanst" rows="2" maxlength="2000" placeholder="What did you find? (optional)" aria-label="Your answer"></textarea><div class="qfb"><button class="chip" data-a="qcancel">Cancel</button><button class="btn" data-a="qsave" data-id="${esc(n.id)}">Mark answered</button></div></div>`;
  else if (n.mine && !n.resolved && !n.pending) h += `<button class="qbtn" data-a="qdone" data-id="${esc(n.id)}">✓ Mark answered</button>`;
  return h;
}
function qMenu(n) {
  if (n.kind !== "q" || !n.mine || n.pending) return "";
  return n.resolved ? mItem("qopen", n.id, "Reopen question") : "";
}
function nkindBar() {
  const q = S.nkind === "q";
  return `<div class="nkind" role="group" aria-label="Kind of note"><button type="button" data-a="nkind" data-k="n" aria-pressed="${!q}">Note</button><button type="button" data-a="nkind" data-k="q" aria-pressed="${q}">${QIC}Question</button></div>`;
}
function nkindApply(host) {
  host = host || (typeof panelHost === "function" ? panelHost() : document);
  const q = S.nkind === "q";
  $$(".nkind [data-a=nkind]", host).forEach(b => b.setAttribute("aria-pressed", String(b.dataset.k === (q ? "q" : "n"))));
  const ta = $("#ntext", host); if (ta && !ta.dataset.edit) ta.placeholder = q ? "What are you wondering about?" : ta.dataset.ph || ta.placeholder;
  const sw = $(".nsw b", host); if (sw) sw.textContent = q ? "Ask my group" : "Share with my group";
  const comp = $(".ncomp", host); if (comp) comp.classList.toggle("isq", q);
  const sv = $("[data-a=nsave]", host); if (sv && !(ta && ta.dataset.edit)) sv.textContent = q ? "Save question" : "Save";
}
async function qUpdate(id, patch) {
  if (S.notes && S.notes[id]) {   // a note on this device
    const n = S.notes[id];
    if ("resolved_at" in patch) n.res = patch.resolved_at ? Date.now() : null;
    if ("answer" in patch) n.ans = patch.answer || "";
    save(); return true;
  }
  if (!SB) return false;
  const { data, error } = await SB.from("notes").update(patch).eq("id", id).select().single();
  if (error) { toast(/resolved_at|answer|kind|schema cache|column/i.test(error.message || "") ? "To answer questions, run the latest schema.sql in Supabase." : (error.message || "Couldn't save")); return false; }
  NOTES[data.id] = data; return true;
}
function studyRefresh() { if (typeof markNotes === "function") markNotes(); if (typeof panel === "function") panel(); if (MS.on && ov.classList.contains("open") && $(".mydb", dlg)) myStudyOv(true); else MS.on = false; }

/* ---------- My study ---------- */
const MS = { on: false, f: "all", q: "", b: 0 };
const MSK = { note: ["Note", "✎"], q: ["Question", "?"], mark: ["Mark", "◯"], hl: ["Highlight", "▍"], ans: ["Answer", "A"] };
const INKV = { undefined: "Drew on", pen: "Drew on", c: "Circled", b: "Boxed", u: "Underlined", h: "Highlighted", n: "Note on" };
let MS_CACHE = null;
async function msItems() {
  const out = [];
  for (const n of (typeof noteList === "function" ? noteList() : [])) {
    if (!n.mine) continue;
    const p = String(n.ref).split(".").map(Number);
    out.push({ k: n.kind === "q" ? "q" : "note", b: p[0], c: p[1], v: p[2], v2: n.vend || 0, text: String(n.body || ""), at: n.at, id: n.id, resolved: !!n.resolved, answer: n.answer || "", shared: !!n.group });
  }
  for (const h of (typeof hlAll === "function" ? hlAll() : [])) out.push({ k: "hl", b: h.b, c: h.c, v: h.v, col: h.col, hl: h, text: "", at: 0 });
  for (const m of Object.values(S.ink || {})) {
    const p = String(m.ref || "").split(".").map(Number); if (p.length !== 3 || !p[0] && p[0] !== 0) continue;
    out.push({ k: "mark", b: p[0], c: p[1], v: p[2], ink: m, text: m.t || "", at: m.at || 0 });
  }
  if (typeof LANS !== "undefined" && ME) for (const [key, by] of Object.entries(LANS)) {
    const a = by && by[ME.id]; if (!a || !a.body) continue;
    const [lid, sid] = key.split("|"), l = typeof LESSONS !== "undefined" && LESSONS[lid]; if (!l) continue;
    const s = (l.steps || []).find(x => x.id === sid || String(sid).startsWith(x.id + "_")) || {};
    let r = typeof lRef === "function" ? lRef(s.ref) : null;
    if (!r && l.passage && typeof parsePassage === "function") { const pp = parsePassage(l.passage); if (pp) r = [pp.b, pp.c, pp.v || 1]; }
    if (!r) continue;
    const ph = String(sid).split("_")[1], phn = { o: "Observe", i: "Interpret", a: "Apply" }[ph];
    out.push({ k: "ans", b: r[0], c: r[1], v: r[2] || 1, text: String(a.body), at: Date.parse(a.created_at || a.updated_at || 0) || 0, meta: (phn ? phn + " · " : "") + (l.title || "Lesson"), go: lid });
  }
  // fill in the words that marks and highlights are on, so they can be read and searched
  const books = [...new Set(out.filter(x => (x.k === "mark" || x.k === "hl") && !x.text).map(x => x.b))];
  const K = {}; await Promise.all(books.map(async b => { try { K[b] = await book(b); } catch (e) {} }));
  for (const x of out) {
    if (x.k === "hl") {
      const h = x.hl, bk = K[x.b]; if (!bk) continue;
      try { const t = (h.type === "w" ? bk[h.tr] : bk.BSB)[x.c - 1][x.v - 1]; x.text = h.type === "w" ? wordList(t)[h.i] || "" : t; x.word = h.type === "w"; } catch (e) {}
    } else if (x.k === "mark" && x.ink) {
      const m = x.ink, bk = K[x.b];
      if (m.k === "n") { x.note = m.t || ""; }
      try { const t = bk && (bk[m.tr || "BSB"] || bk.BSB)[x.c - 1][x.v - 1]; const ws = t ? wordList(t) : []; x.words = ws.slice(m.w || 0, (m.w || 0) + Math.max(1, m.n || 1)).join(" "); } catch (e) {}
      x.text = (x.words ? `${INKV[m.k] || "Marked"} “${x.words}”` : (INKV[m.k] || "Marked") + " the text") + (x.note ? ": " + x.note : "");
    }
  }
  return out;
}
const msLabel = (b, c) => refLabel(b, c, 0);
function msFilterList(items) {
  const q = MS.q.trim().toLowerCase();
  return items.filter(x => (MS.f === "all" || (MS.f === "notes" && x.k === "note") || (MS.f === "q" && x.k === "q") || (MS.f === "marks" && x.k === "mark") || (MS.f === "hl" && x.k === "hl") || (MS.f === "ans" && x.k === "ans"))
    && (!q || (x.text + " " + (x.answer || "") + " " + refLabel(x.b, x.c, x.v) + " " + (x.meta || "")).toLowerCase().includes(q)));
}
function msRow(x) {
  const [name, g] = MSK[x.k], refv = x.v ? `${x.c}:${x.v}${x.v2 && x.v2 > x.v ? "–" + x.v2 : ""}` : `${x.c}`;
  const when = x.at ? new Date(x.at).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
  const meta = [x.k === "q" ? (x.resolved ? "answered" : "open") : "", x.meta || "", x.k === "mark" ? "Manuscript" : "", x.shared ? "shared" : "", when].filter(Boolean).join(" · ");
  let body = x.text || "…";
  if (x.k === "hl" && !x.word && body.length > 140) body = body.slice(0, 140) + "…";
  const cls = x.k === "hl" ? ` d${x.col}` : "";
  return `<button class="myi" data-a="msgo" data-b="${x.b}" data-c="${x.c}" data-v="${x.v || 1}" data-k="${x.k}"><span class="myic k${x.k}${cls}" aria-hidden="true">${g}</span><span class="myt"><span class="mym"><b>${esc(refv)}</b>${meta ? `<small>${esc(meta)}</small>` : ""}<span class="sr-only">${name}</span></span><span class="myb">${esc(body.length > 400 ? body.slice(0, 400) + "…" : body)}</span>${x.k === "q" && x.resolved && x.answer ? `<span class="mya">✓ ${esc(x.answer.slice(0, 200))}</span>` : ""}</span></button>`;
}
function msGroups(list) {
  const byB = new Map();
  for (const x of list) { if (!byB.has(x.b)) byB.set(x.b, new Map()); const m = byB.get(x.b); if (!m.has(x.c)) m.set(x.c, []); m.get(x.c).push(x); }
  return [...byB.entries()].sort((a, b) => a[0] - b[0]).map(([b, chs]) => [b, [...chs.entries()].sort((a, b) => a[0] - b[0]).map(([c, xs]) => [c, xs.sort((p, q) => (p.v || 0) - (q.v || 0) || (p.at || 0) - (q.at || 0))])]);
}
function msListHTML(items) {
  let list = msFilterList(items);
  const byBook = msGroups(list);
  if (MS.b && !byBook.some(([b]) => b === MS.b)) MS.b = 0;
  const shown = MS.b ? byBook.filter(([b]) => b === MS.b) : byBook;
  if (!list.length) return `<div class="myempty">${MS.q ? `Nothing matches “${esc(MS.q)}”.` : MS.f === "q" ? "No questions yet. When you write a note, switch it to <b>Question</b>." : "Nothing here yet. Notes, marks, highlights and lesson answers you make will gather here."}</div>`;
  if (MS.f === "q") {
    const open = list.filter(x => !x.resolved), done = list.filter(x => x.resolved);
    const sec = (t, xs) => xs.length ? `<div class="mysec">${t} <span>${xs.length}</span></div>` + msGroups(xs).flatMap(([b, chs]) => chs.map(([c, ys]) => `<div class="mych"><div class="mych2">${esc(msLabel(b, c))}</div>${ys.map(msRow).join("")}</div>`)).join("") : "";
    return sec("Open", open) + sec("Answered", done);
  }
  return shown.map(([b, chs]) => chs.map(([c, xs]) => `<div class="mych"><div class="mych2">${esc(msLabel(b, c))}<span>${xs.length}</span></div>${xs.map(msRow).join("")}</div>`).join("")).join("");
}
function msCounts(items) {
  const c = { all: items.length, notes: 0, q: 0, marks: 0, hl: 0, ans: 0 };
  for (const x of items) c[{ note: "notes", q: "q", mark: "marks", hl: "hl", ans: "ans" }[x.k]]++;
  return c;
}
async function myStudyOv(fresh) {
  MS.on = true;
  if (fresh || !MS_CACHE) MS_CACHE = await msItems();
  const items = MS_CACHE, cnt = msCounts(items);
  const qList = MS.q.trim() ? msFilterList(items) : items;
  const books = msGroups(MS.f === "all" ? qList : msFilterList(items)).map(([b, chs]) => [b, chs.reduce((s, [, xs]) => s + xs.length, 0)]);
  const F = [["all", "All"], ["notes", "Notes"], ["q", "Questions"], ["marks", "Marks"], ["hl", "Highlights"], ["ans", "Answers"]].filter(([k]) => k === "all" || cnt[k]);
  const y = ($(".myr", dlg) || {}).scrollTop || 0, had = document.activeElement && document.activeElement.id === "msq";
  openOv(`<div class="dh"><h3>My study</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div>
   <div class="db mydb"><div class="myg">
    <nav class="mybk" aria-label="Books">${books.length > 1 ? `<button class="mybb" data-a="msbook" data-b="0" aria-pressed="${!MS.b}"><span>All books</span><small>${books.reduce((s, x) => s + x[1], 0)}</small></button>` : ""}${books.map(([b, n]) => `<button class="mybb" data-a="msbook" data-b="${b}" aria-pressed="${MS.b === b}"><span>${esc(bn(b))}</span><small>${n}</small></button>`).join("")}
     ${items.length ? `<button class="lnk myexp" data-a="msexport">Copy for Google Docs</button>` : ""}</nav>
    <div class="myr">
     <div class="mytop"><div class="mysrch"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg><input id="msq" type="search" placeholder="Search notes, words, verses" value="${esc(MS.q)}" aria-label="Search your study" autocomplete="off"></div>
     <div class="myf" role="group" aria-label="Show">${F.map(([k, t]) => `<button data-a="myf" data-f="${k}" aria-pressed="${MS.f === k}">${t} <b>${cnt[k]}</b></button>`).join("")}</div></div>
     <div class="mylist">${msListHTML(items)}</div>
    </div></div></div>`);
  dlg.classList.add("wide");
  const r = $(".myr", dlg); if (r) r.scrollTop = y;
  const inp = $("#msq", dlg);
  if (had && inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  if (inp) inp.addEventListener("input", () => { MS.q = inp.value; const l = $(".mylist", dlg); if (l) l.innerHTML = msListHTML(MS_CACHE || []); });
}
async function msExport() {
  const items = msFilterList(MS_CACHE || []), groups = msGroups(MS.b ? items.filter(x => x.b === MS.b) : items);
  let html = "<h1>My study</h1>", txt = "My study\n";
  for (const [b, chs] of groups) for (const [c, xs] of chs) {
    html += `<h2>${esc(refLabel(b, c, 0))}</h2><ul>`; txt += `\n${refLabel(b, c, 0)}\n`;
    for (const x of xs) {
      const head = `${x.c}:${x.v || ""} ${MSK[x.k][0]}${x.k === "q" ? (x.resolved ? " (answered)" : " (open)") : ""}`;
      html += `<li><b>${esc(head)}</b> — ${esc(x.text)}${x.answer ? `<br><i>Answer: ${esc(x.answer)}</i>` : ""}</li>`;
      txt += `• ${head} — ${x.text}${x.answer ? "\n  Answer: " + x.answer : ""}\n`;
    }
    html += "</ul>";
  }
  try {
    if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([txt], { type: "text/plain" }) })]);
    else await navigator.clipboard.writeText(txt);
    toast("Copied — paste it into a Google Doc");
  } catch (e) { toast("Couldn't copy here — try again from a computer"); }
}

/* ---------- leader: questions from the group, before Wednesday ---------- */
function lGroupQs(l) {
  if (typeof noteList !== "function") return [];
  const chs = new Set();
  for (const s of (l && l.steps) || []) { const r = typeof lRef === "function" && lRef(s.ref); if (r) { chs.add(r[0] + "." + r[1]); const t = lRef(s.to); if (t) for (let c = r[1]; c <= t[1] && c < r[1] + 6; c++) chs.add(r[0] + "." + c); } }
  if (l && l.passage && typeof parsePassages === "function") for (const p of parsePassages(l.passage)) if (p) chs.add(p.b + "." + p.c);
  return noteList().filter(n => n.kind === "q" && n.group && !n.resolved && chs.has(String(n.ref).split(".").slice(0, 2).join(".")) && !((S.qseen || {})[n.id]))
    .sort((a, b) => noteVerseNum(a) - noteVerseNum(b) || a.at - b.at);
}
function lGroupQsHTML(l) {
  const qs = lGroupQs(l); if (!qs.length) return "";
  const open = !!S.lqOpen, onTV = typeof LTV !== "undefined" && LTV.gq;
  return `<div class="lgq${open ? " on" : ""}"><button class="lgqh" data-a="lgqtog" aria-expanded="${open}">${QIC}<b>Questions from the group</b><span class="n">${qs.length}</span><span class="car" aria-hidden="true">›</span></button>${open ? `<div class="lgqb">${qs.map(n => { const r = String(n.ref).split(".").map(Number), on = onTV && onTV.id === n.id; return `<div class="lgqi${on ? " on" : ""}"><div class="lgqt">${esc(String(n.body).slice(0, 300))}</div><div class="lgqm"><b>${esc(r[1] + ":" + noteSpan(n))}</b> · ${esc(n.mine ? "You" : nameOf(n.author))}<span style="flex:1"></span><button class="chip" data-a="lgqtv" data-id="${esc(n.id)}" aria-pressed="${on}">${on ? "On TV · hide" : "Show on TV"}</button><button class="lnk" data-a="lgqseen" data-id="${esc(n.id)}">Discussed</button></div></div>`; }).join("")}<p class="tip">Discussed hides a question from this list for you. The person who asked can mark it answered.</p></div>` : ""}</div>`;
}

/* ---------- actions ---------- */
async function studyAction(a, d, t) {
  switch (a) {
    case "mystudy": MS.f = d.f || MS.f || "all"; if (d.f === "q") MS.b = 0; await myStudyOv(true); return true;
    case "myf": MS.f = d.f; MS.b = 0; await myStudyOv(); return true;
    case "msbook": MS.b = +d.b; await myStudyOv(); const r = $(".myr", dlg); if (r) r.scrollTop = 0; return true;
    case "msgo": { MS.on = false; closeOv(); if (d.k === "note" || d.k === "q") { S.mscope = "verse"; S.tab = "mine"; save(); } go(+d.b, +d.c, +d.v); if (d.k === "note" || d.k === "q") setTimeout(() => { if (typeof panel === "function") panel(); if (typeof openSheet === "function" && narrow()) openSheet(); }, 120); return true; }
    case "msexport": await msExport(); return true;
    case "hfgo": { const [b, c, v] = String(d.r).split(".").map(Number); if (!B[b]) return true; if (typeof showHome === "function" && typeof HOME !== "undefined" && HOME) showHome(false); go(b, c, v); return true; }
    case "closeov": MS.on = false; return false;
    case "nkind": S.nkind = d.k === "q" ? "q" : "n"; save(); nkindApply(t.closest(".ncomp") || undefined); return true;
    case "qdone": QANS = d.id; if (typeof panel === "function") panel(); setTimeout(() => { const x = $("#qanst", typeof panelHost === "function" ? panelHost() : document); x && x.focus(); }, 60); return true;
    case "qcancel": QANS = null; if (typeof panel === "function") panel(); return true;
    case "qsave": { const ta = $("#qanst"), ans = (ta && ta.value || "").trim().slice(0, 2000); if (await qUpdate(d.id, { resolved_at: new Date().toISOString(), answer: ans || null })) { QANS = null; toast("Question answered"); studyRefresh(); } return true; }
    case "qopen": if (await qUpdate(d.id, { resolved_at: null, answer: null })) { toast("Question reopened"); studyRefresh(); } return true;
    case "lgqtog": S.lqOpen = !S.lqOpen; save(); if (typeof lessonRefresh === "function") lessonRefresh(); return true;
    case "lgqseen": (S.qseen = S.qseen || {})[d.id] = Date.now(); save(); if (typeof LTV !== "undefined" && LTV.gq && LTV.gq.id === d.id) { LTV.gq = null; if (typeof tvPush === "function") tvPush(true); } if (typeof lessonRefresh === "function") lessonRefresh(); return true;
    case "lgqtv": {
      const n = noteList().find(x => x.id === d.id); if (!n || typeof LTV === "undefined") return true;
      LTV.gq = LTV.gq && LTV.gq.id === n.id ? null : { id: n.id, ref: n.ref, vend: n.vend || 0, body: String(n.body).slice(0, 300) };
      if (LTV.gq) { LTV.blank = false; LTV.cover = false; }
      if (typeof lessonRefresh === "function") lessonRefresh(); if (typeof tvPush === "function") tvPush(true); return true;
    }
  }
  return false;
}

/* ---------- v3.9.1 trail: following references leaves a way back ---------- */
let TRAIL = []; try { TRAIL = JSON.parse(sessionStorage.getItem("fs-trail") || "[]").filter(x => x && B[x.b]); } catch (e) { TRAIL = []; }
const trailSave = () => { try { sessionStorage.setItem("fs-trail", JSON.stringify(TRAIL)); } catch (e) {} };
function trailHere() {
  if (typeof S === "undefined" || !B[S.b]) return null;
  let v = S.v || 0;
  // the verse you were looking at: the selected one if it's on screen, otherwise the top verse in view
  const sel = v && typeof readEl !== "undefined" && readEl ? $(`.v[data-v="${v}"]`, readEl) : null;
  const onScreen = el => { if (!el) return false; const r = el.getBoundingClientRect(); return r.bottom > 60 && r.top < innerHeight - 60; };
  if (!onScreen(sel) && typeof readEl !== "undefined" && readEl) { const top = $$(".v", readEl).find(el => el.getBoundingClientRect().bottom > 90); if (top) v = +top.dataset.v; }
  return { b: S.b, c: S.c, v: v || 1 };
}
/* call before following a reference to (b, c, v) */
function trailPush(b, c, v) {
  const h = trailHere(); if (!h) return;
  if (h.b === b && h.c === c && Math.abs((h.v || 1) - (v || 1)) < 3) return;   // not really going anywhere
  const last = TRAIL[TRAIL.length - 1];
  if (!last || last.b !== h.b || last.c !== h.c || last.v !== h.v) TRAIL.push(h);
  if (TRAIL.length > 30) TRAIL = TRAIL.slice(-30);
  trailSave(); TRAIL_FRESH = Date.now();
}
let TRAIL_FRESH = 0;
function trailGo(k) {   // jump back to TRAIL[k]; everything after it is dropped
  const x = TRAIL[k]; if (!x) return;
  TRAIL = TRAIL.slice(0, k); trailSave(); trailMenuClose(); TRAIL_FRESH = Date.now();
  if (typeof closeOv === "function" && ov.classList.contains("open")) closeOv();
  go(x.b, x.c, x.v);
  renderTrail();
}
function trailMenuClose() { const m = $("#trailm"); if (m) m.remove(); const b = $("#trail .trn"); if (b) b.setAttribute("aria-expanded", "false"); }
function renderTrail() {
  let el = $("#trail");
  const hidden = !TRAIL.length || (typeof HOME !== "undefined" && HOME) || document.body.classList.contains("pen");
  if (hidden) { if (el) el.remove(); trailMenuClose(); return; }
  if (!el) { el = document.createElement("div"); el.id = "trail"; el.setAttribute("role", "navigation"); el.setAttribute("aria-label", "Back through the references you followed"); document.body.append(el); }
  const last = TRAIL[TRAIL.length - 1], lab = refLabel(last.b, last.c, last.v);
  el.innerHTML = `<button class="trb" data-tr="back" aria-label="Back to ${esc(lab)}"><svg class="trc" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span class="trl"><span class="trw">Back to </span><b>${esc(lab)}</b></span></button>${TRAIL.length > 1 ? `<button class="trn" data-tr="list" aria-haspopup="menu" aria-expanded="false" aria-label="All ${TRAIL.length} places you came from">${TRAIL.length}</button>` : ""}<button class="trx" data-tr="clear" aria-label="Clear the way back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button>`;
  trailPlace();
  if (Date.now() - TRAIL_FRESH < 1500) { el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); }
}
function trailPlace() {
  const el = $("#trail"); if (!el) return;
  if (!narrow() && typeof readEl !== "undefined" && readEl) { const r = readEl.getBoundingClientRect(); if (r.width) el.style.left = (r.left + r.width / 2) + "px"; }
  else el.style.left = "";
  const pill = $(".pill"), up = pill && pill.getClientRects().length && getComputedStyle(pill).display !== "none";
  el.classList.toggle("up", !!up);
}
addEventListener("resize", () => trailPlace());
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("#trail [data-tr], #trailm [data-k]");
  if (!b) { if (!(e.target.closest && e.target.closest("#trailm"))) trailMenuClose(); return; }
  e.preventDefault(); e.stopPropagation();
  if (b.dataset.k != null) { trailGo(+b.dataset.k); return; }
  const t = b.dataset.tr;
  if (t === "back") trailGo(TRAIL.length - 1);
  else if (t === "clear") { TRAIL = []; trailSave(); renderTrail(); }
  else if (t === "list") {
    if ($("#trailm")) { trailMenuClose(); return; }
    const here = typeof S !== "undefined" ? refLabel(S.b, S.c, S.v || 0) : "";
    const m = document.createElement("div"); m.id = "trailm"; m.setAttribute("role", "menu");
    m.innerHTML = `<div class="trh">Where you’ve been</div><div class="tri now"><span class="trd"></span><span>${esc(here)}</span><small>here now</small></div>${TRAIL.map((x, k) => [x, k]).reverse().map(([x, k]) => `<button class="tri" role="menuitem" data-k="${k}"><span class="trd"></span><span>${esc(refLabel(x.b, x.c, x.v))}</span>${k === 0 ? "<small>where you started</small>" : ""}</button>`).join("")}`;
    document.body.append(m);
    const r = $("#trail").getBoundingClientRect();
    m.style.left = Math.max(10, Math.min(innerWidth - m.offsetWidth - 10, r.left + r.width / 2 - m.offsetWidth / 2)) + "px";
    m.style.bottom = (innerHeight - r.top + 8) + "px";
    b.setAttribute("aria-expanded", "true");
  }
}, true);
addEventListener("keydown", e => {
  if (e.key === "Escape" && $("#trailm")) { trailMenuClose(); return; }
  // Alt+← (or Backspace outside a text field) goes back along the trail
  const typing = /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || "") || (document.activeElement && document.activeElement.isContentEditable);
  if (TRAIL.length && !typing && e.altKey && e.key === "ArrowLeft") { e.preventDefault(); trailGo(TRAIL.length - 1); }
});
addEventListener("load", () => setTimeout(() => { try { renderTrail(); } catch (e) {} }, 60));

/* v3.9.2: while you scroll the reading, the pill shrinks to "‹ Philippians 4:5" so it covers less; it grows back when you stop */
let TRAIL_SCROLL_T = 0;
addEventListener("scroll", e => {
  const el = $("#trail"); if (!el) return;
  const t = e.target; if (t && t.nodeType === 1 && t.closest && t.closest("#trailm,.sheet,.dlg,.side,#rlpop")) return;
  if (Date.now() - TRAIL_FRESH < 1200) return;
  el.classList.add("mini"); clearTimeout(TRAIL_SCROLL_T);
  TRAIL_SCROLL_T = setTimeout(() => { const x = $("#trail"); if (x) x.classList.remove("mini"); }, 1100);
}, { capture: true, passive: true });

/* ---------- v3.10 Home: the verse on this week's card ----------
   1. the leader's key verse   2. the verse the group has marked most (2+ people)
   3. the passage's section headings   4. the first verse of the reading */
let HFEAT = { k: "", html: "" };
function hFeatKey(g) {
  const gk = typeof GINK !== "undefined" ? Object.keys(GINK).length : 0, nk = typeof NOTES !== "undefined" ? Object.keys(NOTES).length : 0;
  return [g.id, g.passage, g.passage_key || "", gk, nk, Object.keys(S.ink || {}).length, S.mkGroup ? 1 : 0].join("|");
}
function hFeatSlot(g) {
  const k = hFeatKey(g);
  setTimeout(() => hFeatFill(g, k), 0);
  return `<div class="hfeat" id="hfeat">${HFEAT.k === k ? HFEAT.html : ""}</div>`;
}
async function hFeatData(g) {
  const list = parsePassages(g.passage); if (!list.length) return null;
  const inside = (b, c, v) => list.some(p => p.b === b && p.c === c && (!p.v || (v >= p.v && v <= (p.v2 || p.v))));
  if (g.passage_key) { const x = parsePassage1(g.passage_key); if (x && B[x.b] && x.v && inside(x.b, x.c, x.v)) return { kind: "key", x }; }
  // who has marked or written on each verse this week
  const who = {}, add = (b, c, v, u) => { if (!u || !v || !inside(b, c, v)) return; (who[`${b}.${c}.${v}`] ||= new Set()).add(u); };
  if (typeof GINK !== "undefined") for (const it of Object.values(GINK)) { const [b, c, v] = String(it.ref).split(".").map(Number); add(b, c, v, it.u); }
  if (S.mkGroup && ME) for (const it of Object.values(S.ink || {})) { const [b, c, v] = String(it.ref).split(".").map(Number); add(b, c, v, ME.id); }
  if (typeof NOTES !== "undefined") for (const n of Object.values(NOTES)) { if (n.group_id !== g.id || n.deleted_at || n.hidden_at) continue; const [b, c, v] = String(n.ref).split(".").map(Number); add(b, c, v, n.author); }
  let best = null;
  for (const [k, s] of Object.entries(who)) { const [b, c, v] = k.split(".").map(Number); if (s.size >= 2 && (!best || s.size > best.n || (s.size === best.n && (b * 1e6 + c * 1e3 + v) < (best.x.b * 1e6 + best.x.c * 1e3 + best.x.v)))) best = { x: { b, c, v, v2: 0 }, n: s.size }; }
  if (best) return { kind: "most", x: best.x, n: best.n };
  // the passage's section headings (BSB)
  const groups = [];
  for (const p of list.slice(0, 3)) {
    try {
      const LY = await layout(p.b), H = LY && LY[p.c - 1] && LY[p.c - 1][0] || {};
      const hs = Object.entries(H).map(([v, t]) => [+v, t]).filter(([v]) => !p.v || (v >= p.v && v <= (p.v2 || p.v))).sort((a, b) => a[0] - b[0]).map(([, t]) => t);
      if (hs.length) groups.push({ p, hs });
    } catch (e) {}
  }
  if (groups.length && groups.reduce((s, x) => s + x.hs.length, 0) >= 2) return { kind: "heads", groups };
  const p = list[0]; return { kind: "first", x: { b: p.b, c: p.c, v: p.v || 1, v2: 0 } };
}
async function hFeatText(x) {
  try {
    const K = await book(x.b), ch = K.BSB[x.c - 1] || [], parts = [];
    for (let v = x.v; v <= (x.v2 || x.v) && v <= ch.length; v++) parts.push(ch[v - 1]);
    let t = parts.join(" ").replace(/\s+/g, " ").trim();
    if (t.length > 240) t = t.slice(0, 236).replace(/\s+\S*$/, "") + "…";
    return t;
  } catch (e) { return ""; }
}
async function hFeatFill(g, k) {
  if (HFEAT.k === k && $("#hfeat") && $("#hfeat").innerHTML) return;
  let html = "";
  try {
    const f = await hFeatData(g);
    if (f && f.kind === "heads") {
      html = `<div class="hfh"><span class="hfl">In this passage</span>${f.groups.map(({ p, hs }) => `<span class="hfhs">${f.groups.length > 1 ? `<b>${esc(pLabel(p))}</b>` : ""}${hs.slice(0, 5).map(esc).join('<i aria-hidden="true">·</i>')}</span>`).join("")}</div>`;
    } else if (f) {
      const t = await hFeatText(f.x);
      if (t) {
        const lab = f.kind === "key" ? "Key verse" : f.kind === "most" ? `Most marked by your group · ${f.n} people` : "";
        const ref = f.x.v2 > f.x.v ? rangeLabel(f.x.b, f.x.c, f.x.v, f.x.v2) : refLabel(f.x.b, f.x.c, f.x.v);
        html = `<button class="hfv" data-a="hfgo" data-r="${f.x.b}.${f.x.c}.${f.x.v}">${lab ? `<span class="hfl">${esc(lab)}</span>` : ""}<span class="hft">“${esc(t)}”</span><span class="hfr">${esc(ref)}</span></button>`;
      }
    }
  } catch (e) { html = ""; }
  HFEAT = { k, html };
  const el = $("#hfeat"); if (el && el.innerHTML !== html) el.innerHTML = html;
}


/* ---------- v3.13 note drafts and live preview ----------
   What you type in a note is kept for that verse (or chapter) until you save it, even if you switch tabs, verses or apps. */
let NDRAFT_T = 0;
function ndraftKeep(ta) {
  if (!ta || !ta.dataset || !ta.dataset.dk) return;
  const k = ta.dataset.dk, t = ta.value;
  S.ndraft = S.ndraft || {};
  if (t.trim()) S.ndraft[k] = { t: t.slice(0, 4000), e: ta.dataset.edit || "", at: Date.now() }; else delete S.ndraft[k];
  // keep only the 30 most recent drafts
  const ks = Object.keys(S.ndraft); if (ks.length > 30) ks.sort((a, b) => S.ndraft[a].at - S.ndraft[b].at).slice(0, ks.length - 30).forEach(x => delete S.ndraft[x]);
  clearTimeout(NDRAFT_T); NDRAFT_T = setTimeout(() => { try { save(); } catch (e) {} }, 400);
}
function ndraftClear(ta) {
  const k = ta && ta.dataset ? ta.dataset.dk : null;
  if (k && S.ndraft) delete S.ndraft[k];
  if (ta) { ta.value = ""; delete ta.dataset.edit; }
  const pv = ta && ta.closest && ta.closest(".ncomp") ? $(".npv", ta.closest(".ncomp")) : null; if (pv) pv.hidden = true;
  try { save(); } catch (e) {}
}
const NPV_RX = /\*\*[^*]|==|^\s*#{1,3}\s|^\s*[-*•]\s|^\s*\d+[.)]\s|^\s*>|(^|[^\w*])\*[^*\n]+\*|(^|\W)_[^_\n]+_|(?:[1-3]\s?)?[A-Z][a-z]+\.?\s?\d+:\d/m;
function npvRender(ta) {
  const comp = ta && ta.closest && ta.closest(".ncomp"); if (!comp) return;
  const pv = $(".npv", comp); if (!pv) return;
  const t = ta.value;
  if (!t.trim() || !NPV_RX.test(t)) { pv.hidden = true; return; }
  pv.hidden = false; $(".npvb", pv).innerHTML = fmtNote(t);
}
document.addEventListener("input", e => { const ta = e.target; if (ta && ta.id === "ntext") { ndraftKeep(ta); npvRender(ta); } }, true);
// after the panel redraws, show the preview for a restored draft
new MutationObserver(() => { const ta = $("#ntext"); if (ta && ta.value && !ta.dataset.pv) { ta.dataset.pv = "1"; npvRender(ta); } }).observe(document.body, { childList: true, subtree: true });
