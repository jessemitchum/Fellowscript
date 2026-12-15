/* Fellowscript · manuscript view, pen ink, live ink and pointers (v3.5)
   Ink is saved with the word it's drawn beside (translation, verse, word number) and its points are
   measured in "em" from that word, so it lands in the right place on any screen size or text size.
   Live strokes and pointers travel as short broadcast messages on the group's private channel; nothing
   about them is stored. Finished ink is stored in the "ink" table (schema.sql, v10). */

const INKC = ["", "#b3261e", "#2f4f86", "#2e6b5e", "#7a3e5d", "#1d1d1f"];
const INKN = ["", "Red", "Blue", "Green", "Purple", "Black"];
let PEN = false, PEN_STYLUS = false, INK_OFF = false, INK_WARNED = false, GINK = {}, LIVE = {}, PTRS = {}, INK_UNDO = [], INK_RO = null;
if (!S.ink || typeof S.ink !== "object") S.ink = {};
if (S.inkCol == null) S.inkCol = 1;
if (S.inkSnap == null) S.inkSnap = true;
if (!["pen", "c", "b", "u", "h", "n"].includes(S.inkTool)) S.inkTool = "pen";
let INK_PV = null, INK_TOUCH = matchMedia("(pointer: coarse)").matches;
/* touch: one finger draws with the Pen; two fingers scroll. The other tools leave scrolling alone. */
const TOUCHES = new Map(); let TWO = null;   /* the note being written, shown in the margin before it is saved */
let INK_V12 = true;   /* false once we learn the ink table has no kind/span/body columns yet (schema v12) */
const INK_KINDS = ["c", "b", "u", "h", "n"];
/* new "On the text" switches default to on, also for people who saved a layout before they existed */
DEFLAY.text.ptr = 1; DEFLAY.text.ink = 1;
if (S.lay && S.lay.text) { if (!("ptr" in S.lay.text)) S.lay.text.ptr = 1; if (!("ink" in S.lay.text)) S.lay.text.ink = 1; }

const inkUid = () => (typeof ME !== "undefined" && ME ? ME.id : "me");
const inkInGroup = () => typeof GID !== "undefined" && !!GID && typeof PRES !== "undefined" && !!PRES;
const inkName = () => (typeof PROF !== "undefined" && PROF && typeof fullName === "function" ? fullName(PROF) : "Someone");
const inkColor = uid => (typeof pcolor === "function" ? pcolor(uid) : "#2e6b5e");
/* GMS: the leader's "everyone in Manuscript" switch for the current group ({on, at, by}) */
let GMS = { on: false, at: null, by: null };
const msGroupOn = () => typeof GID !== "undefined" && !!GID && GMS.on;
const msOptedOut = () => msGroupOn() && S.msOut === GID + "|" + GMS.at;
const msOn = () => (msGroupOn() ? !msOptedOut() : !!S.ms) && S.tr !== "BX" && S.tr !== "BOTH";
const inkTr = () => (S.tr === "KJV" ? "KJV" : S.tr === "BSB" || S.tr === "BOTH" || S.tr === "BX" ? "BSB" : null);
const PT_RE = /^-?\d{1,3}(\.\d{1,2})?,-?\d{1,3}(\.\d{1,2})?( -?\d{1,3}(\.\d{1,2})?,-?\d{1,3}(\.\d{1,2})?){0,499}$/;
function inkId() { try { return crypto.randomUUID(); } catch (e) { return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => (Math.random() * 16 | 0).toString(16)); } }

/* ---------- drawing a path ---------- */
function inkPath(p) {
  const a = String(p).split(" ").map(s => s.split(",").map(Number));
  if (!a.length) return "";
  if (a.length === 1) return `M${a[0][0]} ${a[0][1]}l.01 0`;
  let d = `M${a[0][0]} ${a[0][1]}`;
  for (let i = 1; i < a.length - 1; i++) { const mx = (a[i][0] + a[i + 1][0]) / 2, my = (a[i][1] + a[i + 1][1]) / 2; d += `Q${a[i][0]} ${a[i][1]} ${mx.toFixed(2)} ${my.toFixed(2)}`; }
  const z = a[a.length - 1]; return d + `L${z[0]} ${z[1]}`;
}
function inkTxt() { return typeof readEl !== "undefined" && readEl ? $(".txt", readEl) : null; }
function inkWordEl(tr, ref, w) {
  const [b, c, v] = String(ref).split(".").map(Number);
  if (b !== S.b || c !== S.c) return null;
  const el = $(`.v[data-v="${v}"][data-tr="${tr}"] .w[data-i="${w}"]`, readEl);
  return el && el.getClientRects().length ? el : null;
}
/* the words a mark covers, grouped into one box per line */
function inkSpanBoxes(it, txtR, em) {
  const a = inkWordEl(it.tr, it.ref, it.w); if (!a) return [];
  const n = Math.max(1, Math.min(30, it.n || 1)), v = a.closest(".v");
  const els = n === 1 ? [a] : $$(".w", v).filter(w => +w.dataset.i >= it.w && +w.dataset.i < it.w + n && w.getClientRects().length);
  const lines = [];
  for (const el of els) {
    const r = el.getBoundingClientRect(), box = { l: r.left - txtR.left, t: r.top - txtR.top, r: r.right - txtR.left, b: r.bottom - txtR.top };
    const ln = lines.find(x => Math.abs(x.t - box.t) < em * 0.5);
    if (ln) { ln.l = Math.min(ln.l, box.l); ln.r = Math.max(ln.r, box.r); ln.b = Math.max(ln.b, box.b); } else lines.push(box);
  }
  return lines;
}
function inkSvg(it, txtR, em, extra) {
  const col = INKC[it.col] || INKC[1], cls = `ink${extra && extra.cls ? " " + extra.cls : ""}`;
  if (it.k === "n") return inkNoteHTML(it, txtR, em, extra);
  if (it.k) {
    const f = n => n.toFixed(1);
    const shapes = inkSpanBoxes(it, txtR, em).map(x => {
      const w = x.r - x.l, h = x.b - x.t;
      if (it.k === "c") return `<ellipse cx="${f(x.l + w / 2)}" cy="${f(x.t + h / 2)}" rx="${f(w / 2 + em * 0.3)}" ry="${f(h / 2 + em * 0.12)}" stroke="${col}"/>`;
      if (it.k === "b") return `<rect x="${f(x.l - em * 0.14)}" y="${f(x.t - em * 0.04)}" width="${f(w + em * 0.28)}" height="${f(h + em * 0.08)}" rx="3" stroke="${col}"/>`;
      if (it.k === "u") return `<path d="M${f(x.l)} ${f(x.b + em * 0.02)}H${f(x.r)}" stroke="${col}"/>`;
      return `<rect class="hl" x="${f(x.l - em * 0.06)}" y="${f(x.t + h * 0.1)}" width="${f(w + em * 0.12)}" height="${f(h * 0.85)}" rx="2" fill="${col}"/>`;
    }).join("");
    return shapes ? `<svg class="${cls} shape" style="left:0;top:0" width="1" height="1" aria-hidden="true">${shapes}</svg>` : "";
  }
  const el = inkWordEl(it.tr, it.ref, it.w); if (!el) return "";
  const r = el.getBoundingClientRect(), x = r.left - txtR.left, y = r.top - txtR.top;
  let tag = "";
  if (extra && extra.name) {
    const a = String(it.p).split(" "), z = a[a.length - 1].split(",").map(Number);
    tag = `<span class="inktag" style="left:${(x + z[0] * em).toFixed(1)}px;top:${(y + z[1] * em).toFixed(1)}px;--pc:${extra.pc}"><i></i><b>${esc(extra.name)}</b></span>`;
  }
  return `<svg class="${cls}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px" width="1" height="1" aria-hidden="true"><path d="${inkPath(it.p)}" transform="scale(${em})" stroke="${col}" vector-effect="non-scaling-stroke"/></svg>` + tag;
}
/* a typed note sits in the margin beside its word: the left margin for words on the left half, else the right */
function inkNoteHTML(it, txtR, em, extra) {
  const el = inkWordEl(it.tr, it.ref, it.w); if (!el || !it.t) return "";
  const txt = inkTxt(), cs = getComputedStyle(txt), pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;
  const r = el.getBoundingClientRect(), left = (r.left + r.right) / 2 - txtR.left < txtR.width / 2;
  const room = (left ? pl : pr) - 14, y = r.top - txtR.top, col = INKC[it.col] || INKC[1];
  const who = extra && extra.cls === "g" && it.u && typeof nameOf === "function" ? nameOf(it.u) : "";
  const side = left ? `left:6px;width:${Math.max(0, room).toFixed(0)}px` : `right:6px;width:${Math.max(0, room).toFixed(0)}px`;
  const pv = extra && extra.cls === "pv" ? " pv" : extra && extra.cls === "g" ? " g" : "";
  if (room < 64) return `<button class="inknote dot${pv} ${left ? "l" : "r"}" style="top:${y.toFixed(1)}px;${left ? "left" : "right"}:${Math.max(2, room / 2 - 2).toFixed(0)}px;--c:${col}" data-a="inknote" data-id="${esc(it.id)}" aria-label="Note${who ? " from " + esc(who) : ""}: ${esc(it.t)}">✎</button>`;
  return `<button class="inknote ${left ? "l" : "r"}${pv}" style="top:${y.toFixed(1)}px;${side};--c:${col}" data-a="inknote" data-id="${esc(it.id)}" title="${who ? esc(who) : "Your note"}">${esc(it.t)}</button>`;
}
function inkChapterItems() {
  const out = [], pre = `${S.b}.${S.c}.`;
  if (!msOn()) return out;                         /* pen marks belong to Manuscript view; the normal Bible view stays clean */
  for (const it of Object.values(S.ink)) if (it.ref.startsWith(pre) && !(INK_PV && INK_PV.id === it.id)) out.push([it, null]);
  if (INK_PV && INK_PV.t && INK_PV.ref.startsWith(pre)) out.push([INK_PV, { cls: "pv" }]);
  if (typeof GID !== "undefined" && GID && txtOn("gmk")) for (const it of Object.values(GINK)) if (it.ref.startsWith(pre) && !S.ink[it.id]) out.push([it, { cls: "g" }]);
  if (txtOn("ink")) for (const [uid, it] of Object.entries(LIVE)) if (it.ref.startsWith(pre)) out.push([it, { cls: "live", name: it.n, pc: inkColor(uid) }]);
  return out;
}

/* ---------- the layers over the text ---------- */
function applyInk() {
  if (typeof cur === "undefined" || !cur) return;
  inkChrome();
  const txt = inkTxt(); if (!txt) return;
  let L = $(".inkl", txt);
  if (!L) {
    L = document.createElement("div"); L.className = "inkl"; L.setAttribute("aria-hidden", "true"); txt.append(L);
    const P = document.createElement("div"); P.className = "ptrl"; P.setAttribute("aria-hidden", "true"); txt.append(P);
    if (INK_RO) INK_RO.disconnect();
    if (typeof ResizeObserver === "function") { let t = 0; INK_RO = new ResizeObserver(() => { cancelAnimationFrame(t); t = requestAnimationFrame(() => { inkDrawAll(); ptrDraw(); }); }); INK_RO.observe(txt); }
  }
  inkDrawAll(); ptrDraw();
}
function inkDrawAll() {
  const txt = inkTxt(), L = txt && $(".inkl", txt); if (!L) return;
  const tr = txt.getBoundingClientRect(), em = parseFloat(getComputedStyle(txt).fontSize) || 20;
  L.innerHTML = inkChapterItems().map(([it, ex]) => inkSvg(it, tr, em, ex)).join("");
  /* notes next to each other in the same margin stack instead of overlapping */
  for (const side of ["l", "r"]) {
    let low = -1e9;
    $$(`.inknote.${side}`, L).sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top)).forEach(n => {
      const t = parseFloat(n.style.top); if (t < low) n.style.top = low + "px";
      low = parseFloat(n.style.top) + n.offsetHeight + 6;
    });
  }
}

/* Manuscript and Pen buttons beside the chapter title */
function inkChrome() {
  document.body.classList.toggle("ms", msOn());
  const chh = $(".chh", readEl); if (!chh) return;
  let bar = $(".msbar", chh);
  if (!bar) { bar = document.createElement("div"); bar.className = "msbar"; chh.append(bar); }
  const canMs = S.tr !== "BX" && S.tr !== "BOTH", canPen = !!inkTr() && msOn();
  if (PEN && !canPen) { PEN = false; STROKE = null; penBar(); }
  bar.innerHTML = (canMs ? `<button class="msb" data-a="mstog" aria-pressed="${msOn()}" aria-haspopup="${typeof isLeader === "function" && isLeader() && GID ? "menu" : "false"}" title="Just the words, with wide margins for marking"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3.5" width="14" height="17" rx="1.5"/><path d="M8.5 8h7M8.5 11.5h7M8.5 15h4.5"/></svg>Manuscript${msGroupOn() ? `<span class="msg">group</span>` : ""}</button>` : "")
    + (canPen ? `<button class="msb" data-a="pentog" aria-pressed="${PEN}" title="Draw on the text with a pen or finger"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 7l3 3"/></svg>Pen</button>` : "");
  if (typeof audHeader === "function") audHeader();
}

/* ---------- the pen ---------- */
const PEN_T = [["pen", "Pen", '<path d="M4 20l4-1 11-11-3-3L5 16z"/>'], ["c", "Circle", '<ellipse cx="12" cy="12" rx="8" ry="6"/>'], ["b", "Box", '<rect x="4" y="7" width="16" height="10" rx="1.5"/>'], ["u", "Underline", '<path d="M5 19h14M8 5v6a4 4 0 008 0V5"/>'], ["h", "Highlight", '<path d="M4 20h16M7 15l8-8 3 3-8 8H7z"/>'], ["n", "Note", '<path d="M5 4h14v11l-5 5H5z"/><path d="M14 20v-5h5"/>']];
const PEN_IC = { undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 010 11H11"/>', more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>' };
/* one row: the six tools, the color you're marking with, Undo, More, Done */
function penBar() {
  let bar = $("#penbar");
  if (!PEN) { if (bar) bar.remove(); inkPopClose(); document.body.classList.remove("pen", "toolpen"); return; }
  document.body.classList.add("pen");
  document.body.classList.toggle("toolpen", S.inkTool === "pen");
  if (!bar) { bar = document.createElement("div"); bar.id = "penbar"; bar.setAttribute("role", "toolbar"); bar.setAttribute("aria-label", "Marking tools"); document.body.append(bar); }
  const hint = S.inkTool === "pen" ? (INK_TOUCH && !PEN_STYLUS ? "Draw with one finger · scroll with two" : S.inkSnap ? "Draw on the text · circles and lines tidy up" : "Draw on the text") : S.inkTool === "n" ? "Tap a word to add a note" : "Tap a word, or drag across words";
  bar.innerHTML = `<div class="pbrow">
    <div class="ptools" role="group" aria-label="Tool">${PEN_T.map(([k, t, ic]) => `<button class="ptool" data-a="pentool" data-k="${k}" aria-pressed="${S.inkTool === k}" aria-label="${t}" title="${t}"><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg><span>${t}</span></button>`).join("")}</div>
    <span class="psep" aria-hidden="true"></span>
    <button class="ptool pcolb" data-a="pencolm" aria-haspopup="menu" aria-label="Color: ${INKN[S.inkCol]}. Change color" title="Color"><i style="--c:${INKC[S.inkCol]}"></i><span>Color</span></button>
    <button class="ptool" data-a="penundo" aria-label="Undo" title="Undo"${INK_UNDO.length ? "" : " disabled"}><svg viewBox="0 0 24 24" aria-hidden="true">${PEN_IC.undo}</svg><span>Undo</span></button>
    <button class="ptool" data-a="penmore" aria-haspopup="menu" aria-label="More: sharing, neat marks, clear" title="More"><svg viewBox="0 0 24 24" aria-hidden="true">${PEN_IC.more}</svg><span>More</span></button>
    <button class="pdone2" data-a="pentog">Done</button></div>
    <div class="phint2">${hint}</div>`;
}
/* small menus that open above the pen bar */
function inkPop(btn, html) {
  let m = $("#msmenu"); if (m) { const same = m.dataset.for === btn.dataset.a; m.remove(); if (same) return null; }
  m = document.createElement("div"); m.id = "msmenu"; m.setAttribute("role", "menu"); m.dataset.for = btn.dataset.a; m.innerHTML = html;
  document.body.append(m);
  const r = btn.getBoundingClientRect();
  m.style.top = Math.max(10, r.top - m.offsetHeight - 10) + "px";
  m.style.left = Math.max(10, Math.min(innerWidth - m.offsetWidth - 10, r.left + r.width / 2 - m.offsetWidth / 2)) + "px";
  setTimeout(() => document.addEventListener("pointerdown", function off(e) { if (!e.target.closest("#msmenu") && !e.target.closest("[data-a=pencolm],[data-a=penmore]")) { inkPopClose(); document.removeEventListener("pointerdown", off, true); } }, true), 0);
  return m;
}
function inkPopClose() { const m = $("#msmenu"); if (m) m.remove(); }
function penColMenu(btn) {
  inkPop(btn, `<div class="mmhd">Marking color</div><div class="pcolgrid">${[1, 2, 3, 4, 5].map(i => `<button role="menuitemradio" data-a="pencol" data-c="${i}" aria-checked="${S.inkCol === i}"><i style="--c:${INKC[i]}"></i>${INKN[i]}</button>`).join("")}</div>`);
}
function penMoreMenu(btn) {
  const inG = typeof GID !== "undefined" && GID, n = Object.keys(S.ink).length;
  inkPop(btn, `${inG ? `<button role="menuitem" data-a="mkvis" data-g="${S.mkGroup ? 0 : 1}"><b>${S.mkGroup ? "Your group sees your marks" : "Only you see your marks"}</b><span>${S.mkGroup ? "Tap to keep them to yourself" : "Tap to share them with your group"}</span></button>` : ""}
    <button role="menuitemcheckbox" data-a="pensnap" aria-checked="${!!S.inkSnap}"><b>Neat marks: ${S.inkSnap ? "on" : "off"}</b><span>${S.inkSnap ? "Pen circles and lines tidy up" : "Pen marks stay as you draw them"}</span></button>
    <button role="menuitem" data-a="penclr"${n ? "" : " disabled"}><b>Clear my marks…</b><span>${n ? "This chapter or everywhere" : "Nothing to clear yet"}</span></button>`);
}
let STROKE = null, LIVE_T = 0;
function inkWords() { const txt = inkTxt(); return txt ? $$(".w", txt).filter(w => { const v = w.closest(".v"); return v && (v.dataset.tr === "BSB" || v.dataset.tr === "KJV") && w.getClientRects().length; }) : []; }
function inkNearest(x, y, words) {
  let best = null, bd = 1e12;
  for (const w of words) { const r = w.getBoundingClientRect(), cx = Math.max(r.left, Math.min(x, r.right)), cy = Math.max(r.top, Math.min(y, r.bottom)), d = (cx - x) ** 2 + (cy - y) ** 2 * 1.6; if (d < bd) { bd = d; best = w; } }
  return best;
}
function inkAnchor(w) {
  const v = w.closest(".v"); return { tr: v.dataset.tr, ref: `${S.b}.${S.c}.${v.dataset.v}`, w: +w.dataset.i, el: w };
}
function inkRel(pts, a, em) {
  const r = a.el.getBoundingClientRect(), out = []; let lx = 1e9, ly = 1e9;
  for (const [x, y] of pts) {
    const ex = (x - r.left) / em, ey = (y - r.top) / em;
    if (out.length && Math.hypot(ex - lx, ey - ly) < 0.06) continue;
    out.push(`${Math.max(-999, Math.min(999, ex)).toFixed(2)},${Math.max(-999, Math.min(999, ey)).toFixed(2)}`); lx = ex; ly = ey;
    if (out.length >= 500) break;
  }
  return out.join(" ").replace(/\.00(?=[, ]|$)/g, "").replace(/(\.\d)0(?=[, ]|$)/g, "$1");
}
function penDown(e) {
  if (!PEN || e.button > 0) return;
  if (e.pointerType === "touch") {
    INK_TOUCH = true; TOUCHES.set(e.pointerId, [e.clientX, e.clientY]);
    if (TOUCHES.size >= 2 && S.inkTool === "pen" && !PEN_STYLUS) {   /* a second finger: stop drawing and scroll instead */
      if (STROKE) { const st = STROKE; STROKE = null; const sv = $("#penlive"); if (sv) sv.remove(); inkSel(true); if (!st.tool) inkSendLive(true, st, null); }
      const ys = [...TOUCHES.values()].map(p => p[1]); TWO = { y: ys.reduce((a, b) => a + b, 0) / ys.length };
      e.preventDefault(); return;
    }
  }
  /* with a stylus (Apple Pencil and the like), the pen draws and a finger still scrolls */
  if (e.pointerType === "pen" && !PEN_STYLUS) { PEN_STYLUS = true; document.body.classList.add("stylus"); }
  if (e.pointerType === "touch" && PEN_STYLUS) return;
  const txt = inkTxt(); if (!txt || !txt.contains(e.target) && !e.target.closest(".col")) return;
  if (e.target.closest(".chh,.chnav,button,a,input,textarea,.inknote,#inkpop")) return;
  e.preventDefault(); e.stopPropagation();
  const words = inkWords(); if (!words.length) return;
  const em = parseFloat(getComputedStyle(txt).fontSize) || 20;
  const a = inkAnchor(inkNearest(e.clientX, e.clientY, words));
  if (S.inkTool !== "pen") { STROKE = { id: e.pointerId, tool: S.inkTool, a, b: a, words, em, touch: e.pointerType === "touch", x0: e.clientX, y0: e.clientY }; if (!STROKE.touch) { try { e.target.setPointerCapture(e.pointerId); } catch (x) {} inkSel(); } return; }
  STROKE = { id: e.pointerId, pts: [[e.clientX, e.clientY]], words, em, a, col: S.inkCol };
  try { e.target.setPointerCapture(e.pointerId); } catch (x) {}
  let svg = $("#penlive");
  if (!svg) { svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.id = "penlive"; svg.innerHTML = `<path/>`; document.body.append(svg); }
  const p = svg.firstChild; p.setAttribute("stroke", INKC[S.inkCol]); p.setAttribute("d", "");
}
function penMove(e) {
  if (e.pointerType === "touch" && TOUCHES.has(e.pointerId)) {
    TOUCHES.set(e.pointerId, [e.clientX, e.clientY]);
    if (TWO && TOUCHES.size >= 2) { const ys = [...TOUCHES.values()].map(p => p[1]), y = ys.reduce((a, b) => a + b, 0) / ys.length; readEl.scrollTop -= y - TWO.y; TWO.y = y; e.preventDefault(); return; }
  }
  if (!STROKE || e.pointerId !== STROKE.id) return;
  e.preventDefault();
  if (STROKE.tool) {   /* drag across words in the same verse */
    /* on a phone, a finger that moves up or down is scrolling, not marking */
    if (STROKE.touch && (STROKE.scroll || Math.abs(e.clientY - STROKE.y0) > 14 && Math.abs(e.clientY - STROKE.y0) > Math.abs(e.clientX - STROKE.x0))) { STROKE.scroll = true; inkSel(true); return; }
    if (STROKE.tool === "n") return;
    const v = STROKE.a.el.closest(".v"), el = inkNearest(e.clientX, e.clientY, STROKE.words.filter(w => w.closest(".v") === v));
    if (el && el !== STROKE.b.el) { STROKE.b = inkAnchor(el); inkSel(); }
    return;
  }
  const ev = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  for (const c of ev.length ? ev : [e]) STROKE.pts.push([c.clientX, c.clientY]);
  if (STROKE.pts.length > 1500) STROKE.pts.length = 1500;
  const svg = $("#penlive"); if (svg) svg.firstChild.setAttribute("d", "M" + STROKE.pts.map(q => q[0] + " " + q[1]).join("L"));
  const now = Date.now();
  if (now - LIVE_T > 120) { LIVE_T = now; inkSendLive(false); }
}
function penUp(e) {
  if (e.pointerType === "touch") { TOUCHES.delete(e.pointerId); if (TOUCHES.size < 2 && TWO) { if (!TOUCHES.size) TWO = null; e.preventDefault(); return; } }
  if (!STROKE || e.pointerId !== STROKE.id) return;
  e.preventDefault(); e.stopPropagation();
  const st = STROKE; STROKE = null;
  if (st.tool) { inkSel(true); if (!st.scroll) inkToolDone(st); return; }
  const svg = $("#penlive"); if (svg) svg.remove();
  if (st.pts.length < 2) { inkSendLive(true, st, null); return; }
  if (S.inkSnap && inkSnap(st)) return;
  /* save it beside the word nearest its middle, so it stays with the words it's about */
  let sx = 0, sy = 0; for (const [x, y] of st.pts) { sx += x; sy += y; }
  const a = inkAnchor(inkNearest(sx / st.pts.length, sy / st.pts.length, st.words));
  const p = inkRel(st.pts, a, st.em); if (!PT_RE.test(p)) { inkSendLive(true, st, null); return; }
  const it = { id: inkId(), tr: a.tr, ref: a.ref, w: a.w, col: st.col, p, at: Date.now() };
  S.ink[it.id] = it; save(); INK_UNDO.push({ ink: it.id }); inkSaveCloud(it);
  inkSendLive(true, st, it); inkDrawAll(); penBar(); inkMsTick();
}
/* a rough circle around one word, or a line under words, becomes a neat circle or underline */
function inkSnap(st) {
  const xs = st.pts.map(p => p[0]), ys = st.pts.map(p => p[1]), em = st.em;
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = x1 - x0, h = y1 - y0;
  const f = st.pts[0], l = st.pts[st.pts.length - 1], closed = Math.hypot(f[0] - l[0], f[1] - l[1]) <= 0.45 * Math.max(w, h);
  let els = null, k = "";
  if (closed && h < 2.6 * em && h > 0.5 * em && w > 0.6 * em) {
    const inside = st.words.filter(el => { const r = el.getBoundingClientRect(), cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2; return cx > x0 && cx < x1 && cy > y0 && cy < y1; });
    if (inside.length === 1) { els = inside; k = "c"; }
  } else if (h < 0.6 * em && w > 0.9 * em) {
    const ym = (y0 + y1) / 2;
    let under = st.words.filter(el => { const r = el.getBoundingClientRect(), ov = Math.min(r.right, x1) - Math.max(r.left, x0); return ov > 0.5 * r.width && r.bottom > ym - 0.9 * em && r.bottom < ym + 0.45 * em; });
    if (under.length) { const v = under[0].closest(".v"); under = under.filter(x => x.closest(".v") === v); }
    if (under.length && under.length <= 15) { els = under; k = "u"; }
  }
  if (!els) return false;
  const a = inkAnchor(els[0]), it = { id: inkId(), tr: a.tr, ref: a.ref, w: Math.min(...els.map(x => +x.dataset.i)), col: st.col, p: "0,0", k, n: els.length, at: Date.now() };
  inkAdd(it, st);
  return true;
}
function inkAdd(it, st) {
  S.ink[it.id] = it; save(); INK_UNDO.push({ ink: it.id }); inkSaveCloud(it);
  inkSendLive(true, st || { a: null }, it); inkDrawAll(); penBar(); inkMsTick();
}
function inkRemove(it) {
  delete S.ink[it.id]; save(); INK_UNDO.push({ clr: [it] }); inkDelCloud(it.id); inkSend({ k: "inkdel", id: it.id }); inkDrawAll(); penBar(); inkMsTick();
}
/* the words picked so far with Circle, Box, Underline, Highlight or Note */
function inkSel(clear) {
  $$(".w.inksel", readEl).forEach(w => w.classList.remove("inksel"));
  if (clear || !STROKE || !STROKE.tool) return;
  const v = STROKE.a.el.closest(".v"), lo = Math.min(STROKE.a.w, STROKE.b.w), hi = Math.max(STROKE.a.w, STROKE.b.w);
  $$(".w", v).forEach(w => { const i = +w.dataset.i; if (i >= lo && i <= hi) w.classList.add("inksel"); });
}
function inkToolDone(st) {
  const lo = Math.min(st.a.w, st.b.w), hi = Math.max(st.a.w, st.b.w), n = Math.min(30, hi - lo + 1);
  if (st.tool === "n") { inkNoteOpen(null, st.a); return; }
  /* tapping the same words with the same tool takes the mark off again */
  const same = Object.values(S.ink).find(x => x.k === st.tool && x.tr === st.a.tr && x.ref === st.a.ref && x.w === lo && (x.n || 1) === n);
  if (same) { inkRemove(same); return; }
  inkAdd({ id: inkId(), tr: st.a.tr, ref: st.a.ref, w: lo, col: S.inkCol, p: "0,0", k: st.tool, n, at: Date.now() });
}
/* writing or changing a note */
function inkNoteOpen(id, a) {
  inkNoteClose();
  const it = id ? (S.ink[id] || GINK[id]) : null, mine = !it || !!S.ink[id];
  const el = it ? inkWordEl(it.tr, it.ref, it.w) : a.el; if (!el) return;
  const p = document.createElement("div"); p.id = "inkpop"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "Note");
  p.dataset.id = id || ""; if (a) { p.dataset.tr = a.tr; p.dataset.ref = a.ref; p.dataset.w = a.w; }
  const who = it && !mine && typeof nameOf === "function" ? nameOf(it.u) : "";
  const col0 = it ? it.col : S.inkCol;
  p.innerHTML = mine ? `<b>Note beside “${esc(el.textContent)}”</b><textarea class="field" maxlength="140" rows="3" placeholder="What do you notice?">${it ? esc(it.t || "") : ""}</textarea>
    <div class="inkpvrow"><span class="pcols">${[1, 2, 3, 4, 5].map(i => `<button class="pcol sm" data-a="inkncol" data-c="${i}" style="--c:${INKC[i]}" aria-label="${INKN[i]}" aria-pressed="${col0 === i}"></button>`).join("")}</span><span class="sp"></span><span class="inkcnt">${it ? (it.t || "").length : 0}/140</span></div>
    <p class="inkpvnote" hidden></p><div class="frow"><button class="btn" data-a="inknsave">Save</button>${it ? `<button class="btn ghost" data-a="inkndel">Delete</button>` : ""}<span class="sp"></span><button class="linkb" data-a="inknx">Cancel</button></div>`
    : `<b>${esc(who || "Someone")}’s note beside “${esc(el.textContent)}”</b><p>${esc(it.t || "")}</p><div class="frow"><span class="sp"></span><button class="linkb" data-a="inknx">Close</button></div>`;
  document.body.append(p);
  const ta = $("textarea", p);
  if (ta) {
    const anc = it ? { tr: it.tr, ref: it.ref, w: it.w } : { tr: a.tr, ref: a.ref, w: a.w };
    INK_PV = { id: id || "pv", ...anc, col: col0, p: "0,0", k: "n", n: 1, t: it ? it.t || "" : "" };
    ta.addEventListener("input", () => { INK_PV.t = ta.value.slice(0, 140); $(".inkcnt", p).textContent = INK_PV.t.length + "/140"; inkNotePv(); });
    inkNotePv();
  }
  inkPopPlace();
  if (ta) ta.focus();
}
/* show the note in the margin while it's written, exactly as it will look once saved */
function inkNotePv() {
  inkDrawAll();
  const p = $("#inkpop"), L = inkTxt() && $(".inkl", inkTxt()), n = L && $(".inknote.pv", L), msg = p && $(".inkpvnote", p);
  if (!msg) return;
  if (n && n.classList.contains("dot")) { msg.hidden = false; msg.textContent = "This screen’s margins are narrow, so the note shows as ✎ beside the word. Tap it to read. On wider screens it’s written in the margin."; }
  else if (INK_PV && INK_PV.t && !n) { msg.hidden = false; msg.textContent = "Scroll so the word is on screen to see how the note will look."; }
  else msg.hidden = true;
  inkPopPlace();
}
/* keep the box beside the word without covering the note in the margin */
function inkPopPlace() {
  const p = $("#inkpop"); if (!p || !INK_PV) return;
  const el = inkWordEl(INK_PV.tr, INK_PV.ref, INK_PV.w); if (!el) return;
  const r = el.getBoundingClientRect(), txt = inkTxt(), tr = txt.getBoundingClientRect(), n = $(".inkl .inknote.pv", txt);
  let top = r.bottom + 10;
  if (n) top = Math.max(top, n.getBoundingClientRect().bottom + 10);
  if (top + p.offsetHeight > innerHeight - 10) top = Math.max(10, r.top - p.offsetHeight - 10);
  const cs = getComputedStyle(txt), lo = tr.left + (parseFloat(cs.paddingLeft) || 0);
  p.style.top = top + "px";
  p.style.left = Math.max(10, Math.min(innerWidth - p.offsetWidth - 10, Math.max(lo, r.left - 40))) + "px";
}
function inkNoteClose() { const p = $("#inkpop"); if (p) p.remove(); if (INK_PV) { INK_PV = null; inkDrawAll(); } }
function inkNoteSave(del) {
  const p = $("#inkpop"); if (!p) return;
  const id = p.dataset.id, t = (($("textarea", p) || {}).value || "").trim().slice(0, 140), col = INK_PV ? INK_PV.col : S.inkCol;
  inkNoteClose();
  if (id && S.ink[id]) {
    const it = S.ink[id];
    if (del || !t) { inkRemove(it); return; }
    S.ink[id] = { ...it, t, col }; save(); inkSaveCloud(S.ink[id]); inkSendLive(true, { a: null }, S.ink[id]); inkDrawAll(); return;
  }
  if (!t || del) return;
  inkAdd({ id: inkId(), tr: p.dataset.tr, ref: p.dataset.ref, w: +p.dataset.w, col, p: "0,0", k: "n", n: 1, t, at: Date.now() });
}
/* while a manuscript-study step is on the TV, new marks update the most-marked words there */
let INK_MS_T = 0;
function inkMsTick() { clearTimeout(INK_MS_T); INK_MS_T = setTimeout(() => { if (typeof lMsTick === "function") lMsTick(); }, 700); }
/* clear my pen marks, on this chapter or everywhere (Undo brings them back) */
function inkMine(all) { const pre = `${S.b}.${S.c}.`; return Object.values(S.ink).filter(it => all || it.ref.startsWith(pre)); }
function penClearMenu(btn) {
  inkPopClose(); btn = $("#penbar [data-a=penmore]") || btn;
  let m;
  const here = inkMine(false).length, all = inkMine(true).length;
  m = document.createElement("div"); m.id = "msmenu"; m.setAttribute("role", "menu");
  const ch = (typeof B !== "undefined" && B[S.b] ? B[S.b][0] + " " : "") + S.c;
  m.innerHTML = `<button role="menuitem" data-a="penclrc"${here ? "" : " disabled"}><b>Clear my pen marks in ${esc(ch)}</b><span>${here} pen mark${here === 1 ? "" : "s"} · Undo brings them back</span></button>
    <button role="menuitem" data-a="penclra"${all ? "" : " disabled"}><b>Clear all my pen marks</b><span>${all} in every book · Undo brings them back</span></button>
`;
  document.body.append(m);
  const r = btn.getBoundingClientRect();
  m.style.top = Math.max(10, r.top - m.offsetHeight - 8) + "px";
  m.style.left = Math.max(10, Math.min(innerWidth - m.offsetWidth - 10, r.left + r.width / 2 - m.offsetWidth / 2)) + "px";
  setTimeout(() => document.addEventListener("pointerdown", function off(e) { if (!e.target.closest("#msmenu")) { const x = $("#msmenu"); if (x) x.remove(); document.removeEventListener("pointerdown", off, true); } }, true), 0);
}
function penClear(all) {
  const items = inkMine(all); if (!items.length) return;
  const ids = items.map(it => it.id);
  for (const id of ids) delete S.ink[id];
  save(); INK_UNDO.push({ clr: items });
  inkSend({ k: "inkclr", ids: ids.slice(0, 400) });
  if (typeof SB !== "undefined" && SB && ME && !INK_OFF) for (let i = 0; i < ids.length; i += 100) SB.from("ink").delete().in("id", ids.slice(i, i + 100)).then(({ error }) => { if (error) inkFail(error); });
  inkDrawAll(); penBar();
  toast(`Cleared ${ids.length} pen mark${ids.length === 1 ? "" : "s"}`);
}
function penUndo() {
  const u = INK_UNDO.pop(); if (!u) return;
  if (u.clr) {
    for (const it of u.clr) S.ink[it.id] = it;
    save();
    if (typeof SB !== "undefined" && SB && ME && !INK_OFF) for (let i = 0; i < u.clr.length; i += 100) SB.from("ink").upsert(u.clr.slice(i, i + 100).map(inkRow)).then(({ error }) => { if (error) inkFail(error); });
    if (S.mkGroup) for (const it of u.clr.slice(0, 200)) inkSend({ k: "ink", done: 1, item: inkWire(it) });
    inkDrawAll(); penBar(); inkMsTick(); return;
  }
  if (u.ink) { const it = S.ink[u.ink]; if (it) { delete S.ink[u.ink]; save(); inkDelCloud(u.ink); inkSend({ k: "inkdel", id: u.ink }); } inkDrawAll(); }
  else if (u.mk) for (const [key, prev] of u.mk) setMark("style", key, prev);
  penBar();
}

/* ---------- live strokes and pointers (broadcast, nothing stored) ---------- */
function inkSend(payload) {
  if (!inkInGroup()) return;
  try { PRES.send({ type: "broadcast", event: "fs", payload: { ...payload, u: inkUid(), n: inkName() } }); } catch (e) {}
}
const inkWire = it => { const o = { id: it.id, tr: it.tr, ref: it.ref, w: it.w, col: it.col, p: it.p }; if (it.k) { o.k = it.k; o.n = it.n || 1; } if (it.k === "n") o.t = it.t || ""; return o; };
function inkSendLive(done, st, item) {
  st = st || STROKE; if (!st) return;
  if (!S.mkGroup) return;                          /* "Only me": nobody sees it, not even while drawing */
  if (done) { inkSend({ k: "ink", done: 1, item: item ? inkWire(item) : null }); return; }
  const p = inkRel(st.pts, st.a, st.em); if (!PT_RE.test(p)) return;
  inkSend({ k: "ink", tr: st.a.tr, ref: st.a.ref, w: st.a.w, col: st.col, p });
}
let PTR_T = 0, PTR_LAST = "";
function ptrMove(e) {
  if (e.pointerType !== "mouse" || STROKE || !inkInGroup() || !txtOn("cur")) return;
  const now = Date.now(); if (now - PTR_T < 160) return; PTR_T = now;
  const txt = inkTxt(); if (!txt) return;
  const r0 = txt.getBoundingClientRect();
  if (e.clientX < r0.left - 60 || e.clientX > r0.right + 60 || e.clientY < r0.top || e.clientY > r0.bottom) return ptrLeave();
  const words = inkWords(); if (!words.length) return;
  const el = e.target.closest && e.target.closest(".w") && words.includes(e.target.closest(".w")) ? e.target.closest(".w") : inkNearest(e.clientX, e.clientY, words);
  const a = inkAnchor(el), em = parseFloat(getComputedStyle(txt).fontSize) || 20, r = el.getBoundingClientRect();
  const x = +((e.clientX - r.left) / em).toFixed(2), y = +((e.clientY - r.top) / em).toFixed(2);
  const key = `${a.tr}|${a.ref}|${a.w}|${x}|${y}`; if (key === PTR_LAST) return; PTR_LAST = key;
  inkSend({ k: "ptr", tr: a.tr, ref: a.ref, w: a.w, x, y });
}
function ptrLeave() { if (PTR_LAST && PTR_LAST !== "off") { PTR_LAST = "off"; inkSend({ k: "ptr", off: 1 }); } }
function ptrDraw() {
  const txt = inkTxt(), P = txt && $(".ptrl", txt); if (!P) return;
  if (!txtOn("ptr") || !txtOn("cur")) { P.innerHTML = ""; return; }
  const tr = txt.getBoundingClientRect(), em = parseFloat(getComputedStyle(txt).fontSize) || 20, now = Date.now();
  let h = "";
  for (const [uid, p] of Object.entries(PTRS)) {
    if (now - p.at > 6000) { delete PTRS[uid]; continue; }
    const el = inkWordEl(p.tr, p.ref, p.w); if (!el) continue;
    const r = el.getBoundingClientRect(), x = r.left - tr.left + p.x * em, y = r.top - tr.top + p.y * em;
    h += `<span class="ptr" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--pc:${inkColor(uid)}"><svg viewBox="0 0 20 22" width="18" height="20"><path d="M2 2l15 8-6.5 1.6L7.5 18z"/></svg><b>${esc(p.n || "Someone")}</b></span>`;
  }
  P.innerHTML = h;
}
setInterval(() => { if (Object.keys(PTRS).length) ptrDraw(); let ch = false; for (const [u, it] of Object.entries(LIVE)) if (Date.now() - it.at > 8000) { delete LIVE[u]; ch = true; } if (ch) inkDrawAll(); }, 1500);

const okRef = r => /^\d{1,2}\.\d{1,3}\.\d{1,3}$/.test(String(r || ""));
const okTr = t => t === "BSB" || t === "KJV";
function inkRecv(m) {
  if (!m || typeof m !== "object" || !m.u || (typeof ME !== "undefined" && ME && m.u === ME.id)) return;
  if (typeof PEERS !== "undefined" && PEERS && !PEERS[m.u] && typeof MEMBERS !== "undefined" && !MEMBERS.some(x => x.id === m.u)) return;
  const n = String(m.n || "Someone").slice(0, 40);
  if (m.k === "ptr") {
    if (m.off) delete PTRS[m.u];
    else if (okTr(m.tr) && okRef(m.ref) && Number.isInteger(m.w) && isFinite(m.x) && isFinite(m.y) && Math.abs(m.x) < 200 && Math.abs(m.y) < 200) PTRS[m.u] = { tr: m.tr, ref: m.ref, w: m.w, x: +m.x, y: +m.y, n, at: Date.now() };
    ptrDraw(); return;
  }
  if (m.k === "ink") {
    if (m.done) {
      delete LIVE[m.u];
      const it = m.item;
      if (it && okTr(it.tr) && okRef(it.ref) && Number.isInteger(it.w) && PT_RE.test(String(it.p)) && /^[0-9a-f-]{36}$/i.test(String(it.id)) && (!it.k || INK_KINDS.includes(it.k)) && (!GINK[it.id] || GINK[it.id].u === m.u)) {
        const g = { id: it.id, tr: it.tr, ref: it.ref, w: it.w, col: Math.min(5, Math.max(1, it.col | 0)), p: String(it.p), u: m.u };
        if (it.k) { g.k = it.k; g.n = Math.min(30, Math.max(1, it.n | 0)); } if (it.k === "n") g.t = String(it.t || "").slice(0, 140);
        GINK[it.id] = g; inkMsTick();
      }
    } else if (okTr(m.tr) && okRef(m.ref) && Number.isInteger(m.w) && PT_RE.test(String(m.p))) LIVE[m.u] = { tr: m.tr, ref: m.ref, w: m.w, col: Math.min(5, Math.max(1, m.col | 0)), p: String(m.p), n, at: Date.now() };
    inkDrawAll(); return;
  }
  if (m.k === "ms") {
    const p = PEERS[m.u], leader = (p && p.lead) || (typeof MEMBERS !== "undefined" && MEMBERS.some(x => x.id === m.u && x.role === "leader"));
    if (!leader || typeof m.at !== "string" || m.at.length > 40) return;
    GMS = { on: !!m.on, at: m.at, by: m.u };
    { inkChrome(); requestAnimationFrame(() => { inkDrawAll(); ptrDraw(); }); }
    toast(m.on ? `${n} put the group in Manuscript view` : `${n} turned off Manuscript view`);
    return;
  }
  if (m.k === "inkclr" && Array.isArray(m.ids)) { for (const id of m.ids.slice(0, 400)) if (GINK[id] && GINK[id].u === m.u) delete GINK[id]; inkDrawAll(); inkMsTick(); return; }
  if (m.k === "inkdel" && m.id) { if (GINK[m.id] && GINK[m.id].u === m.u) delete GINK[m.id]; inkDrawAll(); inkMsTick(); }
}

/* ---------- saving (Supabase table "ink"; works on this device only until it exists) ---------- */
function inkFail(error) {
  const off = /ink|relation|schema cache|does not exist/i.test((error && error.message) || "");
  if (off) INK_OFF = true;
  if (!INK_WARNED) { INK_WARNED = true; toast(off ? "Pen marks are saved on this device. To share them, run the v10 part of schema.sql in Supabase." : "Pen mark saved on this device only"); }
}
function inkRow(it) {
  const r = { id: it.id, tr: it.tr, ref: it.ref, word: it.w, color: it.col, pts: it.p, group_id: S.mkGroup && typeof GID !== "undefined" && GID ? GID : null };
  if (INK_V12) { r.kind = it.k || "pen"; r.span = it.n || 1; r.body = it.k === "n" ? it.t || "" : null; }
  return r;
}
const inkRowOf = r => { const it = { id: r.id, tr: r.tr, ref: r.ref, w: r.word, col: r.color, p: r.pts }; if (r.user_id) it.u = r.user_id; if (r.kind && r.kind !== "pen" && INK_KINDS.includes(r.kind)) { it.k = r.kind; it.n = r.span || 1; if (r.kind === "n") it.t = r.body || ""; } return it; };
const inkColErr = e => /kind|span|body|column/i.test((e && e.message) || "") && !/relation .*ink.* does not exist/i.test((e && e.message) || "");
let INK_V12_WARNED = false;
function inkSaveCloud(it) {
  if (typeof SB === "undefined" || !SB || typeof ME === "undefined" || !ME || INK_OFF) return;
  if (it.k && !INK_V12) { inkV12Warn(); return; }
  SB.from("ink").upsert(inkRow(it)).then(({ error }) => {
    if (error && INK_V12 && inkColErr(error)) { INK_V12 = false; if (it.k) inkV12Warn(); else inkSaveCloud(it); return; }
    if (error) inkFail(error);
  });
}
function inkV12Warn() { if (!INK_V12_WARNED) { INK_V12_WARNED = true; toast("Circles, boxes, highlights and notes are saved on this device. To share them, run the v12 part of schema.sql in Supabase."); } }
function inkDelCloud(id) {
  if (typeof SB === "undefined" || !SB || typeof ME === "undefined" || !ME || INK_OFF) return;
  SB.from("ink").delete().eq("id", id).then(({ error }) => { if (error) inkFail(error); });
}
async function inkSyncMine() {
  if (typeof SB === "undefined" || !SB || !ME || INK_OFF) return;
  try {
    const rows = await fetchAll(() => SB.from("ink").select("*").eq("user_id", ME.id)), seen = new Set();
    if (rows.length && !("kind" in rows[0])) INK_V12 = false;
    for (const r of rows) { const it = inkRowOf(r); delete it.u; if (!S.ink[r.id] || !S.ink[r.id].k || it.k) S.ink[r.id] = it; seen.add(r.id); }
    const up = Object.values(S.ink).filter(it => !seen.has(it.id) && (INK_V12 || !it.k)).map(inkRow);
    if (up.length) { const { error } = await SB.from("ink").upsert(up); if (error) throw error; }
    save(); inkDrawAll();
  } catch (e) { if (/ink|relation|schema cache|does not exist/i.test((e && e.message) || "")) INK_OFF = true; }
}
async function msLoadGroup() {
  GMS = { on: false, at: null, by: null };
  if (typeof SB === "undefined" || !SB || !GID) return;
  try { const { data, error } = await SB.from("groups").select("ms_view, ms_set_at").eq("id", GID).maybeSingle(); if (!error && data) GMS = { on: !!data.ms_view, at: data.ms_set_at || null, by: null }; } catch (e) {}
}
/* the groups row changed (realtime): pick up the leader's switch */
function msGroupUpdate(row) {
  if (!row || !("ms_view" in row)) return;
  const was = msOn();
  GMS = { on: !!row.ms_view, at: row.ms_set_at || null, by: GMS.by };
  if (was !== msOn()) { inkChrome(); requestAnimationFrame(() => { inkDrawAll(); ptrDraw(); }); }
}
function msSetGroup(on) {
  const at = new Date().toISOString();
  GMS = { on, at, by: inkUid() }; S.msOut = null; save();
  inkChrome(); requestAnimationFrame(() => { inkDrawAll(); ptrDraw(); });
  inkSend({ k: "ms", on: on ? 1 : 0, at });
  toast(on ? "Everyone in your group is now in Manuscript view" : "Manuscript view is off for the group");
  if (typeof SB !== "undefined" && SB && ME) SB.from("groups").update({ ms_view: on, ms_set_at: at }).eq("id", GID).then(({ error }) => {
    if (error) toast(/ms_view|column|schema cache/i.test(error.message || "") ? "People here now got it. To make it stick for everyone, run the v11 part of schema.sql in Supabase." : "Couldn't save that for the group");
  });
}
function msMenu(btn) {
  let m = $("#msmenu"); if (m) { m.remove(); return; }
  m = document.createElement("div"); m.id = "msmenu"; m.setAttribute("role", "menu");
  const g = msGroupOn();
  m.innerHTML = `<button role="menuitem" data-a="msme"><b>${msOn() ? "Turn off for me" : "Just for me"}</b><span>${g ? "Everyone else stays in Manuscript" : "Only your screen changes"}</span></button>
    <button role="menuitem" data-a="msgrp"><b>${g ? "Turn off for everyone" : "Everyone in the group"}</b><span>${g ? "Back to the normal Bible view" : "Phones, tablets and computers switch now"}</span></button>`;
  document.body.append(m);
  const r = btn.getBoundingClientRect();
  m.style.top = Math.min(innerHeight - m.offsetHeight - 10, r.bottom + 6) + "px";
  m.style.left = Math.max(10, Math.min(innerWidth - m.offsetWidth - 10, r.left)) + "px";
  setTimeout(() => document.addEventListener("pointerdown", function off(e) { if (!e.target.closest("#msmenu")) { const x = $("#msmenu"); if (x) x.remove(); document.removeEventListener("pointerdown", off, true); } }, true), 0);
}
function msToggleMine() {
  if (msGroupOn()) S.msOut = msOptedOut() ? null : GID + "|" + GMS.at;
  else S.ms = !S.ms;
  save(); inkChrome(); requestAnimationFrame(() => { inkDrawAll(); ptrDraw(); });
}
async function inkLoadGroup() {
  GINK = {}; LIVE = {}; PTRS = {};
  await msLoadGroup(); inkChrome();
  if (typeof SB === "undefined" || !SB || !ME || !GID || INK_OFF) { inkDrawAll(); return; }
  try { (await fetchAll(() => SB.from("ink").select("*").eq("group_id", GID).neq("user_id", ME.id))).forEach(r => { GINK[r.id] = inkRowOf(r); }); }
  catch (e) { if (/ink|relation|schema cache|does not exist/i.test((e && e.message) || "")) INK_OFF = true; }
  inkDrawAll();
}
function inkReset() { GINK = {}; LIVE = {}; PTRS = {}; GMS = { on: false, at: null, by: null }; inkDrawAll(); ptrDraw(); }
/* signing in also brings your pen marks across devices */
if (typeof syncMyMarks === "function") { const _sm = syncMyMarks; syncMyMarks = async function () { await _sm.apply(this, arguments); await inkSyncMine(); }; }
/* "Show my marks to" also moves your pen marks */
if (typeof reshareMarks === "function") {
  const _rs = reshareMarks;
  reshareMarks = async function () {
    await _rs.apply(this, arguments);
    if (typeof SB !== "undefined" && SB && ME && !INK_OFF) { const { error } = await SB.from("ink").update({ group_id: S.mkGroup && GID ? GID : null }).eq("user_id", ME.id); if (error) inkFail(error); }
    penBar();
  };
}

/* ---------- actions ---------- */
function inkAction(a, d) {
  switch (a) {
    case "mstog": if (typeof isLeader === "function" && isLeader() && typeof GID !== "undefined" && GID) { msMenu(d.el); return true; } msToggleMine(); return true;
    case "msme": { const x = $("#msmenu"); if (x) x.remove(); msToggleMine(); return true; }
    case "msgrp": { const x = $("#msmenu"); if (x) x.remove(); msSetGroup(!msGroupOn()); return true; }
    case "pentog": PEN = !PEN; if (PEN && S.tr === "X") { PEN = false; toast("The pen works with the BSB and KJV"); } if (PEN && !msOn()) { PEN = false; toast("Turn on Manuscript to use the pen"); } penBar(); inkChrome(); if (PEN && !S.pentip) { S.pentip = 1; save(); toast(S.inkSnap ? "Draw on the text. A circle around a word or a line under words becomes a neat mark." : "Draw on the text with your pen or finger"); } return true;
    case "pencol": S.inkCol = Math.min(5, Math.max(1, +d.c || 1)); save(); inkPopClose(); penBar(); return true;
    case "pensnap": S.inkSnap = !S.inkSnap; save(); inkPopClose(); penBar(); return true;
    case "pencolm": penColMenu(d.el); return true;
    case "penmore": penMoreMenu(d.el); return true;
    case "penundo": penUndo(); inkMsTick(); return true;
    case "pentool": S.inkTool = ["pen", "c", "b", "u", "h", "n"].includes(d.k) ? d.k : "pen"; save(); penBar(); return true;
    case "inknote": { const it = S.ink[d.id] || GINK[d.id]; if (it) inkNoteOpen(d.id); return true; }
    case "inknsave": inkNoteSave(false); return true;
    case "inkndel": inkNoteSave(true); return true;
    case "inknx": inkNoteClose(); return true;
    case "inkncol": if (INK_PV) { INK_PV.col = Math.min(5, Math.max(1, +d.c || 1)); $$("#inkpop .pcol").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.c === INK_PV.col))); inkNotePv(); } return true;
    case "penclr": penClearMenu(d.el); return true;
    case "penclrc": case "penclra": { const x = $("#msmenu"); if (x) x.remove(); penClear(a === "penclra"); return true; }
  }
  return false;
}
document.addEventListener("click", e => {
  const t = e.target.closest("[data-a]"); if (!t) return;
  if (["mstog", "msme", "msgrp", "pentog", "pencol", "pensnap", "penundo", "penclr", "penclrc", "penclra", "pencolm", "penmore", "pentool", "inknote", "inknsave", "inkndel", "inknx", "inkncol"].includes(t.dataset.a)) { e.preventDefault(); e.stopImmediatePropagation(); inkAction(t.dataset.a, Object.assign({ el: t }, t.dataset)); }
}, true);
/* while the pen is on, taps on the text draw instead of selecting words */
document.addEventListener("click", e => { if (PEN && e.target.closest && e.target.closest(".txt") && !e.target.closest(".chh,button,a")) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
document.addEventListener("pointerdown", penDown, { capture: true, passive: false });
document.addEventListener("pointermove", e => { penMove(e); ptrMove(e); }, { capture: true, passive: false });
document.addEventListener("pointerup", penUp, { capture: true, passive: false });
document.addEventListener("pointercancel", e => { TOUCHES.delete(e.pointerId); if (!TOUCHES.size) TWO = null; if (STROKE && e.pointerId === STROKE.id) { STROKE = null; inkSel(true); const s = $("#penlive"); if (s) s.remove(); } }, true);
document.addEventListener("mouseleave", ptrLeave);
document.addEventListener("keydown", e => { if ($("#inkpop") && e.target.closest && e.target.closest("#inkpop")) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); inkNoteClose(); } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); inkNoteSave(false); } return; } }, true);
document.addEventListener("keydown", e => { if (!PEN) return; if (e.key === "Escape") { PEN = false; penBar(); inkChrome(); } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") { e.preventDefault(); penUndo(); } });
if (typeof cur !== "undefined" && cur) applyInk();
