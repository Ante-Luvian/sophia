/* Cite: a passage as pictures and posts. Click a verse number, shift-click another for a range (or type one in the
   box), then Cite: the verse alone, the translations compared, the original with a word's entry, or a thread of four
   (the text, the word, the Fathers, the Scriptures). Each a picture to copy or save and a post to copy or send to X.
   Reads the Hexapla page's own state and data (books, J, BIBLES, ENG, engName, readTr, one). */
"use strict";
const CITE = (() => {
  const SITE = "https://sophia.antepub.org/hexapla/#";
  const THEMES = {
    light: { bg: "#fbf8f1", ink: "#22201c", muted: "#77716a", red: "#a3211b", hl: "#f6e3a1", rule: "#e4dfd6" },
    dark: { bg: "#1c1a17", ink: "#ece6da", muted: "#a39b8f", red: "#d8665d", hl: "#6e5a22", rule: "#3a3630" } };
  const SIZES = { land: [1200, 675], port: [1080, 1350] };
  const SERIF = '"EB Garamond", "Palatino Linotype", Palatino, Georgia, serif';
  const HEB = '"SBL Hebrew", "Ezra SIL", "Taamey Frank CLM", "Times New Roman", serif';
  const SANS = '"Segoe UI", system-ui, sans-serif';
  const STYLES = [["verse", "Verse"], ["compare", "Compare"], ["orig", "Original"], ["receipts", "Receipts"]];
  let O = Object.assign({ style: "verse", size: "land", theme: "light", tr: null, cmp: ["kjv", "b:DRB", "b:ESV", "b:NASB"], word: null, father: 0 },
    JSON.parse(localStorage.citeOpt || "{}"));
  const save = () => { const { word, father, ...k } = O; localStorage.citeOpt = JSON.stringify(k); };
  let sel = null, anchor = null;       // the verses picked in the chapter: [first, last]

  // ── the passage and its data ──────────────────────────────────────────────
  const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const ALIAS = { ps: "psalms", psa: "psalms", psalm: "psalms", song: "songofsolomon", mt: "matthew", mk: "mark", lk: "luke", jn: "john", rev: "revelation", jas: "james", eccl: "ecclesiastes", qoh: "ecclesiastes" };
  function parse(s) {
    const m = String(s).trim().match(/^(.+?)\s*(\d+)(?:\s*[:.]\s*(\d+)(?:\s*[-–]\s*(\d+))?)?$/); if (!m) return null;
    const k = ALIAS[norm(m[1])] || norm(m[1]);
    const b = books.find(x => norm(x[0]) === k) || books.find(x => norm(x[0]).startsWith(k)); if (!b) return null;
    const c = Math.min(+m[2], b[3]), v1 = m[3] ? +m[3] : 1, v2 = m[4] ? Math.max(+m[4], v1) : m[3] ? v1 : 0;
    return { slug: b[1], name: b[0], t: b[2], c, v1, v2 };
  }
  const refOf = p => `${one(p.slug, p.name)} ${p.c}:${p.v1}${p.v2 > p.v1 ? "–" + p.v2 : ""}`;
  const urlOf = p => SITE + encodeURIComponent(refOf(p).replace("–", "-"));
  const dom = new DOMParser();
  const plain = s => dom.parseFromString(String(s), "text/html").body.textContent.replace(/\s+/g, " ").trim();
  const short = k => k === "kjv" ? "KJV" : k === "net" ? "NET" : k.slice(2).replace(/\d{2,}$/, "");
  /* {verse: text} of a translation */
  async function english(k, p) {
    if (k === "kjv") { const t = await J("text/" + p.slug + ".json"); return Object.fromEntries(((t || {})[p.c] || []).map(x => [x[0], x[1]])); }
    if (k === "net") { const n = await J(`net/${p.slug}/${p.c}.json`); return Object.fromEntries(Object.entries((n && n.v) || {}).map(([v, x]) => [v, plain(x.s.join(""))])); }
    return (await BIBLES.chapter(k.slice(2), p.slug, p.c, books)) || {};
  }
  const inRange = (p, all) => { const vs = Object.keys(all).map(Number).sort((a, b) => a - b); const last = p.v2 || vs[vs.length - 1] || p.v1; return vs.filter(v => v >= p.v1 && v <= last); };
  async function strong(n) { const b = await J(`strongs/${n[0]}${Math.floor(+n.slice(1) / 100)}.json`); return b && b[n]; }
  const STOPS = /^(the|and|a|an|of|to|in|that|for|but|or|not|he|it|is|be|this|with|by|on|from|as|which|who|i|you|they|we)$/i;
  /* everything a card may need, read once per passage */
  async function gather(p) {
    const D_ = { p, en: {}, il: null, words: [], fathers: [], xrefs: [] };
    const il = await J(`il/${p.slug}/${p.c}.json`); D_.il = il;
    const kjv = await english("kjv", p); D_.vs = inRange(p, kjv); D_.kjv = kjv;
    /* the original's words whole: the side-by-side text joins what the word by word splits (בִּ + נְאוֹת, a prefix and
       a suffix their own pieces there); a word's number the one the KJV renders (not the suffix's) */
    D_.ow = {};
    if (il) {
      const par = await J(`par/${p.slug}/${p.c}.json`), seen = new Set();
      for (const v of D_.vs) {
        const cells = il.w[v] || [], pieces = (par && par.o && par.o[v]) || cells.map(x => [x[0], x[2], 0]);
        const kset = new Set(((il.k && il.k[v]) || []).map(x => x[1]).filter(Boolean)), groups = [];
        let g = null;
        pieces.forEach((x, i) => { if (!g) { g = { t: "", ns: [], gl: [] }; groups.push(g); }
          g.t += x[0]; if (x[1]) g.ns.push(x[1]); if (cells[i] && cells[i][3]) g.gl.push(cells[i][3]); if (!x[2]) g = null; });
        for (const g of groups) {
          g.n = g.ns.find(n => kset.has(n)) || g.ns[g.ns.length - 1] || null;
          if (g.n && !seen.has(g.n)) { seen.add(g.n); D_.words.push({ n: g.n, w: g.t, gloss: g.gl.join(" ") }); }
        }
        D_.ow[v] = groups;
      }
    }
    const have = (await J("comm/have.json")) || {}, hv = ((have[p.slug] || {})[p.c]) || [];
    for (const v of D_.vs) if (hv.includes(v)) for (const g of (await J(`comm/${p.slug}/${p.c}/${v}.json`)) || []) {
      if (/^Quoted by the Fathers/.test(g[0])) continue;
      g[2].forEach(t => { const m = t.match(/^\*\*(.+?)\*\*\s*\n?/); const who = m ? `${m[1]}, in ${g[0].replace(/^The /, "the ")}` : g[0];
        D_.fathers.push({ v, who, text: (m ? t.slice(m[0].length) : t).replace(/\*\*?/g, "").replace(/\s+/g, " ").trim() }); });
    }
    const x = (await J(`xref/${p.slug}.json`)) || {}, refs = {};
    for (const v of D_.vs) for (const [r, n] of ((x[p.c] || {})[v] || [])) refs[r] = Math.max(refs[r] || 0, n);
    for (const r of Object.entries(refs).sort((a, b) => b[1] - a[1]).slice(0, 4).map(e => e[0])) {
      const q = parse(r); if (!q) continue;
      const t = await english("kjv", q); D_.xrefs.push({ ref: r.replace(/-(?=\d+$)/, "–"), text: inRange(q, t).map(v => t[v]).join(" ") });
    }
    return D_;
  }
  /* the word to open on: the one with the fullest gloss (μονογενής, "only begotten", over οὕτως, "thus") */
  const wordDefault = d => (d.words.filter(w => !STOPS.test(w.gloss || "")).sort((a, b) => (b.gloss || "").length - (a.gloss || "").length)[0] || d.words[0] || {}).n || null;
  /* a quotation cut to about n letters, at a sentence's end where one is near */
  const trim = (s, n) => { if (s.length <= n) return s; const c = s.slice(0, n), e = Math.max(c.lastIndexOf(". "), c.lastIndexOf("; "), c.lastIndexOf("? "));
    return e > n * 0.55 ? c.slice(0, e + 1) + " …" : c.replace(/\s+\S*$/, "") + " …"; };

  // ── drawing ───────────────────────────────────────────────────────────────
  function canvas() {
    const [W, H] = SIZES[O.size], cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d"), P = THEMES[O.theme];
    ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H); ctx.textBaseline = "alphabetic";
    return { cv, ctx, P, W, H, M: Math.round(W * 0.056) };
  }
  function frame(k, left, right, page) {
    const { ctx, P, W, H, M } = k;
    ctx.fillStyle = P.red; ctx.fillRect(M, M - 6, 56, 4);
    ctx.font = `600 30px ${SERIF}`; ctx.textAlign = "left"; ctx.fillText(left, M, M + 36);
    ctx.font = `17px ${SANS}`; ctx.fillStyle = P.muted; ctx.textAlign = "right"; ctx.fillText(right, W - M, M + 32);
    ctx.fillStyle = P.rule; ctx.fillRect(M, H - M - 30, W - 2 * M, 1);
    ctx.fillStyle = P.muted; ctx.font = `17px ${SANS}`; ctx.fillText("sophia.antepub.org", W - M, H - M);
    ctx.textAlign = "left"; ctx.font = `600 24px ${SERIF}`; ctx.fillStyle = P.ink; ctx.fillText("So", M, H - M + 2);
    let x = M + ctx.measureText("So").width; ctx.fillStyle = P.red; ctx.fillText("φ", x, H - M + 2); x += ctx.measureText("φ").width;
    ctx.fillStyle = P.ink; ctx.fillText("ia", x, H - M + 2);
    if (page) { ctx.font = `17px ${SANS}`; ctx.fillStyle = P.muted; ctx.fillText(page, x + ctx.measureText("ia").width + 18, H - M); }
    return { x: M, y: M + 76, w: W - 2 * M, h: H - 2 * M - 76 - 52 };
  }
  /* words as tokens {t, m: marked, n: a verse number, i: italic} laid in lines at a size */
  const toks = (s, f) => String(s).split(/\s+/).filter(Boolean).map(t => ({ t, ...(f ? f(t) : {}) }));
  function lay(ctx, ts, size, w, fam) {
    const L = [[]]; let x = 0;
    for (const t of ts) {
      ctx.font = t.n ? `600 ${Math.round(size * 0.5)}px ${SANS}` : `${t.i ? "italic " : ""}${t.b ? "600 " : ""}${size}px ${fam}`;
      const tw = ctx.measureText(t.t).width, sp = size * 0.27;
      if (x > 0 && x + tw > w && !t.n) { L.push([]); x = 0; }
      L[L.length - 1].push({ ...t, x, w: tw }); x += tw + (t.n ? size * 0.12 : sp);
    }
    return L;
  }
  function fit(ctx, ts, box, fam, max, min, lh = 1.38) {
    for (let s = max; s >= min; s -= 1) { const L = lay(ctx, ts, s, box.w, fam); if (L.length * s * lh <= box.h) return { s, L, lh, fam }; }
    const L = lay(ctx, ts, min, box.w, fam), n = Math.max(1, Math.floor(box.h / (min * lh)));
    if (L.length > n) { L.length = n; const last = L[n - 1]; last[last.length - 1] = { ...last[last.length - 1], t: last[last.length - 1].t + "…" }; }
    return { s: min, L, lh, fam };
  }
  function draw(k, f, box, { rtl = false, color, mid = false, center = false } = {}) {
    const { ctx, P } = k, { s, L, lh, fam } = f, hgt = L.length * s * lh;
    let y = box.y + (mid ? Math.max(0, (box.h - hgt) / 2) : 0) + s;
    L.forEach((line, li) => {
      const lw = line.length ? line[line.length - 1].x + line[line.length - 1].w : 0, off = center ? (box.w - lw) / 2 : 0;
      /* justified: every line but a passage's last spread to the full width, the space shared among the gaps between
         words (not the one after a verse's number, which stays with its verse) */
      const gaps = line.reduce((n, t, j) => n + (j && !line[j - 1].n ? 1 : 0), 0);
      const per = li < L.length - 1 && gaps ? (box.w - lw) / gaps : 0;
      let add = 0;
      line.forEach((t, j) => {
        if (j && !line[j - 1].n) add += per;
        const tx = t.x + add, x = rtl ? box.x + box.w - off - tx - t.w : box.x + off + tx;
        if (t.m) { ctx.fillStyle = P.hl; ctx.fillRect(x - 3, y - s * 0.8, t.w + 6, s * 1.04); }
        ctx.textAlign = "left";
        if (t.n) { ctx.font = `600 ${Math.round(s * 0.5)}px ${SANS}`; ctx.fillStyle = P.red; ctx.fillText(t.t, x, y - s * 0.38); return; }
        ctx.font = `${t.i ? "italic " : ""}${t.b ? "600 " : ""}${s}px ${fam}`; ctx.fillStyle = t.c || color || P.ink; ctx.fillText(t.t, x, y);
      });
      y += s * lh;
    });
    return hgt;
  }
  const versesToks = (d, en, f) => d.vs.flatMap(v => [...(d.vs.length > 1 ? [{ t: String(v), n: true }] : []), ...toks(en[v] || "", f)]);
  const origFam = d => d.p.t === "nt" ? SERIF : HEB;
  const origToks = (d, mark) => d.vs.flatMap(v => [...(d.vs.length > 1 ? [{ t: String(v), n: true }] : []), ...(d.ow[v] || []).map(g => ({ t: g.t, m: !!mark && g.ns.includes(mark) }))]);
  /* the KJV with the phrases that render a Strong's number marked */
  /* (the tagged KJV's phrases leave its commas and stops as words of their own: set back on the word before) */
  const glue = ts => ts.reduce((o, t) => { const p = o[o.length - 1];
    if (p && !p.n && /^[,.;:!?’')\]]+$/.test(t.t)) o[o.length - 1] = { ...p, t: p.t + t.t }; else o.push(t); return o; }, []);
  const kjvToks = (d, mark) => glue(d.vs.flatMap(v => [...(d.vs.length > 1 ? [{ t: String(v), n: true }] : []),
    ...(d.il && d.il.k && d.il.k[v] && d.il.k[v].length ? d.il.k[v].flatMap(([ph, n]) => toks(ph, () => ({ m: !!mark && n === mark }))) : toks(d.kjv[v] || ""))]));
  const sub = (b, a, z) => ({ x: b.x, y: b.y + b.h * a, w: b.w, h: b.h * (z - a) });

  async function verseCard(d, tr) {
    const k = canvas(), en = await english(tr, d.p), box = frame(k, refOf(d.p), engName(tr));
    draw(k, fit(k.ctx, versesToks(d, en), box, SERIF, 66, 20), box, { mid: true });
    return k.cv;
  }
  async function compareCard(d, trs) {
    const k = canvas(), box = frame(k, refOf(d.p), trs.map(short).join(" · "));
    const texts = await Promise.all(trs.map(t => english(t, d.p).then(en => d.vs.map(v => en[v] || "").join(" "))));
    /* a word in one translation and in none of the others: where they part */
    const stem = w => w.toLowerCase().replace(/[^a-z]/g, "").slice(0, 5);
    const sets = texts.map(t => new Set(t.split(/\s+/).map(stem)));
    const ts = texts.map((t, i) => toks(t, w => ({ m: stem(w).length > 2 && !STOPS.test(w.replace(/\W/g, "")) && sets.every((s, j) => j === i || !s.has(stem(w))) })));
    const n = trs.length, cols = n <= 3 || O.size === "port" ? 1 : 2, rows = Math.ceil(n / cols), g = 26;
    const cw = (box.w - g * (cols - 1)) / cols, ch_ = (box.h - g * (rows - 1)) / rows;
    const cells = trs.map((t, i) => ({ x: box.x + (i % cols) * (cw + g), y: box.y + Math.floor(i / cols) * (ch_ + g), w: cw, h: ch_ }));
    const inner = c => ({ x: c.x, y: c.y + 26, w: c.w, h: c.h - 26 });
    const s = Math.min(...ts.map((t, i) => fit(k.ctx, t, inner(cells[i]), SERIF, 40, 14).s));
    trs.forEach((t, i) => {
      const c = cells[i]; k.ctx.font = `600 15px ${SANS}`; k.ctx.fillStyle = k.P.red; k.ctx.textAlign = "left"; k.ctx.fillText(engName(t).toUpperCase(), c.x, c.y + 14);
      draw(k, fit(k.ctx, ts[i], inner(c), SERIF, s, s), inner(c));
    });
    return k.cv;
  }
  async function wordBox(k, d, b, big) {
    const { ctx, P } = k, e = O.word && await strong(O.word);
    if (!e) return;
    const fam = O.word[0] === "H" ? HEB : SERIF, ls = big ? 84 : 46;
    ctx.fillStyle = P.rule; ctx.fillRect(b.x, b.y, b.w, 1);
    let y = b.y + ls + (big ? 26 : 18);
    ctx.textAlign = "left"; ctx.font = `${ls}px ${fam}`; ctx.fillStyle = P.ink; ctx.fillText(e[0], b.x, y);
    let x = b.x + ctx.measureText(e[0]).width + 22;
    ctx.font = `italic ${Math.round(ls * 0.5)}px ${SERIF}`; ctx.fillStyle = P.muted; ctx.fillText(e[1] + (e[6] ? `  /${e[6]}/` : ""), x, y);
    ctx.font = `600 16px ${SANS}`; ctx.fillStyle = P.red; ctx.textAlign = "right"; ctx.fillText(`STRONG’S ${O.word}`, b.x + b.w, y); ctx.textAlign = "left";
    y += big ? 30 : 16;
    const kphr = d.vs.flatMap(v => ((d.il && d.il.k && d.il.k[v]) || []).filter(x => x[1] === O.word).map(x => x[0].trim())).filter(Boolean);
    const body = [...toks(e[3], () => ({ b: true, c: P.red })), { t: "—" }, ...toks(e[4]), ...(kphr.length ? [{ t: "·" }, ...toks(`In the KJV here: “${[...new Set(kphr)].join("”, “")}”.`, () => ({ i: true }))] : [])];
    const rest = { x: b.x, y, w: b.w, h: b.y + b.h - y };
    draw(k, fit(ctx, body, rest, SERIF, big ? 40 : 26, 14), rest);
  }
  async function origCard(d) {
    const k = canvas(), box = frame(k, refOf(d.p), d.il ? `KJV · ${d.p.t === "nt" ? "Greek" : "Hebrew"}` : "KJV");
    if (!d.il) { draw(k, fit(k.ctx, toks("No original text for this book."), box, SERIF, 40, 20), box, { mid: true }); return k.cv; }
    const a = sub(box, 0, 0.34), b = sub(box, 0.37, 0.62), c = sub(box, 0.65, 1);
    draw(k, fit(k.ctx, kjvToks(d, O.word), a, SERIF, 38, 14), a);
    draw(k, fit(k.ctx, origToks(d, O.word), b, origFam(d), 40, 14, 1.5), b, { rtl: d.p.t !== "nt" });
    await wordBox(k, d, c, false);
    return k.cv;
  }
  async function receipts(d) {
    const out = [], tr = O.tr || readTr;
    { const k = canvas(), box = frame(k, refOf(d.p), "The text", "1/4"), en = await english(tr, d.p);
      if (d.il) { const a = sub(box, 0, 0.55), b = sub(box, 0.6, 1);
        draw(k, fit(k.ctx, versesToks(d, en), a, SERIF, 52, 16), a);
        k.ctx.fillStyle = k.P.rule; k.ctx.fillRect(box.x, b.y - box.h * 0.03, box.w, 1);
        draw(k, fit(k.ctx, origToks(d, null), b, origFam(d), 44, 14, 1.5), b, { rtl: d.p.t !== "nt", color: k.P.muted });
      } else draw(k, fit(k.ctx, versesToks(d, en), box, SERIF, 60, 18), box, { mid: true });
      out.push(k.cv); }
    { const k = canvas(), box = frame(k, refOf(d.p), "The word", "2/4");
      if (O.word) await wordBox(k, d, box, true); else draw(k, fit(k.ctx, toks("No original text for this book."), box, SERIF, 40, 20), box, { mid: true });
      out.push(k.cv); }
    { const k = canvas(), box = frame(k, refOf(d.p), "The Fathers", "3/4"), f = d.fathers[O.father] || d.fathers[0];
      if (f) { k.ctx.font = `600 17px ${SANS}`; k.ctx.fillStyle = k.P.red; k.ctx.textAlign = "left"; k.ctx.fillText(f.who.toUpperCase(), box.x, box.y + 14);
        const q = { x: box.x, y: box.y + 34, w: box.w, h: box.h - 34 };
        draw(k, fit(k.ctx, toks(`“${trim(f.text, O.size === "port" ? 900 : 520)}”`, () => ({ i: true })), q, SERIF, 44, 17), q);
      } else draw(k, fit(k.ctx, toks("No commentary on this passage."), box, SERIF, 40, 20), box, { mid: true });
      out.push(k.cv); }
    { const k = canvas(), box = frame(k, refOf(d.p), "The Scriptures", "4/4"), xs = d.xrefs;
      if (xs.length) { const g = 22, h = (box.h - g * (xs.length - 1)) / xs.length;
        const parts = xs.map((x, i) => ({ x: box.x, y: box.y + i * (h + g), w: box.w, h }));
        const ts = xs.map(x => [{ t: x.ref, b: true, c: k.P.red }, ...toks(x.text)]);
        const s = Math.min(...ts.map((t, i) => fit(k.ctx, t, parts[i], SERIF, 34, 15).s));
        ts.forEach((t, i) => draw(k, fit(k.ctx, t, parts[i], SERIF, s, s), parts[i]));
      } else draw(k, fit(k.ctx, toks("No cross-references for this passage."), box, SERIF, 40, 20), box, { mid: true });
      out.push(k.cv); }
    return out;
  }

  // ── the posts ─────────────────────────────────────────────────────────────
  const LEN = s => s.replace(/https?:\/\/\S+/g, "x".repeat(23)).length;     // (X counts a link as 23)
  /* the pieces packed into posts as they fit, a piece too long for one cut at the words; numbered when more than one */
  function thread(pieces) {
    const MAX = 268, bits = [];
    for (const p of pieces) {
      if (LEN(p) <= MAX) { bits.push(p); continue; }
      let cur = "";
      for (const w of p.split(" ")) { if (LEN(cur + " " + w) > MAX - 2) { bits.push(cur + " …"); cur = "… " + w; } else cur = cur ? cur + " " + w : w; }
      if (cur) bits.push(cur);
    }
    const out = [];
    for (const b of bits) { const last = out[out.length - 1]; if (last != null && LEN(last + "\n\n" + b) <= MAX) out[out.length - 1] = last + "\n\n" + b; else out.push(b); }
    return out.length > 1 ? out.map((t, i) => `${t}\n\n${i + 1}/${out.length}`) : out;
  }
  async function posts(d) {
    const ref = refOf(d.p), url = urlOf(d.p), tr = O.tr || readTr;
    const text = async t => { const en = await english(t, d.p); return d.vs.map(v => en[v] || "").join(" "); };
    const e = O.word ? await strong(O.word) : null, wd = e ? `${e[0]} (${e[1]}, Strong’s ${O.word}): ${e[3]}. ${e[4]}` : "";
    if (O.style === "verse") return thread([`“${await text(tr)}”\n— ${ref} (${short(tr)})`, url]);
    if (O.style === "compare") return thread([ref, ...(await Promise.all(O.cmp.map(async t => `${short(t)}: ${await text(t)}`))), url]);
    if (O.style === "orig") return thread([`${ref} (KJV): “${await text("kjv")}”`, ...(wd ? [wd] : []), url]);
    const f = d.fathers[O.father] || d.fathers[0];
    return thread([`${ref} (${short(tr)}): “${await text(tr)}”`, ...(wd ? [wd] : []), ...(f ? [`${f.who}: “${trim(f.text, 230)}”`] : []),
      ...(d.xrefs.length ? [`See also: ${d.xrefs.map(x => x.ref).join("; ")}`] : []), url]);
  }

  // ── the window ────────────────────────────────────────────────────────────
  const css = document.createElement("style");
  css.textContent = `
.v.csel > sup { background: var(--red); color: #fff !important; border-radius: 3px; padding: 0 3px; }
.row.csel { box-shadow: inset 3px 0 0 var(--red); } .row.csel > .vn { color: var(--red); font-weight: 700; }
.v sup, .row .vn { cursor: pointer; }
.citebtn { position: fixed; z-index: 40; font: 600 13px var(--sans); background: var(--red); color: #fff; border: 0; border-radius: 4px; padding: 6px 14px; cursor: pointer; box-shadow: 0 4px 14px rgba(0,0,0,.18); }
.citebtn[hidden], .cite[hidden] { display: none; }
.cite { position: fixed; inset: 0; z-index: 80; background: rgba(20,18,15,.45); display: grid; place-items: center; }
.cite .cbox { width: min(1240px, 96vw); height: min(860px, 94vh); background: var(--bg); color: var(--ink); border-radius: 8px; box-shadow: 0 20px 60px rgba(0,0,0,.3); display: grid; grid-template-rows: auto 1fr; overflow: hidden; font: 14px var(--sans); }
.cite header { display: flex; align-items: center; gap: 14px; padding: 12px 18px; border-bottom: 1px solid var(--rule); }
.cite header b { font: 600 20px var(--serif); }
.cite header input { flex: 0 1 280px; font: 15px var(--serif); padding: 5px 9px; border: 1px solid var(--rule); background: var(--pane); color: var(--ink); border-radius: 4px; }
.cite header .x { margin-left: auto; font-size: 22px; border: 0; background: none; color: var(--muted); cursor: pointer; }
.cite .cbody { display: grid; grid-template-columns: 290px 1fr; min-height: 0; }
.cite aside { border-right: 1px solid var(--rule); padding: 14px 16px; overflow: auto; background: var(--pane); }
.cite aside h5 { font: 600 11.5px var(--sans); color: var(--muted); margin: 16px 0 6px; text-transform: uppercase; letter-spacing: .04em; } .cite aside h5:first-child { margin-top: 0; }
.cite .seg { display: flex; border: 1px solid var(--rule); border-radius: 5px; overflow: hidden; }
.cite .seg button { flex: 1; font: 13px var(--sans); padding: 6px 4px; border: 0; background: var(--bg); color: var(--ink); cursor: pointer; } .cite .seg button + button { border-left: 1px solid var(--rule); }
.cite .seg button.on { background: var(--ink); color: var(--bg); }
.cite aside select { width: 100%; font: 13px var(--sans); padding: 5px; border: 1px solid var(--rule); background: var(--bg); color: var(--ink); }
.cite .trs { max-height: 230px; overflow: auto; border: 1px solid var(--rule); background: var(--bg); padding: 4px 8px; }
.cite .trs label { display: flex; gap: 7px; padding: 2px 0; font-size: 13px; cursor: pointer; }
.cite .chips { display: flex; flex-wrap: wrap; gap: 5px; }
.cite .chips button { font: 15px var(--serif); border: 1px solid var(--rule); background: var(--bg); color: var(--ink); border-radius: 12px; padding: 1px 9px; cursor: pointer; }
.cite .chips button small { font: 11px var(--sans); color: var(--muted); margin-left: 4px; }
.cite .chips button.on { border-color: var(--red); background: var(--red); color: #fff; } .cite .chips button.on small { color: #fff; }
.cite main { overflow: auto; padding: 18px 22px 30px; }
.cite .pics { display: grid; gap: 18px; } .cite .pics.two { grid-template-columns: 1fr 1fr; }
.cite figure { margin: 0; } .cite figure canvas { width: 100%; height: auto; display: block; border: 1px solid var(--rule); border-radius: 4px; }
.cite figure.port canvas { max-height: 64vh; width: auto; max-width: 100%; }
.cite .acts { display: flex; gap: 8px; margin-top: 7px; }
.cite .acts button, .cite .post button { font: 13px var(--sans); border: 1px solid var(--rule); background: var(--bg); color: var(--ink); border-radius: 4px; padding: 5px 11px; cursor: pointer; }
.cite .acts button:hover, .cite .post button:hover { border-color: var(--ink); }
.cite .acts .ok, .cite .post .ok { color: var(--red); border-color: var(--red); }
.cite h4 { font: 600 12px var(--sans); color: var(--muted); text-transform: uppercase; letter-spacing: .04em; margin: 26px 0 8px; }
.cite .post { border: 1px solid var(--rule); border-radius: 6px; padding: 10px 12px; margin-bottom: 10px; background: var(--pane); }
.cite .post pre { white-space: pre-wrap; font: 15px/1.45 var(--serif); margin: 0 0 8px; }
.cite .post .n { font: 12px var(--sans); color: var(--muted); margin-left: 8px; } .cite .post .n.over { color: var(--red); }
.cite .wait { color: var(--muted); font: italic 16px var(--serif); }`;
  document.head.appendChild(css);
  const btn = document.createElement("button"); btn.className = "citebtn"; btn.textContent = "Cite"; btn.hidden = true; document.body.appendChild(btn);
  const win = document.createElement("div"); win.className = "cite"; win.hidden = true; document.body.appendChild(win);

  /* picking verses: a number clicked, then another shift-clicked */
  const rows = () => [...document.querySelectorAll("#read .v[data-v], #read .row[data-v]")];
  function mark() {
    rows().forEach(r => r.classList.toggle("csel", !!sel && +r.dataset.v >= sel[0] && +r.dataset.v <= sel[1]));
    place();
  }
  function place() {
    const last = sel && rows().filter(r => r.classList.contains("csel")).pop();
    if (!last) { btn.hidden = true; return; }
    const r = last.getBoundingClientRect(), pane = document.querySelector(".read").getBoundingClientRect();
    btn.hidden = r.bottom < pane.top || r.top > pane.bottom;
    btn.style.top = Math.min(pane.bottom - 40, r.bottom + 6) + "px"; btn.style.left = Math.min(pane.right - 110, Math.max(pane.left + 8, r.left + 36)) + "px";
    btn.textContent = sel[1] > sel[0] ? `Cite ${sel[0]}–${sel[1]}` : `Cite ${sel[0]}`;
  }
  document.addEventListener("click", e => {
    const n = e.target.closest("#read .v > sup, #read .row > .vn");
    if (n) { const v = +n.parentNode.dataset.v;
      if (e.shiftKey && anchor != null) sel = [Math.min(anchor, v), Math.max(anchor, v)];
      else if (sel && sel[0] === v && sel[1] === v) { sel = null; anchor = null; }
      else { sel = [v, v]; anchor = v; }
      mark(); return; }
  }, true);
  new MutationObserver(() => { if (sel && !rows().some(r => r.classList.contains("csel"))) { if (rows().length) mark(); } }).observe(document.getElementById("read"), { childList: true });
  document.querySelector(".read").addEventListener("scroll", place, { passive: true });
  addEventListener("resize", place);
  btn.onclick = () => open(`${one(book, books.find(b => b[1] === book)[0])} ${ch}:${sel[0]}${sel[1] > sel[0] ? "-" + sel[1] : ""}`);

  let data = null, busy = 0;
  async function open(ref) {
    win.hidden = false;
    const p = parse(ref);
    win.innerHTML = `<div class="cbox"><header><b>Cite</b><input class="cref" aria-label="Passage" value="${esc(p ? refOf(p) : ref)}"><button class="x" aria-label="Close">×</button></header><div class="cbody"><aside></aside><main><p class="wait">Loading…</p></main></div></div>`;
    win.querySelector(".x").onclick = close;
    const inp = win.querySelector(".cref");
    inp.onkeydown = e => { if (e.key === "Enter") open(inp.value); };
    if (!p) { win.querySelector("main").innerHTML = `<p class="wait">Not a passage: try “Romans 3:23-26”.</p>`; return; }
    data = await gather(p);
    if (!data.vs.length) { win.querySelector("main").innerHTML = `<p class="wait">No such verses.</p>`; return; }
    O.word = data.words.some(w => w.n === O.word) ? O.word : wordDefault(data); O.father = 0;
    controls(); render();
  }
  function close() { win.hidden = true; data = null; }
  win.addEventListener("click", e => { if (e.target === win) close(); });
  addEventListener("keydown", e => { if (e.key === "Escape" && !win.hidden) close(); });

  function controls() {
    const a = win.querySelector("aside"), seg = (k, list) => `<div class="seg" data-k="${k}">${list.map(([v, l]) => `<button data-v="${v}" class="${O[k] === v ? "on" : ""}">${l}</button>`).join("")}</div>`;
    const tr = O.tr || readTr, s = O.style;
    a.innerHTML = `<h5>Style</h5>${seg("style", STYLES)}<h5>Size</h5>${seg("size", [["land", "Landscape"], ["port", "Portrait"]])}<h5>Theme</h5>${seg("theme", [["light", "Light"], ["dark", "Dark"]])}`
      + (s === "verse" || s === "receipts" ? `<h5>Translation</h5><select class="tr">${ENG.map(k => `<option value="${k}"${k === tr ? " selected" : ""}>${esc(engName(k))}</option>`).join("")}</select>` : "")
      + (s === "compare" ? `<h5>Translations</h5><div class="trs">${ENG.map(k => `<label><input type="checkbox" value="${k}"${O.cmp.includes(k) ? " checked" : ""}>${esc(engName(k))}</label>`).join("")}</div>` : "")
      + ((s === "orig" || s === "receipts") && data.words.length ? `<h5>Word</h5><div class="chips">${data.words.map(w => `<button data-n="${w.n}" class="${w.n === O.word ? "on" : ""}" title="${w.n}">${esc(w.w)}<small>${esc(w.gloss || "")}</small></button>`).join("")}</div>` : "")
      + (s === "receipts" && data.fathers.length ? `<h5>Father</h5><select class="fa">${data.fathers.map((f, i) => `<option value="${i}"${i === O.father ? " selected" : ""}>${esc(f.who)} · ${esc(f.text.slice(0, 40))}…</option>`).join("")}</select>` : "");
    a.querySelectorAll(".seg").forEach(g => g.querySelectorAll("button").forEach(b => b.onclick = () => { O[g.dataset.k] = b.dataset.v; save(); controls(); render(); }));
    const t = a.querySelector(".tr"); if (t) t.onchange = () => { O.tr = t.value; save(); render(); };
    a.querySelectorAll(".trs input").forEach(c => c.onchange = () => {
      O.cmp = [...a.querySelectorAll(".trs input:checked")].map(x => x.value);
      if (O.cmp.length > 6) { c.checked = false; O.cmp = O.cmp.filter(x => x !== c.value); }
      if (!O.cmp.length) { c.checked = true; O.cmp = [c.value]; }
      save(); render(); });
    a.querySelectorAll(".chips button").forEach(b => b.onclick = () => { O.word = b.dataset.n; controls(); render(); });
    const fa = a.querySelector(".fa"); if (fa) fa.onchange = () => { O.father = +fa.value; render(); };
  }
  async function render() {
    const me = ++busy, m = win.querySelector("main");
    await Promise.all([`${SERIF}`].flatMap(f => ["", "italic ", "600 "].map(w => document.fonts.load(`${w}40px ${f}`).catch(() => {}))));
    const d = data, tr = O.tr || readTr;
    const pics = O.style === "verse" ? [await verseCard(d, tr)] : O.style === "compare" ? [await compareCard(d, O.cmp)] : O.style === "orig" ? [await origCard(d)] : await receipts(d);
    const ps = await posts(d);
    if (me !== busy || !data) return;
    const name = `${refOf(d.p).replace(/[^\w]+/g, "-")}-${O.style}`;
    m.innerHTML = `<div class="pics${pics.length > 1 && O.size === "land" ? " two" : ""}"></div><h4>${ps.length > 1 ? `Thread · ${ps.length} posts` : "Post"}</h4><div class="posts"></div>`;
    const box = m.querySelector(".pics");
    pics.forEach((cv, i) => {
      const f = document.createElement("figure"); f.className = O.size; f.appendChild(cv);
      f.insertAdjacentHTML("beforeend", `<div class="acts"><button class="cp">Copy image</button><button class="dl">Download</button></div>`);
      f.querySelector(".cp").onclick = e => cv.toBlob(async b => { try { await navigator.clipboard.write([new ClipboardItem({ "image/png": b })]); done(e.target, "Copied"); } catch (x) { done(e.target, "Not allowed here"); } });
      f.querySelector(".dl").onclick = () => { const a = document.createElement("a"); a.download = `${name}${pics.length > 1 ? "-" + (i + 1) : ""}.png`; a.href = cv.toDataURL("image/png"); a.click(); };
      box.appendChild(f);
    });
    const pb = m.querySelector(".posts");
    ps.forEach((t, i) => {
      const n = LEN(t), d_ = document.createElement("div"); d_.className = "post";
      d_.innerHTML = `<pre>${esc(t)}</pre><button class="ct">Copy</button>${i === 0 ? `<button class="px">Post on X</button>` : ""}<span class="n${n > 280 ? " over" : ""}">${n}/280</span>`;
      d_.querySelector(".ct").onclick = async e => { try { await navigator.clipboard.writeText(t); done(e.target, "Copied"); } catch (x) { done(e.target, "Not allowed here"); } };
      const px = d_.querySelector(".px"); if (px) px.onclick = () => window.open("https://x.com/intent/post?text=" + encodeURIComponent(t), "_blank", "noopener");
      pb.appendChild(d_);
    });
  }
  function done(b, msg) { const t = b.textContent; b.textContent = msg; b.classList.add("ok"); setTimeout(() => { b.textContent = t; b.classList.remove("ok"); }, 1400); }
  return { open, parse };
})();
