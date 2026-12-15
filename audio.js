/* Fellowscript · audio.js (v3.14)
   Listen to the passage: chapter audio for the BSB and KJV, streamed from OpenBible.com's free audio library.
   The verse being read is marked as it plays (estimated from verse lengths, since the recordings carry no verse timings). */
"use strict";

const AUD_HOST = "https://openbible.com/audio/";
const AUD_AB = "Gen Exo Lev Num Deu Jos Jdg Rut 1Sa 2Sa 1Ki 2Ki 1Ch 2Ch Ezr Neh Est Job Psa Pro Ecc Sng Isa Jer Lam Ezk Dan Hos Jol Amo Oba Jon Mic Nam Hab Zep Hag Zec Mal Mat Mrk Luk Jhn Act Rom 1Co 2Co Gal Eph Php Col 1Th 2Th 1Ti 2Ti Tts Phm Heb Jas 1Pe 2Pe 1Jn 2Jn 3Jn Jud Rev".split(" ");
/* voices: folder, file suffix, who reads */
const AUD_V = {
  souer: { tr: "BSB", dir: "souer", sfx: "", who: "Bob Souer" },
  hays: { tr: "BSB", dir: "hays", sfx: "_H", who: "Barry Hays" },
  kjv: { tr: "KJV", dir: "kjv", sfx: "", who: "OpenBible.com" }
};
const AUD_SPD = [0.75, 1, 1.25, 1.5];
const AUD_LEAD = 3.2; /* seconds of "John chapter 3" before verse 1 */

let AUD = null; /* {b,c,tr,voice,w:[cumulative weights],n} */
const audEl = new Audio();
audEl.preload = "none";

const audTr = () => (S.tr === "KJV" ? "KJV" : S.tr === "X" ? null : "BSB");
const audVoice = tr => (tr === "KJV" ? "kjv" : S.avoice === "hays" ? "hays" : "souer");
function audURL(voice, b, c) {
  const V = AUD_V[voice], n = String(b + 1).padStart(2, "0"), cc = String(c).padStart(3, "0");
  return `${AUD_HOST}${V.dir}/${V.tr}_${n}_${AUD_AB[b]}_${cc}${V.sfx}.mp3`;
}
const AUD_PLAY = '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" style="fill:currentColor;stroke:none"/></svg>';
const AUD_PAUSE = '<svg viewBox="0 0 24 24"><rect x="6.5" y="5" width="4" height="14" rx="1" style="fill:currentColor;stroke:none"/><rect x="13.5" y="5" width="4" height="14" rx="1" style="fill:currentColor;stroke:none"/></svg>';
const AUD_SPK = '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"/></svg>';
const AUD_X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';

/* the Listen button in the chapter heading; called at the end of render() */
function audHeader() {
  const h = $("#read .chh"); if (!h) return;
  const tr = audTr(), host = $(".msbar", h) || h;
  let btn = $(".alis", h);
  if (!tr) { if (btn) btn.remove(); return; }
  if (!btn) { btn = document.createElement("button"); btn.className = "msb alis"; btn.dataset.a = "alisten"; host.prepend(btn); }
  else if (btn.parentNode !== host || host.firstChild !== btn) host.prepend(btn);
  audState(); audMark(); audPlace();
}
async function audStart(b, c, tr, at = 0) {
  const voice = audVoice(tr);
  let w = null;
  try { const K = await book(b), vs = (K[tr] || [])[c - 1] || []; let s = 0; w = vs.map(t => (s += String(t).length + 18)); } catch (e) { w = []; }
  AUD = { b, c, tr, voice, w, n: w.length };
  audEl.src = audURL(voice, b, c);
  audEl.playbackRate = S.aspd || 1;
  if (at) audEl.currentTime = at;
  audBar(); audSession();
  try { await audEl.play(); } catch (e) { if (e && e.name !== "AbortError") { toast("Couldn't play the audio. Check your connection and try again."); } }
}
/* which verse is being read, estimated by verse length after the spoken heading */
function audVerse() {
  if (!AUD || !AUD.n || !isFinite(audEl.duration) || !audEl.duration) return 0;
  const lead = Math.min(AUD_LEAD, audEl.duration * 0.1), t = audEl.currentTime - lead;
  if (t < 0) return 0;
  const f = t / Math.max(1, audEl.duration - lead - 1.5), x = f * AUD.w[AUD.n - 1];
  for (let i = 0; i < AUD.n; i++) if (x < AUD.w[i]) return i + 1;
  return AUD.n;
}
let AUD_LASTV = 0, AUD_USCROLL = 0;
function audMark() {
  const v = AUD && !audEl.paused ? audVerse() : 0;
  const here = AUD && AUD.b === S.b && AUD.c === S.c;
  $$("#read .v.aon").forEach(x => { if (!here || +x.dataset.v !== v) x.classList.remove("aon"); });
  if (here && v) {
    const els = $$(`#read .v[data-v="${v}"]`);
    els.forEach(x => x.classList.add("aon"));
    if (v !== AUD_LASTV && els[0] && Date.now() - AUD_USCROLL > 5000 && S.afollow !== false) {
      const r = els[0].getBoundingClientRect(), vh = window.innerHeight;
      if (r.top < vh * 0.18 || r.bottom > vh * 0.62) els[0].scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }
  AUD_LASTV = v;
  const lab = $("#aud .audv");
  if (lab && AUD) lab.textContent = `${bnc(AUD.b, AUD.c)} ${AUD.c}${v ? " · verse " + v : ""}`;
}
function fmtT(s) { if (!isFinite(s)) return "0:00"; s = Math.max(0, Math.floor(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }
function audBar() {
  let bar = $("#aud");
  if (!AUD) { if (bar) bar.remove(); document.body.classList.remove("audon"); return; }
  if (!bar) {
    bar = document.createElement("div"); bar.id = "aud"; bar.setAttribute("role", "region"); bar.setAttribute("aria-label", "Audio player");
    bar.innerHTML = `<div class="audr"><button class="audp" data-a="aplay" aria-label="Pause"></button>
<button class="audt" data-a="ago"><b class="audv"></b><small class="audw"></small></button>
<button class="audsp" data-a="aspd" aria-label="Playback speed"></button><button class="audx" data-a="aclose" aria-label="Stop listening">${AUD_X}</button></div>
<input class="audk" type="range" min="0" max="1000" value="0" aria-label="Position in chapter"><div class="audtm"><span class="a0">0:00</span><span class="a1">0:00</span></div>`;
    document.body.append(bar);
    $(".audk", bar).addEventListener("input", e => { if (isFinite(audEl.duration)) audEl.currentTime = (+e.target.value / 1000) * audEl.duration; });
  }
  document.body.classList.add("audon"); audPlace();
  const V = AUD_V[AUD.voice];
  $(".audw", bar).innerHTML = AUD.voice === "kjv" ? `KJV<span class="audc"> · audio from OpenBible.com</span>` : `BSB · read by ${esc(V.who)}<span class="audc"> · OpenBible.com</span>`;
  $(".audsp", bar).textContent = `${S.aspd || 1}×`;
  audState(); audMark();
}
/* on a computer, sit under the reading column rather than the middle of the window */
function audPlace() {
  const bar = $("#aud"); if (!bar) return;
  const r = readEl && readEl.getBoundingClientRect();
  if (window.innerWidth >= 900 && r && r.width > 300) { bar.style.left = `${r.left + r.width / 2}px`; bar.style.width = `${Math.min(520, r.width - 32)}px`; }
  else { bar.style.left = ""; bar.style.width = ""; }
}
window.addEventListener("resize", audPlace);
try { new ResizeObserver(() => audPlace()).observe(readEl); } catch (e) {}
function audState() {
  const bar = $("#aud"), playing = !audEl.paused;
  const h = $("#read .alis");
  if (h) { const on = AUD && AUD.b === S.b && AUD.c === S.c && playing; h.innerHTML = `${on ? AUD_PAUSE : AUD_SPK}${on ? "Pause" : "Listen"}`; h.setAttribute("aria-pressed", String(!!on)); h.title = on ? "Pause the reading" : `Listen to ${chapterTitle()}`; }
  if (!bar) return;
  const p = $(".audp", bar);
  p.innerHTML = playing ? AUD_PAUSE : AUD_PLAY; p.setAttribute("aria-label", playing ? "Pause" : "Play");
  const d = audEl.duration, t = audEl.currentTime;
  $(".a0", bar).textContent = fmtT(t); $(".a1", bar).textContent = fmtT(d);
  if (isFinite(d) && d && document.activeElement !== $(".audk", bar)) $(".audk", bar).value = Math.round((t / d) * 1000);
}
function audSession() {
  if (!("mediaSession" in navigator) || !AUD) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: `${bnc(AUD.b, AUD.c)} ${AUD.c}`, artist: `${AUD.tr} · ${AUD_V[AUD.voice].who}`, album: "Fellowscript", artwork: [{ src: "icon-512.png", sizes: "512x512", type: "image/png" }] });
    navigator.mediaSession.setActionHandler("play", () => audEl.play());
    navigator.mediaSession.setActionHandler("pause", () => audEl.pause());
    navigator.mediaSession.setActionHandler("nexttrack", () => audNext(1));
    navigator.mediaSession.setActionHandler("previoustrack", () => audNext(-1));
  } catch (e) {}
}
function audNext(d) {
  if (!AUD) return;
  let { b, c } = AUD; c += d;
  if (c < 1) { if (b === 0) return; b--; c = B[b][5]; } else if (c > B[b][5]) { if (b === 65) return; b++; c = 1; }
  const follow = AUD.b === S.b && AUD.c === S.c;
  if (follow) go(b, c, 0);
  audStart(b, c, AUD.tr);
}
audEl.addEventListener("timeupdate", () => { audState(); audMark(); });
["play", "pause", "loadedmetadata", "durationchange"].forEach(ev => audEl.addEventListener(ev, () => { audState(); audMark(); }));
audEl.addEventListener("ended", () => { audNext(1); });
audEl.addEventListener("error", () => { if (AUD && audEl.src) { toast("Couldn't load the audio for this chapter. Check your connection and try again."); audState(); } });
/* a reader who scrolls on their own is left alone for a few seconds */
["wheel", "touchmove"].forEach(ev => document.addEventListener(ev, () => { AUD_USCROLL = Date.now(); }, { passive: true, capture: true }));

document.addEventListener("click", e => {
  const t = e.target.closest("[data-a]"); if (!t) return;
  const a = t.dataset.a;
  if (a === "alisten") {
    const tr = audTr(); if (!tr) return;
    if (AUD && AUD.b === S.b && AUD.c === S.c && AUD.tr === tr && AUD.voice === audVoice(tr)) { if (audEl.paused) audEl.play().catch(() => {}); else audEl.pause(); }
    else audStart(S.b, S.c, tr);
  } else if (a === "aplay") { if (!AUD) return; if (audEl.paused) audEl.play().catch(() => {}); else audEl.pause(); }
  else if (a === "aspd") {
    const i = AUD_SPD.indexOf(S.aspd || 1); S.aspd = AUD_SPD[(i + 1) % AUD_SPD.length]; save();
    audEl.playbackRate = S.aspd; t.textContent = `${S.aspd}×`;
  } else if (a === "aclose") { audEl.pause(); audEl.removeAttribute("src"); audEl.load(); AUD = null; audBar(); audMark(); audState(); }
  else if (a === "ago") { if (AUD && (AUD.b !== S.b || AUD.c !== S.c)) go(AUD.b, AUD.c, audVerse() || 0); }
  else if (a === "avoice") {
    S.avoice = t.dataset.v; save();
    $$("[data-a=avoice]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.v === S.avoice)));
    if (AUD && AUD.tr === "BSB" && AUD.voice !== S.avoice) audStart(AUD.b, AUD.c, "BSB");
  } else if (a === "afollow") {
    S.afollow = t.dataset.f === "1"; save();
    $$("[data-a=afollow]").forEach(x => x.setAttribute("aria-pressed", String((x.dataset.f === "1") === S.afollow)));
  }
});
/* rows for Settings: who reads the BSB, and whether the page follows the reading */
function audSettingsHTML() {
  const v = S.avoice === "hays" ? "hays" : "souer", f = S.afollow !== false;
  return `<div class="set"><span>BSB read by</span><div class="segs" style="margin:0"><button data-a="avoice" data-v="souer" aria-pressed="${v === "souer"}">Bob Souer</button><button data-a="avoice" data-v="hays" aria-pressed="${v === "hays"}">Barry Hays</button></div></div>
   <div class="set"><span>While listening</span><div class="segs" style="margin:0"><button data-a="afollow" data-f="1" aria-pressed="${f}">Follow along</button><button data-a="afollow" data-f="0" aria-pressed="${!f}">Stay put</button></div></div>
   <p class="tip" style="margin:4px 0 14px">Tap <b>Listen</b> by a chapter’s title. Audio is from OpenBible.com’s free library.</p>`;
}

/* the first chapter may already be on screen before this file loads */
if (typeof cur !== "undefined" && cur) audHeader();
