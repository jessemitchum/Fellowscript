/* Fellowscript slides: turns one lesson step into a screen for a TV or projector.
   Used by the app's presenter view and by tv.html, which gets the same data over a live channel.
   Everything shown comes in as plain data and is escaped here. */
(function () {
  const E = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const LOGO = '<img src="icon.svg" alt="" width="34" height="34">';
  const AV = (p, cls) => `<span class="fsav${cls ? " " + cls : ""}" style="--pc:${E(p.col || "#3f8f7b")}">${E(p.ini || "?")}</span>`;
  const words = (it, hl) => { const on = new Set(hl || []), gl = new Set(it.gl || []); return String(it.t || "").split(/\s+/).filter(Boolean).map((w, k) => on.has(k) ? `<mark data-w="${k}">${E(w)}</mark>` : gl.has(k) ? `<mark class="g" data-w="${k}">${E(w)}</mark>` : `<span data-w="${k}">${E(w)}</span>`).join(" "); };
  const verses = (pass, dimAfter) => (pass && pass.items || []).map(it => `<span class="fsvv"><sup>${it.v}</sup>${words(it, it.hl)}</span>`).join(" ");
  const eyebrow = t => t ? `<div class="fsey">${E(t)}</div>` : "";
  function top(d) {
    const n = d.n || 0, i = d.i || 0;
    return `<header class="fstop">${LOGO}<b>${E(d.title)}</b><span class="fspp">${E(d.passage || "")}</span><span class="fssp"></span>${n > 1 ? `<span class="fsdots">${Array.from({ length: Math.min(n, 14) }, (_, k) => `<i class="${k === i ? "on" : k < i ? "d" : ""}"></i>`).join("")}</span><span class="fscnt">${i + 1} of ${n}</span>` : ""}</header>`;
  }
  function foot(d) {
    const j = d.join || {};
    return `<footer class="fsfoot">${j.qr ? `<span class="fsqr">${j.qr}</span>` : ""}<span class="fsjoin">${j.code ? `Join on your phone: <b>${E(j.host || "")}</b> · code <b>${E(j.code)}</b>` : `Follow along at <b>${E(j.host || "")}</b>`}</span><span class="fssp"></span>${d.here ? `<span>${d.here} here</span>` : ""}</footer>`;
  }
  function cover(d) {
    const c = d.lobby || {};
    return `<div class="fsslide fscover"><div class="fscv">${eyebrow([c.group, c.date].filter(Boolean).join(" · "))}<h1>${E(d.title)}</h1>${d.passage ? `<p class="fscvp">${E(d.passage)}</p>` : ""}
      <div class="fscvb"><div class="fspeople">${(c.people || []).slice(0, 12).map(p => AV(p)).join("")}${d.here ? `<span>${d.here} here</span>` : ""}</div><span class="fssp"></span>${d.join && d.join.qr ? `<div class="fscvqr">${d.join.qr}<span>Scan to follow<br>along on your phone${d.join.code ? `<br><small>code ${E(d.join.code)}</small>` : ""}</span></div>` : ""}</div></div></div>`;
  }
  function body(d) {
    const s = d.step || {};
    if (d.compare) {
      const col = (p, sub) => `<div class="fscol">${eyebrow(p.label)}${sub ? `<div class="fssub">${E(sub)}</div>` : ""}<p class="fsserif">${verses(p)}</p></div>`;
      return `<div class="fsslide fscmp"><h2>${E(s.title || "")}</h2><div class="fscmpr">${col(d.compare.a)}<span class="fsarrow" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>${col(d.compare.b)}</div>${s.body ? `<p class="fsnote">${E(s.body)}</p>` : ""}</div>`;
    }
    if (d.cloud) {
      const mx = Math.max(1, ...d.cloud.words.map(w => w[1]));
      return `<div class="fsslide fsq"><div class="fsqh"><div>${eyebrow(s.label)}<h2>${E(s.title)}</h2></div><span>${d.cloud.count} answer${d.cloud.count === 1 ? "" : "s"}</span></div>
        <div class="fscloud">${d.cloud.words.length ? d.cloud.words.map(([w, c], k) => `<span class="fsw w${k % 4}" style="font-size:${(1.1 + 3 * c / mx).toFixed(2)}em">${E(w)}</span>`).join("") : `<p class="fswait">Words will appear here as people send them.</p>`}</div></div>`;
    }
    if (d.poll) {
      const mx = Math.max(1, ...d.poll.opts.map(o => o[1])), tot = d.poll.opts.reduce((a, o) => a + o[1], 0) || 0;
      return `<div class="fsslide fsq"><div class="fsqh"><div>${eyebrow(s.label)}<h2>${E(s.title)}</h2></div><span>${d.poll.count} answer${d.poll.count === 1 ? "" : "s"}</span></div>
        <div class="fspoll">${d.poll.opts.map(([o, c]) => `<div class="fsbar${c === mx && c ? " fswin" : ""}"><span class="fsbl">${E(o)}</span><span class="fsbt"><i style="width:${tot ? Math.round(c / tot * 100) : 0}%"></i></span><b>${tot ? Math.round(c / tot * 100) : 0}%</b></div>`).join("")}</div></div>`;
    }
    if (d.msx) {
      const M = d.msx, top = M.hot[0];
      return `<div class="fsslide fsms"><div class="fsmsp">${d.verses ? `<div class="fsey">${E(d.verses.label)}</div><div class="fsmst">${verses(d.verses)}</div>` : ""}${top ? `<span class="fshot">${M.hot.map(([w, c]) => `<span><b>${E(w)}</b> ${c} ${c === 1 ? "person" : "people"}</span>`).join("")}</span>` : ""}</div>
        <div class="fsmsr"><div class="fsph">${["o", "i", "a"].map(k => `<span class="${k === M.ph ? "on" : ""}">${{ o: "Observe", i: "Interpret", a: "Apply" }[k]}</span>`).join("")}</div><h2>${E(M.prompt)}</h2>
        <div class="fsobs">${M.obs.length ? M.obs.map(a => `<div class="fsob${a.spot ? " spot" : ""}">${a.ini ? AV(a) : ""}<p>${E(a.body)}</p></div>`).join("") : `<p class="fswait">What people notice will appear here.</p>`}</div></div></div>`;
    }
    if (d.answers && d.answers.list.length) {
      const L = d.answers.list, sp = L.find(a => a.spot), rest = L.filter(a => a !== sp).slice(0, sp ? 4 : 6);
      const card = (a, big) => `<div class="fsans${big ? " spot" : ""}">${a.ini ? AV(a) : ""}<div>${a.name ? `<b>${E(a.name)}</b>` : ""}<p>${E(a.body)}</p></div></div>`;
      return `<div class="fsslide fsq"><div class="fsqh"><div>${eyebrow(s.label)}<h2>${E(s.title)}</h2></div><span>${d.answers.count} of ${d.answers.total} answered</span></div>
        <div class="fswall${sp && rest.length ? " hasspot" : ""} n${rest.length + (sp ? 1 : 0)}">${sp ? card(sp, true) : ""}${rest.map(a => card(a)).join("")}</div></div>`;
    }
    if (d.pray) {
      const P = d.pray;
      return `<div class="fsslide fspray"><div class="fspl">${eyebrow(s.label)}<h2>${E(s.title)}</h2>${s.body ? `<p class="fsbody">${E(s.body)}</p>` : ""}${P.list.length ? `<ul class="fsreq">${P.list.map(r => `<li>${r.ini ? AV(r) : '<span class="fsav none"></span>'}<span>${E(r.body)}</span></li>`).join("")}</ul>` : ""}</div>
        ${P.next ? `<div class="fspr"><div class="fsnext">${eyebrow("Next week")}<b>${E(P.next)}</b>${P.nextSub ? `<span>${E(P.nextSub)}</span>` : ""}</div><div class="fssaved">Tonight’s notes and answers are saved in the app.<small>Missed something? It’s all there.</small></div></div>` : ""}</div>`;
    }
    if (d.vid) return `<div class="fsslide fsvid"><div class="fsvidf">${d.vid.kind === "drive" ? "" : ""}</div><div class="fsvidc">${eyebrow(s.label)}<h2>${E(s.title)}</h2>${d.vid.credit ? `<span class="fscred">${E(d.vid.credit)}</span>` : ""}</div></div>`;
    if (d.img) return `<div class="fsslide fsimg"><img src="${E(d.img)}" alt="" referrerpolicy="no-referrer"><div class="fsimgc">${eyebrow(s.label)}<h2>${E(s.title)}</h2></div></div>`;
    const pass = d.verses;
    if (pass && (!s.body || pass.items.length > 2) && s.kind !== "q") {
      return `<div class="fsslide fsscr">${d.hlBy ? `<div class="fshlby">${E(d.hlBy)} is highlighting</div>` : ""}${eyebrow(pass.label + (s.title ? " · " + s.title : ""))}<p class="fsserif${pass.items.length > 5 ? " cols" : ""}">${verses(pass)}</p>${s.body ? `<p class="fsnote">${E(s.body)}</p>` : ""}</div>`;
    }
    return `<div class="fsslide fssplit">${pass ? `<div class="fsvbox">${eyebrow(pass.label)}<p class="fsserif">${verses(pass)}</p></div>` : ""}<div class="fstext">${eyebrow(s.label)}<h2>${E(s.title)}</h2>${s.body ? `<p class="fsbody">${E(s.body)}</p>` : ""}${d.answers ? `<p class="fscount">${d.answers.count} ${d.answers.count === 1 ? "person has" : "people have"} answered</p>` : ""}</div></div>`;
  }

  /* ---------- v3.6 video: YouTube, Vimeo and Google Drive links, played in their own player ---------- */
  const secs = t => { t = String(t || "").trim(); if (!t) return 0; if (/^\d+$/.test(t)) return +t; let m = t.match(/^(?:(\d+):)?(\d{1,2}):(\d{2})$/); if (m) return (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3]; m = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
  window.fsSecs = secs;
  window.fsVid = function (url, start, end) {
    let x; try { x = new URL(String(url || "").trim()); } catch (e) { return null; }
    if (x.protocol !== "https:") return null;
    const h = x.hostname.replace(/^(www|m)\./, ""), st = Math.max(0, +start || 0), en = Math.max(0, +end || 0);
    let id = null;
    if (h === "youtu.be") id = x.pathname.slice(1).split("/")[0];
    else if (/^(youtube\.com|youtube-nocookie\.com|music\.youtube\.com)$/.test(h)) { if (x.pathname === "/watch") id = x.searchParams.get("v"); else { const m = x.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{6,20})/); if (m) id = m[1]; } }
    if (id && /^[\w-]{6,20}$/.test(id)) {
      const t = st || secs(x.searchParams.get("t") || x.searchParams.get("start") || "");
      const q = new URLSearchParams({ enablejsapi: "1", rel: "0", playsinline: "1", modestbranding: "1" }); if (t) q.set("start", t); if (en > t) q.set("end", en);
      return { kind: "yt", id, start: t, name: "YouTube", src: `https://www.youtube-nocookie.com/embed/${id}?${q}`, thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` };
    }
    if (h === "vimeo.com" || h === "player.vimeo.com") {
      const m = x.pathname.match(/^\/(?:video\/)?(\d{5,12})(?:\/([0-9a-f]{6,20}))?/);
      if (m) { const q = new URLSearchParams({ api: "1", playsinline: "1", dnt: "1" }), hh = m[2] || x.searchParams.get("h"); if (hh && /^[0-9a-f]{6,20}$/.test(hh)) q.set("h", hh); return { kind: "vimeo", id: m[1], start: st, name: "Vimeo", src: `https://player.vimeo.com/video/${m[1]}?${q}${st ? "#t=" + st + "s" : ""}`, thumb: "" }; }
    }
    if (h === "drive.google.com") {
      const m = x.pathname.match(/\/file\/d\/([\w-]{10,80})/), fid = m ? m[1] : x.searchParams.get("id");
      if (fid && /^[\w-]{10,80}$/.test(fid)) return { kind: "drive", id: fid, start: 0, name: "Google Drive", src: `https://drive.google.com/file/d/${fid}/preview`, thumb: "" };
    }
    return null;
  };
  /* play / pause / restart a player in an iframe, by message (no extra scripts needed) */
  window.fsVidCmd = function (ifr, c, start) {
    if (!ifr || !ifr.contentWindow) return;
    const k = ifr.dataset.kind, w = ifr.contentWindow, st = +start || 0;
    const yt = (f, a) => w.postMessage(JSON.stringify({ event: "command", func: f, args: a || [] }), "*");
    const vm = (m, v) => w.postMessage(JSON.stringify(v === undefined ? { method: m } : { method: m, value: v }), "*");
    if (k === "yt") { if (c === "restart") { yt("seekTo", [st, true]); yt("playVideo"); } else yt(c === "pause" ? "pauseVideo" : "playVideo"); }
    else if (k === "vimeo") { if (c === "restart") { vm("setCurrentTime", st); vm("play"); } else vm(c === "pause" ? "pause" : "play"); }
  };
  window.fsVidFrame = function (v, title) {
    const f = document.createElement("iframe");
    f.className = "fsvifr"; f.dataset.src = v.src; f.dataset.kind = v.kind; f.src = v.src; f.title = title || "Video";
    f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true; f.referrerPolicy = "strict-origin-when-cross-origin";
    return f;
  };
  /* show a slide in a box, keeping a playing video alive when only the words around it change */
  window.fsMount = function (root, d) {
    const v = d && !d.blank && !d.cover && d.vid, html = window.fsSlideHTML(d), cur = root.querySelector("iframe.fsvifr");
    if (v && cur && cur.dataset.src === v.src && root.firstElementChild) {
      const tmp = document.createElement("div"); tmp.innerHTML = html;
      const nd = tmp.firstElementChild, od = root.firstElementChild;
      od.setAttribute("style", nd.getAttribute("style") || "");
      for (const sel of [".fstop", ".fsfoot", ".fsvidc"]) { const a = od.querySelector(sel), b = nd.querySelector(sel); if (a && b) a.replaceWith(b); }
    } else {
      root.innerHTML = html; root.dataset.vcmd = "";
      const box = root.querySelector(".fsvidf");
      if (box && v) { const f = window.fsVidFrame(v, d.step && d.step.title); box.append(f); f.addEventListener("load", () => { f.dataset.ready = "1"; if (root.dataset.vpend) { const [c, st] = root.dataset.vpend.split("|"); setTimeout(() => window.fsVidCmd(f, c, st), 600); root.dataset.vpend = ""; } }); }
    }
    if (v && v.cmd && v.cmd.at && String(v.cmd.at) !== root.dataset.vcmd) {
      root.dataset.vcmd = String(v.cmd.at);
      if (Date.now() - v.cmd.at < 120000) {
        const f = root.querySelector("iframe.fsvifr");
        if (f && f.dataset.ready) window.fsVidCmd(f, v.cmd.c, v.start); else root.dataset.vpend = v.cmd.c + "|" + (v.start || 0);
      }
    }
  };
  window.fsSlideHTML = function (d) {
    if (!d) return "";
    const sc = Math.max(.8, Math.min(1.4, +d.scale || 1));
    if (d.blank) return `<div class="fsdeck fsblank" style="--fs:${sc}">${LOGO}</div>`;
    if (d.cover) return `<div class="fsdeck" style="--fs:${sc}">${cover(d)}</div>`;
    return `<div class="fsdeck" style="--fs:${sc}">${top(d)}<main class="fsmain">${body(d)}</main>${foot(d)}</div>`;
  };
})();
