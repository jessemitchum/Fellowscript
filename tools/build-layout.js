// Builds layout-BSB.txt: section headings, paragraph starts and poetry lines for the Berean Standard Bible,
// from the Free Use Bible API's chapter files, matched word by word to Fellowscript's own BSB text.
// Usage: node build-layout.js <folder with BOOK-CH.json files> <Fellowscript folder>
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const [, , SRC, REPO] = process.argv;
const WRX = /[\p{L}\p{M}\p{N}]+(?:[’'\-][\p{L}\p{M}\p{N}]+)*/gu;
const words = t => String(t || '').match(WRX) || [];
// index in b of the word that matches word i of a (longest common subsequence; the next matched word if i itself isn't matched)
function alignWords(a, b) {
  const n = a.length, m = b.length, L = Array.from({ length: n + 1 }, () => new Int16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i].toLowerCase() === b[j].toLowerCase() ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const at = new Array(n).fill(null); let i = 0, j = 0;
  while (i < n && j < m) { if (a[i].toLowerCase() === b[j].toLowerCase()) { at[i] = j; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
  return k => { for (let x = k; x < n; x++) if (at[x] != null) return at[x]; return null; };
}
const unpack = f => JSON.parse(zlib.gunzipSync(Buffer.from(fs.readFileSync(f, 'utf8').trim(), 'base64')).toString());

// Fellowscript's BSB text, by book code
const TEXT = {};
for (const f of fs.readdirSync(REPO).filter(f => /^text-\d+\.txt$/.test(f))) Object.assign(TEXT, unpack(path.join(REPO, f)));

const books = JSON.parse(fs.readFileSync(path.join(SRC, 'books.json'), 'utf8')).books;
const OUT = {}, stats = { chapters: 0, headings: 0, paragraphs: 0, poemVerses: 0, mismatched: 0, types: {}, paraKinds: {}, missingBook: [] };
const mism = [];
for (const bk of books) {
  const code = bk.id, mine = TEXT[code] && TEXT[code].BSB;
  if (!mine) { stats.missingBook.push(code); continue; }
  const L = OUT[code] = [];
  for (let c = 1; c <= bk.numberOfChapters; c++) {
    const j = JSON.parse(fs.readFileSync(path.join(SRC, `${code}-${c}.json`), 'utf8'));
    const H = {}, P = [], Q = {};
    let pendH = [], pendP = false;
    for (const x of j.chapter.content) {
      stats.types[x.type] = (stats.types[x.type] || 0) + 1;
      if (x.type === 'heading' || x.type === 'hebrew_subtitle') { pendH.push((x.content || []).map(s => typeof s === 'string' ? s : s.text || '').join(' ').trim()); continue; }
      if (x.type === 'line_break') { pendP = true; if (x.paragraph) stats.paraKinds[x.paragraph] = (stats.paraKinds[x.paragraph] || 0) + 1; continue; }
      if (x.type !== 'verse') continue;
      const v = x.number;
      if (pendH.length) { H[v] = pendH.filter(Boolean).join(' · '); stats.headings++; pendH = []; pendP = true; }
      if (pendP && v > 1) { P.push(v); stats.paragraphs++; }
      pendP = false;
      // lines of this verse: [first word index, level]; level 0 = a psalm's title line, 1-3 = poetry indent, 9 = prose inside poetry
      const lines = []; let n = 0, poetic = false, lastLv = 9, newLine = true;
      for (const s of x.content) {
        if (s && s.lineBreak) { newLine = true; continue; }
        if (s && s.noteId != null) continue;
        const text = typeof s === 'string' ? s : s.text || '';
        const lv = typeof s === 'string' ? 9 : s.descriptive ? 0 : s.poem ? Math.min(3, s.poem) : 9;
        if (lv !== 9) poetic = true;
        const w = words(text).length;
        if (!w) continue;
        if (newLine || lv !== lastLv || lv !== 9) lines.push([n, lv]);
        n += w; lastLv = lv; newLine = false;
      }
      if (!poetic) continue;
      const plain = (mine[c - 1] || [])[v - 1];
      const apiWords = x.content.flatMap(s => (s && s.noteId == null && !s.lineBreak) ? words(typeof s === 'string' ? s : s.text) : []);
      const myWords = words(plain);
      let use = lines;
      if (apiWords.join(' ') !== myWords.join(' ')) {
        // the app's text is a slightly different edition: line the two wordings up and move each line start to the matching word
        const map = alignWords(apiWords, myWords);
        use = lines.map(([i, lv]) => [i === 0 ? 0 : map(i), lv]);
        if (use.some((l, k) => l[0] == null || (k && l[0] <= use[k - 1][0]) || l[0] >= myWords.length)) { stats.mismatched++; if (mism.length < 8) mism.push(`${code} ${c}:${v}`); continue; }
        stats.realigned = (stats.realigned || 0) + 1;
      }
      const merged = use.filter((l, i) => i === 0 || l[0] !== use[i - 1][0]);
      if (merged.length > 1 || merged[0][1] !== 9) { Q[v] = merged; stats.poemVerses++; }
    }
    L.push([H, P, Q]); stats.chapters++;
  }
}
const json = JSON.stringify(OUT);
fs.writeFileSync(path.join(REPO, 'layout-BSB.txt'), zlib.gzipSync(Buffer.from(json), { level: 9 }).toString('base64'));
console.log(JSON.stringify(stats, null, 1));
console.log('raw size', json.length, '-> file', fs.statSync(path.join(REPO, 'layout-BSB.txt')).size);
console.log(mism.join('\n'));
