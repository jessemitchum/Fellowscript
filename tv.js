/* Fellowscript TV screen: shows a code, pairs with one leader's phone, then shows what it sends.
   No sign-in: the phone sends finished slides over a short-lived live channel named by the code. */
(function () {
  const root = document.getElementById("tv"), CFG = window.MIMETES_CONFIG || {};
  const E = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const brand = '<div class="tvbrand"><img src="icon.svg" alt=""><span>fellow<i>script</i></span></div>';
  if (!(window.supabase && CFG.supabaseUrl && CFG.supabaseAnonKey)) { root.innerHTML = `<div class="tvpair">${brand}<p>This screen can’t connect right now.</p></div>`; return; }
  const SB = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  let code = "", ch = null, sid = null, who = "", last = null, heard = 0, made = 0, lostShown = false;
  const newCode = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(100000 + a[0] % 900000); };
  const send = m => { try { ch && ch.send({ type: "broadcast", event: "m", payload: m }); } catch (e) {} };
  function showCode(note) {
    root.innerHTML = `<div class="tvpair">${brand}<p>On the leader’s phone, tap <b>Show on a TV</b> and enter</p><div class="tvdig">${[...code.slice(0, 3)].map(d => `<span>${d}</span>`).join("")}<span class="gap"></span>${[...code.slice(3)].map(d => `<span>${d}</span>`).join("")}</div><p class="tvsmall">${E(note || "Keep this page open. The lesson will appear here.")}</p></div>`;
  }
  function render() { if (last && window.fsSlideHTML) root.innerHTML = window.fsSlideHTML(last); }
  function start() {
    if (ch) { try { SB.removeChannel(ch); } catch (e) {} }
    code = newCode(); sid = null; who = ""; last = null; made = Date.now(); lostShown = false;
    showCode();
    ch = SB.channel("tv-" + code, { config: { broadcast: { self: false } } });
    ch.on("broadcast", { event: "m" }, ({ payload: p }) => {
      if (!p || typeof p !== "object" || typeof p.sid !== "string") return;
      if (p.t === "pair") {
        // One leader at a time. Another phone can take over only if the first has gone quiet.
        if (sid && p.sid !== sid && Date.now() - heard < 45000) { send({ t: "busy", sid }); return; }
        sid = p.sid; who = String(p.name || "").slice(0, 40); heard = Date.now(); lostShown = false;
        send({ t: "ok", sid });
        if (!last) root.innerHTML = `<div class="tvpair">${brand}<p>Connected${who ? ` to <b>${E(who)}</b>` : ""}.</p><p class="tvsmall">The lesson will appear in a moment.</p></div>`;
        return;
      }
      if (p.sid !== sid) return;
      heard = Date.now();
      if (p.t === "slide" && p.d && typeof p.d === "object") { last = p.d; lostShown = false; render(); }
      else if (p.t === "bye") start();
    }).subscribe(st => { if (/CHANNEL_ERROR|TIMED_OUT/.test(st)) { root.innerHTML = `<div class="tvpair">${brand}<p>Can’t reach the internet. Trying again…</p></div>`; setTimeout(start, 5000); } });
  }
  setInterval(() => {
    if (sid) { send({ t: "alive", sid }); if (Date.now() - heard > 90000 && !lostShown) { lostShown = true; showCode(`Lost touch with ${who || "the leader’s phone"}. They can connect again with this code.`); sid = null; } }
    else if (Date.now() - made > 15 * 60000) start();   // fresh code every 15 minutes while waiting
  }, 3000);
  // Full screen and keep the screen awake
  const fs = () => { const el = document.documentElement; if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(() => {}); };
  document.addEventListener("click", fs);
  document.addEventListener("keydown", e => { if (e.key === "f" || e.key === "F") fs(); });
  document.addEventListener("fullscreenchange", () => { const h = document.getElementById("tvfs"); if (h) h.style.display = document.fullscreenElement ? "none" : ""; });
  let lock = null; const wake = async () => { try { if ("wakeLock" in navigator && !lock) { lock = await navigator.wakeLock.request("screen"); lock.addEventListener("release", () => { lock = null; }); } } catch (e) {} };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") wake(); });
  wake(); start();
  setTimeout(() => { const h = document.getElementById("tvfs"); if (h) h.style.opacity = "0"; }, 10000);
})();
