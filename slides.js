/* Fellowscript slides: turns one lesson step into a screen for a TV or projector.
   Used by the app's presenter view and by tv.html, which gets the same data over a live channel.
   Everything shown comes in as plain data and is escaped here. */
(function () {
  const E = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const LOGO = '<img src="icon.svg" alt="" width="34" height="34">';
  const AV = (p, cls) => `<span class="fsav${cls ? " " + cls : ""}" style="--pc:${E(p.col || "#3f8f7b")}">${E(p.ini || "?")}</span>`;
  const words = (it, hl) => { const on = new Set(hl || []); return String(it.t || "").split(/\s+/).filter(Boolean).map((w, k) => on.has(k) ? `<mark data-w="${k}">${E(w)}</mark>` : `<span data-w="${k}">${E(w)}</span>`).join(" "); };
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
    if (d.img) return `<div class="fsslide fsimg"><img src="${E(d.img)}" alt="" referrerpolicy="no-referrer"><div class="fsimgc">${eyebrow(s.label)}<h2>${E(s.title)}</h2></div></div>`;
    const pass = d.verses;
    if (pass && (!s.body || pass.items.length > 2) && s.kind !== "q") {
      return `<div class="fsslide fsscr">${d.hlBy ? `<div class="fshlby">${E(d.hlBy)} is highlighting</div>` : ""}${eyebrow(pass.label + (s.title ? " · " + s.title : ""))}<p class="fsserif${pass.items.length > 5 ? " cols" : ""}">${verses(pass)}</p>${s.body ? `<p class="fsnote">${E(s.body)}</p>` : ""}</div>`;
    }
    return `<div class="fsslide fssplit">${pass ? `<div class="fsvbox">${eyebrow(pass.label)}<p class="fsserif">${verses(pass)}</p></div>` : ""}<div class="fstext">${eyebrow(s.label)}<h2>${E(s.title)}</h2>${s.body ? `<p class="fsbody">${E(s.body)}</p>` : ""}${d.answers ? `<p class="fscount">${d.answers.count} ${d.answers.count === 1 ? "person has" : "people have"} answered</p>` : ""}</div></div>`;
  }
  window.fsSlideHTML = function (d) {
    if (!d) return "";
    const sc = Math.max(.8, Math.min(1.4, +d.scale || 1));
    if (d.blank) return `<div class="fsdeck fsblank" style="--fs:${sc}">${LOGO}</div>`;
    if (d.cover) return `<div class="fsdeck" style="--fs:${sc}">${cover(d)}</div>`;
    return `<div class="fsdeck" style="--fs:${sc}">${top(d)}<main class="fsmain">${body(d)}</main>${foot(d)}</div>`;
  };
})();
