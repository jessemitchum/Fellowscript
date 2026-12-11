/* Circle One Word · fellowscript.org/circle
   One verse a week (circle-weeks.js). Tap the word that stands out, say why if you like, and see what
   everyone else circled. No account: each device keeps a random id so it gets one vote a week. */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  const E = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const uuid = () => { try { return crypto.randomUUID(); } catch (e) { return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => (Math.random() * 16 | 0).toString(16)); } };

  /* this week: the Monday of today, in the reader's own time zone */
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const monday = (d => { d = new Date(d.getFullYear(), d.getMonth(), d.getDate()); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; })(new Date());
  const WEEKS = window.FS_CIRCLE_WEEKS || [];
  const q = new URLSearchParams(location.search);
  let wk = WEEKS.find(w => w.week === (q.get("week") || ymd(monday)));
  if (!wk && WEEKS.length) {
    const first = new Date(WEEKS[0].week + "T00:00:00"), n = Math.round((monday - first) / 6048e5);
    wk = { ...WEEKS[((n % WEEKS.length) + WEEKS.length) % WEEKS.length], week: ymd(monday) };
  }
  if (!wk) return;
  const words = wk.text.split(/\s+/);
  const bare = w => w.replace(/^[“‘"'(\[]+|[”’"'),.;:!?\]]+$/g, "");

  let device = store.get("fs-circle-device"); if (!device) { device = uuid(); store.set("fs-circle-device", device); }
  const mineKey = "fs-circle-" + wk.week;
  let mine = store.get(mineKey), pick = mine ? mine.w : null, results = null;

  const cfg = window.MIMETES_CONFIG || {};
  const SB = cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false } }) : null;

  const app = $("#circle");
  $("#ref").textContent = wk.ref;
  document.title = `Which word would you circle? ${wk.ref} · Fellowscript`;

  const verseHTML = (mode) => {
    const counts = results && results.counts || {}, max = Math.max(1, ...Object.values(counts).map(Number));
    return words.map((w, i) => {
      const n = +counts[i] || 0, me = i === pick;
      const heat = mode === "res" && n ? ` style="--h:${(0.1 + 0.5 * n / max).toFixed(2)}"` : "";
      return `<button class="cw${me ? " on" : ""}${mode === "res" && n ? " hot" : ""}" data-i="${i}"${heat} aria-pressed="${me}"${mode === "res" ? ` aria-label="${E(bare(w))}: ${n} ${n === 1 ? "person" : "people"}"` : ""}>${E(w)}</button>`;
    }).join(" ");
  };

  function pickView() {
    document.body.classList.remove("res");
    app.innerHTML = `<p class="ask">Which word stands out to you?</p>
      <div class="paper"><div class="verse" role="group" aria-label="${E(wk.ref)}, tap a word to circle it">${verseHTML("pick")}</div><div class="vref">${E(wk.ref)} · Berean Standard Bible</div></div>
      <p class="hint">${pick == null ? "Tap a word to circle it. No sign-up." : "Tap another word to change it."}</p>
      <label class="why">Why that word? <span>(optional)</span><textarea id="why" maxlength="140" rows="2" placeholder="A few words about why it stood out">${E(mine && mine.r || "")}</textarea></label>
      <button class="go" id="go"${pick == null ? " disabled" : ""}>${pick == null ? "Circle a word" : `Circle “${E(bare(words[pick]))}”`}</button>
      <p class="fine">Reasons are shown only after a quick review. We don’t ask for your name.</p>`;
  }
  function resView(note) {
    const counts = results && results.counts || {}, total = results ? +results.total || 0 : 0;
    const ranked = Object.entries(counts).map(([i, n]) => [+i, +n]).sort((a, b) => b[1] - a[1]);
    // the same word twice in a verse counts as one word in the list
    const byWord = new Map(); for (const [i, n] of ranked) { const k = bare(words[i]).toLowerCase(); byWord.set(k, (byWord.get(k) || 0) + n); }
    const list = [...byWord].sort((a, b) => b[1] - a[1]).slice(0, 5), top = list.length ? list[0][1] : 1;
    const myWord = pick != null ? bare(words[pick]) : "", myN = myWord ? byWord.get(myWord.toLowerCase()) || 0 : 0;
    const pct = total ? Math.round(100 * myN / total) : 0;
    const topW = list.length ? list[0][0] : "", mine1 = myWord.toLowerCase();
    const head = pick != null ? `You circled <span class="cwd">${E(myWord)}</span>` : !total ? "Be the first to circle a word this week." : `${total.toLocaleString()} ${total === 1 ? "person has" : "people have"} circled a word.`;
    const sub = pick == null || !total ? "" : total === 1 && myN ? "You’re the first this week." : myN <= 1 ? `You’re the only one so far. Most circled “${E(topW)}.”` : topW === mine1 ? `So did ${pct}% of people. It’s the most circled word.` : `So did ${pct}% of people. Most circled “${E(topW)}.”`;
    const days = Math.max(1, Math.ceil((monday.getTime() + 6048e5 - Date.now()) / 864e5));
    const reasons = (results && results.reasons || []).filter(r => r && r.t);
    document.body.classList.add("res");
    app.innerHTML = `<div class="rhd"><span class="count">${E(wk.ref)}${total ? ` · ${total.toLocaleString()} ${total === 1 ? "person" : "people"}` : ""}</span><span class="nxt">${days === 1 ? "New verse tomorrow" : `New verse in ${days} days`}</span></div>
      <h2>${head}</h2>${sub ? `<p class="sub">${sub}</p>` : ""}${note ? `<p class="note">${E(note)}</p>` : ""}
      <div class="paper"><div class="verse res">${verseHTML("res")}</div><div class="vref">${E(wk.ref)} · Berean Standard Bible</div></div>
      ${list.length ? `<div class="bars">${list.map(([w, n]) => `<div class="bar${w === myWord.toLowerCase() ? " me" : ""}"><span>${E(w)}</span><i><b style="width:${Math.round(100 * n / top)}%"></b></i><em>${total ? Math.round(100 * n / total) : 0}%</em></div>`).join("")}</div>` : ""}
      ${reasons.length ? `<div class="reasons">${reasons.slice(0, 4).map(r => `<blockquote>“${E(r.t)}” <cite>circled “${E(bare(words[r.w] || ""))}”</cite></blockquote>`).join("")}</div>` : ""}
      <div class="acts">${pick != null ? `<button class="go" id="share">Share my word</button>` : ""}<a class="sec" href="./#${E(wk.go || "")}">Read it in Fellowscript</a></div>
      <button class="link" id="again">${pick != null ? "Change my word" : "Circle a word"}</button>
      <p class="fine">A new verse every Monday. <a href="circle-poster">Print this week’s poster</a> for your church.</p>`;
  }

  async function load() {
    if (!SB) return;
    try { const { data, error } = await SB.rpc("circle_results", { p_week: wk.week }); if (!error) results = data; } catch (e) {}
  }
  async function vote() {
    const why = ($("#why") || {}).value || "", btn = $("#go");
    if (pick == null) return;
    btn.disabled = true; btn.textContent = "Circling…";
    mine = { w: pick, r: why.trim().slice(0, 140) }; store.set(mineKey, mine);
    let note = "";
    if (SB) {
      try {
        const { data, error } = await SB.rpc("circle_vote", { p_week: wk.week, p_device: device, p_word: pick, p_reason: mine.r || null });
        if (error) note = /too many/i.test(error.message) ? "Lots of votes from this connection already. Yours is saved on this phone; try again later."
          : /circle_vote|schema cache|function|does not exist/i.test(error.message || "") ? "Results aren’t switched on yet, so your word is saved on this phone only."
          : "We couldn’t reach the server, so your word is saved on this phone only.";
        else results = data;
      } catch (e) { note = "We couldn’t reach the server, so your word is saved on this phone only."; }
    } else note = "Results aren’t switched on yet, so your word is saved on this phone only.";
    resView(note); window.scrollTo({ top: 0 });
  }

  /* a picture for phone stories: "This week I circled ..." */
  function card() {
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1920;
    const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 400, 1920);
    g.addColorStop(0, "#2e6b5e"); g.addColorStop(1, "#1d453c"); x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
    const W = bare(words[pick]);
    x.fillStyle = "rgba(246,241,228,.8)"; x.font = "700 40px 'Plus Jakarta Sans',system-ui,sans-serif"; x.textBaseline = "top";
    x.fillText("THIS WEEK I CIRCLED", 96, 150);
    x.fillStyle = "#f6f1e4"; let size = 200; x.font = `italic 600 ${size}px Georgia,'Times New Roman',serif`;
    while (x.measureText(W).width > 820 && size > 90) { size -= 10; x.font = `italic 600 ${size}px Georgia,'Times New Roman',serif`; }
    const tw = x.measureText(W).width, cx = 540, cy = 470;
    x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(W, cx, cy);
    x.strokeStyle = "#e8b543"; x.lineWidth = 12; x.lineCap = "round"; x.beginPath();
    const rx = tw / 2 + 70, ry = size * 0.62;
    for (let a = -100; a <= 290; a += 4) { const t = a * Math.PI / 180, wob = 1 + 0.03 * Math.sin(t * 3); const px = cx + rx * wob * Math.cos(t), py = cy + ry * wob * Math.sin(t) + (a > 250 ? (a - 250) * 0.6 : 0); a === -100 ? x.moveTo(px, py) : x.lineTo(px, py); }
    x.stroke();
    x.textAlign = "left"; x.textBaseline = "top"; x.fillStyle = "rgba(246,241,228,.95)"; x.font = "400 54px Georgia,'Times New Roman',serif";
    const lines = []; let line = "";
    for (const w of wk.text.split(/\s+/)) { const t = line ? line + " " + w : w; if (x.measureText(t).width > 880) { lines.push(line); line = w; } else line = t; }
    if (line) lines.push(line);
    const show = lines.slice(0, 8); if (lines.length > 8) show[7] = show[7].replace(/\s*\S*$/, "…");
    show.forEach((l, i) => x.fillText(l, 96, 760 + i * 80));
    x.fillStyle = "rgba(246,241,228,.75)"; x.font = "600 40px 'Plus Jakarta Sans',system-ui,sans-serif";
    x.fillText(wk.ref, 96, 760 + show.length * 80 + 40);
    x.fillStyle = "rgba(246,241,228,.25)"; x.fillRect(96, 1560, 888, 3);
    x.fillStyle = "#f6f1e4"; x.font = "800 64px 'Plus Jakarta Sans',system-ui,sans-serif"; x.fillText("What would you circle?", 96, 1610);
    x.fillStyle = "#e8b543"; x.font = "700 46px 'Plus Jakarta Sans',system-ui,sans-serif"; x.fillText("fellowscript.org/circle", 96, 1712);
    return c;
  }
  async function share() {
    const c = card(), W = bare(words[pick]);
    const text = `This week I circled “${W}” in ${wk.ref}. What would you circle?`, url = "https://fellowscript.org/circle";
    const blob = await new Promise(r => c.toBlob(r, "image/png"));
    const file = blob && new File([blob], `circled-${W.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`, { type: "image/png" });
    try {
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: text + " " + url }); return; }
      if (navigator.share) { await navigator.share({ text, url }); return; }
    } catch (e) { if (e && e.name === "AbortError") return; }
    const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = file ? file.name : "circled.png"; document.body.append(a); a.click(); a.remove();
    try { await navigator.clipboard.writeText(text + " " + url); } catch (e) {}
    flash("Picture saved, and the link is copied");
  }
  function flash(t) { const f = $("#flash"); f.textContent = t; f.hidden = false; clearTimeout(flash.t); flash.t = setTimeout(() => { f.hidden = true; }, 3200); }

  app.addEventListener("click", e => {
    const w = e.target.closest(".cw");
    if (w && !w.closest(".res")) { pick = +w.dataset.i; const why = ($("#why") || {}).value; pickView(); if (why != null) $("#why").value = why; return; }
    if (e.target.closest("#go")) { vote(); return; }
    if (e.target.closest("#share")) { share(); return; }
    if (e.target.closest("#again")) { pickView(); window.scrollTo({ top: 0 }); }
  });
  (async () => { if (mine) { await load(); resView(); } else { pickView(); load(); } })();
})();
