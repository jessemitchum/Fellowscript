/* Fellowscript · shared notes, replies, reactions, highlights and live cursors (Supabase).
   Loaded before the main script; it only defines functions, which the main script calls. */
"use strict";
const CFG = window.MIMETES_CONFIG || {};
const CLOUD_ON = !!(CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase && window.supabase.createClient);
let INVITE = null, INVITE_INFO = {};
try {
  const q = new URLSearchParams(location.search), j = (q.get("join") || "").toUpperCase().replace(/\s+/g, "");
  if (/^[A-Z]{1,3}-[A-Z0-9]{4,8}$/.test(j)) { INVITE = j; const cl = k => String(q.get(k) || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 60); INVITE_INFO = { g: cl("g"), by: cl("by").slice(0, 24), wk: cl("wk").slice(0, 40) }; }
  if (!INVITE) { try { const k = sessionStorage.getItem("fs-invite"); sessionStorage.removeItem("fs-invite"); if (k && /^[A-Z]{1,3}-[A-Z0-9]{4,8}$/.test(k)) INVITE = k; } catch (e) {} }
  if (q.has("join")) history.replaceState(null, "", location.pathname + location.hash);
} catch (e) {}
const EMOJI = ["🙏", "❤️", "💡", "👍", "❓"];
const PCOL = ["#d9482b", "#2e6b5e", "#3b6fd8", "#a347c2", "#c27a17", "#1f8a9e", "#b8336a"];
let SB = null, ME = null, PROF = null, GROUPS = [], GID = null, ROLE = null;
let GMK = {}, MK_OFF = false;
let PNAMES = {}, NOTES = {}, REPLIES = {}, REACTS = {}, GHL = {}, MEMBERS = [], PEERS = {};
let FOLLOW = null, FOLLOW_NAV = false, RT = null, PRES = null, authTok = 0, cloudMsg = "", OTP_EMAIL = "", pendingRefresh = false;
/* v3.15 · profile color and line: PEXT holds other members' choices; PROF holds mine */
let PEXT = {}, PEXT_OFF = false;
const okCol = x => typeof x === "string" && /^#[0-9a-fA-F]{6}$/.test(x) ? x : "";
const PROF_COLS = ["#d9482b", "#e07a5f", "#c27a17", "#2e6b5e", "#2a9d8f", "#1f8a9e", "#3b6fd8", "#5b5bf0", "#a347c2", "#b8336a", "#5b6b7d"];
const pAbout = uid => String((ME && uid === ME.id ? (PROF || {}).about : (PEXT[uid] || {}).about) || "").trim();
async function loadPExt() {
  if (PEXT_OFF || !SB || !MEMBERS.length) return;
  try {
    const { data, error } = await SB.from("profiles").select("id, color, about").in("id", MEMBERS.map(m => m.id));
    if (error) { if (/column|schema cache/i.test(error.message || "")) PEXT_OFF = true; return; }
    (data || []).forEach(p => { PEXT[p.id] = { color: okCol(p.color), about: String(p.about || "").slice(0, 80) }; });
  } catch (e) {}
}
async function profSave(patch, quiet) {
  if (!SB || !ME || !PROF) return false;
  try {
    const { data, error } = await SB.from("profiles").update(patch).eq("id", ME.id).select().single();
    if (error) { if (!quiet) toast(/column|schema cache/i.test(error.message || "") ? "This needs one more setup step: run the latest schema.sql in Supabase, then reload." : "Couldn't save. Check your connection."); return false; }
    if (data) PROF = data;
    return true;
  } catch (e) { if (!quiet) toast("Couldn't save. Check your connection."); return false; }
}
/* the reader's color names follow them to other devices */
function profAdopt() {
  if (!PROF) return;
  const pn = Array.isArray(PROF.hl_names) ? PROF.hl_names.map(x => String(x || "").slice(0, 24)) : null;
  const local = typeof hlNamed === "function" && hlNamed();
  if (pn && pn.some(x => x.trim()) && !local) { S.hln = pn.concat(["", "", "", "", ""]).slice(0, 5); save(); }
  else if (local && !(pn && pn.some(x => x.trim())) && "hl_names" in PROF) profSave({ hl_names: S.hln }, true);
}
let PDRAFT = null, NAMING = false;   /* v3.15.1: renaming keeps PROF; the form shows until Save or Cancel */
function profOv() {
  if (!ME || !PROF) return;
  if (!PDRAFT) PDRAFT = { color: okCol(PROF.color) || pcolor(ME.id), about: PROF.about || "" };
  const n = fullName(PROF);
  openOv(`<div class="dh"><h3>Your profile</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db">
   <div class="prof" style="--pcol:${PDRAFT.color}"><span class="hav" style="background:${PDRAFT.color};width:72px;height:72px;font-size:26px">${esc(initials(n))}</span><b>${esc(n)}</b><small id="pabp">${PDRAFT.about ? "“" + esc(PDRAFT.about) + "”" : "Add a line so your group knows you a little."}</small></div>
   <div class="lbl">Your color</div>
   <div class="pcols" role="group" aria-label="Your color">${PROF_COLS.map(x => `<button class="pcol" data-a="pcol" data-c="${x}" style="background:${x};color:${x}" aria-label="Color ${x}" aria-pressed="${x === PDRAFT.color}"></button>`).join("")}</div>
   <p class="tip">Your initials appear in this color next to your notes.</p>
   <div class="lbl" style="margin-top:14px"><label for="pabout">A line about you</label></div>
   <input class="field" id="pabout" maxlength="80" placeholder="e.g. Reading through the Psalms this winter" value="${esc(PDRAFT.about)}">
   <p class="tip">Your group sees it in the member list. Keep it to what you’re happy for them to know.</p>
   <div class="frow" style="margin-top:14px"><button class="btn" data-a="profsave">Save</button><button class="linkb" data-a="editname">Change name</button></div></div>`);
  const i = $("#pabout"); if (i) i.addEventListener("input", () => { PDRAFT.about = i.value.slice(0, 80); const p = $("#pabp"); if (p) p.textContent = PDRAFT.about ? "“" + PDRAFT.about + "”" : "Add a line so your group knows you a little."; });
}
const pcolor = uid => { if (ME && uid === ME.id && PROF && okCol(PROF.color)) return PROF.color; if (PEXT[uid] && PEXT[uid].color) return PEXT[uid].color; let h = 0; for (const ch of String(uid)) h = (h * 31 + ch.charCodeAt(0)) | 0; return PCOL[Math.abs(h) % PCOL.length]; };
const fullName = p => p && p.first_name ? `${String(p.first_name).trim()} ${String(p.last_initial || "").toUpperCase()}.` : "";
const nameOf = uid => (ME && uid === ME.id) ? "You" : (PNAMES[uid] || "Someone");
const isLeader = () => ROLE === "leader";
/* ---------- privacy notice, age and a parent's permission ---------- */
// Change PRIVACY_NOTICE when privacy.html changes in a way people should agree to again.
const PRIVACY_NOTICE = "2026-12-07";
let PRIV = null, MINORS = {};
const privOn = () => !!(PRIV && !PRIV.legacy);                     // false until the latest schema.sql is in Supabase
const needsConsent = () => privOn() && PRIV.consent_version !== PRIVACY_NOTICE;
const canWrite = () => !privOn() || !!PRIV.can_write;
const waitingParent = () => privOn() && !!PRIV.minor && !PRIV.parent_ok;
const noFn = e => /function|schema cache|does not exist/i.test(String((e && e.message) || ""));
async function loadPrivacy() {
  try { const { data, error } = await SB.rpc("my_privacy"); if (error) throw error; PRIV = data || {}; }
  catch (e) { PRIV = noFn(e) ? { legacy: true } : (PRIV || { legacy: true }); }
}
async function giveConsent(c) {
  const args = { notice: PRIVACY_NOTICE };
  if (c && c.by) { args.birth_year = c.by; args.birth_month = c.bm; }
  const { data, error } = await SB.rpc("give_consent", args);
  if (error) { if (noFn(error)) { PRIV = { legacy: true }; return null; } throw error; }
  PRIV = data; return data;
}
async function loadMinors() {
  MINORS = {};
  if (!GID || !isLeader() || !privOn()) return;
  try { const { data, error } = await SB.rpc("group_minors", { g: GID }); if (!error) for (const r of data || []) MINORS[r.user_id] = r; } catch (e) {}
}
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
// The age question doesn't say which answer lets you in, as children's privacy rules ask.
function consentFieldsHTML(withAge, px) {
  const y = new Date().getFullYear();
  const age = withAge ? `<p class="tip" style="margin:12px 0 4px">When were you born?</p>
   <div class="frow"><select class="field" id="${px}bm" aria-label="Birth month"><option value="">Month</option>${MONTHS.map((m, i) => `<option value="${i + 1}">${m}</option>`).join("")}</select><select class="field" id="${px}by" aria-label="Birth year" style="width:auto"><option value="">Year</option>${Array.from({ length: 101 }, (_, i) => y - i).map(v => `<option>${v}</option>`).join("")}</select></div>
   <p class="tip" style="margin-top:2px">Fellowscript keeps only whether you're old enough to agree for yourself, not your birthday.</p>` : "";
  return age + `<label class="consent"><input type="checkbox" id="${px}ok"><span>I agree that Fellowscript keeps my name and what I write, which may show what I believe, and shares with my group only what I choose to share. <a href="privacy.html" target="_blank" rel="noopener">Read the privacy notice</a></span></label>`;
}
function readConsent(host, px, withAge) {
  const by = +((($(`#${px}by`, host) || {}).value) || 0), bm = +((($(`#${px}bm`, host) || {}).value) || 0), ok = !!($(`#${px}ok`, host) || {}).checked;
  if (withAge && !bm) return { err: "Choose the month you were born", el: px + "bm" };
  if (withAge && !by) return { err: "Choose the year you were born", el: px + "by" };
  if (!ok) return { err: "Tick the box to agree to the privacy notice", el: px + "ok" };
  return withAge ? { by, bm } : {};
}
function consentView() {
  const first = !PRIV.consent_version;
  return `<div class="card"><h4>${first ? "Before you go on" : "The privacy notice has changed"}</h4>
   <p class="tip">${first ? "Fellowscript now asks everyone to agree to how notes are kept and shared. Nothing about your notes changes." : "Please read what changed, then agree to keep using your account."}</p>
   ${consentFieldsHTML(first, "c")}
   <div class="frow"><button class="btn" data-a="consentsave">Continue</button><button class="btn ghost" data-a="acctdel">Delete my account instead</button></div></div>`;
}
function parentWaitHTML() {
  if (!waitingParent()) return "";
  return `<div class="card pwait"><h4>Ask a parent or guardian</h4>
   <p class="tip">Because you're under ${+PRIV.consent_age || 16}, a parent or guardian needs to say yes before your notes, highlights and answers are saved to your account or shared with your group. Until then, notes you write stay on this device only.</p>
   <p class="tip">Show them the <a href="parent-permission.html" target="_blank" rel="noopener">permission form</a>. They fill it in and give it to your group leader.</p></div>`;
}
function parentOv(uid) {
  const m = MINORS[uid]; if (!m) return;
  const who = esc(nameOf(uid)), when = m.parent_ok_at ? new Date(m.parent_ok_at).toLocaleDateString() : "";
  openOv(`<div class="dh"><h3>A parent's permission for ${who}</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db">
   ${m.parent_ok_at ? `<p style="margin-top:0">✓ Recorded on ${esc(when)}: ${esc(m.parent_ok_note || "")}</p>`
     : `<p style="margin-top:0">${who} is under ${+(PRIV && PRIV.consent_age) || 16}. Nothing they write is saved to their account or shared until a parent or guardian says yes.</p>`}
   <ol class="tip" style="padding-left:20px"><li>Give a parent or guardian the <a href="parent-permission.html" target="_blank" rel="noopener">permission form</a>: print it, or send them the link.</li>
   <li>When it comes back signed, keep it with your church's records.</li><li>Record it here, saying where it's kept.</li></ol>
   ${m.parent_ok_at ? `<div class="frow"><button class="btn ghost" data-a="pmoff" data-u="${esc(uid)}">The parent took permission back</button></div>`
     : `<div class="frow"><input class="field" id="pmnote" maxlength="200" placeholder="e.g. Signed form in the church office, 7 Dec" aria-label="How permission was given"><button class="btn" data-a="pmset" data-u="${esc(uid)}">Record permission</button></div>`}
   <div class="danger"><div class="lbl" style="margin-top:0;color:#b3412e">A parent asked to delete this account</div>
   <p class="tip" style="margin:0 0 10px">This permanently deletes ${who}'s name and everything they wrote. It can't be undone.</p>
   <div class="frow"><input class="field" id="pmdelc" placeholder="Type DELETE to confirm" autocomplete="off" autocapitalize="characters" aria-label="Type DELETE to confirm"><button class="btn bad" data-a="pmdel" data-u="${esc(uid)}">Delete</button></div></div></div>`);
}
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
    setInterval(() => { if (document.visibilityState === "visible" && GID && !isLeader() && typeof lessonLive === "function" && lessonLive()) loadHiddenAnswers().then(() => lessonRefresh(true)); }, 20000);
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
  if (ME && !PROF) { S.tab = "mine"; save(); panel(); if (narrow()) openSheet(); return; }
  joinInviteOv();
}
async function afterAuth() { AUTHING++; try { return await afterAuth0(); } finally { AUTHING--; } }
async function afterAuth0() {
  const tok = ++authTok;
  if (typeof inkReset === "function") inkReset(); stopChannels(); NOTES = {}; REPLIES = {}; REACTS = {}; GHL = {}; GMK = {}; PEERS = {}; MEMBERS = []; GROUPS = []; GID = null; PROF = null; ROLE = null; PRIV = null; MINORS = {};
  NOTIFS = []; if (typeof notifBadge === "function") notifBadge();
  if (!ME) { renderAll(); return; }
  JSTEP = 1; JDRAFT = { first: "", last: "", code: "" };
  try {
    const [{ data: p }] = await Promise.all([SB.from("profiles").select("*").eq("id", ME.id).maybeSingle(), loadPrivacy()]);
    if (tok !== authTok) return;
    PROF = p || null;
    if (!PROF && PENDING_JOIN) {
      const j = PENDING_JOIN;
      const { data: np, error: pe } = await SB.from("profiles").upsert({ id: ME.id, first_name: j.first, last_initial: j.last }).select().single();
      if (pe) throw pe;
      PROF = np;
      if (j.consent) { try { await giveConsent(j.consent); } catch (ce) { JOINMSG = ce.message; } }
      if (j.code && !needsConsent()) { const { data: jd, error: je0 } = await SB.rpc("join_group", { group_code: j.code }); const je = je0 || (jd ? null : { message: "No group" }); if (je) JOINMSG = /No group/.test(je.message) ? `No group has the code ${j.code}. Check the code, then tap “Start or join a group” above to try again.` : je.message; }
      PENDING_JOIN = null;
    }
    if (PROF) { PNAMES[ME.id] = fullName(PROF); profAdopt(); await afterProfile(tok); }
  } catch (e) { cloudMsg = "Couldn't load your account. Check your connection."; }
  renderAll();
}
async function afterProfile(tok) {
  if (!PRIV) await loadPrivacy();
  await loadGroups();
  if (tok !== authTok) return;
  await migrateLocal();
  await syncMyHighlights();
  await syncMyMarks();
  const want = S.gid && GROUPS.some(g => g.id === S.gid) ? S.gid : (GROUPS[0] && GROUPS[0].id) || null;
  await selectGroup(want);
}
let PASSAGE_OFF = false, KEY_OFF = false;
async function loadGroups() {
  let { data, error } = await SB.from("members").select("role, groups(id, name, code, passage, passage_note, passage_set_at, call_url, passage_key)").eq("user_id", ME.id);
  if (error && /passage_key/i.test(error.message || "")) { KEY_OFF = true; ({ data, error } = await SB.from("members").select("role, groups(id, name, code, passage, passage_note, passage_set_at, call_url)").eq("user_id", ME.id)); } else if (!error) KEY_OFF = false;
  if (error && /passage|column/i.test(error.message || "")) {
    // the database hasn't had the latest schema.sql yet: carry on without "This week's passage"
    PASSAGE_OFF = true;
    ({ data, error } = await SB.from("members").select("role, groups(id, name, code)").eq("user_id", ME.id));
  } else if (!error) PASSAGE_OFF = false;
  if (error) throw error;
  GROUPS = (data || []).filter(r => r.groups).map(r => ({ id: r.groups.id, name: r.groups.name, code: r.groups.code, passage: r.groups.passage || null, passage_note: r.groups.passage_note || "", passage_set_at: r.groups.passage_set_at || null, call_url: r.groups.call_url || null, passage_key: r.groups.passage_key || null, role: r.role })).sort((a, b) => a.name.localeCompare(b.name));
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
    await loadPExt();
    await loadMinors();
    cloudMsg = "";
  } catch (e) { cloudMsg = "Couldn't load the group's notes. Check your connection."; }
  await loadLessons(); await loadReports();
  if (GID && !MK_OFF) { try { (await fetchAll(() => SB.from("marks").select("*").eq("group_id", GID).neq("user_id", ME.id))).forEach(m => { GMK[mkKey(m)] = m; }); } catch (e) { MK_OFF = true; } }
  if (typeof inkLoadGroup === "function") await inkLoadGroup();
  startChannels();
  renderAll();
  notifStart();
  maybeOpenPassage();
  obAfterSelect();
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
        Object.assign(g, { name: p.new.name, passage: p.new.passage || null, passage_note: p.new.passage_note || "", passage_set_at: p.new.passage_set_at || null, passage_key: p.new.passage_key || null, call_url: p.new.call_url || null });
        renderWeek(); if (changed && g.passage) toast("New passage for this week: " + passageLabel(g.passage));
        if (typeof msGroupUpdate === "function") msGroupUpdate(p.new);
      });
  }
  RT.subscribe();
  if (GID) {
    PRES = SB.channel("group:" + GID, { config: { private: true, presence: { key: ME.id } } });
    PRES.on("broadcast", { event: "fs" }, ({ payload }) => { if (payload && payload.k === "nvis") { const x = NOTES[payload.id]; if (x && payload.u && x.author === payload.u && x.author !== ME.id && !payload.g) { delete NOTES[payload.id]; refreshMine(); markNotes(); } return; } if (typeof inkRecv === "function") inkRecv(payload); });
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
    await loadPExt();
    await loadMinors();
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
      SB.from("lessons").select("*, " + P).in("group_id", ids).neq("author", ME.id).neq("status", "draft").gt("updated_at", since).limit(20),
      SB.from("members").select("group_id, user_id, joined_at, " + P).in("group_id", ids).neq("user_id", ME.id).gt("joined_at", since).limit(40)]);
    const rows = r => (r.status === "fulfilled" && r.value && !r.value.error && r.value.data) || [];
    const where = (ref, vend) => { const p = String(ref || "").split(".").map(Number); return B[p[0]] ? { b: p[0], c: p[1], v: p[2] || 0, label: !p[2] ? refLabel(p[0], p[1], 0) : vend && vend > p[2] ? rangeLabel(p[0], p[1], p[2], vend) : refLabel(p[0], p[1], p[2]) } : null; };
    const snip = t => { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > 110 ? t.slice(0, 108) + "…" : t; };
    const out = [];
    rows(no).forEach(n => { if (n.hidden_at || !n.body) return; const w = where(n.ref, n.vend); if (!w) return;
      out.push({ at: n.created_at, gid: n.group_id, who: n.author, text: `<b>${esc(notifWho(n.author, n.profiles))}</b> shared a note on ${esc(w.label)}`, snip: snip(n.body), go: { ref: w, nid: n.id } }); });
    rows(re).forEach(r => { if (r.hidden_at || !r.notes) return; const w = where(r.notes.ref, r.notes.vend); if (!w) return; const mine = r.notes.author === ME.id, toMe = r.reply_to && REPLIES[r.reply_to] && REPLIES[r.reply_to].author === ME.id;
      out.push({ at: r.created_at, gid: r.group_id, who: r.author, text: `<b>${esc(notifWho(r.author, r.profiles))}</b> ${toMe ? "answered your reply" : `replied to ${mine ? "your note" : "a note"}`} on ${esc(w.label)}`, snip: snip(r.body), go: { ref: w, nid: r.note_id, rid: r.id } }); });
    rows(rx).forEach(x => { const w = x.notes && where(x.notes.ref, x.notes.vend); if (!w) return;
      out.push({ at: x.created_at, gid: x.group_id, who: x.user_id, text: `<b>${esc(notifWho(x.user_id, x.profiles))}</b> reacted ${esc(x.emoji)} to your note on ${esc(w.label)}`, go: { ref: w, nid: x.note_id } }); });
    rows(le).forEach(l => { const live = l.status === "live", at = live ? (l.taught_at || l.updated_at) : l.updated_at; if (!at || at < since) return;
      out.push({ at, gid: l.group_id, who: l.author, text: live ? `<b>${esc(notifWho(l.author, l.profiles))}</b> is teaching <b>${esc(l.title)}</b>` : l.meta && l.meta.recap_at ? `<b>${esc(notifWho(l.author, l.profiles))}</b> shared the recap of <b>${esc(l.title)}</b>` : `Recap ready: <b>${esc(l.title)}</b>`, go: { lesson: l.id }, live }); });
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
    if (waitingParent()) { await loadPrivacy(); if (canWrite()) { await migrateLocal(); toast("A parent said yes. Your notes now save to your account."); } }
    if (GID) {
      const [notes, reps, rx, mem] = await Promise.all([
        fetchAll(() => SB.from("notes").select("*").eq("group_id", GID)),
        fetchAll(() => SB.from("replies").select("*").eq("group_id", GID)),
        fetchAll(() => SB.from("reactions").select("note_id, user_id, emoji").eq("group_id", GID)),
        fetchAll(() => SB.from("members").select("user_id, role, profiles(first_name, last_initial)").eq("group_id", GID))]);
      notes.forEach(n => { NOTES[n.id] = n; }); reps.forEach(r => { REPLIES[r.id] = r; });
      REACTS = {}; rx.forEach(addReact);
      MEMBERS = mem.map(m => ({ id: m.user_id, role: m.role, name: fullName(m.profiles) })); MEMBERS.forEach(m => { if (m.name) PNAMES[m.id] = m.name; });
      await loadPExt();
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
/* v3.10: the week's key verse, e.g. "44.12.12" or "44.12.1-2" (up to 5 verses), always inside the week's reading */
const keyLabel = k => { const x = parsePassage1(k); return x && B[x.b] ? (x.v2 > x.v ? rangeLabel(x.b, x.c, x.v, x.v2) : refLabel(x.b, x.c, x.v)) : ""; };
function keyInside(x, passage) { return parsePassages(passage).some(p => p.b === x.b && p.c === x.c && (!p.v || (x.v >= p.v && (x.v2 || x.v) <= (p.v2 || p.v)))); }
function keyExample(passage) { const p = parsePassages(passage)[0]; return p ? `${p.b}.${p.c}.${p.v || 1}` : "44.12.12"; }
function keyFromText(t, passage) {
  const first = parsePassages(passage)[0]; if (!first) return null;
  let s = String(t).trim().replace(/^v(?:erses?|v?)?\.?\s*/i, "");
  let x = null;
  if (/^\d{1,3}(\s*[-–]\s*\d{1,3})?$/.test(s)) { const [a, b] = s.split(/\s*[-–]\s*/).map(Number); x = { b: first.b, c: first.c, v: a, v2: b || 0 }; }
  else if (/^\d{1,3}:\d{1,3}(\s*[-–]\s*\d{1,3})?$/.test(s)) { const [ch, rest] = s.split(":"); const [a, b] = rest.split(/\s*[-–]\s*/).map(Number); x = { b: first.b, c: +ch, v: a, v2: b || 0 }; }
  else { const p = passageFromText(s); x = p && !p.includes(",") ? parsePassage1(p) : null; }
  if (!x || !B[x.b] || !x.v || (x.v2 && (x.v2 <= x.v || x.v2 - x.v > 4))) return null;
  if (!keyInside(x, passage)) return null;
  return pKey(x);
}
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
    + (hasCall ? (CALL ? `<button class="wkc on" data-a="callshow">${IC_CAM}<span>In call</span></button>` : `<button class="wkc${inCall ? " live" : ""}" data-a="calljoin">${IC_CAM}<span>${inCall ? `Join call · ${inCall}` : esc(callLabel(g))}</span></button>`) : "");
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
  return `<div class="gsub">Reports${list.length ? ` · <span class="rcount">${list.length}</span>` : ""}</div>` + (list.length ? list.map(r => { const t = reportTarget(r) || { body: "", gone: true };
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
  if (!g || !g.call_url || !(callService(g.call_url) || {}).inside) return "";
  return `<div class="cpriv" id="cpriv"><div class="cprivh"><b>Private room</b><span id="cprivs" class="tip" style="margin:0">Checking…</span></div>
   <p class="tip" style="margin:4px 0 8px">With a private room, only people in this group can join the call, even if the room link gets shared. <button class="linkb" data-a="help" data-s="video">How to set it up</button></p>
   <div class="frow" style="margin:0"><input class="field" id="callkey" type="password" autocomplete="off" placeholder="Your Daily API key (optional)" aria-label="Daily API key"><button class="btn ghost" data-a="callkeyset">Save key</button></div></div>`;
}
async function callPrivCheck(g) {
  const el = () => $("#cprivs", dlg); if (!g || !g.call_url || !(callService(g.call_url) || {}).inside || !el()) return;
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
  if (!tsNeeded()) return; const box = (ov.classList.contains("open") && $("#tsbox", dlg)) || $("#tsbox", panelHost()); if (!box || box.dataset.on) return;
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

/* ---------- first five minutes: welcome, leader setup, invites, first hints ---------- */
// One question per screen so every step fits on a phone. The "About you" step only shows when we still need a name or the privacy agreement.
let OB = null, OB_JOINED = false, AUTHING = 0, OBJ_STEP = 1;
const OB_PICKS = { john: ["42.3", "John 3", "Comes with a ready lesson"], psalm: ["18.23", "Psalm 23", "The Lord is my shepherd"], other: ["", "Something else", "Any book, chapter or verses"] };
const OBI = {
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  users: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/><circle cx="17" cy="9.5" r="2.5"/><path d="M16 14.6c2.2.1 3.8 1.5 4.5 4.4"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  text: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/></svg>',
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/></svg>',
  qr: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h2v2M18 18h2v2M14 20h2"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  lesson: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h10M4 18h13"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};
function obWanted() {
  return CLOUD_ON && !S.toured && !S.obSeen && !INVITE && !DEMO_ID_FROM_URL && !(ME && PROF && GROUPS.length) && !/[?&]join=/.test(location.search) && !navigator.webdriver;
}
function obState(gid) { S.ob = S.ob || {}; return S.ob[gid] || (S.ob[gid] = {}); }
function obInviteMsg(g) {
  const wk = parsePassages(g.passage).map(pLabel).join(", ");
  return `Join our Bible study on Fellowscript!${wk ? ` This week: ${wk}.` : ""}\n${inviteLink(g.code, g)}\nTap the link, type your name, done.`;
}
function obShow(html) {
  if (ov.classList.contains("open") && $(".obsc", dlg)) dlg.innerHTML = html; else openOv(html);
  ov.classList.add("tourov", "obov");
  const b = $(".obb", dlg); if (b) b.scrollTop = 0;
}
// A screen: top bar, scrolling body, and the main button pinned to the bottom.
function obScreen({ back, title, count, body, foot }) {
  return `<div class="obsc"><div class="obtop">${back ? `<button class="ib" data-a="${back}" aria-label="${back === "closeov" || back === "obdone" ? "Close" : "Back"}">${back === "closeov" || back === "obdone" ? IC.x : OBI.back}</button>` : "<span></span>"}<b>${esc(title || "")}</b><span>${esc(count || "")}</span></div>
    <div class="obb">${body}</div><div class="obfoot">${foot}</div></div>`;
}
function welcomeOv() {
  const goo = CLOUD_ON && GOOGLE_ON && !ME;
  obShow(`<div class="obsc obw"><div class="obb"><img src="icon.svg" alt="" width="72" height="72"><h2>Study the Bible <i>together.</i></h2><p>Read the same passage, share notes and follow the lesson, in the room or from home.</p></div>
    <div class="obfoot"><button class="btn obbig" data-a="obstart">${OBI.plus}Start a group</button><button class="btn ghost obbig" data-a="obhave">${OBI.users}I have an invite</button>
    <button class="linkb obsolo" data-a="demo" data-id="born-from-above">See a lesson in action</button>
    <button class="linkb obsolo" data-a="obsolo">Just read the Bible on my own</button>
    ${goo ? `<div class="obgoo"><span>Already use Fellowscript?</span><button class="linkb" data-a="gsignin">Sign in with Google</button></div>` : ""}</div></div>`);
}
// Which steps this person needs: group name, about you (only if needed), reading, invite.
function obSteps() { if (OB && OB.steps) return OB.steps; const s = ["name"]; if (obNeedsYou()) s.push("you"); s.push("read", "invite"); return s; }
function obNeedsYou() { return !(ME && PROF) || (typeof needsConsent === "function" && needsConsent()) || !ME; }
function obCount() { const s = obSteps(), i = s.indexOf(OB.step); return `${i + 1} of ${s.length}`; }
const obDots = () => { const s = obSteps(), i = s.indexOf(OB.step); return `<div class="obdots">${s.map((_, k) => `<i class="${k === i ? "on" : k < i ? "d" : ""}"></i>`).join("")}</div>`; };
function obRender() {
  if (!OB) return;
  const err = `<p class="obmsg" id="obmsg">${esc(OB.err || "")}</p>`;
  if (OB.step === "name") {
    obShow(obScreen({ back: "closeov", title: "New group", count: obCount(),
      body: `<h2>What’s your group called?</h2><p class="obsub">People see this when you invite them.</p>
        <input class="field obf" id="obg" maxlength="60" placeholder="Wednesday Bible Study" value="${esc(OB.gname || "")}" autocomplete="off" aria-label="Group name">${err}`,
      foot: `${obDots()}<button class="btn obbig" data-a="obnext">Next</button>` }));
    if (!narrow()) setTimeout(() => { const f = $("#obg", dlg); if (f) f.focus(); }, 40);
  } else if (OB.step === "you") {
    const needName = !(ME && PROF), needAge = typeof PRIV === "undefined" || !PRIV || !PRIV.consent_version, needOk = !ME || (typeof needsConsent === "function" && needsConsent());
    obShow(obScreen({ back: "obback", title: "New group", count: obCount(),
      body: `<h2>${needName ? "About you" : "One more thing"}</h2><p class="obsub">${needName ? "Your group sees your first name and last initial, like “Jesse M.” No email or password." : "Fellowscript asks everyone this before saving notes."}</p>
        ${needName ? `<div class="obrow"><input class="field obf" id="obfirst" maxlength="40" autocomplete="given-name" placeholder="First name" aria-label="First name" value="${esc(OB.first || "")}"><input class="field obf obini" id="oblast" maxlength="1" autocapitalize="characters" placeholder="Initial" aria-label="Last initial" value="${esc(OB.last || "")}"></div>` : ""}
        ${needOk && typeof consentFieldsHTML === "function" ? `<div class="obcons">${consentFieldsHTML(needAge, "o")}</div>` : ""}
        ${!ME && tsNeeded() ? `<div id="tsbox" class="tsbox"></div>` : ""}${err}`,
      foot: `${obDots()}<button class="btn obbig" data-a="obnext">Next</button>` }));
    if (!ME) tsMount();
  } else if (OB.step === "read") {
    const pick = OB.pick || "john";
    obShow(obScreen({ back: "obback", title: "New group", count: obCount(),
      body: `<h2>What are you reading this week?</h2><p class="obsub">You can change it any time.</p>
        <div class="obopts" role="radiogroup" aria-label="This week's reading">${Object.entries(OB_PICKS).map(([k, [, t, s]]) => `<button class="obopt${pick === k ? " on" : ""}" role="radio" aria-checked="${pick === k}" data-a="obpick" data-p="${k}"><i></i><span><b>${esc(t)}</b><small>${esc(s)}</small></span></button>`).join("")}</div>
        ${pick === "other" ? `<input class="field obf" id="obother" placeholder="Romans 8 or Mark 4:1-20" value="${esc(OB.other || "")}" autocomplete="off" aria-label="Passage">` : ""}
        ${OB.noteOpen ? `<label class="oblbl" for="obnote">A first note for your group</label><textarea class="field obf" id="obnote" rows="3" maxlength="600">${esc(OB.note != null ? OB.note : obNoteDefault())}</textarea>` : `<button class="linkb obaddnote" data-a="obnoteopen">${OBI.plus}Add a welcome note for your group</button>`}${err}`,
      foot: `${obDots()}<button class="btn obbig" data-a="obcreate"${OB.busy ? " disabled" : ""}>${OB.busy ? "Setting up your group…" : "Create my group"}</button>` }));
  } else {
    const g = GROUPS.find(x => x.id === OB.gid); if (!g) { closeOv(); OB = null; return; }
    obShow(obScreen({ back: "obdone", title: OB.solo ? g.name : "Invite", count: OB.solo ? "" : obCount(), body: obInviteBody(g), foot: OB.solo ? `<button class="btn obbig" data-a="obdone">Done</button>` : `${obDots()}<button class="btn obbig" data-a="obdone">Go to my group</button><button class="linkb oblater" data-a="obdone">I’ll invite people later</button>` }));
  }
}
function obNoteDefault() { const p = OB.pick || "john", l = p === "other" ? ((OB.other || "").trim() || "this week’s passage") : OB_PICKS[p][1]; return `Welcome, everyone! Read ${l} before we meet. What stood out to you?`; }
function obInviteBody(g) {
  const msg = obInviteMsg(g), link = inviteLink(g.code, g), sms = "sms:?&body=" + encodeURIComponent(msg), mail = "mailto:?subject=" + encodeURIComponent(`Join ${g.name} on Fellowscript`) + "&body=" + encodeURIComponent(msg);
  return `<h2>Invite your group</h2><p class="obsub">They tap the link and type their name. No account or password.</p>
    <div class="obshare"><a class="obsh" href="${esc(sms)}">${OBI.text}Text</a><a class="obsh" href="${esc(mail)}">${OBI.mail}Email</a><button class="obsh" data-a="obcopy">${OBI.copy}Copy</button><button class="obsh" data-a="obqr">${OBI.qr}QR code</button></div>
    <div class="obqr" id="obqr" hidden>${qrSVG(link)}<p>Phones scan it with the camera.</p></div>
    <details class="obpeek"><summary>See the message</summary><div class="obmsgbox">${esc(msg).replace(/\n/g, "<br>")}</div></details>
    <p class="obhint">Group code <span class="code">${esc(g.code)}</span></p>`;
}
function obInviteOv() {
  const g = weekGroup(); if (!g) return;
  OB = { step: "invite", gid: g.id, solo: true }; obRender();
}
async function obWaitAuth(ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (ME && PROF && !AUTHING) return true; await new Promise(r => setTimeout(r, 150)); }
  return !!(ME && PROF);
}
function obKeep() { const n = $("#obnote", dlg), o = $("#obother", dlg); if (n) OB.note = n.value; if (o) OB.other = o.value; }
async function obCreate() {
  obKeep();
  const pick = OB.pick || "john";
  let passage = OB_PICKS[pick][0];
  if (pick === "other") { passage = passageFromText((OB.other || "").trim()); if (!passage) { OB.err = "Type a passage like Romans 8, Mark 4:1-20 or Psalm 23"; obRender(); const o = $("#obother", dlg); if (o) o.focus(); return; } }
  OB.err = ""; OB.busy = true; obRender();
  const stop = (msg, step) => { OB.busy = false; OB.err = msg; if (step) OB.step = step; obRender(); };
  try {
    if (!ME) {
      PENDING_JOIN = { first: OB.first, last: OB.last, code: "", consent: OB.consent };
      let opts; if (tsNeeded()) { const tk = OB.ts; OB.ts = ""; if (!tk) { PENDING_JOIN = null; return stop("Please finish the quick safety check first.", "you"); } opts = { options: { captchaToken: tk } }; }
      const { error } = await SB.auth.signInAnonymously(opts);
      if (error) { PENDING_JOIN = null; return stop(/disabled|not enabled|anonymous/i.test(error.message) ? "Starting a group isn't switched on yet. Whoever set up Fellowscript: in Supabase, turn on Authentication › Sign In / Providers › Allow anonymous sign-ins." : /rate|too many/i.test(error.message) ? "Too many people joined from this network in the last hour. Try again a little later." : error.message); }
    } else {
      if (!PROF) {
        const { data: np, error: pe } = await SB.from("profiles").upsert({ id: ME.id, first_name: OB.first, last_initial: OB.last }).select().single();
        if (pe) return stop(pe.message); PROF = np; PNAMES[ME.id] = fullName(PROF);
      }
      if (OB.consent && typeof giveConsent === "function") { try { await giveConsent(OB.consent); } catch (ce) { return stop(ce.message, "you"); } }
    }
    if (!await obWaitAuth(20000)) return stop("Couldn't finish signing in. Check your connection and try again.");
    if (typeof needsConsent === "function" && needsConsent()) return stop("Tick the box to agree to the privacy notice.", "you");
    if (typeof canWrite === "function" && !canWrite()) return stop("A parent or guardian needs to say yes before you can start a group.");
    const { data: gd, error: ge } = await SB.rpc("create_group", { group_name: OB.gname.slice(0, 60) });
    if (ge) return stop(ge.message);
    const st = obState(gd.id); st.made = Date.now();
    await loadGroups();
    const g = GROUPS.find(x => x.id === gd.id);
    if (g && passage) {
      const { data: up, error: ue } = await SB.from("groups").update({ passage, passage_note: null }).eq("id", g.id).select().single();
      if (!ue && up) { Object.assign(g, { passage: up.passage, passage_set_at: up.passage_set_at || null }); S.seenWeek = S.seenWeek || {}; S.seenWeek[g.id] = g.passage_set_at; }
    }
    if (g && pick === "john" && stFind("born-from-above")) {
      const { data: ld } = await stInsert(stFind("born-from-above"), g.id);
      if (ld) st.lesson = ld.id;
    }
    const first = parsePassage(passage), note = (OB.noteOpen ? (OB.note != null ? OB.note : obNoteDefault()) : "").trim().replace("Read this week’s passage before", "Read " + passageLabel(passage) + " before");
    if (g && first && note) { const { data: nd } = await SB.from("notes").insert({ ref: `${first.b}.${first.c}.0`, body: note.slice(0, 600), group_id: g.id }).select().single(); if (nd) st.note = nd.id; }
    save();
    await selectGroup(gd.id);
    if (first && B[first.b]) go(first.b, first.c, first.v || 0);
    OB.busy = false; OB.step = "invite"; OB.gid = gd.id; obRender();
  } catch (e) { stop((e && e.message) || "Something went wrong. Try again."); }
}
async function obAction(a, d, t) {
  switch (a) {
    case "obstart": S.obSeen = 1; S.toured = true; save(); OB = { step: "name", pick: "john", first: "", last: "", gname: "" }; OB.steps = obSteps(); obRender(); return true;
    case "obhave": S.obSeen = 1; S.toured = true; save(); closeOv(); if (ME && PROF) groupOv(); else { if (typeof showHome === "function" && HOME) showHome(false); if (typeof JOIN_OPEN !== "undefined") JOIN_OPEN = true; S.tab = "mine"; save(); panel(); if (narrow()) openSheet(); setTimeout(() => { const c = $("#jfirst", panelHost()); if (c && !narrow()) c.focus(); }, 60); } return true;
    case "obsolo": S.obSeen = 1; save(); closeOv(); if (typeof tourOv === "function") tourOv(0); return true;
    case "obback": { if (!OB) return true; if (OB.step === "read") obKeep(); const s = obSteps(), i = s.indexOf(OB.step); OB.err = ""; if (i > 0) { OB.step = s[i - 1]; obRender(); } return true; }
    case "obnoteopen": obKeep(); OB.noteOpen = true; obRender(); setTimeout(() => { const n = $("#obnote", dlg); if (n) { n.focus(); n.scrollIntoView({ block: "center" }); } }, 40); return true;
    case "obnext": {
      OB.err = "";
      if (OB.step === "name") {
        const gn = (($("#obg", dlg) || {}).value || "").trim().replace(/\s+/g, " ");
        OB.gname = gn; if (!gn) { toast("Give your group a name"); $("#obg", dlg).focus(); return true; }
      } else if (OB.step === "you") {
        if (!(ME && PROF)) {
          OB.first = (($("#obfirst", dlg) || {}).value || "").trim().replace(/\s+/g, " ").slice(0, 40); OB.last = (($("#oblast", dlg) || {}).value || "").trim().toUpperCase();
          if (!OB.first) { toast("Enter your first name"); $("#obfirst", dlg).focus(); return true; }
          if (!/^[A-Z]$/.test(OB.last)) { toast("Enter the first letter of your last name"); $("#oblast", dlg).focus(); return true; }
        }
        if ($("#ook", dlg) && typeof readConsent === "function") {
          const c = readConsent(dlg, "o", !!$("#oby", dlg)); if (c.err) { toast(c.err); ($("#" + c.el, dlg) || {}).focus?.(); return true; }
          OB.consent = c;
        }
        if (!ME && tsNeeded()) { t.disabled = true; OB.ts = await tsToken(); t.disabled = false; if (!OB.ts) { toast("Please finish the quick safety check first"); return true; } }
      }
      const s = obSteps(); OB.step = s[s.indexOf(OB.step) + 1]; obRender(); return true;
    }
    case "obpick": { obKeep(); const was = OB.note != null ? OB.note : null, oldDef = obNoteDefault(); OB.pick = d.p; if (was === oldDef) OB.note = obNoteDefault(); obRender(); if (d.p === "other") { const x = $("#obother", dlg); if (x) x.focus(); } return true; }
    case "obcreate": if (!OB || OB.busy) return true; await obCreate(); return true;
    case "obcopy": { const g = GROUPS.find(x => x.id === (OB && OB.gid)) || weekGroup(); if (g) copy(obInviteMsg(g), "Invite copied. Paste it in a text or email."); return true; }
    case "obqr": { const q = $("#obqr", dlg); if (q) q.hidden = !q.hidden; return true; }
    case "obdone": { const solo = OB && OB.solo; OB = null; closeOv(); if (!solo && typeof showHome === "function") showHome(true); else if (typeof homeRefresh === "function") homeRefresh(); return true; }
    case "obinv": obInviteOv(); return true;
    case "obprev": { const g = weekGroup(); if (!g) return true; const st = obState(g.id); st.prev = 1; save();
      const l = LESSONS[st.lesson] || Object.values(LESSONS).find(x => x.title === "Born from above");
      if (typeof showHome === "function" && HOME) showHome(false);
      return lessonAction(l ? "ledit" : "lhome", l ? { l: l.id } : {}, t); }
    case "obhide": { const g = weekGroup(); if (g) { obState(g.id).hide = 1; save(); } if (typeof homeRefresh === "function") homeRefresh(); return true; }
    case "objnext": {
      const f = (($("#jfirst", dlg) || {}).value || "").trim().replace(/\s+/g, " "), l = (($("#jlast", dlg) || {}).value || "").trim();
      if (!f) { toast("Enter your first name"); $("#jfirst", dlg).focus(); return true; }
      if (!/^[A-Za-z]$/.test(l)) { toast("Enter the first letter of your last name"); $("#jlast", dlg).focus(); return true; }
      JDRAFT = { first: f.slice(0, 40), last: l.toUpperCase(), code: INVITE || JDRAFT.code }; OBJ_STEP = 2; joinInviteOv(); return true; }
    case "objback": OBJ_STEP = 1; joinInviteOv(); return true;
    case "obhintok": obHintClose(); return true;
    case "obwelx": { const w = $("#obwel"); if (w) w.remove(); return true; }
    case "obwelgo": { const w = $("#obwel"); if (w) w.remove(); const n = NOTES[d.id]; if (n) await openNote(n.id, null); return true; }
  }
  return false;
}
function obChecklistHTML(g) {
  if (!g || !isLeader() || !S.ob || !S.ob[g.id]) return "";
  const st = S.ob[g.id]; if (st.hide) return "";
  const others = Math.max(0, MEMBERS.length - 1), lessonDone = st.prev || Object.values(LESSONS).some(l => l.status === "done" || l.status === "live");
  const items = [
    ["Create your group", true, "", ""],
    ["Set this week’s reading", parsePassages(g.passage).length > 0, "", "groupov"],
    ["Invite 2 people", others >= 2, others ? `${others} joined so far` : "Send the link by text or email", "obinv"],
    [st.lesson ? "Preview the starter lesson" : "Try a lesson", lessonDone, st.lesson ? "Born from above · 5 steps" : "Build one step by step", "obprev"]];
  const done = items.filter(x => x[1]).length;
  if (done === items.length) return "";
  return `<div class="hcard obchk"><div class="obch"><b>Get your group going</b><span>${done} of ${items.length}</span><button class="ib" data-a="obhide" aria-label="Hide this checklist">${OBI.x}</button></div><div class="obbar"><i style="width:${Math.round(done / items.length * 100)}%"></i></div>
    ${items.map(([tx, ok, sub, act]) => ok || !act ? `<div class="obit ok"><span class="obck">${OBI.check}</span><span class="obtx"><b>${esc(tx)}</b></span></div>` : `<button class="obit" data-a="${act}"><span class="obck"></span><span class="obtx"><b>${esc(tx)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span>${HIC.chev}</button>`).join("")}</div>`;
}
// The invite screen: who invited you, then two short steps (your name; age and agreement).
function joinInviteOv() {
  const code = INVITE || JDRAFT.code; if (!code) return;
  const card = `<div class="objcard"><small>You’re invited to</small><b>${esc(INVITE_INFO.g || "a Bible study")}</b>${INVITE_INFO.by || INVITE_INFO.wk ? `<span>${esc([INVITE_INFO.by ? "from " + INVITE_INFO.by : "", INVITE_INFO.wk ? "reading " + INVITE_INFO.wk : ""].filter(Boolean).join(" · "))}</span>` : ""}</div>`;
  const hasC = typeof consentFieldsHTML === "function";
  if (OBJ_STEP === 2 && hasC) {
    obShow(obScreen({ back: "objback", title: "", count: "2 of 2",
      body: `<div class="objoin"><h2>One more thing, ${esc(JDRAFT.first)}</h2><p class="obsub">Fellowscript asks everyone this before saving notes.</p><div class="obcons">${consentFieldsHTML(true, "j")}</div><input type="hidden" id="jcode" value="${esc(code)}">${tsNeeded() ? `<div id="tsbox" class="tsbox"></div>` : ""}<p class="obmsg" id="jmsg"></p></div>`,
      foot: `<button class="btn obbig" data-a="anonjoin">Join the group</button>` }));
    tsMount(); return;
  }
  obShow(obScreen({ back: "closeov", title: "", count: hasC ? "1 of 2" : "",
    body: `<div class="objoin"><div class="objhd"><img src="icon.svg" alt="" width="30" height="30"><span>fellow<i>script</i></span></div>${card}
      <label class="oblbl" for="jfirst">Your name</label><div class="obrow"><input class="field obf" id="jfirst" autocomplete="given-name" maxlength="40" placeholder="First name" value="${esc(JDRAFT.first || "")}"><input class="field obf obini" id="jlast" maxlength="1" autocapitalize="characters" placeholder="Initial" aria-label="Last initial" value="${esc(JDRAFT.last || "")}"></div>
      <p class="obhint">Your group sees “First name L.” No email or password.</p></div>`,
    foot: `<button class="btn obbig" data-a="${hasC ? "objnext" : "anonjoin"}">${hasC ? "Next" : "Join the group"}</button>${GOOGLE_ON ? `<button class="linkb oblater" data-a="gsignin">Sign in with Google instead</button>` : ""}` }));
  if (!hasC) { JDRAFT = { first: "", last: "", code }; }
  setTimeout(() => { const f = $("#jfirst", dlg); if (f && !narrow()) f.focus(); }, 60);
}
function obAfterSelect() {
  if (!OB_JOINED) return; OB_JOINED = false;
  if ($(".objoin", dlg)) closeOv();
  const g = weekGroup();
  if (!g) { if (ME && PROF) { S.tab = "mine"; save(); panel(); if (narrow()) openSheet(); if (JOINMSG) toast(JOINMSG); } return; }
  if (typeof showHome === "function" && HOME) showHome(false);
  const x = parsePassage(g.passage); if (x && B[x.b] && !(S.b === x.b && S.c === x.c)) go(x.b, x.c, x.v || 0);
  toast("You joined " + g.name);
  setTimeout(obHint, 900);
}
function obHintClose() {
  const h = $("#obhint"); if (h) h.remove(); S.obHint = 1; save();
  document.removeEventListener("pointerdown", obHintAway, true);
  obWelcome();
}
function obHintAway(e) { if (!e.target.closest("#obhint")) obHintClose(); }
function obHint() {
  if (S.obHint) { obWelcome(); return; }
  if ($("#obhint")) return;
  const vs = $$(".v[data-v]").filter(v => { const r = v.getBoundingClientRect(); return r.height && r.top > 90 && r.bottom < innerHeight * .6; });
  const v = vs[0]; if (!v) { S.obHint = 1; save(); obWelcome(); return; }
  const r = v.getClientRects()[0] || v.getBoundingClientRect(), b = document.createElement("div");
  b.id = "obhint"; b.className = "obtip"; b.setAttribute("role", "dialog"); b.setAttribute("aria-label", "Tip");
  b.innerHTML = `<p><b>Tap any verse</b> to see your group’s notes or add your own.</p><button data-a="obhintok">Got it</button>`;
  document.body.append(b);
  const w = Math.min(300, innerWidth - 32), left = Math.max(16, Math.min(r.left, innerWidth - w - 16));
  Object.assign(b.style, { left: left + "px", top: (r.bottom + 12) + "px", width: w + "px" });
  b.style.setProperty("--ax", Math.max(16, Math.min(w - 30, r.left - left + 14)) + "px");
  setTimeout(() => document.addEventListener("pointerdown", obHintAway, true), 50);
}
function obWelcome() {
  const g = weekGroup(); if (!g || isLeader() || $("#obwel")) return;
  S.obWel = S.obWel || {}; if (S.obWel[g.id]) return;
  const x = parsePassage(g.passage); if (!x) return;
  const lead = new Set(MEMBERS.filter(m => m.role === "leader").map(m => m.id));
  const n = Object.values(NOTES).filter(n => n.group_id === g.id && !n.deleted_at && !n.hidden_at && lead.has(n.author) && String(n.ref).startsWith(`${x.b}.${x.c}.`)).sort((a, b) => String(a.created_at || "").localeCompare(String(b.created_at || "")))[0];
  if (!n) return;
  S.obWel[g.id] = 1; save();
  const p = String(n.ref).split(".").map(Number), where = p[2] ? refLabel(p[0], p[1], p[2]) : refLabel(p[0], p[1], 0);
  const w = document.createElement("div"); w.id = "obwel"; w.className = "obwel";
  w.innerHTML = `<div class="obwh">${hAv(n.author, 28)}<b>${esc(nameOf(n.author))}</b><span class="obldr">Leader</span><em>on ${esc(where)}</em><button class="ib" data-a="obwelx" aria-label="Close">${OBI.x}</button></div><p>${esc((b => b.length > 220 ? b.slice(0, 220) + "…" : b)(plainNote(n.body)))}</p><button class="obwr" data-a="obwelgo" data-id="${esc(n.id)}">${IC_RPL}Reply</button>`;
  document.body.append(w);
}

/* ---------- note formatting: **bold**, *italic*, ==highlight==, # heading, - list, 1. list, > quote ---------- */
// Notes are stored as plain text with these simple marks, so they still read well anywhere (copies, old app versions).
function fmtInline(x) {
  return (typeof linkRefs === "function" ? linkRefs : y => y)(x).replace(/\*\*(?=\S)([^\n]*?\S)\*\*/g, "<b>$1</b>")
    .replace(/==(?=\S)([^\n]*?\S)==/g, "<mark>$1</mark>")
    .replace(/(^|[^\w*])\*(?=[^\s*])([^*\n]*?[^\s*])\*(?![\w*])/g, "$1<i>$2</i>")
    .replace(/(^|[^\w*])\*([^\s*])\*(?![\w*])/g, "$1<i>$2</i>")
    .replace(/(^|[^\w])_(?=\S)([^_\n]*?\S)_(?!\w)/g, "$1<i>$2</i>");
}
function fmtNote(s) {
  const L = esc(String(s || "")).split(/\r?\n/); let h = "", list = null, para = [], quote = [];
  const fP = () => { if (para.length) { h += `<p>${para.map(fmtInline).join("<br>")}</p>`; para = []; } };
  const fL = () => { if (list) { h += `<${list.t}${list.t === "ol" && list.s > 1 ? ` start="${list.s}"` : ""}>${list.i.map(x => `<li>${fmtInline(x)}</li>`).join("")}</${list.t}>`; list = null; } };
  const fQ = () => { if (quote.length) { h += `<blockquote>${quote.map(fmtInline).join("<br>")}</blockquote>`; quote = []; } };
  const all = () => { fP(); fL(); fQ(); };
  for (const ln of L) {
    let m;
    if (!ln.trim()) { all(); continue; }
    if ((m = ln.match(/^\s*#{1,3}\s+(.*)$/))) { all(); h += `<h4>${fmtInline(m[1])}</h4>`; continue; }
    if ((m = ln.match(/^\s*[-*•]\s+(.*)$/))) { fP(); fQ(); if (!list || list.t !== "ul") { fL(); list = { t: "ul", i: [] }; } list.i.push(m[1]); continue; }
    if ((m = ln.match(/^\s*(\d+)[.)]\s+(.*)$/))) { fP(); fQ(); if (!list || list.t !== "ol") { fL(); list = { t: "ol", i: [], s: +m[1] }; } list.i.push(m[2]); continue; }
    if ((m = ln.match(/^\s*&gt;\s?(.*)$/))) { fP(); fL(); quote.push(m[1]); continue; }
    fL(); fQ(); para.push(ln);
  }
  all();
  return `<div class="fmt">${h}</div>`;
}
// For one-line previews: drop the marks.
const plainNote = s => String(s || "").replace(/\*\*|==|^\s*#{1,3}\s+|^\s*&gt;\s?|^\s*>\s?/gm, "").replace(/(^|[^\w*])\*([^*\n]+)\*/g, "$1$2").replace(/(^|\W)_([^_\n]+)_/g, "$1$2").replace(/^\s*[-*•]\s+/gm, "• ");
const NFMT = [["b", "Bold", '<b>B</b>'], ["i", "Italic", '<i>I</i>'], ["hl", "Highlight", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19h14"/><path d="M8 15l7.5-9.5 3 2.4L11 17.4H8z"/></svg>'],
  ["h", "Heading", '<b>H</b>'], ["ul", "Bulleted list", '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="7" r="1.3"/><circle cx="5" cy="12" r="1.3"/><circle cx="5" cy="17" r="1.3"/><path d="M9.5 7H20M9.5 12H20M9.5 17H20"/></svg>'],
  ["ol", "Numbered list", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 7H20M9.5 12H20M9.5 17H20"/><path d="M4 5.5h1.4V9M4 9h2.8M4 14.6c.3-.6.9-.9 1.5-.9.8 0 1.3.5 1.3 1.1 0 1-2.8 1.8-2.8 3.2h2.8"/></svg>'],
  ["q", "Quote", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 17c-1.2-1-1.7-2.4-1.7-4 0-3 1.8-5.2 4.4-6.2l.6 1.2C7.6 8.7 6.8 9.9 6.7 11.3c1.6 0 2.8 1.1 2.8 2.7S8.3 17 6 17zM15.4 17c-1.2-1-1.7-2.4-1.7-4 0-3 1.8-5.2 4.4-6.2l.6 1.2c-1.7.7-2.5 1.9-2.6 3.3 1.6 0 2.8 1.1 2.8 2.7S17.7 17 15.4 17z"/></svg>']];
const nfmtBar = () => `<div class="ntb" role="toolbar" aria-label="Formatting">${NFMT.map(([f, l, ic]) => `<button type="button" data-a="nfmt" data-f="${f}" aria-label="${l}" title="${l}">${ic}</button>`).join("")}</div>`;
function nfmtApply(ta, f) {
  const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd, sel = v.slice(s, e);
  const wrap = (m, ph) => {
    if (sel.startsWith(m) && sel.endsWith(m) && sel.length >= 2 * m.length) { ta.setRangeText(sel.slice(m.length, sel.length - m.length), s, e, "select"); return; }
    if (v.slice(s - m.length, s) === m && v.slice(e, e + m.length) === m) { ta.setRangeText(sel, s - m.length, e + m.length, "select"); return; }
    const t = sel || ph; ta.setRangeText(m + t + m, s, e, "end"); ta.setSelectionRange(s + m.length, s + m.length + t.length);
  };
  if (f === "b") wrap("**", "bold text"); else if (f === "i") wrap("*", "italic text"); else if (f === "hl") wrap("==", "highlighted text");
  else {
    const a = v.lastIndexOf("\n", s - 1) + 1, zEnd = v.indexOf("\n", Math.max(e - (e > s && v[e - 1] === "\n" ? 1 : 0), s)), z = zEnd < 0 ? v.length : zEnd;
    const lines = v.slice(a, z).split("\n"), pre = { h: "## ", ul: "- ", q: "> " }[f];
    const rx = { h: /^#{1,3}\s+/, ul: /^[-*•]\s+/, ol: /^\d+[.)]\s+/, q: /^>\s?/ }[f];
    const on = lines.every(l => !l.trim() || rx.test(l));
    let k = 0; const out = lines.map(l => { if (!l.trim()) return l; const bare = l.replace(/^(#{1,3}\s+|[-*•]\s+|\d+[.)]\s+|>\s?)/, ""); return on ? bare : (f === "ol" ? `${++k}. ` : pre) + bare; }).join("\n");
    ta.setRangeText(out, a, z, "end"); if (!sel) ta.setSelectionRange(a + out.length, a + out.length);
  }
  ta.focus(); ta.dispatchEvent(new Event("input", { bubbles: true }));
}
// The note box grows as you write, so longer study notes are comfortable.
document.addEventListener("input", e => { const ta = e.target; if (!ta || ta.id !== "ntext") return; ta.style.height = "auto"; ta.style.height = Math.max(104, Math.min(ta.scrollHeight + 2, Math.round(innerHeight * .5))) + "px"; });
document.addEventListener("focusin", e => { if (e.target && e.target.id === "ntext") { const c = e.target.closest(".ncomp"); if (c) c.classList.add("on"); } });
document.addEventListener("mousedown", e => { if (e.target.closest && e.target.closest(".ntb button")) e.preventDefault(); }, true);
// Keyboard: Ctrl/Cmd+B, I in the note box.
document.addEventListener("keydown", e => { const ta = e.target; if (!ta || ta.id !== "ntext" || !(e.metaKey || e.ctrlKey) || e.altKey) return; const k = e.key.toLowerCase(); if (k === "b" || k === "i") { e.preventDefault(); nfmtApply(ta, k); } });

/* ---------- print or save your notes ---------- */
let PR = null;
const PRI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V4h10v5"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14h10v6H7z"/></svg>';
function prChapters(passage) {
  const out = [];
  for (const x of parsePassages(passage)) { const n = B[x.b] && B[x.b][5]; if (!n || x.c > n) continue; out.push({ b: x.b, c: x.c, v1: x.v || 0, v2: x.v2 || x.v || 0 }); }
  return out;
}
function prPassage() {
  if (PR.scope === "wk") { const g = typeof weekGroup === "function" && weekGroup(); return g && g.passage || ""; }
  if (PR.scope === "x") return passageFromText(PR.custom || "") || "";
  if (PR.scope === "bk") { const n = B[S.b][5]; return Array.from({ length: Math.min(n, 150) }, (_, i) => `${S.b}.${i + 1}`).join(","); }
  return `${S.b}.${S.c}`;
}
function prNotes(chs) {
  const inCh = (ref, vend) => { const p = String(ref).split(".").map(Number); const ch = chs.find(c => c.b === p[0] && c.c === p[1]); if (!ch) return null; if (ch.v1 && p[2] && ((vend || p[2]) < ch.v1 || p[2] > ch.v2)) return null; return { b: p[0], c: p[1], v: p[2] || 0, vend: vend || 0 }; };
  const out = [];
  if (CLOUD_ON && ME) {
    for (const n of Object.values(NOTES)) {
      if (n.deleted_at || n.hidden_at || !n.body) continue;
      const mine = n.author === ME.id; if (mine ? !PR.mine : !(PR.group && GID && n.group_id === GID)) continue;
      if (!mine && n.group_id !== GID) continue;
      const w = inCh(n.ref, n.vend); if (w) out.push({ ...w, body: n.body, mine, who: mine ? "" : nameOf(n.author), at: Date.parse(n.created_at) || 0 });
    }
  }
  if (PR.mine) for (const [id, n] of Object.entries(S.notes || {})) { if (!n || !n.t) continue; const w = inCh(n.r); if (w) out.push({ ...w, body: n.t, mine: true, who: "", at: n.at || 0 }); }
  return out.sort((a, b) => a.b - b.b || a.c - b.c || a.v - b.v || (a.mine === b.mine ? a.at - b.at : a.mine ? -1 : 1));
}
function printOv() {
  PR = PR || { scope: "ch", custom: "", mine: true, group: false, text: true, size: "m", space: false };
  { const x = $("#prx", dlg); if (x) PR.custom = x.value; }
  const g = CLOUD_ON && ME && typeof weekGroup === "function" ? weekGroup() : null;
  if (PR.scope === "wk" && !(g && g.passage)) PR.scope = "ch";
  const ch = refLabel(S.b, S.c, 0), pass = prPassage(), chs = prChapters(pass), notes = chs.length ? prNotes(chs) : [];
  const seg = (k, l) => `<button data-a="prset" data-k="scope" data-v="${k}" aria-pressed="${PR.scope === k}">${esc(l)}</button>`;
  const opt = (k, v, l, s) => `<button class="obopt${PR[k] === v ? " on" : ""}" role="radio" aria-checked="${PR[k] === v}" data-a="prset" data-k="${k}" data-v="${v}"><i></i><span><b>${esc(l)}</b>${s ? `<small>${esc(s)}</small>` : ""}</span></button>`;
  const ck = (k, l, s) => `<label class="prck"><input type="checkbox" data-a="prck" data-k="${k}"${PR[k] ? " checked" : ""}><span><b>${esc(l)}</b>${s ? `<small>${esc(s)}</small>` : ""}</span></label>`;
  openOv(`<div class="prov"><h2>Print or save your notes</h2>
    <div class="prsec"><div class="prlbl">Which passage</div><div class="segs prsegs" role="group" aria-label="Which passage">${seg("ch", ch)}${g && g.passage ? seg("wk", "This week") : ""}${seg("bk", bn(S.b))}${seg("x", "Other…")}</div>
      ${PR.scope === "x" ? `<input class="field" id="prx" placeholder="e.g. Romans 8, or John 3-4" value="${esc(PR.custom)}" autocomplete="off" aria-label="Passage"><p class="tip">${pass ? esc(passageLabel(pass)) : "Type a book and chapter, then tap outside the box."}</p>` : PR.scope === "wk" ? `<p class="tip">${esc(passageLabel(pass))}</p>` : ""}</div>
    <div class="prsec"><div class="prlbl">Include</div>${ck("mine", "My notes", "Private and shared")}${g ? ck("group", `Notes from ${g.name}`, "Shows who wrote each one") : ""}</div>
    <div class="prsec"><div class="prlbl">Layout</div><div class="obopts" role="radiogroup" aria-label="Layout">${opt("text", true, "Bible text with notes", "Each note sits under its verse")}${opt("text", false, "Notes only", "A shorter page for teaching")}</div></div>
    <div class="prsec prrow"><div class="segs" role="group" aria-label="Text size"><button data-a="prset" data-k="size" data-v="m" aria-pressed="${PR.size === "m"}">Regular text</button><button data-a="prset" data-k="size" data-v="l" aria-pressed="${PR.size === "l"}">Large text</button></div>${ck("space", "Room to write", "")}</div>
    <p class="prcount">${!chs.length ? "Choose a passage." : notes.length ? `${notes.length} note${notes.length === 1 ? "" : "s"} on ${esc(passageLabel(pass))}` : `No notes on ${esc(passageLabel(pass))} yet.${PR.text ? " You can still print the text with room to write." : ""}`}</p>
    <div class="row prbtns"><button class="btn" data-a="prgo"${!chs.length || (!notes.length && !PR.text) ? " disabled" : ""}>${PRI}Print or save as PDF</button><button class="btn ghost" data-a="prcopy"${!notes.length ? " disabled" : ""}>Copy as text</button></div>
    <button class="btn ghost prclose" data-a="closeov">Close</button></div>`);
  ov.classList.add("prov-ov");
}
const prDate = () => new Date().toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
async function prBuild() {
  const pass = prPassage(), chs = prChapters(pass), notes = prNotes(chs);
  const tr = S.tr === "KJV" ? "KJV" : "BSB", trName = tr === "KJV" ? "King James Version" : "Berean Standard Bible";
  const who = CLOUD_ON && ME && PROF ? fullName(PROF) : "";
  const byCh = {}; for (const n of notes) (byCh[`${n.b}.${n.c}`] = byCh[`${n.b}.${n.c}`] || []).push(n);
  const noteHTML = n => `<div class="prn${n.mine ? "" : " grp"}">${n.who ? `<div class="prw">${esc(n.who)}</div>` : ""}${fmtNote(n.body)}</div>`;
  const lines = k => PR.space ? `<div class="prlines" style="height:${k * 2}em"></div>` : "";
  let h = "";
  for (const ch of chs) {
    const key = `${ch.b}.${ch.c}`, ns = byCh[key] || [];
    if (!PR.text && !ns.length) continue;
    const label = ch.v1 ? refLabel(ch.b, ch.c, ch.v1, ch.v2 > ch.v1 ? ch.v2 : 0) : refLabel(ch.b, ch.c, 0);
    h += `<section class="prch"><h2>${esc(label)}</h2>`;
    const whole = ns.filter(n => !n.v);
    if (whole.length) h += `<div class="prwhole"><div class="prtag">On the whole chapter</div>${whole.map(noteHTML).join("")}</div>`;
    if (PR.text) {
      let K; try { K = await book(ch.b); } catch (e) { K = null; }
      const vs = K && K[tr] && K[tr][ch.c - 1] || [];
      const from = ch.v1 || 1, to = ch.v1 ? Math.min(ch.v2 || ch.v1, vs.length) : vs.length;
      // Verses run together as normal text; the paragraph breaks only where a note sits.
      let run = [];
      const flush = () => { if (run.length) { h += `<p class="prv">${run.join(" ")}</p>`; run = []; } };
      for (let v = from; v <= to; v++) {
        const vn = ns.filter(n => n.v === v);
        run.push(`<sup>${v}</sup>${esc(String(vs[v - 1] || "").replace(/<[^>]*>/g, "").replace(/[¶]/g, "").trim())}`);
        if (vn.length) { flush(); h += `<div class="prvn">${vn.map(noteHTML).join("")}</div>${lines(2)}`; }
      }
      flush(); if (PR.space && !ns.some(n => n.v)) h += lines(4);
    } else {
      let lastRef = "";
      for (const n of ns.filter(n => n.v)) {
        const r = n.vend > n.v ? rangeLabel(n.b, n.c, n.v, n.vend) : refLabel(n.b, n.c, n.v);
        if (r !== lastRef) { if (lastRef) h += lines(3); h += `<div class="prref">${esc(r)}</div>`; lastRef = r; }
        h += noteHTML(n);
      }
      if (lastRef) h += lines(3);
    }
    h += `</section>`;
  }
  const title = `Notes on ${passageLabel(pass)}`;
  return `<div class="prdoc${PR.size === "l" ? " lg" : ""}"><header><div class="prbrand"><img src="icon.svg" alt="" width="22" height="22">Fellowscript</div><h1>${esc(title)}</h1><p>${esc([who, prDate(), PR.text ? trName : ""].filter(Boolean).join(" · "))}</p></header>${h}
    <footer>${PR.text ? `Scripture: ${esc(trName)}. ` : ""}Printed from fellowscript.org</footer></div>`;
}
function prText() {
  const pass = prPassage(), chs = prChapters(pass), notes = prNotes(chs);
  let t = `Notes on ${passageLabel(pass)}\n`, last = "";
  for (const n of notes) {
    const k = `${n.b}.${n.c}`; if (k !== last) { t += `\n${refLabel(n.b, n.c, 0)}\n`; last = k; }
    const at = !n.v ? "Whole chapter" : n.vend > n.v ? rangeLabel(n.b, n.c, n.v, n.vend) : refLabel(n.b, n.c, n.v);
    t += `\n${at}${n.who ? ` (${n.who})` : ""}\n${n.body.trim()}\n`;
  }
  return t.trim() + "\n";
}
async function prGo(t) {
  t.disabled = true; const old = t.innerHTML; t.textContent = "Getting it ready…";
  let html; try { html = await prBuild(); } catch (e) { t.disabled = false; t.innerHTML = old; toast("Couldn't load the Bible text. Check your connection."); return; }
  let box = $("#printv"); if (!box) { box = document.createElement("div"); box.id = "printv"; document.body.append(box); }
  box.innerHTML = html; closeOv();
  document.body.classList.add("printing");
  // iPhone Safari builds the PDF after print() returns, so keep the page ready until the next tap or key press.
  const done = () => { ["pointerdown", "keydown"].forEach(ev => document.removeEventListener(ev, done, true)); document.body.classList.remove("printing"); };
  setTimeout(() => ["pointerdown", "keydown"].forEach(ev => document.addEventListener(ev, done, true)), 1500);
  await new Promise(r => setTimeout(r, 120));
  try { window.print(); } catch (e) { done(); toast("Printing isn't available here. Try Copy as text."); }
}
async function prAction(a, d, t) {
  switch (a) {
    case "nprint": printOv(); return true;
    case "prset": { const x = $("#prx", dlg); if (x) PR.custom = x.value; PR[d.k] = d.v === "true" ? true : d.v === "false" ? false : d.v; printOv(); if (d.v === "x") setTimeout(() => { const i = $("#prx", dlg); if (i) i.focus(); }, 40); return true; }
    case "prck": PR[d.k] = t.checked; if (!PR.mine && !PR.group) { PR.mine = true; } printOv(); return true;
    case "prgo": { const x = $("#prx", dlg); if (x) PR.custom = x.value; await prGo(t); return true; }
    case "prcopy": copy(prText(), "Notes copied"); return true;
    case "nfmt": { const ta = t.closest(".ncomp") && $("#ntext", t.closest(".ncomp")) || $("#ntext", panelHost()); if (ta) { nfmtApply(ta, d.f); ta.dispatchEvent(new Event("input", { bubbles: true })); } return true; }
  }
  return false;
}
let PR_BUSY = false;
document.addEventListener("change", e => { if (!e.target || e.target.id !== "prx" || !PR || PR_BUSY || e.target.value === PR.custom) return; PR.custom = e.target.value; PR_BUSY = true; try { printOv(); } finally { PR_BUSY = false; } });

/* ---------- v3.4 ready-to-teach lessons and the demo class ---------- */
const STARTERS = () => (window.FS_STARTERS || []);
const stFind = id => STARTERS().find(s => s.id === id);
const stSteps = st => st.steps.map(s => { const o = { ...s }; delete o.tip; delete o.demo; return o; });
const stPriv = st => Object.fromEntries(st.steps.filter(s => s.tip).map(s => [s.id, s.tip]));
const ST_KIND = s => s.kind === "ms" ? "Manuscript study" : s.kind === "vid" ? "Video" : s.kind === "q" ? (s.mode === "word" ? "One word" : s.mode === "poll" ? "Poll" : "Question") : s.kind === "ref" ? "Compare" : s.kind === "pray" ? "Pray" : "Read";
function stRefLine(s) {
  const r = p => { const x = lRef(p.r); return x ? (p.to > x[2] ? refLabel(x[0], x[1], x[2], p.to) : refLabel(x[0], x[1], x[2])) : ""; };
  const a = s.ref ? r({ r: s.ref, to: s.to }) : "", b = s.kind === "ref" && s.target ? r({ r: s.target, to: s.tto }) : "";
  return [a, b].filter(Boolean).join(" with ");
}
function stGridHTML() {
  return `<p class="tip" style="margin:0 0 12px">Free lessons with questions, a cross-reference and prayer. Use one as it is, or change anything.</p>
   <div class="stgrid">${STARTERS().map(st => `<button class="stcard" data-a="stopen" data-id="${esc(st.id)}" style="--sc:${esc(st.color)};--sb:${esc(st.bg)}"><span class="stband"><i>${esc(st.tag)}</i><small>${esc(lPassageLabel(st.passage))}</small></span><span class="stbody"><b>${esc(st.title)}</b><small>${st.steps.length} steps · ${st.mins} min</small></span></button>`).join("")}</div>
   <div class="stshare"><b>Have studies to share?</b><span>Churches and ministries can send lessons to be added here, credited with their name and a link back.</span><button class="linkb" data-a="feedback">Tell us about your lessons</button></div>`;
}
function stOv(id) {
  const st = stFind(id); if (!st) return;
  const lead = CLOUD_ON && ME && GID && isLeader();
  openOv(`<div class="sthd" style="--sc:${esc(st.color)};--sb:${esc(st.bg)}"><button class="ib" data-a="${GID ? "lessons" : "closeov"}" aria-label="Back">${LIC.back}</button><span class="sttag">${esc(st.tag)}</span><h2>${esc(st.title)}</h2><p>${esc(lPassageLabel(st.passage))} · ${st.steps.length} steps · about ${st.mins} minutes</p></div>
   <div class="db"><p class="stsum">${esc(st.summary)}</p>
   <ol class="ststeps">${st.steps.map(s => `<li><span class="stk k-${esc(s.kind)}${s.mode ? " m-" + esc(s.mode) : ""}">${esc(ST_KIND(s))}</span><b>${esc(s.title)}</b>${stRefLine(s) ? `<small>${esc(stRefLine(s))}</small>` : ""}</li>`).join("")}</ol>
   <p class="tip">Each step has a short tip only the leader sees.</p>
   <div class="row stbtns"><button class="btn ghost" data-a="demo" data-id="${esc(st.id)}">${LIC.play}See it run</button>${lead ? `<button class="btn" data-a="stuse" data-id="${esc(st.id)}">Use with my group</button>` : CLOUD_ON && !(ME && GID) ? `<button class="btn" data-a="obstart">Start a group to use it</button>` : ""}</div></div>`);
}
function stUseOv(id) {
  const st = stFind(id), g = weekGroup(); if (!st || !g) return;
  const ck = (k, t, s, on) => `<label class="prck"><input type="checkbox" id="stu-${k}"${on ? " checked" : ""}><span><b>${t}</b><small>${s}</small></span></label>`;
  openOv(`<div class="dh"><h3>Use “${esc(st.title)}”</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db">
   <p class="tip" style="margin:0 0 6px">A copy goes into your lessons, so you can change anything without affecting anyone else.</p>
   ${ck("wk", `Set this week’s reading to ${esc(lPassageLabel(st.passage))}`, `Everyone in ${esc(g.name)} sees it on Home`, true)}
   ${ck("note", "Post a welcome note", `“${esc(st.welcome)}”`, true)}
   <div class="row" style="margin-top:14px;gap:8px"><button class="btn" data-a="stgo" data-id="${esc(st.id)}">Add to my lessons</button><button class="btn ghost" data-a="stopen" data-id="${esc(st.id)}">Back</button></div></div>`);
}
async function stInsert(st, gid) {
  const { data, error } = await SB.from("lessons").insert({ group_id: gid, title: st.title, passage: st.passage, steps: stSteps(st) }).select().single();
  if (error) return { error };
  const notes = stPriv(st); if (Object.keys(notes).length) { try { await SB.from("lesson_private").upsert({ lesson_id: data.id, notes }); } catch (e) {} }
  if (gid === GID) { LESSONS[data.id] = normLesson(data); LPRIV[data.id] = { ...notes }; }
  return { data };
}
async function stUse(st, t) {
  const g = weekGroup(); if (!g) return;
  const wk = ($("#stu-wk", dlg) || {}).checked, note = ($("#stu-note", dlg) || {}).checked;
  t.disabled = true; t.textContent = "Adding…";
  const { data, error } = await stInsert(st, g.id);
  if (error) { t.disabled = false; t.textContent = "Add to my lessons"; toast(error.message); return; }
  if (wk) { const { data: up, error: ue } = await SB.from("groups").update({ passage: st.passage, passage_note: null }).eq("id", g.id).select().single(); if (!ue && up) { Object.assign(g, { passage: up.passage, passage_set_at: up.passage_set_at || null }); S.seenWeek = S.seenWeek || {}; S.seenWeek[g.id] = g.passage_set_at; save(); } }
  if (note) { const p = parsePassage(st.passage); if (p) { const { data: nd } = await SB.from("notes").insert({ ref: `${p.b}.${p.c}.0`, body: st.welcome, group_id: g.id }).select().single(); if (nd && typeof addNote === "function") addNote(nd); } }
  closeOv(); toast(`“${st.title}” is in your lessons`);
  if (typeof renderAll === "function") renderAll();
  return lessonAction("ledit", { l: data.id }, t);
}
/* the demo class: a pretend class with example people, run entirely on this device. Nothing is saved. */
let DEMO = null;
const DEMO_PEOPLE = [["Maria G.", "#d0773a"], ["Tom R.", "#9b45b8"], ["Ann B.", "#4a6fd1"], ["Dee K.", "#3f8f7b"], ["Sam P.", "#c0504d"]].map(([name, col]) => ({ name, col, ini: name.split(/\s+/).map(w => w[0]).join("").slice(0, 2) }));
function demoOpen(id) {
  const st = stFind(id) || STARTERS()[0]; if (!st) return;
  closeOv(); demoStop();
  DEMO = { st, i: 0, cover: true, ans: {}, shown: {}, spot: {}, timers: [], tok: 0, scale: 1 };
  let el = $("#demo"); if (!el) { el = document.createElement("div"); el.id = "demo"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Demo class"); document.body.append(el); }
  document.body.classList.add("demoon");
  demoRender();
}
function demoStop() { if (DEMO) DEMO.timers.forEach(clearTimeout); }
function demoClose() { demoStop(); DEMO = null; const el = $("#demo"); if (el) el.remove(); document.body.classList.remove("demoon"); }
function demoQueue() {
  const s = DEMO.st.steps[DEMO.i]; if (!s || !lCollects(s) || DEMO.ans[s.id]) return;
  DEMO.ans[s.id] = [];
  let items = [];
  if (s.mode === "poll") (s.demo || []).forEach((c, k) => { for (let n = 0; n < c; n++) items.push(lOpts(s)[k]); });
  else items = (s.demo || []).slice();
  items = items.filter(Boolean).sort(() => Math.random() - .5).slice(0, 12);
  if (s.mode === "poll") items.sort(() => Math.random() - .5);
  const sid = s.id, tok = DEMO.tok;
  items.forEach((body, k) => DEMO.timers.push(setTimeout(() => {
    if (!DEMO || DEMO.tok !== tok) return;
    const who = DEMO_PEOPLE[k % DEMO_PEOPLE.length];
    DEMO.ans[sid].push({ who: k < DEMO_PEOPLE.length ? who : { name: "", ini: "", col: "#5f7f75" }, body, at: Date.now() });
    demoRender(true);
  }, 900 + k * (s.mode ? 650 : 1500) + Math.random() * 400)));
}
async function demoSlide() {
  const st = DEMO.st, s = st.steps[DEMO.i] || {}, kn = (LKINDS[s.kind] || LKINDS.point)[0];
  const d = { v: 1, title: st.title, passage: lPassageLabel(st.passage), i: DEMO.i, n: st.steps.length, scale: DEMO.scale, cover: DEMO.cover,
    here: DEMO_PEOPLE.length + 1, join: { host: location.host, code: "", qr: qrSVG(location.origin + location.pathname + "?demo=" + st.id) },
    lobby: { group: "Demo class", date: new Date().toLocaleDateString(undefined, { month: "long", day: "numeric" }), people: [{ ini: "Me", col: "#2e6b5e" }, ...DEMO_PEOPLE] },
    step: { kind: s.kind, label: s.kind === "q" ? ST_KIND(s) + (s.ref ? " · " + lRefLabel(s.ref) : "") : kn, title: s.title || kn, body: s.body || "" } };
  if (s.ref) d.verses = await lPass(s.ref, s.to, "a", {});
  if (s.kind === "ref" && s.target) { const b = await lPass(s.target, s.tto, "b", {}); if (b) { d.compare = { a: d.verses || { label: "", items: [] }, b }; d.verses = null; } }
  const A = DEMO.ans[s.id] || [];
  if (lCollects(s)) {
    const pick = A.filter(a => (DEMO.shown[s.id] || []).includes(a.body) || DEMO.spot[s.id] === a.body);
    const pp = a => ({ name: a.who.name, ini: a.who.ini, col: a.who.col, body: a.body, spot: DEMO.spot[s.id] === a.body });
    if (s.kind === "pray") d.pray = { list: pick.map(pp), next: s.next || "" };
    else if (s.mode === "word") { const c = {}; A.forEach(a => { const k = lWordKey(a.body); c[k] = (c[k] || 0) + 1; }); const w = Object.entries(c).sort((x, y) => y[1] - x[1]), out = []; w.forEach((x, k) => k % 2 ? out.push(x) : out.unshift(x)); d.cloud = { count: A.length, words: out }; }
    else if (s.mode === "poll") { const o = lOpts(s); d.poll = { count: A.length, opts: o.map(x => [x, A.filter(a => a.body === x).length]) }; }
    else d.answers = { count: A.length, total: DEMO_PEOPLE.length, list: pick.map(pp) };
  } else if (s.kind === "pray" && s.next) d.pray = { list: [], next: s.next };
  return d;
}
function demoConsoleHTML() {
  const st = DEMO.st, s = st.steps[DEMO.i], n = st.steps.length, A = DEMO.ans[s.id] || [], left = lCollects(s) ? Math.max(0, (s.mode === "poll" ? (s.demo || []).reduce((a, b) => a + b, 0) : (s.demo || []).length) - A.length) : 0;
  const strip = `<div class="dmstrip">${st.steps.map((x, k) => `<i class="${k < DEMO.i || (!DEMO.cover && k === DEMO.i) ? "on" : ""}"></i>`).join("")}</div>`;
  let ans = "";
  if (lCollects(s)) {
    if (s.mode === "word" || s.mode === "poll") {
      const agg = s.mode === "poll" ? (() => { const o = lOpts(s), tot = A.length; return `<div class="lagg">${o.map(x => { const c = A.filter(a => a.body === x).length; return `<div class="lbarx"><span>${esc(x)}</span><i><b style="width:${tot ? Math.round(c / tot * 100) : 0}%"></b></i><em>${c}</em></div>`; }).join("")}</div>`; })()
        : `<div class="lagg lwc">${A.map(a => `<span>${esc(a.body)}</span>`).join("")}</div>`;
      ans = `<div class="dmans"><div class="lahd"><b>${s.mode === "poll" ? "Votes" : "Words"}</b><span>${A.length}</span><span class="sp"></span><span class="tip" style="margin:0">On the TV as they come in · no names</span></div>${agg}</div>`;
    } else {
      const shown = DEMO.shown[s.id] || [];
      ans = `<div class="dmans"><div class="lahd"><b>${s.kind === "pray" ? "Prayer requests" : "Answers"}</b><span>${A.length}${s.kind === "pray" ? "" : " of " + DEMO_PEOPLE.length}</span><span class="sp"></span>${A.length ? `<button class="linkb" data-a="dmall">Show all on TV</button>` : ""}</div>
        ${A.map((a, k) => { const on = shown.includes(a.body), sp = DEMO.spot[s.id] === a.body; return `<div class="lan2"><span class="lav" style="background:${a.who.col}">${esc(a.who.ini)}</span><div class="lanb"><b>${esc(a.who.name)}</b><p>${esc(a.body)}</p></div><span class="lanbt">${s.kind === "pray" ? "" : `<button class="ltv lsp${sp ? " on" : ""}" data-a="dmspot" data-k="${k}" aria-pressed="${sp}" aria-label="Spotlight">${LTI.star}${sp ? "Spotlight" : ""}</button>`}<button class="ltv" data-a="dmshow" data-k="${k}" aria-pressed="${on}">${LIC.tv}${on ? "On TV" : "Show"}</button></span></div>`; }).join("")}
        ${left ? `<p class="dmtyping"><span></span><span></span><span></span>${left === 1 ? "Someone is" : "Others are"} typing…</p>` : ""}</div>`;
    }
  }
  const nx = DEMO.cover ? "Start" : DEMO.i < n - 1 ? `Next: ${ST_KIND(st.steps[DEMO.i + 1])}` : "Finish";
  return `<div class="dmcon">
    <div class="dmtop"><span class="dmlive"><i></i>LIVE</span><b>${esc(st.title)}</b><span class="sp"></span><span class="tip" style="margin:0">${DEMO.cover ? "Title slide" : `Step ${DEMO.i + 1} of ${n}`} · 6 here</span></div>${strip}
    ${DEMO.cover ? `<div class="dmcover"><h3>People are arriving</h3><p>The TV shows the lesson title and a code to join. When everyone’s ready, start the lesson.</p></div>`
      : `<div class="dmstep"><div class="dmk">${esc(ST_KIND(s))}${stRefLine(s) ? " · " + esc(stRefLine(s)) : ""}</div><h3>${esc(s.title)}</h3>${s.body ? `<p>${esc(s.body)}</p>` : ""}${s.tip ? `<div class="lpriv2">${LIC.lock}<span><b>Only you see this:</b> ${esc(s.tip)}</span></div>` : ""}${ans}</div>`}
    <div class="dmnav"><button class="btn ghost" data-a="dmstep" data-d="-1"${DEMO.cover ? " disabled" : ""} aria-label="Back">${LIC.back}</button><button class="btn" data-a="dmstep" data-d="1">${esc(nx)}</button></div></div>`;
}
function demoPhoneHTML() {
  const s = DEMO.st.steps[DEMO.i];
  if (DEMO.cover) return `<div class="dmph"><div class="dmk">Joining</div><b>${esc(DEMO.st.title)}</b><p class="tip">Phones join with the group’s link and follow along.</p></div>`;
  const box = !lCollects(s) ? `<p class="tip">They read along on their own phone, in their own translation and text size.</p>` : s.mode === "poll" ? lOpts(s).map(o => `<span class="dmpo">${esc(o)}</span>`).join("") : `<span class="dmin">${s.kind === "pray" ? "A prayer request…" : s.mode === "word" ? "One word…" : "Your answer…"}</span>`;
  return `<div class="dmph"><div class="dmk">${esc(ST_KIND(s))}</div><b>${esc(s.title)}</b>${box}</div>`;
}
let DEMO_RT = 0;
async function demoRender(soft) {
  const el = $("#demo"); if (!el || !DEMO) return;
  const tok = ++DEMO_RT, d = await demoSlide(); if (tok !== DEMO_RT || !DEMO) return;
  const sc = $(".dmcon", el) ? $(".dmcol1", el).scrollTop : 0;
  el.innerHTML = `<div class="dmbar">${LIC.play}<span><b>Demo class.</b> These people and answers are examples. Nothing is saved.</span><span class="sp"></span>${CLOUD_ON && ME && GID && isLeader() ? `<button class="dmb" data-a="stuse" data-id="${esc(DEMO.st.id)}">Use this lesson with my group</button>` : CLOUD_ON && !(ME && GID) ? `<button class="dmb" data-a="obstart">Start a group</button>` : ""}<button class="dmb x" data-a="dmexit">Exit demo</button></div>
    <div class="dmmain"><div class="dmcol1">${demoConsoleHTML()}</div>
    <div class="dmcol2"><div class="dmlbl">What the TV shows</div><div class="demotv">${fsSlideHTML(d)}</div><div class="dmlbl dmlbl2">What phones show</div>${demoPhoneHTML()}</div></div>`;
  const c1 = $(".dmcol1", el); if (c1 && soft) c1.scrollTop = sc;
}
async function stAction(a, d, t) {
  switch (a) {
    case "stopen": stOv(d.id); return true;
    case "stuse": demoClose(); stUseOv(d.id); return true;
    case "stgo": { const st = stFind(d.id); if (st) await stUse(st, t); return true; }
    case "demo": demoOpen(d.id); return true;
    case "dmexit": demoClose(); return true;
    case "dmstep": {
      if (!DEMO) return true; const n = DEMO.st.steps.length;
      if (+d.d > 0) { if (DEMO.cover) DEMO.cover = false; else if (DEMO.i < n - 1) DEMO.i++; else { demoClose(); toast("That’s the demo. Ready to try it with your group?"); if (DEMO_ID_FROM_URL && typeof obWanted === "function" && !(ME && GID)) welcomeOv(); return true; } }
      else { if (DEMO.i > 0) DEMO.i--; else DEMO.cover = true; }
      DEMO.tok++; demoQueue(); demoRender(); const c1 = $("#demo .dmcol1"); if (c1) c1.scrollTop = 0; return true;
    }
    case "dmshow": case "dmspot": case "dmall": {
      if (!DEMO) return true; const s = DEMO.st.steps[DEMO.i], A = DEMO.ans[s.id] || [], sh = new Set(DEMO.shown[s.id] || []);
      if (a === "dmall") A.forEach(x => sh.add(x.body));
      else { const b = (A[+d.k] || {}).body; if (b == null) return true; if (a === "dmshow") sh.has(b) ? sh.delete(b) : sh.add(b); else { DEMO.spot[s.id] = DEMO.spot[s.id] === b ? null : b; sh.add(b); } }
      DEMO.shown[s.id] = [...sh]; demoRender(true); return true;
    }
  }
  return false;
}
let DEMO_ID_FROM_URL = "";
try { const q = new URLSearchParams(location.search); if (q.has("demo")) { DEMO_ID_FROM_URL = q.get("demo") || "born-from-above"; history.replaceState(null, "", location.pathname + location.hash); } } catch (e) {}
document.addEventListener("keydown", e => { if (!DEMO || e.target.closest("input,textarea")) return; if (e.key === "ArrowRight") { e.preventDefault(); stAction("dmstep", { d: 1 }); } else if (e.key === "ArrowLeft") { e.preventDefault(); stAction("dmstep", { d: -1 }); } else if (e.key === "Escape") demoClose(); });

/* ---------- home ---------- */
const HIC = { book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5C6.5 4 9.5 4 12 5.5c2.5-1.5 5.5-1.5 8 0V19c-2.5-1.5-5.5-1.5-8 0-2.5-1.5-5.5-1.5-8 0z"/><path d="M12 5.5V19"/></svg>', chev: '<svg class="chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>', lesson: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 6h16M4 12h10M4 18h13"/></svg>', users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/><circle cx="17" cy="9.5" r="2.5"/><path d="M16 14.6c2.2.1 3.8 1.5 4.5 4.4"/></svg>' };
const initials = n => String(n || "?").replace(/\./g, "").split(/\s+/).filter(Boolean).map(x => x[0]).join("").slice(0, 2).toUpperCase();
const hName = uid => ME && uid === ME.id && PROF ? fullName(PROF) : nameOf(uid);
const hAv = (uid, s = 30) => `<span class="hav" style="background:${pcolor(uid)};width:${s}px;height:${s}px;font-size:${Math.round(s * .36)}px" title="${esc(hName(uid) + (pAbout(uid) ? " · " + pAbout(uid) : ""))}">${esc(initials(hName(uid)))}</span>`;
function homeView() {
  const hr = new Date().getHours(), part = hr < 12 ? "morning" : hr < 17 ? "afternoon" : "evening";
  const day = new Date().toLocaleDateString(undefined, { weekday: "long" });
  const first = PROF && PROF.first_name ? PROF.first_name : "";
  const g = GID ? GROUPS.find(x => x.id === GID) : null;
  let h = `<div class="hwrap"><div class="hhead"><div style="flex:1"><small>${esc(day)} ${part}</small><h1>${first ? `Hi, ${esc(first)}` : "Welcome"}</h1></div>${ME && PROF && GROUPS.length ? `<button class="hbell" data-a="notifs" aria-label="${notifLabel()}">${NBELL}${notifUnread() ? `<b class="nbadge">${notifUnread() > 9 ? "9+" : notifUnread()}</b>` : ""}</button>` : ""}${ME && PROF ? hAv(ME.id, 42) : ""}</div><!--hmain-->`;
  if (!g) {
    h += `<div class="hnow"><div class="hlbl">${CLOUD_ON ? "Study together" : "Welcome"}</div><h2>${CLOUD_ON ? "Study the Bible together" : "Read, study and take notes"}</h2><p>${CLOUD_ON ? "Start a group and invite people with a link, or use the invite your group sent you." : "Tap Read to open the Bible."}</p><div class="hnr">${CLOUD_ON ? `<button class="hbtn wt" data-a="obstart">Start a group</button><button class="hbtn g" data-a="obhave">I have an invite</button>` : `<button class="hbtn g" data-a="readv">Read the Bible</button>`}</div>${CLOUD_ON && GOOGLE_ON && !ME ? `<div class="hgoo"><span>Already have an account?</span>${googleBtn("Continue with Google", "gsignin")}</div>` : ""}</div>`;
  } else {
    h += obChecklistHTML(g);
    const live = typeof lessonLive === "function" ? lessonLive() : null, peers = Object.keys(PEERS || {});
    const avs = peers.slice(0, 6).map(u => hAv(u, 30)).join("");
    const inCall = Object.values(PEERS).filter(p => p.call).length + (CALL ? 1 : 0);
    const callBtn = g.call_url ? (CALL ? `<button class="hbtn g" data-a="callshow">In call</button>` : `<button class="hbtn g" data-a="calljoin">${inCall ? `Join call · ${inCall}` : esc(callLabel(g))}</button>`) : "";
    if (live) {
      const st = live.steps[live.at] || {};
      h += `<div class="hnow"><div class="hlbl">● Happening now</div><h2>${esc(live.title)}</h2><p>${esc([lPassageLabel(live.passage), (live.author === (ME && ME.id) ? "You’re teaching" : nameOf(live.author) + " is teaching"), `step ${live.at + 1} of ${live.steps.length}`].filter(Boolean).join(" · "))}</p>
        <div class="hnr">${avs ? `<span class="havs">${avs}</span>` : ""}<span class="hsp"></span><button class="hbtn wt" data-a="homefollow">${live.author === (ME && ME.id) ? "Back to the lesson" : "Follow along"}</button>${callBtn}</div></div>`;
      if (st.kind === "q") { const ans = Object.values(LANS[lAnsKey(live.id, st.id)] || {}); const mine = ME && ans.some(a => a.author === ME.id);
        h += `<div class="hcard"><div class="hlbl">${live.status === "live" ? "Tonight's question" : "Question"}</div><p class="hq">${esc(st.title || "Question")}</p><div class="hmeta">${st.anon && !isLeader() ? "" : ans.filter(a => !a.hidden).slice(0, 4).map(a => hAv(a.author, 22)).join("")}<span>${ans.length} answer${ans.length === 1 ? "" : "s"}</span><span class="sp"></span><button data-a="homefollow">${mine ? "See answers" : "Answer"}</button></div></div>`; }
    } else if (parsePassages(g.passage).length) {
      const list = parsePassages(g.passage), many = list.length > 1;
      const here = peers.length ? `<span class="hhere">${avs ? `<span class="havs">${avs}</span>` : ""}<span class="hlive"><i></i>${peers.length} here now</span></span>` : "";
      h += `<div class="hnow hweek"><div class="hlbl">This week · ${esc(g.name)}</div>${many ? `<div class="hplist">${list.map((x, i) => `<button class="hpi" data-a="wkgo" data-i="${i}"><span class="hpn">${i + 1}</span><b>${esc(pLabel(x))}</b>${HIC.chev}</button>`).join("")}</div>` : `<h2>${esc(pLabel(list[0]))}</h2>`}${typeof hFeatSlot === "function" ? hFeatSlot(g) : ""}${g.passage_note ? `<p class="hpnote">${esc(g.passage_note)}</p>` : ""}<div class="hnr">${here}<span class="hsp"></span><button class="hbtn wt hgo" data-a="wkgo" data-i="0">${HIC.book}${many ? "Start with " + esc(pLabel(list[0])) : "Start reading"}</button>${callBtn}</div></div>`;
    } else {
      h += `<div class="hnow"><div class="hlbl">Your group</div><h2>${esc(g.name)}</h2><p>${MEMBERS.length} member${MEMBERS.length === 1 ? "" : "s"}${peers.length ? ` · ${peers.length} here now` : ""}</p><div class="hnr">${avs ? `<span class="havs">${avs}</span>` : ""}<span class="hsp"></span><button class="hbtn wt" data-a="groupov">Open group</button>${callBtn}</div></div>`;
    }
  }
  const tiles = `<div class="hgrid"><div class="hcard"><button class="hlink" data-a="readv"><span class="hico">${HIC.book}</span><span><b>Keep reading</b><small>${esc(refLabel(S.b, S.c, S.v || 1))} · ${esc(S.tr === "X" || S.tr === "BX" ? (S.xt ? xShort(S.xt) : "BSB") : S.tr === "BOTH" ? "BSB + KJV" : S.tr)}</small></span>${HIC.chev}</button></div>`
    + (g ? `<div class="hcard"><button class="hlink" data-a="${isLeader() ? "lhome" : "lessons"}"><span class="hico" style="background:var(--accbg);color:var(--acc)">${HIC.lesson}</span><span><b>${isLeader() ? (lDraft() ? "Keep preparing" : "Prepare a lesson") : "Lessons"}</b><small>${isLeader() && lDraft() ? esc(lDraft().title) + " · draft" : (() => { const n = Object.values(LESSONS).filter(l => l.status === "done").length; return n ? `${n} past lesson${n === 1 ? "" : "s"}` : isLeader() ? "Build one step by step" : "Recaps of past lessons"; })()}</small></span>${HIC.chev}</button></div>` : "") + `</div>`;
  const rc = g ? Object.values(LESSONS).filter(l => l.status === "done" && lMeta(l).recap_at && Date.now() - Date.parse(lMeta(l).recap_at) < 14 * 864e5).sort((a, b) => String(lMeta(b).recap_at).localeCompare(String(lMeta(a).recap_at)))[0] : null;
  const recapCard = rc ? `<div class="hcard hrecap"><button class="hlink" data-a="lrecap" data-l="${rc.id}"><span class="hico" style="background:var(--accbg);color:var(--acc)">${HIC.lesson}</span><span><b>Recap: ${esc(rc.title)}</b><small>${esc(lPassageLabel(rc.passage))} · ${(() => { const k = rc.steps.reduce((n, s) => n + Object.keys(LANS[lAnsKey(rc.id, s.id)] || {}).length, 0); return k ? `${k} answer${k === 1 ? "" : "s"}` : "see what was taught"; })()}${lOpenUntil(rc) > Date.now() || (!lOpenUntil(rc) && rc.steps.some(s => s.kind === "q" && s.collect)) ? " · you can still answer" : ""}</small></span>${HIC.chev}</button></div>` : "";
  let feed = "";
  if (g) {
    const notes = Object.values(NOTES).filter(n => n.group_id === GID && !n.deleted_at && !n.hidden_at && n.body).sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || ""))).slice(0, 5);
    feed = `<div class="hcard hfeed"><h3>From your group</h3>${notes.length ? notes.map(n => { const p = String(n.ref).split(".").map(Number);
      const reps = Object.values(REPLIES).filter(r => r.note_id === n.id && !r.deleted_at && !r.hidden_at).length;
      const rx = {}; for (const x of REACTS[n.id] || []) rx[x.emoji] = (rx[x.emoji] || 0) + 1;
      const where = B[p[0]] ? (!p[2] ? refLabel(p[0], p[1], 0) + " (whole chapter)" : n.vend ? rangeLabel(p[0], p[1], p[2], n.vend) : refLabel(p[0], p[1], p[2])) : "";
      const meta = `<span class="hm">${IC_RPL}${reps ? `${reps} repl${reps === 1 ? "y" : "ies"}` : "Reply"}</span>` + Object.entries(rx).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([e, k]) => `<span class="hm">${e} ${k}</span>`).join("");
      return `<button class="hnote" data-a="homenote" data-id="${esc(n.id)}">${hAv(n.author, 32)}<span class="hnb"><span class="hnh"><b>${esc(hName(n.author))}</b><em>on <i>${esc(where)}</i> · ${esc(ago(Date.parse(n.created_at)))}</em></span><p>${esc(plainNote(n.body))}</p><span class="hms">${meta}</span></span>${HIC.chev}</button>`; }).join("") : `<p class="tip" style="margin:6px 0 0">Shared notes from your group will show up here.</p>`}</div>`;
  }
  h += `<div class="hcols"><div class="hcol">${h.slice(h.indexOf("<!--hmain-->") + 12)}${recapCard}${tiles}</div>${feed ? `<div class="hcol">${feed}</div>` : ""}</div>`;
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
/* ---------- video call: Daily runs inside Fellowscript; other services open in their own app ---------- */
const CALL_SERVICES = [
  [/^https:\/\/[a-z0-9-]+\.daily\.co\/[A-Za-z0-9_-]{1,64}$/, "Daily", true],
  [/^https:\/\/([a-z0-9-]+\.)?zoom\.(us|com)\//, "Zoom"],
  [/^https:\/\/meet\.google\.com\//, "Google Meet"],
  [/^https:\/\/teams\.(microsoft|live)\.com\//, "Microsoft Teams"],
  [/^https:\/\/(meet\.jit\.si|8x8\.vc)\//, "Jitsi"],
  [/^https:\/\/whereby\.com\//, "Whereby"],
  [/^https:\/\/[a-z0-9-]+\.webex\.com\//, "Webex"],
];
function callService(u) { u = String(u || ""); if (!/^https:\/\/[^\s"'<>]{1,400}$/.test(u)) return null; for (const [re, name, inside] of CALL_SERVICES) if (re.test(u)) return { name, inside: !!inside }; return null; }
const callLabel = g => { const c = g && callService(g.call_url); return !c ? "Video call" : c.inside ? "Video call" : "Join on " + c.name; };
async function joinCall() {
  const g = weekGroup(); if (!g || !g.call_url) return;
  if (!canWrite()) { toast(waitingParent() ? "A parent or guardian needs to give permission before you join video calls. Your group leader can record it." : "Agree to the privacy notice first"); return; }
  if (CALL) { CALLSIZE = CALLSIZE === "min" ? "small" : CALLSIZE; callShell(); return; }
  const svc = callService(g.call_url); if (!svc) { toast("This group's call link isn't one Fellowscript can open"); return; }
  if (!svc.inside) { const w = window.open(g.call_url, "_blank", "noopener"); if (!w) location.href = g.call_url; toast(`Opening ${svc.name}… Come back to this tab to follow along.`); return; }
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
  if (!CLOUD_ON || !ME || !PROF) return Object.entries(S.notes || {}).map(([id, n]) => ({ id, ref: n.r, vend: n.e || null, body: n.t, author: "me", at: n.at, edited: !!n.ed, group: false, mine: true, local: true, kind: n.k || null, resolved: !!n.res, answer: n.ans || "" }));
  const out = [];
  for (const n of Object.values(NOTES)) {
    if (n.deleted_at) continue;
    if (n.group_id && n.group_id !== GID) continue;
    if (!n.group_id && n.author !== ME.id) continue;
    out.push({ id: n.id, ref: n.ref, vend: n.vend || null, body: n.body, author: n.author, at: Date.parse(n.created_at), edited: n.updated_at && Date.parse(n.updated_at) - Date.parse(n.created_at) > 2000, group: !!n.group_id, mine: n.author === ME.id, pending: !!n._pending, kind: n.kind || null, resolved: !!n.resolved_at, answer: n.answer || "" });
  }
  for (const o of S.outbox || []) if (o.kind === "note") out.push({ id: o.id, ref: o.ref, vend: o.vend || null, body: o.body, author: ME.id, at: o.at, group: !!o.group_id, mine: true, pending: true, kind: o.nk || null });
  return out;
}
const noteCovers = (n, b, c, v) => { const p = String(n.ref).split(".").map(Number); return p[0] === b && p[1] === c && (v == null || (v >= p[2] && v <= Math.max(p[2], n.vend || 0))); };
const noteSpan = n => { const p = String(n.ref).split(".").map(Number); return n.vend && n.vend > p[2] ? `${p[2]}–${n.vend}` : `${p[2]}`; };
const notesAt = (b, c, v) => noteList().filter(n => noteCovers(n, b, c, v));
function markNotes() {
  if (!cur || typeof readEl === "undefined") return;
  const set = new Set(); for (const n of noteList()) { const p = String(n.ref).split(".").map(Number); if (p[0] === S.b && p[1] === S.c) for (let v = p[2]; v <= Math.max(p[2], n.vend || 0); v++) set.add(`${S.b}.${S.c}.${v}`); }
  $$(".v", readEl).forEach(el => { const vn = $(".vn", el); if (vn) vn.classList.toggle("hn", set.has(`${S.b}.${S.c}.${el.dataset.v}`)); });
  if (typeof applyBacklinks === "function") applyBacklinks();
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
  const isq = S.nkind === "q";
  const whole = S.mscope === "chapter", rg = !whole && nrangeOn(b, c, v);
  const on = whole ? `all of ${refLabel(b, c, 0)}` : rg ? rangeLabel(b, c, NRANGE.v1, NRANGE.v2) : refLabel(b, c, v);
  const sw = g ? `<label class="nsw"><input type="checkbox" id="nshare" ${(() => { const d0 = (S.ndraft || {})[`${b}.${c}.${S.mscope === "chapter" ? 0 : v}`], e0 = d0 && d0.e && typeof NOTES !== "undefined" && NOTES[d0.e]; return e0 ? !!e0.group_id : S.lastVis !== "me"; })() ? "checked" : ""}><span class="swt" aria-hidden="true"></span><span class="nswl"><b>${isq ? "Ask my group" : "Share with my group"}</b><small class="y">${esc(g.name)} can see and reply</small><small class="n">Only you can see this note</small></span></label>` : `<span class="nswl"><small>Only you can see this note</small></span>`;
  const ph = `Add a note on ${esc(on)}…`, dk = `${b}.${c}.${whole ? 0 : v}`, dr = (S.ndraft || {})[dk], dn = dr && dr.e && typeof NOTES !== "undefined" ? NOTES[dr.e] : null;
  const dt = dr && (!dr.e || (dn && dn.author === (ME && ME.id))) ? String(dr.t || "") : "";
  return `<div class="comp ncomp${isq ? " isq" : ""}${dt ? " on" : ""}">${typeof nkindBar === "function" ? nkindBar() : ""}${whole ? "" : nrangeBar(b, c, v)}${nfmtBar()}<textarea id="ntext" rows="2" placeholder="${isq ? "What are you wondering about?" : ph}" data-ph="${ph}" data-dk="${dk}"${dt && dr.e ? ` data-edit="${esc(dr.e)}"` : ""} aria-label="Your note" maxlength="4000">${esc(dt)}</textarea><div class="npv" hidden><div class="npvh">Preview</div><div class="npvb"></div></div><div class="cb">${sw}<button class="btn" data-a="nsave">${isq ? "Save question" : "Save"}</button></div></div>`;
}
function notesBody(b, c, v, card) {
  const whole = S.mscope === "chapter";
  const list = noteSort(noteList().filter(n => noteCovers(n, b, c, whole ? null : v)), whole);
  let h = "";
  if (!list.length) h += `<div class="nempty2">${whole ? `No notes on ${esc(refLabel(b, c, 0))} yet.` : "No notes on this verse yet."}<span>Write the first one below.</span></div>`;
  h += list.map(n => card(n, whole)).join("");
  if (!whole) h += chapterNoteHint(b, c);
  if (list.length) h += `<div class="acts ncopyrow"><button class="chip" data-a="ncopy">${IC.copy}Copy ${whole ? "chapter" : "verse"} notes</button></div>`;
  const oq = noteList().filter(n => n.mine && n.kind === "q" && !n.resolved).length;
  h += `<div class="myopen"><button class="lnk" data-a="mystudy" data-f="all">All my notes</button>${oq ? `<span>·</span><button class="lnk" data-a="mystudy" data-f="q">${oq} open question${oq === 1 ? "" : "s"}</button>` : ""}</div>`;
  return h;
}
function mineView(b, c, v, inWin) {
  if (!CLOUD_ON) return localView(b, c, v, inWin);
  if (!ME) return signInView();
  if (!PROF || NAMING) return nameView();
  if (needsConsent()) return consentView();
  if (waitingParent()) return parentWaitHTML() + `<div class="lbl">Notes on this device</div>` + localView(b, c, v, inWin, true);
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
  let h = `<div class="mn${n.kind === "q" ? (n.resolved ? " q qd" : " q") : ""}" data-nid="${esc(n.id)}"><div class="who">${av(n.author)}<b>${esc(n.mine ? "You" : nameOf(n.author))}</b>${n.group ? (n.mine ? "" : lBadge(n.author)) : `<span class="tag me">Only me</span>`}${typeof qTag === "function" ? qTag(n) : ""}<span class="when">${esc(ago(n.at))}${n.edited ? " · edited" : ""}${n.pending ? " · sending…" : ""}</span><span class="sp"></span>`;
  h += moreMenu("Note options", n.mine && !n.pending ? (typeof qMenu === "function" ? qMenu(n) : "") + (GID && (!n.group || (NOTES[n.id] && NOTES[n.id].group_id === GID)) ? mItem("nvis", n.id, n.group ? "Make private" : "Share with " + groupName()) : "") + mItem("nedit", n.id, "Edit") + mItem("ndel", n.id, "Delete") : !n.mine && isLeader() ? mItem("nhide", n.id, "Hide from the group") + mItem("report", n.id, "Report", ' data-k="note"') : !n.mine && n.group && !n.pending ? mItem("report", n.id, "Report", ' data-k="note"') : "");
  h += `</div><div class="t">${showRef || n.vend ? noteWhere(n, c) : ""}${fmtNote(n.body)}</div>${typeof qAfter === "function" ? qAfter(n) : ""}`;
  if (n.group && !n.pending) {
    const rb = e => { const who = rx.filter(x => x.emoji === e), me = who.some(x => x.user_id === ME.id); return `<button class="rb${who.length ? " has" : ""}" data-a="react" data-id="${esc(n.id)}" data-e="${e}" aria-pressed="${me}" title="${esc(who.map(x => nameOf(x.user_id)).join(", "))}" aria-label="React ${e}${who.length ? ", " + who.length : ""}">${e}${who.length ? `<span>${who.length}</span>` : ""}</button>`; };
    const used = EMOJI.filter(e => rx.some(x => x.emoji === e)), rest = EMOJI.filter(e => !used.includes(e));
    h += `<div class="rx">${used.map(rb).join("")}${rest.length ? `<span class="rxw"><button class="rbadd" data-a="rxpick" aria-label="Add a reaction" aria-expanded="false" title="Add a reaction">${IC_RXADD}</button><span class="rxmore" hidden>${rest.map(rb).join("")}</span></span>` : ""}<span style="flex:1"></span><button class="rpl" data-a="rtoggle" data-id="${esc(n.id)}">${IC_RPL}Reply${reps.length ? ` · ${reps.length}` : ""}</button></div>`;
    if (reps.length || OPEN.has(n.id)) {
      /* replies to replies sit under the reply they answer (one step in), oldest first */
      const ids = new Set(reps.map(r => r.id)), kids = {}, top = [];
      reps.forEach(r => { if (r.reply_to && ids.has(r.reply_to)) (kids[r.reply_to] = kids[r.reply_to] || []).push(r); else top.push(r); });
      const order = [], walk = (r, dep) => { order.push([r, dep]); (kids[r.id] || []).forEach(k => walk(k, dep + 1)); }; top.forEach(r => walk(r, 0));
      const to = OPEN.has(n.id) && RTO[n.id] && ids.has(RTO[n.id]) ? RTO[n.id] : null, toR = to && REPLIES[to];
      let at = order.length; if (to) { const k = order.findIndex(x => x[0].id === to); at = k + 1; while (at < order.length && order[at][1] > order[k][1]) at++; }
      const comp = OPEN.has(n.id) ? `<div class="rcomp${to ? " sub" : ""}">${to ? `<div class="rtoc">${IC_RPL}<span>Answering <b>${esc(toR.author === ME.id ? "yourself" : nameOf(toR.author))}</b></span><button data-a="rtoclear" data-id="${esc(n.id)}" aria-label="Answer the note instead">${IC.x}</button></div>` : ""}<textarea class="rtext" data-id="${esc(n.id)}" placeholder="${to ? `Reply to ${esc(toR.author === ME.id ? "yourself" : nameOf(toR.author))}` : `Reply to ${esc(n.mine ? "your note" : nameOf(n.author))}`}…" maxlength="2000" rows="2" aria-label="Reply"></textarea><button class="btn" data-a="rsend" data-id="${esc(n.id)}">Send</button></div>` : "";
      const row = ([r, d]) => { const dep = d > 0, par = r.reply_to && REPLIES[r.reply_to]; return `<div class="rp${dep ? " sub" : ""}" data-rid="${esc(r.id)}"><div class="who">${av(r.author)}<b>${esc(nameOf(r.author))}</b>${par ? `<span class="rto" title="Answering ${esc(nameOf(par.author))}">${IC_RPL}${esc(par.author === ME.id ? "you" : nameOf(par.author))}</span>` : ""}${r.author === ME.id ? "" : lBadge(r.author)}<span class="when">${esc(ago(Date.parse(r.created_at)))}</span><span class="sp"></span>${moreMenu("Reply options", r.author === ME.id ? mItem("rdel", r.id, "Delete") : isLeader() ? mItem("rhide", r.id, "Hide from the group") + mItem("report", r.id, "Report", ' data-k="reply"') : mItem("report", r.id, "Report", ' data-k="reply"'))}</div><div class="t">${esc(r.body)}</div><button class="rrb" data-a="rreply" data-id="${esc(n.id)}" data-rid="${esc(r.id)}">Reply</button></div>`; };
      h += `<div class="thread">${order.slice(0, at).map(row).join("")}${comp}${order.slice(at).map(row).join("")}</div>`;
    }
  }
  return h + `</div>`;
}
const OPEN = new Set(), RTO = {}; // RTO: note id -> the reply being answered
let REPLYTO_OFF = false;
/* the "more" button on a note or reply: Edit, Delete, Hide, Report fold away behind it */
const IC_MORE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/></svg>';
const IC_RXADD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 12a8.5 8.5 0 11-8.5-8.5"/><path d="M8.5 14.5s1.2 1.8 3.5 1.8 3.5-1.8 3.5-1.8M9 9.5h.01M15 9.5h.01M19 2.5v5M16.5 5h5"/></svg>';
const moreMenu = (label, items) => items ? `<span class="nmw"><button class="nmb" data-a="nmenu" aria-label="${esc(label)}" aria-haspopup="menu" aria-expanded="false" title="More">${IC_MORE}</button><span class="nmenu" role="menu" hidden>${items}</span></span>` : "";
const mItem = (a, id, label, extra = "") => `<button role="menuitem" data-a="${a}" data-id="${esc(id)}"${extra}${a === "ndel" || a === "rdel" ? ' class="bad"' : ""}>${label}</button>`;
function closeMenus(except) { $$(".nmenu:not([hidden]),.rxmore:not([hidden])").forEach(m => { if (m === except) return; m.hidden = true; const b = m.previousElementSibling; if (b) b.setAttribute("aria-expanded", "false"); }); }
// A Delete or Hide in a menu asks for a second tap, so the menu stays open until it's confirmed.
const MENU_CONFIRM = ["ndel", "nhide", "rdel", "rhide"];
document.addEventListener("click", e => {
  if (e.target.closest(".nmb,.rbadd,.rxmore")) return;
  const it = e.target.closest(".nmenu [data-a]");
  if (it && MENU_CONFIRM.includes(it.dataset.a) && it.dataset.arm !== "1") return;
  closeMenus();
}, true);
document.addEventListener("keydown", e => { if (e.key !== "Escape") return; const m = document.querySelector(".nmenu:not([hidden]),.rxmore:not([hidden])"); if (!m) return; const b = m.previousElementSibling; closeMenus(); if (b) b.focus(); e.stopPropagation(); }, true);
function localView(b, c, v, inWin, flat) {
  let h = (inWin ? `<div class="nwtop"><span>Show notes on</span>${scopeSegs()}</div>` : "") + `<div class="nsolo"><span>Notes are saved on this device only.</span></div>`;
  h += notesBody(b, c, v, (n, whole) => `<div class="mn${n.kind === "q" ? (n.resolved ? " q qd" : " q") : ""}"><div class="who"><b>You</b>${typeof qTag === "function" ? qTag(n) : ""}<span class="when">${esc(ago(n.at))}</span><span class="sp"></span>${moreMenu("Note options", (typeof qMenu === "function" ? qMenu(n) : "") + mItem("nedit", n.id, "Edit") + mItem("ndel", n.id, "Delete"))}</div><div class="t">${whole || n.vend ? noteWhere(n, c) : ""}${fmtNote(n.body)}</div>${typeof qAfter === "function" ? qAfter(n) : ""}</div>`);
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
  if (NAMING) { NAMING = false; setTimeout(() => { try { panel(); } catch (e) {} }, 0); }   /* back in Settings: leave the name form */
  if (!CLOUD_ON) return "";
  if (!ME || !PROF) return `<div class="acct"><div class="acctinfo"><b>Not signed in</b><small>Join your Bible study to share notes with your group.</small></div><button class="btn" data-a="tbgroup">Join or sign in</button></div>`;
  return `<div class="acct">${hAv(ME.id, 42)}<div class="acctinfo"><b>${esc(fullName(PROF))}</b>${pAbout(ME.id) ? `<small>“${esc(pAbout(ME.id))}”</small>` : ""}<small>${esc(acctWay())}${ME.email && !ME.is_anonymous ? " · " + esc(ME.email) : ""}</small></div>
    <div class="acctbtns"><button class="chip" data-a="profov">Edit profile</button><button class="chip" data-a="editname">Change name</button><button class="chip soutb" data-a="signout">${IC_OUT}Sign out</button></div></div>`;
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
// Joining takes two short steps so each fits on a phone: who you are, then age and agreement.
let JSTEP = 1, JDRAFT = { first: "", last: "", code: "" }, JOIN_OPEN = false;
// Readers who haven't joined see a short invitation; the form opens when they ask to join or follow an invite.
function joinPromptHTML() {
  return `<div class="card jprompt"><h4>Study with your group</h4><p class="tip">Notes you write here are kept on this phone or computer. Join your Bible study to share them, and see your group's notes.</p>
   <div class="frow"><button class="btn" data-a="jopen">Join your Bible study</button></div></div>`
   + `<div class="lbl">Notes on this device</div>` + localView(S.b, S.c, S.v || 1, false, true);
}
function joinView() {
  if (!JOIN_OPEN && !INVITE && JSTEP === 1 && !cloudMsg) return joinPromptHTML();
  const local = Object.keys(S.notes || {}).length;
  const msg = `<p class="tip" id="jmsg" style="color:var(--acc)">${cloudMsg ? esc(cloudMsg) : ""}</p>`;
  const after = `${local ? `<p class="tip" style="margin-top:12px">You have ${local} note${local === 1 ? "" : "s"} on this device. They'll be kept, private, when you join.</p>` : ""}</div>`
   + `<div class="lbl">Notes on this device</div>` + localView(S.b, S.c, S.v || 1, false, true);
  const steps = n => `<p class="jsteps" aria-label="Step ${n} of 2"><span class="${n === 1 ? "on" : "done"}">1 · Your name</span><span class="${n === 2 ? "on" : ""}">2 · Agree and join</span></p>`;
  if (JSTEP === 2) return `<div class="card"><h4>One more thing, ${esc(JDRAFT.first)}</h4>${steps(2)}
   <p class="tip">Fellowscript asks everyone these two things before saving any notes.</p>
   ${consentFieldsHTML(true, "j")}
   ${tsNeeded() ? `<div id="tsbox" class="tsbox"></div>` : ""}
   <div class="frow"><button class="btn" data-a="anonjoin">${JDRAFT.code ? "Join the group" : "Join"}</button><button class="btn ghost" data-a="jback">Back</button></div>
   ${msg}` + after;
  const gtop = GOOGLE_ON ? `<div class="gtop"><b>Sign in with Google</b><p>The easiest way to keep your name, groups and notes on every phone and computer. Your group sees only your first name and last initial.</p>${googleBtn("Continue with Google", "gsignin")}</div><div class="gor"><span>or join with just your name</span></div>` : "";
  const code = JDRAFT.code || INVITE || "";
  return `<div class="card"><h4>${INVITE ? "You're invited to a Bible study" : "Join your Bible study"}</h4>${gtop}${steps(1)}<p class="tip">Your first name and last initial appear on your notes, like “Jesse M.” No email or password needed.</p>
   <div class="frow"><input class="field" id="jfirst" autocomplete="given-name" maxlength="40" placeholder="First name" aria-label="First name" value="${esc(JDRAFT.first)}"><input class="field" id="jlast" maxlength="1" autocapitalize="characters" style="width:84px;text-align:center;text-transform:uppercase" placeholder="Initial" aria-label="Last initial" value="${esc(JDRAFT.last)}"></div>
   <div class="frow"><input class="field" id="jcode" maxlength="12" value="${esc(code)}" autocapitalize="characters" placeholder="Group code, e.g. WED-7KQ2XM" aria-label="Group code"></div>
   <div class="frow"><button class="btn" data-a="jnext">Next</button></div>
   ${INVITE ? "" : `<p class="tip" style="margin-top:10px">No code? Leave it blank, then start a group and invite others.</p>`}
   <p class="tip">${GOOGLE_ON ? "Joining with just your name keeps you signed in on this phone or computer only. You can save your account with Google later, in Group › Account." : "You stay signed in on this phone or computer. On a new device you'd join again as a new person, though your old notes stay with the group."}</p>
   ${msg}
   ${CFG.emailSignIn ? `<button class="more" data-a="emailmode">Sign in with email instead</button>` : ""}` + after;
}
function nameView() {
  const md = (ME && ME.user_metadata) || {}, parts = String(md.full_name || md.name || "").trim().split(/\s+/);
  let gf = String(md.given_name || parts[0] || "").slice(0, 40), gl = String(md.family_name || (parts.length > 1 ? parts[parts.length - 1] : "") || "").replace(/[^A-Za-z]/g, "").slice(0, 1).toUpperCase();
  if (NAMING && PROF) { gf = PROF.first_name || gf; gl = PROF.last_initial || gl;
    return `<div class="card"><h4>Change your name</h4><p class="tip">Your first name and last initial appear on your notes, like “Jesse M.”</p>
   <div class="frow"><input class="field" id="pfirst" autocomplete="given-name" maxlength="40" placeholder="First name" aria-label="First name" value="${esc(gf)}"><input class="field" id="plast" maxlength="1" style="width:76px;text-align:center;text-transform:uppercase" placeholder="M" aria-label="Last initial" value="${esc(gl)}"></div>
   <div class="frow"><button class="btn" data-a="saveprof">Save</button><button class="btn ghost" data-a="namecancel">Cancel</button></div></div>`; }
  return `<div class="card"><h4>${hasGoogle() ? "Signed in with Google" : "What should the group call you?"}</h4><p class="tip">${hasGoogle() ? "Check how your name will appear to your group. " : ""}Your first name and last initial appear on your notes, like “Jesse M.”${hasGoogle() ? " Your email is never shown." : ""}</p>${INVITE ? `<p class="tip">Next, you'll join the group with the code <b>${esc(INVITE)}</b>.</p>` : ""}
   <div class="frow"><input class="field" id="pfirst" autocomplete="given-name" maxlength="40" placeholder="First name" aria-label="First name" value="${esc(gf)}"><input class="field" id="plast" maxlength="1" style="width:76px;text-align:center;text-transform:uppercase" placeholder="M" aria-label="Last initial" value="${esc(gl)}"></div>
   ${privOn() && !PRIV.consent_version ? consentFieldsHTML(true, "p") : ""}
   <div class="frow"><button class="btn" data-a="saveprof">Continue</button><button class="btn ghost" data-a="signout">Sign out</button></div></div>`;
}

/* ---------- offline outbox ---------- */
const netErr = e => !e || /fetch|network|Failed to|Load failed|timeout/i.test(String(e.message || e));
/* send a reply; to = the reply it answers. If the database hasn't been updated for answers yet, send it as a plain reply */
async function sendReply(noteId, body, to) {
  if (to && !REPLYTO_OFF) {
    const { data, error } = await SB.from("replies").insert({ note_id: noteId, body, reply_to: to }).select().single();
    if (!error) return data;
    if (!/reply_to|schema cache|column/i.test(error.message || "")) throw error;
    REPLYTO_OFF = true; toast(isLeader() ? "Sent as a regular reply. To answer replies, run the latest schema.sql in Supabase." : "Sent as a regular reply. Your leader needs to finish an update before replies can be answered.");
  }
  const { data, error } = await SB.from("replies").insert({ note_id: noteId, body }).select().single(); if (error) throw error; return data;
}
async function flushOutbox() {
  if (!SB || !ME || !PROF || !(S.outbox || []).length || !navigator.onLine) return;
  const left = [];
  for (const o of S.outbox) {
    try {
      if (o.kind === "note") { const { data, error } = await SB.from("notes").insert(Object.assign({ ref: o.ref, body: o.body, group_id: o.group_id }, o.vend ? { vend: o.vend } : {}, o.nk ? { kind: o.nk } : {})).select().single(); if (error) throw error; NOTES[data.id] = data; }
      else if (o.kind === "reply") { const data = await sendReply(o.note_id, o.body, o.reply_to || null); REPLIES[data.id] = data; }
    } catch (e) { if (netErr(e)) left.push(o); else cloudMsg = "One note couldn't be sent: " + (e.message || "unknown error"); }
  }
  S.outbox = left; save(); refreshMine();
}
async function migrateLocal() {
  const loc = Object.values(S.notes || {});
  if (!loc.length || !canWrite()) return;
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
const inviteLink = (code, g) => { let u = location.origin + location.pathname + "?join=" + encodeURIComponent(code);
  if (g) { const wk = parsePassages(g.passage).map(pLabel).slice(0, 2).join(", "), by = ME && PROF && isLeader() ? fullName(PROF) : "";
    u += "&g=" + encodeURIComponent(g.name.slice(0, 60)) + (by ? "&by=" + encodeURIComponent(by) : "") + (wk ? "&wk=" + encodeURIComponent(wk) : ""); }
  return u.replace(/%20/g, "+"); };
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
    ${KEY_OFF ? "" : `<div class="frow"><input class="field" id="wkkey" maxlength="40" placeholder="Key verse (optional), e.g. Romans 12:12" value="${esc(g.passage_key ? keyLabel(g.passage_key) : "")}" aria-label="Key verse (optional)"></div>
    <p class="tip" style="margin:0">The key verse is shown on everyone’s Home. Leave it blank and Home shows the verse your group marks most.</p>`}
    <p class="tip" id="wkmsg" style="color:var(--acc);margin:0"></p>
    <div class="frow"><button class="btn" data-a="wkset">${g.passage ? "Save this week's reading" : "Set this week's reading"}</button>${g.passage ? `<button class="btn ghost" data-a="wkclear">Clear</button>` : ""}</div>`;
}
function wkEdRender() { const el = $("#wked"); if (!el) return; const n = $("#wknote", el), nv = n ? n.value : null, k = $("#wkkey", el), kv = k ? k.value : null; el.innerHTML = wkEdHTML(); if (nv != null) { const n2 = $("#wknote", el); if (n2) n2.value = nv; } if (kv != null) { const k2 = $("#wkkey", el); if (k2) k2.value = kv; } }
function wkAdd(p, quiet) { for (const k of String(p).split(",")) if (k && !WKDRAFT.includes(k) && WKDRAFT.length < PASSAGE_MAX) WKDRAFT.push(k); if (!quiet) { wkEdRender(); const i = $("#wkref"); if (i) { i.value = ""; i.focus(); } } }
function groupOv() {
  { const g0 = weekGroup(); const key = g0 ? g0.id + "|" + (g0.passage || "") : ""; if (key !== WKDRAFT_G) { WKDRAFT = g0 ? parsePassages(g0.passage).map(pKey) : []; WKDRAFT_G = key; } }
  if (!CLOUD_ON) { openOv(`<div class="dh"><h3>Bible study groups</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db"><p class="tip">Sharing notes needs a free Supabase project. The README explains the 10-minute setup. Until then, notes stay on this device.</p></div>`); return; }
  if (!ME || !PROF) { JOIN_OPEN = true; if (typeof showHome === "function" && HOME) showHome(false); if (!S.lay.side && !narrow()) { S.lay.side = true; S.side = true; save(); applyLook(); } S.tab = "mine"; save(); closeOv(); panel(); if (narrow()) openSheet(); return; }
  const g = GROUPS.find(x => x.id === GID);
  const members = MEMBERS.slice().sort((a, b) => (a.role === "leader" ? 0 : 1) - (b.role === "leader" ? 0 : 1) || (a.name || "").localeCompare(b.name || ""));
  const L = isLeader(), live = typeof lessonLive === "function" && lessonLive(), svc = g && callService(g.call_url);
  const startJoin = `<div class="gsub">Start a group</div><div class="frow"><input class="field" id="gname" placeholder="Group name, e.g. Wednesday Bible Study" maxlength="60" aria-label="Group name"><button class="btn${g ? " ghost" : ""}" data-a="gcreate">Start</button></div>
   <div class="gsub">Join with a code</div><div class="frow"><input class="field" id="gcode" placeholder="e.g. WED-7KQ2XM" autocapitalize="characters" maxlength="12" aria-label="Invite code"><button class="btn${g ? " ghost" : ""}" data-a="gjoin">Join</button></div>`;
  openOv(`<div class="dh"><h3>${g ? esc(g.name) : "Bible study groups"}</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db gset">
   ${g ? `${GROUPS.length > 1 ? `<div class="gswitch"><span class="tip" style="margin:0">Group</span><select class="field" id="gsel2" aria-label="Switch group">${GROUPS.map(x => `<option value="${esc(x.id)}" ${x.id === GID ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></div>` : ""}
     <div class="ginv"><div class="ginvt"><small>Invite code</small><span class="code">${esc(g.code)}</span></div><button class="btn" data-a="gcopy">Copy invite</button>${L ? `<button class="linkb" data-a="gnewcode" style="margin:0">New code</button>` : ""}
       <p class="tip">Text the invite to someone. The link fills in the code for them.</p></div>

     <section class="gs"><div class="lbl">This week</div>
       <div class="gsub">Reading</div>
       ${PASSAGE_OFF ? `<p class="tip" style="color:var(--acc)">${L ? "This needs one more setup step: in Supabase, open SQL Editor, paste the latest schema.sql and tap Run. Then reload Fellowscript." : "Your leader needs to finish an update before this works."}</p>`
       : L ? `<div id="wked">${wkEdHTML()}</div><p class="tip">Everyone sees it at the top of the app and on Home.</p>`
       : `<p class="tip">${g.passage ? `<b>${esc(passageLabel(g.passage))}</b>${g.passage_note ? " — " + esc(g.passage_note) : ""}` : "Your leader hasn't set one yet."}</p>`}
       <div class="gsub">Video call${L ? ` <button class="linkb" data-a="help" data-s="video">How to set this up</button>` : ""}</div>
       ${L ? `<div class="frow"><input class="field" id="callurl" placeholder="Paste a Zoom, Meet, Teams, Jitsi, Whereby, Webex or Daily link" value="${esc(g.call_url || "")}" aria-label="Video call link" autocapitalize="off" spellcheck="false" inputmode="url"><button class="btn${g.call_url ? " ghost" : ""}" data-a="callset">Save</button></div>
         <p class="tip">${svc ? `Using <b>${esc(svc.name)}</b>. ` : "Use whichever service your group already has. "}Everyone gets a join button at the top of the app.${svc && svc.inside ? " Daily calls open in a small window over the Bible." : ""}</p>${callPrivHTML(g)}`
       : `<p class="tip">${g.call_url ? `Tap <b>${esc(callLabel(g))}</b> at the top of the app to join.` : "Your leader hasn't set up a video call yet."}</p>`}
       <div class="gsub">Lessons</div>
       <div class="frow"><button class="btn ghost" data-a="lessons">${L ? "Prepare or teach a lesson" : "Open lessons"}</button>${live ? `<span class="tip" style="margin:0;align-self:center"><b>${esc(live.title)}</b> is live now</span>` : ""}</div>
     </section>

     <section class="gs"><div class="lbl">Members · ${members.length}</div>
     ${members.map(m => `<div class="hrow"><span class="av" style="--pc:${pcolor(m.id)}">${esc((m.name || "?").charAt(0))}</span><span style="flex:1">${esc(m.id === ME.id ? `${fullName(PROF)} (you)` : m.name || "Someone")}${m.role === "leader" ? ` <span class="grl">Leader</span>` : ""}${PEERS[m.id] ? ` <small class="online">● here now</small>` : ""}${pAbout(m.id) ? `<small class="mabout">${esc(pAbout(m.id))}</small>` : ""}${L && MINORS[m.id] ? `<br><button class="linkb" data-a="pmok" data-u="${esc(m.id)}" style="margin:2px 0 0">${MINORS[m.id].parent_ok_at ? "✓ parent's permission" : "Needs a parent's permission"}</button>` : ""}</span>${L && m.id !== ME.id ? `${MINORS[m.id] && m.role !== "leader" ? "" : `<button class="chip" data-a="grole" data-u="${esc(m.id)}" data-r="${m.role === "leader" ? "member" : "leader"}">${m.role === "leader" ? "Make member" : "Make leader"}</button>`}<button class="chip ledel" data-a="mremove" data-u="${esc(m.id)}">Remove</button>` : ""}</div>`).join("")}
     ${L ? reportsHTML() : ""}
     </section>

     <section class="gs"><div class="lbl">Highlights</div>
       <div class="set"><span>Show the group's highlights</span><button class="chip" data-a="tghl" aria-pressed="${!!S.showGhl}">${S.showGhl ? "On" : "Off"}</button></div>
       <div class="set"><span>Let the group see my highlights</span><button class="chip" data-a="tshl" aria-pressed="${!!S.shareHl}">${S.shareHl ? "On" : "Off"}</button></div>
     </section>

     <section class="gs"><div class="lbl">More</div>
       <details class="gdet"><summary>Keep a copy of my notes</summary><div class="gdb">
         <div class="frow" style="flex-wrap:wrap"><button class="chip" data-a="exp" data-f="txt">Download notes (.txt)</button><button class="chip" data-a="exp" data-f="json">Download everything (.json)</button><button class="chip" data-a="trash">Recently deleted</button></div>
         <div id="trash"></div></div></details>
       <details class="gdet"><summary>Start or join another group</summary><div class="gdb">${startJoin}</div></details>
     </section>` : `<p class="tip" style="margin-top:0">Share notes, replies and highlights with your Bible study, and see where everyone is reading.</p>${startJoin}`}

   <section class="gs"><div class="lbl">Account</div>${acctCardHTML()}${accountSaveHTML()}
     <div class="frow" style="flex-wrap:wrap">${g ? `<button class="chip" data-a="gleave">Leave ${esc(g.name)}</button>` : ""}<button class="chip" data-a="privacy">Privacy</button><button class="chip ledel" data-a="acctdel">Delete my account</button></div>
   </section>
   ${g && L ? `<details class="gdet danger"><summary>Delete this group</summary><div class="gdb">
     <p class="tip" style="margin:0 0 10px">This removes ${esc(g.name)} for everyone: its members list, shared notes, replies and reactions. Nobody loses their writing. Each person's notes and replies are copied back to them as private notes, labeled “${esc(g.name)}”. Shared highlights and markup become private. This can't be undone.</p>
     <div class="frow"><input class="field" id="gdelname" placeholder="Type ${esc(g.name)} to confirm" aria-label="Type the group name to confirm" autocomplete="off"><button class="btn bad" data-a="gdelete">Delete</button></div></div></details>` : ""}
   </div>`);
  const s2 = $("#gsel2", dlg); if (s2) s2.addEventListener("change", async e => { s2.disabled = true; await selectGroup(e.target.value); groupOv(); toast("Switched to " + groupName()); });
  if (L) callPrivCheck(g);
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
function privMsg(e) {
  if (!/row-level security|privacy notice/i.test(String((e && e.message) || "")) || canWrite()) return "";
  return waitingParent() ? "A parent or guardian needs to give permission first. Your group leader can record it." : "Agree to the privacy notice first";
}
async function cloudAction(a, d, t) {
  if (await obAction(a, d, t)) return true;
  if (await prAction(a, d, t)) return true;
  if (await stAction(a, d, t)) return true;
  if (typeof lessonAction === "function" && await lessonAction(a, d, t)) return true;
  const host = panelHost();
  const fail = (e, msg) => { toast(msg || privMsg(e) || (e && e.message) || "Something went wrong"); };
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
    case "jnext": {
      const f = (($("#jfirst", host) || {}).value || "").trim().replace(/\s+/g, " "), l = (($("#jlast", host) || {}).value || "").trim();
      const code = (($("#jcode", host) || {}).value || "").toUpperCase().replace(/\s+/g, "");
      if (!f) { toast("Enter your first name"); $("#jfirst", host).focus(); return true; }
      if (!/^[A-Za-z]$/.test(l)) { toast("Enter the first letter of your last name"); $("#jlast", host).focus(); return true; }
      if (code && !/^[A-Z]{1,3}-[A-Z0-9]{4,8}$/.test(code)) { toast("Codes look like WED-7KQ2XM"); $("#jcode", host).focus(); return true; }
      JDRAFT = { first: f.slice(0, 40), last: l.toUpperCase(), code }; JSTEP = 2; cloudMsg = ""; panel();
      setTimeout(() => $("#jbm", panelHost())?.focus(), 50); return true; }
    case "jback": JSTEP = 1; panel(); return true;
    case "jopen": JOIN_OPEN = true; panel(); setTimeout(() => $("#jfirst", panelHost())?.focus(), 50); return true;
    case "anonjoin": { const H = $(".objoin", dlg) ? dlg : host;
      if (!JDRAFT.first) { if (H === dlg) { OBJ_STEP = 1; joinInviteOv(); } else { JSTEP = 1; panel(); } return true; }
      const f = JDRAFT.first, l = JDRAFT.last, code = JDRAFT.code;
      const consent = readConsent(H, "j", true); if (consent.err) { toast(consent.err); ($("#" + consent.el, H) || {}).focus?.(); return true; }
      t.disabled = true; t.textContent = "Joining…"; cloudMsg = ""; JOINMSG = "";
      PENDING_JOIN = { first: f, last: l, code, consent }; INVITE = null; OB_JOINED = !!code;
      let opts;
      if (tsNeeded()) { const tk = await tsToken(); if (!tk) { PENDING_JOIN = null; OB_JOINED = false; t.disabled = false; t.textContent = H === dlg ? "Join the group" : "Join"; toast("Please finish the quick safety check, then tap Join"); return true; } opts = { options: { captchaToken: tk } }; }
      const { error } = await SB.auth.signInAnonymously(opts);
      if (error) {
        PENDING_JOIN = null; OB_JOINED = false; t.disabled = false; t.textContent = H === dlg ? "Join the group" : "Join";
        const msg = /disabled|not enabled|anonymous/i.test(error.message) ? "Joining isn't switched on yet. Whoever set up Fellowscript: in Supabase, turn on Authentication › Sign In / Providers › Allow anonymous sign-ins." : /rate|too many/i.test(error.message) ? "Too many people joined from this network in the last hour. Try again a little later." : error.message;
        const box = $("#jmsg", H); if (box) box.textContent = msg; else toast(msg); return true;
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
    case "profov": PDRAFT = null; profOv(); return true;
    case "pcol": if (PDRAFT && okCol(d.c)) { PDRAFT.color = d.c; const pr = $(".prof"); if (pr) { pr.style.setProperty("--pcol", d.c); const av = $(".hav", pr); if (av) av.style.background = d.c; } $$(".pcol").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.c === d.c))); } return true;
    case "profsave": { if (!PDRAFT) return true; const ab = $("#pabout"); if (ab) PDRAFT.about = ab.value.slice(0, 80);
      profSave({ color: PDRAFT.color, about: PDRAFT.about.trim() || null }).then(ok => { if (!ok) return; PDRAFT = null; closeOv(); toast("Profile saved"); renderAll(); }); return true; }
    case "editname": closeOv(); NAMING = true; S.tab = "mine"; panel(); if (narrow()) openSheet(); setTimeout(() => { const f = $("#pfirst"); if (f) f.focus(); }, 60); return true;
    case "namecancel": NAMING = false; panel(); return true;
    case "saveprof": {
      const f = (($("#pfirst", host) || {}).value || "").trim().replace(/\s+/g, " "), l = (($("#plast", host) || {}).value || "").trim();
      if (!f) { toast("Enter your first name"); $("#pfirst", host).focus(); return true; }
      if (!/^[A-Za-z]$/.test(l)) { toast("Enter the first letter of your last name"); $("#plast", host).focus(); return true; }
      const askC = privOn() && !PRIV.consent_version, consent = askC ? readConsent(host, "p", true) : null;
      if (consent && consent.err) { toast(consent.err); ($("#" + consent.el, host) || {}).focus?.(); return true; }
      const { data, error } = await SB.from("profiles").upsert({ id: ME.id, first_name: f.slice(0, 40), last_initial: l.toUpperCase() }).select().single();
      if (error) { fail(error); return true; }
      if (consent) { try { await giveConsent(consent); } catch (e) { fail(e); return true; } }
      const wasNaming = NAMING; NAMING = false;
      PROF = data; PNAMES[ME.id] = fullName(PROF); if (wasNaming) { renderAll(); toast("Name saved"); return true; }
      await afterProfile(authTok); renderAll(); await handleInvite(); return true;
    }
    case "nsave": {
      const ta = $("#ntext", host), body = (ta && ta.value || "").trim(); if (!body) { ta && ta.focus(); return true; }
      if (!CLOUD_ON || !ME || !PROF || !canWrite()) return false;
      const ck = $("#nshare", host), toGroup = (ck ? ck.checked : ($("#nvis", host) || {}).value === "g") && GID; if (GID) S.lastVis = toGroup ? "g" : "me"; save();
      const editId = ta.dataset.edit;
      if (editId) {
        const was = NOTES[editId], want = toGroup ? GID : null, upd = { body };
        const visChange = was && GID && (was.group_id || null) !== want && (!was.group_id || was.group_id === GID);
        if (visChange) upd.group_id = want;
        const { data, error } = await SB.from("notes").update(upd).eq("id", editId).select().single();
        if (error) { fail(error); return true; } NOTES[data.id] = data;
        if (visChange && (data.group_id || null) !== want) toast("Note updated. To change who can see saved notes, run the latest schema.sql in Supabase.");
        else { if (visChange && !data.group_id && typeof inkSend === "function") inkSend({ k: "nvis", id: data.id, g: null }); toast(visChange ? (data.group_id ? "Note updated and shared with " + groupName() : "Note updated. Now only you can see it") : "Note updated"); }
      } else {
        const whole = S.mscope === "chapter", rg = !whole && nrangeOn(S.b, S.c, S.v || 1) ? NRANGE : null;
        const row = { ref: `${S.b}.${S.c}.${whole ? 0 : rg ? rg.v1 : S.v || 1}`, body: body.slice(0, 4000), group_id: toGroup ? GID : null };
        if (S.nkind === "q") row.kind = "q";
        if (rg && rg.v2 > rg.v1) row.vend = rg.v2;
        try {
          let { data, error } = await SB.from("notes").insert(row).select().single();
          if (error && row.vend && /vend/i.test(error.message || "")) { const r2 = { ...row, body: `(${S.c}:${rg.v1}–${rg.v2}) ${row.body}`.slice(0, 4000) }; delete r2.vend; ({ data, error } = await SB.from("notes").insert(r2).select().single()); if (!error) toast("Saved. To link notes to several verses, run the latest schema.sql in Supabase."); }
          if (error && row.kind && /kind|schema cache|column/i.test(error.message || "")) { const r3 = { ...row }; delete r3.kind; ({ data, error } = await SB.from("notes").insert(r3).select().single()); if (!error) { NOTES[data.id] = data; NRANGE = null; toast("Saved as a note. To save questions, run the latest schema.sql in Supabase."); if (typeof ndraftClear === "function") ndraftClear(ta); markNotes(); panel(); return true; } }
          if (error) throw error; NOTES[data.id] = data; NRANGE = null; toast(row.kind ? (toGroup ? "Question sent to " + groupName() : "Question saved") : toGroup ? "Shared with " + groupName() : "Note saved"); }
        catch (e) { if (netErr(e)) { (S.outbox = S.outbox || []).push({ id: "o" + Date.now(), ...row, nk: row.kind || null, kind: "note", at: Date.now() });  save(); toast("Saved — it will send when you're back online"); } else { fail(e); return true; } }
      }
      if (typeof ndraftClear === "function") ndraftClear(ta);
      markNotes(); panel(); return true;
    }
    case "nvis": {   /* v3.13: share a saved note with the group, or make it private */
      if (!CLOUD_ON || !ME || !GID) return false;
      const n = NOTES[d.id]; if (!n || n.author !== ME.id) return true;
      const want = n.group_id ? null : GID;
      const { data, error } = await SB.from("notes").update({ group_id: want }).eq("id", n.id).select().single();
      if (error) { fail(error); return true; }
      NOTES[data.id] = data;
      if ((data.group_id || null) !== want) { toast("To change who can see saved notes, run the latest schema.sql in Supabase."); return true; }
      if (!want && typeof inkSend === "function") inkSend({ k: "nvis", id: data.id, g: null });
      toast(want ? "Shared with " + groupName() : "Now only you can see this note");
      refreshMine(); markNotes(); panel(); return true;
    }
    case "nedit": {
      if (!CLOUD_ON || !ME || !PROF) return false;
      const n = NOTES[d.id]; if (!n) return true;
      const ta = $("#ntext", host);
      if (!ta) { const [b, c, v] = n.ref.split(".").map(Number); S.mscope = v ? "verse" : "chapter"; save(); go(b, c, v || 1); setTimeout(() => { const x = $(`[data-a=nedit][data-id="${d.id}"]`, panelHost()); if (x) x.click(); }, 200); return true; }
      ta.value = n.body; ta.dataset.edit = d.id; const ck = $("#nshare", host); if (ck) { ck.checked = !!n.group_id; ck.disabled = !!(n.group_id && n.group_id !== GID); } if (typeof ndraftKeep === "function") ndraftKeep(ta); if (ta.closest(".ncomp")) ta.closest(".ncomp").classList.add("on");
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
    case "nmenu": case "rxpick": {
      const m = t.nextElementSibling; if (!m) return true; const open = m.hidden; closeMenus(m); m.hidden = !open; t.setAttribute("aria-expanded", String(open));
      if (open && a === "nmenu") { const f = m.querySelector("button"); if (f) f.focus(); }
      return true;
    }
    case "rreply": OPEN.add(d.id); RTO[d.id] = d.rid; panel(); setTimeout(() => { const x = $(`.rtext[data-id="${d.id}"]`, panelHost()); if (x) x.focus(); }, 30); return true;
    case "rtoclear": delete RTO[d.id]; panel(); setTimeout(() => { const x = $(`.rtext[data-id="${d.id}"]`, panelHost()); if (x) x.focus(); }, 30); return true;
    case "rtoggle": delete RTO[d.id]; if (OPEN.has(d.id)) OPEN.delete(d.id); else OPEN.add(d.id); panel(); setTimeout(() => { const x = $(`.rtext[data-id="${d.id}"]`, panelHost()); if (x) x.focus(); }, 30); return true;
    case "rsend": {
      const ta = $(`.rtext[data-id="${d.id}"]`, host), body = (ta && ta.value || "").trim(); if (!body) { ta && ta.focus(); return true; }
      const to = RTO[d.id] && REPLIES[RTO[d.id]] ? RTO[d.id] : null;
      try { const data = await sendReply(d.id, body.slice(0, 2000), to); REPLIES[data.id] = data; }
      catch (e) { if (netErr(e)) { (S.outbox = S.outbox || []).push({ kind: "reply", note_id: d.id, body, reply_to: to, at: Date.now() }); save(); toast("Saved — it will send when you're back online"); } else { fail(e); return true; } }
      OPEN.delete(d.id); delete RTO[d.id]; pendingRefresh = false; panel(); return true;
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
      obState(data.id).made = Date.now(); save();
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
    case "gcopy": { const g = GROUPS.find(x => x.id === GID); copy(obInviteMsg(g), "Invite copied. Paste it in a text or email."); return true; }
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
        else { const [l, st, x] = r.target.split("|"), f = ansFind(l, st, x), au = f ? f.author : x; res = await SB.from("lesson_answers").delete().match({ lesson_id: l, step_id: st, author: au }); if (!res.error && LANS[`${l}|${st}`]) delete LANS[`${l}|${st}`][au]; }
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
    case "consentsave": {
      const first = !PRIV.consent_version, c = readConsent(host, "c", first);
      if (c.err) { toast(c.err); ($("#" + c.el, host) || {}).focus?.(); return true; }
      t.disabled = true; try { await giveConsent(c); } catch (e) { t.disabled = false; fail(e); return true; }
      await migrateLocal(); renderAll(); toast(waitingParent() ? "Thanks. Next, a parent or guardian needs to say yes." : "Thanks"); return true; }
    case "pmok": parentOv(d.u); return true;
    case "pmset": case "pmoff": {
      const note = a === "pmset" ? (($("#pmnote") || {}).value || "").trim() : null;
      if (a === "pmset" && note.length < 3) { toast("Say how the parent gave permission and where the form is kept"); $("#pmnote")?.focus(); return true; }
      const { error } = await SB.rpc("set_parent_ok", { g: GID, member: d.u, ok: a === "pmset", note });
      if (error) { fail(error); return true; }
      await loadMinors(); closeOv(); groupOv(); toast(a === "pmset" ? `Recorded. ${nameOf(d.u)} can now save and share.` : "Permission removed"); return true; }
    case "pmdel": {
      if ((($("#pmdelc") || {}).value || "").trim().toUpperCase() !== "DELETE") { toast("Type DELETE to confirm"); return true; }
      const who = nameOf(d.u); t.disabled = true;
      const { error } = await SB.rpc("delete_child_account", { g: GID, member: d.u }); t.disabled = false;
      if (error) { fail(error); return true; }
      MEMBERS = MEMBERS.filter(m => m.id !== d.u); delete MINORS[d.u]; closeOv(); groupOv(); toast(`${who}'s account and everything they wrote were deleted.`); return true; }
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
      if (url && !callService(url)) { toast("Paste a meeting link from Zoom, Google Meet, Teams, Jitsi, Whereby, Webex or Daily"); return true; }
      const { data, error } = await SB.from("groups").update({ call_url: url }).eq("id", GID).select().single();
      if (error) { if (url && !(callService(url) || {}).inside && /call|check|constraint/i.test(error.message || "")) { toast("Run the latest schema.sql in Supabase to use Zoom, Meet and other links"); return true; } fail(error); return true; }
      weekGroup().call_url = data.call_url || null; renderWeek(); groupOv(); toast(url ? "Video call link saved" : "Video call removed"); return true;
    }
    case "wkgo": { const x = parsePassages((weekGroup() || {}).passage)[+d.i || 0]; if (x) { if (HOME && typeof showHome === "function") showHome(false); go(x.b, x.c, x.v || 0); } return true; }
    case "wkhere": wkAdd(`${S.b}.${S.c}`); return true;
    case "wkadd": { const i = $("#wkref", dlg), p = passageFromText(i && i.value); if (!p) { toast("Type a passage like John 3, John 3:1-21 or Psalm 23; Romans 8"); i && i.focus(); return true; } wkAdd(p); return true; }
    case "wkrm": { WKDRAFT.splice(+d.i, 1); wkEdRender(); return true; }
    case "wkup": { const i = +d.i; if (i > 0) { [WKDRAFT[i - 1], WKDRAFT[i]] = [WKDRAFT[i], WKDRAFT[i - 1]]; wkEdRender(); } return true; }
    case "wkset": case "wkclear": {
      let passage = null, note = null, key = null;
      if (a === "wkset") {
        const i = $("#wkref", dlg), typed = i && i.value.trim();
        if (typed) { const p = passageFromText(typed); if (!p) { toast("Type a passage like John 3, John 3:1-21 or Psalm 23; Romans 8"); i.focus(); return true; } wkAdd(p, true); }
        if (!WKDRAFT.length) { toast("Add at least one passage"); i && i.focus(); return true; }
        passage = WKDRAFT.slice(0, PASSAGE_MAX).join(","); note = (($("#wknote", dlg) || {}).value || "").trim().slice(0, 200) || null;
        const kt = (($("#wkkey", dlg) || {}).value || "").trim();
        if (kt) { key = keyFromText(kt, passage); if (!key) { toast("The key verse needs to be one verse (or a few) inside this week’s reading, like " + keyLabel(keyExample(passage))); const ki = $("#wkkey", dlg); ki && ki.focus(); return true; } }
      }
      const upd = { passage, passage_note: note }; if (!KEY_OFF) upd.passage_key = key;
      let { data, error } = await SB.from("groups").update(upd).eq("id", GID).select().single();
      if (error && /passage_key/i.test(error.message || "")) { KEY_OFF = true; delete upd.passage_key; ({ data, error } = await SB.from("groups").update(upd).eq("id", GID).select().single()); if (!error && key) toast("Saved. To show a key verse, run the latest schema.sql in Supabase."); }
      if (error) {
        if (passage && passage.includes(",") && /passage|check|constraint/i.test(error.message || "")) { const m = $("#wkmsg", dlg); if (m) m.innerHTML = `To save more than one passage, finish a quick update: in Supabase, open <b>SQL Editor</b>, paste the latest <b>schema.sql</b> and tap <b>Run</b>. Then try again.`; else toast("Run the latest schema.sql in Supabase to save more than one passage"); return true; }
        fail(error); return true; }
      const g = weekGroup(); Object.assign(g, { passage: data.passage || null, passage_note: data.passage_note || "", passage_set_at: data.passage_set_at || null, passage_key: data.passage_key || null });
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
const LKINDS = { point: ["Teaching point", '<path d="M4 6h16M4 12h10M4 18h13"/>'], q: ["Question", '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 015 .8c0 1.8-2.5 2.2-2.5 3.7M12 17.2v.1"/>'], ref: ["Cross-reference", '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>'], img: ["Picture", '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M20.5 16l-5-5-8 8"/>'], vid: ["Video", '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10.5l5-3v9l-5-3z"/>'], ms: ["Manuscript study", '<rect x="5" y="3.5" width="14" height="17" rx="1.5"/><path d="M8.5 8h7M8.5 11.5h7M8.5 15h4.5"/>'], pray: ["Prayer & application", '<path d="M4 6.5A2.5 2.5 0 016.5 4h11A2.5 2.5 0 0120 6.5v8a2.5 2.5 0 01-2.5 2.5H11l-4.5 3.5V17A2.5 2.5 0 014 14.5z"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01" stroke-width="2.6"/>'] };
const LSV = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const lIcon = k => LSV((LKINDS[k] || LKINDS.point)[1]);
const lessonLive = () => Object.values(LESSONS).filter(l => l.status === "live").sort((a, b) => String(b.taught_at || "").localeCompare(String(a.taught_at || "")))[0] || null;
const lessonActive = () => !!(GID && (lessonLive() || (LEDIT && LESSONS[LEDIT]) || (LREV && LESSONS[LREV.id])));
const lRef = r => { const p = String(r || "").split(".").map(Number); return p.length === 3 && B[p[0]] ? p : null; };
const lRefLabel = r => { const p = lRef(r); return p ? refLabel(p[0], p[1], p[2]) : ""; };
const lTime = n => { n = +n || 0; const h = Math.floor(n / 3600), m = Math.floor(n % 3600 / 60), s2 = n % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s2).padStart(2, "0"); };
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
    await loadHiddenAnswers();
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
// Members get answers whose writer is hidden from hidden_answers(), with a random "handle" in place of the writer.
async function loadHiddenAnswers() {
  if (!GID || LESSON_OFF || isLeader()) return;
  try {
    const { data, error } = await SB.rpc("hidden_answers", { g: GID }); if (error) return;
    const gone = new Set((data || []).map(a => a.handle));
    for (const [k, byWho] of Object.entries(LANS)) {
      const [lid, sid] = k.split("|"), st = LESSONS[lid] && LESSONS[lid].steps.find(x => x.id === sid);
      for (const [who, a] of Object.entries(byWho)) if (a.hidden || gone.has(a.handle) || (st && st.anon && !(ME && who === ME.id))) delete byWho[who];
    }
    for (const a of data || []) if (LESSONS[a.lesson_id]) (LANS[lAnsKey(a.lesson_id, a.step_id)] ||= {})[a.author] = { ...a, hidden: true };
  } catch (e) {}
}
const ansFind = (l, st, who) => Object.values(LANS[lAnsKey(l, st)] || {}).find(a => a.author === who || a.handle === who);
function onAnswerEvent(p) {
  if (p.eventType === "DELETE") {
    const o = p.old || {};   // with the latest schema only the handle comes through
    for (const [k, byWho] of Object.entries(LANS)) for (const [who, a] of Object.entries(byWho))
      if ((o.handle && a.handle === o.handle) || (o.author && who === o.author && o.lesson_id && k === lAnsKey(o.lesson_id, o.step_id))) delete byWho[who];
    lessonRefresh(true); return;
  }
  const r = p.new; if (!r || !r.lesson_id) return;
  (LANS[lAnsKey(r.lesson_id, r.step_id)] ||= {})[r.author] = r;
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
  tvPush();
  if (typeof homeRefresh === "function") homeRefresh(); if (typeof renderCallCard === "function") renderCallCard();
  if (typeof applyLessonPins === "function") applyLessonPins();
  renderLessonBar();
  if (LPRES) renderPresenter();
  if (answersOnly) { const v = lessonView(); if (v && v.l.steps[v.i]) $$(".lans").forEach(el => { const ae = document.activeElement; if (!(ae && ae.tagName === "TEXTAREA" && el.contains(ae))) el.outerHTML = lAnswersHTML(v.l, v.l.steps[v.i], v.mode); }); $$(".lcons .lhere").forEach(el => { el.textContent = lHere().length + " here"; }); lHlFill(); return; }
  const ae = document.activeElement; if (ae && ae.closest && ae.closest("[data-lf]")) return;   // don't redraw under someone typing
  if (typeof panel === "function" && cur) lKeepScroll(panel);
}
/* v3.8.1: redrawing the panel (Highlight, Blank, TV, next step from the group) keeps your place */
function lScrollers() {
  const out = [];
  for (const root of [$("#side"), $("#sheetc"), $(".sidecol")]) if (root) {
    for (const e of [root, ...root.querySelectorAll("*")]) if (e.scrollTop > 0 && !out.some(o => o.el === e)) out.push({ el: e, key: e.id ? "#" + e.id : (e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).join(".") : e.tagName), top: e.scrollTop });
  }
  return out;
}
/* when Highlight turns on, make sure its word picker is on screen (but don't move if it already is) */
function lShowHlBox(n = 0) {
  const b = $(".lhlbox"); if (!b) { if (n < 10) setTimeout(() => lShowHlBox(n + 1), 60); return; }
  requestAnimationFrame(() => { const r = b.getBoundingClientRect(), bar = $(".lctl"), bottom = bar ? bar.getBoundingClientRect().top : innerHeight; if (r.top < 60 || r.top > bottom - 80) { b.style.scrollMarginTop = "70px"; b.scrollIntoView({ block: "start", behavior: "smooth" }); } });
}
function lKeepScroll(fn) {
  const snap = lScrollers(), focusA = document.activeElement && document.activeElement.closest && document.activeElement.closest(".lctl [data-a]") ? document.activeElement.dataset.a : "";
  const put = () => snap.forEach(o => { let e = o.el.isConnected ? o.el : null; if (!e) { try { e = document.querySelector(o.key); } catch (x) {} } if (e) e.scrollTop = o.top; });
  const lock = snap.map(o => { const e = o.el; if (!e.isConnected) return null; const h = e.scrollHeight; const c = e.firstElementChild; if (c) { c.style.minHeight = h + "px"; } return c; });
  let r; try { r = fn(); } catch (e) { r = null; }
  put();
  Promise.resolve(r).finally(() => { lock.forEach(c => c && (c.style.minHeight = "")); put(); requestAnimationFrame(() => { put(); if (focusA) { const b = $(`.lctl [data-a="${focusA}"]`); if (b) try { b.focus({ preventScroll: true }); } catch (e) {} } }); });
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
/* ---------- v3: teaching console, TV, library, recap ---------- */
let LMETA_OFF = false, LANON_OFF = false, LANON_PREF = false, LLIB = { tab: "all", q: "" };
const lDraft = () => Object.values(LESSONS).filter(l => l.status === "draft").sort((x, y) => String(y.updated_at || "").localeCompare(String(x.updated_at || "")))[0] || null;
const lMeta = l => (l && l.meta && typeof l.meta === "object" && !Array.isArray(l.meta)) ? l.meta : {};
const lHere = () => Object.keys(PEERS || {}).filter(u => !ME || u !== ME.id);
const lCame = l => [...new Set([...(lMeta(l).came || []), ...lHere(), ...(ME ? [ME.id] : [])])].slice(0, 300);
const lShown = (l, s) => { const t = (lMeta(l).tv || {})[s.id]; return t === "all" ? "all" : Array.isArray(t) ? t : []; };
const lMins = l => { const m = lMeta(l), a = Date.parse(m.started_at || l.taught_at || ""), b = m.ended_at ? Date.parse(m.ended_at) : Date.now(); return a ? Math.max(0, Math.round((b - a) / 60000)) : 0; };
const lOpenUntil = l => { const u = lMeta(l).open_until; return u ? Date.parse(u) : 0; };
const lClosed = l => l.status === "done" && lOpenUntil(l) && lOpenUntil(l) < Date.now();
const lAnsList = (l, s) => Object.values(LANS[lAnsKey(l.id, s.id)] || {}).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
const lNameHidden = (s, a) => !isLeader() && (s.anon || a.anon) && !(ME && a.author === ME.id);
const LIC = {
  chk: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  clk: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  tv: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 20h8"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="11" width="13" height="9" rx="2"/><path d="M8.5 11V8a3.5 3.5 0 017 0v3"/></svg>',
  chev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l16-8-6 16-2.5-6.5z"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>',
  dup: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/></svg>',
  grp: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/><circle cx="17" cy="9.5" r="2.5"/><path d="M16 14.6c2.2.1 3.8 1.5 4.5 4.4"/></svg>',
  eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></svg>',
  edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
  doc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4M8.5 12h7M8.5 15.5h5"/></svg>',
};
/* save the lesson's meta (who came, answers on the TV, times). Older databases without the column keep working. */
async function lSaveMeta(l, patch, extra) {
  l.meta = { ...lMeta(l), ...patch };
  const row = { ...(extra || {}) }; if (!LMETA_OFF) row.meta = l.meta;
  if (!Object.keys(row).length) return false;
  let { error } = await SB.from("lessons").update(row).eq("id", l.id);
  if (error && row.meta && /meta/i.test(error.message || "")) { LMETA_OFF = true; delete row.meta; if (Object.keys(row).length) ({ error } = await SB.from("lessons").update(row).eq("id", l.id)); else error = null; }
  if (error) { toast(error.message); return false; }
  return true;
}
function lConsoleHTML(l, i) {
  const s = l.steps[i], n = l.steps.length, nx = l.steps[i + 1], here = lHere();
  const strip = `<div class="lstrip" role="group" aria-label="Lesson steps">${l.steps.map((x, k) => `${k ? `<i class="${k <= i ? "d" : ""}"></i>` : ""}<button class="lsn${k < i ? " d" : k === i ? " on" : ""}" data-a="lpin" data-i="${k}" aria-label="Go to step ${k + 1}: ${esc(x.title || LKINDS[x.kind][0])}"${k === i ? ' aria-current="step"' : ""}>${k < i ? LIC.chk : k + 1}</button>`).join("")}</div>`;
  const priv = LPRIV[l.id] && LPRIV[l.id][s.id] ? `<div class="lpriv2">${LIC.lock}<span><b>Only you see this:</b> ${esc(LPRIV[l.id][s.id])}</span></div>` : "";
  const tag = `<div class="ltagrow"><span class="ltag">${lIcon(s.kind)}${esc(LKINDS[s.kind][0])}</span>${s.ref ? `<button class="lref" data-a="lgo" data-r="${esc(s.ref)}">${esc(lRefLabel(s.ref))}</button>` : ""}</div>`;
  return `<header class="wh lch"><span class="llive"><i></i>Teaching live</span><span class="ltime">${LIC.clk}${lMins(l)} min</span><span class="sp"></span><span class="lhere">${here.length} here</span></header>
  <div class="wb lbody lcons"><div class="lct">${esc(l.title)}</div>${strip}<div class="lsub"><span>Step ${i + 1} of ${n}</span><span>Tap a step to jump to it</span></div>${typeof lGroupQsHTML === "function" ? lGroupQsHTML(l) : ""}
  ${tag}<h4 class="lttl">${esc(s.title || LKINDS[s.kind][0])}</h4>${lBodyHTML(s, l)}${priv}${lCollects(s) ? lLeadAnswersHTML(l, s) : ""}${s.kind === "ms" ? lLeadAnswersHTML(l, lMsStep(s, lMsPh(l, s))) : ""}
  ${nx ? `<button class="lnext" data-a="lstep" data-d="1"><span>Up next</span><b>${esc(nx.title || LKINDS[nx.kind][0])}${nx.ref ? ` · ${esc(lRefLabel(nx.ref))}` : ""}</b>${LIC.chev}</button>` : `<div class="lnext last"><span>Last step</span><b>End the lesson when you’re ready</b></div>`}
  ${lToolsHTML(l, s)}
  <div class="lfoot">${narrow() ? "" : `<span class="lkeys">← → keys work too</span>`}<span class="sp"></span>${nx ? `<button class="lfb lendx" data-a="lend">End lesson</button>` : ""}</div></div>
  ${lPinBar(l, s, i, nx)}`;
}
/* v3.8: the leader's main controls stay pinned to the bottom */
function lPinBar(l, s, i, nx) {
  const tv = TVC && TVC.ok, hasText = !!(s && (s.ref || (s.kind === "ref" && s.target)));
  const pb = (a, ic, t, on, dis, lab) => `<button class="lpb${on ? " on" : ""}" data-a="${a}" aria-pressed="${!!on}" aria-label="${lab || t}"${dis ? " disabled" : ""}>${ic}<span>${t}</span></button>`;
  const backOk = i || ((tv || LPRES) && !LTV.cover);
  return `<div class="lctl" role="toolbar" aria-label="Lesson controls">
    <button class="lpb" data-a="lstep" data-d="-1" aria-label="Back"${backOk ? "" : " disabled"}>${LIC.back}<span>Back</span></button>
    ${tv ? `<span class="lpb on lpst${TVC.lost ? " lost" : ""}" role="status">${LIC.tv}<span>${TVC.lost ? "Lost" : "On TV"}</span></span>` : pb("ltv", LIC.tv, "TV", false, false, "Show on a TV")}
    ${pb("ltvblank", LTI.blank, "Blank", LTV.blank, false, "Blank the TV")}
    ${pb("lhl", LTI.hl, "Highlight", LHL, !hasText, "Highlight words on the TV")}
    ${nx ? `<button class="lpnx" data-a="lstep" data-d="1"><span class="k">Next</span><b>${esc(nx.title || LKINDS[nx.kind][0])}</b>${LIC.chev}</button>` : `<button class="lpnx end" data-a="lend"><b>End lesson</b></button>`}
  </div>`;
}
function lLeadAnswersHTML(l, s) {
  const all = lAnsList(l, s), shown = lShown(l, s), allOn = shown === "all", total = Math.max(lHere().length, all.length);
  if (lMode(s) !== "text") return `<div class="lans lansl"><div class="lahd"><b>${lMode(s) === "poll" ? "Votes" : "Words"}</b><span>${all.length}${total ? " of " + total : ""}</span><span class="sp"></span><span class="tip" style="margin:0">On the TV as they come in · no names</span></div>${lAggHTML(l, s)}</div>`;
  const spot = (lMeta(l).spot || {})[s.id], pray = s.kind === "pray";
  return `<div class="lans lansl"><div class="lahd"><b>${pray ? "Prayer requests" : "Answers"}</b><span>${all.length}${total && !pray ? " of " + total : ""}</span><span class="sp"></span><button class="lswb" data-a="lshowall" data-l="${l.id}" data-s="${esc(s.id)}" aria-pressed="${allOn}"><span class="swt" aria-hidden="true"></span>Show all on TV</button></div>
   ${all.map(a => { const on = allOn || shown.includes(a.author); return `<div class="lan2${on ? " on" : ""}">${av(a.author)}<div class="lanb"><b>${esc(nameOf(a.author))}${a.anon ? ` <span class="lhid">name hidden from group</span>` : ""}</b><p>${esc(a.body)}</p></div><span class="lanbt">${pray ? "" : `<button class="ltv lsp${spot === a.author ? " on" : ""}" data-a="lspot" data-l="${l.id}" data-s="${esc(s.id)}" data-u="${esc(a.author)}" aria-pressed="${spot === a.author}" aria-label="${spot === a.author ? "Take out of the spotlight" : "Put in the spotlight on the TV"}">${LTI.star}${spot === a.author ? "Spotlight" : ""}</button>`}<button class="ltv" data-a="lshow" data-l="${l.id}" data-s="${esc(s.id)}" data-u="${esc(a.author)}" aria-pressed="${on}" aria-label="${on ? "Take off the TV" : "Show on the TV"}">${LIC.tv}${on ? "On TV" : "Show"}</button></span></div>`; }).join("") || `<p class="tip" style="margin:4px 0 0">${pray ? "Prayer requests" : "Answers"} will appear here as people send them.</p>`}</div>`;
}
function lAggHTML(l, s) {
  if (lMode(s) === "poll") { const o = lPoll(l, s), tot = o.reduce((a, x) => a + x[1], 0); return `<div class="lagg">${o.map(([x, c]) => `<div class="lbarx"><span>${esc(x)}</span><i><b style="width:${tot ? Math.round(c / tot * 100) : 0}%"></b></i><em>${c}</em></div>`).join("")}</div>`; }
  const w = lCloud(l, s).sort((a, b) => b[1] - a[1]); return w.length ? `<div class="lagg lwc">${w.map(([x, c]) => `<span>${esc(x)}${c > 1 ? ` <em>×${c}</em>` : ""}</span>`).join("")}</div>` : `<p class="tip" style="margin:4px 0 0">No words yet.</p>`;
}
function lAnswersHTML(l, s, mode) {
  if (isLeader() && mode === "live" && l.status === "live") return lLeadAnswersHTML(l, s);
  const all = lAnsList(l, s), mine = ME && (LANS[lAnsKey(l.id, s.id)] || {})[ME.id];
  const can = l.status !== "draft" && mode !== "preview" && !lClosed(l);
  const reveal = isLeader() || !!mine || l.status === "done" || mode === "preview";
  const md = lMode(s);
  if (md !== "text") {
    const box = !can ? "" : md === "poll" ? `<input type="hidden" class="lansin"><div class="lpoll">${lOpts(s).map(o => `<button class="lpo${mine && mine.body === o ? " on" : ""}" data-a="lpick" data-l="${l.id}" data-s="${esc(s.id)}" data-o="${esc(o)}" aria-pressed="${!!(mine && mine.body === o)}">${esc(o)}</button>`).join("")}</div>`
      : `<div class="lansf2"><div class="lwrow"><input class="field lansin" maxlength="30" placeholder="${mine ? "Change your word…" : "One word or a short phrase"}" aria-label="Your word" value="${mine ? esc(mine.body) : ""}"><button class="btn" data-a="lanswer" data-l="${l.id}" data-s="${esc(s.id)}">${LIC.send}${mine ? "Update" : "Send"}</button></div>${s.ref ? `<div class="lwtap" data-lw="${esc(s.ref)}" data-to="${+s.to || 0}"></div>` : ""}</div>`;
    return `<div class="lans">${box}<div class="lbl">${md === "poll" ? "Votes" : "Words"} · ${all.length} · no names shown</div>${reveal ? lAggHTML(l, s) : `<p class="tip lwait">You’ll see the results after you ${md === "poll" ? "vote" : "send yours"}.</p>`}</div>`;
  }
  const row = a => `<div class="lan">${lNameHidden(s, a) ? "" : `<b>${esc(nameOf(a.author))}</b>${lBadge(a.author)} `}${esc(a.body)}${ME && a.author !== ME.id && !isLeader() ? `<button class="lrep" data-a="report" data-k="answer" data-id="${esc(a.lesson_id + "|" + a.step_id + "|" + a.author)}" aria-label="Report this answer">Report</button>` : ""}${isLeader() && ME && a.author !== ME.id ? `<button class="lrep" data-a="ansdel" data-id="${esc(a.lesson_id + "|" + a.step_id + "|" + a.author)}" aria-label="Remove this answer">Remove</button>` : ""}</div>`;
  const anonSw = s.anon ? `<span class="lanonx">Names are hidden for this question</span>` : LANON_OFF ? "" : `<button class="lswb" data-a="lanon" aria-pressed="${mine ? !!mine.anon : LANON_PREF}"><span class="swt" aria-hidden="true"></span>Hide my name from the group</button>`;
  const box = can ? `<div class="lansf2"><textarea class="field lansin" rows="3" maxlength="1000" placeholder="${s.kind === "pray" ? (mine ? "Change your prayer request…" : "A prayer request…") : mine ? "Change your answer…" : "Your answer…"}" aria-label="${s.kind === "pray" ? "Your prayer request" : "Your answer"}">${mine ? esc(mine.body) : ""}</textarea><div class="lansr">${anonSw}<span class="sp"></span><button class="btn" data-a="lanswer" data-l="${l.id}" data-s="${esc(s.id)}">${LIC.send}${mine ? "Update" : "Send"}</button></div></div>` : lClosed(l) ? `<p class="tip">Answers closed on ${esc(new Date(lOpenUntil(l)).toLocaleDateString())}.</p>` : "";
  return `<div class="lans">${box}<div class="lbl">Answers · ${all.length}${s.anon ? " · names hidden" : ""}</div>
   ${reveal ? (all.map(row).join("") || `<p class="tip" style="margin:4px 0 0">No answers yet.</p>`) : `<p class="tip lwait">You’ll see everyone’s answers after you send yours.</p>`}</div>`;
}
/* ---------- QR code for the TV ---------- */
function qrSVG(text) { try { const q = qrcode(0, "M"); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (e) { return ""; } }
/* ---------- library ---------- */
function lLine(l) {
  const ans = l.steps.reduce((k, s) => k + Object.keys(LANS[lAnsKey(l.id, s.id)] || {}).length, 0), came = (lMeta(l).came || []).length;
  if (l.status === "done") return [l.taught_at ? "Taught " + new Date(l.taught_at).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) : "Taught", came ? `${came} came` : "", `${l.steps.length} step${l.steps.length === 1 ? "" : "s"}`, ans ? `${ans} answer${ans === 1 ? "" : "s"}` : "", lMeta(l).rec && lMeta(l).rec.url ? "recording" : ""].filter(Boolean).join(" · ");
  if (l.status === "live") return `Live now · step ${l.at + 1} of ${l.steps.length}`;
  return `${l.steps.length} step${l.steps.length === 1 ? "" : "s"} · edited ${ago(Date.parse(l.updated_at || l.created_at || "") || Date.now())}`;
}
function lessonListHTML() {
  if (LLIB.tab === "ready") return stGridHTML();
  const lead = isLeader(), q = LLIB.q.trim().toLowerCase();
  let all = Object.values(LESSONS).sort((a, b) => (a.status === "live" ? -1 : 0) - (b.status === "live" ? -1 : 0) || String(b.taught_at || b.updated_at || "").localeCompare(String(a.taught_at || a.updated_at || "")));
  if (LLIB.tab === "draft") all = all.filter(l => l.status === "draft"); else if (LLIB.tab === "done") all = all.filter(l => l.status === "done");
  if (q) all = all.filter(l => (l.title + " " + lPassageLabel(l.passage)).toLowerCase().includes(q));
  const others = GROUPS.filter(g => g.id !== GID && g.role === "leader");
  const b = (a, l, t, ic, p) => `<button class="lbtn${p ? " p" : ""}" data-a="${a}" data-l="${l.id}">${ic || ""}${t}</button>`;
  return all.map(l => {
    const st = l.status === "live" ? `<span class="lst live">Live now</span>` : l.status === "draft" ? `<span class="lst">Draft</span>` : `<span class="lst done">Taught</span>`;
    let btns = "";
    if (l.status === "live") btns = b("ljoin", l, "Open", LIC.play, true) + (lead ? b("lend", l, "End") : "");
    else if (l.status === "draft") btns = lead ? b("ledit", l, "Edit", LIC.edit, true) + b("ldup", l, "Duplicate", LIC.dup) + (others.length ? b("lcopy", l, "Copy to another group", LIC.grp) : "") + `<button class="lbtn ledel" data-a="ldel" data-l="${l.id}">Delete</button>` : "";
    else btns = b("lrecap", l, "Recap", LIC.eye, true) + (lead ? b("ledit", l, "Edit", LIC.edit) + b("lagain", l, "Teach again", LIC.play) + b("ldup", l, "Duplicate", LIC.dup) + (others.length ? b("lcopy", l, "Copy to another group", LIC.grp) : "") + `<button class="lbtn ledel" data-a="ldel" data-l="${l.id}">Delete</button>` : "");
    return `<div class="lli2${l.status === "live" ? " live" : ""}"><div class="llh"><b>${esc(l.title)}</b>${st}<span class="sp"></span><span class="llp">${esc(lPassageLabel(l.passage))}</span></div><div class="llm">${esc(lLine(l))}</div><div class="llb2">${btns}</div></div>`;
  }).join("") || `<p class="tip" style="margin:10px 2px">${q ? "No lessons match." : LLIB.tab === "draft" ? "No drafts yet." : LLIB.tab === "done" ? "Lessons you’ve taught will be kept here, with everyone’s answers." : lead ? "No lessons yet. Start one on the chapter you’re reading." : "Leaders prepare lessons. When one starts, you’ll see it beside the Bible."}</p>`;
}
function lessonsOv() {
  if (!GID) { toast("Join or start a group to use lessons"); return; }
  if (LESSON_OFF) { openOv(`<div class="dh"><h3>Lessons</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db"><p>Lessons need the latest database update. In Supabase, open <b>SQL Editor</b>, paste the whole <i>schema.sql</i>, and run it.</p></div>`); return; }
  const lead = isLeader(), all = Object.values(LESSONS);
  if (!lead && LLIB.tab !== "ready") LLIB.tab = "all";
  if (lead && !LLIB.seen) { LLIB.seen = 1; if (!all.length) LLIB.tab = "ready"; }
  const cnt = { all: all.length, draft: all.filter(l => l.status === "draft").length, done: all.filter(l => l.status === "done").length };
  const tabs = lead ? `<div class="ltabs" role="group" aria-label="Show">${[["all", "All"], ["draft", "Drafts"], ["done", "Taught"], ["ready", "Ready to teach"]].map(([k, t]) => `<button data-a="ltab" data-t="${k}" aria-pressed="${LLIB.tab === k}">${t}${k === "ready" ? "" : " · " + cnt[k]}</button>`).join("")}</div>` : "";
  openOv(`<div class="dh"><h3>Lessons</h3>${lead ? `<button class="btn lnewb" data-a="lnew">+ New lesson</button>` : ""}<button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db">
   ${tabs}${all.length > 3 && LLIB.tab !== "ready" ? `<input class="field lq" id="lq" type="search" placeholder="Search lessons" aria-label="Search lessons" value="${esc(LLIB.q)}">` : ""}
   ${lead && LLIB.tab !== "ready" ? `<p class="tip" style="margin:0 0 10px">New lessons start on the chapter you’re reading (${esc(chapterTitle())}).</p>` : ""}
   <div id="llist">${lessonListHTML()}</div></div>`);
}
async function lCopyLesson(l, gid, title) {
  const { data, error } = await SB.from("lessons").insert({ group_id: gid, title: (title || l.title).slice(0, 120), passage: l.passage, steps: l.steps.map(s => ({ ...s })) }).select().single();
  if (error) { toast(error.message); return null; }
  const pr = LPRIV[l.id]; if (pr && Object.keys(pr).length) await SB.from("lesson_private").upsert({ lesson_id: data.id, notes: pr });
  if (gid === GID) { LESSONS[data.id] = normLesson(data); if (pr) LPRIV[data.id] = { ...pr }; }
  return data;
}
/* ---------- recap ---------- */
function lClassNotes(l) {
  const m = lMeta(l), a = Date.parse(m.started_at || l.taught_at || ""); if (!a) return [];
  const z = m.ended_at ? Date.parse(m.ended_at) : a + 3 * 3600e3, chs = new Set(l.steps.map(s => { const p = lRef(s.ref); return p ? p[0] + "." + p[1] : ""; }).concat([String(l.passage).split(".").slice(0, 2).join(".")]).filter(Boolean));
  return Object.values(NOTES).filter(n => n.group_id === GID && !n.deleted_at && !n.hidden_at && n.body && chs.has(String(n.ref).split(".").slice(0, 2).join(".")) && (t => t >= a && t <= z + 600e3)(Date.parse(n.created_at || "")));
}
function lessonRecapOv(id) {
  const l = LESSONS[id]; if (!l) return;
  const g = GROUPS.find(x => x.id === GID) || {}, m = lMeta(l), lead = isLeader(), came = m.came || [];
  const answerers = new Set(); l.steps.forEach(s => lAnsList(l, s).forEach(a => answerers.add(a.author)));
  const later = came.length ? [...answerers].filter(u => !came.includes(u)) : [];
  const ended = Date.parse(m.ended_at || "") || 0, hasQ = l.steps.some(s => s.kind === "q" && s.collect), ou = lOpenUntil(l), notes = lClassNotes(l);
  const dur = m.started_at && m.ended_at ? ` · ${lMins(l)} minutes` : "";
  const sun = (() => { const d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7)); d.setHours(23, 59, 0, 0); return d; })();
  const openTxt = lClosed(l) ? `Answers closed on ${new Date(ou).toLocaleDateString()}.` : ou ? `Questions stay open until <b>${esc(new Date(ou).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" }))}</b>, so anyone who missed class can still answer.` : `Questions stay open, so anyone who missed class can still answer.`;
  const openCtl = lead && hasQ && l.status === "done" && !LMETA_OFF ? `<div class="segs lopen" role="group" aria-label="Keep questions open">${[["close", "Close now"], ["sun", "Until Sunday"], ["week", "For a week"], ["open", "Always"]].map(([k, t]) => `<button data-a="lopenu" data-l="${l.id}" data-v="${k}" aria-pressed="${k === "open" ? !ou : k === "close" ? lClosed(l) : false}">${t}</button>`).join("")}</div>` : "";
  const sent = m.recap_at ? `Sent ${esc(ago(Date.parse(m.recap_at)))}` : "";
  openOv(`<div class="dh"><h3>Lesson recap</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db" id="lrecap">
   <div class="lrh"><small>${esc((g.name || "").toUpperCase())}${l.taught_at ? " · " + esc(new Date(l.taught_at).toLocaleDateString()) : ""}</small><h2>${esc(l.title)}</h2><p>${esc([lPassageLabel(l.passage), "taught by " + nameOf(l.author)].filter(Boolean).join(" · "))}${dur}</p>
   ${came.length ? `<div class="lcame"><span class="lavs">${came.slice(0, 8).map(u => av(u)).join("")}</span><span>${came.length} came${later.length ? ` · ${later.length} caught up later` : ""}</span></div>` : ""}
   <div class="frow">${lead && l.status === "done" && !LMETA_OFF ? `<button class="btn wt" data-a="lsendrecap" data-l="${l.id}">${LIC.send}${m.recap_at ? "Send again" : "Send recap to the group"}</button>` : ""}<button class="btn ghost" data-a="lreview" data-l="${l.id}">Go through it again</button><button class="btn ghost" data-a="lprint" data-l="${l.id}">Save as PDF</button>${lead ? `<button class="btn ghost" data-a="lagain" data-l="${l.id}">${LIC.play}Teach again</button>` : ""}</div>${sent ? `<p class="lsent">${LIC.chk}${sent}: it’s on everyone’s Home and in their notifications.</p>` : ""}</div>
   ${lRecHTML(l, lead)}
   ${hasQ && l.status === "done" ? `<div class="lopenrow">${LIC.clk}<div><p>${openTxt}</p>${openCtl}</div></div>` : ""}
   ${l.steps.map((s, i) => { const ans = s.kind === "ms" ? ["o", "i", "a"].flatMap(p => lAnsList(l, lMsStep(s, p)).map(a => ({ ...a, body: MSP[p][0] + ": " + a.body }))) : lAnsList(l, s); return `<div class="lrs"><span class="lnum">${i + 1}</span><div><span class="ltag">${lIcon(s.kind)}${esc(LKINDS[s.kind][0])}</span>${s.ref ? `<span class="lrr">${esc(lRefLabel(s.ref))}</span>` : ""}<h4>${esc(s.title || "")}</h4>${s.body ? `<p>${esc(s.body)}</p>` : ""}${s.kind === "ref" && s.target ? `<p><b>${esc(lRefLabel(s.target))}</b></p>` : ""}${lead && LPRIV[l.id] && LPRIV[l.id][s.id] ? `<div class="lpriv2 sm">${LIC.lock}<span><b>Your note:</b> ${esc(LPRIV[l.id][s.id])}</span></div>` : ""}${ans.length ? `<div class="lrans"><b>${ans.length} answer${ans.length === 1 ? "" : "s"}</b>${ans.map(a => `<div>${lNameHidden(s, a) ? "" : `<i>${esc(nameOf(a.author))}:</i> `}${esc(a.body)}${ended && Date.parse(a.created_at) > ended ? ` <span class="llate">answered later</span>` : ""}</div>`).join("")}</div>` : ""}${s.kind === "q" && s.collect && !lClosed(l) && !(ME && (LANS[lAnsKey(l.id, s.id)] || {})[ME.id]) && !lead ? `<button class="chip" data-a="lreview" data-l="${l.id}" data-i="${i}">Answer this</button>` : ""}</div></div>`; }).join("")}
   ${notes.length ? `<button class="nchap lrnotes" data-a="lnotes" data-l="${l.id}">${LIC.doc}<span>${notes.length} note${notes.length === 1 ? "" : "s"} written during class</span>${LIC.chev}</button>` : ""}</div>`);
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
  if (lead) return lConsoleHTML(l, i);
  const tag = `<span class="ltag">${lIcon(s.kind)}${esc(LKINDS[s.kind][0])}</span>${s.ref ? `<button class="lref" data-a="lgo" data-r="${esc(s.ref)}">${esc(lRefLabel(s.ref))}</button>` : ""}`;
  const head = `<header class="wh"><span class="wi">${lIcon("point")}</span><h3>Lesson</h3><small>${esc(l.title)}</small><span class="sp"></span>${lDots(n, i)}<span class="lcount">${i + 1} of ${n}</span></header>`;
  const banner = mode === "preview" ? `<div class="lbanner">Preview: this is what your group will see. <button data-a="lprevend">Back to editing</button></div>` : mode === "review" ? `<div class="lbanner">Going through the lesson again. <button data-a="lrevend">Close</button></div>` : "";
  const nav = (mode !== "live" || lead) ? `<div class="lnav">${i > 0 ? `<button class="btn ghost" data-a="lstep" data-d="-1">Back</button>` : `<span></span>`}<span class="sp"></span>${lead ? `<button class="chip" data-a="lpres">Presenter view</button><button class="chip" data-a="lend">End lesson</button>` : ""}${i < n - 1 ? `<button class="btn" data-a="lstep" data-d="1">Next</button>` : lead ? "" : `<span></span>`}</div>` : `<div class="lnav"><span class="tip" style="margin:0">${esc(nameOf(l.author))} moves the lesson forward.</span><span class="sp"></span><button class="chip" data-a="lpres">Presenter view</button></div>`;
  const priv = lead && LPRIV[l.id] && LPRIV[l.id][s.id] ? `<div class="lpriv"><b>Your private note</b> ${esc(LPRIV[l.id][s.id])}</div>` : "";
  return `${head}${banner}<div class="wb lbody">${tag}<h4 class="lttl">${esc(s.title || LKINDS[s.kind][0])}</h4>${lBodyHTML(s, l)}${priv}${lCollects(s) ? lAnswersHTML(l, s, mode) : ""}${s.kind === "ms" ? lAnswersHTML(l, lMsStep(s, lMsPh(l, s)), mode) : ""}${nav}</div>`;
}
/* ---------- manuscript study: Observe, Interpret, Apply ---------- */
const MSP = { o: ["Observe", "What do you see in the text?", "Repeated words, contrasts, questions, people. Not what it means yet."], i: ["Interpret", "What does it mean?", "Why is it here? What would the first readers have heard?"], a: ["Apply", "What will you do with it this week?", "Be specific. Something you could do by next time."] };
const lMsPh = (l, s) => { const p = (lMeta(l).ph || {})[s.id]; return MSP[p] ? p : "o"; };
const lMsPrompt = (s, p) => (s["p" + p] || "").trim() || MSP[p][1];
const lMsStep = (s, p) => ({ ...s, id: s.id + "_" + p, kind: "q", collect: true, mode: "text", title: lMsPrompt(s, p) });
function lMsBody(s, l) {
  const p = l ? lMsPh(l, s) : "o", lead = l && isLeader() && l.status === "live";
  const tabs = `<div class="lmsph" role="${lead ? "group" : "list"}" aria-label="Study phase">${["o", "i", "a"].map(k => lead ? `<button data-a="lmsph" data-l="${l.id}" data-s="${esc(s.id)}" data-p="${k}" aria-pressed="${k === p}">${MSP[k][0]}</button>` : `<span role="listitem" class="${k === p ? "on" : ""}"${k === p ? ' aria-current="step"' : ""}>${MSP[k][0]}</span>`).join("")}</div>`;
  return `${tabs}<p class="lmsq"><b>${esc(lMsPrompt(s, p))}</b><span>${esc(MSP[p][2])}</span></p>${s.ref ? `<button class="btn ghost lmsgo" data-a="lmsgo" data-r="${esc(s.ref)}">${LSV(LKINDS.ms[1])}Mark the text in Manuscript</button>` : ""}`;
}
/* most-marked words in the passage, counted from everyone’s pen marks (people, not marks) */
const LMS_STOP = new Set("the a an and of to in he she it is was that this for with on as at by be not no his her him they them their you your i we our us my me so but or if from who whom what which there then than one all into unto shall will have has had are were said says".split(" "));
const lMsNorm = w => String(w).toLowerCase().replace(/[^\p{L}\p{N}’'-]/gu, "").replace(/[’']s$/, "").replace(/^[’'-]+|[’'-]+$/g, "");
async function lMsHot(s) {
  const p = lRef(s.ref); if (!p || typeof GINK === "undefined") return [];
  const v1 = p[2], v2 = Math.max(v1, Math.min(+s.to || v1, v1 + 11));
  let K; try { K = await book(p[0]); } catch (e) { return []; }
  const ch = (K.BSB || [])[p[1] - 1] || [], toks = {}, by = new Map();
  const items = [...Object.values(GINK), ...(S.mkGroup ? Object.values(S.ink).map(x => ({ ...x, u: ME && ME.id })) : [])];
  for (const it of items) {
    if (it.tr !== "BSB" || it.k === "n") continue;
    const [b, cc, v] = String(it.ref).split(".").map(Number); if (b !== p[0] || cc !== p[1] || v < v1 || v > v2) continue;
    const tk = toks[v] || (toks[v] = [...String(ch[v - 1] || "").matchAll(WRX)].map(m => m[0]));
    const n = it.k ? Math.min(30, it.n || 1) : 1;
    for (let k = it.w; k < it.w + n && k < tk.length; k++) { const w = lMsNorm(tk[k]); if (!w || LMS_STOP.has(w)) continue; if (!by.has(w)) by.set(w, new Set()); by.get(w).add(it.u || "?"); }
  }
  return [...by].map(([w, set]) => [w, set.size]).sort((a, b) => b[1] - a[1]).slice(0, 3);
}
let LMS_T = 0;
function lMsTick() {
  const v = typeof lPresView === "function" && lPresView(); if (!v || !isLeader()) return;
  const s = v.l.steps[v.i]; if (!s || s.kind !== "ms") return;
  if (typeof TVC !== "undefined" && TVC && TVC.ok) tvPush();
  if (LPRES) renderPresenter();
}
function lBodyHTML(s, l) {
  let h = s.body ? `<p class="lbtx">${esc(s.body).replace(/\n/g, "<br>")}</p>` : "";
  const p = lRef(s.ref), hl = l && (lMeta(l).hl || {})[s.id];
  if (l && p && (+s.to > p[2] || (hl && Object.keys(hl).some(k => k[0] === "a")))) h += `<blockquote class="lquote lpass" data-l="${esc(l.id)}" data-s="${esc(s.id)}"><b>${esc(lRefLabel(s.ref))}</b><span>…</span></blockquote>`;
  if (s.kind === "ref" && s.target) h += +s.tto > (lRef(s.target) || [])[2] ? `<blockquote class="lquote lpass2" data-lref="${esc(s.target)}" data-to="${+s.tto}"><b>${esc(refLabel(lRef(s.target)[0], lRef(s.target)[1], lRef(s.target)[2], +s.tto))}</b><span>…</span></blockquote>` : `<blockquote class="lquote" data-lref="${esc(s.target)}"><b>${esc(lRefLabel(s.target) || s.target)}</b><span>…</span></blockquote>`;
  if (s.kind === "ms") h += lMsBody(s, l);
  if (s.kind === "vid") h += lVidCard(s.vid, s.title, s.credit, s.vs, s.ve, l && l.status === "live" ? "In the room? Watch it on the TV." : "");
  if (s.kind === "img" && /^https:\/\/\S+$/.test(s.img || "")) h += `<img class="limg" src="${esc(s.img)}" alt="${esc(s.title || "Lesson picture")}" loading="lazy" referrerpolicy="no-referrer">`;
  return h;
}
/* a video shows as a picture with a play button; tapping it opens the player on top, so it keeps playing
   while answers and notes update underneath */
function lVidCard(url, title, credit, vs, ve, tip) {
  const v = window.fsVid && fsVid(url, vs, ve);
  if (!v) return url ? `<p class="tip">This video link can’t be played here. Use a YouTube, Vimeo or Google Drive link.</p>` : "";
  return `<button class="lvid" data-a="lvopen" data-u="${esc(url)}" data-vs="${+vs || 0}" data-ve="${+ve || 0}" data-t="${esc(title || "")}" data-c="${esc(credit || "")}" aria-label="Play the video${title ? ": " + esc(title) : ""}">${v.thumb ? `<img src="${esc(v.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="lvsrc">${esc(v.name)}</span>`}<span class="lvplay"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg></span></button>${credit ? `<p class="lvcred">${esc(credit)}</p>` : ""}${tip ? `<p class="tip" style="margin-top:4px">${esc(tip)}</p>` : ""}`;
}
function vidOv(url, title, credit, vs, ve) {
  const v = window.fsVid && fsVid(url, vs, ve); if (!v) return;
  vidClose();
  const o = document.createElement("div"); o.id = "vidov"; o.setAttribute("role", "dialog"); o.setAttribute("aria-label", title || "Video");
  o.innerHTML = `<div class="vidbox"><div class="vidhd"><b>${esc(title || "Video")}</b><span class="sp"></span><a class="linkb" href="${esc(url)}" target="_blank" rel="noopener">Open on ${esc(v.name)}</a><button class="ib" data-a="lvclose" aria-label="Close the video">${IC.x}</button></div><div class="vidf"></div>${credit ? `<p class="vidcred">${esc(credit)}</p>` : ""}</div>`;
  document.body.append(o);
  const f = fsVidFrame(v, title); f.src = v.kind === "yt" ? v.src + "&autoplay=1" : v.kind === "vimeo" ? v.src.replace("?", "?autoplay=1&") : v.src;
  $(".vidf", o).append(f); $(".ib", o).focus();
}
/* a link to the class recording, for anyone who missed it (only the group can see the lesson) */
function lRecHTML(l, lead) {
  const r = lMeta(l).rec, url = r && r.url;
  if (l.status !== "done" || (!url && (!lead || LMETA_OFF))) return "";
  const v = url && fsVid(url);
  if (url && !lead) return `<div class="lrec"><div class="lrech">${LSV(LKINDS.vid[1])}<b>Class recording</b><span>Missed it? Watch the whole class.</span></div>${v ? lVidCard(url, "Class recording", "", 0, 0, "") : `<a class="btn ghost" href="${esc(url)}" target="_blank" rel="noopener">Watch the recording</a>`}</div>`;
  if (url) return `<div class="lrec"><div class="lrech">${LSV(LKINDS.vid[1])}<b>Class recording</b><span>Your group can watch it from this recap.</span></div>${v ? lVidCard(url, "Class recording", "", 0, 0, "") : `<a class="linkb" href="${esc(url)}" target="_blank" rel="noopener">${esc(url.length > 60 ? url.slice(0, 57) + "…" : url)}</a>`}<div class="frow" style="margin-top:8px"><button class="chip" data-a="lrecdel" data-l="${l.id}">Remove the link</button></div></div>`;
  return `<div class="lrec"><div class="lrech">${LSV(LKINDS.vid[1])}<b>Class recording</b><span>Paste a link so anyone who missed it can catch up. YouTube (Unlisted), Vimeo, Google Drive or any https link. Only your group sees it.</span></div><div class="frow"><input class="field" id="lrecu" inputmode="url" placeholder="https://…" aria-label="Recording link"><button class="btn" data-a="lrecsave" data-l="${l.id}">Save</button></div></div>`;
}
document.addEventListener("error", e => { const t = e.target; if (t && t.tagName === "IMG" && t.parentElement && t.parentElement.classList.contains("lvid")) t.remove(); }, true);
function vidClose() { const o = $("#vidov"); if (o) o.remove(); }
document.addEventListener("keydown", e => { if (e.key === "Escape" && $("#vidov")) { e.stopPropagation(); vidClose(); } }, true);
async function lessonAfterRender(host) {
  for (const q of $$(".lquote[data-lref]", host || document)) {
    const p = lRef(q.dataset.lref); const sp = $("span", q); if (!p || !sp) continue;
    try { const K = await book(p[0]), ch = K.BSB[p[1] - 1] || [], to = Math.min(+q.dataset.to || p[2], ch.length, p[2] + 11); sp.textContent = to > p[2] ? Array.from({ length: to - p[2] + 1 }, (_, k) => `${p[2] + k} ${ch[p[2] + k - 1] || ""}`).join(" ") : ch[p[2] - 1] || ""; } catch (e) { sp.textContent = ""; }
  }
  lHlFill(host);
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
      <div class="lfl">Verse <span class="lrefv">${esc(s.ref ? (+s.to > lRef(s.ref)[2] ? refLabel(lRef(s.ref)[0], lRef(s.ref)[1], lRef(s.ref)[2], +s.to) : lRefLabel(s.ref)) : "None")}</span><div class="lverse">${s.ref ? `<label class="lthru">through verse <input class="field" type="number" inputmode="numeric" data-lf="to" data-s="${esc(s.id)}" value="${+s.to > lRef(s.ref)[2] ? +s.to : ""}" min="${lRef(s.ref)[2] + 1}" max="${lRef(s.ref)[2] + 11}" placeholder="${lRef(s.ref)[2]}" aria-label="Through verse"></label>` : ""}${s.ref !== `${S.b}.${S.c}.${S.v || 1}` ? `<button class="chip" data-a="lsetref" data-s="${esc(s.id)}">Move to ${esc(refLabel(S.b, S.c, S.v || 1))}</button>` : ""}${s.ref ? `<button class="chip" data-a="lclrref" data-s="${esc(s.id)}">No verse</button>` : ""}</div></div>
      <label class="lfl">${s.kind === "q" ? "Question" : "Title"}<input class="field" data-lf="title" data-s="${esc(s.id)}" value="${esc(s.title || "")}" maxlength="140"></label>
      <label class="lfl">${s.kind === "q" ? "Note for the group (optional)" : "What you'll say"}<textarea class="field" rows="3" data-lf="body" data-s="${esc(s.id)}" maxlength="1500">${esc(s.body || "")}</textarea></label>
      ${s.kind === "ref" ? `<label class="lfl">Passage to compare<input class="field" data-lf="target" data-s="${esc(s.id)}" value="${esc(s.target ? (+s.tto > lRef(s.target)[2] ? refLabel(lRef(s.target)[0], lRef(s.target)[1], lRef(s.target)[2], +s.tto) : lRefLabel(s.target)) : "")}" placeholder="Numbers 21:4-9"><small class="lhelp">Shown side by side with this step’s verse on the TV</small></label>` : ""}
      ${s.kind === "ms" ? `<div class="lfl">Prompts for each phase <small class="lhelp">Leave one blank to use the suggestion.</small></div>${["o", "i", "a"].map(k => `<label class="lfl">${MSP[k][0]}<input class="field" data-lf="p${k}" data-s="${esc(s.id)}" value="${esc(s["p" + k] || "")}" maxlength="140" placeholder="${esc(MSP[k][1])}"></label>`).join("")}` : ""}
      ${s.kind === "vid" ? (() => { const v = fsVid(s.vid, s.vs, s.ve); return `<label class="lfl">Video link<input class="field" data-lf="vid" data-s="${esc(s.id)}" value="${esc(s.vid || "")}" placeholder="https://www.youtube.com/watch?v=…" inputmode="url"><small class="lhelp" id="lvh-${esc(s.id)}">${s.vid ? (v ? `${esc(v.name)} video${v.kind === "drive" ? ". Drive videos are started on the TV itself." : ""}` : "Use a YouTube, Vimeo or Google Drive link") : "YouTube, Vimeo or Google Drive. Only the link is saved."}</small></label>
      <div class="lfl lvtimes"><label>Start at<input class="field" data-lf="vs" data-s="${esc(s.id)}" value="${s.vs ? esc(lTime(s.vs)) : ""}" placeholder="0:00" inputmode="numeric"></label><label>Stop at<input class="field" data-lf="ve" data-s="${esc(s.id)}" value="${s.ve ? esc(lTime(s.ve)) : ""}" placeholder="end" inputmode="numeric"></label></div>
      <label class="lfl">Credit shown under the video<input class="field" data-lf="credit" data-s="${esc(s.id)}" value="${esc(s.credit || "")}" maxlength="140" placeholder="Who made it, and where to find more"></label>`; })() : ""}
      ${s.kind === "img" ? `<label class="lfl">Picture link (https://…)<input class="field" data-lf="img" data-s="${esc(s.id)}" value="${esc(s.img || "")}" placeholder="https://…/map.jpg" inputmode="url"></label>` : ""}
      ${s.kind === "q" ? `<div class="lfl">Answers<div class="segs lmodes" role="group" aria-label="How people answer">${[["text", "Written"], ["word", "One word"], ["poll", "Choices"]].map(([m, t]) => `<button data-a="lmode" data-s="${esc(s.id)}" data-m="${m}" aria-pressed="${s.collect !== false && lMode(s) === m}">${t}</button>`).join("")}</div><small class="lhelp">${lMode(s) === "word" ? "Shows as a word cloud on the TV, without names." : lMode(s) === "poll" ? "Shows as bars on the TV, without names." : "The leader picks which answers show on the TV."}</small></div>
      ${lMode(s) === "poll" ? `<label class="lfl">Choices, one per line (up to 6)<textarea class="field" rows="4" data-lf="opts" data-s="${esc(s.id)}" maxlength="400">${esc(lOpts(s).join("\n"))}</textarea></label>` : ""}` : ""}
      ${s.kind === "pray" ? `<div class="lchk"><div class="lrow2"><button class="tg" data-a="ltog" data-k="collect" data-s="${esc(s.id)}" aria-pressed="${!!s.collect}" aria-label="Take prayer requests"></button>Take prayer requests on phones</div></div><label class="lfl">Next week’s reading (optional)<input class="field" data-lf="next" data-s="${esc(s.id)}" value="${esc(s.next || "")}" maxlength="60" placeholder="John 4"></label>` : ""}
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
  if (e.target && e.target.id === "lq") { LLIB.q = e.target.value; const el = $("#llist"); if (el) el.innerHTML = lessonListHTML(); return; }
  const t = e.target; if (!t || !t.dataset || !t.dataset.lf || !LEDIT) return;
  const l = LESSONS[LEDIT]; if (!l) return; const f = t.dataset.lf;
  if (f === "ltitle") { l.title = t.value.trim().slice(0, 120) || "Untitled lesson"; lessonSaveSoon(l); return; }
  const s = l.steps.find(x => x.id === t.dataset.s); if (!s) return;
  if (f === "priv") { (LPRIV[l.id] ||= {})[s.id] = t.value.slice(0, 1500); if (!t.value) delete LPRIV[l.id][s.id]; lessonSaveSoon(l); return; }
  if (f === "target") { const pp = parsePassage(passageFromText(t.value.trim()) || ""), r = pp && pp.v ? null : parseRef(t.value.trim()); if (pp && pp.v) { s.target = `${pp.b}.${pp.c}.${pp.v}`; s.tto = pp.v2 > pp.v ? pp.v2 : 0; } else { s.target = r && r.v ? `${r.b}.${r.c}.${r.v}` : ""; s.tto = 0; } lessonSaveSoon(l); return; }
  if (f === "to") { const p = lRef(s.ref), n = parseInt(t.value, 10); s.to = p && n > p[2] ? Math.min(n, p[2] + 11) : 0; lessonSaveSoon(l); return; }
  if (f === "opts") { s.opts = t.value.split("\n").map(x => x.trim().slice(0, 60)).filter(Boolean).slice(0, 6); lessonSaveSoon(l); return; }
  if (f === "next") { s.next = t.value.trim().slice(0, 60); lessonSaveSoon(l); return; }
  if (f === "vs" || f === "ve") { s[f] = Math.min(86400, fsSecs(t.value)) || 0; lessonSaveSoon(l); return; }
  if (f === "vid") { s.vid = t.value.trim().slice(0, 500); const v = fsVid(s.vid), h = $("#lvh-" + s.id); if (h) h.textContent = !s.vid ? "YouTube, Vimeo or Google Drive. Only the link is saved." : v ? `${v.name} video${v.kind === "drive" ? ". Drive videos are started on the TV itself." : ""}` : "Use a YouTube, Vimeo or Google Drive link"; lessonSaveSoon(l); return; }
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
  document.body.classList.toggle("inles", !!(v && v.mode === "live"));
  if (!v || v.mode !== "live" || !narrow()) { if (bar) bar.hidden = true; return; }
  if (!bar) { bar = document.createElement("button"); bar.id = "lbar"; bar.className = "lbar"; bar.dataset.a = "lopen"; document.body.append(bar); }
  const s = v.l.steps[v.i]; bar.hidden = false;
  const nA = s && s.kind === "q" ? Object.keys(LANS[lAnsKey(v.l.id, s.id)] || {}).length : -1;
  bar.innerHTML = `<span class="lbchip">${lIcon(s ? s.kind : "point")}Step ${v.i + 1} of ${v.l.steps.length}</span><span class="lbn">${nA >= 0 ? `${nA} answer${nA === 1 ? "" : "s"}` : esc(nameOf(v.l.author))}${IC.up}</span><span class="lbt">${esc(s ? (s.title || LKINDS[s.kind][0]) : v.l.title)}</span>`;
}
/* ---------- v3.3 presenting: slide data, TV link, remote tools ---------- */
// What the TV shows apart from the lesson itself. Only the leader's device changes these.
const LTV = { cover: false, blank: false, scale: 1, vcmd: null };
let LHL = false, TVC = null, TV_T = 0, TV_QR = { k: "", svg: "" };
const lCollects = s => !!s && (s.kind === "q" || s.kind === "pray") && !!s.collect;
const lMode = s => s && s.kind === "q" ? (s.mode === "word" || s.mode === "poll" ? s.mode : "text") : "text";
const lOpts = s => (Array.isArray(s.opts) ? s.opts : []).map(o => String(o || "").trim()).filter(Boolean).slice(0, 6);
const lWordKey = w => String(w || "").toLowerCase().replace(/[“”"‘’'.,;:!?()]/g, "").replace(/\s+/g, " ").trim();
function lCloud(l, s) {
  const c = {}; for (const a of lAnsList(l, s)) { const k = lWordKey(a.body).slice(0, 30); if (k) c[k] = (c[k] || 0) + 1; }
  const sorted = Object.entries(c).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 24), out = [];
  sorted.forEach((w, k) => k % 2 ? out.push(w) : out.unshift(w));   // biggest words land in the middle
  return out;
}
function lPoll(l, s) { const o = lOpts(s), c = o.map(() => 0); for (const a of lAnsList(l, s)) { const k = o.indexOf(String(a.body).trim()); if (k >= 0) c[k]++; } return o.map((x, k) => [x, c[k]]); }
// A passage for the screen: verse numbers, words and which words are highlighted.
async function lPass(ref, to, key, hl) {
  const p = lRef(ref); if (!p) return null;
  let K; try { K = await book(p[0]); } catch (e) { return null; }
  const ch = (K.BSB || [])[p[1] - 1] || []; if (!ch.length) return null;
  const end = Math.max(p[2], Math.min(+to || p[2], ch.length, p[2] + 11)), items = [];
  for (let v = p[2]; v <= end; v++) items.push({ v, t: String(ch[v - 1] || "").replace(/<[^>]*>/g, "").replace(/¶/g, "").trim(), hl: ((hl || {})[key + v] || []).slice(0, 200) });
  return { label: end > p[2] ? refLabel(p[0], p[1], p[2], end) : refLabel(p[0], p[1], p[2]), items };
}
const lPerson = (uid, anon) => anon ? {} : { name: uid === (ME && ME.id) ? fullName(PROF) : nameOf(uid), ini: initials(uid === (ME && ME.id) ? fullName(PROF) : nameOf(uid)) || "?", col: pcolor(uid) };
function lPresView() { return lessonView() || (LEDIT && LESSONS[LEDIT] ? { l: LESSONS[LEDIT], i: Math.max(0, LESSONS[LEDIT].steps.findIndex(s => s.id === LSEL)), mode: "preview" } : null); }
async function lSlide(v) {
  const { l, i } = v, s = l.steps[i] || {}, m = lMeta(l), g = GROUPS.find(x => x.id === GID) || {}, hl = (m.hl || {})[s.id] || {};
  if (g.code && TV_QR.k !== g.code) TV_QR = { k: g.code, svg: qrSVG(inviteLink(g.code, g)) };
  const kn = (LKINDS[s.kind] || LKINDS.point)[0];
  const d = { v: 1, title: l.title, passage: l.passage ? lPassageLabel(l.passage) : "", i, n: l.steps.length, scale: LTV.scale, blank: LTV.blank, cover: LTV.cover,
    here: Object.keys(PEERS || {}).length || lHere().length + 1,
    join: { host: location.host, code: g.code || "", qr: g.code ? TV_QR.svg : "" },
    lobby: { group: g.name || "", date: new Date().toLocaleDateString(undefined, { month: "long", day: "numeric" }), people: [...new Set([...(ME ? [ME.id] : []), ...lHere()])].slice(0, 12).map(u => lPerson(u)) },
    step: { kind: s.kind, label: s.kind === "q" ? (lMode(s) === "word" ? "One word" : lMode(s) === "poll" ? "Poll" : "Question") + (s.ref ? " · " + lRefLabel(s.ref) : "") : kn, title: s.title || kn, body: s.body || "" } };
  if (LHL && isLeader()) d.hlBy = fullName(PROF);
  if (s.ref) d.verses = await lPass(s.ref, s.to, "a", hl);
  if (s.kind === "ref" && s.target) { const b = await lPass(s.target, s.tto, "b", hl); if (b) { d.compare = { a: d.verses || { label: "", items: [] }, b }; d.verses = null; } }
  if (lCollects(s)) {
    const all = lAnsList(l, s), shown = lShown(l, s), spot = (m.spot || {})[s.id];
    const pick = all.filter(a => shown === "all" || shown.includes(a.author) || a.author === spot);
    const people = (a, anyName) => ({ ...lPerson(a.author, s.anon || a.anon || !anyName), body: String(a.body).slice(0, 300), spot: a.author === spot });
    if (s.kind === "pray") { if (pick.length || s.next) d.pray = { list: pick.slice(0, 7).map(a => people(a, true)), next: s.next || "" }; }
    else if (lMode(s) === "word") d.cloud = { count: all.length, words: lCloud(l, s) };
    else if (lMode(s) === "poll") d.poll = { count: all.length, opts: lPoll(l, s) };
    else d.answers = { count: all.length, total: Math.max(all.length, lHere().length), list: pick.slice(0, 7).map(a => people(a, true)) };
  } else if (s.kind === "pray" && s.next) d.pray = { list: [], next: s.next };
  if (s.kind === "img" && /^https:\/\/\S+$/.test(s.img || "")) d.img = s.img;
  if (s.kind === "ms") {
    const p = lMsPh(l, s), vs = lMsStep(s, p), all = lAnsList(l, vs), shown = lShown(l, vs), spot = (m.spot || {})[vs.id];
    let pick = all.filter(a => shown === "all" || shown.includes(a.author) || a.author === spot);
    if (!pick.length) pick = all.slice(-6);
    const hot = await lMsHot(s), hs = new Set(hot.filter(x => x[1] === (hot[0] || [])[1]).map(x => x[0]));   /* glow only the most-marked word(s) */
    if (d.verses && hs.size) d.verses.items.forEach(it => { const lead = new Set(it.hl), gl = []; String(it.t).split(/\s+/).filter(Boolean).forEach((w, k) => { if (hs.has(lMsNorm(w)) && !lead.has(k)) gl.push(k); }); it.gl = gl; });   /* v3.8.1: group glow kept apart from the leader's highlights */
    d.msx = { phase: MSP[p][0], ph: p, prompt: lMsPrompt(s, p), hot, obs: pick.slice(-6).map(a => ({ ...lPerson(a.author, s.anon || a.anon), body: String(a.body).slice(0, 240), spot: a.author === spot })) };
  }
  if (LTV.gq) {   /* v3.9: a question from the group on the TV, with its verse */
    const q = LTV.gq, r = lRef(q.ref), keep = ["v", "title", "passage", "i", "n", "scale", "blank", "cover", "here", "join", "lobby", "hlBy"], e = {};
    keep.forEach(k => { if (k in d) e[k] = d[k]; });
    e.step = { kind: "q", label: "Question from the group" + (r ? " · " + refLabel(r[0], r[1], r[2], q.vend) : ""), title: q.body, body: "" };
    if (r && r[2]) e.verses = await lPass(q.ref, q.vend && q.vend > r[2] ? `${r[0]}.${r[1]}.${q.vend}` : null, "a", {});
    return e;
  }
  if (s.kind === "vid") { const vv = fsVid(s.vid, s.vs, s.ve); if (vv) { d.vid = { src: vv.src, kind: vv.kind, start: vv.start || 0, credit: s.credit || "" }; if (LTV.vcmd && LTV.vcmd.sid === s.id) d.vid.cmd = { c: LTV.vcmd.c, at: LTV.vcmd.at }; } }
  return d;
}
/* the leader's own screen (a computer plugged into the TV) */
let PRES_TOK = 0;
async function renderPresenter() {
  let el = $("#pres"); const v = lPresView();
  if (!LPRES || !v) { if (el) el.remove(); LPRES = false; document.body.classList.remove("preson"); return; }
  if (!el) { el = document.createElement("div"); el.id = "pres"; el.className = "pres2"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Presenter view"); document.body.append(el); }
  document.body.classList.add("preson");
  const tok = ++PRES_TOK, d = await lSlide(v); if (tok !== PRES_TOK || !LPRES) return;
  const ctl = isLeader() && v.mode === "live";
  let box = $(".presslide", el); if (!box) { el.innerHTML = `<div class="presslide"></div><div class="presctlw"></div>`; box = $(".presslide", el); }
  fsMount(box, d);
  $(".presctlw", el).innerHTML = `<div class="presctl"><button class="ib" data-a="lpresx" aria-label="Close presenter view">${IC.x}</button>${ctl ? `<button class="ib" data-a="lstep" data-d="-1" aria-label="Previous step">${LIC.back}</button><button class="ib" data-a="lstep" data-d="1" aria-label="Next step">${LIC.chev}</button>` : v.mode === "preview" ? `<button class="ib" data-a="lprevstep" data-d="-1" aria-label="Previous step">${LIC.back}</button><button class="ib" data-a="lprevstep" data-d="1" aria-label="Next step">${LIC.chev}</button>` : ""}</div>`;
}
/* the TV link: a TV opens fellowscript.org/tv, shows a code, and this device sends it each slide */
function tvPush(now) {
  if (!TVC || !TVC.ok) return;
  clearTimeout(TV_T); TV_T = setTimeout(async () => {
    const v = lPresView(); if (!v || !TVC || !TVC.ok) return;
    const d = await lSlide(v); if (!TVC || !TVC.ok) return;
    tvSend(TVC, { t: "slide", sid: TVC.sid, d });
    TVC.sent = Date.now();
  }, now ? 0 : 160);
}
setInterval(() => { if (TVC && TVC.ok && Date.now() - (TVC.sent || 0) > 20000) tvPush(true); if (TVC && TVC.ok && TVC.heard && Date.now() - TVC.heard > 60000 && !TVC.lost) { TVC.lost = true; lessonRefresh(); } }, 5000);
function tvOv(msg) {
  openOv(`<div class="tvov"><div class="tvico">${LIC.tv}</div><h2>Show on a TV</h2>
    <ol class="tvsteps"><li>On the TV, projector or church laptop, open <b>${esc(location.host)}/tv</b></li><li>Type the 6-digit code it shows</li></ol>
    <input class="field tvcode" id="tvcode" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="000 000" aria-label="TV code">
    <p class="obmsg" id="tvmsg">${esc(msg || "")}</p>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" data-a="ltvgo">Connect</button><button class="btn ghost" data-a="lpres">Use this screen instead</button></div>
    <p class="tip" style="margin-top:12px">Your phone becomes the remote. Nothing to sign in to on the TV.</p></div>`);
  setTimeout(() => { const c = $("#tvcode", dlg); if (c) c.focus(); }, 60);
}
// Two channels with the same messages: an open one, and a private one that works when the project
// turns off open channels (schema.sql allows it for TV codes only). Whichever connects carries the lesson.
const tvChans = code => [SB.channel("tv-" + code, { config: { broadcast: { self: false } } }), SB.channel("tv:" + code, { config: { private: true, broadcast: { self: false } } })];
const tvSend = (c, m) => { for (const ch of c.chs) if (ch.__ok) { try { ch.send({ type: "broadcast", event: "m", payload: m }); } catch (e) {} } };
async function tvConnect(code) {
  if (TVC) tvOff(true);
  const sid = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2)) + "";
  const me = { code, chs: tvChans(code), sid, ok: false, heard: 0, live: 0, bad: 0 };
  TVC = me;
  return await new Promise(res => {
    let tries = 0, iv = 0, fin = false;
    const end = r => { if (fin) return; fin = true; clearInterval(iv); if (r !== true) { for (const ch of me.chs) { try { SB.removeChannel(ch); } catch (e) {} } if (TVC === me) TVC = null; } res(r); };
    const on = ({ payload: p }) => {
      if (!p || TVC !== me) return;
      if (p.t === "ok" && p.sid === sid) { me.ok = true; me.heard = Date.now(); me.lost = false; end(true); }
      else if (p.t === "alive" && p.sid === sid) { me.heard = Date.now(); if (me.lost) { me.lost = false; lessonRefresh(); tvPush(true); } }
      else if (p.t === "busy" && p.sid !== sid && !me.ok) end("busy");
    };
    const ping = () => { if (++tries > 12) return end(me.live ? "none" : "offline"); tvSend(me, { t: "pair", sid, name: PROF ? fullName(PROF) : "" }); };
    for (const ch of me.chs) {
      ch.on("broadcast", { event: "m" }, on).subscribe(st => {
        if (st === "SUBSCRIBED") { if (!ch.__ok) { ch.__ok = true; me.live++; if (me.live === 1) { ping(); iv = setInterval(ping, 800); } } }
        else if (/CHANNEL_ERROR|TIMED_OUT/.test(st) && !ch.__bad) { ch.__bad = true; if (++me.bad >= me.chs.length && !me.live) end("offline"); }
      });
    }
    setTimeout(() => end(me.live ? "none" : "offline"), 14000);
  });
}
function tvOff(quiet) {
  if (!TVC) return; const c = TVC; TVC = null;
  tvSend(c, { t: "bye", sid: c.sid });
  setTimeout(() => { for (const ch of c.chs) { try { SB.removeChannel(ch); } catch (e) {} } }, 400);
  if (!quiet) { toast("The TV is disconnected"); lessonRefresh(); }
}
/* tools on the leader's console */
function lToolsHTML(l, s) {
  const tv = TVC && TVC.ok, hasText = !!(s && (s.ref || (s.kind === "ref" && s.target)));
  const b = (a, ic, t, on, dis) => `<button class="ltool${on ? " on" : ""}" data-a="${a}" aria-pressed="${!!on}"${dis ? " disabled" : ""}>${ic}<span>${t}</span></button>`;
  return `<div class="ltvbar">${tv ? `<span class="ltvst${TVC.lost ? " lost" : ""}">${LIC.tv}${TVC.lost ? "TV not answering" : "On the TV"}</span><button class="linkb" data-a="ltvoff">Disconnect</button>` : `<button class="lfb" data-a="ltv">${LIC.tv}Show on a TV</button><button class="linkb" data-a="lpres">or this screen</button>`}</div>
   <div class="ltools">${b("ltvcover", LTI.title, "Title", LTV.cover)}<span class="ltsz"><button class="ltool" data-a="ltvsize" data-d="-1" aria-label="Smaller text on the TV">A−</button><button class="ltool" data-a="ltvsize" data-d="1" aria-label="Bigger text on the TV">A+</button></span></div>
   ${s && s.kind === "vid" && fsVid(s.vid) ? `<div class="lvctl"><span class="lbl">Video on the screen</span><div class="ltools">${fsVid(s.vid).kind === "drive" ? `<p class="tip" style="margin:0">Google Drive videos can’t be started from your phone. Press play on the TV.</p>` : `${b("lvplay\" data-c=\"play", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>', "Play", LTV.vcmd && LTV.vcmd.sid === s.id && LTV.vcmd.c !== "pause")}${b("lvplay\" data-c=\"pause", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>', "Pause", LTV.vcmd && LTV.vcmd.sid === s.id && LTV.vcmd.c === "pause")}${b("lvplay\" data-c=\"restart", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 108-8 8 8 0 00-6 2.7"/><path d="M4 4v4h4"/></svg>', "Restart")}`}</div>${tv || LPRES ? `<p class="tip" style="margin:6px 0 0">If it doesn’t start, press play once on the TV. Some TVs won’t play sound until someone taps the screen.</p>` : `<p class="tip" style="margin:6px 0 0">Connect a TV or open this screen’s presenter view to play it for the room.</p>`}</div>` : ""}
   ${LHL && hasText ? `<div class="lhlbox" data-l="${l.id}" data-s="${esc(s.id)}"><p class="tip" style="margin:0 0 6px">Tap words to light them up on the TV. Tap again to clear.</p><div class="lhlt" data-hl="1">…</div><button class="linkb" data-a="lhlclear">Clear all</button></div>` : ""}`;
}
const LTI = {
  hl: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19h14"/><path d="M8 15l7.5-9.5 3 2.4L11 17.4H8z"/></svg>',
  title: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M7.5 10h9M7.5 14h5"/></svg>',
  blank: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="12" rx="2"/><path d="M4 5l16 12"/></svg>',
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>'
};
// Fill the highlight word picker on the console, and the passage with highlights on members' phones.
async function lHlFill(host) {
  for (const box of $$(".lhlbox", host || document)) {
    const l = LESSONS[box.dataset.l], s = l && l.steps.find(x => x.id === box.dataset.s), t = $(".lhlt", box); if (!s || !t) continue;
    const hl = (lMeta(l).hl || {})[s.id] || {};
    const parts = [["a", s.ref, s.to], ...(s.kind === "ref" && s.target ? [["b", s.target, s.tto]] : [])];
    let h = "";
    for (const [k, r, to] of parts) { const p = await lPass(r, to, k, hl); if (!p) continue; h += `<div class="lhlp"><b>${esc(p.label)}</b>${p.items.map(it => `<sup>${it.v}</sup>` + it.t.split(/\s+/).filter(Boolean).map((w, j) => `<button class="lhw${it.hl.includes(j) ? " on" : ""}" data-a="lhlw" data-k="${k}${it.v}" data-w="${j}">${esc(w)}</button>`).join(" ")).join(" ")}</div>`; }
    t.innerHTML = h || "No verse text for this step.";
  }
  for (const w of $$(".lwtap[data-lw]", host || document)) {
    if (w.dataset.done) continue; w.dataset.done = 1;
    const p = await lPass(w.dataset.lw, w.dataset.to, "x", {}); if (!p) continue;
    const seen = new Set(), ws = [];
    for (const it of p.items) for (const x of it.t.split(/\s+/)) { const k = lWordKey(x); if (k.length > 2 && !seen.has(k)) { seen.add(k); ws.push(k); } }
    w.innerHTML = `<span class="tip" style="margin:0">Or tap a word:</span>` + ws.slice(0, 40).map(x => `<button class="lwt" data-a="lwordtap" data-w="${esc(x)}">${esc(x)}</button>`).join("");
  }
  for (const q of $$(".lpass[data-l]", host || document)) {
    const l = LESSONS[q.dataset.l], s = l && l.steps.find(x => x.id === q.dataset.s); if (!s) continue;
    const p = await lPass(s.ref, s.to, "a", (lMeta(l).hl || {})[s.id] || {}); if (!p) { q.remove(); continue; }
    q.innerHTML = `<b>${esc(p.label)}</b><span>${p.items.map(it => `<sup>${it.v}</sup>` + it.t.split(/\s+/).filter(Boolean).map((w, j) => it.hl.includes(j) ? `<mark>${esc(w)}</mark>` : esc(w)).join(" ")).join(" ")}</span>`;
  }
}
let LHL_T = 0;
async function presAction(a, d, t) {
  switch (a) {
    case "ltv": tvOv(); return true;
    case "ltvgo": {
      const c = (($("#tvcode", dlg) || {}).value || "").replace(/\D/g, "");
      if (c.length !== 6) { const m = $("#tvmsg", dlg); if (m) m.textContent = "Type the 6 numbers shown on the TV."; return true; }
      t.disabled = true; t.textContent = "Connecting…";
      const ok = await tvConnect(c);
      if (ok !== true) { tvOv(ok === "busy" ? "That TV is already connected to someone else’s phone." : ok === "offline" ? "This phone couldn’t open a live connection. Check the internet connection. If it keeps happening, whoever set up Fellowscript needs to run the latest schema.sql in Supabase." : "No TV answered with that code. Check the numbers on the TV, make sure its page is still open, and try again."); return true; }
      closeOv(); toast("Connected. Your phone is the remote."); LPRES = false; renderPresenter();
      if (lessonLive() && lessonLive().at === 0) LTV.cover = true;
      tvPush(true); lessonRefresh(); return true;
    }
    case "ltvoff": tvOff(); return true;
    case "lvplay": { const v = lPresView(), s = v && v.l.steps[v.i]; if (!s) return true; LTV.vcmd = { sid: s.id, c: d.c === "pause" ? "pause" : d.c === "restart" ? "restart" : "play", at: Date.now() }; if (LPRES) renderPresenter(); tvPush(true); lessonRefresh(); return true; }
    case "lvopen": vidOv(d.u, d.t, d.c, +d.vs, +d.ve); return true;
    case "lvclose": vidClose(); return true;
    case "lmsph": { const l = LESSONS[d.l]; if (!l || !isLeader() || !MSP[d.p]) return true; const ph = { ...(lMeta(l).ph || {}), [d.s]: d.p }; l.meta = { ...lMeta(l), ph }; lessonRefresh(); lMsTick(); await lSaveMeta(l, { ph }); return true; }
    case "lmsgo": { if (typeof msOn === "function" && !msOn()) msToggleMine(); const p = lRef(d.r); if (p) go(p[0], p[1], p[2]); return true; }
    case "lrecsave": case "lrecdel": {
      const l = LESSONS[d.l]; if (!l || !isLeader()) return true;
      let rec = null;
      if (a === "lrecsave") { const u = (($("#lrecu", dlg) || {}).value || "").trim(); let ok = false; try { ok = new URL(u).protocol === "https:"; } catch (e) {} if (!ok || u.length > 500) { toast("Paste a link that starts with https://"); return true; } rec = { url: u, at: new Date().toISOString() }; }
      if (await lSaveMeta(l, { rec })) { toast(rec ? "Saved. Your group can watch it from this lesson’s recap." : "Recording link removed"); lessonRecapOv(l.id); lessonRefresh(); }
      return true;
    }
    case "lhl": LHL = !LHL; lessonRefresh(); tvPush(); if (LHL) setTimeout(lShowHlBox, 180); return true;
    case "ltvcover": LTV.cover = !LTV.cover; if (LTV.cover) LTV.blank = false; lessonRefresh(); tvPush(true); return true;
    case "ltvblank": LTV.blank = !LTV.blank; lessonRefresh(); tvPush(true); return true;
    case "ltvsize": LTV.scale = Math.max(.8, Math.min(1.4, Math.round((LTV.scale + .1 * +d.d) * 10) / 10)); toast(`TV text ${Math.round(LTV.scale * 100)}%`); if (LPRES) renderPresenter(); tvPush(true); return true;
    case "lhlw": case "lhlclear": {
      const box = t.closest(".lhlbox"); if (!box) return true; const l = LESSONS[box.dataset.l], sid = box.dataset.s; if (!l) return true;
      const all = { ...(lMeta(l).hl || {}) }, cur = { ...(all[sid] || {}) };
      if (a === "lhlclear") { delete all[sid]; $$(".lhw.on", box).forEach(x => x.classList.remove("on")); }
      else { const k = d.k, w = +d.w, L = new Set(cur[k] || []); L.has(w) ? L.delete(w) : L.add(w); t.classList.toggle("on", L.has(w)); if (L.size) cur[k] = [...L].sort((x, y) => x - y); else delete cur[k]; if (Object.keys(cur).length) all[sid] = cur; else delete all[sid]; }
      l.meta = { ...lMeta(l), hl: all }; if (LPRES) renderPresenter(); tvPush();
      clearTimeout(LHL_T); LHL_T = setTimeout(() => lSaveMeta(l, { hl: l.meta.hl }), 500);
      return true;
    }
    case "lspot": {
      const l = LESSONS[d.l]; if (!l) return true; const spot = { ...(lMeta(l).spot || {}) };
      if (spot[d.s] === d.u) delete spot[d.s]; else spot[d.s] = d.u;
      await lSaveMeta(l, { spot }); lessonRefresh(true); if (LPRES) renderPresenter(); tvPush(true); return true;
    }
    case "lpick": {
      const box = t.closest(".lans") && $(".lansin", t.closest(".lans")); if (!box) return true;
      box.value = d.o; return lessonAction("lanswer", { l: d.l, s: d.s }, t);
    }
    case "lwordtap": { const box = t.closest(".lans") && $(".lansin", t.closest(".lans")); if (box) { box.value = d.w; box.focus(); } return true; }
    case "lmode": { const l = LESSONS[LEDIT], s = l && l.steps.find(x => x.id === d.s); if (!s) return true; s.mode = d.m; s.collect = true; if (d.m === "poll" && !lOpts(s).length) s.opts = ["Yes", "No", "Not sure"]; lessonSaveSoon(l); panel(); return true; }
    case "lprevstep": { const l = LESSONS[LEDIT]; if (!l) return true; const i = Math.max(0, Math.min(l.steps.length - 1, l.steps.findIndex(s => s.id === LSEL) + +d.d)); LSEL = l.steps[i].id; panel(); renderPresenter(); tvPush(); return true; }
  }
  return false;
}

const lPassageLabel = ps => { const p = String(ps).split(".").map(Number); return B[p[0]] ? refLabel(p[0], p[1], 1).replace(/:1$/, "") : ""; };
document.addEventListener("keydown", e => {
  const typing = e.target && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
  if (LPRES && e.key === "Escape") { LPRES = false; renderPresenter(); return; }
  if (typing || e.metaKey || e.ctrlKey || e.altKey || !isLeader() || !lessonLive() || (!LPRES && $("#ov.on"))) return;
  if (e.key === "ArrowRight" || e.key === "ArrowLeft" || (LPRES && e.key === " ")) { e.preventDefault(); e.stopImmediatePropagation(); lessonStep(e.key === "ArrowLeft" ? -1 : 1); }
}, true);
/* ---------- lessons list ---------- */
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
  const l = lessonLive(); if (!l) return;
  LTV.gq = null;
  if (TVC && TVC.ok || LPRES) {
    if (LTV.cover && d > 0) { LTV.cover = false; lessonRefresh(); if (LPRES) renderPresenter(); tvPush(true); return; }
    if (d < 0 && l.at === 0 && !LTV.cover) { LTV.cover = true; lessonRefresh(); if (LPRES) renderPresenter(); tvPush(true); return; }
  }
  LTV.blank = false; LHL = false; const at = Math.max(0, Math.min(l.steps.length - 1, l.at + d)); if (at === l.at) return;
  l.at = at; const s = l.steps[at], p = s && lRef(s.ref);
  if (p) go(p[0], p[1], p[2]); else lessonRefresh();
  const row = { at }; if (!LMETA_OFF) { l.meta = { ...lMeta(l), came: lCame(l) }; row.meta = l.meta; }
  let { error } = await SB.from("lessons").update(row).eq("id", l.id);
  if (error && row.meta && /meta/i.test(error.message || "")) { LMETA_OFF = true; ({ error } = await SB.from("lessons").update({ at }).eq("id", l.id)); }
  if (error) toast("Couldn't move the lesson forward. Check your connection.");
}
function lLeaveHome() { if (typeof HOME !== "undefined" && HOME && typeof showHome === "function") showHome(false); if (typeof ATLAS !== "undefined" && ATLAS && typeof atlasClose === "function") atlasClose(); }
async function lessonAction(a, d, t) {
  if (await presAction(a, d, t)) return true;
  if (["lnew", "ledit", "ljoin", "lreview", "lopen", "lnotes", "lhome"].includes(a)) lLeaveHome();
  switch (a) {
    case "lessons": lessonsOv(); return true;
    case "lhome": { const dr = Object.values(LESSONS).filter(l => l.status === "draft").sort((x, y) => String(y.updated_at || "").localeCompare(String(x.updated_at || "")))[0]; return lessonAction(dr ? "ledit" : "lnew", dr ? { l: dr.id } : {}, t); }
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
    case "lreview": LREV = { id: d.l, i: +d.i || 0 }; closeOv(); { const l = LESSONS[d.l], p = l && l.steps[LREV.i] && lRef(l.steps[LREV.i].ref); if (p) go(p[0], p[1], p[2]); } if (narrow()) { S.tab = "lesson"; openSheet(); } panel(); applyLessonPins(); return true;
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
      const meta = { ...lMeta(l), started_at: new Date().toISOString(), ended_at: null, came: ME ? [ME.id, ...lHere()] : lHere(), tv: {}, spot: {}, hl: {}, recap_at: null };
      LTV.cover = !!(TVC && TVC.ok); LTV.blank = false; LHL = false;
      let { error } = await SB.from("lessons").update(LMETA_OFF ? { status: "live", at: 0 } : { status: "live", at: 0, meta }).eq("id", l.id);
      if (error && /meta/i.test(error.message || "")) { LMETA_OFF = true; ({ error } = await SB.from("lessons").update({ status: "live", at: 0 }).eq("id", l.id)); }
      if (error) { toast(error.message); return true; } l.meta = meta;
      l.status = "live"; l.at = 0; l.taught_at = new Date().toISOString(); LEDIT = null; LSEL = null; LREV = null;
      if (!S.teach) { S.teach = true; LTEACH_SET = true; save(); }
      const p = lRef(l.steps[0].ref); if (p) go(p[0], p[1], p[2]); cloudMoved(true); panel(); applyLessonPins(); renderLessonBar(); toast("Your group can now follow the lesson"); return true;
    }
    case "lend": { const l = lessonLive(); if (!l) return true; if (!t.closest("#dlg") && !confirmDel(t, "Tap again to end")) return true;
      const meta = { ...lMeta(l), ended_at: new Date().toISOString(), came: lCame(l) };
      let { error } = await SB.from("lessons").update(LMETA_OFF ? { status: "done" } : { status: "done", meta }).eq("id", l.id);
      if (error && /meta/i.test(error.message || "")) { LMETA_OFF = true; ({ error } = await SB.from("lessons").update({ status: "done" }).eq("id", l.id)); }
      if (error) { toast(error.message); return true; } l.meta = meta; l.status = "done"; if (LTEACH_SET) { S.teach = false; LTEACH_SET = false; save(); cloudMoved(true); } LPRES = false; renderPresenter(); panel(); applyLessonPins(); renderLessonBar(); toast("Lesson ended. The recap is ready."); if (t.closest("#dlg")) lessonsOv(); else lessonRecapOv(l.id); return true; }
    case "ljoin": closeOv(); LREV = null; OWNVIEW = false; { const l = LESSONS[d.l]; if (l) lessonFollow(l, false); } if (narrow()) { S.tab = "lesson"; openSheet(); } panel(); return true;
    case "lopen": S.tab = "lesson"; panel(); openSheet(); return true;
    case "lpres": LPRES = true; renderPresenter(); return true;
    case "lpresx": LPRES = false; renderPresenter(); return true;
    case "lrecap": lessonRecapOv(d.l); return true;
    case "ltab": LLIB.tab = d.t; lessonsOv(); return true;
    case "lanon": { const on = t.getAttribute("aria-pressed") !== "true"; t.setAttribute("aria-pressed", on); LANON_PREF = on; return true; }
    case "lshow": case "lshowall": {
      const l = LESSONS[d.l], s = l && (l.steps.find(x => x.id === d.s) || (() => { const m = /^(.+)_([oia])$/.exec(d.s || ""), ms = m && l.steps.find(x => x.id === m[1] && x.kind === "ms"); return ms ? lMsStep(ms, m[2]) : null; })()); if (!l || !s) return true;
      const tv = { ...(lMeta(l).tv || {}) }, cur = lShown(l, s);
      if (a === "lshowall") tv[s.id] = cur === "all" ? [] : "all";
      else { let list = cur === "all" ? lAnsList(l, s).map(x => x.author) : [...cur]; list = list.includes(d.u) ? list.filter(u => u !== d.u) : [...list, d.u]; tv[s.id] = list; }
      if (LMETA_OFF) { toast("Run the latest schema.sql in Supabase to show answers on the TV"); return true; }
      await lSaveMeta(l, { tv }); lessonRefresh(true); if (LPRES) renderPresenter(); return true;
    }
    case "ldup": case "lagain": {
      const l = LESSONS[d.l]; if (!l) return true;
      const n = await lCopyLesson(l, GID, a === "ldup" ? l.title + " (copy)" : l.title); if (!n) return true;
      if (a === "lagain") { toast("A fresh copy is ready. Change anything you like, then start it."); return lessonAction("ledit", { l: n.id }, t); }
      toast("Duplicated as a draft"); lessonsOv(); return true;
    }
    case "lcopy": {
      const l = LESSONS[d.l]; if (!l) return true; const others = GROUPS.filter(g => g.id !== GID && g.role === "leader");
      openOv(`<div class="dh"><h3>Copy “${esc(l.title)}”</h3><button class="ib" data-a="closeov" aria-label="Close">${IC.x}</button></div><div class="db"><p class="tip" style="margin-top:0">The copy arrives as a draft in the group you pick, without anyone’s answers.</p>${others.map(g => `<button class="lgrp" data-a="lcopyto" data-l="${l.id}" data-g="${esc(g.id)}">${LIC.grp}<b>${esc(g.name)}</b>${LIC.chev}</button>`).join("")}<div class="frow"><button class="btn ghost" data-a="lessons">Back to lessons</button></div></div>`);
      return true;
    }
    case "lcopyto": { const l = LESSONS[d.l], g = GROUPS.find(x => x.id === d.g); if (!l || !g) return true; const n = await lCopyLesson(l, g.id); if (n) { toast(`Copied to ${g.name} as a draft`); lessonsOv(); } return true; }
    case "lsendrecap": { const l = LESSONS[d.l]; if (!l) return true; if (await lSaveMeta(l, { recap_at: new Date().toISOString() })) toast("Recap sent to the group"); lessonRecapOv(l.id); return true; }
    case "lopenu": {
      const l = LESSONS[d.l]; if (!l) return true; let v = null; const now = new Date();
      if (d.v === "close") v = now.toISOString();
      else if (d.v === "sun") { const x = new Date(); x.setDate(x.getDate() + ((7 - x.getDay()) % 7 || 7)); x.setHours(23, 59, 0, 0); v = x.toISOString(); }
      else if (d.v === "week") v = new Date(Date.now() + 7 * 864e5).toISOString();
      await lSaveMeta(l, { open_until: v }); lessonRecapOv(l.id); return true;
    }
    case "lnotes": { const l = LESSONS[d.l], n = l && lClassNotes(l)[0]; if (!n) return true; closeOv(); const p = String(n.ref).split(".").map(Number); S.mscope = "chapter"; S.tab = "mine"; save(); go(p[0], p[1], p[2] || 1); if (narrow()) openSheet(); return true; }
    case "lprint": lessonPrint(d.l); return true;
    case "lanswer": {
      const box = t.closest(".lans") && $(".lansin", t.closest(".lans")), body = (box && box.value || "").trim().slice(0, 1000); if (!body) { box && box.focus(); return true; }
      const sw = t.closest(".lans") && $('[data-a="lanon"]', t.closest(".lans")), anon = !!(sw && sw.getAttribute("aria-pressed") === "true");
      t.disabled = true; let row = { lesson_id: d.l, step_id: d.s, body }; if (!LANON_OFF) row.anon = anon;
      const one = { onConflict: "lesson_id,step_id,author" };
      let { error } = await SB.from("lesson_answers").upsert(row, one);
      if (error && "anon" in row && /anon/i.test(error.message || "")) { LANON_OFF = true; delete row.anon; ({ error } = await SB.from("lesson_answers").upsert(row, one)); }
      t.disabled = false;
      if (error) { toast(privMsg(error) || error.message); return true; }
      const old = (LANS[lAnsKey(d.l, d.s)] || {})[ME.id];
      (LANS[lAnsKey(d.l, d.s)] ||= {})[ME.id] = { lesson_id: d.l, step_id: d.s, author: ME.id, handle: old && old.handle, body, anon: !!row.anon, created_at: old ? old.created_at : new Date().toISOString() };
      box.blur(); lessonRefresh(true); toast("Answer sent"); return true;
    }
  }
  return false;
}
function confirmDel(t, msg) { if (t.dataset.sure) return true; const was = t.textContent; t.dataset.sure = "1"; t.textContent = msg || "Tap again to delete"; setTimeout(() => { if (t.isConnected) { delete t.dataset.sure; t.textContent = was; } }, 4000); return false; }

/* QR Code Generator for JavaScript, Copyright (c) 2009 Kazuhiko Arase, MIT license (https://github.com/kazuhikoarase/qrcode-generator). "QR Code" is a registered trademark of DENSO WAVE INCORPORATED. */
var qrcode=function(){var t=function(t,r){var e=t,n=g[r],o=null,i=0,a=null,u=[],f={},c=function(t,r){o=function(t){for(var r=new Array(t),e=0;e<t;e+=1){r[e]=new Array(t);for(var n=0;n<t;n+=1)r[e][n]=null}return r}(i=4*e+17),l(0,0),l(i-7,0),l(0,i-7),s(),h(),d(t,r),e>=7&&v(t),null==a&&(a=p(e,n,u)),w(a,r)},l=function(t,r){for(var e=-1;e<=7;e+=1)if(!(t+e<=-1||i<=t+e))for(var n=-1;n<=7;n+=1)r+n<=-1||i<=r+n||(o[t+e][r+n]=0<=e&&e<=6&&(0==n||6==n)||0<=n&&n<=6&&(0==e||6==e)||2<=e&&e<=4&&2<=n&&n<=4)},h=function(){for(var t=8;t<i-8;t+=1)null==o[t][6]&&(o[t][6]=t%2==0);for(var r=8;r<i-8;r+=1)null==o[6][r]&&(o[6][r]=r%2==0)},s=function(){for(var t=B.getPatternPosition(e),r=0;r<t.length;r+=1)for(var n=0;n<t.length;n+=1){var i=t[r],a=t[n];if(null==o[i][a])for(var u=-2;u<=2;u+=1)for(var f=-2;f<=2;f+=1)o[i+u][a+f]=-2==u||2==u||-2==f||2==f||0==u&&0==f}},v=function(t){for(var r=B.getBCHTypeNumber(e),n=0;n<18;n+=1){var a=!t&&1==(r>>n&1);o[Math.floor(n/3)][n%3+i-8-3]=a}for(n=0;n<18;n+=1){a=!t&&1==(r>>n&1);o[n%3+i-8-3][Math.floor(n/3)]=a}},d=function(t,r){for(var e=n<<3|r,a=B.getBCHTypeInfo(e),u=0;u<15;u+=1){var f=!t&&1==(a>>u&1);u<6?o[u][8]=f:u<8?o[u+1][8]=f:o[i-15+u][8]=f}for(u=0;u<15;u+=1){f=!t&&1==(a>>u&1);u<8?o[8][i-u-1]=f:u<9?o[8][15-u-1+1]=f:o[8][15-u-1]=f}o[i-8][8]=!t},w=function(t,r){for(var e=-1,n=i-1,a=7,u=0,f=B.getMaskFunction(r),c=i-1;c>0;c-=2)for(6==c&&(c-=1);;){for(var g=0;g<2;g+=1)if(null==o[n][c-g]){var l=!1;u<t.length&&(l=1==(t[u]>>>a&1)),f(n,c-g)&&(l=!l),o[n][c-g]=l,-1==(a-=1)&&(u+=1,a=7)}if((n+=e)<0||i<=n){n-=e,e=-e;break}}},p=function(t,r,e){for(var n=A.getRSBlocks(t,r),o=b(),i=0;i<e.length;i+=1){var a=e[i];o.put(a.getMode(),4),o.put(a.getLength(),B.getLengthInBits(a.getMode(),t)),a.write(o)}var u=0;for(i=0;i<n.length;i+=1)u+=n[i].dataCount;if(o.getLengthInBits()>8*u)throw"code length overflow. ("+o.getLengthInBits()+">"+8*u+")";for(o.getLengthInBits()+4<=8*u&&o.put(0,4);o.getLengthInBits()%8!=0;)o.putBit(!1);for(;!(o.getLengthInBits()>=8*u||(o.put(236,8),o.getLengthInBits()>=8*u));)o.put(17,8);return function(t,r){for(var e=0,n=0,o=0,i=new Array(r.length),a=new Array(r.length),u=0;u<r.length;u+=1){var f=r[u].dataCount,c=r[u].totalCount-f;n=Math.max(n,f),o=Math.max(o,c),i[u]=new Array(f);for(var g=0;g<i[u].length;g+=1)i[u][g]=255&t.getBuffer()[g+e];e+=f;var l=B.getErrorCorrectPolynomial(c),h=k(i[u],l.getLength()-1).mod(l);for(a[u]=new Array(l.getLength()-1),g=0;g<a[u].length;g+=1){var s=g+h.getLength()-a[u].length;a[u][g]=s>=0?h.getAt(s):0}}var v=0;for(g=0;g<r.length;g+=1)v+=r[g].totalCount;var d=new Array(v),w=0;for(g=0;g<n;g+=1)for(u=0;u<r.length;u+=1)g<i[u].length&&(d[w]=i[u][g],w+=1);for(g=0;g<o;g+=1)for(u=0;u<r.length;u+=1)g<a[u].length&&(d[w]=a[u][g],w+=1);return d}(o,n)};f.addData=function(t,r){var e=null;switch(r=r||"Byte"){case"Numeric":e=M(t);break;case"Alphanumeric":e=x(t);break;case"Byte":e=m(t);break;case"Kanji":e=L(t);break;default:throw"mode:"+r}u.push(e),a=null},f.isDark=function(t,r){if(t<0||i<=t||r<0||i<=r)throw t+","+r;return o[t][r]},f.getModuleCount=function(){return i},f.make=function(){if(e<1){for(var t=1;t<40;t++){for(var r=A.getRSBlocks(t,n),o=b(),i=0;i<u.length;i++){var a=u[i];o.put(a.getMode(),4),o.put(a.getLength(),B.getLengthInBits(a.getMode(),t)),a.write(o)}var g=0;for(i=0;i<r.length;i++)g+=r[i].dataCount;if(o.getLengthInBits()<=8*g)break}e=t}c(!1,function(){for(var t=0,r=0,e=0;e<8;e+=1){c(!0,e);var n=B.getLostPoint(f);(0==e||t>n)&&(t=n,r=e)}return r}())},f.createTableTag=function(t,r){t=t||2;var e="";e+='<table style="',e+=" border-width: 0px; border-style: none;",e+=" border-collapse: collapse;",e+=" padding: 0px; margin: "+(r=void 0===r?4*t:r)+"px;",e+='">',e+="<tbody>";for(var n=0;n<f.getModuleCount();n+=1){e+="<tr>";for(var o=0;o<f.getModuleCount();o+=1)e+='<td style="',e+=" border-width: 0px; border-style: none;",e+=" border-collapse: collapse;",e+=" padding: 0px; margin: 0px;",e+=" width: "+t+"px;",e+=" height: "+t+"px;",e+=" background-color: ",e+=f.isDark(n,o)?"#000000":"#ffffff",e+=";",e+='"/>';e+="</tr>"}return e+="</tbody>",e+="</table>"},f.createSvgTag=function(t,r,e,n){var o={};"object"==typeof arguments[0]&&(t=(o=arguments[0]).cellSize,r=o.margin,e=o.alt,n=o.title),t=t||2,r=void 0===r?4*t:r,(e="string"==typeof e?{text:e}:e||{}).text=e.text||null,e.id=e.text?e.id||"qrcode-description":null,(n="string"==typeof n?{text:n}:n||{}).text=n.text||null,n.id=n.text?n.id||"qrcode-title":null;var i,a,u,c,g=f.getModuleCount()*t+2*r,l="";for(c="l"+t+",0 0,"+t+" -"+t+",0 0,-"+t+"z ",l+='<svg version="1.1" xmlns="http://www.w3.org/2000/svg"',l+=o.scalable?"":' width="'+g+'px" height="'+g+'px"',l+=' viewBox="0 0 '+g+" "+g+'" ',l+=' preserveAspectRatio="xMinYMin meet"',l+=n.text||e.text?' role="img" aria-labelledby="'+y([n.id,e.id].join(" ").trim())+'"':"",l+=">",l+=n.text?'<title id="'+y(n.id)+'">'+y(n.text)+"</title>":"",l+=e.text?'<description id="'+y(e.id)+'">'+y(e.text)+"</description>":"",l+='<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>',l+='<path d="',a=0;a<f.getModuleCount();a+=1)for(u=a*t+r,i=0;i<f.getModuleCount();i+=1)f.isDark(a,i)&&(l+="M"+(i*t+r)+","+u+c);return l+='" stroke="transparent" fill="black"/>',l+="</svg>"},f.createDataURL=function(t,r){t=t||2,r=void 0===r?4*t:r;var e=f.getModuleCount()*t+2*r,n=r,o=e-r;return I(e,e,function(r,e){if(n<=r&&r<o&&n<=e&&e<o){var i=Math.floor((r-n)/t),a=Math.floor((e-n)/t);return f.isDark(a,i)?0:1}return 1})},f.createImgTag=function(t,r,e){t=t||2,r=void 0===r?4*t:r;var n=f.getModuleCount()*t+2*r,o="";return o+="<img",o+=' src="',o+=f.createDataURL(t,r),o+='"',o+=' width="',o+=n,o+='"',o+=' height="',o+=n,o+='"',e&&(o+=' alt="',o+=y(e),o+='"'),o+="/>"};var y=function(t){for(var r="",e=0;e<t.length;e+=1){var n=t.charAt(e);switch(n){case"<":r+="&lt;";break;case">":r+="&gt;";break;case"&":r+="&amp;";break;case'"':r+="&quot;";break;default:r+=n}}return r};return f.createASCII=function(t,r){if((t=t||1)<2)return function(t){t=void 0===t?2:t;var r,e,n,o,i,a=1*f.getModuleCount()+2*t,u=t,c=a-t,g={"██":"█","█ ":"▀"," █":"▄","  ":" "},l={"██":"▀","█ ":"▀"," █":" ","  ":" "},h="";for(r=0;r<a;r+=2){for(n=Math.floor((r-u)/1),o=Math.floor((r+1-u)/1),e=0;e<a;e+=1)i="█",u<=e&&e<c&&u<=r&&r<c&&f.isDark(n,Math.floor((e-u)/1))&&(i=" "),u<=e&&e<c&&u<=r+1&&r+1<c&&f.isDark(o,Math.floor((e-u)/1))?i+=" ":i+="█",h+=t<1&&r+1>=c?l[i]:g[i];h+="\n"}return a%2&&t>0?h.substring(0,h.length-a-1)+Array(a+1).join("▀"):h.substring(0,h.length-1)}(r);t-=1,r=void 0===r?2*t:r;var e,n,o,i,a=f.getModuleCount()*t+2*r,u=r,c=a-r,g=Array(t+1).join("██"),l=Array(t+1).join("  "),h="",s="";for(e=0;e<a;e+=1){for(o=Math.floor((e-u)/t),s="",n=0;n<a;n+=1)i=1,u<=n&&n<c&&u<=e&&e<c&&f.isDark(o,Math.floor((n-u)/t))&&(i=0),s+=i?g:l;for(o=0;o<t;o+=1)h+=s+"\n"}return h.substring(0,h.length-1)},f.renderTo2dContext=function(t,r){r=r||2;for(var e=f.getModuleCount(),n=0;n<e;n++)for(var o=0;o<e;o++)t.fillStyle=f.isDark(n,o)?"black":"white",t.fillRect(n*r,o*r,r,r)},f};t.stringToBytes=(t.stringToBytesFuncs={default:function(t){for(var r=[],e=0;e<t.length;e+=1){var n=t.charCodeAt(e);r.push(255&n)}return r}}).default,t.createStringToBytes=function(t,r){var e=function(){for(var e=S(t),n=function(){var t=e.read();if(-1==t)throw"eof";return t},o=0,i={};;){var a=e.read();if(-1==a)break;var u=n(),f=n()<<8|n();i[String.fromCharCode(a<<8|u)]=f,o+=1}if(o!=r)throw o+" != "+r;return i}(),n="?".charCodeAt(0);return function(t){for(var r=[],o=0;o<t.length;o+=1){var i=t.charCodeAt(o);if(i<128)r.push(i);else{var a=e[t.charAt(o)];"number"==typeof a?(255&a)==a?r.push(a):(r.push(a>>>8),r.push(255&a)):r.push(n)}}return r}};var r,e,n,o,i,a=1,u=2,f=4,c=8,g={L:1,M:0,Q:3,H:2},l=0,h=1,s=2,v=3,d=4,w=5,p=6,y=7,B=(r=[[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50],[6,30,54],[6,32,58],[6,34,62],[6,26,46,66],[6,26,48,70],[6,26,50,74],[6,30,54,78],[6,30,56,82],[6,30,58,86],[6,34,62,90],[6,28,50,72,94],[6,26,50,74,98],[6,30,54,78,102],[6,28,54,80,106],[6,32,58,84,110],[6,30,58,86,114],[6,34,62,90,118],[6,26,50,74,98,122],[6,30,54,78,102,126],[6,26,52,78,104,130],[6,30,56,82,108,134],[6,34,60,86,112,138],[6,30,58,86,114,142],[6,34,62,90,118,146],[6,30,54,78,102,126,150],[6,24,50,76,102,128,154],[6,28,54,80,106,132,158],[6,32,58,84,110,136,162],[6,26,54,82,110,138,166],[6,30,58,86,114,142,170]],e=1335,n=7973,i=function(t){for(var r=0;0!=t;)r+=1,t>>>=1;return r},(o={}).getBCHTypeInfo=function(t){for(var r=t<<10;i(r)-i(e)>=0;)r^=e<<i(r)-i(e);return 21522^(t<<10|r)},o.getBCHTypeNumber=function(t){for(var r=t<<12;i(r)-i(n)>=0;)r^=n<<i(r)-i(n);return t<<12|r},o.getPatternPosition=function(t){return r[t-1]},o.getMaskFunction=function(t){switch(t){case l:return function(t,r){return(t+r)%2==0};case h:return function(t,r){return t%2==0};case s:return function(t,r){return r%3==0};case v:return function(t,r){return(t+r)%3==0};case d:return function(t,r){return(Math.floor(t/2)+Math.floor(r/3))%2==0};case w:return function(t,r){return t*r%2+t*r%3==0};case p:return function(t,r){return(t*r%2+t*r%3)%2==0};case y:return function(t,r){return(t*r%3+(t+r)%2)%2==0};default:throw"bad maskPattern:"+t}},o.getErrorCorrectPolynomial=function(t){for(var r=k([1],0),e=0;e<t;e+=1)r=r.multiply(k([1,C.gexp(e)],0));return r},o.getLengthInBits=function(t,r){if(1<=r&&r<10)switch(t){case a:return 10;case u:return 9;case f:case c:return 8;default:throw"mode:"+t}else if(r<27)switch(t){case a:return 12;case u:return 11;case f:return 16;case c:return 10;default:throw"mode:"+t}else{if(!(r<41))throw"type:"+r;switch(t){case a:return 14;case u:return 13;case f:return 16;case c:return 12;default:throw"mode:"+t}}},o.getLostPoint=function(t){for(var r=t.getModuleCount(),e=0,n=0;n<r;n+=1)for(var o=0;o<r;o+=1){for(var i=0,a=t.isDark(n,o),u=-1;u<=1;u+=1)if(!(n+u<0||r<=n+u))for(var f=-1;f<=1;f+=1)o+f<0||r<=o+f||0==u&&0==f||a==t.isDark(n+u,o+f)&&(i+=1);i>5&&(e+=3+i-5)}for(n=0;n<r-1;n+=1)for(o=0;o<r-1;o+=1){var c=0;t.isDark(n,o)&&(c+=1),t.isDark(n+1,o)&&(c+=1),t.isDark(n,o+1)&&(c+=1),t.isDark(n+1,o+1)&&(c+=1),0!=c&&4!=c||(e+=3)}for(n=0;n<r;n+=1)for(o=0;o<r-6;o+=1)t.isDark(n,o)&&!t.isDark(n,o+1)&&t.isDark(n,o+2)&&t.isDark(n,o+3)&&t.isDark(n,o+4)&&!t.isDark(n,o+5)&&t.isDark(n,o+6)&&(e+=40);for(o=0;o<r;o+=1)for(n=0;n<r-6;n+=1)t.isDark(n,o)&&!t.isDark(n+1,o)&&t.isDark(n+2,o)&&t.isDark(n+3,o)&&t.isDark(n+4,o)&&!t.isDark(n+5,o)&&t.isDark(n+6,o)&&(e+=40);var g=0;for(o=0;o<r;o+=1)for(n=0;n<r;n+=1)t.isDark(n,o)&&(g+=1);return e+=Math.abs(100*g/r/r-50)/5*10},o),C=function(){for(var t=new Array(256),r=new Array(256),e=0;e<8;e+=1)t[e]=1<<e;for(e=8;e<256;e+=1)t[e]=t[e-4]^t[e-5]^t[e-6]^t[e-8];for(e=0;e<255;e+=1)r[t[e]]=e;var n={glog:function(t){if(t<1)throw"glog("+t+")";return r[t]},gexp:function(r){for(;r<0;)r+=255;for(;r>=256;)r-=255;return t[r]}};return n}();function k(t,r){if(void 0===t.length)throw t.length+"/"+r;var e=function(){for(var e=0;e<t.length&&0==t[e];)e+=1;for(var n=new Array(t.length-e+r),o=0;o<t.length-e;o+=1)n[o]=t[o+e];return n}(),n={getAt:function(t){return e[t]},getLength:function(){return e.length},multiply:function(t){for(var r=new Array(n.getLength()+t.getLength()-1),e=0;e<n.getLength();e+=1)for(var o=0;o<t.getLength();o+=1)r[e+o]^=C.gexp(C.glog(n.getAt(e))+C.glog(t.getAt(o)));return k(r,0)},mod:function(t){if(n.getLength()-t.getLength()<0)return n;for(var r=C.glog(n.getAt(0))-C.glog(t.getAt(0)),e=new Array(n.getLength()),o=0;o<n.getLength();o+=1)e[o]=n.getAt(o);for(o=0;o<t.getLength();o+=1)e[o]^=C.gexp(C.glog(t.getAt(o))+r);return k(e,0).mod(t)}};return n}var A=function(){var t=[[1,26,19],[1,26,16],[1,26,13],[1,26,9],[1,44,34],[1,44,28],[1,44,22],[1,44,16],[1,70,55],[1,70,44],[2,35,17],[2,35,13],[1,100,80],[2,50,32],[2,50,24],[4,25,9],[1,134,108],[2,67,43],[2,33,15,2,34,16],[2,33,11,2,34,12],[2,86,68],[4,43,27],[4,43,19],[4,43,15],[2,98,78],[4,49,31],[2,32,14,4,33,15],[4,39,13,1,40,14],[2,121,97],[2,60,38,2,61,39],[4,40,18,2,41,19],[4,40,14,2,41,15],[2,146,116],[3,58,36,2,59,37],[4,36,16,4,37,17],[4,36,12,4,37,13],[2,86,68,2,87,69],[4,69,43,1,70,44],[6,43,19,2,44,20],[6,43,15,2,44,16],[4,101,81],[1,80,50,4,81,51],[4,50,22,4,51,23],[3,36,12,8,37,13],[2,116,92,2,117,93],[6,58,36,2,59,37],[4,46,20,6,47,21],[7,42,14,4,43,15],[4,133,107],[8,59,37,1,60,38],[8,44,20,4,45,21],[12,33,11,4,34,12],[3,145,115,1,146,116],[4,64,40,5,65,41],[11,36,16,5,37,17],[11,36,12,5,37,13],[5,109,87,1,110,88],[5,65,41,5,66,42],[5,54,24,7,55,25],[11,36,12,7,37,13],[5,122,98,1,123,99],[7,73,45,3,74,46],[15,43,19,2,44,20],[3,45,15,13,46,16],[1,135,107,5,136,108],[10,74,46,1,75,47],[1,50,22,15,51,23],[2,42,14,17,43,15],[5,150,120,1,151,121],[9,69,43,4,70,44],[17,50,22,1,51,23],[2,42,14,19,43,15],[3,141,113,4,142,114],[3,70,44,11,71,45],[17,47,21,4,48,22],[9,39,13,16,40,14],[3,135,107,5,136,108],[3,67,41,13,68,42],[15,54,24,5,55,25],[15,43,15,10,44,16],[4,144,116,4,145,117],[17,68,42],[17,50,22,6,51,23],[19,46,16,6,47,17],[2,139,111,7,140,112],[17,74,46],[7,54,24,16,55,25],[34,37,13],[4,151,121,5,152,122],[4,75,47,14,76,48],[11,54,24,14,55,25],[16,45,15,14,46,16],[6,147,117,4,148,118],[6,73,45,14,74,46],[11,54,24,16,55,25],[30,46,16,2,47,17],[8,132,106,4,133,107],[8,75,47,13,76,48],[7,54,24,22,55,25],[22,45,15,13,46,16],[10,142,114,2,143,115],[19,74,46,4,75,47],[28,50,22,6,51,23],[33,46,16,4,47,17],[8,152,122,4,153,123],[22,73,45,3,74,46],[8,53,23,26,54,24],[12,45,15,28,46,16],[3,147,117,10,148,118],[3,73,45,23,74,46],[4,54,24,31,55,25],[11,45,15,31,46,16],[7,146,116,7,147,117],[21,73,45,7,74,46],[1,53,23,37,54,24],[19,45,15,26,46,16],[5,145,115,10,146,116],[19,75,47,10,76,48],[15,54,24,25,55,25],[23,45,15,25,46,16],[13,145,115,3,146,116],[2,74,46,29,75,47],[42,54,24,1,55,25],[23,45,15,28,46,16],[17,145,115],[10,74,46,23,75,47],[10,54,24,35,55,25],[19,45,15,35,46,16],[17,145,115,1,146,116],[14,74,46,21,75,47],[29,54,24,19,55,25],[11,45,15,46,46,16],[13,145,115,6,146,116],[14,74,46,23,75,47],[44,54,24,7,55,25],[59,46,16,1,47,17],[12,151,121,7,152,122],[12,75,47,26,76,48],[39,54,24,14,55,25],[22,45,15,41,46,16],[6,151,121,14,152,122],[6,75,47,34,76,48],[46,54,24,10,55,25],[2,45,15,64,46,16],[17,152,122,4,153,123],[29,74,46,14,75,47],[49,54,24,10,55,25],[24,45,15,46,46,16],[4,152,122,18,153,123],[13,74,46,32,75,47],[48,54,24,14,55,25],[42,45,15,32,46,16],[20,147,117,4,148,118],[40,75,47,7,76,48],[43,54,24,22,55,25],[10,45,15,67,46,16],[19,148,118,6,149,119],[18,75,47,31,76,48],[34,54,24,34,55,25],[20,45,15,61,46,16]],r=function(t,r){var e={};return e.totalCount=t,e.dataCount=r,e},e={};return e.getRSBlocks=function(e,n){var o=function(r,e){switch(e){case g.L:return t[4*(r-1)+0];case g.M:return t[4*(r-1)+1];case g.Q:return t[4*(r-1)+2];case g.H:return t[4*(r-1)+3];default:return}}(e,n);if(void 0===o)throw"bad rs block @ typeNumber:"+e+"/errorCorrectionLevel:"+n;for(var i=o.length/3,a=[],u=0;u<i;u+=1)for(var f=o[3*u+0],c=o[3*u+1],l=o[3*u+2],h=0;h<f;h+=1)a.push(r(c,l));return a},e}(),b=function(){var t=[],r=0,e={getBuffer:function(){return t},getAt:function(r){var e=Math.floor(r/8);return 1==(t[e]>>>7-r%8&1)},put:function(t,r){for(var n=0;n<r;n+=1)e.putBit(1==(t>>>r-n-1&1))},getLengthInBits:function(){return r},putBit:function(e){var n=Math.floor(r/8);t.length<=n&&t.push(0),e&&(t[n]|=128>>>r%8),r+=1}};return e},M=function(t){var r=a,e=t,n={getMode:function(){return r},getLength:function(t){return e.length},write:function(t){for(var r=e,n=0;n+2<r.length;)t.put(o(r.substring(n,n+3)),10),n+=3;n<r.length&&(r.length-n==1?t.put(o(r.substring(n,n+1)),4):r.length-n==2&&t.put(o(r.substring(n,n+2)),7))}},o=function(t){for(var r=0,e=0;e<t.length;e+=1)r=10*r+i(t.charAt(e));return r},i=function(t){if("0"<=t&&t<="9")return t.charCodeAt(0)-"0".charCodeAt(0);throw"illegal char :"+t};return n},x=function(t){var r=u,e=t,n={getMode:function(){return r},getLength:function(t){return e.length},write:function(t){for(var r=e,n=0;n+1<r.length;)t.put(45*o(r.charAt(n))+o(r.charAt(n+1)),11),n+=2;n<r.length&&t.put(o(r.charAt(n)),6)}},o=function(t){if("0"<=t&&t<="9")return t.charCodeAt(0)-"0".charCodeAt(0);if("A"<=t&&t<="Z")return t.charCodeAt(0)-"A".charCodeAt(0)+10;switch(t){case" ":return 36;case"$":return 37;case"%":return 38;case"*":return 39;case"+":return 40;case"-":return 41;case".":return 42;case"/":return 43;case":":return 44;default:throw"illegal char :"+t}};return n},m=function(r){var e=f,n=t.stringToBytes(r),o={getMode:function(){return e},getLength:function(t){return n.length},write:function(t){for(var r=0;r<n.length;r+=1)t.put(n[r],8)}};return o},L=function(r){var e=c,n=t.stringToBytesFuncs.SJIS;if(!n)throw"sjis not supported.";!function(){var t=n("友");if(2!=t.length||38726!=(t[0]<<8|t[1]))throw"sjis not supported."}();var o=n(r),i={getMode:function(){return e},getLength:function(t){return~~(o.length/2)},write:function(t){for(var r=o,e=0;e+1<r.length;){var n=(255&r[e])<<8|255&r[e+1];if(33088<=n&&n<=40956)n-=33088;else{if(!(57408<=n&&n<=60351))throw"illegal char at "+(e+1)+"/"+n;n-=49472}n=192*(n>>>8&255)+(255&n),t.put(n,13),e+=2}if(e<r.length)throw"illegal char at "+(e+1)}};return i},D=function(){var t=[],r={writeByte:function(r){t.push(255&r)},writeShort:function(t){r.writeByte(t),r.writeByte(t>>>8)},writeBytes:function(t,e,n){e=e||0,n=n||t.length;for(var o=0;o<n;o+=1)r.writeByte(t[o+e])},writeString:function(t){for(var e=0;e<t.length;e+=1)r.writeByte(t.charCodeAt(e))},toByteArray:function(){return t},toString:function(){var r="";r+="[";for(var e=0;e<t.length;e+=1)e>0&&(r+=","),r+=t[e];return r+="]"}};return r},S=function(t){var r=t,e=0,n=0,o=0,i={read:function(){for(;o<8;){if(e>=r.length){if(0==o)return-1;throw"unexpected end of file./"+o}var t=r.charAt(e);if(e+=1,"="==t)return o=0,-1;t.match(/^\s$/)||(n=n<<6|a(t.charCodeAt(0)),o+=6)}var i=n>>>o-8&255;return o-=8,i}},a=function(t){if(65<=t&&t<=90)return t-65;if(97<=t&&t<=122)return t-97+26;if(48<=t&&t<=57)return t-48+52;if(43==t)return 62;if(47==t)return 63;throw"c:"+t};return i},I=function(t,r,e){for(var n=function(t,r){var e=t,n=r,o=new Array(t*r),i={setPixel:function(t,r,n){o[r*e+t]=n},write:function(t){t.writeString("GIF87a"),t.writeShort(e),t.writeShort(n),t.writeByte(128),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(255),t.writeByte(255),t.writeByte(255),t.writeString(","),t.writeShort(0),t.writeShort(0),t.writeShort(e),t.writeShort(n),t.writeByte(0);var r=a(2);t.writeByte(2);for(var o=0;r.length-o>255;)t.writeByte(255),t.writeBytes(r,o,255),o+=255;t.writeByte(r.length-o),t.writeBytes(r,o,r.length-o),t.writeByte(0),t.writeString(";")}},a=function(t){for(var r=1<<t,e=1+(1<<t),n=t+1,i=u(),a=0;a<r;a+=1)i.add(String.fromCharCode(a));i.add(String.fromCharCode(r)),i.add(String.fromCharCode(e));var f,c,g,l=D(),h=(f=l,c=0,g=0,{write:function(t,r){if(t>>>r!=0)throw"length over";for(;c+r>=8;)f.writeByte(255&(t<<c|g)),r-=8-c,t>>>=8-c,g=0,c=0;g|=t<<c,c+=r},flush:function(){c>0&&f.writeByte(g)}});h.write(r,n);var s=0,v=String.fromCharCode(o[s]);for(s+=1;s<o.length;){var d=String.fromCharCode(o[s]);s+=1,i.contains(v+d)?v+=d:(h.write(i.indexOf(v),n),i.size()<4095&&(i.size()==1<<n&&(n+=1),i.add(v+d)),v=d)}return h.write(i.indexOf(v),n),h.write(e,n),h.flush(),l.toByteArray()},u=function(){var t={},r=0,e={add:function(n){if(e.contains(n))throw"dup key:"+n;t[n]=r,r+=1},size:function(){return r},indexOf:function(r){return t[r]},contains:function(r){return void 0!==t[r]}};return e};return i}(t,r),o=0;o<r;o+=1)for(var i=0;i<t;i+=1)n.setPixel(i,o,e(i,o));var a=D();n.write(a);for(var u=function(){var t=0,r=0,e=0,n="",o={},i=function(t){n+=String.fromCharCode(a(63&t))},a=function(t){if(t<0);else{if(t<26)return 65+t;if(t<52)return t-26+97;if(t<62)return t-52+48;if(62==t)return 43;if(63==t)return 47}throw"n:"+t};return o.writeByte=function(n){for(t=t<<8|255&n,r+=8,e+=1;r>=6;)i(t>>>r-6),r-=6},o.flush=function(){if(r>0&&(i(t<<6-r),t=0,r=0),e%3!=0)for(var o=3-e%3,a=0;a<o;a+=1)n+="="},o.toString=function(){return n},o}(),f=a.toByteArray(),c=0;c<f.length;c+=1)u.writeByte(f[c]);return u.flush(),"data:image/gif;base64,"+u};return t}();qrcode.stringToBytesFuncs["UTF-8"]=function(t){return function(t){for(var r=[],e=0;e<t.length;e++){var n=t.charCodeAt(e);n<128?r.push(n):n<2048?r.push(192|n>>6,128|63&n):n<55296||n>=57344?r.push(224|n>>12,128|n>>6&63,128|63&n):(e++,n=65536+((1023&n)<<10|1023&t.charCodeAt(e)),r.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|63&n))}return r}(t)},function(t){"function"==typeof define&&define.amd?define([],t):"object"==typeof exports&&(module.exports=t())}(function(){return qrcode});
