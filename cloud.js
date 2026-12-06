/* Fellowscript · shared notes, replies, reactions, highlights and live cursors (Supabase).
   Loaded before the main script; it only defines functions, which the main script calls. */
"use strict";
const CFG = window.MIMETES_CONFIG || {};
const CLOUD_ON = !!(CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase && window.supabase.createClient);
let INVITE = null;
try {
  const q = new URLSearchParams(location.search), j = (q.get("join") || "").toUpperCase().replace(/\s+/g, "");
  if (/^[A-Z]{1,3}-[A-Z0-9]{4,8}$/.test(j)) INVITE = j;
  if (!INVITE) { try { const k = sessionStorage.getItem("fs-invite"); sessionStorage.removeItem("fs-invite"); if (k && /^[A-Z]{1,3}-[A-Z0-9]{4,8}$/.test(k)) INVITE = k; } catch (e) {} }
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
    const oauthErr = readOAuthResult();
    const { data } = await SB.auth.getSession();
    ME = data && data.session ? data.session.user : null;
    await afterAuth();
    await handleInvite();
    googleCheck();
    if (oauthErr) setTimeout(() => oauthProblem(oauthErr), 400);
    else { let j = null; try { j = sessionStorage.getItem("fs-google"); sessionStorage.removeItem("fs-google"); } catch (e) {}
      if (j && ME && hasGoogle()) toast(j === "link" ? "Your account is saved with Google. Sign in with Google on any device." : "Signed in with Google"); }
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
    if (error || !data) { toast(!error || /No group/.test(error.message) ? `No group has the code ${code}` : error.message); return; }
    await loadGroups(); await selectGroup(data.id); toast("Joined " + data.name); return;
  }
  S.tab = "mine"; save(); panel(); if (narrow()) openSheet();
}
async function afterAuth() {
  const tok = ++authTok;
  stopChannels(); NOTES = {}; REPLIES = {}; REACTS = {}; GHL = {}; GMK = {}; PEERS = {}; MEMBERS = []; GROUPS = []; GID = null; PROF = null; ROLE = null;
  NOTIFS = []; if (typeof notifBadge === "function") notifBadge();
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
      if (j.code) { const { data: jd, error: je0 } = await SB.rpc("join_group", { group_code: j.code }); const je = je0 || (jd ? null : { message: "No group" }); if (je) JOINMSG = /No group/.test(je.message) ? `No group has the code ${j.code}. Check the code, then tap “Start or join a group” above to try again.` : je.message; }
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
  await loadLessons(); await loadReports();
  if (GID && !MK_OFF) { try { (await fetchAll(() => SB.from("marks").select("*").eq("group_id", GID).neq("user_id", ME.id))).forEach(m => { GMK[mkKey(m)] = m; }); } catch (e) { MK_OFF = true; } }
  startChannels();
  renderAll();
  notifStart();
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
    RT.on("postgres_changes", { event: "*", schema: "public", table: "notes", filter: "group_id=eq." + GID }, p => { if (p.new && p.new.id) up(NOTES, p.new); refreshMine(); markNotes(); if (p.new && p.new.author !== ME.id) notifSoon(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "replies", filter: "group_id=eq." + GID }, p => { if (p.new && p.new.id) up(REPLIES, p.new); refreshMine(); if (p.new && p.new.author !== ME.id) notifSoon(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "reactions", filter: "group_id=eq." + GID }, p => {
        if (p.eventType === "DELETE") dropReact(p.old || {}); else if (p.new) { addReact(p.new); if (p.new.user_id !== ME.id) notifSoon(); } refreshMine(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "highlights", filter: "group_id=eq." + GID }, p => {
        if (p.eventType === "DELETE") { if (p.old) delete GHL[hlKey(p.old)]; }
        else if (p.new) { if (p.new.user_id === ME.id) return; if (p.new.group_id === GID) GHL[hlKey(p.new)] = p.new; else delete GHL[hlKey(p.new)]; }
        applyGHL(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "marks", filter: "group_id=eq." + GID }, p => {
        if (p.eventType === "DELETE") { if (p.old) delete GMK[mkKey(p.old)]; }
        else if (p.new) { if (p.new.user_id === ME.id) return; if (p.new.group_id === GID) GMK[mkKey(p.new)] = p.new; else delete GMK[mkKey(p.new)]; }
        if (typeof applyMarks === "function") applyMarks(); })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "reports", filter: "group_id=eq." + GID }, p => { if (!isLeader() || !p.new) return; if (!REPORTS.some(r => r.id === p.new.id)) REPORTS.unshift(p.new); toast(`${nameOf(p.new.reporter)} reported something in ${groupName()}. See Group › Reports.`); })
      .on("postgres_changes", { event: "*", schema: "public", table: "lessons", filter: "group_id=eq." + GID }, p => { if (typeof onLessonEvent === "function") onLessonEvent(p); notifSoon(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "lesson_answers", filter: "group_id=eq." + GID }, p => { if (typeof onAnswerEvent === "function") onAnswerEvent(p); })
      .on("postgres_changes", { event: "*", schema: "public", table: "members", filter: "group_id=eq." + GID }, () => { reloadMembers(); notifSoon(); })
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

/* ---------- in-app notifications: what's new in your groups since you last looked ---------- */
const NBELL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 2H4.5z"/><path d="M10 20.5a2 2 0 004 0"/></svg>';
let NOTIFS = [], NOTIF_BUSY = false, NOTIF_T = 0, NOTIF_POLL = 0;
const notifRead = () => S.nread || "";
const notifUnread = () => NOTIFS.filter(n => n.at > notifRead()).length;
const notifLabel = () => { const n = notifUnread(); return n ? `Notifications, ${n} new` : "Notifications"; };
function notifSoon() { clearTimeout(NOTIF_T); NOTIF_T = setTimeout(loadNotifs, 600); }
function notifWho(uid, prof) { if (prof && prof.first_name) PNAMES[uid] = fullName(prof); return nameOf(uid); }
async function loadNotifs() {
  if (!SB || !ME || !PROF || !GROUPS.length) { NOTIFS = []; notifBadge(); return; }
  if (NOTIF_BUSY) return; NOTIF_BUSY = true;
  try {
    if (!S.nread) { S.nread = new Date(Date.now() - 3 * 864e5).toISOString(); save(); }
    const ids = GROUPS.map(g => g.id), since = new Date(Date.now() - 14 * 864e5).toISOString(), P = "profiles(first_name, last_initial)";
    const [no, re, rx, le, me] = await Promise.allSettled([
      SB.from("notes").select("*, " + P).in("group_id", ids).neq("author", ME.id).is("deleted_at", null).gt("created_at", since).order("created_at", { ascending: false }).limit(40),
      SB.from("replies").select("*, notes(author, ref, vend), " + P).in("group_id", ids).neq("author", ME.id).is("deleted_at", null).gt("created_at", since).order("created_at", { ascending: false }).limit(40),
      SB.from("reactions").select("note_id, group_id, user_id, emoji, created_at, notes!inner(author, ref, vend), " + P).in("group_id", ids).neq("user_id", ME.id).eq("notes.author", ME.id).gt("created_at", since).order("created_at", { ascending: false }).limit(40),
      SB.from("lessons").select("id, group_id, author, title, passage, status, taught_at, updated_at, " + P).in("group_id", ids).neq("author", ME.id).neq("status", "draft").gt("updated_at", since).limit(20),
      SB.from("members").select("group_id, user_id, joined_at, " + P).in("group_id", ids).neq("user_id", ME.id).gt("joined_at", since).limit(40)]);
    const rows = r => (r.status === "fulfilled" && r.value && !r.value.error && r.value.data) || [];
    const where = (ref, vend) => { const p = String(ref || "").split(".").map(Number); return B[p[0]] ? { b: p[0], c: p[1], v: p[2] || 0, label: !p[2] ? refLabel(p[0], p[1], 0) : vend && vend > p[2] ? rangeLabel(p[0], p[1], p[2], vend) : refLabel(p[0], p[1], p[2]) } : null; };
    const snip = t => { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > 110 ? t.slice(0, 108) + "…" : t; };
    const out = [];
    rows(no).forEach(n => { if (n.hidden_at || !n.body) return; const w = where(n.ref, n.vend); if (!w) return;
      out.push({ at: n.created_at, gid: n.group_id, who: n.author, text: `<b>${esc(notifWho(n.author, n.profiles))}</b> shared a note on ${esc(w.label)}`, snip: snip(n.body), go: { ref: w, nid: n.id } }); });
    rows(re).forEach(r => { if (r.hidden_at || !r.notes) return; const w = where(r.notes.ref, r.notes.vend); if (!w) return; const mine = r.notes.author === ME.id;
      out.push({ at: r.created_at, gid: r.group_id, who: r.author, text: `<b>${esc(notifWho(r.author, r.profiles))}</b> replied to ${mine ? "your note" : "a note"} on ${esc(w.label)}`, snip: snip(r.body), go: { ref: w, nid: r.note_id, rid: r.id } }); });
    rows(rx).forEach(x => { const w = x.notes && where(x.notes.ref, x.notes.vend); if (!w) return;
      out.push({ at: x.created_at, gid: x.group_id, who: x.user_id, text: `<b>${esc(notifWho(x.user_id, x.profiles))}</b> reacted ${esc(x.emoji)} to your note on ${esc(w.label)}`, go: { ref: w, nid: x.note_id } }); });
    rows(le).forEach(l => { const live = l.status === "live", at = live ? (l.taught_at || l.updated_at) : l.updated_at; if (!at || at < since) return;
      out.push({ at, gid: l.group_id, who: l.author, text: live ? `<b>${esc(notifWho(l.author, l.profiles))}</b> is teaching <b>${esc(l.title)}</b>` : `Recap ready: <b>${esc(l.title)}</b>`, go: { lesson: l.id }, live }); });
    rows(me).forEach(m => { const g = GROUPS.find(x => x.id === m.group_id);
      out.push({ at: m.joined_at, gid: m.group_id, who: m.user_id, text: `<b>${esc(notifWho(m.user_id, m.profiles))}</b> joined ${esc(g ? g.name : "your group")}`, go: { group: 1 } }); });
    GROUPS.forEach(g => { if (g.passage && g.passage_set_at && g.passage_set_at > since && g.role !== "leader") { const x = parsePassage(g.passage);
      if (x && B[x.b]) out.push({ at: g.passage_set_at, gid: g.id, text: `This week's passage: <b>${esc(passageLabel(g.passage))}</b>`, snip: g.passage_note ? snip(g.passage_note) : "", go: { ref: { b: x.b, c: x.c, v: x.v || 0 } } }); } });
    NOTIFS = out.sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 60);
  } catch (e) {} finally { NOTIF_BUSY = false; }
  notifBadge();
}
function notifBadge() {
  const n = notifUnread(), on = !!(ME && PROF && GROUPS.length);
  $$('[data-a="notifs"]').forEach(b => { b.hidden = !on; b.setAttribute("aria-label", notifLabel());
    let k = $(".nbadge", b); if (!n) { if (k) k.remove(); return; } if (!k) { k = document.createElement("b"); k.className = "nbadge"; b.appendChild(k); } k.textContent = n > 9 ? "9+" : n; });
}
function notifOv() {
  const was = notifRead(), many = GROUPS.length > 1;
  const items = NOTIFS.map((n, i) => { const g = GROUPS.find(x => x.id === n.gid);
    return `<button class="nitem${n.at > was ? " new" : ""}" data-a="notifgo" data-i="${i}">${n.who ? hAv(n.who, 34) : `<span class="nico">${HIC.book}</span>`}<span class="ntx"><span>${n.text}</span>${n.snip ? `<em>${esc(n.snip)}</em>` : ""}<small>${esc(ago(Date.parse(n.at)))}${many && g ? " · " + esc(g.name) : ""}${n.live ? ' · <b class="nlive">Live now</b>' : ""}</small></span>${n.at > was ? '<i class="ndot" aria-label="New"></i>' : ""}</button>`; }).join("");
  openOv(`<div class="dh"><h3>Notifications</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db nlist">
    ${items || `<div class="nempty">${NBELL}<b>You're all caught up</b><p class="tip">New notes, replies, reactions, lessons and members in your groups will show up here.</p></div>`}
    ${items ? `<p class="tip" style="margin:14px 2px 0">The last two weeks in ${many ? "your groups" : esc(groupName() || "your group")}.</p>` : ""}</div>`);
  S.nread = new Date().toISOString(); save(); notifBadge();
}
async function notifGo(i) {
  const n = NOTIFS[i]; if (!n) return; closeOv();
  if (n.gid && n.gid !== GID) { await selectGroup(n.gid); toast("Switched to " + groupName()); }
  if (n.go.nid) await openNote(n.go.nid, n.go.ref, n.go.rid);
  else if (n.go.ref) { if (typeof narrow === "function" && narrow() && typeof closeSheet === "function") closeSheet(); go(n.go.ref.b, n.go.ref.c, n.go.ref.v || 0); }
  else if (n.go.lesson) { const l = LESSONS[n.go.lesson]; if (l && l.status === "live" && typeof lessonFollow === "function") lessonFollow(l, false); else lessonsOv(); }
  else if (n.go.group) groupOv();
}
/* open a note itself: its verse, the Notes panel, scrolled to the note (and reply) with a brief highlight */
async function openNote(nid, ref, rid) {
  const n = NOTES[nid], p = n ? String(n.ref).split(".").map(Number) : [ref.b, ref.c, ref.v || 0];
  S.mscope = p[2] ? "verse" : "chapter";
  go(p[0], p[1], p[2] || 1);
  S.tab = "mine"; save();
  if (narrow()) { await panel(); openSheet(); }
  else {
    if (!S.lay.side) { S.lay.side = true; S.side = true; save(); if (typeof applyLook === "function") applyLook(); }
    if (typeof winOn === "function" && winOn("group")) { S.wcol.group = false; } else { S.wcol.study = false; }
    save(); await panel();
  }
  const flash = (tries) => {
    const card = document.querySelector(`.mn[data-nid="${CSS.escape(nid)}"]`);
    if (!card) { if (tries > 0) setTimeout(() => flash(tries - 1), 150); else toast("That note is no longer available"); return; }
    const el = (rid && card.querySelector(`.rp[data-rid="${CSS.escape(rid)}"]`)) || card;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.remove("nflash"); void el.offsetWidth; el.classList.add("nflash"); setTimeout(() => el.classList.remove("nflash"), 2400);
  };
  setTimeout(() => flash(12), 120);
}
function notifStart() {
  loadNotifs();
  clearInterval(NOTIF_POLL); NOTIF_POLL = setInterval(() => { if (document.visibilityState === "visible") loadNotifs(); }, 60000);
}
/* coming back to the app: phones pause home-screen apps and drop their live connection, so catch up straight away */
let AWAY_AT = 0, RESUMING = false;
async function resumeApp(why) {
  if (!SB || !ME || !PROF || RESUMING) return;
  const away = AWAY_AT ? Date.now() - AWAY_AT : 0; AWAY_AT = 0;
  const rt = SB.realtime, dead = !RT || (typeof RT.state === "string" && RT.state !== "joined") || (rt && typeof rt.isConnected === "function" && !rt.isConnected());
  if (!dead && away < 20000 && why !== "online") { loadNotifs(); return; }
  RESUMING = true;
  try {
    loadNotifs();
    if (GID) {
      const [notes, reps, rx, mem] = await Promise.all([
        fetchAll(() => SB.from("notes").select("*").eq("group_id", GID)),
        fetchAll(() => SB.from("replies").select("*").eq("group_id", GID)),
        fetchAll(() => SB.from("reactions").select("note_id, user_id, emoji").eq("group_id", GID)),
        fetchAll(() => SB.from("members").select("user_id, role, profiles(first_name, last_initial)").eq("group_id", GID))]);
      notes.forEach(n => { NOTES[n.id] = n; }); reps.forEach(r => { REPLIES[r.id] = r; });
      REACTS = {}; rx.forEach(addReact);
      MEMBERS = mem.map(m => ({ id: m.user_id, role: m.role, name: fullName(m.profiles) })); MEMBERS.forEach(m => { if (m.name) PNAMES[m.id] = m.name; });
      await loadLessons();
    }
    if (dead || away > 60000) {   // reconnect live updates without touching a call in progress
      try { if (RT) SB.removeChannel(RT); } catch (e) {}
      try { if (PRES) SB.removeChannel(PRES); } catch (e) {}
      RT = null; PRES = null; startChannels();
    }
    refreshMine(); markNotes(); renderAll();
  } catch (e) {} finally { RESUMING = false; }
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") AWAY_AT = Date.now(); else resumeApp("visible"); });
addEventListener("pagehide", () => { AWAY_AT = AWAY_AT || Date.now(); });
addEventListener("pageshow", e => { if (e.persisted) resumeApp("pageshow"); });
addEventListener("focus", () => { if (AWAY_AT) resumeApp("focus"); });
addEventListener("online", () => resumeApp("online"));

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
  if (typeof homeRefresh === "function") homeRefresh();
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
function parsePassage1(p) { if (!p) return null; const [b, c, vv] = String(p).trim().split("."); const [v1, v2] = (vv || "").split("-").map(Number); return { b: +b, c: +c, v: v1 || 0, v2: v2 || 0 }; }
const parsePassages = p => String(p || "").split(",").map(parsePassage1).filter(x => x && B[x.b] && x.c > 0);
function parsePassage(p) { return parsePassages(p)[0] || null; }
const pLabel = x => refLabel(x.b, x.c, x.v, x.v2);
const pKey = x => `${x.b}.${x.c}${x.v ? "." + x.v + (x.v2 > x.v ? "-" + x.v2 : "") : ""}`;
function passageLabel(p) { return parsePassages(p).map(pLabel).join(" · "); }
const PASSAGE_MAX = 10;
/* "John 3:1-21; John 4" or "John 3-4" or "Psalm 23, Romans 8" -> "42.3.1-21,42.4" */
function passageFromText(t) {
  const parts = String(t || "").split(/\s*(?:;|\n|,(?=\s*[1-3]?\s*[A-Za-zÀ-￿])|\s+and\s+|\s*&\s*)\s*/).map(x => x.trim()).filter(Boolean);
  if (!parts.length) return null;
  const out = [];
  for (let p of parts) {
    const cr = p.match(/^(.*?[A-Za-zÀ-￿.]\s*)(\d+)\s*[-–—]\s*(\d+)$/);
    if (cr && !/[:.]\s*\d+\s*[-–—]/.test(p)) { const ref = parseRef(cr[1] + cr[2]); if (!ref) return null; const z = Math.min(+cr[3], ref.c + PASSAGE_MAX); if (z < ref.c) return null; for (let c = ref.c; c <= z; c++) out.push(`${ref.b}.${c}`); continue; }
    let v2 = 0; const r = p.match(/^(.*[:.]\s*\d+)\s*[-–—]\s*(\d+)$/); if (r) { p = r[1]; v2 = +r[2]; }
    const ref = parseRef(p); if (!ref) return null;
    out.push(`${ref.b}.${ref.c}${ref.v ? "." + ref.v + (v2 > ref.v ? "-" + v2 : "") : ""}`);
  }
  return [...new Set(out)].slice(0, PASSAGE_MAX).join(",");
}
function renderWeek() {
  const el = $("#wk"); if (!el) return;
  const g = weekGroup(), list = g ? parsePassages(g.passage) : [], okP = list.length > 0, hasCall = !!(g && g.call_url);
  $$(".v.wkv", readEl).forEach(v => v.classList.remove("wkv"));
  if (!g || (!okP && !hasCall)) { el.hidden = true; el.innerHTML = ""; return; }
  const hi = list.findIndex(x => S.b === x.b && S.c === x.c), here = hi >= 0, nx = here ? list.findIndex((x, i) => i > hi && !(x.b === S.b && x.c === S.c)) : -1;
  const inCall = Object.values(PEERS).filter(p => p.call).length + (CALL ? 1 : 0);
  el.hidden = false;
  el.innerHTML = (okP ? `<span class="wkl">This week</span><b>${esc(list.map(pLabel).join(" · "))}</b>${g.passage_note ? `<span class="wkn">${esc(g.passage_note)}</span>` : ""}` : `<span class="wkl">${esc(g.name)}</span>`)
    + `<span class="sp"></span>`
    + (okP ? (here ? (nx >= 0 ? `<button class="wkb" data-a="wkgo" data-i="${nx}">Next: ${esc(pLabel(list[nx]))}</button>` : `<span class="wkh">You're reading it</span>`) : `<button class="wkb" data-a="wkgo" data-i="0">Open</button>`) : "")
    + (hasCall ? (CALL ? `<button class="wkc on" data-a="callshow">${IC_CAM}<span>In call</span></button>` : `<button class="wkc${inCall ? " live" : ""}" data-a="calljoin">${IC_CAM}<span>${inCall ? `Join call · ${inCall}` : "Video call"}</span></button>`) : "");
  for (const x of list) if (x.b === S.b && x.c === S.c && x.v) $$(".v", readEl).forEach(v => { const n = +v.dataset.v; if (n >= x.v && n <= (x.v2 || x.v)) v.classList.add("wkv"); });
}



/* ---------- safety: leader badges, reports, private calls, account deletion ---------- */
const lBadge = uid => (MEMBERS || []).some(m => m.id === uid && m.role === "leader") ? `<span class="lbadge" title="Group leader">Leader</span>` : "";
let REPORTS = [], REPORTS_OFF = false;
async function loadReports() {
  REPORTS = []; if (!GID || !isLeader() || REPORTS_OFF) return;
  try { const { data, error } = await SB.from("reports").select("*").eq("group_id", GID).eq("resolved", false).order("created_at", { ascending: false }).limit(50); if (error) throw error; REPORTS = data || []; }
  catch (e) { if (/reports|relation|schema cache/i.test((e && e.message) || "")) REPORTS_OFF = true; }
}
function reportTarget(r) {
  if (r.kind === "note") { const n = NOTES[r.target]; return n ? { who: n.author, body: n.body, gone: !!n.deleted_at } : null; }
  if (r.kind === "reply") { const x = REPLIES[r.target]; return x ? { who: x.author, body: x.body, gone: !!x.deleted_at } : null; }
  if (r.kind === "answer") { const [l, st, au] = r.target.split("|"); const a = ((LANS || {})[`${l}|${st}`] || {})[au]; return a ? { who: a.author, body: a.body } : { who: au, body: "", gone: true }; }
  return null;
}
function reportsHTML() {
  if (REPORTS_OFF) return "";
  const list = REPORTS.filter(r => !r.resolved);
  return `<div class="lbl" style="margin-top:22px">Reports${list.length ? ` · <span class="rcount">${list.length}</span>` : ""}</div>` + (list.length ? list.map(r => { const t = reportTarget(r) || { body: "", gone: true };
    return `<div class="rpt"><div class="rpth"><b>${esc(nameOf(r.reporter))}</b> reported ${r.kind === "answer" ? "an answer" : "a " + r.kind}${t.who ? ` by <b>${esc(nameOf(t.who))}</b>` : ""} · ${esc(ago(Date.parse(r.created_at)))}</div><p class="rptr">“${esc(r.reason)}”</p>${t.body ? `<p class="rptb">${esc(t.body.slice(0, 240))}</p>` : `<p class="tip" style="margin:2px 0 6px">${t.gone ? "Already removed." : "Not loaded."}</p>`}
     <div class="frow" style="margin:0">${!t.gone && t.body ? `<button class="btn bad" data-a="rpthide" data-id="${esc(r.id)}">Hide it</button>` : ""}<button class="btn ghost" data-a="rptok" data-id="${esc(r.id)}">Dismiss</button></div></div>`; }).join("") : `<p class="tip">No reports. Members can tap <b>Report</b> on a note, reply or answer, and only leaders see it here.</p>`);
}
function reportOv(kind, id) {
  const reasons = ["Inappropriate or offensive", "Unkind to someone", "Spam or advertising", "Shares someone's private information", "Something else"];
  openOv(`<div class="dh"><h3>Report this ${kind === "answer" ? "answer" : kind}</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db">
    <p class="tip" style="margin-top:0">Only your group's leaders see reports. The person you report isn't told who reported it.</p>
    <div class="rreasons" role="radiogroup" aria-label="Reason">${reasons.map((r, i) => `<label class="rreason"><input type="radio" name="rr" value="${esc(r)}"${i === 0 ? " checked" : ""}> ${esc(r)}</label>`).join("")}</div>
    <textarea class="field" id="rrmore" rows="2" maxlength="400" placeholder="Anything the leader should know (optional)" style="margin-top:8px"></textarea>
    <div class="frow"><button class="btn" data-a="reportsend" data-k="${esc(kind)}" data-id="${esc(id)}">Send report</button><button class="btn ghost" data-a="closeov">Cancel</button></div></div>`);
}
let CALLMODE = null;
function callPrivHTML(g) {
  if (!g || !g.call_url) return "";
  return `<div class="cpriv" id="cpriv"><div class="cprivh"><b>Private room</b><span id="cprivs" class="tip" style="margin:0">Checking…</span></div>
   <p class="tip" style="margin:4px 0 8px">With a private room, only people in this group can join the call, even if the room link gets shared. <button class="linkb" data-a="help" data-s="video">How to set it up</button></p>
   <div class="frow" style="margin:0"><input class="field" id="callkey" type="password" autocomplete="off" placeholder="Your Daily API key (optional)" aria-label="Daily API key"><button class="btn ghost" data-a="callkeyset">Save key</button></div></div>`;
}
async function callPrivCheck(g) {
  const el = () => $("#cprivs", dlg); if (!g || !g.call_url || !el()) return;
  let mode = "none";
  try { const { data, error } = await SB.functions.invoke("daily-token", { body: { group_id: g.id, check: true } }); if (error) throw error; mode = data && data.mode || "none"; }
  catch (e) { mode = "nofunc"; }
  CALLMODE = mode; const s = el(); if (!s) return;
  s.innerHTML = mode === "group" ? `<span class="okc">On</span> · using this group's Daily key <button class="linkb" data-a="callkeydel">Remove key</button>` : mode === "shared" ? `<span class="okc">On</span> · using the shared Daily key` : mode === "nofunc" ? "Off · the daily-token function isn't set up yet" : "Off · add a Daily API key";
}
async function callToken(g) {
  try {
    const p = SB.functions.invoke("daily-token", { body: { group_id: g.id } });
    const { data, error } = await Promise.race([p, new Promise(r => setTimeout(() => r({ error: { message: "timeout" } }), 8000))]);
    if (error) { const st = error.context && error.context.status; if (st === 403) return { stop: "You're not in this group anymore." }; if (st === 502) { let m = ""; try { m = (await error.context.json()).error; } catch (_) {} return { stop: m || "The private room pass didn't work. Ask your leader to check the Daily key." }; } return {}; }
    return data && data.token ? { token: data.token } : {};
  } catch (e) { return {}; }
}
let TS_TOKEN = "", TS_READY = null, TS_ID = null;
function tsNeeded() { return !!(CFG && CFG.turnstileSiteKey); }
function tsLoad() {
  if (!tsNeeded() || TS_READY) return TS_READY;
  TS_READY = new Promise(res => { window.__fsTs = () => res(true); const sc = document.createElement("script"); sc.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__fsTs"; sc.async = true; sc.onerror = () => res(false); document.head.append(sc); });
  return TS_READY;
}
async function tsMount() {
  if (!tsNeeded()) return; const box = $("#tsbox", panelHost()); if (!box || box.dataset.on) return;
  box.dataset.on = "1"; const ok = await tsLoad(); if (!ok || !window.turnstile) { box.textContent = "Couldn't load the safety check. Check your connection."; return; }
  TS_TOKEN = ""; try { TS_ID = window.turnstile.render(box, { sitekey: CFG.turnstileSiteKey, appearance: "interaction-only", callback: t => { TS_TOKEN = t; }, "expired-callback": () => { TS_TOKEN = ""; }, "error-callback": () => { TS_TOKEN = ""; } }); } catch (e) {}
}
async function tsToken() {
  if (!tsNeeded()) return null;
  await tsMount();
  for (let i = 0; i < 40 && !TS_TOKEN; i++) await new Promise(r => setTimeout(r, 250));
  const t = TS_TOKEN; TS_TOKEN = ""; try { if (window.turnstile && TS_ID != null) window.turnstile.reset(TS_ID); } catch (e) {}
  return t || "";
}

/* ---------- home ---------- */
const HIC = { book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5C6.5 4 9.5 4 12 5.5c2.5-1.5 5.5-1.5 8 0V19c-2.5-1.5-5.5-1.5-8 0-2.5-1.5-5.5-1.5-8 0z"/><path d="M12 5.5V19"/></svg>', chev: '<svg class="chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>', lesson: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 6h16M4 12h10M4 18h13"/></svg>', users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/><circle cx="17" cy="9.5" r="2.5"/><path d="M16 14.6c2.2.1 3.8 1.5 4.5 4.4"/></svg>' };
const initials = n => String(n || "?").replace(/\./g, "").split(/\s+/).filter(Boolean).map(x => x[0]).join("").slice(0, 2).toUpperCase();
const hName = uid => ME && uid === ME.id && PROF ? fullName(PROF) : nameOf(uid);
const hAv = (uid, s = 30) => `<span class="hav" style="background:${pcolor(uid)};width:${s}px;height:${s}px;font-size:${Math.round(s * .36)}px" title="${esc(hName(uid))}">${esc(initials(hName(uid)))}</span>`;
function homeView() {
  const hr = new Date().getHours(), part = hr < 12 ? "morning" : hr < 17 ? "afternoon" : "evening";
  const day = new Date().toLocaleDateString(undefined, { weekday: "long" });
  const first = PROF && PROF.first_name ? PROF.first_name : "";
  const g = GID ? GROUPS.find(x => x.id === GID) : null;
  let h = `<div class="hwrap"><div class="hhead"><div style="flex:1"><small>${esc(day)} ${part}</small><h1>${first ? `Hi, ${esc(first)}` : "Welcome"}</h1></div>${ME && PROF && GROUPS.length ? `<button class="hbell" data-a="notifs" aria-label="${notifLabel()}">${NBELL}${notifUnread() ? `<b class="nbadge">${notifUnread() > 9 ? "9+" : notifUnread()}</b>` : ""}</button>` : ""}${ME && PROF ? hAv(ME.id, 42) : ""}</div><!--hmain-->`;
  if (!g) {
    h += `<div class="hnow"><div class="hlbl">${CLOUD_ON ? "Study together" : "Welcome"}</div><h2>${CLOUD_ON ? "Join your Bible study" : "Read, study and take notes"}</h2><p>${CLOUD_ON ? "Type your name and your group's code, or start a new group and invite others." : "Tap Read to open the Bible."}</p><div class="hnr">${CLOUD_ON ? `<button class="hbtn wt" data-a="tbgroup">Join or start a group</button>` : ""}<button class="hbtn g" data-a="readv">Read the Bible</button></div>${CLOUD_ON && GOOGLE_ON && !ME ? `<div class="hgoo"><span>Already have an account?</span>${googleBtn("Continue with Google", "gsignin")}</div>` : ""}</div>`;
  } else {
    const live = typeof lessonLive === "function" ? lessonLive() : null, peers = Object.keys(PEERS || {});
    const avs = peers.slice(0, 6).map(u => hAv(u, 30)).join("");
    const inCall = Object.values(PEERS).filter(p => p.call).length + (CALL ? 1 : 0);
    const callBtn = g.call_url ? (CALL ? `<button class="hbtn g" data-a="callshow">In call</button>` : `<button class="hbtn g" data-a="calljoin">${inCall ? `Join call · ${inCall}` : "Video call"}</button>`) : "";
    if (live) {
      const st = live.steps[live.at] || {};
      h += `<div class="hnow"><div class="hlbl">● Happening now</div><h2>${esc(live.title)}</h2><p>${esc([lPassageLabel(live.passage), nameOf(live.author) + (live.author === (ME && ME.id) ? " (you)" : "") + " is teaching", `step ${live.at + 1} of ${live.steps.length}`].filter(Boolean).join(" · "))}</p>
        <div class="hnr">${avs ? `<span class="havs">${avs}</span>` : ""}<span class="hsp"></span><button class="hbtn wt" data-a="homefollow">${live.author === (ME && ME.id) ? "Back to the lesson" : "Follow along"}</button>${callBtn}</div></div>`;
      if (st.kind === "q") { const ans = Object.values(LANS[lAnsKey(live.id, st.id)] || {}); const mine = ME && ans.some(a => a.author === ME.id);
        h += `<div class="hcard"><div class="hlbl">${live.status === "live" ? "Tonight's question" : "Question"}</div><p class="hq">${esc(st.title || "Question")}</p><div class="hmeta">${st.anon && !isLeader() ? "" : ans.slice(0, 4).map(a => hAv(a.author, 22)).join("")}<span>${ans.length} answer${ans.length === 1 ? "" : "s"}</span><span class="sp"></span><button data-a="homefollow">${mine ? "See answers" : "Answer"}</button></div></div>`; }
    } else if (parsePassages(g.passage).length) {
      const list = parsePassages(g.passage), many = list.length > 1;
      const here = peers.length ? `<span class="hhere">${avs ? `<span class="havs">${avs}</span>` : ""}<span class="hlive"><i></i>${peers.length} here now</span></span>` : "";
      h += `<div class="hnow hweek"><div class="hlbl">This week · ${esc(g.name)}</div>${many ? `<div class="hplist">${list.map((x, i) => `<button class="hpi" data-a="wkgo" data-i="${i}"><span class="hpn">${i + 1}</span><b>${esc(pLabel(x))}</b>${HIC.chev}</button>`).join("")}</div>` : `<h2>${esc(pLabel(list[0]))}</h2>`}${g.passage_note ? `<p class="hpnote">${esc(g.passage_note)}</p>` : ""}<div class="hnr">${here}<span class="hsp"></span><button class="hbtn wt hgo" data-a="wkgo" data-i="0">${HIC.book}${many ? "Start with " + esc(pLabel(list[0])) : "Start reading"}</button>${callBtn}</div></div>`;
    } else {
      h += `<div class="hnow"><div class="hlbl">Your group</div><h2>${esc(g.name)}</h2><p>${MEMBERS.length} member${MEMBERS.length === 1 ? "" : "s"}${peers.length ? ` · ${peers.length} here now` : ""}</p><div class="hnr">${avs ? `<span class="havs">${avs}</span>` : ""}<span class="hsp"></span><button class="hbtn wt" data-a="groupov">Open group</button>${callBtn}</div></div>`;
    }
  }
  const tiles = `<div class="hgrid"><div class="hcard"><button class="hlink" data-a="readv"><span class="hico">${HIC.book}</span><span><b>Keep reading</b><small>${esc(refLabel(S.b, S.c, S.v || 1))} · ${esc(S.tr === "X" || S.tr === "BX" ? (S.xt ? xShort(S.xt) : "BSB") : S.tr === "BOTH" ? "BSB + KJV" : S.tr)}</small></span>${HIC.chev}</button></div>`
    + (g ? `<div class="hcard"><button class="hlink" data-a="lessons"><span class="hico" style="background:var(--accbg);color:var(--acc)">${HIC.lesson}</span><span><b>${isLeader() ? "Prepare a lesson" : "Lessons"}</b><small>${(() => { const n = Object.values(LESSONS).filter(l => l.status === "done").length; return n ? `${n} past lesson${n === 1 ? "" : "s"}` : isLeader() ? "Build one step by step" : "Recaps of past lessons"; })()}</small></span>${HIC.chev}</button></div>` : "") + `</div>`;
  let feed = "";
  if (g) {
    const notes = Object.values(NOTES).filter(n => n.group_id === GID && !n.deleted_at && !n.hidden_at && n.body).sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || ""))).slice(0, 5);
    feed = `<div class="hcard hfeed"><h3>From your group</h3>${notes.length ? notes.map(n => { const p = String(n.ref).split(".").map(Number);
      const reps = Object.values(REPLIES).filter(r => r.note_id === n.id && !r.deleted_at && !r.hidden_at).length;
      const rx = {}; for (const x of REACTS[n.id] || []) rx[x.emoji] = (rx[x.emoji] || 0) + 1;
      const where = B[p[0]] ? (!p[2] ? refLabel(p[0], p[1], 0) + " (whole chapter)" : n.vend ? rangeLabel(p[0], p[1], p[2], n.vend) : refLabel(p[0], p[1], p[2])) : "";
      const meta = `<span class="hm">${IC_RPL}${reps ? `${reps} repl${reps === 1 ? "y" : "ies"}` : "Reply"}</span>` + Object.entries(rx).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([e, k]) => `<span class="hm">${e} ${k}</span>`).join("");
      return `<button class="hnote" data-a="homenote" data-id="${esc(n.id)}">${hAv(n.author, 32)}<span class="hnb"><span class="hnh"><b>${esc(hName(n.author))}</b><em>on <i>${esc(where)}</i> · ${esc(ago(Date.parse(n.created_at)))}</em></span><p>${esc(n.body)}</p><span class="hms">${meta}</span></span>${HIC.chev}</button>`; }).join("") : `<p class="tip" style="margin:6px 0 0">Shared notes from your group will show up here.</p>`}</div>`;
  }
  h += `<div class="hcols"><div class="hcol">${h.slice(h.indexOf("<!--hmain-->") + 12)}${tiles}</div>${feed ? `<div class="hcol">${feed}</div>` : ""}</div>`;
  h = h.slice(0, h.indexOf("<!--hmain-->")) + h.slice(h.lastIndexOf('<div class="hcols">'));
  return h + `</div>`;
}

/* ---------- video call (Daily) ---------- */
const IC_CAM = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2.5"></rect><path d="M16 10.5l5-3v9l-5-3z"></path></svg>';
let CALL = null, CALLSIZE = "small", dailyP = null;
function loadDaily() {
  if (window.Daily || window.DailyIframe) return Promise.resolve(window.Daily || window.DailyIframe);
  if (!dailyP) dailyP = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://unpkg.com/@daily-co/daily-js"; s.crossOrigin = "anonymous"; s.onload = () => (window.Daily || window.DailyIframe) ? ok(window.Daily || window.DailyIframe) : no(new Error("no Daily")); s.onerror = () => { dailyP = null; no(new Error("load")); }; document.head.append(s); });
  return dailyP;
}
const PHONE_CALL = ["bubble", "strip", "full", "min"];
let CALLPOS = null, SPEAKER = "";
function callShell() {
  let w = $("#callw"); const nw = narrow();
  if (nw && !PHONE_CALL.includes(CALLSIZE)) CALLSIZE = CALLSIZE === "big" ? "full" : "bubble";
  if (!nw && PHONE_CALL.includes(CALLSIZE)) CALLSIZE = CALLSIZE === "min" ? "min" : CALLSIZE === "full" ? "big" : "small";
  if (!w) {
    w = document.createElement("section"); w.id = "callw"; w.className = "callw"; w.setAttribute("aria-label", "Video call");
    w.innerHTML = `<div class="callh"><span class="cdot"></span><b id="callt"></b><span class="sp"></span>
      <span class="cmodes" role="group" aria-label="Video layout"><button class="ib" data-a="callmode" data-m="bubble" aria-label="Floating bubble"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><rect x="12.5" y="11.5" width="6" height="5" rx="1.2"/></svg></button><button class="ib" data-a="callmode" data-m="strip" aria-label="Strip on top"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 10h18"/></svg></button><button class="ib" data-a="callmode" data-m="full" aria-label="Full screen"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button><button class="ib" data-a="callmode" data-m="min" aria-label="Audio only"><svg viewBox="0 0 24 24"><path d="M4 15v-3a8 8 0 0116 0v3"/><rect x="3" y="14" width="4.5" height="6" rx="1.5"/><rect x="16.5" y="14" width="4.5" height="6" rx="1.5"/></svg></button></span>
      <button class="clay" data-a="calllay" aria-haspopup="menu"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><rect x="12.5" y="11.5" width="6" height="5" rx="1.2"/></svg>Layout<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button>
      <button class="ib cdesk" data-a="callsize" aria-label="Bigger or smaller"><svg viewBox="0 0 24 24"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"></path></svg></button><button class="ib cdesk" data-a="callhide" aria-label="Hide video (stay in call)"><svg viewBox="0 0 24 24"><path d="M6 12h12"></path></svg></button><button class="cleave" data-a="callleave">Leave</button></div>
      <div class="callf" id="callf"></div>
      <div class="cbub"><span class="cbn" id="cbn"></span><button class="cbx" data-a="callmode" data-m="full" aria-label="Make the video bigger"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button></div>
      <div class="cgrip" aria-hidden="true"><i></i></div>
      <div class="cbar"><span class="cav" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 15v-3a8 8 0 0116 0v3"/><rect x="3" y="14" width="4.5" height="6" rx="1.5"/><rect x="16.5" y="14" width="4.5" height="6" rx="1.5"/></svg></span><div class="cbt"><b>Audio only</b><small id="cspk">In the call</small></div><button class="cb" data-a="callmic" aria-label="Mute or unmute"><svg class="on1" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21"/></svg><svg class="on2" viewBox="0 0 24 24"><path d="M15 9.5V6a3 3 0 00-5.6-1.5M9 9v2a3 3 0 004.7 2.5M5.5 11a6.5 6.5 0 0010.6 5M18.5 11a6.4 6.4 0 01-.6 2.6M12 17.5V21M4 4l16 16"/></svg></button><button class="cvid" data-a="callmode" data-m="bubble">Video</button><button class="cb red" data-a="callleave" aria-label="Leave the call"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <div class="ccard" id="ccard"></div>
      <div class="cctl"><span class="cbl"><button class="cb" data-a="callmic" aria-label="Mute or unmute"><svg class="on1" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21"/></svg><svg class="on2" viewBox="0 0 24 24"><path d="M15 9.5V6a3 3 0 00-5.6-1.5M9 9v2a3 3 0 004.7 2.5M5.5 11a6.5 6.5 0 0010.6 5M18.5 11a6.4 6.4 0 01-.6 2.6M12 17.5V21M4 4l16 16"/></svg></button>Mic</span><span class="cbl"><button class="cb" data-a="callcam" aria-label="Camera on or off"><svg class="on1" viewBox="0 0 24 24"><rect x="3" y="6.5" width="12.5" height="11" rx="2.5"/><path d="M15.5 10.5l5-3v9l-5-3z"/></svg><svg class="on2" viewBox="0 0 24 24"><path d="M10 6.5h3a2.5 2.5 0 012.5 2.5v3M15.5 15v.5A2.5 2.5 0 0113 18H5.5A2.5 2.5 0 013 15.5V9a2.5 2.5 0 012-2.4M15.5 10.5l5-3v9l-3.2-1.9M3 3l18 18"/></svg></button>Camera</span><span class="cbl"><button class="cb" data-a="callgrid" aria-label="Speaker or grid view"><svg viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg></button>Grid</span><span class="cbl"><button class="cb" data-a="callmode" data-m="min" aria-label="Audio only"><svg viewBox="0 0 24 24"><path d="M4 15v-3a8 8 0 0116 0v3"/><rect x="3" y="14" width="4.5" height="6" rx="1.5"/><rect x="16.5" y="14" width="4.5" height="6" rx="1.5"/></svg></button>Audio</span><button class="cleave big" data-a="callleave">Leave</button></div>`;
    if (nw) document.body.append(w); else ($("#callslot") || document.body).append(w);
    callDrag(w);
  }
  $("#callt", w).textContent = groupName() || "Video call";
  w.className = "callw " + CALLSIZE + (!nw && typeof winOn === "function" && winOn("call") ? " dock" : "") + (nw ? " ph" : "");
  $$("[data-a=callmode]", w).forEach(b => b.setAttribute("aria-pressed", b.dataset.m === CALLSIZE));
  const bc = document.body.classList; bc.add("incall"); bc.toggle("incall-min", CALLSIZE === "min"); bc.toggle("incall-full", nw && CALLSIZE === "full"); bc.toggle("callstrip", nw && CALLSIZE === "strip");
  if (nw && CALLSIZE === "bubble") { const p = CALLPOS || { r: 1, y: Math.max(120, innerHeight - 420) }; w.style.top = Math.min(Math.max(70, p.y), innerHeight - 280) + "px"; w.style.left = p.r ? "auto" : "12px"; w.style.right = p.r ? "12px" : "auto"; }
  else { w.style.top = w.style.left = w.style.right = ""; }
  if (!nw && typeof addGrips === "function") setTimeout(addGrips, 0);
  callApplyMode(); updCallBar(); renderCallCard();
  return w;
}

const CLAYS = [["bubble", "Floating bubble", "Small video over the text", '<rect x="3" y="5" width="18" height="14" rx="2.5"/><rect x="12.5" y="11.5" width="6" height="5" rx="1.2"/>'], ["strip", "Strip on top", "Video above, Bible below", '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 10h18"/>'], ["full", "Full screen", "Big video with today's verse", '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'], ["min", "Audio only", "Camera off, saves data", '<path d="M4 15v-3a8 8 0 0116 0v3"/><rect x="3" y="14" width="4.5" height="6" rx="1.5"/><rect x="16.5" y="14" width="4.5" height="6" rx="1.5"/>']];
function callLayMenu(t) {
  if ($(".cmenu")) { $(".cmenu").remove(); return; }
  const m = document.createElement("div"); m.className = "cmenu"; m.setAttribute("role", "menu");
  m.innerHTML = CLAYS.map(([k, n, sub, ic]) => `<button role="menuitemradio" aria-checked="${CALLSIZE === k}" data-a="callmode" data-m="${k}"><svg viewBox="0 0 24 24">${ic}</svg><span>${n}<small>${sub}</small></span><svg class="ck" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>`).join("");
  document.body.append(m); const r = t.getBoundingClientRect();
  m.style.top = Math.min(r.bottom + 8, innerHeight - m.offsetHeight - 12) + "px"; m.style.left = Math.max(10, Math.min(r.left, innerWidth - m.offsetWidth - 10)) + "px";
}
document.addEventListener("pointerdown", e => { const m = $(".cmenu"); if (m && !m.contains(e.target) && !(e.target.closest && e.target.closest("[data-a=calllay]"))) m.remove(); }, true);
let LASTMODE = "";
function callApplyMode() {
  const f = CALL && CALL.frame; if (!f || LASTMODE === CALLSIZE) return;
  const was = LASTMODE; LASTMODE = CALLSIZE;
  const q = fn => { try { const r = fn(); if (r && typeof r.catch === "function") r.catch(() => {}); } catch (e) {} };
  if (narrow() && f.setActiveSpeakerMode) q(() => f.setActiveSpeakerMode(CALLSIZE !== "full" || !CALL.grid));
  if (CALLSIZE === "min" && was !== "min") q(() => f.setLocalVideo(false));
}
function updCallBar() {
  const w = $("#callw"); if (!w) return; const f = CALL && CALL.frame;
  let mic = true, cam = true; try { if (f && f.localAudio) mic = f.localAudio(); if (f && f.localVideo) cam = f.localVideo(); } catch (e) {}
  $$("[data-a=callmic]", w).forEach(b => { b.setAttribute("aria-pressed", !mic); b.classList.toggle("off", !mic); });
  $$("[data-a=callcam]", w).forEach(b => { b.setAttribute("aria-pressed", !cam); b.classList.toggle("off", !cam); });
  const who = SPEAKER || ""; const cs = $("#cspk", w); if (cs) cs.textContent = who && who !== "You" ? `${who} is speaking` : `${groupName() || "Your group"} · camera off`;
  const cn = $("#cbn", w); if (cn) cn.textContent = who;

}
function renderCallCard() {
  const el = $("#ccard"); if (!el || CALLSIZE !== "full") return;
  const v = typeof lessonView === "function" && lessonView();
  if (v && v.l.steps[v.i]) { const st = v.l.steps[v.i]; el.innerHTML = `<div class="ccl">${esc(st.ref ? lRefLabel(st.ref) : v.l.title)} · step ${v.i + 1} of ${v.l.steps.length}<button data-a="callmode" data-m="bubble">Open</button></div><p>${esc(st.title || LKINDS[st.kind][0])}</p>`; return; }
  const vv = typeof readEl !== "undefined" && $(`.v[data-v="${S.v || 1}"]`, readEl);
  const txt = vv ? vv.textContent.replace(/^\s*\d+\s*/, "").trim() : "";
  el.innerHTML = `<div class="ccl">${esc(refLabel(S.b, S.c, S.v || 1))}<button data-a="callmode" data-m="bubble">Open</button></div><p class="cv">${esc(txt.slice(0, 240))}</p>`;
}
function callDrag(w) {
  let st = null;
  w.addEventListener("pointerdown", e => { if (!w.classList.contains("bubble") || e.target.closest("button")) return; const r = w.getBoundingClientRect(); st = { x: e.clientX, y: e.clientY, l: r.left, t: r.top, moved: false }; w.setPointerCapture(e.pointerId); });
  w.addEventListener("pointermove", e => { if (!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y; if (Math.abs(dx) + Math.abs(dy) > 6) st.moved = true; if (!st.moved) return; w.style.right = "auto"; w.style.left = (st.l + dx) + "px"; w.style.top = (st.t + dy) + "px"; });
  const up = e => { if (!st) return; const s0 = st; st = null; if (!s0.moved) { CALLSIZE = "full"; callShell(); return; } const r = w.getBoundingClientRect(); CALLPOS = { r: r.left + r.width / 2 > innerWidth / 2 ? 1 : 0, y: r.top }; callShell(); };
  w.addEventListener("pointerup", up); w.addEventListener("pointercancel", () => { st = null; });
  // strip height
  const g = $(".cgrip", w);
  g.addEventListener("pointerdown", e => { e.preventDefault(); g.setPointerCapture(e.pointerId); const mv = ev => { const h = Math.max(150, Math.min(innerHeight * 0.7, ev.clientY)); document.body.style.setProperty("--striph", h + "px"); }; const upg = () => { g.removeEventListener("pointermove", mv); g.removeEventListener("pointerup", upg); }; g.addEventListener("pointermove", mv); g.addEventListener("pointerup", upg); });
}
async function joinCall() {
  const g = weekGroup(); if (!g || !g.call_url) return;
  if (CALL) { CALLSIZE = CALLSIZE === "min" ? "small" : CALLSIZE; callShell(); return; }
  if (!/^https:\/\/[a-z0-9-]+\.daily\.co\/[A-Za-z0-9_-]{1,64}$/.test(g.call_url)) { toast("This group's call link isn't a Daily room link"); return; }
  CALLSIZE = narrow() ? "bubble" : "small"; LASTMODE = ""; SPEAKER = "";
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
    CALL = { frame, kind: "daily", err: null, grid: false };
    try { frame.on("active-speaker-change", e => { try { const id = e && e.activeSpeaker && e.activeSpeaker.peerId; const p = Object.values(frame.participants() || {}).find(x => x.session_id === id); SPEAKER = p && !p.local ? (p.user_name || "") : (p && p.local ? "You" : ""); updCallBar(); } catch (_) {} }); } catch (e) {}
    try { frame.on("participant-updated", e => { if (e && e.participant && e.participant.local) updCallBar(); }); } catch (e) {}
    try { frame.on("joined-meeting", () => { LASTMODE = ""; callApplyMode(); updCallBar(); }); } catch (e) {}
    LASTMODE = ""; callApplyMode();
    const onErr = e => { const m = (e && (e.errorMsg || (e.error && (e.error.msg || e.error.type)) || e.message)) || "unknown error"; if (CALL) CALL.err = m; callError(m); };
    frame.on("error", onErr);
    try { frame.on("load-attempt-failed", onErr); } catch (e) {}
    try { frame.on("camera-error", e => { const m = (e && (e.errorMsg || (e.error && (e.error.msg || e.error.type)))) || "camera"; callError("camera: " + m, true); }); } catch (e) {}
    frame.on("left-meeting", () => { if (CALL && CALL.err) return; endCall(true); });
    const tk = await callToken(g);
    if (tk.stop) { onErr({ errorMsg: tk.stop }); return; }
    const jo = tk.token ? { token: tk.token } : {};
    try { await frame.join(Object.assign({ url: g.call_url, userName: name }, jo)); }
    catch (e) { try { await frame.join(Object.assign({ url: g.call_url }, jo)); } catch (e2) { onErr(e2); } }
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
  if (narrow() && CALLSIZE !== "full") { CALLSIZE = "strip"; callShell(); } else if (CALLSIZE === "min") { CALLSIZE = "small"; callShell(); }
}
function endCall(fromDaily) {
  const c = CALL; CALL = null;
  if (c && c.frame) { try { if (!fromDaily) c.frame.leave(); } catch (e) {} try { c.frame.destroy(); } catch (e) {} }
  $("#callw")?.remove(); document.body.classList.remove("incall", "incall-min", "incall-full", "callstrip"); LASTMODE = ""; SPEAKER = "";
  if (typeof addGrips === "function") setTimeout(addGrips, 0);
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
  if (!CLOUD_ON || !ME || !PROF) return Object.entries(S.notes || {}).map(([id, n]) => ({ id, ref: n.r, vend: n.e || null, body: n.t, author: "me", at: n.at, edited: !!n.ed, group: false, mine: true, local: true }));
  const out = [];
  for (const n of Object.values(NOTES)) {
    if (n.deleted_at) continue;
    if (n.group_id && n.group_id !== GID) continue;
    if (!n.group_id && n.author !== ME.id) continue;
    out.push({ id: n.id, ref: n.ref, vend: n.vend || null, body: n.body, author: n.author, at: Date.parse(n.created_at), edited: n.updated_at && Date.parse(n.updated_at) - Date.parse(n.created_at) > 2000, group: !!n.group_id, mine: n.author === ME.id, pending: !!n._pending });
  }
  for (const o of S.outbox || []) if (o.kind === "note") out.push({ id: o.id, ref: o.ref, vend: o.vend || null, body: o.body, author: ME.id, at: o.at, group: !!o.group_id, mine: true, pending: true });
  return out;
}
const noteCovers = (n, b, c, v) => { const p = String(n.ref).split(".").map(Number); return p[0] === b && p[1] === c && (v == null || (v >= p[2] && v <= Math.max(p[2], n.vend || 0))); };
const noteSpan = n => { const p = String(n.ref).split(".").map(Number); return n.vend && n.vend > p[2] ? `${p[2]}–${n.vend}` : `${p[2]}`; };
const notesAt = (b, c, v) => noteList().filter(n => noteCovers(n, b, c, v));
function markNotes() {
  if (!cur || typeof readEl === "undefined") return;
  const set = new Set(); for (const n of noteList()) { const p = String(n.ref).split(".").map(Number); if (p[0] === S.b && p[1] === S.c) for (let v = p[2]; v <= Math.max(p[2], n.vend || 0); v++) set.add(`${S.b}.${S.c}.${v}`); }
  $$(".v", readEl).forEach(el => { const vn = $(".vn", el); if (vn) vn.classList.toggle("hn", set.has(`${S.b}.${S.c}.${el.dataset.v}`)); });
  renderWeek();
}
const mineShown = () => S.tab === "mine" || (typeof PTAB !== "undefined" && PTAB === "mine") || (typeof winOn === "function" && !narrow() && winOn("group"));
function renderAll() { renderWeek(); if (typeof homeRefresh === "function") homeRefresh(); if (typeof cur === "undefined" || !cur) return; markNotes(); applyGHL(); if (typeof applyMarks === "function") applyMarks(); if (typeof applyLessonPins === "function") applyLessonPins(); if (typeof renderLessonBar === "function") renderLessonBar(); renderPeers(); if (mineShown() || (typeof lessonActive === "function" && lessonActive())) panel(); }
function refreshMine() {
  markNotes();
  if (!mineShown()) return;
  const host = panelHost(), a = document.activeElement;
  if (host && a && host.contains(a) && /TEXTAREA|INPUT/.test(a.tagName) && a.value.trim()) { pendingRefresh = true; return; }
  pendingRefresh = false; panel();
}
document.addEventListener("focusout", () => { if (pendingRefresh) setTimeout(() => { if (pendingRefresh && !(document.activeElement && /TEXTAREA|INPUT/.test(document.activeElement.tagName) && document.activeElement.value.trim())) refreshMine(); }, 200); });
const ago = t => { const d = (Date.now() - t) / 1000; if (d < 45) return "just now"; if (d < 3600) return Math.max(1, Math.round(d / 60)) + " min ago"; if (d < 86400) return Math.round(d / 3600) + " hr ago"; if (d < 604800) return Math.round(d / 86400) + " d ago"; return new Date(t).toLocaleDateString(); };
const av = uid => { const n = nameOf(uid) === "You" ? fullName(PROF) || "You" : nameOf(uid); return `<span class="av" style="--pc:${pcolor(uid)}" aria-hidden="true">${esc(initials(n) || "?")}</span>`; };

const isWhole = n => +String(n.ref).split(".")[2] === 0;
const noteVerseNum = n => +String(n.ref).split(".")[2];
function noteSort(list, chapter) { return list.sort((x, y) => (chapter ? noteVerseNum(x) - noteVerseNum(y) : 0) || (x.at - y.at)); }
const IC_DOC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4M8.5 12h7M8.5 15.5h5"/></svg>';
const IC_RPL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 8L4 12.5 9 17"/><path d="M4.5 12.5H14a6 6 0 016 6"/></svg>';
function chapterNoteHint(b, c) {
  const n = noteList().filter(x => isWhole(x) && noteCovers(x, b, c, null)).length;
  return n ? `<button class="nchap" data-a="mscope" data-s="chapter">${IC_DOC}<span>${n} note${n === 1 ? "" : "s"} on all of ${esc(refLabel(b, c, 0))}</span>${HIC.chev}</button>` : "";
}
function composerHTML(b, c, v, g) {
  const whole = S.mscope === "chapter", rg = !whole && nrangeOn(b, c, v);
  const on = whole ? `all of ${refLabel(b, c, 0)}` : rg ? rangeLabel(b, c, NRANGE.v1, NRANGE.v2) : refLabel(b, c, v);
  const sw = g ? `<label class="nsw"><input type="checkbox" id="nshare" ${S.lastVis !== "me" ? "checked" : ""}><span class="swt" aria-hidden="true"></span><span class="nswl"><b>Share with my group</b><small class="y">${esc(g.name)} can see and reply</small><small class="n">Only you can see this note</small></span></label>` : `<span class="nswl"><small>Only you can see this note</small></span>`;
  return `<div class="comp ncomp">${whole ? "" : nrangeBar(b, c, v)}<textarea id="ntext" rows="2" placeholder="Add a note on ${esc(on)}…" aria-label="Your note" maxlength="4000"></textarea><div class="cb">${sw}<button class="btn" data-a="nsave">Save</button></div></div>`;
}
function notesBody(b, c, v, card) {
  const whole = S.mscope === "chapter";
  const list = noteSort(noteList().filter(n => noteCovers(n, b, c, whole ? null : v)), whole);
  let h = "";
  if (!list.length) h += `<div class="nempty2">${whole ? `No notes on ${esc(refLabel(b, c, 0))} yet.` : "No notes on this verse yet."}<span>Write the first one below.</span></div>`;
  h += list.map(n => card(n, whole)).join("");
  if (!whole) h += chapterNoteHint(b, c);
  if (list.length) h += `<div class="acts ncopyrow"><button class="chip" data-a="ncopy">${IC.copy}Copy ${whole ? "chapter" : "verse"} notes</button></div>`;
  return h;
}
function mineView(b, c, v, inWin) {
  if (!CLOUD_ON) return localView(b, c, v, inWin);
  if (!ME) return signInView();
  if (!PROF) return nameView();
  const g = GROUPS.find(x => x.id === GID);
  let h = inWin ? `<div class="nwtop"><span>Show notes on</span>${scopeSegs()}</div>` : "";
  if (GROUPS.length > 1) h += `<div class="ngsel"><span>Group</span><select id="gsel" aria-label="Group">${GROUPS.map(x => `<option value="${esc(x.id)}" ${x.id === GID ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></div>`;
  if (!g) h += `<div class="nsolo"><span>Your notes are private until you join a group.</span><button data-a="groupov">Join a group</button></div>`;
  if (JOINMSG && !g) h += `<p class="tip" style="color:var(--acc);margin:-6px 0 14px">${esc(JOINMSG)}</p>`;
  h += notesBody(b, c, v, (n, whole) => noteCard(n, whole, c));
  if ((S.outbox || []).length) h += `<p class="tip" style="margin-top:14px">${S.outbox.length} waiting to send — they'll go out when you're back online.</p>`;
  if (cloudMsg) h += `<p class="tip" style="margin-top:14px">${esc(cloudMsg)}</p>`;
  return h + composerHTML(b, c, v, g);
}
const noteWhere = (n, c) => isWhole(n) ? `<span class="nwhole">Whole chapter</span>` : `<a class="ref rf" data-r="${esc(n.ref)}">${c}:${esc(noteSpan(n))}</a>`;
function noteCard(n, showRef, c) {
  const reps = Object.values(REPLIES).filter(r => r.note_id === n.id && !r.deleted_at).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const rx = REACTS[n.id] || [];
  let h = `<div class="mn" data-nid="${esc(n.id)}"><div class="who">${av(n.author)}<b>${esc(n.mine ? "You" : nameOf(n.author))}</b>${n.group ? lBadge(n.author) : `<span class="tag me">Only me</span>`}<span class="when">${esc(ago(n.at))}${n.edited ? " · edited" : ""}${n.pending ? " · sending…" : ""}</span><span class="sp"></span>`;
  if (n.mine && !n.pending) h += `<button data-a="nedit" data-id="${esc(n.id)}">Edit</button><button data-a="ndel" data-id="${esc(n.id)}">Delete</button>`;
  else if (!n.mine && isLeader()) h += `<button data-a="nhide" data-id="${esc(n.id)}">Hide</button>`;
  else if (!n.mine && n.group && !n.pending) h += `<button data-a="report" data-k="note" data-id="${esc(n.id)}">Report</button>`;
  h += `</div><div class="t">${showRef || n.vend ? noteWhere(n, c) : ""}${esc(n.body)}</div>`;
  if (n.group && !n.pending) {
    h += `<div class="rx">${EMOJI.map(e => { const who = rx.filter(x => x.emoji === e), me = who.some(x => x.user_id === ME.id); return `<button class="rb${who.length ? " has" : ""}" data-a="react" data-id="${esc(n.id)}" data-e="${e}" aria-pressed="${me}" title="${esc(who.map(x => nameOf(x.user_id)).join(", "))}" aria-label="React ${e}${who.length ? ", " + who.length : ""}">${e}${who.length ? `<span>${who.length}</span>` : ""}</button>`; }).join("")}<span style="flex:1"></span><button class="rpl" data-a="rtoggle" data-id="${esc(n.id)}">${IC_RPL}Reply${reps.length ? ` · ${reps.length}` : ""}</button></div>`;
    if (reps.length || OPEN.has(n.id)) {
      h += `<div class="thread">${reps.map(r => `<div class="rp" data-rid="${esc(r.id)}"><div class="who">${av(r.author)}<b>${esc(nameOf(r.author))}</b>${lBadge(r.author)}<span class="when">${esc(ago(Date.parse(r.created_at)))}</span><span class="sp"></span>${r.author === ME.id ? `<button data-a="rdel" data-id="${esc(r.id)}">Delete</button>` : isLeader() ? `<button data-a="rhide" data-id="${esc(r.id)}">Hide</button>` : `<button data-a="report" data-k="reply" data-id="${esc(r.id)}">Report</button>`}</div><div class="t">${esc(r.body)}</div></div>`).join("")}
       ${OPEN.has(n.id) ? `<div class="rcomp"><textarea class="rtext" data-id="${esc(n.id)}" placeholder="Reply to ${esc(n.mine ? "your note" : nameOf(n.author))}…" maxlength="2000" rows="2" aria-label="Reply"></textarea><button class="btn" data-a="rsend" data-id="${esc(n.id)}">Send</button></div>` : ""}</div>`;
    }
  }
  return h + `</div>`;
}
const OPEN = new Set();
function localView(b, c, v, inWin, flat) {
  let h = (inWin ? `<div class="nwtop"><span>Show notes on</span>${scopeSegs()}</div>` : "") + `<div class="nsolo"><span>Notes are saved on this device only.</span></div>`;
  h += notesBody(b, c, v, (n, whole) => `<div class="mn"><div class="who"><b>You</b><span class="when">${esc(ago(n.at))}</span><span class="sp"></span><button data-a="nedit" data-id="${esc(n.id)}">Edit</button><button data-a="ndel" data-id="${esc(n.id)}">Delete</button></div><div class="t">${whole || n.vend ? noteWhere(n, c) : ""}${esc(n.body)}</div></div>`);
  return h + composerHTML(b, c, v, null).replace('class="comp ncomp"', flat ? 'class="comp ncomp flat"' : 'class="comp ncomp"');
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
    + `<div class="lbl">Notes on this device</div>` + localView(S.b, S.c, S.v || 1, false, true);
}
/* ---------- Google sign-in ("save my account") ---------- */
let GOOGLE_ON = false;
async function googleCheck() {
  if (CFG.googleSignIn === false) return;
  if (CFG.googleSignIn === true) { GOOGLE_ON = true; refreshMine(); if (typeof homeRefresh === "function") homeRefresh(); return; }
  try {
    const r = await fetch(CFG.supabaseUrl.replace(/\/+$/, "") + "/auth/v1/settings", { headers: { apikey: CFG.supabaseAnonKey } });
    const j = r.ok ? await r.json() : null;
    GOOGLE_ON = !!(j && j.external && j.external.google);
  } catch (e) { GOOGLE_ON = false; }
  if (GOOGLE_ON) { refreshMine(); if (typeof homeRefresh === "function") homeRefresh(); }
}
const hasGoogle = () => !!(ME && ((ME.app_metadata && (ME.app_metadata.providers || []).includes("google")) || (ME.identities || []).some(i => i.provider === "google")));
const backHere = () => location.origin + location.pathname;
function readOAuthResult() {
  const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.replace(/^#/, ""));
  const code = q.get("error_code") || h.get("error_code"), err = q.get("error") || h.get("error");
  if (!code && !err) return null;
  const out = { code: code || err, msg: q.get("error_description") || h.get("error_description") || "" };
  try { history.replaceState(null, "", location.pathname + (location.hash && !h.get("error") ? location.hash : "")); } catch (e) {}
  return out;
}
function oauthProblem(e) {
  if (/identity_already_exists|already.*linked/i.test(e.code + " " + e.msg)) {
    openOv(`<div class="dh"><h3>That Google account is already saved</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db">
      <p>This Google account already belongs to another Fellowscript account, probably one you made on another phone or computer.</p>
      <p class="tip">Signing in to it brings back that account's name, groups and notes. ${ME && ME.is_anonymous ? "What you've done on this device as a guest stays with the groups, but you'd stop being signed in as that guest." : ""}</p>
      <div class="frow"><button class="btn" data-a="gsignin">Sign in to that account</button><button class="btn ghost" data-a="closeov">Not now</button></div></div>`);
    return;
  }
  if (/access_denied/i.test(e.code)) { toast("Google sign-in was cancelled"); return; }
  toast("Google sign-in didn't work: " + (e.msg || e.code).replace(/\+/g, " ").slice(0, 120));
}
function googleBtn(label, act) { return `<button class="gbtn" data-a="${act}"><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C1 16.5 0 20.1 0 24s1 7.5 2.6 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>${label}</button>`; }
function accountSaveHTML() {
  if (!ME) return "";
  if (hasGoogle()) return `<p class="tip" style="margin:6px 0 0">✓ Saved with Google. On a new phone or computer, choose <b>Continue with Google</b> to get back in. Your group only sees your name.</p>`;
  if (!GOOGLE_ON || !ME.is_anonymous) return "";
  return `<div class="gsave"><b>Save my account</b><p class="tip" style="margin:2px 0 8px">Right now you're signed in on this device only. Save your account with Google to keep your name, groups and notes if you change phones, and to use Fellowscript on more than one device. Your group still sees only “${esc(fullName(PROF))}”, never your email.</p>${googleBtn("Save my account with Google", "glink")}</div>`;
}
const IC_OUT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h4a2 2 0 012 2v12a2 2 0 01-2 2h-4"/><path d="M10 16l-4-4 4-4M6 12h10"/></svg>';
function acctWay() { return hasGoogle() ? "Signed in with Google" : ME && ME.is_anonymous ? "Signed in on this device only" : "Signed in with email"; }
function acctCardHTML() {
  if (!CLOUD_ON) return "";
  if (!ME || !PROF) return `<div class="acct"><div class="acctinfo"><b>Not signed in</b><small>Join your Bible study to share notes with your group.</small></div><button class="btn" data-a="tbgroup">Join or sign in</button></div>`;
  return `<div class="acct">${hAv(ME.id, 42)}<div class="acctinfo"><b>${esc(fullName(PROF))}</b><small>${esc(acctWay())}${ME.email && !ME.is_anonymous ? " · " + esc(ME.email) : ""}</small></div>
    <div class="acctbtns"><button class="chip" data-a="editname">Change name</button><button class="chip soutb" data-a="signout">${IC_OUT}Sign out</button></div></div>`;
}
function signoutOv() {
  if (!ME) return;
  const guest = ME.is_anonymous && !hasGoogle(), back = hasGoogle() ? "with <b>Continue with Google</b>" : "with your email";
  openOv(`<div class="dh"><h3>${guest ? "Sign out of this device?" : "Sign out?"}</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db">
    ${guest ? `<div class="sowarn"><b>You can't sign back in to this account.</b><p>You joined with just your name, so this account lives only on this phone or computer. After signing out you'd join again as a new person.</p></div>
      <p class="tip">Your shared notes, replies and reactions stay with your group. Your private notes and highlights on this account would be left behind.</p>
      ${GOOGLE_ON ? `<p class="tip">Save your account with Google first, and you can sign out and back in on any device.</p><div class="frow">${googleBtn("Save my account with Google first", "glink")}</div>` : ""}`
    : `<p>You can sign back in anytime ${back}. Your name, groups, notes and highlights stay saved.</p>${PROF ? `<p class="tip">Signed in as ${esc(fullName(PROF))}${ME.email ? " · " + esc(ME.email) : ""}.</p>` : ""}`}
    <div class="frow" style="margin-top:14px"><button class="btn bad" data-a="signout2">${guest ? "Sign out anyway" : "Sign out"}</button><button class="btn ghost" data-a="closeov">Cancel</button></div></div>`);
}
function joinView() {
  const local = Object.keys(S.notes || {}).length;
  const gtop = GOOGLE_ON ? `<div class="gtop"><b>Sign in with Google</b><p>The easiest way to keep your name, groups and notes on every phone and computer. Your group sees only your first name and last initial.</p>${googleBtn("Continue with Google", "gsignin")}</div><div class="gor"><span>or join with just your name</span></div>` : "";
  return `<div class="card"><h4>${INVITE ? "You're invited to a Bible study" : "Join your Bible study"}</h4>${gtop}<p class="tip">Your first name and last initial appear on your notes, like “Jesse M.” No email or password needed.</p>
   <div class="frow"><input class="field" id="jfirst" autocomplete="given-name" maxlength="40" placeholder="First name" aria-label="First name"><input class="field" id="jlast" maxlength="1" autocapitalize="characters" style="width:84px;text-align:center;text-transform:uppercase" placeholder="Initial" aria-label="Last initial"></div>
   ${tsNeeded() ? `<div id="tsbox" class="tsbox"></div>` : ""}
   <div class="frow"><input class="field" id="jcode" maxlength="12" value="${esc(INVITE || "")}" autocapitalize="characters" placeholder="Group code, e.g. WED-7KQ2XM" aria-label="Group code"></div>
   <div class="frow"><button class="btn" data-a="anonjoin">Join</button></div>
   ${INVITE ? "" : `<p class="tip" style="margin-top:10px">No code? Leave it blank and tap Join, then start a group and invite others.</p>`}
   <p class="tip">${GOOGLE_ON ? "Joining with just your name keeps you signed in on this phone or computer only. You can save your account with Google later, in Group › Account." : "You stay signed in on this phone or computer. On a new device you'd join again as a new person, though your old notes stay with the group."}</p>
   <p class="tip" id="jmsg" style="color:var(--acc)">${cloudMsg ? esc(cloudMsg) : ""}</p>
   ${CFG.emailSignIn ? `<button class="more" data-a="emailmode">Sign in with email instead</button>` : ""}
   ${local ? `<p class="tip" style="margin-top:12px">You have ${local} note${local === 1 ? "" : "s"} on this device. They'll be kept, private, when you join.</p>` : ""}</div>`
   + `<div class="lbl">Notes on this device</div>` + localView(S.b, S.c, S.v || 1, false, true);
}
function nameView() {
  const md = (ME && ME.user_metadata) || {}, parts = String(md.full_name || md.name || "").trim().split(/\s+/);
  const gf = String(md.given_name || parts[0] || "").slice(0, 40), gl = String(md.family_name || (parts.length > 1 ? parts[parts.length - 1] : "") || "").replace(/[^A-Za-z]/g, "").slice(0, 1).toUpperCase();
  return `<div class="card"><h4>${hasGoogle() ? "Signed in with Google" : "What should the group call you?"}</h4><p class="tip">${hasGoogle() ? "Check how your name will appear to your group. " : ""}Your first name and last initial appear on your notes, like “Jesse M.”${hasGoogle() ? " Your email is never shown." : ""}</p>${INVITE ? `<p class="tip">Next, you'll join the group with the code <b>${esc(INVITE)}</b>.</p>` : ""}
   <div class="frow"><input class="field" id="pfirst" autocomplete="given-name" maxlength="40" placeholder="First name" aria-label="First name" value="${esc(gf)}"><input class="field" id="plast" maxlength="1" style="width:76px;text-align:center;text-transform:uppercase" placeholder="M" aria-label="Last initial" value="${esc(gl)}"></div>
   <div class="frow"><button class="btn" data-a="saveprof">Continue</button><button class="btn ghost" data-a="signout">Sign out</button></div></div>`;
}

/* ---------- offline outbox ---------- */
const netErr = e => !e || /fetch|network|Failed to|Load failed|timeout/i.test(String(e.message || e));
async function flushOutbox() {
  if (!SB || !ME || !PROF || !(S.outbox || []).length || !navigator.onLine) return;
  const left = [];
  for (const o of S.outbox) {
    try {
      if (o.kind === "note") { const { data, error } = await SB.from("notes").insert(Object.assign({ ref: o.ref, body: o.body, group_id: o.group_id }, o.vend ? { vend: o.vend } : {})).select().single(); if (error) throw error; NOTES[data.id] = data; }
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
let WKDRAFT = [], WKDRAFT_G = "";
function wkEdHTML() {
  const g = weekGroup() || {};
  const items = WKDRAFT.map(parsePassage1).filter(x => x && B[x.b]);
  return `<div class="wkl2">${items.length ? items.map((x, i) => `<div class="wki"><span class="wkn2">${i + 1}</span><b>${esc(pLabel(x))}</b><span class="sp"></span>${i ? `<button class="ib" data-a="wkup" data-i="${i}" aria-label="Move ${esc(pLabel(x))} up" title="Move up">${IC.up || "↑"}</button>` : ""}<button class="ib" data-a="wkrm" data-i="${i}" aria-label="Remove ${esc(pLabel(x))}" title="Remove">${IC.x}</button></div>`).join("") : `<p class="tip" style="margin:0">No passages yet. Add one or more below.</p>`}</div>
    <div class="frow"><input class="field" id="wkref" placeholder="Add a passage, e.g. John 3:1-21" aria-label="Add a passage" enterkeyhint="done"><button class="btn ghost" data-a="wkadd">Add</button></div>
    <div class="frow"><button class="chip" data-a="wkhere">${IC.plus || "+"}Add ${esc(bn(S.b) + " " + S.c)}</button><span class="tip" style="margin:0">Tip: add several at once, like <i>John 3-4; Psalm 23</i></span></div>
    <div class="frow"><input class="field" id="wknote" maxlength="200" placeholder="Note for the group (optional), e.g. Read before Wednesday" value="${esc(g.passage_note || "")}" aria-label="Note for the group"></div>
    <p class="tip" id="wkmsg" style="color:var(--acc);margin:0"></p>
    <div class="frow"><button class="btn" data-a="wkset">${g.passage ? "Save this week's reading" : "Set this week's reading"}</button>${g.passage ? `<button class="btn ghost" data-a="wkclear">Clear</button>` : ""}</div>`;
}
function wkEdRender() { const el = $("#wked"); if (!el) return; const n = $("#wknote", el), nv = n ? n.value : null; el.innerHTML = wkEdHTML(); if (nv != null) { const n2 = $("#wknote", el); if (n2) n2.value = nv; } }
function wkAdd(p, quiet) { for (const k of String(p).split(",")) if (k && !WKDRAFT.includes(k) && WKDRAFT.length < PASSAGE_MAX) WKDRAFT.push(k); if (!quiet) { wkEdRender(); const i = $("#wkref"); if (i) { i.value = ""; i.focus(); } } }
function groupOv() {
  { const g0 = weekGroup(); const key = g0 ? g0.id + "|" + (g0.passage || "") : ""; if (key !== WKDRAFT_G) { WKDRAFT = g0 ? parsePassages(g0.passage).map(pKey) : []; WKDRAFT_G = key; } }
  if (!CLOUD_ON) { openOv(`<div class="dh"><h3>Bible study groups</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db"><p class="tip">Sharing notes needs a free Supabase project. The README explains the 10-minute setup. Until then, notes stay on this device.</p></div>`); return; }
  if (!ME || !PROF) { S.tab = "mine"; save(); closeOv(); panel(); if (narrow()) openSheet(); return; }
  const g = GROUPS.find(x => x.id === GID);
  const members = MEMBERS.slice().sort((a, b) => (a.role === "leader" ? 0 : 1) - (b.role === "leader" ? 0 : 1) || (a.name || "").localeCompare(b.name || ""));
  openOv(`<div class="dh"><h3>${g ? esc(g.name) : "Bible study groups"}</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db">
   ${g ? `<p class="tip" style="margin-top:0">Invite code <span class="code">${esc(g.code)}</span>. Tap <b>Copy invite</b> and text it: the link fills in the code for them.</p>
     <div class="frow"><button class="btn" data-a="gcopy">Copy invite</button>${isLeader() ? `<button class="btn ghost" data-a="gnewcode">New invite code</button>` : ""}${GROUPS.length > 1 ? `<select class="field" id="gsel2" style="width:auto">${GROUPS.map(x => `<option value="${esc(x.id)}" ${x.id === GID ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>` : ""}</div>
     <div class="lbl" style="margin-top:22px">Lessons</div>
     <div class="frow"><button class="btn ghost" data-a="lessons">${isLeader() ? "Prepare or teach a lesson" : "Lessons"}</button>${typeof lessonLive === "function" && lessonLive() ? `<span class="tip" style="margin:0"><b>${esc(lessonLive().title)}</b> is live now</span>` : ""}</div>
     <div class="lbl" style="margin-top:22px">This week's reading</div>
     ${PASSAGE_OFF ? `<p class="tip" style="color:var(--acc)">${isLeader() ? "This needs one more setup step: in Supabase, open SQL Editor, paste the latest schema.sql and tap Run. Then reload Fellowscript." : "Your leader needs to finish an update before this works."}</p>` : isLeader() ? `<div id="wked">${wkEdHTML()}</div>
       <p class="tip">Everyone in the group sees it at the top of the app and on Home, and their app opens to the first passage the next time they visit.</p>`
     : `<p class="tip">${g.passage ? `<b>${esc(passageLabel(g.passage))}</b>${g.passage_note ? " — " + esc(g.passage_note) : ""}` : "Your leader hasn't set one yet."}</p>`}
     <div class="lbl" style="margin-top:22px">Video call <button class="linkb" data-a="help" data-s="video" style="margin:0 0 0 8px;letter-spacing:0;text-transform:none">How to set this up</button></div>
     ${isLeader() ? `<div class="frow"><input class="field" id="callurl" placeholder="https://yourchurch.daily.co/wednesday-study" value="${esc(g.call_url || "")}" aria-label="Daily room link" autocapitalize="off" spellcheck="false"><button class="btn${g.call_url ? " ghost" : ""}" data-a="callset">Save</button></div>
       <p class="tip">Paste a Daily room link (README → Video calls). Everyone in the group gets a Video call button at the top, beside this week's passage. When you're in the call, members who join follow you through the passage.</p>`
     : `<p class="tip">${g.call_url ? "Tap <b>Video call</b> at the top of the app to join." : "Your leader hasn't set up a video call yet."}</p>`}
     ${isLeader() ? callPrivHTML(g) : ""}
     ${isLeader() ? reportsHTML() : ""}
     <div class="lbl" style="margin-top:22px">Members · ${members.length}</div>
     ${members.map(m => `<div class="hrow"><span class="av" style="--pc:${pcolor(m.id)}">${esc((m.name || "?").charAt(0))}</span><span style="flex:1">${esc(m.id === ME.id ? `${fullName(PROF)} (you)` : m.name || "Someone")}${PEERS[m.id] ? ` <small class="online">● here now</small>` : ""}</span><small>${m.role === "leader" ? "Leader" : ""}</small>${isLeader() && m.id !== ME.id ? `<button class="chip" data-a="grole" data-u="${esc(m.id)}" data-r="${m.role === "leader" ? "member" : "leader"}">${m.role === "leader" ? "Make member" : "Make leader"}</button><button class="chip ledel" data-a="mremove" data-u="${esc(m.id)}">Remove</button>` : ""}</div>`).join("")}
     <div class="lbl" style="margin-top:22px">Highlights</div>
     <div class="set"><span>Show the group's highlights</span><button class="chip" data-a="tghl" aria-pressed="${!!S.showGhl}">${S.showGhl ? "On" : "Off"}</button></div>
     <div class="set"><span>Let the group see my highlights</span><button class="chip" data-a="tshl" aria-pressed="${!!S.shareHl}">${S.shareHl ? "On" : "Off"}</button></div>
     <div class="lbl" style="margin-top:22px">Keep a copy</div>
     <div class="frow"><button class="chip" data-a="exp" data-f="txt">Download notes (.txt)</button><button class="chip" data-a="exp" data-f="json">Download everything (.json)</button></div>
     <div class="frow"><button class="chip" data-a="trash">Recently deleted</button></div>
     <div id="trash"></div>` : `<p class="tip" style="margin-top:0">Share notes, replies and highlights with your Bible study, and see where everyone is reading.</p>`}
   <div class="lbl" style="margin-top:22px">Start a group</div><div class="frow"><input class="field" id="gname" placeholder="Group name, e.g. Wednesday Bible Study" maxlength="60"><button class="btn${g ? " ghost" : ""}" data-a="gcreate">Start</button></div>
   <div class="lbl">Join with a code</div><div class="frow"><input class="field" id="gcode" placeholder="e.g. WED-7KQ2XM" autocapitalize="characters" maxlength="12"><button class="btn${g ? " ghost" : ""}" data-a="gjoin">Join</button></div>
   <div class="lbl" style="margin-top:22px">Account</div>${acctCardHTML()}${accountSaveHTML()}
   ${g ? `<div class="frow"><button class="chip" data-a="gleave">Leave ${esc(g.name)}</button></div>` : ""}
   <div class="frow"><button class="chip" data-a="privacy">Privacy</button><button class="chip ledel" data-a="acctdel">Delete my account</button></div>
   ${g && isLeader() ? `<div class="danger"><div class="lbl" style="margin-top:0;color:#b3412e">Delete this group</div>
     <p class="tip" style="margin:0 0 10px">This removes ${esc(g.name)} for everyone: its members list, shared notes, replies and reactions. Nobody loses their writing. Each person's notes and replies are copied back to them as private notes, labeled “${esc(g.name)}”. Shared highlights and markup become private. This can't be undone.</p>
     <div class="frow"><input class="field" id="gdelname" placeholder="Type ${esc(g.name)} to confirm" aria-label="Type the group name to confirm" autocomplete="off"><button class="btn bad" data-a="gdelete">Delete</button></div></div>` : ""}
   </div>`);
  const s2 = $("#gsel2", dlg); if (s2) s2.addEventListener("change", e => { closeOv(); selectGroup(e.target.value); });
  if (isLeader()) callPrivCheck(g);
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
  if (typeof lessonAction === "function" && await lessonAction(a, d, t)) return true;
  const host = panelHost();
  const fail = (e, msg) => { toast(msg || (e && e.message) || "Something went wrong"); };
  switch (a) {
    case "signin": {
      const em = ($("#email", host) || {}).value || ""; if (!/^\S+@\S+\.\S+$/.test(em.trim())) { toast("Enter your email address"); return true; }
      t.disabled = true;
      const ck = tsNeeded() ? await tsToken() : null; if (tsNeeded() && !ck) { t.disabled = false; toast("Please finish the quick safety check first"); return true; }
      const { error } = await SB.auth.signInWithOtp({ email: em.trim(), options: Object.assign({ emailRedirectTo: location.href.split("#")[0] }, ck ? { captchaToken: ck } : {}) });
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
      if (code && !/^[A-Z]{1,3}-[A-Z0-9]{4,8}$/.test(code)) { toast("Codes look like WED-7KQ2XM"); $("#jcode", host).focus(); return true; }
      t.disabled = true; t.textContent = "Joining…"; cloudMsg = "";
      PENDING_JOIN = { first: f.slice(0, 40), last: l.toUpperCase(), code }; INVITE = null;
      let opts;
      if (tsNeeded()) { const tk = await tsToken(); if (!tk) { PENDING_JOIN = null; t.disabled = false; t.textContent = "Join"; toast("Please finish the quick safety check, then tap Join"); return true; } opts = { options: { captchaToken: tk } }; }
      const { error } = await SB.auth.signInAnonymously(opts);
      if (error) {
        PENDING_JOIN = null; t.disabled = false; t.textContent = "Join";
        const msg = /disabled|not enabled|anonymous/i.test(error.message) ? "Joining isn't switched on yet. Whoever set up Fellowscript: in Supabase, turn on Authentication › Sign In / Providers › Allow anonymous sign-ins." : /rate|too many/i.test(error.message) ? "Too many people joined from this network in the last hour. Try again a little later." : error.message;
        const box = $("#jmsg", host); if (box) box.textContent = msg; else toast(msg); return true;
      }
      return true;
    }
    case "emailmode": EMAIL_MODE = true; panel(); return true;
    case "glink": {
      try { sessionStorage.setItem("fs-google", "link"); } catch (e) {}
      const { error } = await SB.auth.linkIdentity({ provider: "google", options: { redirectTo: backHere() } });
      if (error) { try { sessionStorage.removeItem("fs-google"); } catch (e) {} toast(/manual linking|disabled/i.test(error.message) ? "Saving with Google isn't switched on yet. Ask whoever set up Fellowscript to turn on “Allow manual linking” in Supabase." : error.message); }
      return true; }
    case "homenote": { const n = NOTES[d.id]; if (!n) return true; if (typeof showHome === "function") showHome(false); await openNote(n.id, null); return true; }
    case "notifs": notifOv(); return true;
    case "notifgo": notifGo(+d.i); return true;
    case "gsignin": {
      try { sessionStorage.setItem("fs-google", "signin"); const typed = (($("#jcode") || {}).value || "").trim().toUpperCase(), k = INVITE || typed; if (/^[A-Z]{1,3}-[A-Z0-9]{4,8}$/.test(k)) sessionStorage.setItem("fs-invite", k); } catch (e) {}
      closeOv(); const { error } = await SB.auth.signInWithOAuth({ provider: "google", options: { redirectTo: backHere() } });
      if (error) toast(error.message); return true; }
    case "signout": signoutOv(); return true;
    case "signout2": { closeOv(); await SB.auth.signOut(); toast("Signed out"); if (typeof showHome === "function") showHome(true); return true; }
    case "editname": closeOv(); PROF = null; S.tab = "mine"; panel(); if (narrow()) openSheet(); return true;
    case "saveprof": {
      const f = (($("#pfirst", host) || {}).value || "").trim().replace(/\s+/g, " "), l = (($("#plast", host) || {}).value || "").trim();
      if (!f) { toast("Enter your first name"); $("#pfirst", host).focus(); return true; }
      if (!/^[A-Za-z]$/.test(l)) { toast("Enter the first letter of your last name"); $("#plast", host).focus(); return true; }
      const { data, error } = await SB.from("profiles").upsert({ id: ME.id, first_name: f.slice(0, 40), last_initial: l.toUpperCase() }).select().single();
      if (error) { fail(error); return true; }
      PROF = data; PNAMES[ME.id] = fullName(PROF); await afterProfile(authTok); renderAll(); await handleInvite(); return true;
    }
    case "nsave": {
      const ta = $("#ntext", host), body = (ta && ta.value || "").trim(); if (!body) { ta && ta.focus(); return true; }
      if (!CLOUD_ON || !ME || !PROF) return false;
      const ck = $("#nshare", host), toGroup = (ck ? ck.checked : ($("#nvis", host) || {}).value === "g") && GID; if (GID) S.lastVis = toGroup ? "g" : "me"; save();
      const editId = ta.dataset.edit;
      if (editId) {
        const { data, error } = await SB.from("notes").update({ body }).eq("id", editId).select().single();
        if (error) { fail(error); return true; } NOTES[data.id] = data; toast("Note updated");
      } else {
        const whole = S.mscope === "chapter", rg = !whole && nrangeOn(S.b, S.c, S.v || 1) ? NRANGE : null;
        const row = { ref: `${S.b}.${S.c}.${whole ? 0 : rg ? rg.v1 : S.v || 1}`, body: body.slice(0, 4000), group_id: toGroup ? GID : null };
        if (rg && rg.v2 > rg.v1) row.vend = rg.v2;
        try {
          let { data, error } = await SB.from("notes").insert(row).select().single();
          if (error && row.vend && /vend/i.test(error.message || "")) { const r2 = { ...row, body: `(${S.c}:${rg.v1}–${rg.v2}) ${row.body}`.slice(0, 4000) }; delete r2.vend; ({ data, error } = await SB.from("notes").insert(r2).select().single()); if (!error) toast("Saved. To link notes to several verses, run the latest schema.sql in Supabase."); }
          if (error) throw error; NOTES[data.id] = data; NRANGE = null; toast(toGroup ? "Shared with " + groupName() : "Note saved"); }
        catch (e) { if (netErr(e)) { (S.outbox = S.outbox || []).push({ kind: "note", id: "o" + Date.now(), ...row, at: Date.now() }); save(); toast("Saved — it will send when you're back online"); } else { fail(e); return true; } }
      }
      markNotes(); panel(); return true;
    }
    case "nedit": {
      if (!CLOUD_ON || !ME || !PROF) return false;
      const n = NOTES[d.id]; if (!n) return true;
      const ta = $("#ntext", host);
      if (!ta) { const [b, c, v] = n.ref.split(".").map(Number); S.mscope = v ? "verse" : "chapter"; save(); go(b, c, v || 1); setTimeout(() => { const x = $(`[data-a=nedit][data-id="${d.id}"]`, panelHost()); if (x) x.click(); }, 200); return true; }
      ta.value = n.body; ta.dataset.edit = d.id; const ck = $("#nshare", host); if (ck) { ck.checked = !!n.group_id; ck.disabled = true; } if (ta.closest(".ncomp")) ta.closest(".ncomp").classList.add("on");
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
      const sc = S.mscope, list = noteSort(noteList().filter(n => noteCovers(n, S.b, S.c, sc === "chapter" ? null : (S.v || 1))), true);
      copy(`${sc === "chapter" ? chapterTitle() : refLabel(S.b, S.c, S.v || 1)} — notes\n\n` + list.map(n => {
        const who = n.mine ? (fullName(PROF) || "Me") : nameOf(n.author);
        const reps = Object.values(REPLIES).filter(r => r.note_id === n.id && !r.deleted_at).map(r => `   ↳ ${nameOf(r.author) === "You" ? fullName(PROF) : nameOf(r.author)}: ${r.body}`).join("\n");
        return `${isWhole(n) ? "Whole chapter" : S.c + ":" + noteSpan(n)} · ${who}\n${n.body}${reps ? "\n" + reps : ""}`; }).join("\n\n"));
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
      if (!/^[A-Z]{1,3}-[A-Z0-9]{4,8}$/.test(code)) { toast("Codes look like WED-7KQ2XM"); return true; }
      const { data, error } = await SB.rpc("join_group", { group_code: code });
      if (error || !data) { fail(error, !error || /No group/.test(error.message) ? "No group with that code" : null); return true; }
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
    case "callshow": if (CALL) { CALLSIZE = narrow() ? (CALLSIZE === "min" ? "bubble" : CALLSIZE) : "small"; callShell(); } return true;
    case "callhide": CALLSIZE = "min"; callShell(); return true;
    case "mremove": {
      if (t.dataset.arm !== "1") { t.dataset.arm = "1"; t.textContent = "Tap again to remove"; setTimeout(() => { if (t.isConnected) { delete t.dataset.arm; t.textContent = "Remove"; } }, 4000); return true; }
      const who = nameOf(d.u); const { error } = await SB.from("members").delete().match({ group_id: GID, user_id: d.u });
      if (error) { fail(error); return true; } MEMBERS = MEMBERS.filter(m => m.id !== d.u); groupOv(); toast(`${who} was removed. To keep them from rejoining with the old link, tap New invite code.`); return true; }
    case "gnewcode": {
      if (t.dataset.arm !== "1") { t.dataset.arm = "1"; t.textContent = "Tap again: the old link will stop working"; setTimeout(() => { if (t.isConnected) { delete t.dataset.arm; t.textContent = "New invite code"; } }, 5000); return true; }
      const { data, error } = await SB.rpc("new_code", { g: GID }); if (error) { fail(error, /function|schema cache/i.test(error.message) ? "This needs the latest schema.sql. Run it in Supabase, then try again." : null); return true; }
      const g = GROUPS.find(x => x.id === GID); if (g) g.code = data; groupOv(); toast(`New code ${data}. The old link no longer works.`); return true; }
    case "report": reportOv(d.k, d.id); return true;
    case "reportsend": {
      const r = ($("input[name=rr]:checked", dlg) || {}).value || "Something else", more = (($("#rrmore", dlg) || {}).value || "").trim();
      const { error } = await SB.from("reports").insert({ group_id: GID, kind: d.k, target: d.id, reason: (more ? `${r}: ${more}` : r).slice(0, 500) });
      if (error && !/duplicate|unique/i.test(error.message)) { fail(error, /reports|relation|schema cache/i.test(error.message) ? "Reporting needs an update from your leader." : null); return true; }
      closeOv(); toast("Thanks. Your leaders will take a look."); return true; }
    case "rptok": case "rpthide": {
      const r = REPORTS.find(x => x.id === d.id); if (!r) return true;
      if (a === "rpthide") {
        let res;
        if (r.kind === "note") res = await SB.from("notes").update({ deleted_at: new Date().toISOString() }).eq("id", r.target).select().single();
        else if (r.kind === "reply") res = await SB.from("replies").update({ deleted_at: new Date().toISOString() }).eq("id", r.target).select().single();
        else { const [l, st, au] = r.target.split("|"); res = await SB.from("lesson_answers").delete().match({ lesson_id: l, step_id: st, author: au }); if (!res.error && LANS[`${l}|${st}`]) delete LANS[`${l}|${st}`][au]; }
        if (res && res.error) { fail(res.error); return true; }
        if (res && res.data && r.kind === "note") NOTES[res.data.id] = res.data; if (res && res.data && r.kind === "reply") REPLIES[res.data.id] = res.data;
      }
      await SB.from("reports").update({ resolved: true }).eq("id", r.id); r.resolved = true; REPORTS = REPORTS.filter(x => !x.resolved);
      groupOv(); refreshMine(); toast(a === "rpthide" ? "Hidden. The writer can still see it was removed." : "Dismissed"); return true; }
    case "ansdel": {
      if (t.dataset.arm !== "1") { t.dataset.arm = "1"; t.textContent = "Tap again"; return true; }
      const [l, st, au] = d.id.split("|"); const { error } = await SB.from("lesson_answers").delete().match({ lesson_id: l, step_id: st, author: au });
      if (error) { fail(error); return true; } if (LANS[`${l}|${st}`]) delete LANS[`${l}|${st}`][au]; lessonRefresh(true); toast("Answer removed"); return true; }
    case "callkeyset": {
      const k = (($("#callkey", dlg) || {}).value || "").trim(); if (k.length < 20) { toast("Paste the API key from your Daily dashboard (Developers)"); return true; }
      const { error } = await SB.rpc("set_call_key", { g: GID, key: k }); if (error) { fail(error, /function|schema cache/i.test(error.message) ? "This needs the latest schema.sql. Run it in Supabase, then try again." : null); return true; }
      $("#callkey", dlg).value = ""; toast("Saved. Now set the room to Private in Daily."); callPrivCheck(GROUPS.find(x => x.id === GID)); return true; }
    case "callkeydel": { const { error } = await SB.rpc("set_call_key", { g: GID, key: "" }); if (error) { fail(error); return true; } toast("Key removed"); callPrivCheck(GROUPS.find(x => x.id === GID)); return true; }
    case "acctdel": {
      openOv(`<div class="dh"><h3>Delete my account</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db">
        <p style="margin-top:0">This permanently deletes your name, your notes and replies (private and shared), your answers, highlights and markup.</p>
        <ul class="tip" style="margin:0 0 12px;padding-left:18px"><li>Groups you lead pass to another member. Groups where you're the only member are deleted.</li><li>Download a copy first if you want one: <button class="linkb" data-a="exp" data-f="txt">notes (.txt)</button>.</li><li>This can't be undone.</li></ul>
        <div class="frow"><input class="field" id="acctdelc" placeholder="Type DELETE to confirm" autocomplete="off" autocapitalize="characters" aria-label="Type DELETE to confirm"><button class="btn bad" data-a="acctdel2">Delete</button></div></div>`); return true; }
    case "acctdel2": {
      if ((($("#acctdelc", dlg) || {}).value || "").trim().toUpperCase() !== "DELETE") { toast("Type DELETE to confirm"); return true; }
      t.disabled = true; const { error } = await SB.rpc("delete_my_account"); t.disabled = false;
      if (error) { fail(error, /function|schema cache/i.test(error.message) ? "Account deletion needs the latest schema.sql in Supabase." : null); return true; }
      closeOv(); try { await SB.auth.signOut(); } catch (e) {} S.outbox = []; save(); toast("Your account and everything you wrote were deleted."); return true; }
    case "privacy": closeOv(); window.open("privacy.html", "_blank", "noopener"); return true;
    case "callmode": $(".cmenu")?.remove(); CALLSIZE = d.m; callShell(); return true;
    case "calllay": callLayMenu(t); return true;
    case "homefollow": { if (typeof showHome === "function") showHome(false); const l = lessonLive(); if (l) { OWNVIEW = false; lessonFollow(l, false); if (narrow()) { S.tab = "lesson"; panel(); openSheet(); } else panel(); } return true; }
    case "callmic": try { const f = CALL && CALL.frame; if (f) { const r = f.setLocalAudio(!f.localAudio()); if (r && r.catch) r.catch(() => {}); } } catch (e) {} setTimeout(updCallBar, 150); return true;
    case "callcam": try { const f = CALL && CALL.frame; if (f) { const r = f.setLocalVideo(!f.localVideo()); if (r && r.catch) r.catch(() => {}); } } catch (e) {} setTimeout(updCallBar, 150); return true;
    case "callgrid": if (CALL) { CALL.grid = !CALL.grid; try { const r = CALL.frame && CALL.frame.setActiveSpeakerMode(!CALL.grid); if (r && r.catch) r.catch(() => {}); } catch (e) {} t.setAttribute("aria-pressed", CALL.grid); } return true;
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
    case "wkgo": { const x = parsePassages((weekGroup() || {}).passage)[+d.i || 0]; if (x) { if (HOME && typeof showHome === "function") showHome(false); go(x.b, x.c, x.v || 0); } return true; }
    case "wkhere": wkAdd(`${S.b}.${S.c}`); return true;
    case "wkadd": { const i = $("#wkref", dlg), p = passageFromText(i && i.value); if (!p) { toast("Type a passage like John 3, John 3:1-21 or Psalm 23; Romans 8"); i && i.focus(); return true; } wkAdd(p); return true; }
    case "wkrm": { WKDRAFT.splice(+d.i, 1); wkEdRender(); return true; }
    case "wkup": { const i = +d.i; if (i > 0) { [WKDRAFT[i - 1], WKDRAFT[i]] = [WKDRAFT[i], WKDRAFT[i - 1]]; wkEdRender(); } return true; }
    case "wkset": case "wkclear": {
      let passage = null, note = null;
      if (a === "wkset") {
        const i = $("#wkref", dlg), typed = i && i.value.trim();
        if (typed) { const p = passageFromText(typed); if (!p) { toast("Type a passage like John 3, John 3:1-21 or Psalm 23; Romans 8"); i.focus(); return true; } wkAdd(p, true); }
        if (!WKDRAFT.length) { toast("Add at least one passage"); i && i.focus(); return true; }
        passage = WKDRAFT.slice(0, PASSAGE_MAX).join(","); note = (($("#wknote", dlg) || {}).value || "").trim().slice(0, 200) || null;
      }
      const { data, error } = await SB.from("groups").update({ passage, passage_note: note }).eq("id", GID).select().single();
      if (error) {
        if (passage && passage.includes(",") && /passage|check|constraint/i.test(error.message || "")) { const m = $("#wkmsg", dlg); if (m) m.innerHTML = `To save more than one passage, finish a quick update: in Supabase, open <b>SQL Editor</b>, paste the latest <b>schema.sql</b> and tap <b>Run</b>. Then try again.`; else toast("Run the latest schema.sql in Supabase to save more than one passage"); return true; }
        fail(error); return true; }
      const g = weekGroup(); Object.assign(g, { passage: data.passage || null, passage_note: data.passage_note || "", passage_set_at: data.passage_set_at || null });
      S.seenWeek = S.seenWeek || {}; S.seenWeek[g.id] = g.passage_set_at; save();
      renderWeek(); if (typeof homeRefresh === "function") homeRefresh(); groupOv(); toast(passage ? "This week: " + passageLabel(passage) : "Passage cleared"); return true;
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

/* ===================== lessons: prepare and teach step by step ===================== */
let LESSONS = {}, LANS = {}, LPRIV = {}, LESSON_OFF = false;
let LEDIT = null, LSEL = null, LREV = null, LSAVE_T = null, LPRES = false, LTEACH_SET = false;
const LKINDS = { point: ["Teaching point", '<path d="M4 6h16M4 12h10M4 18h13"/>'], q: ["Question", '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 015 .8c0 1.8-2.5 2.2-2.5 3.7M12 17.2v.1"/>'], ref: ["Cross-reference", '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>'], img: ["Picture", '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M20.5 16l-5-5-8 8"/>'], pray: ["Prayer & application", '<path d="M4 6.5A2.5 2.5 0 016.5 4h11A2.5 2.5 0 0120 6.5v8a2.5 2.5 0 01-2.5 2.5H11l-4.5 3.5V17A2.5 2.5 0 014 14.5z"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01" stroke-width="2.6"/>'] };
const LSV = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const lIcon = k => LSV((LKINDS[k] || LKINDS.point)[1]);
const lessonLive = () => Object.values(LESSONS).filter(l => l.status === "live").sort((a, b) => String(b.taught_at || "").localeCompare(String(a.taught_at || "")))[0] || null;
const lessonActive = () => !!(GID && (lessonLive() || (LEDIT && LESSONS[LEDIT]) || (LREV && LESSONS[LREV.id])));
const lRef = r => { const p = String(r || "").split(".").map(Number); return p.length === 3 && B[p[0]] ? p : null; };
const lRefLabel = r => { const p = lRef(r); return p ? refLabel(p[0], p[1], p[2]) : ""; };
const lNewId = () => "s" + Math.random().toString(36).slice(2, 9);
const lAnsKey = (lid, sid) => lid + "|" + sid;
function lessonView() {           // which lesson + step the viewer is looking at
  if (LREV && LESSONS[LREV.id]) return { l: LESSONS[LREV.id], i: LREV.i, mode: LREV.preview ? "preview" : "review" };
  const live = lessonLive(); if (live) return { l: live, i: Math.min(live.at, Math.max(0, live.steps.length - 1)), mode: "live" };
  return null;
}
function lessonsFail(e) { if (/lessons|relation|schema cache|does not exist/i.test((e && e.message) || "")) { LESSON_OFF = true; return true; } return false; }
async function loadLessons() {
  LESSONS = {}; LANS = {}; LPRIV = {};
  if (!GID || LESSON_OFF) return;
  try {
    const rows = await fetchAll(() => SB.from("lessons").select("*").eq("group_id", GID));
    for (const l of rows) if (isLeader() || l.status !== "draft") LESSONS[l.id] = normLesson(l);
    const ans = await fetchAll(() => SB.from("lesson_answers").select("*").eq("group_id", GID));
    for (const a of ans) if (LESSONS[a.lesson_id]) (LANS[lAnsKey(a.lesson_id, a.step_id)] ||= {})[a.author] = a;
    if (isLeader()) { const pr = await fetchAll(() => SB.from("lesson_private").select("*")); for (const p of pr) if (LESSONS[p.lesson_id]) LPRIV[p.lesson_id] = p.notes || {}; }
  } catch (e) { lessonsFail(e); }
  if (LEDIT && !LESSONS[LEDIT]) LEDIT = null;
}
function normLesson(l) { return { ...l, steps: Array.isArray(l.steps) ? l.steps.filter(s => s && s.id && LKINDS[s.kind]) : [] }; }
function onLessonEvent(p) {
  if (p.eventType === "DELETE") { if (p.old && p.old.id) { delete LESSONS[p.old.id]; if (LEDIT === p.old.id) LEDIT = null; if (LREV && LREV.id === p.old.id) LREV = null; } }
  else if (p.new && p.new.group_id === GID) {
    const n = normLesson(p.new);
    if (!isLeader() && n.status === "draft") delete LESSONS[n.id];
    else {
      const old = LESSONS[n.id];
      const echo = LEDIT === n.id && old && old.status === n.status;
      if (LEDIT === n.id && old) { n.title = old.title; n.steps = old.steps; }   // keep my unsaved edits
      if (echo) { LESSONS[n.id] = n; if (typeof applyLessonPins === "function") applyLessonPins(); return; }   // my own save coming back: nothing to redraw
      LESSONS[n.id] = n;
      if (n.status === "live" && (!old || old.status !== "live" || old.at !== n.at)) lessonFollow(n, !old || old.status !== "live");
      if (old && old.status === "live" && n.status === "done") { toast(`“${n.title}” has ended. The recap is under Lessons.`); if (LTEACH_SET && isLeader()) { S.teach = false; LTEACH_SET = false; save(); } }
    }
  }
  lessonRefresh();
}
function onAnswerEvent(p) {
  const r = p.eventType === "DELETE" ? p.old : p.new; if (!r || !r.lesson_id) return;
  const k = lAnsKey(r.lesson_id, r.step_id);
  if (p.eventType === "DELETE") { if (LANS[k]) delete LANS[k][r.author]; } else (LANS[k] ||= {})[r.author] = r;
  lessonRefresh(true);
}
function lessonFollow(l, started) {
  if (isLeader() && ME && l.author === ME.id) return;
  if (started) toast(`${nameOf(l.author)} started the lesson “${l.title}”`);
  if (typeof OWNVIEW !== "undefined" && OWNVIEW) return;
  const st = l.steps[l.at], p = st && lRef(st.ref);
  if (p && (p[0] !== S.b || p[1] !== S.c || p[2] !== S.v)) { FOLLOW_NAV = true; try { go(p[0], p[1], p[2], { replace: true }); } finally { FOLLOW_NAV = false; } }
}
function lessonRefresh(answersOnly) {
  if (typeof homeRefresh === "function") homeRefresh(); if (typeof renderCallCard === "function") renderCallCard();
  if (typeof applyLessonPins === "function") applyLessonPins();
  renderLessonBar();
  if (LPRES) renderPresenter();
  if (answersOnly) { const v = lessonView(); if (v && v.l.steps[v.i]) $$(".lans").forEach(el => { const ae = document.activeElement; if (!(ae && ae.tagName === "TEXTAREA" && el.contains(ae))) el.outerHTML = lAnswersHTML(v.l, v.l.steps[v.i], v.mode); }); return; }
  const ae = document.activeElement; if (ae && ae.closest && ae.closest("[data-lf]")) return;   // don't redraw under someone typing
  if (typeof panel === "function" && cur) panel();
}
/* ---------- pins in the text ---------- */
function applyLessonPins() {
  if (typeof readEl === "undefined" || !cur) return;
  $$(".lpin", readEl).forEach(x => x.remove());
  let l = null, upto = -1, curI = -1;
  if (LEDIT && LESSONS[LEDIT]) { l = LESSONS[LEDIT]; upto = 999; curI = l.steps.findIndex(s => s.id === LSEL); }
  else { const v = lessonView(); if (v) { l = v.l; upto = v.mode === "live" ? v.i : 999; curI = v.i; } }
  if (!l) return;
  l.steps.forEach((s, i) => {
    if (i > upto) return; const p = lRef(s.ref); if (!p || p[0] !== S.b || p[1] !== S.c) return;
    const vEl = $(`.v[data-v="${p[2]}"]`, readEl); if (!vEl) return; const vn = $(".vn", vEl); if (!vn) return;
    const x = document.createElement("button"); x.className = "lpin" + (i === curI ? " on" : i < curI ? " done" : ""); x.dataset.a = "lpin"; x.dataset.i = i; x.textContent = i + 1; x.setAttribute("aria-label", `Lesson step ${i + 1}: ${s.title || LKINDS[s.kind][0]}`); vn.before(x);
  });
}
/* ---------- the lesson window / tab ---------- */
function lessonWinHTML() {
  if (!lessonActive()) return "";
  if (LEDIT && LESSONS[LEDIT]) return `<section class="win lwin" data-w="lesson">${lessonEditorHTML(LESSONS[LEDIT])}</section>`;
  const v = lessonView(); if (!v) return "";
  return `<section class="win lwin" data-w="lesson">${lessonCardHTML(v)}</section>`;
}
function lDots(n, i) { return `<span class="ldots" aria-hidden="true">${Array.from({ length: n }, (_, k) => `<i class="${k < i ? "d" : k === i ? "on" : ""}"></i>`).join("")}</span>`; }
function lessonCardHTML(v) {
  const { l, i, mode } = v, s = l.steps[i], n = l.steps.length, lead = isLeader() && mode === "live";
  if (!s) return `<header class="wh"><span class="wi">${lIcon("point")}</span><h3>Lesson</h3><span class="sp"></span></header><div class="wb"><p class="whint">“${esc(l.title)}” has no steps yet.</p></div>`;
  const tag = `<span class="ltag">${lIcon(s.kind)}${esc(LKINDS[s.kind][0])}</span>${s.ref ? `<button class="lref" data-a="lgo" data-r="${esc(s.ref)}">${esc(lRefLabel(s.ref))}</button>` : ""}`;
  const head = `<header class="wh"><span class="wi">${lIcon("point")}</span><h3>Lesson</h3><small>${esc(l.title)}</small><span class="sp"></span>${lDots(n, i)}<span class="lcount">${i + 1} of ${n}</span></header>`;
  const banner = mode === "preview" ? `<div class="lbanner">Preview: this is what your group will see. <button data-a="lprevend">Back to editing</button></div>` : mode === "review" ? `<div class="lbanner">Going through the lesson again. <button data-a="lrevend">Close</button></div>` : "";
  const nav = (mode !== "live" || lead) ? `<div class="lnav">${i > 0 ? `<button class="btn ghost" data-a="lstep" data-d="-1">Back</button>` : `<span></span>`}<span class="sp"></span>${lead ? `<button class="chip" data-a="lpres">Presenter view</button><button class="chip" data-a="lend">End lesson</button>` : ""}${i < n - 1 ? `<button class="btn" data-a="lstep" data-d="1">Next</button>` : lead ? "" : `<span></span>`}</div>` : `<div class="lnav"><span class="tip" style="margin:0">${esc(nameOf(l.author))} moves the lesson forward.</span><span class="sp"></span><button class="chip" data-a="lpres">Presenter view</button></div>`;
  const priv = lead && LPRIV[l.id] && LPRIV[l.id][s.id] ? `<div class="lpriv"><b>Your private note</b> ${esc(LPRIV[l.id][s.id])}</div>` : "";
  return `${head}${banner}<div class="wb lbody">${tag}<h4 class="lttl">${esc(s.title || LKINDS[s.kind][0])}</h4>${lBodyHTML(s)}${priv}${s.kind === "q" && s.collect ? lAnswersHTML(l, s, mode) : ""}${nav}</div>`;
}
function lBodyHTML(s) {
  let h = s.body ? `<p class="lbtx">${esc(s.body).replace(/\n/g, "<br>")}</p>` : "";
  if (s.kind === "ref" && s.target) h += `<blockquote class="lquote" data-lref="${esc(s.target)}"><b>${esc(lRefLabel(s.target) || s.target)}</b><span>…</span></blockquote>`;
  if (s.kind === "img" && /^https:\/\/\S+$/.test(s.img || "")) h += `<img class="limg" src="${esc(s.img)}" alt="${esc(s.title || "Lesson picture")}" loading="lazy" referrerpolicy="no-referrer">`;
  return h;
}
function lAnswersHTML(l, s, mode) {
  const all = Object.values(LANS[lAnsKey(l.id, s.id)] || {}).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const mine = ME && (LANS[lAnsKey(l.id, s.id)] || {})[ME.id];
  const showNames = !s.anon || isLeader();
  const can = l.status !== "draft" && mode !== "preview";
  return `<div class="lans"><div class="lbl">Answers · ${all.length}${s.anon ? " · names hidden" : ""}</div>
   ${all.map(a => `<div class="lan">${showNames ? `<b>${esc(nameOf(a.author))}</b>${lBadge(a.author)} ` : ""}${esc(a.body)}${ME && a.author !== ME.id && !isLeader() ? `<button class="lrep" data-a="report" data-k="answer" data-id="${esc(a.lesson_id + "|" + a.step_id + "|" + a.author)}" aria-label="Report this answer">Report</button>` : ""}${isLeader() && ME && a.author !== ME.id ? `<button class="lrep" data-a="ansdel" data-id="${esc(a.lesson_id + "|" + a.step_id + "|" + a.author)}" aria-label="Remove this answer">Remove</button>` : ""}</div>`).join("") || `<p class="tip" style="margin:4px 0 0">No answers yet.</p>`}
   ${can ? `<div class="frow lansf"><textarea class="field lansin" rows="2" maxlength="1000" placeholder="${mine ? "Change your answer…" : "Your answer…"}" aria-label="Your answer">${mine ? esc(mine.body) : ""}</textarea><button class="btn" data-a="lanswer" data-l="${l.id}" data-s="${esc(s.id)}">${mine ? "Update" : "Send"}</button></div>` : ""}</div>`;
}
async function lessonAfterRender(host) {
  for (const q of $$(".lquote[data-lref]", host || document)) {
    const p = lRef(q.dataset.lref); const sp = $("span", q); if (!p || !sp) continue;
    try { const K = await book(p[0]); sp.textContent = (K.BSB[p[1] - 1] || [])[p[2] - 1] || ""; } catch (e) { sp.textContent = ""; }
  }
}
/* ---------- editor ---------- */
function lessonEditorHTML(l) {
  const priv = LPRIV[l.id] || {};
  const rows = l.steps.map((s, i) => {
    const open = s.id === LSEL;
    const head = `<div class="lsr${open ? " open" : ""}"><button class="lsrh" data-a="lsel" data-s="${esc(s.id)}" aria-expanded="${open}"><span class="lnum">${i + 1}</span><span class="lsrt"><span class="ltag">${lIcon(s.kind)}${esc(LKINDS[s.kind][0])}</span><b>${esc(s.title || "Untitled step")}</b></span><span class="lsrr">${esc(s.ref ? lRefLabel(s.ref) : "")}</span></button>`;
    if (!open) return head + `</div>`;
    return head + `<div class="lsrb">
      <label class="lfl">Kind<select class="field" data-lf="kind" data-s="${esc(s.id)}">${Object.entries(LKINDS).map(([k, [n]]) => `<option value="${k}"${k === s.kind ? " selected" : ""}>${n}</option>`).join("")}</select></label>
      <div class="lfl">Verse <span class="lrefv">${esc(s.ref ? lRefLabel(s.ref) : "None")}</span><div class="lverse">${s.ref !== `${S.b}.${S.c}.${S.v || 1}` ? `<button class="chip" data-a="lsetref" data-s="${esc(s.id)}">Move to ${esc(refLabel(S.b, S.c, S.v || 1))}</button>` : ""}${s.ref ? `<button class="chip" data-a="lclrref" data-s="${esc(s.id)}">No verse</button>` : ""}</div></div>
      <label class="lfl">${s.kind === "q" ? "Question" : "Title"}<input class="field" data-lf="title" data-s="${esc(s.id)}" value="${esc(s.title || "")}" maxlength="140"></label>
      <label class="lfl">${s.kind === "q" ? "Note for the group (optional)" : "What you'll say"}<textarea class="field" rows="3" data-lf="body" data-s="${esc(s.id)}" maxlength="1500">${esc(s.body || "")}</textarea></label>
      ${s.kind === "ref" ? `<label class="lfl">Verse to show<input class="field" data-lf="target" data-s="${esc(s.id)}" value="${esc(s.target ? lRefLabel(s.target) : "")}" placeholder="Ezekiel 36:26"></label>` : ""}
      ${s.kind === "img" ? `<label class="lfl">Picture link (https://…)<input class="field" data-lf="img" data-s="${esc(s.id)}" value="${esc(s.img || "")}" placeholder="https://…/map.jpg" inputmode="url"></label>` : ""}
      ${s.kind === "q" ? `<div class="lchk"><div class="lrow2"><button class="tg" data-a="ltog" data-k="collect" data-s="${esc(s.id)}" aria-pressed="${!!s.collect}" aria-label="Collect answers"></button>Collect answers on phones</div><div class="lrow2"><button class="tg" data-a="ltog" data-k="anon" data-s="${esc(s.id)}" aria-pressed="${!!s.anon}" aria-label="Hide names"></button>Hide names on answers</div></div>` : ""}
      <label class="lfl">Private note, only for you<textarea class="field" rows="2" data-lf="priv" data-s="${esc(s.id)}" maxlength="1500" placeholder="Reminders, illustrations…">${esc(priv[s.id] || "")}</textarea></label>
      <div class="lsra"><button class="ib" data-a="lmove" data-s="${esc(s.id)}" data-d="-1" aria-label="Move up"${i ? "" : " disabled"}>${IC.up}</button><button class="ib" data-a="lmove" data-s="${esc(s.id)}" data-d="1" aria-label="Move down"${i < l.steps.length - 1 ? "" : " disabled"}>${IC.down}</button><span class="sp"></span><button class="chip" data-a="ldelstep" data-s="${esc(s.id)}">Remove step</button></div></div></div>`;
  }).join("");
  return `<header class="wh ledith"><span class="wi">${lIcon("point")}</span><h3>Lesson prep</h3><small>Only leaders see this until you teach it</small><span class="sp"></span><button class="ib" data-a="lclose" aria-label="Close the editor">${IC.x}</button></header>
   <div class="wb ledit"><input class="field lt" data-lf="ltitle" value="${esc(l.title)}" maxlength="120" aria-label="Lesson title">
   <p class="tip" style="margin:6px 0 10px">${l.steps.length} step${l.steps.length === 1 ? "" : "s"} · saved automatically${l.status === "done" ? " · taught before" : ""}</p>
   ${rows || `<p class="whint" style="padding:6px 0">Tap a verse in the text, then add a step for it below.</p>`}
   <div class="ladd"><div class="lbl" style="margin:12px 0 6px">Add a step at ${esc(refLabel(S.b, S.c, S.v || 1))}</div><div class="xr">${Object.entries(LKINDS).map(([k, [n, d]]) => `<button class="chip" data-a="laddstep" data-k="${k}">${LSV(d)}${n}</button>`).join("")}</div></div>
   <div class="lnav" style="margin-top:14px"><button class="chip" data-a="lpreview">Preview as member</button><button class="chip" data-a="lpres" data-l="${l.id}">Presenter view</button><span class="sp"></span><button class="btn" data-a="lstart" data-l="${l.id}"${l.steps.length ? "" : " disabled"}>Teach this lesson</button></div>
   <div class="lnav" style="margin-top:18px;padding-top:12px;border-top:1px solid var(--line)"><button class="chip ledel" data-a="ldel" data-l="${l.id}">Delete lesson</button><span class="sp"></span><button class="chip" data-a="lclose">Done</button></div></div>`;
}
function lessonSaveSoon(l) { clearTimeout(LSAVE_T); LSAVE_T = setTimeout(() => lessonSaveNow(l.id), 700); }
async function lessonSaveNow(id) {
  clearTimeout(LSAVE_T); const l = LESSONS[id]; if (!l) return;
  const { error } = await SB.from("lessons").update({ title: l.title, steps: l.steps, passage: l.passage }).eq("id", id);
  if (error) toast("Couldn't save the lesson. Check your connection.");
  if (LPRIV[id]) { const r = await SB.from("lesson_private").upsert({ lesson_id: id, notes: LPRIV[id], updated_at: new Date().toISOString() }); if (r.error) toast("Couldn't save your private notes."); }
}
document.addEventListener("input", e => {
  const t = e.target; if (!t || !t.dataset || !t.dataset.lf || !LEDIT) return;
  const l = LESSONS[LEDIT]; if (!l) return; const f = t.dataset.lf;
  if (f === "ltitle") { l.title = t.value.trim().slice(0, 120) || "Untitled lesson"; lessonSaveSoon(l); return; }
  const s = l.steps.find(x => x.id === t.dataset.s); if (!s) return;
  if (f === "priv") { (LPRIV[l.id] ||= {})[s.id] = t.value.slice(0, 1500); if (!t.value) delete LPRIV[l.id][s.id]; lessonSaveSoon(l); return; }
  if (f === "target") { const r = parseRef(t.value.trim()); s.target = r && r.v ? `${r.b}.${r.c}.${r.v}` : ""; lessonSaveSoon(l); return; }
  if (f === "kind") return;
  s[f] = t.value.slice(0, f === "body" ? 1500 : f === "img" ? 500 : 140);
  if (f === "title") { const b = t.closest(".lsr") && $(".lsrh b", t.closest(".lsr")); if (b) b.textContent = s.title || "Untitled step"; }
  lessonSaveSoon(l);
});
document.addEventListener("change", e => {
  const t = e.target; if (!t || !t.dataset || t.dataset.lf !== "kind" || !LEDIT) return;
  const l = LESSONS[LEDIT], s = l && l.steps.find(x => x.id === t.dataset.s); if (!s) return;
  s.kind = t.value; if (s.kind === "q" && s.collect == null) s.collect = true; lessonSaveSoon(l); panel();
});
/* ---------- phone bar ---------- */
function renderLessonBar() {
  let bar = $("#lbar");
  const v = !LEDIT && lessonView();
  document.body.classList.toggle("lbaron", !!(v && v.mode === "live" && narrow()));
  if (!v || v.mode !== "live" || !narrow()) { if (bar) bar.hidden = true; return; }
  if (!bar) { bar = document.createElement("button"); bar.id = "lbar"; bar.className = "lbar"; bar.dataset.a = "lopen"; document.body.append(bar); }
  const s = v.l.steps[v.i]; bar.hidden = false;
  const nA = s && s.kind === "q" ? Object.keys(LANS[lAnsKey(v.l.id, s.id)] || {}).length : -1;
  bar.innerHTML = `<span class="lbchip">${lIcon(s ? s.kind : "point")}Step ${v.i + 1} of ${v.l.steps.length}</span><span class="lbn">${nA >= 0 ? `${nA} answer${nA === 1 ? "" : "s"}` : esc(nameOf(v.l.author))}${IC.up}</span><span class="lbt">${esc(s ? (s.title || LKINDS[s.kind][0]) : v.l.title)}</span>`;
}
/* ---------- presenter ---------- */
function renderPresenter() {
  let el = $("#pres"); const v = lessonView() || (LEDIT && LESSONS[LEDIT] ? { l: LESSONS[LEDIT], i: Math.max(0, LESSONS[LEDIT].steps.findIndex(s => s.id === LSEL)), mode: "preview" } : null);
  if (!LPRES || !v) { if (el) el.remove(); LPRES = false; return; }
  if (!el) { el = document.createElement("div"); el.id = "pres"; el.className = "pres"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Presenter view"); document.body.append(el); }
  const { l, i } = v, s = l.steps[i] || {}, p = lRef(s.ref), g = GROUPS.find(x => x.id === GID) || {}, ctl = isLeader();
  const n = Object.keys(PEERS || {}).length;
  el.innerHTML = `<header><img src="icon.svg" alt="" width="36" height="36"><b>${esc(l.title)}</b><span class="pp">${esc(l.passage ? lPassageLabel(l.passage) : "")}</span><span class="sp"></span>${lDots(l.steps.length, i)}<span class="pcnt">${i + 1} of ${l.steps.length}</span><button class="ib" data-a="lpresx" aria-label="Close presenter view">${IC.x}</button></header>
   <main><section class="pv">${p ? `<div class="pr">${esc(lRefLabel(s.ref).toUpperCase())}</div><p class="pt" data-pv="${esc(s.ref)}">…</p>` : `<div class="pr">${esc(l.title.toUpperCase())}</div>`}</section>
   <section class="ps"><span class="ltag">${lIcon(s.kind || "point")}${esc((LKINDS[s.kind] || LKINDS.point)[0])}</span><h2>${esc(s.title || "")}</h2>${s.body ? `<p>${esc(s.body).replace(/\n/g, "<br>")}</p>` : ""}${s.kind === "ref" && s.target ? `<h3>${esc(lRefLabel(s.target))}</h3><p class="pq" data-pv="${esc(s.target)}">…</p>` : ""}${s.kind === "img" && /^https:\/\//.test(s.img || "") ? `<img src="${esc(s.img)}" alt="" referrerpolicy="no-referrer">` : ""}</section></main>
   <footer><span>Join on your phone:</span><b>${esc(location.host)}</b>${g.code ? `<span>·</span><span>code</span><b>${esc(g.code)}</b>` : ""}<span class="sp"></span><span>${n} here now</span>${ctl && v.mode === "live" ? `<button class="pbn" data-a="lstep" data-d="-1" aria-label="Previous step">${IC.up}</button><button class="pbn" data-a="lstep" data-d="1" aria-label="Next step">${IC.down}</button>` : ""}</footer>`;
  $$("[data-pv]", el).forEach(async x => { const q = lRef(x.dataset.pv); if (!q) return; try { const K = await book(q[0]); x.textContent = (K.BSB[q[1] - 1] || [])[q[2] - 1] || ""; } catch (e) { x.textContent = ""; } });
}
const lPassageLabel = ps => { const p = String(ps).split(".").map(Number); return B[p[0]] ? refLabel(p[0], p[1], 1).replace(/:1$/, "") : ""; };
document.addEventListener("keydown", e => { if (!LPRES) return; if (e.key === "Escape") { LPRES = false; renderPresenter(); } else if (isLeader() && lessonLive() && (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === " ")) { e.preventDefault(); lessonStep(e.key === "ArrowLeft" ? -1 : 1); } });
/* ---------- lessons list ---------- */
function lessonsOv() {
  if (!GID) { toast("Join or start a group to use lessons"); return; }
  if (LESSON_OFF) { openOv(`<div class="dh"><h3>Lessons</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db"><p>Lessons need the latest database update. In Supabase, open <b>SQL Editor</b>, paste the whole <i>schema.sql</i>, and run it.</p></div>`); return; }
  const all = Object.values(LESSONS).sort((a, b) => String(b.updated_at || "").localeCompare(String(a.updated_at || "")));
  const live = all.filter(l => l.status === "live"), drafts = all.filter(l => l.status === "draft"), done = all.filter(l => l.status === "done");
  const item = (l, btns) => `<div class="lli"><div class="llt"><b>${esc(l.title)}</b><small>${esc([lPassageLabel(l.passage), `${l.steps.length} steps`, l.taught_at ? new Date(l.taught_at).toLocaleDateString() : ""].filter(Boolean).join(" · "))}</small></div><div class="llb">${btns}</div></div>`;
  openOv(`<div class="dh"><h3>Lessons</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db">
   ${isLeader() ? `<div class="frow" style="margin:0 0 14px"><button class="btn" data-a="lnew">New lesson on ${esc(chapterTitle())}</button></div>` : ""}
   ${live.length ? `<div class="lbl">Live now</div>${live.map(l => item(l, `<button class="chip" data-a="ljoin" data-l="${l.id}">Open</button>${isLeader() ? `<button class="chip" data-a="lend">End</button>` : ""}`)).join("")}` : ""}
   ${isLeader() ? `<div class="lbl">Drafts</div>${drafts.map(l => item(l, `<button class="chip" data-a="ledit" data-l="${l.id}">Edit</button><button class="chip" data-a="ldel" data-l="${l.id}">Delete</button>`)).join("") || `<p class="tip">No drafts yet.</p>`}` : ""}
   <div class="lbl">Past lessons</div>${done.map(l => item(l, `<button class="chip" data-a="lrecap" data-l="${l.id}">Recap</button>${isLeader() ? `<button class="chip" data-a="ledit" data-l="${l.id}">Edit</button><button class="chip ledel" data-a="ldel" data-l="${l.id}">Delete</button>` : ""}`)).join("") || `<p class="tip">Lessons you've taught will be kept here, with everyone's answers.</p>`}
   ${!isLeader() ? `<p class="tip">Leaders prepare lessons. When one starts, you'll see it beside the Bible.</p>` : ""}</div>`);
}
function lessonRecapOv(id) {
  const l = LESSONS[id]; if (!l) return;
  const g = GROUPS.find(x => x.id === GID) || {};
  openOv(`<div class="dh"><h3>Lesson recap</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db" id="lrecap">
   <div class="lrh"><small>${esc((g.name || "").toUpperCase())}${l.taught_at ? " · " + esc(new Date(l.taught_at).toLocaleDateString()) : ""}</small><h2>${esc(l.title)}</h2><p>${esc([lPassageLabel(l.passage), "taught by " + nameOf(l.author)].filter(Boolean).join(" · "))}</p>
   <div class="frow"><button class="btn" data-a="lreview" data-l="${l.id}">Go through it again</button><button class="btn ghost" data-a="lprint" data-l="${l.id}">Save as PDF</button></div></div>
   ${l.steps.map((s, i) => { const ans = Object.values(LANS[lAnsKey(l.id, s.id)] || {}); return `<div class="lrs"><span class="lnum">${i + 1}</span><div><span class="ltag">${lIcon(s.kind)}${esc(LKINDS[s.kind][0])}</span>${s.ref ? `<span class="lrr">${esc(lRefLabel(s.ref))}</span>` : ""}<h4>${esc(s.title || "")}</h4>${s.body ? `<p>${esc(s.body)}</p>` : ""}${s.kind === "ref" && s.target ? `<p><b>${esc(lRefLabel(s.target))}</b></p>` : ""}${ans.length ? `<div class="lrans"><b>${ans.length} answer${ans.length === 1 ? "" : "s"}</b>${ans.map(a => `<div>${s.anon && !isLeader() ? "" : `<i>${esc(nameOf(a.author))}:</i> `}${esc(a.body)}</div>`).join("")}</div>` : ""}</div></div>`; }).join("")}</div>`);
}
async function lessonPrint(id) {
  const l = LESSONS[id]; if (!l) return; const g = GROUPS.find(x => x.id === GID) || {};
  let el = $("#printv"); if (!el) { el = document.createElement("div"); el.id = "printv"; document.body.append(el); }
  const verse = async r => { const p = lRef(r); if (!p) return ""; try { const K = await book(p[0]); return (K.BSB[p[1] - 1] || [])[p[2] - 1] || ""; } catch (e) { return ""; } };
  let h = `<h1>${esc(l.title)}</h1><p class="pm">${esc([g.name, lPassageLabel(l.passage), l.taught_at ? new Date(l.taught_at).toLocaleDateString() : ""].filter(Boolean).join(" · "))}</p>`;
  for (const [i, s] of l.steps.entries()) {
    const ans = Object.values(LANS[lAnsKey(l.id, s.id)] || {});
    h += `<section><h2>${i + 1}. ${esc(s.title || LKINDS[s.kind][0])}</h2>${s.ref ? `<p class="pv"><b>${esc(lRefLabel(s.ref))}</b> ${esc(await verse(s.ref))}</p>` : ""}${s.body ? `<p>${esc(s.body)}</p>` : ""}${s.kind === "ref" && s.target ? `<p class="pv"><b>${esc(lRefLabel(s.target))}</b> ${esc(await verse(s.target))}</p>` : ""}${s.kind === "q" ? (ans.length ? `<ul>${ans.map(a => `<li>${s.anon ? "" : esc(nameOf(a.author)) + ": "}${esc(a.body)}</li>`).join("")}</ul>` : `<div class="lines"></div>`) : ""}</section>`;
  }
  el.innerHTML = h + `<p class="pm">Scripture quotations are from the Berean Standard Bible (public domain). Made with Fellowscript.</p>`;
  // Keep the handout in place until printing is really over: iPhone Safari builds the PDF after print() returns.
  closeOv(); document.body.classList.add("printing");
  // Some browsers (Chrome on iPhone) say printing is done before they make the PDF, so don't trust that:
  // the handout stays ready for printing until the next tap or key press in the app.
  const done = () => { ["pointerdown", "keydown"].forEach(ev => document.removeEventListener(ev, done, true)); document.body.classList.remove("printing"); };
  setTimeout(() => ["pointerdown", "keydown"].forEach(ev => document.addEventListener(ev, done, true)), 1500);
  await Promise.all([...$$("img", el)].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
  setTimeout(() => window.print(), 120);
}
/* ---------- actions ---------- */
async function lessonStep(d) {
  const l = lessonLive(); if (!l) return; const at = Math.max(0, Math.min(l.steps.length - 1, l.at + d)); if (at === l.at) return;
  l.at = at; const s = l.steps[at], p = s && lRef(s.ref);
  if (p) go(p[0], p[1], p[2]); else lessonRefresh();
  const { error } = await SB.from("lessons").update({ at }).eq("id", l.id); if (error) toast("Couldn't move the lesson forward. Check your connection.");
}
async function lessonAction(a, d, t) {
  switch (a) {
    case "lessons": lessonsOv(); return true;
    case "lnew": {
      const steps = [], { data, error } = await SB.from("lessons").insert({ group_id: GID, title: `${chapterTitle()} lesson`, passage: `${S.b}.${S.c}`, steps }).select().single();
      if (error) { if (lessonsFail(error)) { lessonsOv(); return true; } toast(error.message); return true; }
      LESSONS[data.id] = normLesson(data); LEDIT = data.id; LSEL = null; LREV = null; closeOv(); if (narrow()) { S.tab = "lesson"; openSheet(); } else if (!LAY().side) { S.lay.side = true; S.side = true; applyLook(); } panel(); applyLessonPins(); return true;
    }
    case "ledit": { const l = LESSONS[d.l]; if (!l) return true; LEDIT = l.id; LSEL = null; LREV = null; closeOv(); const p = String(l.passage).split(".").map(Number); if (B[p[0]] && (p[0] !== S.b || p[1] !== S.c)) go(p[0], p[1] || 1); if (narrow()) { S.tab = "lesson"; openSheet(); } panel(); applyLessonPins(); return true; }
    case "lclose": await lessonSaveNow(LEDIT); LEDIT = null; LSEL = null; if (narrow()) closeSheet(); panel(); applyLessonPins(); return true;
    case "ldel": {
      const l = LESSONS[d.l]; if (!l) return true;
      if (l.status === "live") { toast("End the lesson before deleting it"); return true; }
      const nAns = l.steps.reduce((k, s) => k + Object.keys(LANS[lAnsKey(l.id, s.id)] || {}).length, 0);
      if (!confirmDel(t, nAns ? `Tap again: deletes ${nAns} answer${nAns === 1 ? "" : "s"} too` : "Tap again to delete")) return true;
      clearTimeout(LSAVE_T);
      const { error } = await SB.from("lessons").delete().eq("id", l.id); if (error) { toast(error.message); return true; }
      delete LESSONS[l.id]; delete LPRIV[l.id]; for (const k of Object.keys(LANS)) if (k.startsWith(l.id + "|")) delete LANS[k];
      if (LREV && LREV.id === l.id) LREV = null;
      const wasEditing = LEDIT === l.id; if (wasEditing) { LEDIT = null; LSEL = null; if (narrow()) closeSheet(); panel(); applyLessonPins(); toast(`Deleted “${l.title}”`); } else lessonsOv();
      return true; }
    case "lsel": LSEL = LSEL === d.s ? null : d.s; { const l = LESSONS[LEDIT], s = l && l.steps.find(x => x.id === d.s), p = s && lRef(s.ref); if (LSEL && p) go(p[0], p[1], p[2]); else { panel(); applyLessonPins(); } } return true;
    case "laddstep": { const l = LESSONS[LEDIT]; if (!l) return true; if (l.steps.length >= 60) { toast("A lesson can have up to 60 steps"); return true; } const s = { id: lNewId(), kind: d.k, ref: `${S.b}.${S.c}.${S.v || 1}`, title: "", body: "" }; if (d.k === "q") s.collect = true;
      const after = l.steps.reduce((k, x, i) => { const p = lRef(x.ref); return p && (p[0] < S.b || (p[0] === S.b && (p[1] < S.c || (p[1] === S.c && p[2] <= (S.v || 1))))) ? i + 1 : k; }, 0);
      l.steps.splice(after, 0, s); LSEL = s.id; lessonSaveSoon(l); panel(); applyLessonPins(); setTimeout(() => $(`[data-lf="title"][data-s="${s.id}"]`)?.focus(), 60); return true; }
    case "lmove": { const l = LESSONS[LEDIT]; if (!l) return true; const i = l.steps.findIndex(x => x.id === d.s), j = i + +d.d; if (i < 0 || j < 0 || j >= l.steps.length) return true; [l.steps[i], l.steps[j]] = [l.steps[j], l.steps[i]]; lessonSaveSoon(l); panel(); applyLessonPins(); return true; }
    case "ldelstep": { const l = LESSONS[LEDIT]; if (!l) return true; l.steps = l.steps.filter(x => x.id !== d.s); if (LPRIV[l.id]) delete LPRIV[l.id][d.s]; LSEL = null; lessonSaveSoon(l); panel(); applyLessonPins(); return true; }
    case "lsetref": { const l = LESSONS[LEDIT], s = l && l.steps.find(x => x.id === d.s); if (!s) return true; s.ref = `${S.b}.${S.c}.${S.v || 1}`; lessonSaveSoon(l); panel(); applyLessonPins(); return true; }
    case "lclrref": { const l = LESSONS[LEDIT], s = l && l.steps.find(x => x.id === d.s); if (!s) return true; s.ref = ""; lessonSaveSoon(l); panel(); applyLessonPins(); return true; }
    case "ltog": { const l = LESSONS[LEDIT], s = l && l.steps.find(x => x.id === d.s); if (!s) return true; s[d.k] = !s[d.k]; t.setAttribute("aria-pressed", !!s[d.k]); lessonSaveSoon(l); return true; }
    case "lpreview": { const l = LESSONS[LEDIT]; if (!l || !l.steps.length) { toast("Add a step first"); return true; } await lessonSaveNow(l.id); LREV = { id: l.id, i: Math.max(0, l.steps.findIndex(s => s.id === LSEL)), preview: true }; LEDIT = null; panel(); applyLessonPins(); return true; }
    case "lprevend": { const id = LREV && LREV.id; LREV = null; LEDIT = id; panel(); applyLessonPins(); return true; }
    case "lreview": LREV = { id: d.l, i: 0 }; closeOv(); { const l = LESSONS[d.l], p = l && l.steps[0] && lRef(l.steps[0].ref); if (p) go(p[0], p[1], p[2]); } if (narrow()) { S.tab = "lesson"; openSheet(); } panel(); applyLessonPins(); return true;
    case "lrevend": LREV = null; if (narrow()) closeSheet(); panel(); applyLessonPins(); return true;
    case "lstep": {
      if (LREV) { const l = LESSONS[LREV.id]; LREV.i = Math.max(0, Math.min(l.steps.length - 1, LREV.i + +d.d)); const p = lRef((l.steps[LREV.i] || {}).ref); if (p) go(p[0], p[1], p[2]); else { panel(); applyLessonPins(); } if (LPRES) renderPresenter(); return true; }
      if (isLeader()) await lessonStep(+d.d); return true;
    }
    case "lpin": { const i = +d.i; if (LEDIT) { const l = LESSONS[LEDIT]; LSEL = l.steps[i] && l.steps[i].id; panel(); applyLessonPins(); return true; } const v = lessonView(); if (v && v.mode !== "live") { LREV.i = i; panel(); applyLessonPins(); return true; } if (v && isLeader() && v.mode === "live") { await lessonStep(i - v.l.at); return true; } if (narrow()) { S.tab = "lesson"; panel(); openSheet(); } return true; }
    case "lgo": { const p = lRef(d.r); if (p) go(p[0], p[1], p[2]); return true; }
    case "lstart": {
      const l = LESSONS[d.l]; if (!l || !l.steps.length) return true; await lessonSaveNow(l.id);
      for (const o of Object.values(LESSONS)) if (o.status === "live" && o.id !== l.id) await SB.from("lessons").update({ status: "done" }).eq("id", o.id);
      const { error } = await SB.from("lessons").update({ status: "live", at: 0 }).eq("id", l.id); if (error) { toast(error.message); return true; }
      l.status = "live"; l.at = 0; l.taught_at = new Date().toISOString(); LEDIT = null; LSEL = null; LREV = null;
      if (!S.teach) { S.teach = true; LTEACH_SET = true; save(); }
      const p = lRef(l.steps[0].ref); if (p) go(p[0], p[1], p[2]); cloudMoved(true); panel(); applyLessonPins(); renderLessonBar(); toast("Your group can now follow the lesson"); return true;
    }
    case "lend": { const l = lessonLive(); if (!l) return true; const { error } = await SB.from("lessons").update({ status: "done" }).eq("id", l.id); if (error) { toast(error.message); return true; } l.status = "done"; if (LTEACH_SET) { S.teach = false; LTEACH_SET = false; save(); cloudMoved(true); } LPRES = false; renderPresenter(); panel(); applyLessonPins(); renderLessonBar(); toast("Lesson ended. The recap is under Lessons."); if (t.closest("#dlg")) lessonsOv(); return true; }
    case "ljoin": closeOv(); LREV = null; OWNVIEW = false; { const l = LESSONS[d.l]; if (l) lessonFollow(l, false); } if (narrow()) { S.tab = "lesson"; openSheet(); } panel(); return true;
    case "lopen": S.tab = "lesson"; panel(); openSheet(); return true;
    case "lpres": LPRES = true; renderPresenter(); return true;
    case "lpresx": LPRES = false; renderPresenter(); return true;
    case "lrecap": lessonRecapOv(d.l); return true;
    case "lprint": lessonPrint(d.l); return true;
    case "lanswer": {
      const box = t.closest(".lans") && $(".lansin", t.closest(".lans")), body = (box && box.value || "").trim().slice(0, 1000); if (!body) { box && box.focus(); return true; }
      t.disabled = true; const { error } = await SB.from("lesson_answers").upsert({ lesson_id: d.l, step_id: d.s, body }); t.disabled = false;
      if (error) { toast(error.message); return true; }
      (LANS[lAnsKey(d.l, d.s)] ||= {})[ME.id] = { lesson_id: d.l, step_id: d.s, author: ME.id, body, created_at: new Date().toISOString() };
      box.blur(); lessonRefresh(true); toast("Answer sent"); return true;
    }
  }
  return false;
}
function confirmDel(t, msg) { if (t.dataset.sure) return true; const was = t.textContent; t.dataset.sure = "1"; t.textContent = msg || "Tap again to delete"; setTimeout(() => { if (t.isConnected) { delete t.dataset.sure; t.textContent = was; } }, 4000); return false; }
