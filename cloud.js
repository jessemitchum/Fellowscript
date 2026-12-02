/* Fellowscript · shared notes, replies, reactions, highlights and live cursors (Supabase).
   Loaded before the main script; it only defines functions, which the main script calls. */
"use strict";
const CFG = window.MIMETES_CONFIG || {};
const CLOUD_ON = !!(CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase && window.supabase.createClient);
let INVITE = null;
try {
  const q = new URLSearchParams(location.search), j = (q.get("join") || "").toUpperCase().replace(/\s+/g, "");
  if (/^[A-Z]{1,3}-[A-Z0-9]{4}$/.test(j)) INVITE = j;
  if (q.has("join")) history.replaceState(null, "", location.pathname + location.hash);
} catch (e) {}
const EMOJI = ["🙏", "❤️", "💡", "👍", "❓"];
const PCOL = ["#d9482b", "#2e6b5e", "#3b6fd8", "#a347c2", "#c27a17", "#1f8a9e", "#b8336a"];
let SB = null, ME = null, PROF = null, GROUPS = [], GID = null, ROLE = null;
let GMK = {}, MK_OFF = false;
let PNAMES = {}, NOTES = {}, REPLIES = {}, REACTS = {}, GHL = {}, MEMBERS = [], PEERS = {};
let FOLLOW = null, FOLLOW_NAV = false, RT = null, PRES = null, authTok = 0, cloudMsg = "", OTP_EMAIL = "", pendingRefresh = false;
const pcolor = uid => { let h = 0; for (const ch of String(uid)) h = (h * 31 + ch.charCodeAt(0)) | 0; return PCOL[Math.abs(h) % PCOL.length]; };
const fullName = p => p && p.first_name ? `${String(p.first_name).trim()} ${String(p.last_initial || "").toUpperCase()}.` : "";
const nameOf = uid => (ME && uid === ME.id) ? "You" : (PNAMES[uid] || "Someone");
const isLeader = () => ROLE === "leader";
const groupName = () => (GROUPS.find(g => g.id === GID) || {}).name || "";

/* ---------- start / auth ---------- */
async function startCloud() {
  if (!CLOUD_ON) return;
  try {
    SB = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit" } });
    SB.auth.onAuthStateChange((ev, session) => { const u = session ? session.user : null; if ((u && u.id) !== (ME && ME.id)) { ME = u; setTimeout(afterAuth, 0); } });
    const { data } = await SB.auth.getSession();
    ME = data && data.session ? data.session.user : null;
    await afterAuth();
    await handleInvite();
    addEventListener("online", flushOutbox);
    setInterval(flushOutbox, 30000);
  } catch (e) { cloudMsg = "Couldn't reach the notes server. Your notes are kept on this device for now."; refreshMine(); }
}
async function handleInvite() {
  if (!INVITE) return;
  if (ME && PROF) {
    const code = INVITE; INVITE = null;
    const known = GROUPS.find(g => g.code === code);
    if (known) { if (known.id !== GID) await selectGroup(known.id); toast("You're in " + known.name); return; }
    const { data, error } = await SB.rpc("join_group", { group_code: code });
    if (error) { toast(/No group/.test(error.message) ? `No group has the code ${code}` : error.message); return; }
    await loadGroups(); await selectGroup(data.id); toast("Joined " + data.name); return;
  }
  S.tab = "mine"; save(); panel(); if (narrow()) openSheet();
}
async function afterAuth() {
  const tok = ++authTok;
  stopChannels(); NOTES = {}; REPLIES = {}; REACTS = {}; GHL = {}; GMK = {}; PEERS = {}; MEMBERS = []; GROUPS = []; GID = null; PROF = null; ROLE = null;
  if (!ME) { renderAll(); return; }
  try {
    const { data: p } = await SB.from("profiles").select("*").eq("id", ME.id).maybeSingle();
    if (tok !== authTok) return;
    PROF = p || null;
    if (!PROF && PENDING_JOIN) {
      const j = PENDING_JOIN;
      const { data: np, error: pe } = await SB.from("profiles").upsert({ id: ME.id, first_name: j.first, last_initial: j.last }).select().single();
      if (pe) throw pe;
      PROF = np;
      if (j.code) { const { error: je } = await SB.rpc("join_group", { group_code: j.code }); if (je) JOINMSG = /No group/.test(je.message) ? `No group has the code ${j.code}. Check the code, then tap “Start or join a group” above to try again.` : je.message; }
      PENDING_JOIN = null;
    }
    if (PROF) { PNAMES[ME.id] = fullName(PROF); await afterProfile(tok); }
  } catch (e) { cloudMsg = "Couldn't load your account. Check your connection."; }
  renderAll();
}
async function afterProfile(tok) {
  await loadGroups();
  if (tok !== authTok) return;
  await migrateLocal();
  await syncMyHighlights();
  await syncMyMarks();
  const want = S.gid && GROUPS.some(g => g.id === S.gid) ? S.gid : (GROUPS[0] && GROUPS[0].id) || null;
  await selectGroup(want);
}
let PASSAGE_OFF = false;
async function loadGroups() {
  let { data, error } = await SB.from("members").select("role, groups(id, name, code, passage, passage_note, passage_set_at, call_url)").eq("user_id", ME.id);
  if (error && /passage|column/i.test(error.message || "")) {
    // the database hasn't had the latest schema.sql yet: carry on without "This week's passage"
    PASSAGE_OFF = true;
    ({ data, error } = await SB.from("members").select("role, groups(id, name, code)").eq("user_id", ME.id));
  } else if (!error) PASSAGE_OFF = false;
  if (error) throw error;
  GROUPS = (data || []).filter(r => r.groups).map(r => ({ id: r.groups.id, name: r.groups.name, code: r.groups.code, passage: r.groups.passage || null, passage_note: r.groups.passage_note || "", passage_set_at: r.groups.passage_set_at || null, call_url: r.groups.call_url || null, role: r.role })).sort((a, b) => a.name.localeCompare(b.name));
}
async function fetchAll(make) {
  const out = []; let from = 0;
  for (;;) { const { data, error } = await make().range(from, from + 999); if (error) throw error; out.push(...data); if (data.length < 1000) break; from += 1000; }
  return out;
}
async function selectGroup(gid) {
  stopChannels();
  GID = gid || null; S.gid = GID; save();
  const g = GROUPS.find(x => x.id === GID); ROLE = g ? g.role : null;
  NOTES = {}; REPLIES = {}; REACTS = {}; GHL = {}; GMK = {}; PEERS = {}; MEMBERS = [];
  try {
    const jobs = [fetchAll(() => SB.from("notes").select("*").is("group_id", null).eq("author", ME.id))];
    if (GID) jobs.push(
      fetchAll(() => SB.from("notes").select("*").eq("group_id", GID)),
      fetchAll(() => SB.from("replies").select("*").eq("group_id", GID)),
      fetchAll(() => SB.from("reactions").select("note_id, user_id, emoji").eq("group_id", GID)),
      fetchAll(() => SB.from("highlights").select("*").eq("group_id", GID).neq("user_id", ME.id)),
      fetchAll(() => SB.from("members").select("user_id, role, profiles(first_name, last_initial)").eq("group_id", GID)));
    const [mine, notes = [], reps = [], rx = [], hls = [], mem = []] = await Promise.all(jobs);
    [...mine, ...notes].forEach(n => { NOTES[n.id] = n; });
    reps.forEach(r => { REPLIES[r.id] = r; });
    rx.forEach(addReact);
    hls.forEach(h => { GHL[hlKey(h)] = h; });
    MEMBERS = mem.map(m => ({ id: m.user_id, role: m.role, name: fullName(m.profiles) }));
    MEMBERS.forEach(m => { if (m.name) PNAMES[m.id] = m.name; });
    cloudMsg = "";
  } catch (e) { cloudMsg = "Couldn't load the group's notes. Check your connection."; }
  if (GID && !MK_OFF) { try { (await fetchAll(() => SB.from("marks").select("*").eq("group_id", GID).neq("user_id", ME.id))).forEach(m => { GMK[mkKey(m)] = m; }); } catch (e) { MK_OFF = true; } }
  startChannels();
  renderAll();
  maybeOpenPassage();
}
function stopChannels() {
  if (typeof CALL !== "undefined" && CALL) endCall(false);
  try { if (RT) SB.removeChannel(RT); } catch (e) {}
  try { if (PRES) SB.removeChannel(PRES); } catch (e) {}
  RT = null; PRES = null; PEERS = {}; FOLLOW = null;
}
function startChannels() {
  if (!SB || !ME) return;
  const up = (map, row) => { map[row.id] = row; };
  RT = SB.channel("db-" + (GID || ME.id))
    .on("postgres_changes", { event: "*", schema: "public", table: "notes", filter: "author=eq." + ME.id }, p => { if (p.new && p.new.id) up(NOTES, p.new); refreshMine(); markNotes(); });
  if (GID) {
    RT.on("postgres_changes", { event: "*", schema: "public", table: "notes", filter: "group_id=eq." + GID }, p => { if (p.new && p.new.id) up(NOTES, p.new); refreshMine(); markNotes(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "replies", filter: "group_id=eq." + GID }, p => { if (p.new && p.new.id) up(REPLIES, p.new); refreshMine(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "reactions", filter: "group_id=eq." + GID }, p => {
        if (p.eventType === "DELETE") dropReact(p.old || {}); else if (p.new) addReact(p.new); refreshMine(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "highlights", filter: "group_id=eq." + GID }, p => {
        if (p.eventType === "DELETE") { if (p.old) delete GHL[hlKey(p.old)]; }
        else if (p.new) { if (p.new.user_id === ME.id) return; if (p.new.group_id === GID) GHL[hlKey(p.new)] = p.new; else delete GHL[hlKey(p.new)]; }
        applyGHL(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "marks", filter: "group_id=eq." + GID }, p => {
        if (p.eventType === "DELETE") { if (p.old) delete GMK[mkKey(p.old)]; }
        else if (p.new) { if (p.new.user_id === ME.id) return; if (p.new.group_id === GID) GMK[mkKey(p.new)] = p.new; else delete GMK[mkKey(p.new)]; }
        if (typeof applyMarks === "function") applyMarks(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "members", filter: "group_id=eq." + GID }, () => reloadMembers())
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "groups", filter: "id=eq." + GID }, p => {
        const g = GROUPS.find(x => x.id === GID); if (!g || !p.new) return;
        const changed = p.new.passage_set_at && p.new.passage_set_at !== g.passage_set_at;
        Object.assign(g, { name: p.new.name, passage: p.new.passage || null, passage_note: p.new.passage_note || "", passage_set_at: p.new.passage_set_at || null, call_url: p.new.call_url || null });
        renderWeek(); if (changed && g.passage) toast("New passage for this week: " + passageLabel(g.passage));
      });
  }
  RT.subscribe();
  if (GID) {
    PRES = SB.channel("group:" + GID, { config: { private: true, presence: { key: ME.id } } });
    PRES.on("presence", { event: "sync" }, () => {
      const st = PRES.presenceState(), next = {};
      for (const [k, arr] of Object.entries(st)) { const m = arr && arr[arr.length - 1]; if (m && k !== ME.id) next[k] = m; }
      PEERS = next; if (typeof teachCheck === "function") teachCheck(); renderPeers(); followStep();
    }).subscribe(status => { if (status === "SUBSCRIBED") cloudMoved(true); });
  }
}
async function reloadMembers() {
  if (!GID) return;
  try {
    const mem = await fetchAll(() => SB.from("members").select("user_id, role, profiles(first_name, last_initial)").eq("group_id", GID));
    MEMBERS = mem.map(m => ({ id: m.user_id, role: m.role, name: fullName(m.profiles) }));
    MEMBERS.forEach(m => { if (m.name) PNAMES[m.id] = m.name; });
    if (!MEMBERS.some(m => m.id === ME.id)) { const gone = groupName(); await loadGroups(); await selectGroup((GROUPS[0] || {}).id); if (gone) toast(`You're no longer in ${gone}. Your notes from it are kept as private notes.`); return; }
    ROLE = (MEMBERS.find(m => m.id === ME.id) || {}).role || ROLE;
  } catch (e) {}
  refreshMine();
}

/* ---------- reactions & highlights helpers ---------- */
function addReact(r) { const a = REACTS[r.note_id] || (REACTS[r.note_id] = []); if (!a.some(x => x.user_id === r.user_id && x.emoji === r.emoji)) a.push({ user_id: r.user_id, emoji: r.emoji }); }
function dropReact(r) { const a = REACTS[r.note_id]; if (a) REACTS[r.note_id] = a.filter(x => !(x.user_id === r.user_id && x.emoji === r.emoji)); }
const hlKey = h => `${h.user_id}|${h.tr}|${h.ref}|${h.word}`;

async function syncMyHighlights() {
  try {
    const rows = await fetchAll(() => SB.from("highlights").select("*").eq("user_id", ME.id));
    const seen = new Set();
    for (const h of rows) {
      if (h.word < 0) { S.hl[h.ref] = h.color; seen.add("v|" + h.ref); }
      else { const k = `${h.tr}|${h.ref}.${h.word}`; S.whl[k] = h.color; seen.add("w|" + k); }
    }
    const up = [];
    for (const [ref, color] of Object.entries(S.hl)) if (!seen.has("v|" + ref)) up.push({ tr: "BSB", ref, word: -1, color });
    for (const [k, color] of Object.entries(S.whl)) if (!seen.has("w|" + k)) { const [tr, r] = k.split("|"), p = r.split("."); up.push({ tr, ref: p.slice(0, 3).join("."), word: +p[3], color }); }
    if (up.length) await SB.from("highlights").upsert(up.map(x => ({ ...x, user_id: ME.id, group_id: S.shareHl && GID ? GID : null })));
    save(); if (typeof refreshVerseCls === "function" && cur) render({ scroll: false });
  } catch (e) {}
}
function cloudHL(kind, key, color) {
  if (!SB || !ME || !PROF) return;
  let tr = "BSB", ref = key, word = -1;
  if (kind === "w") { const [t, r] = key.split("|"), p = r.split("."); tr = t; ref = p.slice(0, 3).join("."); word = +p[3]; }
  const q = color ? SB.from("highlights").upsert({ user_id: ME.id, tr, ref, word, color, group_id: S.shareHl && GID ? GID : null, updated_at: new Date().toISOString() })
                  : SB.from("highlights").delete().match({ user_id: ME.id, tr, ref, word });
  q.then(({ error }) => { if (error) toast("Highlight saved on this device only"); });
}
const mkKey = m => `${m.user_id}|${m.tr}|${m.ref}|${m.word}|${m.kind}`;
function mkFail(error) { const off = /marks|relation|schema cache|does not exist/i.test((error && error.message) || ""); if (off) MK_OFF = true; toast(off ? "Markup is saved on this device. To share it, run the v4 part of schema.sql in Supabase." : "Markup saved on this device only"); }
function cloudMark(kind, tr, ref, word, value) {
  if (!SB || !ME || !PROF || MK_OFF) return;
  const row = { user_id: ME.id, tr, ref, word, kind };
  const q = value ? SB.from("marks").upsert({ ...row, value: String(value).slice(0, 300), group_id: S.mkGroup && GID ? GID : null, updated_at: new Date().toISOString() })
                  : SB.from("marks").delete().match(row);
  q.then(({ error }) => { if (error) mkFail(error); });
}
async function syncMyMarks() {
  if (MK_OFF) return;
  try {
    const rows = await fetchAll(() => SB.from("marks").select("*").eq("user_id", ME.id)), seen = new Set();
    for (const m of rows) {
      if (m.kind === "style") { const k = `${m.tr}|${m.ref}.${m.word}`; S.mk[k] = m.value; seen.add("style|" + k); }
      else { const map = m.kind === "sym" ? S.sym : m.kind === "tag" ? S.tag : S.lnk; map[m.ref] = m.value; seen.add(m.kind + "|" + m.ref); }
    }
    const up = [], gid = S.mkGroup && GID ? GID : null;
    for (const [k, v] of Object.entries(S.mk)) if (!seen.has("style|" + k)) { const [tr, r] = k.split("|"), p = r.split("."); up.push({ tr, ref: p.slice(0, 3).join("."), word: +p[3], kind: "style", value: v }); }
    for (const [kind, map] of [["sym", S.sym], ["tag", S.tag], ["link", S.lnk]]) for (const [ref, v] of Object.entries(map)) if (v && !seen.has(kind + "|" + ref)) up.push({ tr: "BSB", ref, word: -1, kind, value: v });
    if (up.length) { const { error } = await SB.from("marks").upsert(up.map(x => ({ ...x, user_id: ME.id, group_id: gid }))); if (error) throw error; }
    save(); if (typeof applyMarks === "function") applyMarks();
  } catch (e) { if (/marks|relation|schema cache|does not exist/i.test((e && e.message) || "")) MK_OFF = true; }
}
async function reshareMarks() {
  if (!SB || !ME || MK_OFF) return;
  const { error } = await SB.from("marks").update({ group_id: S.mkGroup && GID ? GID : null }).eq("user_id", ME.id);
  if (error) mkFail(error); else toast(S.mkGroup ? "Your markup is visible to the group" : "Your markup is private");
}
async function reshareHighlights() {
  if (!SB || !ME) return;
  try { await SB.from("highlights").update({ group_id: S.shareHl && GID ? GID : null }).eq("user_id", ME.id); toast(S.shareHl ? "Your highlights are visible to the group" : "Your highlights are private"); }
  catch (e) { toast("Couldn't update your highlights"); }
}
function applyGHL() {
  if (!cur || typeof readEl === "undefined") return;
  $$(".gh", readEl).forEach(el => { el.classList.remove("gh"); el.style.removeProperty("--gc"); el.removeAttribute("title"); });
  if (!S.showGhl || !GID || (typeof txtOn === "function" && !txtOn("ghl"))) return;
  for (const h of Object.values(GHL)) {
    const [b, c, v] = h.ref.split(".").map(Number);
    if (b !== S.b || c !== S.c) continue;
    const els = h.word < 0 ? $$(`.v[data-v="${v}"]`, readEl) : $$(`.v[data-v="${v}"][data-tr="${h.tr}"] .w[data-i="${h.word}"]`, readEl);
    els.forEach(el => { el.classList.add("gh"); el.style.setProperty("--gc", `var(--u${h.color})`); el.title = `${nameOf(h.user_id)} highlighted this`; });
  }
}

/* ---------- live cursors ---------- */
let moveT = 0, lastPos = "";
function cloudMoved(force) {
  if (!PRES || !PROF) return;
  const pos = { n: fullName(PROF), b: S.b, c: S.c, v: S.v || 1, w: W ? W.i : -1, tr: W ? W.tr : (S.tr === "KJV" ? "KJV" : "BSB"), call: !!CALL, lead: isLeader(), at: Date.now() };
  if (isLeader() && S.teach && typeof teachSnap === "function") pos.lay = teachSnap();
  const key = [pos.b, pos.c, pos.v, pos.w, pos.tr, pos.call, JSON.stringify(pos.lay || 0)].join(".");
  if (!force && key === lastPos) return;
  lastPos = key; clearTimeout(moveT);
  moveT = setTimeout(() => { try { PRES.track(pos); } catch (e) {} }, 250);
}
function renderPeers() {
  if (typeof readEl === "undefined") return;
  $$(".pc", readEl).forEach(x => x.remove());
  const list = Object.entries(PEERS);
  for (const [uid, p] of list) {
    if (p.b !== S.b || p.c !== S.c) continue;
    let t = p.w >= 0 ? $(`.v[data-v="${p.v}"][data-tr="${p.tr}"] .w[data-i="${p.w}"]`, readEl) : null;
    if (!t) t = $(`.v[data-v="${p.v}"] .vn`, readEl);
    if (!t) continue;
    const m = document.createElement("span"); m.className = "pc"; m.style.setProperty("--pc", pcolor(uid));
    const bar = document.createElement("i"), tag = document.createElement("b"); tag.textContent = p.n || "Someone"; m.append(bar, tag);
    t.before(m);
  }
  renderWeek();
  const here = $("#here");
  if (!here) return;
  if (!list.length || !GID) { here.hidden = true; here.innerHTML = ""; return; }
  here.hidden = false;
  here.innerHTML = `<span class="hl0">Here now</span>` + list.map(([uid, p]) => `<span class="peer" style="--pc:${pcolor(uid)}"><i></i><button class="pgo" data-a="peergo" data-u="${esc(uid)}">${esc(p.n || "Someone")}${p.call ? ` <span class="oncall" title="In the video call">${IC_CAM}</span>` : ""} <small>${esc((bn(p.b).length > 9 ? ab(p.b) : bn(p.b)) + " " + p.c + ":" + p.v)}</small></button><button class="pfol" data-a="follow" data-u="${esc(uid)}" aria-pressed="${FOLLOW === uid}">${FOLLOW === uid ? "Following" : "Follow"}</button></span>`).join("");
}
function followStep() {
  if (!FOLLOW) return;
  const p = PEERS[FOLLOW]; if (!p) { FOLLOW = null; renderPeers(); toast("They left"); return; }
  if (p.b === S.b && p.c === S.c && p.v === S.v) return;
  FOLLOW_NAV = true; try { go(p.b, p.c, p.v); } finally { FOLLOW_NAV = false; }
}

/* ---------- this week's passage ---------- */
const weekGroup = () => GROUPS.find(g => g.id === GID);
function parsePassage(p) { if (!p) return null; const [b, c, vv] = String(p).split("."); const [v1, v2] = (vv || "").split("-").map(Number); return { b: +b, c: +c, v: v1 || 0, v2: v2 || 0 }; }
function passageLabel(p) { const x = parsePassage(p); return x && B[x.b] ? refLabel(x.b, x.c, x.v, x.v2) : ""; }
function passageFromText(t) {
  t = String(t || "").trim(); let v2 = 0; const r = t.match(/^(.*[:.]\s*\d+)\s*[-–—]\s*(\d+)$/); if (r) { t = r[1]; v2 = +r[2]; }
  const ref = parseRef(t); if (!ref) return null;
  return `${ref.b}.${ref.c}${ref.v ? "." + ref.v + (v2 > ref.v ? "-" + v2 : "") : ""}`;
}
function renderWeek() {
  const el = $("#wk"); if (!el) return;
  const g = weekGroup(), x = g && g.passage ? parsePassage(g.passage) : null, okP = x && B[x.b], hasCall = !!(g && g.call_url);
  if (!g || (!okP && !hasCall)) { el.hidden = true; el.innerHTML = ""; return; }
  const here = okP && S.b === x.b && S.c === x.c;
  const inCall = Object.values(PEERS).filter(p => p.call).length + (CALL ? 1 : 0);
  el.hidden = false;
  el.innerHTML = (okP ? `<span class="wkl">This week</span><b>${esc(passageLabel(g.passage))}</b>${g.passage_note ? `<span class="wkn">${esc(g.passage_note)}</span>` : ""}` : `<span class="wkl">${esc(g.name)}</span>`)
    + `<span class="sp"></span>`
    + (okP ? (here ? `<span class="wkh">You're reading it</span>` : `<button class="wkb" data-a="wkgo">Open</button>`) : "")
    + (hasCall ? (CALL ? `<button class="wkc on" data-a="callshow">${IC_CAM}<span>In call</span></button>` : `<button class="wkc${inCall ? " live" : ""}" data-a="calljoin">${IC_CAM}<span>${inCall ? `Join call · ${inCall}` : "Video call"}</span></button>`) : "");
  $$(".v.wkv", readEl).forEach(v => v.classList.remove("wkv"));
  if (here && x.v) $$(".v", readEl).forEach(v => { const n = +v.dataset.v; if (n >= x.v && n <= (x.v2 || x.v)) v.classList.add("wkv"); });
}

/* ---------- video call (Daily) ---------- */
const IC_CAM = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2.5"></rect><path d="M16 10.5l5-3v9l-5-3z"></path></svg>';
let CALL = null, CALLSIZE = "small", dailyP = null;
function loadDaily() {
  if (window.Daily || window.DailyIframe) return Promise.resolve(window.Daily || window.DailyIframe);
  if (!dailyP) dailyP = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://unpkg.com/@daily-co/daily-js"; s.crossOrigin = "anonymous"; s.onload = () => (window.Daily || window.DailyIframe) ? ok(window.Daily || window.DailyIframe) : no(new Error("no Daily")); s.onerror = () => { dailyP = null; no(new Error("load")); }; document.head.append(s); });
  return dailyP;
}
function callShell() {
  let w = $("#callw");
  if (!w) {
    w = document.createElement("section"); w.id = "callw"; w.className = "callw"; w.setAttribute("aria-label", "Video call");
    w.innerHTML = `<div class="callh"><span class="cdot"></span><b id="callt"></b><span class="sp"></span><button class="ib" data-a="callsize" aria-label="Bigger or smaller"><svg viewBox="0 0 24 24"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"></path></svg></button><button class="ib" data-a="callhide" aria-label="Hide video (stay in call)"><svg viewBox="0 0 24 24"><path d="M6 12h12"></path></svg></button><button class="cleave" data-a="callleave">Leave</button></div><div class="callf" id="callf"></div>`;
    if (narrow()) { const h = $("#here"); (h || $("#wk")).after(w); } else ($("#callslot") || document.body).append(w);
  }
  $("#callt", w).textContent = groupName() || "Video call";
  w.className = "callw " + CALLSIZE + (!narrow() && typeof winOn === "function" && winOn("call") ? " dock" : ""); document.body.classList.add("incall"); document.body.classList.toggle("incall-min", CALLSIZE === "min");
  return w;
}
async function joinCall() {
  const g = weekGroup(); if (!g || !g.call_url) return;
  if (CALL) { CALLSIZE = CALLSIZE === "min" ? "small" : CALLSIZE; callShell(); return; }
  if (!/^https:\/\/[a-z0-9-]+\.daily\.co\/[A-Za-z0-9_-]{1,64}$/.test(g.call_url)) { toast("This group's call link isn't a Daily room link"); return; }
  CALLSIZE = narrow() ? "small" : "small";
  const w = callShell(), box = $("#callf", w); box.innerHTML = `<div class="cload">Connecting…</div>`;
  const name = fullName(PROF) || "Guest";
  try {
    const D = await loadDaily();
    let frame = null;
    const style = { width: "100%", height: "100%", border: "0", display: "block" };
    for (const opts of [{ iframeStyle: style, showLeaveButton: false, showFullscreenButton: true, userName: name }, { iframeStyle: style, userName: name }, { iframeStyle: style }]) {
      try { frame = D.createFrame(box, opts); break; } catch (e) { frame = null; }
    }
    if (!frame) throw new Error("frame");
    box.querySelector(".cload")?.remove();
    CALL = { frame, kind: "daily", err: null };
    const onErr = e => { const m = (e && (e.errorMsg || (e.error && (e.error.msg || e.error.type)) || e.message)) || "unknown error"; if (CALL) CALL.err = m; callError(m); };
    frame.on("error", onErr);
    try { frame.on("load-attempt-failed", onErr); } catch (e) {}
    try { frame.on("camera-error", e => { const m = (e && (e.errorMsg || (e.error && (e.error.msg || e.error.type)))) || "camera"; callError("camera: " + m, true); }); } catch (e) {}
    frame.on("left-meeting", () => { if (CALL && CALL.err) return; endCall(true); });
    try { await frame.join({ url: g.call_url, userName: name }); }
    catch (e) { try { await frame.join({ url: g.call_url }); } catch (e2) { onErr(e2); } }
  } catch (e) {
    box.innerHTML = "";
    const f = document.createElement("iframe"); f.src = g.call_url; f.allow = "camera; microphone; fullscreen; display-capture; autoplay; speaker-selection"; f.title = "Video call"; f.style.cssText = "width:100%;height:100%;border:0;display:block";
    box.append(f); CALL = { frame: null, kind: "iframe" };
  }
  cloudMoved(true); renderWeek();
  // teaching mode: follow a leader who is in the call
  if (!isLeader() && !FOLLOW) { const lead = Object.entries(PEERS).find(([, p]) => p.call && p.lead); if (lead) { FOLLOW = lead[0]; renderPeers(); followStep(); toast(`Following ${lead[1].n || "the leader"} through the passage — tap Following to stop`); } }
}
function callError(msg, soft) {
  const g = weekGroup(), m = String(msg || "");
  let why = "The call couldn't connect.";
  if (/exist|no such room|not found|404/i.test(m)) why = "Daily says this room doesn't exist. Check the room link in your Daily dashboard (Rooms), then paste it again under Group › Video call.";
  else if (/not allowed|private|token|knock|eject|forbidden|401|403/i.test(m)) why = "This Daily room is private. In the Daily dashboard, open the room and set Privacy to Public.";
  else if (/camera|microphone|NotAllowed|permission|denied|getUserMedia|cam-in-use|mic-in-use/i.test(m)) why = "Your browser blocked the camera or microphone. Allow them for this site (on iPhone: Settings › Safari › Camera and Microphone, or tap “aA” in the address bar › Website Settings), then try again.";
  else if (/payment|billing|account|exceeded|limit|quota/i.test(m)) why = "Daily stopped the call because of an account limit. Check your Daily dashboard.";
  else if (/network|connect|ice|timeout|offline/i.test(m)) why = "The connection dropped. Check your internet and try again.";
  if (soft && CALL && !CALL.err) { toast(why); return; }
  const w = callShell(), box = $("#callf", w);
  box.innerHTML = `<div class="cerr"><b>Couldn't join the call</b><p></p><p class="cdet"></p><div class="frow"><button class="btn" data-a="callretry">Try again</button>${g && g.call_url ? `<a class="btn ghost" href="${esc(g.call_url)}" target="_blank" rel="noopener">Open in browser</a>` : ""}<button class="btn ghost" data-a="callleave">Close</button></div></div>`;
  $("p", box).textContent = why; $(".cdet", box).textContent = "Daily said: " + m;
  if (CALLSIZE === "min") { CALLSIZE = "small"; callShell(); }
}
function endCall(fromDaily) {
  const c = CALL; CALL = null;
  if (c && c.frame) { try { if (!fromDaily) c.frame.leave(); } catch (e) {} try { c.frame.destroy(); } catch (e) {} }
  $("#callw")?.remove(); document.body.classList.remove("incall", "incall-min");
  cloudMoved(true); renderWeek();
}

function maybeOpenPassage() {
  const g = weekGroup(); if (!g || !g.passage || !g.passage_set_at) return;
  S.seenWeek = S.seenWeek || {};
  if (S.seenWeek[g.id] === g.passage_set_at) return;
  S.seenWeek[g.id] = g.passage_set_at; save();
  const x = parsePassage(g.passage); if (!x || !B[x.b]) return;
  if (!(S.b === x.b && S.c === x.c)) go(x.b, x.c, x.v || 0);
  toast("This week: " + passageLabel(g.passage) + (g.passage_note ? " — " + g.passage_note : ""));
}

/* ---------- feedback ---------- */
function feedbackOv() {
  openOv(`<div class="dh"><h3>Send feedback</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db">
   <p class="tip" style="margin-top:0">What's working, what's confusing, what you wish it did? It goes straight to the person who runs Fellowscript.</p>
   <div class="comp"><textarea id="fbtext" maxlength="4000" placeholder="Type your feedback…" aria-label="Your feedback"></textarea><div class="cb"><span style="flex:1"></span><button class="btn" data-a="fbsend">Send</button></div></div>
   <p class="tip">We'll include the passage you're on and your type of device, so problems are easier to fix.</p></div>`);
}
async function sendFeedback(t) {
  const ta = $("#fbtext", dlg), msg = (ta && ta.value || "").trim(); if (!msg) { ta && ta.focus(); return; }
  const page = refLabel(S.b, S.c, S.v || 1) + " · " + S.tr, device = String(navigator.userAgent || "").slice(0, 300), name = PROF ? fullName(PROF) : null;
  if (CLOUD_ON && SB) {
    t.disabled = true; t.textContent = "Sending…";
    const { error } = await SB.from("feedback").insert({ name, message: msg.slice(0, 4000), page, device });
    if (!error) { closeOv(); toast("Thank you — feedback sent"); return; }
    t.disabled = false; t.textContent = "Send";
  }
  if (CFG.feedbackEmail) { location.href = `mailto:${encodeURIComponent(CFG.feedbackEmail)}?subject=${encodeURIComponent("Fellowscript feedback")}&body=${encodeURIComponent(msg + "\n\n—\n" + page + "\n" + device)}`; closeOv(); return; }
  toast("Couldn't send feedback just now — please try again later");
}

/* ---------- notes ---------- */
function noteList() {
  if (!CLOUD_ON || !ME || !PROF) return Object.entries(S.notes || {}).map(([id, n]) => ({ id, ref: n.r, body: n.t, author: "me", at: n.at, edited: !!n.ed, group: false, mine: true, local: true }));
  const out = [];
  for (const n of Object.values(NOTES)) {
    if (n.deleted_at) continue;
    if (n.group_id && n.group_id !== GID) continue;
    if (!n.group_id && n.author !== ME.id) continue;
    out.push({ id: n.id, ref: n.ref, body: n.body, author: n.author, at: Date.parse(n.created_at), edited: n.updated_at && Date.parse(n.updated_at) - Date.parse(n.created_at) > 2000, group: !!n.group_id, mine: n.author === ME.id, pending: !!n._pending });
  }
  for (const o of S.outbox || []) if (o.kind === "note") out.push({ id: o.id, ref: o.ref, body: o.body, author: ME.id, at: o.at, group: !!o.group_id, mine: true, pending: true });
  return out;
}
const notesAt = (b, c, v) => noteList().filter(n => n.ref === `${b}.${c}.${v}`);
function markNotes() {
  if (!cur || typeof readEl === "undefined") return;
  const set = new Set(noteList().map(n => n.ref));
  $$(".v", readEl).forEach(el => { const vn = $(".vn", el); if (vn) vn.classList.toggle("hn", set.has(`${S.b}.${S.c}.${el.dataset.v}`)); });
  renderWeek();
}
const mineShown = () => S.tab === "mine" || (typeof PTAB !== "undefined" && PTAB === "mine") || (typeof winOn === "function" && !narrow() && winOn("group"));
function renderAll() { renderWeek(); if (typeof cur === "undefined" || !cur) return; markNotes(); applyGHL(); if (typeof applyMarks === "function") applyMarks(); renderPeers(); if (mineShown()) panel(); }
function refreshMine() {
  markNotes();
  if (!mineShown()) return;
  const host = panelHost(), a = document.activeElement;
  if (host && a && host.contains(a) && /TEXTAREA|INPUT/.test(a.tagName) && a.value.trim()) { pendingRefresh = true; return; }
  pendingRefresh = false; panel();
}
document.addEventListener("focusout", () => { if (pendingRefresh) setTimeout(() => { if (pendingRefresh && !(document.activeElement && /TEXTAREA|INPUT/.test(document.activeElement.tagName) && document.activeElement.value.trim())) refreshMine(); }, 200); });
const ago = t => { const d = (Date.now() - t) / 1000; if (d < 45) return "just now"; if (d < 3600) return Math.max(1, Math.round(d / 60)) + " min ago"; if (d < 86400) return Math.round(d / 3600) + " hr ago"; if (d < 604800) return Math.round(d / 86400) + " d ago"; return new Date(t).toLocaleDateString(); };
const av = uid => { const n = nameOf(uid) === "You" ? fullName(PROF) || "You" : nameOf(uid); return `<span class="av" style="--pc:${pcolor(uid)}" aria-hidden="true">${esc(n.charAt(0) || "?")}</span>`; };

function mineView(b, c, v) {
  const ref = `${b}.${c}.${v}`;
  if (!CLOUD_ON) return localView(b, c, v);
  if (!ME) return signInView();
  if (!PROF) return nameView();
  const g = GROUPS.find(x => x.id === GID), scope = S.mscope;
  let h = `<div class="gbar">${g ? `${GROUPS.length > 1 ? `<select id="gsel" aria-label="Group">${GROUPS.map(x => `<option value="${esc(x.id)}" ${x.id === GID ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>` : `<span>Sharing with <b>${esc(g.name)}</b></span>`}` : `<span>Your notes are private until you join a group.</span>`}<span class="sp"></span><button data-a="groupov">${g ? "Group" : "Start or join a group"}</button></div>`;
  if (JOINMSG && !g) h += `<p class="tip" style="color:var(--acc);margin:-6px 0 14px">${esc(JOINMSG)}</p>`;
  if (scope === "verse") h += `<div class="comp"><textarea id="ntext" placeholder="Write a note on ${esc(refLabel(b, c, v))}…" aria-label="Your note" maxlength="4000"></textarea><div class="cb"><select id="nvis" aria-label="Who can see this note"><option value="">Only me</option>${g ? `<option value="g" ${S.lastVis !== "me" ? "selected" : ""}>${esc(g.name)}</option>` : ""}</select><span style="flex:1"></span><button class="btn" data-a="nsave">Save</button></div></div>`;
  h += `<div class="segs"><button data-a="mscope" data-s="verse" aria-pressed="${scope === "verse"}">This verse</button><button data-a="mscope" data-s="chapter" aria-pressed="${scope === "chapter"}">Whole chapter</button></div>`;
  const list = noteList().filter(n => { const p = n.ref.split(".").map(Number); return p[0] === b && p[1] === c && (scope === "chapter" || p[2] === v); })
    .sort((x, y) => (scope === "chapter" ? (+x.ref.split(".")[2] - +y.ref.split(".")[2]) : 0) || (x.at - y.at));
  if (!list.length) h += `<div class="empty" style="padding:8px 0">${scope === "verse" ? "No notes on this verse yet." : "No notes in this chapter yet."}</div>`;
  h += list.map(n => noteCard(n, scope === "chapter", c)).join("");
  if (list.length) h += `<div class="acts" style="margin-top:14px"><button class="chip" data-a="ncopy">${IC.copy}Copy ${scope === "chapter" ? "chapter" : "verse"} notes</button></div>`;
  if ((S.outbox || []).length) h += `<p class="tip" style="margin-top:14px">${S.outbox.length} waiting to send — they'll go out when you're back online.</p>`;
  if (cloudMsg) h += `<p class="tip" style="margin-top:14px">${esc(cloudMsg)}</p>`;
  return h;
}
function noteCard(n, showRef, c) {
  const reps = Object.values(REPLIES).filter(r => r.note_id === n.id && !r.deleted_at).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const rx = REACTS[n.id] || [];
  let h = `<div class="mn" data-nid="${esc(n.id)}"><div class="who">${av(n.author)}<b>${esc(n.mine ? "You" : nameOf(n.author))}</b>${n.group ? "" : `<span class="tag me">Only me</span>`}<span>${esc(ago(n.at))}${n.edited ? " · edited" : ""}${n.pending ? " · sending…" : ""}</span><span class="sp"></span>`;
  if (n.mine && !n.pending) h += `<button data-a="nedit" data-id="${esc(n.id)}">Edit</button><button data-a="ndel" data-id="${esc(n.id)}">Delete</button>`;
  else if (!n.mine && isLeader()) h += `<button data-a="nhide" data-id="${esc(n.id)}">Hide</button>`;
  h += `</div><div class="t">${showRef ? `<a class="ref rf" data-r="${esc(n.ref)}">${c}:${esc(n.ref.split(".")[2])}</a>` : ""}${esc(n.body)}</div>`;
  if (n.group && !n.pending) {
    h += `<div class="rx">${EMOJI.map(e => { const who = rx.filter(x => x.emoji === e), me = who.some(x => x.user_id === ME.id); return `<button class="rb${who.length ? " has" : ""}" data-a="react" data-id="${esc(n.id)}" data-e="${e}" aria-pressed="${me}" title="${esc(who.map(x => nameOf(x.user_id)).join(", "))}" aria-label="React ${e}${who.length ? ", " + who.length : ""}">${e}${who.length ? `<span>${who.length}</span>` : ""}</button>`; }).join("")}<span style="flex:1"></span><button class="rpl" data-a="rtoggle" data-id="${esc(n.id)}">Reply${reps.length ? ` · ${reps.length}` : ""}</button></div>`;
    if (reps.length || OPEN.has(n.id)) {
      h += `<div class="thread">${reps.map(r => `<div class="rp"><div class="who">${av(r.author)}<b>${esc(nameOf(r.author))}</b><span>${esc(ago(Date.parse(r.created_at)))}</span><span class="sp"></span>${r.author === ME.id ? `<button data-a="rdel" data-id="${esc(r.id)}">Delete</button>` : isLeader() ? `<button data-a="rhide" data-id="${esc(r.id)}">Hide</button>` : ""}</div><div class="t">${esc(r.body)}</div></div>`).join("")}
       ${OPEN.has(n.id) ? `<div class="rcomp"><textarea class="rtext" data-id="${esc(n.id)}" placeholder="Reply to ${esc(n.mine ? "your note" : nameOf(n.author))}…" maxlength="2000" rows="2" aria-label="Reply"></textarea><button class="btn" data-a="rsend" data-id="${esc(n.id)}">Send</button></div>` : ""}</div>`;
    }
  }
  return h + `</div>`;
}
const OPEN = new Set();
function localView(b, c, v) {
  const scope = S.mscope;
  let h = `<div class="gbar"><span>Notes are saved on this device. Sharing with a group needs the notes server — see the README.</span></div>`;
  if (scope === "verse") h += `<div class="comp"><textarea id="ntext" placeholder="Write a note on ${esc(refLabel(b, c, v))}…" aria-label="Your note"></textarea><div class="cb"><span style="flex:1"></span><button class="btn" data-a="nsave">Save</button></div></div>`;
  h += `<div class="segs"><button data-a="mscope" data-s="verse" aria-pressed="${scope === "verse"}">This verse</button><button data-a="mscope" data-s="chapter" aria-pressed="${scope === "chapter"}">Whole chapter</button></div>`;
  const list = noteList().filter(n => { const p = n.ref.split(".").map(Number); return p[0] === b && p[1] === c && (scope === "chapter" || p[2] === v); }).sort((x, y) => x.at - y.at);
  if (!list.length) h += `<div class="empty" style="padding:8px 0">No notes yet.</div>`;
  h += list.map(n => `<div class="mn"><div class="who"><b>You</b><span>${esc(ago(n.at))}</span><span class="sp"></span><button data-a="nedit" data-id="${esc(n.id)}">Edit</button><button data-a="ndel" data-id="${esc(n.id)}">Delete</button></div><div class="t">${scope === "chapter" ? `<a class="ref rf" data-r="${esc(n.ref)}">${c}:${esc(n.ref.split(".")[2])}</a>` : ""}${esc(n.body)}</div></div>`).join("");
  return h;
}
let PENDING_JOIN = null, EMAIL_MODE = false, JOINMSG = "";
function signInView() {
  if (!EMAIL_MODE) return joinView();
  const note = cloudMsg ? `<p class="tip" style="margin-top:10px;color:var(--acc)">${esc(cloudMsg)}</p>` : "";
  if (OTP_EMAIL) return `<div class="card"><h4>Check your email</h4><p class="tip">We sent a sign-in link to <b>${esc(OTP_EMAIL)}</b>. Open it on this device, or type the 6-digit code from the email.</p>
    <div class="frow"><input class="field" id="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="6-digit code" aria-label="Code from the email"><button class="btn" data-a="verify">Sign in</button></div>
    <button class="more" data-a="otpback" style="margin-top:10px">Use a different email</button></div>`;
  return `<div class="card"><h4>Share notes with your Bible study</h4><p class="tip">Sign in with your email — no password. Your notes, replies and highlights are saved safely and show up on all your devices.</p>
    <div class="frow"><input class="field" id="email" type="email" autocomplete="email" placeholder="you@example.com" aria-label="Email"><button class="btn" data-a="signin">Send link</button></div>${note}
    ${Object.keys(S.notes || {}).length ? `<p class="tip" style="margin-top:12px">You have ${Object.keys(S.notes).length} note${Object.keys(S.notes).length === 1 ? "" : "s"} on this device. They'll be added to your account, kept private, when you sign in.</p>` : ""}</div>`
    + `<div class="lbl">Notes on this device</div>` + localView(S.b, S.c, S.v || 1).replace(/<div class="gbar">[\s\S]*?<\/div>/, "");
}
function joinView() {
  const local = Object.keys(S.notes || {}).length;
  return `<div class="card"><h4>${INVITE ? "You're invited to a Bible study" : "Join your Bible study"}</h4><p class="tip">Your first name and last initial appear on your notes, like “Jesse M.” No email or password needed.</p>
   <div class="frow"><input class="field" id="jfirst" autocomplete="given-name" maxlength="40" placeholder="First name" aria-label="First name"><input class="field" id="jlast" maxlength="1" autocapitalize="characters" style="width:84px;text-align:center;text-transform:uppercase" placeholder="Initial" aria-label="Last initial"></div>
   <div class="frow"><input class="field" id="jcode" maxlength="10" value="${esc(INVITE || "")}" autocapitalize="characters" placeholder="Group code, e.g. WED-7KQ2" aria-label="Group code"></div>
   <div class="frow"><button class="btn" data-a="anonjoin">Join</button></div>
   ${INVITE ? "" : `<p class="tip" style="margin-top:10px">No code? Leave it blank and tap Join, then start a group and invite others.</p>`}
   <p class="tip">You stay signed in on this phone or computer. On a new device you'd join again as a new person, though your old notes stay with the group.</p>
   <p class="tip" id="jmsg" style="color:var(--acc)">${cloudMsg ? esc(cloudMsg) : ""}</p>
   ${CFG.emailSignIn ? `<button class="more" data-a="emailmode">Sign in with email instead</button>` : ""}
   ${local ? `<p class="tip" style="margin-top:12px">You have ${local} note${local === 1 ? "" : "s"} on this device. They'll be kept, private, when you join.</p>` : ""}</div>`
   + `<div class="lbl">Notes on this device</div>` + localView(S.b, S.c, S.v || 1).replace(/<div class="gbar">[\s\S]*?<\/div>/, "");
}
function nameView() {
  return `<div class="card"><h4>What should the group call you?</h4><p class="tip">Your first name and last initial appear on your notes, like “Jesse M.”</p>
   <div class="frow"><input class="field" id="pfirst" autocomplete="given-name" maxlength="40" placeholder="First name" aria-label="First name"><input class="field" id="plast" maxlength="1" style="width:76px;text-align:center;text-transform:uppercase" placeholder="M" aria-label="Last initial"></div>
   <div class="frow"><button class="btn" data-a="saveprof">Continue</button><button class="btn ghost" data-a="signout">Sign out</button></div></div>`;
}

/* ---------- offline outbox ---------- */
const netErr = e => !e || /fetch|network|Failed to|Load failed|timeout/i.test(String(e.message || e));
async function flushOutbox() {
  if (!SB || !ME || !PROF || !(S.outbox || []).length || !navigator.onLine) return;
  const left = [];
  for (const o of S.outbox) {
    try {
      if (o.kind === "note") { const { data, error } = await SB.from("notes").insert({ ref: o.ref, body: o.body, group_id: o.group_id }).select().single(); if (error) throw error; NOTES[data.id] = data; }
      else if (o.kind === "reply") { const { data, error } = await SB.from("replies").insert({ note_id: o.note_id, body: o.body }).select().single(); if (error) throw error; REPLIES[data.id] = data; }
    } catch (e) { if (netErr(e)) left.push(o); else cloudMsg = "One note couldn't be sent: " + (e.message || "unknown error"); }
  }
  S.outbox = left; save(); refreshMine();
}
async function migrateLocal() {
  const loc = Object.values(S.notes || {});
  if (!loc.length) return;
  try {
    const { error } = await SB.from("notes").insert(loc.map(n => ({ ref: n.r, body: n.t, group_id: null })));
    if (!error) { S.notes = {}; save(); toast(`Added ${loc.length} note${loc.length === 1 ? "" : "s"} from this device to your account`); }
  } catch (e) {}
}

/* ---------- export ---------- */
function download(name, text, type) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function exportNotes(fmt) {
  const list = Object.values(NOTES).filter(n => !n.deleted_at && (n.group_id === GID || (!n.group_id && n.author === ME.id))).sort((a, b) => a.ref.localeCompare(b.ref, undefined, { numeric: true }) || Date.parse(a.created_at) - Date.parse(b.created_at));
  const reps = id => Object.values(REPLIES).filter(r => r.note_id === id && !r.deleted_at).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const stamp = new Date().toISOString().slice(0, 10), gname = groupName() || "My notes";
  if (fmt === "json") {
    download(`fellowscript-${stamp}.json`, JSON.stringify({ exported: new Date().toISOString(), group: gname, members: MEMBERS, notes: list.map(n => ({ ...n, passage: refLabelOf(n.ref), author_name: PNAMES[n.author] || "", replies: reps(n.id).map(r => ({ ...r, author_name: PNAMES[r.author] || "" })), reactions: REACTS[n.id] || [] })) }, null, 2), "application/json");
  } else {
    let t = `${gname} — notes exported ${stamp}\n\n`;
    for (const n of list) { t += `${refLabelOf(n.ref)} · ${n.author === ME.id ? fullName(PROF) : PNAMES[n.author] || "Someone"}${n.group_id ? "" : " (private)"}\n${n.body}\n`; for (const r of reps(n.id)) t += `   ↳ ${PNAMES[r.author] || "Someone"}: ${r.body}\n`; t += "\n"; }
    download(`fellowscript-${stamp}.txt`, t, "text/plain");
  }
}
const inviteLink = code => location.origin + location.pathname + "?join=" + encodeURIComponent(code);
const refLabelOf = r => { const [b, c, v] = r.split(".").map(Number); return refLabel(b, c, v); };

/* ---------- group dialog ---------- */
function groupOv() {
  if (!CLOUD_ON) { openOv(`<div class="dh"><h3>Bible study groups</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db"><p class="tip">Sharing notes needs a free Supabase project. The README explains the 10-minute setup. Until then, notes stay on this device.</p></div>`); return; }
  if (!ME || !PROF) { S.tab = "mine"; save(); closeOv(); panel(); if (narrow()) openSheet(); return; }
  const g = GROUPS.find(x => x.id === GID);
  const members = MEMBERS.slice().sort((a, b) => (a.role === "leader" ? 0 : 1) - (b.role === "leader" ? 0 : 1) || (a.name || "").localeCompare(b.name || ""));
  openOv(`<div class="dh"><h3>${g ? esc(g.name) : "Bible study groups"}</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db">
   ${g ? `<p class="tip" style="margin-top:0">Invite code <span class="code">${esc(g.code)}</span>. Tap <b>Copy invite</b> and text it: the link fills in the code for them.</p>
     <div class="frow"><button class="btn" data-a="gcopy">Copy invite</button>${GROUPS.length > 1 ? `<select class="field" id="gsel2" style="width:auto">${GROUPS.map(x => `<option value="${esc(x.id)}" ${x.id === GID ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>` : ""}</div>
     <div class="lbl" style="margin-top:22px">This week's passage</div>
     ${PASSAGE_OFF ? `<p class="tip" style="color:var(--acc)">${isLeader() ? "This needs one more setup step: in Supabase, open SQL Editor, paste the latest schema.sql and tap Run. Then reload Fellowscript." : "Your leader needs to finish an update before this works."}</p>` : isLeader() ? `<div class="frow"><input class="field" id="wkref" placeholder="e.g. John 3:1-21" value="${esc(passageLabel(g.passage))}" aria-label="Passage"><button class="chip" data-a="wkhere">Use ${esc(bn(S.b) + " " + S.c)}</button></div>
       <div class="frow"><input class="field" id="wknote" maxlength="200" placeholder="Note for the group (optional), e.g. Read before Wednesday" value="${esc(g.passage_note || "")}" aria-label="Note for the group"></div>
       <div class="frow"><button class="btn" data-a="wkset">${g.passage ? "Update passage" : "Set passage"}</button>${g.passage ? `<button class="btn ghost" data-a="wkclear">Clear</button>` : ""}</div>
       <p class="tip">Everyone in the group sees it at the top of the app, and their app opens to it the next time they visit.</p>`
     : `<p class="tip">${g.passage ? `<b>${esc(passageLabel(g.passage))}</b>${g.passage_note ? " — " + esc(g.passage_note) : ""}` : "Your leader hasn't set one yet."}</p>`}
     <div class="lbl" style="margin-top:22px">Video call <button class="linkb" data-a="help" data-s="video" style="margin:0 0 0 8px;letter-spacing:0;text-transform:none">How to set this up</button></div>
     ${isLeader() ? `<div class="frow"><input class="field" id="callurl" placeholder="https://yourchurch.daily.co/wednesday-study" value="${esc(g.call_url || "")}" aria-label="Daily room link" autocapitalize="off" spellcheck="false"><button class="btn${g.call_url ? " ghost" : ""}" data-a="callset">Save</button></div>
       <p class="tip">Paste a Daily room link (README → Video calls). Everyone in the group gets a Video call button at the top, beside this week's passage. When you're in the call, members who join follow you through the passage.</p>`
     : `<p class="tip">${g.call_url ? "Tap <b>Video call</b> at the top of the app to join." : "Your leader hasn't set up a video call yet."}</p>`}
     <div class="lbl" style="margin-top:22px">Members · ${members.length}</div>
     ${members.map(m => `<div class="hrow"><span class="av" style="--pc:${pcolor(m.id)}">${esc((m.name || "?").charAt(0))}</span><span style="flex:1">${esc(m.id === ME.id ? `${fullName(PROF)} (you)` : m.name || "Someone")}${PEERS[m.id] ? ` <small class="online">● here now</small>` : ""}</span><small>${m.role === "leader" ? "Leader" : ""}</small>${isLeader() && m.id !== ME.id ? `<button class="chip" data-a="grole" data-u="${esc(m.id)}" data-r="${m.role === "leader" ? "member" : "leader"}">${m.role === "leader" ? "Make member" : "Make leader"}</button>` : ""}</div>`).join("")}
     <div class="lbl" style="margin-top:22px">Highlights</div>
     <div class="set"><span>Show the group's highlights</span><button class="chip" data-a="tghl" aria-pressed="${!!S.showGhl}">${S.showGhl ? "On" : "Off"}</button></div>
     <div class="set"><span>Let the group see my highlights</span><button class="chip" data-a="tshl" aria-pressed="${!!S.shareHl}">${S.shareHl ? "On" : "Off"}</button></div>
     <div class="lbl" style="margin-top:22px">Keep a copy</div>
     <div class="frow"><button class="chip" data-a="exp" data-f="txt">Download notes (.txt)</button><button class="chip" data-a="exp" data-f="json">Download everything (.json)</button></div>
     <div class="frow"><button class="chip" data-a="trash">Recently deleted</button></div>
     <div id="trash"></div>` : `<p class="tip" style="margin-top:0">Share notes, replies and highlights with your Bible study, and see where everyone is reading.</p>`}
   <div class="lbl" style="margin-top:22px">Start a group</div><div class="frow"><input class="field" id="gname" placeholder="Group name, e.g. Wednesday Bible Study" maxlength="60"><button class="btn${g ? " ghost" : ""}" data-a="gcreate">Start</button></div>
   <div class="lbl">Join with a code</div><div class="frow"><input class="field" id="gcode" placeholder="e.g. WED-7KQ2" autocapitalize="characters" maxlength="10"><button class="btn${g ? " ghost" : ""}" data-a="gjoin">Join</button></div>
   <div class="lbl" style="margin-top:22px">Account</div><div class="set"><span>${esc(fullName(PROF))}${ME.email ? " · " + esc(ME.email) : ""}</span><span style="display:flex;gap:6px"><button class="chip" data-a="editname">Change name</button><button class="chip" data-a="signout">Sign out</button></span></div>
   ${g ? `<div class="frow"><button class="chip" data-a="gleave">Leave ${esc(g.name)}</button></div>` : ""}
   ${g && isLeader() ? `<div class="danger"><div class="lbl" style="margin-top:0;color:#b3412e">Delete this group</div>
     <p class="tip" style="margin:0 0 10px">This removes ${esc(g.name)} for everyone: its members list, shared notes, replies and reactions. Nobody loses their writing. Each person's notes and replies are copied back to them as private notes, labeled “${esc(g.name)}”. Shared highlights and markup become private. This can't be undone.</p>
     <div class="frow"><input class="field" id="gdelname" placeholder="Type ${esc(g.name)} to confirm" aria-label="Type the group name to confirm" autocomplete="off"><button class="btn bad" data-a="gdelete">Delete</button></div></div>` : ""}
   </div>`);
  const s2 = $("#gsel2", dlg); if (s2) s2.addEventListener("change", e => { closeOv(); selectGroup(e.target.value); });
}
async function showTrash() {
  const box = $("#trash", dlg); if (!box) return;
  box.innerHTML = `<div class="empty">Loading…</div>`;
  try {
    const q = SB.from("notes").select("*").not("deleted_at", "is", null).order("deleted_at", { ascending: false }).limit(100);
    const { data, error } = isLeader() ? await q.or(`group_id.eq.${GID},and(group_id.is.null,author.eq.${ME.id})`) : await q.eq("author", ME.id);
    if (error) throw error;
    box.innerHTML = data.length ? data.map(n => `<div class="hrow"><span style="flex:1"><small>${esc(refLabelOf(n.ref))} · ${esc(n.author === ME.id ? "You" : nameOf(n.author))} · deleted ${esc(ago(Date.parse(n.deleted_at)))}</small>${esc(n.body.length > 120 ? n.body.slice(0, 120) + "…" : n.body)}</span><button class="chip" data-a="nrestore" data-id="${esc(n.id)}">Restore</button></div>`).join("") : `<p class="tip">Nothing deleted.</p>`;
  } catch (e) { box.innerHTML = `<p class="tip">Couldn't load deleted notes.</p>`; }
}

/* ---------- actions (called from the main click handler) ---------- */
async function cloudAction(a, d, t) {
  const host = panelHost();
  const fail = (e, msg) => { toast(msg || (e && e.message) || "Something went wrong"); };
  switch (a) {
    case "signin": {
      const em = ($("#email", host) || {}).value || ""; if (!/^\S+@\S+\.\S+$/.test(em.trim())) { toast("Enter your email address"); return true; }
      t.disabled = true;
      const { error } = await SB.auth.signInWithOtp({ email: em.trim(), options: { emailRedirectTo: location.href.split("#")[0] } });
      t.disabled = false;
      if (error) {
        const m = error.message || "";
        if (/rate|too many|security purposes/i.test(m)) toast("Too many tries — wait a minute and try again");
        else if (/sending|smtp|email/i.test(m)) { cloudMsg = "The sign-in email couldn't be sent. Whoever set up Fellowscript: check Supabase → Authentication → Emails → SMTP Settings (README → Set up sign-in emails)."; toast("The sign-in email couldn't be sent"); panel(); }
        else fail(error);
        return true; }
      OTP_EMAIL = em.trim(); panel(); return true;
    }
    case "verify": {
      const code = (($("#otp", host) || {}).value || "").replace(/\D/g, ""); if (code.length < 6) { toast("Enter the code from the email"); return true; }
      const { error } = await SB.auth.verifyOtp({ email: OTP_EMAIL, token: code, type: "email" });
      if (error) { fail(error, "That code didn't work — check it, or send a new link"); return true; }
      OTP_EMAIL = ""; return true;
    }
    case "otpback": OTP_EMAIL = ""; panel(); return true;
    case "anonjoin": {
      const f = (($("#jfirst", host) || {}).value || "").trim().replace(/\s+/g, " "), l = (($("#jlast", host) || {}).value || "").trim();
      const code = (($("#jcode", host) || {}).value || "").toUpperCase().replace(/\s+/g, "");
      if (!f) { toast("Enter your first name"); $("#jfirst", host).focus(); return true; }
      if (!/^[A-Za-z]$/.test(l)) { toast("Enter the first letter of your last name"); $("#jlast", host).focus(); return true; }
      if (code && !/^[A-Z]{1,3}-[A-Z0-9]{4}$/.test(code)) { toast("Codes look like WED-7KQ2"); $("#jcode", host).focus(); return true; }
      t.disabled = true; t.textContent = "Joining…"; cloudMsg = "";
      PENDING_JOIN = { first: f.slice(0, 40), last: l.toUpperCase(), code }; INVITE = null;
      const { error } = await SB.auth.signInAnonymously();
      if (error) {
        PENDING_JOIN = null; t.disabled = false; t.textContent = "Join";
        const msg = /disabled|not enabled|anonymous/i.test(error.message) ? "Joining isn't switched on yet. Whoever set up Fellowscript: in Supabase, turn on Authentication › Sign In / Providers › Allow anonymous sign-ins." : /rate|too many/i.test(error.message) ? "Too many people joined from this network in the last hour. Try again a little later." : error.message;
        const box = $("#jmsg", host); if (box) box.textContent = msg; else toast(msg); return true;
      }
      return true;
    }
    case "emailmode": EMAIL_MODE = true; panel(); return true;
    case "signout": {
      if (ME && ME.is_anonymous && t.dataset.arm !== "1") { t.dataset.arm = "1"; t.textContent = "Tap again — you'd rejoin as a new person"; return true; }
      closeOv(); await SB.auth.signOut(); toast("Signed out"); return true; }
    case "editname": closeOv(); PROF = null; S.tab = "mine"; panel(); if (narrow()) openSheet(); return true;
    case "saveprof": {
      const f = (($("#pfirst", host) || {}).value || "").trim().replace(/\s+/g, " "), l = (($("#plast", host) || {}).value || "").trim();
      if (!f) { toast("Enter your first name"); $("#pfirst", host).focus(); return true; }
      if (!/^[A-Za-z]$/.test(l)) { toast("Enter the first letter of your last name"); $("#plast", host).focus(); return true; }
      const { data, error } = await SB.from("profiles").upsert({ id: ME.id, first_name: f.slice(0, 40), last_initial: l.toUpperCase() }).select().single();
      if (error) { fail(error); return true; }
      PROF = data; PNAMES[ME.id] = fullName(PROF); await afterProfile(authTok); renderAll(); return true;
    }
    case "nsave": {
      const ta = $("#ntext", host), body = (ta && ta.value || "").trim(); if (!body) { ta && ta.focus(); return true; }
      if (!CLOUD_ON || !ME || !PROF) return false;
      const toGroup = ($("#nvis", host) || {}).value === "g" && GID; S.lastVis = toGroup ? "g" : "me"; save();
      const editId = ta.dataset.edit;
      if (editId) {
        const { data, error } = await SB.from("notes").update({ body }).eq("id", editId).select().single();
        if (error) { fail(error); return true; } NOTES[data.id] = data; toast("Note updated");
      } else {
        const row = { ref: `${S.b}.${S.c}.${S.v || 1}`, body: body.slice(0, 4000), group_id: toGroup ? GID : null };
        try { const { data, error } = await SB.from("notes").insert(row).select().single(); if (error) throw error; NOTES[data.id] = data; toast(toGroup ? "Shared with " + groupName() : "Note saved"); }
        catch (e) { if (netErr(e)) { (S.outbox = S.outbox || []).push({ kind: "note", id: "o" + Date.now(), ...row, at: Date.now() }); save(); toast("Saved — it will send when you're back online"); } else { fail(e); return true; } }
      }
      markNotes(); panel(); return true;
    }
    case "nedit": {
      if (!CLOUD_ON || !ME || !PROF) return false;
      const n = NOTES[d.id]; if (!n) return true;
      const ta = $("#ntext", host);
      if (!ta) { S.mscope = "verse"; save(); const [b, c, v] = n.ref.split(".").map(Number); go(b, c, v); setTimeout(() => { const x = $(`[data-a=nedit][data-id="${d.id}"]`, panelHost()); if (x) x.click(); }, 200); return true; }
      ta.value = n.body; ta.dataset.edit = d.id; const sel = $("#nvis", host); if (sel) { sel.value = n.group_id ? "g" : ""; sel.disabled = true; }
      $("[data-a=nsave]", host).textContent = "Update"; ta.focus(); return true;
    }
    case "ndel": case "nhide": {
      if (!CLOUD_ON || !ME || !PROF) return false;
      if (t.dataset.arm !== "1") { t.dataset.arm = "1"; t.textContent = a === "ndel" ? "Tap to delete" : "Tap to hide"; setTimeout(() => { if (t.isConnected) { t.dataset.arm = ""; t.textContent = a === "ndel" ? "Delete" : "Hide"; } }, 3500); return true; }
      const { data, error } = await SB.from("notes").update({ deleted_at: new Date().toISOString() }).eq("id", d.id).select().single();
      if (error) { fail(error); return true; } NOTES[data.id] = data; markNotes(); panel();
      toast(a === "ndel" ? "Deleted — you can restore it from Group › Recently deleted" : "Hidden from the group"); return true;
    }
    case "nrestore": {
      const { data, error } = await SB.from("notes").update({ deleted_at: null }).eq("id", d.id).select().single();
      if (error) { fail(error); return true; } NOTES[data.id] = data; markNotes(); showTrash(); toast("Restored"); return true;
    }
    case "react": {
      const list = REACTS[d.id] || [], mine = list.some(x => x.user_id === ME.id && x.emoji === d.e);
      if (mine) { dropReact({ note_id: d.id, user_id: ME.id, emoji: d.e }); panel(); const { error } = await SB.from("reactions").delete().match({ note_id: d.id, user_id: ME.id, emoji: d.e }); if (error) { addReact({ note_id: d.id, user_id: ME.id, emoji: d.e }); panel(); fail(error); } }
      else { addReact({ note_id: d.id, user_id: ME.id, emoji: d.e }); panel(); const { error } = await SB.from("reactions").insert({ note_id: d.id, emoji: d.e }); if (error && !/duplicate/i.test(error.message)) { dropReact({ note_id: d.id, user_id: ME.id, emoji: d.e }); panel(); fail(error); } }
      return true;
    }
    case "rtoggle": if (OPEN.has(d.id)) OPEN.delete(d.id); else OPEN.add(d.id); panel(); setTimeout(() => { const x = $(`.rtext[data-id="${d.id}"]`, panelHost()); if (x) x.focus(); }, 30); return true;
    case "rsend": {
      const ta = $(`.rtext[data-id="${d.id}"]`, host), body = (ta && ta.value || "").trim(); if (!body) { ta && ta.focus(); return true; }
      try { const { data, error } = await SB.from("replies").insert({ note_id: d.id, body: body.slice(0, 2000) }).select().single(); if (error) throw error; REPLIES[data.id] = data; }
      catch (e) { if (netErr(e)) { (S.outbox = S.outbox || []).push({ kind: "reply", note_id: d.id, body, at: Date.now() }); save(); toast("Saved — it will send when you're back online"); } else { fail(e); return true; } }
      OPEN.delete(d.id); pendingRefresh = false; panel(); return true;
    }
    case "rdel": case "rhide": {
      if (t.dataset.arm !== "1") { t.dataset.arm = "1"; t.textContent = "Tap to confirm"; return true; }
      const { data, error } = await SB.from("replies").update({ deleted_at: new Date().toISOString() }).eq("id", d.id).select().single();
      if (error) { fail(error); return true; } REPLIES[data.id] = data; panel(); return true;
    }
    case "ncopy": {
      const sc = S.mscope, list = noteList().filter(n => { const p = n.ref.split(".").map(Number); return p[0] === S.b && p[1] === S.c && (sc === "chapter" || p[2] === (S.v || 1)); }).sort((x, y) => (+x.ref.split(".")[2] - +y.ref.split(".")[2]) || x.at - y.at);
      copy(`${sc === "chapter" ? chapterTitle() : refLabel(S.b, S.c, S.v || 1)} — notes\n\n` + list.map(n => {
        const who = n.mine ? (fullName(PROF) || "Me") : nameOf(n.author);
        const reps = Object.values(REPLIES).filter(r => r.note_id === n.id && !r.deleted_at).map(r => `   ↳ ${nameOf(r.author) === "You" ? fullName(PROF) : nameOf(r.author)}: ${r.body}`).join("\n");
        return `${S.c}:${n.ref.split(".")[2]} · ${who}\n${n.body}${reps ? "\n" + reps : ""}`; }).join("\n\n"));
      return true;
    }
    case "groupov": groupOv(); return true;
    case "gcreate": {
      const nm = (($("#gname", dlg) || {}).value || "").trim(); if (!nm) { $("#gname", dlg).focus(); return true; }
      const { data, error } = await SB.rpc("create_group", { group_name: nm.slice(0, 60) });
      if (error) { fail(error); return true; }
      JOINMSG = ""; await loadGroups(); await selectGroup(data.id); groupOv(); toast(`Started ${data.name} — share the code ${data.code}`); return true;
    }
    case "gjoin": {
      const code = (($("#gcode", dlg) || {}).value || "").toUpperCase().replace(/\s+/g, "");
      if (!/^[A-Z]{1,3}-[A-Z0-9]{4}$/.test(code)) { toast("Codes look like WED-7KQ2"); return true; }
      const { data, error } = await SB.rpc("join_group", { group_code: code });
      if (error) { fail(error, /No group/.test(error.message) ? "No group with that code" : null); return true; }
      JOINMSG = ""; await loadGroups(); await selectGroup(data.id); closeOv(); toast("Joined " + data.name); return true;
    }
    case "gleave": {
      if (t.dataset.arm !== "1") { t.dataset.arm = "1"; t.textContent = "Tap again to leave"; return true; }
      const { error } = await SB.from("members").delete().match({ group_id: GID, user_id: ME.id });
      if (error) { fail(error); return true; }
      await loadGroups(); await selectGroup((GROUPS[0] || {}).id); closeOv(); toast("You left the group"); return true;
    }
    case "gdelete": {
      const g = GROUPS.find(x => x.id === GID); if (!g) return true;
      const typed = ($("#gdelname", dlg) || {}).value || "";
      if (typed.trim().toLowerCase() !== g.name.trim().toLowerCase()) { toast(`Type “${g.name}” to confirm`); $("#gdelname", dlg)?.focus(); return true; }
      t.disabled = true; t.textContent = "Deleting…";
      const { error } = await SB.rpc("delete_group", { g: g.id, confirm_name: typed });
      if (error) { t.disabled = false; t.textContent = "Delete"; toast(/function|schema cache|does not exist/i.test(error.message || "") ? "This needs the latest schema.sql. In Supabase, open SQL Editor, run it, then try again." : error.message); return true; }
      S.teach = false; save();
      await loadGroups(); await selectGroup((GROUPS[0] || {}).id); closeOv(); toast(`${g.name} was deleted. Everyone's notes were kept as private notes.`); return true;
    }
    case "grole": { const { error } = await SB.rpc("set_role", { g: GID, member: d.u, new_role: d.r }); if (error) { fail(error); return true; } await reloadMembers(); groupOv(); return true; }
    case "gcopy": { const g = GROUPS.find(x => x.id === GID); copy(`Join our Bible study "${g.name}" on Fellowscript: ${inviteLink(g.code)}\nOpen the link, type your first name and last initial, and tap Join. (Group code: ${g.code})`); return true; }
    case "calljoin": joinCall(); return true;
    case "callshow": if (CALL) { CALLSIZE = "small"; callShell(); } return true;
    case "callhide": CALLSIZE = "min"; callShell(); return true;
    case "callsize": CALLSIZE = CALLSIZE === "big" ? "small" : "big"; callShell(); return true;
    case "callleave": endCall(false); return true;
    case "callretry": endCall(false); setTimeout(joinCall, 300); return true;
    case "callset": {
      const raw = (($("#callurl", dlg) || {}).value || "").trim(), url = raw.replace(/\/+$/, "") || null;
      if (url && !/^https:\/\/[a-z0-9-]+\.daily\.co\/[A-Za-z0-9_-]{1,64}$/.test(url)) { toast("Paste a Daily room link, like https://yourchurch.daily.co/wednesday"); return true; }
      const { data, error } = await SB.from("groups").update({ call_url: url }).eq("id", GID).select().single();
      if (error) { fail(error); return true; }
      weekGroup().call_url = data.call_url || null; renderWeek(); groupOv(); toast(url ? "Video call link saved" : "Video call removed"); return true;
    }
    case "wkgo": { const x = parsePassage((weekGroup() || {}).passage); if (x) go(x.b, x.c, x.v || 0); return true; }
    case "wkhere": { const i = $("#wkref", dlg); if (i) i.value = `${bn(S.b)} ${S.c}`; return true; }
    case "wkset": case "wkclear": {
      let passage = null, note = null;
      if (a === "wkset") { passage = passageFromText(($("#wkref", dlg) || {}).value); if (!passage) { toast("Type a passage like John 3 or John 3:1-21"); $("#wkref", dlg).focus(); return true; } note = (($("#wknote", dlg) || {}).value || "").trim().slice(0, 200) || null; }
      const { data, error } = await SB.from("groups").update({ passage, passage_note: note }).eq("id", GID).select().single();
      if (error) { fail(error); return true; }
      const g = weekGroup(); Object.assign(g, { passage: data.passage || null, passage_note: data.passage_note || "", passage_set_at: data.passage_set_at || null });
      S.seenWeek = S.seenWeek || {}; S.seenWeek[g.id] = g.passage_set_at; save();
      renderWeek(); groupOv(); toast(passage ? "Passage set: " + passageLabel(passage) : "Passage cleared"); return true;
    }
    case "tghl": S.showGhl = !S.showGhl; save(); applyGHL(); groupOv(); return true;
    case "tshl": S.shareHl = !S.shareHl; save(); await reshareHighlights(); groupOv(); return true;
    case "exp": exportNotes(d.f); return true;
    case "trash": showTrash(); return true;
    case "peergo": { const p = PEERS[d.u]; if (p) { FOLLOW_NAV = true; try { go(p.b, p.c, p.v); } finally { FOLLOW_NAV = false; } } return true; }
    case "follow": FOLLOW = FOLLOW === d.u ? null : d.u; renderPeers(); if (FOLLOW) { followStep(); toast("Following " + (PEERS[FOLLOW] || {}).n + " — tap Following to stop"); } return true;
  }
  return false;
}
document.addEventListener("change", e => { if (e.target && e.target.id === "gsel") selectGroup(e.target.value); });
document.addEventListener("keydown", e => {
  if (e.key !== "Enter" || e.shiftKey) return;
  const id = e.target && e.target.id;
  if (id === "jfirst" || id === "jlast" || id === "jcode") { e.preventDefault(); $("[data-a=anonjoin]", panelHost()).click(); return; }
  if (id === "email") { e.preventDefault(); $("[data-a=signin]", panelHost()).click(); }
  else if (id === "otp") { e.preventDefault(); $("[data-a=verify]", panelHost()).click(); }
  else if (id === "plast") { e.preventDefault(); $("[data-a=saveprof]", panelHost()).click(); }
  else if (id === "gcode") { e.preventDefault(); $("[data-a=gjoin]", dlg).click(); }
  else if (id === "gname") { e.preventDefault(); $("[data-a=gcreate]", dlg).click(); }
  else if (e.target.classList && e.target.classList.contains("rtext") && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $(`[data-a=rsend][data-id="${e.target.dataset.id}"]`, panelHost()).click(); }
}, true);
