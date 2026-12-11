/* The printable Circle One Word poster: this week's verse, or any week from the list. */
(function () {
  const W = window.FS_CIRCLE_WEEKS || [], $ = s => document.querySelector(s);
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const nice = s => new Date(s + "T00:00:00").toLocaleDateString(undefined, { month: "long", day: "numeric" });
  const now = ymd(d), q = new URLSearchParams(location.search);
  let cur = W.findIndex(w => w.week === (q.get("week") || now)); if (cur < 0) cur = 0;
  $("#wk").innerHTML = W.map((w, i) => `<option value="${i}"${i === cur ? " selected" : ""}>${w.week === now ? "This week" : "Week of " + nice(w.week)}: ${w.ref}</option>`).join("");
  function fill() {
    const w = W[+$("#wk").value]; if (!w) return;
    $("#eb").textContent = (w.week === now ? "This week" : "Week of " + nice(w.week)) + " · " + w.ref;
    $("#ref").textContent = w.ref + " · Berean Standard Bible";
    const v = $("#verse"); v.textContent = w.text;
    let size = 40; v.style.fontSize = size + "px";
    while (v.scrollHeight > v.clientHeight + 2 && size > 20) { size -= 2; v.style.fontSize = size + "px"; }
  }
  function paper() { const a4 = $("#paper").value === "a4"; $("#sheet").classList.toggle("a4", a4); $("#pagesize").textContent = `@media print{@page{size:${a4 ? "A4" : "letter"};margin:0}}`; fill(); }
  $("#wk").addEventListener("change", fill); $("#paper").addEventListener("change", paper);
  $("#print").addEventListener("click", () => window.print());
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fill);
  paper();
})();
