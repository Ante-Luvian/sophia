/* The Hexapla's other collections in the new design: the Bible's layout (the book list, the columns, the study panel
   with its tabs), reading each collection's own data as the classic readers do: hexapla.js's (the Quran, the Mishnah,
   the Tosefta, the two Talmuds, the Zohar, the Hadith) and homer.js's (the Greek, Latin, Pali and Sanskrit texts). */
"use strict";
const ROOT = document.documentElement;
const COL = ROOT.dataset.col || new URLSearchParams(location.search).get("col") || "quran";
/* the private collections (data-local): hexapla.js's kind of data, kept on this computer only */
const LOCAL = !!ROOT.dataset.local;
const TXB = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) ? "/texts-loc" + "al/" : "https://ante-luvian.github.io/scriptorium-texts/";
const HX = ["quran", "mishnah", "tosefta", "talmud", "yerushalmi", "zohar", "hadith"].includes(COL) || LOCAL;
const NEW = /^\/new\//.test(location.pathname) || !!ROOT.dataset.base;
const BASE = ROOT.dataset.base || "/new/hexapla/";     // (where the collections' pages are)
const REMOTE = { talmud: "https://ante-luvian.github.io/hexapla-talmud/talmud/data/", yerushalmi: "https://ante-luvian.github.io/hexapla-talmud/yerushalmi/data/" };
const D = ROOT.dataset.data || REMOTE[COL] || `/hexapla/${COL}/data/`;
const STAMP = ROOT.dataset.stamp ? "?s=" + ROOT.dataset.stamp : "";
const MEMO = new Map();
const J = u => { if (!MEMO.has(u)) MEMO.set(u, fetch(/^(\/|https?:)/.test(u) ? u : D + u + STAMP).then(r => r.ok ? r.json() : null).catch(() => null)); return MEMO.get(u); };
const esc = s => String(s == null ? "" : s).normalize("NFC").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const $ = id => document.getElementById(id);
const COLLECTIONS = [["", "Bible"], ["quran", "Quran"], ["mishnah", "Mishnah"], ["tosefta", "Tosefta"], ["talmud", "Babylonian Talmud"], ["yerushalmi", "Jerusalem Talmud"], ["zohar", "Zohar"], ["hadith", "Hadith"], ["pali", "Pali Canon"], ["sanskrit", "Sanskrit"], ["homer", "Homer"], ["hesiod", "Hesiod"], ["aeschylus", "Aeschylus"], ["sophocles", "Sophocles"], ["euripides", "Euripides"], ["plato", "Plato"], ["aristotle", "Aristotle"], ["virgil", "Virgil"], ["ovid", "Ovid"]];
const TITLE = Object.fromEntries(COLLECTIONS);
/* a page of the new design: the Bible's, another collection's, the Glossa's */
function colHref(c, hash) {
  const h = hash ? "#" + encodeURIComponent(hash) : "";
  if (c && c[0] === "/") return c + h;          // (a collection of the page's own list: its path)
  if (NEW) return BASE + (c ? c + "/" : "") + h;
  return (c ? `collection.html?col=${c}` : "index.html") + h;
}
function glossaHref(hash) { return (NEW ? "/new/glossa/" : "glossa.html") + "#" + encodeURIComponent(hash); }

let view = localStorage.newView || "cols", tab = localStorage.newTab === undefined ? "notes" : localStorage.newTab || null;
let cols = JSON.parse(localStorage["newCols_" + COL] || '["en","o"]');
let open = JSON.parse(localStorage.mockOpen || "{}");
/* the notes under every verse, as well as in the study panel (an option, off unless the reader turns it on) */
const UK = LOCAL ? "newUnderLocal" : "newUnder";
let under = localStorage[UK] === "1";
let U = [], cur = { u: null, c: 1, v: null, data: null };

/* ════ hexapla.js's collections ════════════════════════════════════════════════════════════════════ */
const hx = (() => {
  let CFG = {}, BOOKS = [], BY_NAME = {}, PAR = {};
  const QURAN = COL === "quran";
  const ALIAS = { q: "Quran", koran: "Quran", qur: "Quran", surah: "Quran", sura: "Quran" };
  const norm = s => s.toLowerCase().replace(/^(i{1,3})\s+(?=[a-z])/, (m, r) => r.length + " ").replace(/[\s.]+/g, "");
  function findBook(raw) {
    const bs = BOOKS.find(b => b.slug === String(raw).trim()); if (bs) return bs;   // (a book by its slug: two books may share a name)
    const k = norm(raw); if (!k) return null;
    if (BY_NAME[k]) return BY_NAME[k];
    if (ALIAS[k]) return BY_NAME[norm(ALIAS[k])];
    return BOOKS.find(b => b.key.indexOf(k) === 0) || null;
  }
  const flat = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/^(al|an|ar|as|at|ad|adh|ash|az)[-\s]/, "").replace(/[^a-z0-9]/g, "");
  function lone(s) {
    s = String(s).trim();
    if (BOOKS.length !== 1) return s;
    if (/^\d/.test(s)) return BOOKS[0].name + " " + s;
    const m = s.match(/^(.*?)\s*(\d+)?\s*$/), k = flat(m[1]), names = BOOKS[0].names || [];
    if (k.length > 2) for (let i = 0; i < names.length; i++) if (flat(names[i][0]).indexOf(k) === 0) return BOOKS[0].name + " " + (i + 1) + (m[2] ? ":" + m[2] : "");
    return s;
  }
  function parse(s) {
    s = lone(s);
    const whole = BY_NAME[norm(String(s).trim())];                 // (a book's whole name: "33. The Leiden Hymns", not book "3")
    if (whole) return { u: whole.slug, c: 1, v: null };
    const lm = String(s).trim().match(/^(.+?)\s+([^\s]+)$/);
    const ln = lm && BY_NAME[norm(lm[1])];                          // ("33. The Leiden Hymns 2:4": its name, then the place)
    if (ln && !ln.labels) { const pm = /^(\d+)(?:[:.](\d+))?$/.exec(lm[2]); if (pm) return { u: ln.slug, c: +pm[1], v: pm[2] ? +pm[2] : null }; }
    const lb = lm && findBook(lm[1]);
    if (lb) for (const book of [lb].concat(BOOKS.filter(b => b !== lb && b.name === lb.name))) {   // (a shared name: the book with the label)
      if (book.labels) { const parts = lm[2].split(":");
        for (let k = parts.length; k >= 1; k--) { const i = book.labels.indexOf(parts.slice(0, k).join(":")); if (i < 0) continue;
          const rest = parts.slice(k); if (rest.length && !/^\d+/.test(rest[0])) continue;
          return { u: book.slug, c: i + 1, v: rest.length ? parseInt(rest[0], 10) : null }; } } }
    const m = String(s).trim().match(/^(.+?)\s*(\d+)(?:\s*[:.]\s*(\d+))?/);
    const book = m ? findBook(m[1]) : findBook(s);
    if (!book) return null;
    return { u: book.slug, c: m ? +m[2] : 1, v: m && m[3] ? +m[3] : null };
  }
  const label = (b, c) => b.labels ? b.labels[c - 1] : String(c);
  const refText = (u, c, v) => { const b = U.find(x => x.key === u).b; return b.name + " " + label(b, c) + (v ? ":" + v : ""); };
  async function init() {
    CFG = (await J("config.json")) || {};
    const bs = await J("books.json");
    PAR = (await J("par/books.json")) || {};
    BOOKS = bs.map(b => { const o = { name: b[0], slug: b[1], t: b[2], chapters: b[3], il: b[4], names: b[5], key: norm(b[0]) };
      if (b[6]) { o.labels = b[6].labels; o.disp = b[6].disp; o.short = b[6].short; o.cnames = b[6].cnames; (b[6].alias || []).forEach(a => ALIAS[norm(a)] = b[0]); }
      return o; });
    BOOKS.forEach(b => BY_NAME[b.key] = b);
    const groups = CFG.groups || { qu: "Quran" };
    return BOOKS.map(b => ({ key: b.slug, name: b.name, group: groups[b.t] || "", n: b.chapters, b,
      label: c => label(b, c), disp: c => b.disp ? b.disp[c - 1] : label(b, c), title: c => (b.names && b.names[c - 1] && b.names[c - 1][0]) || (b.cnames && b.cnames[c - 1]) || "" }));
  }
  const origName = () => CFG.orig ? CFG.orig.name : "Arabic", origLang = () => CFG.orig ? CFG.orig.lang : "ar", rtl = () => CFG.orig ? !!CFG.orig.rtl : true;
  async function text(b) {
    let t = await J("text/" + b.slug + ".json");
    if (t && !t[1] && !t._n) { const ks = Object.keys(t).filter(k => /^\d+$/.test(k)).sort((x, y) => x - y);
      if (ks.length) { const o = { _n: 1 }; ks.forEach((k, i) => o[i + 1] = t[k]); b.labels = b.labels || ks; t = o; MEMO.set("text/" + b.slug + ".json", Promise.resolve(o)); } }
    return t || {};
  }
  async function parOf(b, c) {
    if (!(PAR[b.slug] || []).includes("o") && !CFG.ilPar) return null;
    if (!CFG.ilPar) return ((await J(`par/${b.slug}/${c}.json`)) || {}).o || null;
    const l = await J(`il/${b.slug}/${c}.json`); if (!l) return null;
    const o = {}; for (const v in l.w) o[v] = l.w[v].map(x => [x[0], x[1] || "", 0]); return o;
  }
  const tokens = (s, word) => typeof s === "string" ? esc(s) : s.map((w, i) => {
    const t = esc(w[0]); const m = t.match(/^(.*?)([)\]»,.;:·!?’'׃׀]*)$/);
    return (w[1] ? `<span class="wd" data-s="${w[1]}">${m[1]}</span>${m[2]}` : t) + (w[2] || i === s.length - 1 ? "" : " ");
  }).join("");
  async function load(u, c) {
    const b = U.find(x => x.key === u).b;
    const [t, par, il] = await Promise.all([text(b), parOf(b, c), b.il ? J(`il/${b.slug}/${c}.json`) : null]);
    const vs = t[String(c)] || [];
    const wk = CFG.work ? ((CFG.work[b.t] || CFG.work._) || ["", ""]) : ["The Quran", "Pickthall’s English"];
    const sn = QURAN ? b.names && b.names[c - 1] : null;
    return { b, par, il, vs,
      title: QURAN ? `Surah ${c}` : `${b.short || b.name} ${b.disp ? b.disp[c - 1] : label(b, c)}`,
      work: wk[0] + (wk[1] ? " · " + wk[1] : ""),
      sub: sn ? sn[0] + (sn[1] ? ", " + sn[1] : "") : (b.cnames && b.cnames[c - 1]) || (b.names && b.names[c - 1] && b.names[c - 1][0]) || "",
      basmala: QURAN && c !== 1 && c !== 9,
      rows: vs.map(p => ({ v: String(p[0]), n: String(p[0]), head: p[2] || "", en: CFG.html ? p[1] : esc(p[1]), o: par && par[p[0]] ? tokens(par[p[0]]) : "" })),
      enName: CFG.english || "Pickthall", oName: origName(), oDir: rtl() ? "rtl" : "ltr", oLang: origLang(), src: CFG.src || "" };
  }
  /* the study panel's pieces for a verse */
  async function side(d, v) {
    const b = d.b, c = cur.c, P = [];
    /* (the notes, cross-references and commentary asked for at once, not one after another) */
    J(`notes/${b.slug}/${c}.json`);
    if (CFG.xref !== false) J(`xref/${b.slug}.json`);
    if (CFG.comm !== false) J(CFG.commCh ? `comm/${b.slug}/${c}.json` : `comm/${b.slug}/${c}/${v}.json`);
    const cells = d.il && d.il.w && d.il.w[v];
    if (cells && cells.length) {
      let h = d.il.o && d.il.o[v] ? `<p class="note">${esc(origName())} ${esc(d.il.o[v])}</p>` : "";
      h += `<div class="il"${d.il.rtl || rtl() ? ' dir="rtl"' : ""}>`;
      if (QURAN) h += cells.map(x => `<span class="w" data-s="${x[2]}" title="${esc(x[5] + (x[6] ? ". With " + x[6] : ""))}"><span class="o" lang="ar">${esc(x[0])}</span><span class="tr" dir="ltr">${esc(x[1] || arTranslit(x[0]))}</span><span class="gl" dir="ltr">${esc(x[3])}</span><span class="sn ar" lang="ar">${esc(x[4] || x[2])}</span></span>`).join("");
      else h += cells.map(x => { const e = x[1] && d.il.d ? d.il.d[x[1]] : null;
        return `<span class="w"${e ? ` data-s="${x[1]}"` : ""}><span class="o" lang="${origLang()}">${esc(x[0])}</span><span class="tr" dir="ltr">${esc(heTranslit(x[0]))}</span><span class="gl" dir="ltr">${esc(e ? e[1] : "")}</span>${e ? `<span class="sn" lang="he">${esc(e[0])}</span>` : ""}</span>`; }).join("");
      P.push(["il", "Interlinear", origName(), h + `</div><div class="dictbox"></div>`, "lang"]);
    }
    const s = d.par && d.par[v];
    if (s) P.push(["o", origName(), "", `<div class="orig" dir="${rtl() ? "rtl" : "ltr"}" lang="${origLang()}">${tokens(s)}</div><div class="dictbox"></div>`, "lang"]);
    const notes = await J(`notes/${b.slug}/${c}.json`);
    const ns = notes && notes[v];
    if (ns && ns.length) {
      const kind = (CFG.noteKind && (CFG.noteKind[b.t] || CFG.noteKind._ || CFG.noteKind)) || "Note";
      P.push(["notes", (typeof CFG.notes === "string" ? CFG.notes : "Notes"), "", ns.map(n => {
        if (typeof n === "string") return n.slice(0, 3) === "<p " ? n : `<p>${n}</p>`;
        const vt = n[1].map((s, i) => esc(s) + (i < n[2].length ? `<sup class="nm">${n[2][i]}</sup>` : "")).join("");
        return `<p class="netv"><span class="nk">${esc(n[0])}</span> ${vt}</p><ol class="netn">` + n[2].concat(Object.keys(n[3]).filter(k => !n[2].includes(k))).filter(k => n[3][k])
          .map(k => `<li><span class="nn">${esc(k)}</span><span class="nk">${esc(typeof kind === "string" ? kind : "Note")}</span> ${esc(n[3][k]).replace(/\n/g, "<br>")}</li>`).join("") + "</ol>";
      }).join(""), "notes"]);
    }
    if (CFG.xref !== false) {
      const x = await J(`xref/${b.slug}.json`);
      const refs = (x && x[c] && x[c][v]) || [];
      if (refs.length) P.push(["xref", "Cross-references", refs.length + "", `<ol class="xrefs">${refs.map((r, i) => {
        const path = r[2] || "", where = path === "/hexapla/" ? "" : path ? path.replace(/^\/hexapla\/|\/$/g, "") : COL;
        return `<li${i >= 15 ? " hidden" : ""}><a class="ref" data-col="${esc(where)}" href="${colHref(where, r[0])}">${esc(r[0])}</a> <span class="pv"${r[3] ? "" : ` data-r="${esc(r[0])}" data-c="${esc(where)}"`}>${r[3] ? esc(r[3]) : ""}</span></li>`; }).join("")}</ol>`
        + (refs.length > 15 ? `<button class="more xmore">Show more (${refs.length - 15})</button>` : ""), "notes"]);
    }
    const comm = CFG.comm === false ? [] : CFG.commCh ? ((await J(`comm/${b.slug}/${c}.json`)) || {})[v] || [] : (await J(`comm/${b.slug}/${c}/${v}.json`)) || [];
    comm.forEach((g, i) => {
      const inner = (g[3] ? `<blockquote>${md(g[3])}</blockquote>` : "") + g[2].map(md).join("<hr>");
      P.push(["c" + i + "|" + g[0], g[0], g[1], g[4] === "he" ? `<div class="hecomm" dir="rtl" lang="he">${inner}</div>` : inner, "comm"]);
    });
    return P;
  }
  const md = s => s.split(/\n{2,}/).map(p => { const h = esc(p.trim()).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\*(.+?)\*/g, "<i>$1</i>").replace(/\n/g, "<br>"); return h ? `<p>${h}</p>` : ""; }).join("");
  /* a cross-reference's words, where the data gives none: this collection's text, or the Bible's KJV */
  async function preview(ref, where, src) {
    if (src) {                                   // (the Talmud, the Tosefta, the Mishnah: their text file, chapter, verses)
      const [path, ck, v, v2] = src.split("|"), t = await J(path), rows = (t && t[ck]) || [];
      const ps = v ? rows.filter(x => x[0] >= +v && x[0] <= +(v2 || v)) : rows.slice(0, 6);
      const clean = s => String(s).replace(/<sup[^>]*>.*?<\/sup>/g, "").replace(/\*<i>.*?<\/i>/g, "").replace(/<(?!\/?(?:b|i)>)[^>]+>/g, "");
      return ps.map(p => (ps.length > 1 ? `<sup>${p[0]}</sup>` : "") + clean(p[1])).join(" ") + (!v && rows.length > 6 ? " …" : "");
    }
    if (where === "") { const m = ref.match(/^(.+?)\s+(\d+):(\d+)(?:-(\d+))?/); if (!m) return "";
      const t = await J("/hexapla/data/text/" + m[1].toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".json"); if (!t) return "";
      return (t[m[2]] || []).filter(p => p[0] >= +m[3] && p[0] <= +(m[4] || m[3])).map(p => `<sup>${p[0]}</sup>${esc(p[1])}`).join(" "); }
    if (where !== COL) return "";
    const r = parse(ref); if (!r) return "";
    /* a verse, a range ("33:2-9"), or a chapter's opening verses */
    const t = await text(U.find(x => x.key === r.u).b), rows = t[r.c] || [], to = (String(ref).match(/:\d+-(\d+)$/) || [])[1];
    const ps = r.v ? rows.filter(x => x[0] >= r.v && x[0] <= +(to || r.v)) : rows.slice(0, 6);
    const clean = s => (CFG.html ? s : esc(s)).replace(/<sup class="nm">[^<]*<\/sup>/g, "");
    return ps.map(p => (ps.length > 1 ? `<sup>${p[0]}</sup>` : "") + clean(p[1])).join(" ") + (!r.v && rows.length > 6 ? " …" : "");
  }
  const bucket = n => n[0] + Math.floor(+n.slice(1) / 100);
  async function dict(box, n) {
    const kind = n[0];
    const [dd, conc] = await Promise.all([J(kind === "J" && CFG.dict ? CFG.dict + bucket(n) + ".json" : "strongs/" + bucket(n) + ".json"), J("conc/" + bucket(n) + ".json")]);
    const e = dd && dd[n], refs = (conc && conc[n]) || [];
    if (!e) { box.innerHTML = `<div class="dict"><h2>${esc(n)}</h2><p class="none">Not in the dictionary.</p></div>`; return; }
    let h;
    if (kind === "J") h = `<p class="num">Jastrow</p><h2 lang="he" dir="rtl">${esc(e.h)}</h2>` + (e.m ? `<p class="pos">${esc(e.m)}</p>` : "") + `<div class="jas" lang="en">${e.d || '<p class="none">No definition.</p>'}</div>`;
    else {
      if (e.ri != null && e.lane === undefined) { const l = await J("lane/" + Math.floor(e.ri / 50) + ".json"); e.lane = (l && l[e.ri]) || ""; }
      h = `<p class="num">Arabic</p><h2 lang="ar" dir="rtl">${esc(e.h)}</h2><p class="tl"><i>${esc(arTranslit(e.h))}</i>${e.g ? ", " + esc(e.g) : ""}${e.pn ? ", a name" : ""}</p>`
        + (e.s ? `<p>${esc(e.s)}</p>` : `<p class="none">${e.pn ? "A name. " : ""}Wiktionary has no meaning for this word.</p>`)
        + (e.r ? `<p class="deriv">Root <span lang="ar">${esc(e.r)}</span></p>` : "")
        + (e.lane ? `<details class="ls"><summary>Lane, <i>An Arabic-English Lexicon</i>: the root <span lang="ar">${esc(e.r)}</span></summary><div class="lane" lang="en">${e.lane}</div></details>` : e.r ? `<p class="none">This root is not in Lane’s Lexicon here (his own work ended with the letter ق).</p>` : "");
    }
    const count = refs.length / 3, unit = CFG.unit || "verse";
    h += `<h3>${count ? (count >= 1000 && kind === "J" ? "More than 1,000 " + unit + "s" : count + " " + unit + (count === 1 ? "" : "s")) + " in the " + (kind === "J" ? (CFG.title || "text") : "Quran") : "No verses in the interlinear"}</h3><ol class="conc"></ol><button type="button" class="more" hidden></button>`;
    h += `<p class="src">${kind === "J" ? "Marcus Jastrow, <i>A Dictionary of the Targumim, the Talmud Babli and Yerushalmi, and the Midrashic Literature</i> (1903), as Sefaria has it." : "Meanings from English Wiktionary (CC BY-SA). Lane, <i>An Arabic-English Lexicon</i> (1863–93), the Perseus Digital Library’s edition. The dictionary form, root and parsing from the Quranic Arabic Corpus (University of Leeds), GPL."}</p>`;
    box.innerHTML = `<div class="dict">${h}</div>`;
    const ol = box.querySelector(".conc"), btn = box.querySelector(".more");
    let shown = 0;
    const more = () => {
      for (let i = shown; i < Math.min(shown + 25, count); i++) {
        const u = U[refs[i * 3]], c = refs[i * 3 + 1], v = refs[i * 3 + 2]; if (!u) continue;
        const li = document.createElement("li");
        li.innerHTML = `<a href="#" class="cref">${esc(refText(u.key, c, v))}</a> <span class="pv" lang="${origLang()}" dir="${rtl() ? "rtl" : "ltr"}"></span>`;
        li.querySelector("a").onclick = ev => { ev.preventDefault(); go(u.key, c, v); };
        ol.appendChild(li);
        parOf(u.b, c).then(p => { const s = p && p[v]; if (!s || typeof s === "string") return;
          li.querySelector(".pv").innerHTML = s.map((w, j) => (w[1] === n ? `<b>${esc(w[0])}</b>` : esc(w[0])) + (w[2] || j === s.length - 1 ? "" : " ")).join(""); });
      }
      shown = Math.min(shown + 25, count); btn.hidden = shown >= count; btn.textContent = `Show more (${count - shown})`;
    };
    btn.onclick = more; more();
  }
  /* the chapters a word is in (its concordance), for the book list lit as a word is hovered */
  async function occurs(n) {
    const conc = await J("conc/" + bucket(n) + ".json"), refs = (conc && conc[n]) || [], out = [];
    for (let i = 0; i < refs.length; i += 3) if (U[refs[i]]) out.push([U[refs[i]].key, refs[i + 1]]);
    return out;
  }
  const hasAccents = () => CFG.orig && CFG.orig.lang === "he";
  async function lengths(u) { const b = U.find(x => x.key === u).b, t = await text(b); return Array.from({ length: b.chapters }, (_, i) => (t[String(i + 1)] || []).reduce((s, x) => s + textLen(x[1]), 0)); }
  return { init, load, side, dict, occurs, parse, refText, preview, hasAccents, lengths, first: () => CFG.first, cfg: () => CFG, rowOf: (d, v) => v == null ? null : String(v), placeOf: (d, row) => +row.v };
})();

/* ════ homer.js's collections ══════════════════════════════════════════════════════════════════════ */
const hm = (() => {
  const PROSE = COL === "plato" || COL === "aristotle", TRAGIC = ["sophocles", "aeschylus", "euripides"].includes(COL);
  const LATIN = COL === "virgil" || COL === "ovid", PALI = COL === "pali", SKT = COL === "sanskrit";
  const LANG = LATIN ? "la" : PALI ? "pi" : SKT ? "sa" : "grc", TONGUE = LATIN ? "Latin" : PALI ? "Pali" : SKT ? "Sanskrit" : "Greek";
  const SEP = PALI ? ":" : ".", BUCKET = 250, JOIN = "\u2060";
  const AUTHOR = { homer: "Homer", plato: "Plato", aristotle: "Aristotle", hesiod: "Hesiod", virgil: "Virgil", ovid: "Ovid", sophocles: "Sophocles", aeschylus: "Aeschylus", euripides: "Euripides", pali: "The Pali Canon", sanskrit: "Sanskrit" }[COL] || TITLE[COL];
  let WORKS = [], BY = {}, idx = {}, deps = {}, grp = {};
  const P = { pos: { n: "noun", v: "verb", a: "adjective", d: "adverb", l: "article", g: "particle", c: "conjunction", r: "preposition", p: "pronoun", m: "numeral", i: "interjection", e: "exclamation" },
    per: { 1: "1st", 2: "2nd", 3: "3rd" }, num: { s: "singular", p: "plural", d: "dual" },
    ten: { p: "present", i: "imperfect", r: "perfect", l: "pluperfect", t: "future perfect", f: "future", a: "aorist", q: "past" },
    mood: { i: "indicative", s: "subjunctive", o: "optative", n: "infinitive", m: "imperative", p: "participle", d: "gerund", g: "gerundive", u: "supine", j: "jussive", x: "absolutive", c: "conditional" },
    voice: { a: "active", p: "passive", m: "middle", e: "middle or passive", d: "deponent" }, gen: { m: "masculine", f: "feminine", n: "neuter", c: "masculine or feminine" },
    cas: { n: "nominative", g: "genitive", d: "dative", a: "accusative", v: "vocative", b: "ablative", l: "locative", i: "instrumental" }, deg: { c: "comparative", s: "superlative" } };
  function parseLong(t) {
    if (!t) return "";
    const c = (k, i) => P[k][t[i]] || ""; const out = [];
    if (t[0] === "v") { if (c("per", 1)) out.push(c("per", 1)); out.push(c("num", 2), c("ten", 3), c("mood", 4), c("voice", 5)); if (/[pgdu]/.test(t[4])) out.push(c("gen", 6), c("cas", 7)); }
    else out.push(c("per", 1), c("gen", 6), c("cas", 7), c("num", 2), c("deg", 8));
    const f = out.filter(Boolean); if (f[0] && /^\d/.test(f[0])) f[0] += " person";
    return (c("pos", 0) || "") + (f.length ? ": " + f.join(" ") : "");
  }
  function findWork(s) {
    const fl = x => String(x || "").toLowerCase().replace(/[\s.\-]+/g, ""), k = fl(s);
    if (!k) return null;
    return WORKS.find(w => fl(w.name).indexOf(k) === 0 || fl(w.short) === k || fl(w.slug).indexOf(k) === 0 || (w.abbr || []).includes(k)) || null;
  }
  function steph(k) { let m = /^(\d+)([a-e])(\d+)?/.exec(k || ""); if (m) return +m[1] * 10000 + (m[2].charCodeAt(0) - 96) * 100 + (m[3] ? +m[3] : 0);
    m = /^(\d+)(?:\.(\d+))?/.exec(k || ""); return m ? +m[1] * 10000 + (m[2] ? +m[2] : 0) : -1; }
  function partOf(w, sec) { const n = steph(sec); for (let i = 0; i < w.parts.length; i++) if (n <= steph(w.parts[i][2]) + 99) return i + 1; return w.parts.length; }
  function paliPart(w, n) { const i = w.labels.indexOf(n); if (i >= 0) return i + 1; const m = /^(.*?)(\d+)$/.exec(n); if (!m) return null;
    for (let j = 0; j < w.labels.length; j++) { const r = /^(.*?)(\d+)-(\d+)$/.exec(w.labels[j]); if (r && r[1] === m[1] && +r[2] <= +m[2] && +m[2] <= +r[3]) return j + 1; } return null; }
  const bl = (w, b) => w.labels ? w.labels[b - 1] : String(b);
  const partCount = w => PROSE ? w.parts.length : w.books;
  const secOf = l => { const m = /^(\d+[a-e]\d*|\d+\.\d+)(?:\.\d+)?$/.exec(String(l)); return m ? m[1] : String(l); };
  function parseRef(s) {
    const cw = cur.u ? BY[cur.u] : null;
    if (SKT) { const sm = String(s).trim().match(/^(.*?)\s*(\d+(?:\.\d+)*)?\s*$/), sw = sm && findWork(sm[1]); if (!sw) return null; if (!sm[2]) return { w: sw, b: 1, l: null };
      const nums = sm[2].split("."), labs = sw.labels || null, whole = labs ? labs.indexOf(sm[2]) : -1, head = labs ? labs.indexOf(nums.slice(0, -1).join(".")) : -1;
      if (!labs) return { w: sw, b: +nums[0], l: nums[1] || null }; if (head >= 0 && nums.length > 1) return { w: sw, b: head + 1, l: nums[nums.length - 1] }; if (whole >= 0) return { w: sw, b: whole + 1, l: null }; return null; }
    if (PALI) { const pm = String(s).trim().match(/^([A-Za-z]+)\.?\s*([\d.\-]+)?(?:\s*:\s*(\S+))?\s*$/), pw = pm ? findWork(pm[1]) : findWork(s); if (!pw) return null;
      if (!pm || !pm[2]) return { w: pw, b: 1, l: null }; const pb = paliPart(pw, pm[2]); if (!pb) return null;
      const ranged = /-/.test(pw.labels[pb - 1]) && pw.labels[pb - 1] !== pm[2];
      return { w: pw, b: pb, l: pm[3] ? (ranged ? pm[2].split(".").pop() + ":" + pm[3] : pm[3]) : ranged ? pm[2].split(".").pop() : null }; }
    if (PROSE) { const p = String(s).trim().match(/^(.*?)\s*(\d+)\s*(?:([a-e])\s*(\d+)?|\.(\d+))?(?:\.\d+)?\s*$/i), pw = p ? findWork(p[1] || (cw ? cw.name : "")) : findWork(s); if (!pw) return null;
      if (!p) return { w: pw, b: 1, l: null }; const paged = /^\d+[a-e]/.test(pw.parts[0][1]);
      if (!p[3] && !p[5] && +p[2] * 10000 < steph(pw.parts[0][1])) { for (let bi = 0; bi < pw.parts.length; bi++) if (pw.parts[bi][0] === p[2]) return { w: pw, b: bi + 1, l: null }; if (+p[2] <= pw.parts.length) return { w: pw, b: +p[2], l: null }; }
      const sec = paged ? p[2] + (p[3] ? p[3].toLowerCase() + (p[4] || "") : "a") : p[2] + (p[5] ? "." + p[5] : ".1");
      return { w: pw, b: partOf(pw, sec), l: sec }; }
    const mm = String(s).trim().match(/^(.*?)\s*(\d+(?:\s*[.:,]\s*\w+)*)\s*$/), lw = mm ? findWork(mm[1] || (cw ? cw.name : "")) : null;
    if (lw && lw.labels) { const ns = mm[2].split(/\s*[.:,]\s*/), li = lw.labels.indexOf(ns[0] + "." + ns[1]); if (ns.length > 1 && li >= 0) return { w: lw, b: li + 1, l: ns[2] || null };
      for (let q = 0; q < lw.labels.length; q++) if (lw.labels[q].split(".")[0] === ns[0]) return { w: lw, b: q + 1, l: null }; return { w: lw, b: 1, l: null }; }
    const m = String(s).trim().match(/^(.*?)\s*(\d+)(?:\s*[.:,]\s*(\d+\w?))?\s*$/), w = m ? findWork(m[1] || (cw ? cw.name : "")) : findWork(s);
    if (!w) return null;
    if (w.books === 1) return { w, b: 1, l: m ? (m[3] || m[2]) : null };
    return { w, b: m ? +m[2] : 1, l: m && m[3] ? m[3] : null };
  }
  function refText(u, b, l) {
    const w = BY[u];
    if (PROSE) return w.name + " " + (l ? secOf(l) : w.parts[b - 1][1]);
    if (PALI || SKT) return w.short + " " + bl(w, b) + (l ? SEP + l : "");
    if (w.books === 1) return w.name + (l ? " " + l : "");
    return w.name + " " + bl(w, b) + (l ? SEP + l : "");
  }
  async function init() {
    WORKS = (await J("works.json")) || [];
    WORKS.forEach(w => BY[w.slug] = w);
    return WORKS.map(w => ({ key: w.slug, name: w.name, group: "", n: partCount(w), w,
      label: b => PROSE ? (w.parts[b - 1][0] ? w.parts[b - 1][0] : w.parts[b - 1][1]) : bl(w, b),
      title: b => PROSE ? w.parts[b - 1][1] + "–" + w.parts[b - 1][2] : (w.titles && w.titles[b - 1]) || "" }));
  }
  function chunkLines(d, c) { let on = false; const out = []; for (const g of d.g) { if (g[0] === c[1]) on = true; if (on) out.push(g); if (g[0] === c[2]) break; } return out; }
  function chunkOf(d, line) {
    if (PROSE) { const s = secOf(line), n = steph(s); let at = null; for (const c of d.c) { if (c[0] === s) return s; if (steph(c[0]) <= n) at = c[0]; } return at != null ? at : d.c.length ? d.c[0][0] : null; }
    if (PALI) { let at = -1, row = null; const s = String(line);
      for (let i = 0; i < d.g.length; i++) if (d.g[i][0] === s || (at < 0 && d.g[i][0].indexOf(s + ":") === 0)) { at = i; break; }
      if (at < 0) return null; const firstOf = {}; d.c.forEach(c => firstOf[c[1]] = c[0]);
      for (let j = 0; j <= at; j++) if (firstOf[d.g[j][0]] != null) row = firstOf[d.g[j][0]]; return row; }
    const n = parseInt(line, 10); for (const c of d.c) if (parseInt(c[1], 10) <= n && n <= parseInt(c[2], 10)) return c[0]; return null;
  }
  function index(d) {
    idx = {}; deps = {}; grp = {};
    d.g.forEach(ln => ln[1].forEach((c, x) => { if (!c[4]) return; idx[c[4]] = { c, l: ln[0], x };
      if (c[5]) (deps[c[5]] = deps[c[5]] || []).push(c[4]); if (c[7]) (grp[c[7]] = grp[c[7]] || []).push(c[4]); }));
  }
  const joinUp = (cells, f) => cells.map((c, x) => (x && c[0].charAt(0) !== JOIN ? " " : "") + f(c, x)).join("");
  function lineHtml(ln, cells, marks) {
    const noted = {}; (marks || []).forEach(m => noted[m[0]] = 1);
    return joinUp(cells, (c, x) => { const t = esc(c[0].replace(JOIN, "")); if (c[1] == null) return t;
      const m = t.match(/^([(\[«‘“]*)(.*?)([)\],.;:·!?»’”]*)$/);
      return `${m[1]}<span class="wd tag${noted[x] ? " nm" : ""}" data-i="${c[1]}" data-k="${c[4] || 0}" data-l="${esc(ln)}" data-x="${x}">${m[2]}</span>${m[3]}`; });
  }
  async function load(u, b) {
    const w = BY[u], d = (await J(`${u}/${b}.json`)) || { g: [], e: [], c: [], n: {}, m: {} };
    index(d);
    const en = {}; (d.e || []).forEach(e => en[e[0]] = e[1]);
    const hasEn = !((PROSE || LATIN) && !w.trans);
    const rows = d.c.map((c, ci) => {
      const lines = chunkLines(d, c);
      const o = lines.map(ln => {
        if (PROSE) return `<span class="gline sp">${ln[2] ? `<span class="spk">${esc(ln[2])}</span> ` : ""}${lineHtml(ln[0], ln[1], (d.m || {})[ln[0]])}</span> `;
        if (PALI) return `<span class="gline pl">${lineHtml(ln[0], ln[1], (d.m || {})[ln[0]])}</span> `;
        return (ln[2] ? `<span class="spk gspk">${esc(ln[2])}</span>` : "") + `<span class="gline"><span class="ln">${esc(ln[0])}</span>${lineHtml(ln[0], ln[1], (d.m || {})[ln[0]])}</span>`;
      }).join("");
      let e = en[c[0]] || "";
      if (typeof e !== "string" && !e.length && ci > 0) e = `<span class="eu none">Translated with ${esc(d.c[ci - 1][0])}.</span>`;
      else if (typeof e !== "string") e = e.map(x => `<span class="eu">${x[0] ? `<span class="spk">${esc(x[0])}</span> ` : ""}${esc(x[1])}</span>`).join("");
      else e = esc(e);
      return { v: c[0], n: PROSE ? c[0] : c[1], en: hasEn ? e : "", o, first: c[1] };
    });
    const pt = PROSE ? w.parts[b - 1] : null;
    const title = PROSE ? (pt[0] ? `${w.name}, ${w.books} ${pt[0]}` : w.name) : PALI ? `${w.short} ${bl(w, b)}` : SKT ? `${w.name}, ${w.unit || "Chapter"} ${bl(w, b)}` : w.books === 1 ? w.name : `${w.name} ${bl(w, b)}`;
    const sub = PROSE ? (w.refs ? w.refs + " " : "") + pt[1] + "–" + pt[2] : (w.titles && w.titles[b - 1]) || "";
    return { w, d, rows, title, work: AUTHOR + (w.trans ? " · " + w.trans : ""), sub, enName: hasEn ? "English (" + (w.tshort || (w.trans ? w.trans.replace(/\s*\(.*$/, "").split(" ").pop() : "Murray")) + ")" : "", oName: TONGUE, oDir: "ltr", oLang: LANG,
      src: w.src || (COL === "homer" ? "Greek: " + (w.slug === "iliad" ? "D. B. Monro and T. W. Allen, Oxford Classical Text (1920)" : "A. T. Murray, Loeb Classical Library (1919)") + ". English: A. T. Murray, Loeb Classical Library. Each word’s dictionary form and parsing: the Ancient Greek Dependency Treebank (Perseus). Texts, commentaries and dictionaries from the Perseus Digital Library, CC BY-SA 3.0." : "") };
  }
  const lex = id => J("lex/" + Math.floor(id / BUCKET) + ".json").then(d => d && d[id]);
  async function lexMany(ids) { const bs = [...new Set(ids.map(i => Math.floor(i / BUCKET)))]; const all = await Promise.all(bs.map(k => J("lex/" + k + ".json"))); const out = {}; all.forEach(d => Object.assign(out, d || {})); return out; }
  const ALL = PROSE || COL === "hesiod" || LATIN || TRAGIC;
  const cnt = (e, wi) => !e ? 0 : ALL ? (e.t != null ? e.t : (e.n || []).reduce((a, x) => a + x, 0)) : (e.n ? e.n[wi] : e.t || 0);
  const isName = h => { const c = (h || "").charAt(0); return !!c && c !== c.toLowerCase(); };
  function gloss(s, head) { let g = s.split(/;\s*/)[0].replace(/^(As (?:fem|masc|neut)\.? pl\.?|Of persons|Of things)[,:]?\s*/i, ""); const w = g.split(/,\s*/);
    g = w[0] + (w[1] && (w[0] + w[1]).length < 22 ? ", " + w[1] : ""); if (g.length > 30) g = g.slice(0, 28).replace(/\s+\S*$/, "") + "…"; return isName(head || "") ? g : g.charAt(0).toLowerCase() + g.slice(1); }
  const TR = { α: "a", β: "b", γ: "g", δ: "d", ε: "e", ζ: "z", η: "e", θ: "th", ι: "i", κ: "k", λ: "l", μ: "m", ν: "n", ξ: "x", ο: "o", π: "p", ρ: "r", σ: "s", ς: "s", τ: "t", υ: "u", φ: "ph", χ: "ch", ψ: "ps", ω: "o", ϝ: "w" };
  function translit(word) {
    if (SKT) return devTranslit(word);
    const s = word.normalize("NFD").toLowerCase(); let out = "", rough = false;
    for (let i = 0; i < s.length; i++) { const ch = s[i]; if (ch === "\u0314") { rough = true; continue; } if (/[\u0300-\u036f]/.test(ch)) continue; let t = TR[ch]; if (t == null) continue;
      if (ch === "γ" && /[γκξχ]/.test(s.slice(i + 1).replace(/[\u0300-\u036f]/g, "")[0] || "")) t = "n"; out += t; }
    return rough ? (/^r/.test(out) ? "rh" + out.slice(1) : "h" + out) : out;
  }
  const bareKey = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  async function side(dd, v) {
    const w = dd.w, d = dd.d, c = d.c.find(x => x[0] === v); if (!c) return [];
    const lines = chunkLines(d, c), ids = [], wi = WORKS.indexOf(w), P2 = [];
    lines.forEach(ln => ln[1].forEach(x => { if (x[1] != null) ids.push(x[1]); }));
    const L = await lexMany(ids), core = PROSE ? 250 : 50;
    let h = `<div class="il">`;
    lines.forEach(ln => ln[1].forEach(x => {
      const e = x[1] != null ? L[x[1]] : null, word = x[0].replace(JOIN, "").replace(/^[(\[«‘“—]+|[,.;:·!?»’”)\]—]+$/g, "");
      let gl = x[3]; if (gl === "-") gl = ""; else if (gl == null) gl = e && e.s ? gloss(e.s, e.h) : "";
      h += `<span class="w"${e ? ` data-i="${x[1]}" data-f="${esc(word)}" data-p="${esc(x[2] || "")}"` : ""}${x[2] ? ` title="${esc(parseLong(x[2]))}"` : ""}><span class="o" lang="${LANG}">${esc(word)}</span>`
        + (LATIN || PALI ? "" : `<span class="tr">${esc(translit(word))}</span>`) + `<span class="gl">${esc(gl)}</span>` + (e ? `<span class="sn" lang="${LANG}">${esc(e.h)}</span>` : "") + "</span>";
    }));
    P2.push(["il", "Interlinear", TONGUE, h + `</div><div class="dictbox"></div>`, "lang"]);
    const seen = {}, list = [];
    lines.forEach(ln => ln[1].forEach(x => { const e = x[1] != null ? L[x[1]] : null; if (!e || seen[x[1]] || cnt(e, wi) >= core) return; seen[x[1]] = 1; list.push([x[1], e]); }));
    list.sort((a, z) => bareKey(a[1].h).localeCompare(bareKey(z[1].h)));
    if (list.length) P2.push(["voc", "Vocabulary", "the less common words", `<div class="voc">${list.map(([id, e]) => `<p><button type="button" class="vh" lang="${LANG}" data-i="${id}">${esc(e.h)}</button>${e.g ? `, <span lang="${LANG}">${esc(e.g)}</span>` : ""}${e.v ? ": " + esc(e.v) : isName(e.h) ? ": a name" : ""}, ${cnt(e, wi)}</p>`).join("")}</div><div class="dictbox"></div>`, "lang"]);
    const byComm = {};
    lines.forEach(ln => ((d.n || {})[ln[0]] || []).forEach(x => (byComm[x[0]] = byComm[x[0]] || []).push([ln[0], x[1].map(p => `<p>${p}</p>`).join("")])));
    Object.keys(byComm).map(Number).sort((a, z) => a - z).forEach(ci => {
      const cm = w.comm[ci];
      P2.push(["c|" + cm[0], cm[0], cm[1], byComm[ci].map(n => `<div class="cline"><span class="nn">${esc(n[0])}</span>${n[1]}</div>`).join(""), "notes"]);
    });
    if (COL === "plato") await platoGlossa(w, v, P2);
    return P2;
  }
  /* Plato: the Glossa's commentary on each section (the Glossa's own files): Taylor's notes with the notes, the ancient
     and modern commentators in the commentary, in the Glossa's order */
  const PD = "https://ante-luvian.github.io/hexapla-talmud/glossa/plato/", PS = "?s=20261219180621";
  const GSLUG = { "alcibiades-1": "alcibiades-i", "alcibiades-2": "alcibiades-ii", lovers: "rival-lovers" };
  let OUTER = ["Aristotle", "Plutarch", "Alcinous", "Maximus of Tyre", "Plotinus", "Porphyry", "Iamblichus", "Sallustius", "Proclus"];
  ["Aristotle", "Theophrastus", "Speusippus", "Xenocrates", "Crantor", "Praxiphanes", "Posidonius", "Eudorus", "Moderatus", "Plutarch", "Nicomachus", "Numenius", "Albinus", "Atticus", "Taurus", "Severus", "Harpocration", "Ptolemy", "Plotinus", "Origen", "Longinus", "Amelius", "Porphyry", "Iamblichus", "Theodorus", "Syrianus"].forEach(a => OUTER.push(a + ", in Proclus"));
  OUTER = OUTER.concat(["Hermeas", "Chalcidius", "Bohn", "Poste", "Riddell", "Campbell", "Thompson", "Paley", "Archer-Hind", "Stock", "Jowett", "Newhall", "Heidel", "Bury", "England"]);
  async function platoGlossa(w, v, P2) {
    const m = /^(\d+)([a-e])/.exec(v); if (!m) return;
    const wk = await J(PD + (GSLUG[w.slug] || w.slug) + ".json" + PS);
    const s = wk && (wk[m[1]] || []).find(x => x[0] === m[2]); if (!s) return;
    const paras = x => esc(x).replace(/\n+/g, "<br>");
    const one = c => `<p>${c[1] ? `<i>${esc(c[1])}</i> ` : ""}${paras(c[2])}</p>` + (c[3] && c[3].length ? `<p><small>${c[3].map(n => esc(n[0]) + ". " + esc(n[1])).join(" ")}</small></p>` : "");
    if (s[2] && s[2].length) P2.push(["n|taylor", "Taylor’s Notes", "on his translation", s[2].map(n => `<p>${paras(n[0] + " " + n[1])}</p>`).join(""), "notes"]);
    const by = {}; (s[3] || []).forEach(c => (by[c[0]] = by[c[0]] || []).push(c));
    if (by["Taylor's Additional Notes"]) P2.push(["n|taylor+", "Taylor’s Additional Notes", "", by["Taylor's Additional Notes"].map(one).join(""), "notes"]);
    const order = OUTER.concat(Object.keys(by).filter(k => !OUTER.includes(k) && !/^Taylor's|Introduction$/.test(k)));
    order.forEach(k => { if (by[k]) P2.push(["c|" + k, k.replace(/'/g, "’"), "", by[k].map(one).join(""), "comm"]); });
  }
  /* the treebank's relations: what a word goes with */
  const REL = { SBJ: "Subject of", OBJ: "Object of", ATR: "Goes with", ADV: "Modifies", PNOM: "Predicate with", OCOMP: "Complement of the object of", ATV: "Goes with", AtvV: "Goes with",
    AuxP: "Preposition, with", AuxC: "Conjunction: its clause goes with", AuxY: "Particle, with", AuxZ: "Particle, with", AuxV: "Goes with", ExD: "Outside the clause, with" };
  const isCoord = c => /^(COORD|APOS)/.test(c[6] || "");
  function governors(me) { const h = me.c[5], g = h && idx[h]; if (!g) return []; if (isCoord(g.c)) return (grp[g.c[7]] || []).filter(k => k !== h && !isCoord(idx[k].c)); return [h]; }
  function dependents(me) { const k = me.c[4], out = (deps[k] || []).slice();
    if (me.c[7] && !isCoord(me.c)) (grp[me.c[7]] || []).forEach(j => { if (isCoord(idx[j].c)) (deps[j] || []).forEach(x => { if (idx[x].c[7] !== me.c[7]) out.push(x); }); }); return out; }
  const wordOf = k => { const i = idx[k]; return i ? i.c[0].replace(/^[(\[«‘“]+|[,.;:·!?»’”)\]]+$/g, "") : ""; };
  const tagsOf = k => document.querySelectorAll(`#read .tag[data-k="${k}"]`);
  function hilite(t) {
    const me = idx[+t.dataset.k]; if (!me) return;
    const mark = (ks, cls) => ks.forEach(k => tagsOf(k).forEach(x => { if (x !== t) x.classList.add(cls); }));
    if (isCoord(me.c)) mark(grp[me.c[7]] || [], "hi-co"); else if (me.c[7]) mark((grp[me.c[7]] || []).filter(k => !isCoord(idx[k].c)), "hi-co");
    mark(dependents(me), "hi-dep"); mark(governors(me), "hi-gov");
  }
  function unhilite() { document.querySelectorAll("#read .hi-gov, #read .hi-dep, #read .hi-co").forEach(t => t.classList.remove("hi-gov", "hi-dep", "hi-co")); }
  function relLine(me) {
    if (!me) return ""; const c = me.c, rel = (c[6] || "").replace("~", ""), gs = governors(me);
    const names = ks => ks.map(k => `<button type="button" class="hg" lang="${LANG}" data-hk="${k}">${esc(wordOf(k))}</button>`).join(", ");
    if (isCoord(c)) { const j = (grp[c[7]] || []).filter(k => k !== c[4]); return j.length ? (rel === "APOS" ? "Sets side by side " : "Joins ") + names(j) : ""; }
    if (rel === "PRED") return "The main verb" + (c[7] ? ", one of the verbs joined by " + names((grp[c[7]] || []).filter(k => isCoord(idx[k].c))) : "");
    if (c[6] && c[6].slice(-1) === "~") return gs.length ? "In apposition, with " + names(gs) : "In apposition";
    if (rel === "ExD" && c[2] && c[2][7] === "v") return "Addressed: the vocative";
    return REL[rel] && gs.length ? REL[rel] + " " + names(gs) : "";
  }
  /* a word's entry: the card (its form, parsing, place in the sentence) for a word of the text, then the dictionaries and
     every place it is used */
  async function dict(box, id, form, tag, k) {
    id = +id;
    const [e0, conc] = await Promise.all([lex(id), J("conc/" + Math.floor(id / BUCKET) + ".json")]);
    const e = e0 || {}; let refs = (conc && conc[id]) || [];
    if (PROSE) { const seen = {}, u = []; for (let j = 0; j < refs.length; j += 3) { const key = refs[j] + " " + refs[j + 1] + " " + refs[j + 2]; if (!seen[key]) { seen[key] = 1; u.push(refs[j], refs[j + 1], refs[j + 2]); } } refs = u; }
    const me = k ? idx[+k] : null, w = BY[cur.u], wi = WORKS.indexOf(w);
    let h = "";
    if (form) h += `<div class="card"><p><span class="pf" lang="${LANG}">${esc(form)}</span>${tag ? `<span class="pp">${esc(parseLong(tag))}</span>` : ""}</p>`
      + (relLine(me) ? `<p class="prel">${relLine(me)}</p>` : "") + (PALI && me && me.c[8] ? `<p class="prel">${esc(me.c[8])}</p>` : "")
      + (cnt(e, wi) ? `<p class="pn">${cnt(e, wi).toLocaleString("en")} times in ${ALL || PALI || SKT ? esc(AUTHOR) : "the " + esc(w.name)}</p>` : "") + "</div>";
    h += `<h2 lang="${LANG}">${esc((SKT && e.hd) || e.h || form || "")}</h2>`;
    if (SKT && e.h) h += `<p class="tl"><i>${esc(e.h)}</i>${e.g ? " · " + esc(e.g) : ""}</p>`;
    else if (e.h && !PALI) h += `<p class="tl">${LATIN ? "" : `<i>${esc(translit(e.h))}</i>`}${e.ipa ? ` <span class="ipa" title="IPA">/${esc(e.ipa)}/</span>` : ""}${e.g ? `, <span lang="${LANG}">${esc(e.g)}</span>` : ""}</p>`;
    if (e.s) h += `<p>${e.sx || esc(e.s)}</p>`; else if (!e.ls) h += `<p class="none">${isName(e.h || "") ? "A name. " : ""}None of the dictionaries here has this word.</p>`;
    if (e.c) h += `<details class="ls" open><summary>Cunliffe, A Lexicon of the Homeric Dialect</summary><div class="hx">${e.c}</div></details>`;
    if (e.a) h += `<details class="ls"${e.c ? "" : " open"}><summary>Autenrieth, A Homeric Dictionary</summary><div class="hx">${e.a}</div></details>`;
    if (e.l) h += `<details class="ls" open><summary>Middle Liddell, An Intermediate Greek-English Lexicon</summary><div class="hx">${e.l}</div></details>`;
    if (e.ls) h += `<details class="ls" open><summary>Lewis and Short, A Latin Dictionary</summary><div class="hx">${e.ls}</div></details>`;
    if (SKT) h += e.mw ? `<details class="ls" open><summary>Monier-Williams, A Sanskrit-English Dictionary</summary><div class="hx">${e.mw}</div></details>` : `<p class="none">Monier-Williams has no headword spelt so.</p>`;
    else if (PALI) h += (e.d ? `<div class="hx">${e.d}</div>` : "") + `<p class="deriv"><a href="https://www.dpdict.net/?q=${encodeURIComponent(e.h || form)}" target="_blank" rel="noopener">The Digital Pāḷi Dictionary’s entry</a></p>`;
    else h += `<p class="deriv"><a href="https://logeion.uchicago.edu/${encodeURIComponent(LATIN ? (e.k || e.h || form).normalize("NFD").replace(/[\u0300-\u036f]/g, "") : e.h || form)}" target="_blank" rel="noopener">${LATIN ? "Lewis and Short, and more, at Logeion" : "Liddell and Scott, and more, at Logeion"}</a></p>`;
    if (e.h) h += `<p class="deriv"><a href="/new/lexica/#${encodeURIComponent(LANG + "/" + e.h.normalize("NFC"))}">Lexica</a></p>`;
    const count = refs.length / 3;
    h += `<h3>${count.toLocaleString("en")} ${PROSE ? (count === 1 ? "passage" : "passages") : PALI ? (count === 1 ? "use" : "uses") : (count === 1 ? "line" : "lines")} in ${esc(AUTHOR)}</h3><ol class="conc"></ol><button type="button" class="more" hidden></button>`;
    box.innerHTML = `<div class="dict">${h}</div>`;
    const ol = box.querySelector(".conc"), btn = box.querySelector(".more"); let shown = 0;
    const more = () => {
      for (let i = shown; i < Math.min(shown + 25, count); i++) {
        const ww = WORKS[refs[i * 3]], b = refs[i * 3 + 1], l = refs[i * 3 + 2]; if (!ww) continue;
        const li = document.createElement("li");
        li.innerHTML = `<a href="#" class="cref">${esc(refText(ww.slug, b, l))}</a> <span class="pv" lang="${LANG}"></span>`;
        li.querySelector("a").onclick = ev => { ev.preventDefault(); goRef(refText(ww.slug, b, l)); };
        ol.appendChild(li);
        J(`${ww.slug}/${b}.json`).then(d => { const ln = d && d.g.find(x => x[0] === l); if (!ln) return; const cs = ln[1]; let a = 0, z = cs.length;
          if (PROSE) { let at = 0; while (at < cs.length && cs[at][1] !== id) at++; a = Math.max(0, at - 6); z = Math.min(cs.length, at + 7); }
          li.querySelector(".pv").innerHTML = (a > 0 ? "… " : "") + joinUp(cs.slice(a, z), c => c[1] === id ? `<b>${esc(c[0].replace(JOIN, ""))}</b>` : esc(c[0].replace(JOIN, ""))) + (z < cs.length ? " …" : ""); });
      }
      shown = Math.min(shown + 25, count); btn.hidden = shown >= count; btn.textContent = `Show more (${count - shown})`;
    };
    btn.onclick = more; more();
  }
  async function occurs(id) {
    const conc = await J("conc/" + Math.floor(+id / BUCKET) + ".json"), refs = (conc && conc[id]) || [], out = [];
    for (let i = 0; i < refs.length; i += 3) if (WORKS[refs[i]]) out.push([WORKS[refs[i]].slug, refs[i + 1]]);
    return out;
  }
  function parse(s) { const r = parseRef(s); return r ? { u: r.w.slug, c: Math.min(r.b, partCount(r.w)), v: r.l } : null; }
  async function lengths(u) { const all = await J("/new/lengths/" + COL + ".json"); return all && all[u]; }
  return { init, load, side, dict, occurs, parse, hilite, unhilite, hasAccents: () => false, lengths,
    refText: (u, b, l) => refText(u, b, l),
    rowOf: (d, l) => l == null ? null : chunkOf(d.d, l), placeOf: (d, row) => row.first, LANG };
})();

const A = HX ? hx : hm;

/* ── transliteration, as the classic readers have it ── */
const AR = { "ء": "ʾ", "أ": "ʾ", "إ": "ʾ", "ؤ": "ʾ", "ئ": "ʾ", "ب": "b", "ت": "t", "ث": "th", "ج": "j", "ح": "ḥ", "خ": "kh", "د": "d", "ذ": "dh", "ر": "r", "ز": "z", "س": "s", "ش": "sh", "ص": "ṣ", "ض": "ḍ", "ط": "ṭ", "ظ": "ẓ", "ع": "ʿ", "غ": "gh", "ف": "f", "ق": "q", "ك": "k", "ل": "l", "م": "m", "ن": "n", "ه": "h", "ة": "h", "و": "w", "ي": "y" };
const AV = { "َ": "a", "ِ": "i", "ُ": "u", "ً": "an", "ٍ": "in", "ٌ": "un" };
function arTranslit(s) {
  let out = "", last = ""; s = String(s || "");
  if (/^ٱل/.test(s)) { out = "al-"; s = s.slice(2).replace(/^ْ/, ""); }
  for (let i = 0; i < s.length; i++) { const ch = s[i], nx = s[i + 1] || "";
    if (nx === "\u06DF") { i++; continue; } if (ch === "ّ") { if (out !== last && out !== "al-" + last) out += last; continue; }
    if (AV[ch]) { out += AV[ch]; last = ""; continue; } if (ch === "ٰ" || ch === "ٓ") { out = out.replace(/a$/, "") + "ā"; continue; }
    if (ch === "ۥ") { out += "ū"; continue; } if (ch === "ۦ") { out += "ī"; continue; } if (ch === "آ") { out += "ʾā"; continue; } if (ch === "ٱ") continue;
    if (ch === "ا" || ch === "ى") { if (/a$/.test(out)) out = out.slice(0, -1) + "ā"; else if (!out) out += "a"; else if (!/[iuūīā]$/.test(out)) out += "ā"; continue; }
    if (ch === "و" && /u$/.test(out) && !AV[nx] && nx !== "ّ") { out = out.slice(0, -1) + "ū"; continue; }
    if (ch === "ي" && /i$/.test(out) && !AV[nx] && nx !== "ّ") { out = out.slice(0, -1) + "ī"; continue; }
    const c = AR[ch]; if (c != null) { out += c; last = c; } }
  return out;
}
const HE = { "א": "ʾ", "ב": "v", "ג": "g", "ד": "d", "ה": "h", "ו": "v", "ז": "z", "ח": "ḥ", "ט": "ṭ", "י": "y", "כ": "kh", "ך": "kh", "ל": "l", "מ": "m", "ם": "m", "נ": "n", "ן": "n", "ס": "s", "ע": "ʿ", "פ": "f", "ף": "f", "צ": "ts", "ץ": "ts", "ק": "q", "ר": "r", "ש": "sh", "ת": "t" };
const HARD = { "ב": "b", "כ": "k", "ך": "k", "פ": "p", "ף": "p" };
const HV = { "ַ": "a", "ָ": "a", "ֲ": "a", "ֶ": "e", "ֵ": "e", "ֱ": "e", "ִ": "i", "ֹ": "o", "ֺ": "o", "ֳ": "o", "ֻ": "u", "ׇ": "o" };
function heTranslit(s) {
  s = String(s).replace(/[\u0591-\u05AF\u05C0\u05C3\u05BE"'.,;:!?()\[\]״׳]/g, "");
  let out = "", i = 0, first = true;
  while (i < s.length) { const ch = s[i]; let marks = ""; i++;
    while (i < s.length && /[\u05B0-\u05C7]/.test(s[i])) marks += s[i++];
    if (!HE[ch]) { out += ch; continue; }
    const dg = marks.indexOf("ּ") >= 0; let v = ""; for (const m of marks) if (HV[m]) v = HV[m];
    if (ch === "ו" && marks.indexOf("ֹ") >= 0 && !/[ִֵֶַָֻ]/.test(marks)) { out += "o"; first = false; continue; }
    if (ch === "ו" && dg && !v) { out += "u"; first = false; continue; }
    if (!v && marks.indexOf("ְ") < 0 && !first) { if (ch === "י" || ch === "א") continue; if (ch === "ה" && !dg && i >= s.length) continue; }
    let c = dg && HARD[ch] ? HARD[ch] : HE[ch]; if (ch === "ש" && marks.indexOf("ׂ") >= 0) c = "s"; if (ch === "א" || ch === "ע") c = first ? "" : c;
    out += c + v + (marks.indexOf("ְ") >= 0 && first ? "e" : ""); first = false; }
  return out;
}
const DV = { "अ": "a", "आ": "ā", "इ": "i", "ई": "ī", "उ": "u", "ऊ": "ū", "ऋ": "ṛ", "ॠ": "ṝ", "ऌ": "ḷ", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au" };
const DS = { "ा": "ā", "ि": "i", "ी": "ī", "ु": "u", "ू": "ū", "ृ": "ṛ", "ॄ": "ṝ", "ॢ": "ḷ", "े": "e", "ै": "ai", "ो": "o", "ौ": "au" };
const DC = { "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "ṅ", "च": "c", "छ": "ch", "ज": "j", "झ": "jh", "ञ": "ñ", "ट": "ṭ", "ठ": "ṭh", "ड": "ḍ", "ढ": "ḍh", "ण": "ṇ", "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n", "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m", "य": "y", "र": "r", "ल": "l", "व": "v", "श": "ś", "ष": "ṣ", "स": "s", "ह": "h" };
function devTranslit(s) {
  let out = ""; const chars = Array.from(s);
  for (let i = 0; i < chars.length; i++) { const ch = chars[i], nx = chars[i + 1];
    if (DC[ch]) out += DC[ch] + (nx === "्" ? "" : DS[nx] ? "" : "a"); else if (DS[ch]) out += DS[ch]; else if (DV[ch]) out += DV[ch];
    else if (ch === "ं") out += "ṃ"; else if (ch === "ः") out += "ḥ"; else if (ch === "ँ") out += "m̐"; else if (ch === "ऽ") out += "’"; else if (ch !== "्") out += ch; }
  return out;
}

/* ════ the page ════════════════════════════════════════════════════════════════════════════════════ */
async function groupSel(sel, url) { const g = url && await fetch(url).then(r => r.ok ? r.json() : null).catch(() => null); if (!g || !sel) return; const opts = new Map([...sel.options].map(o => [o.value, o])), cur = sel.value; sel.textContent = ""; const add = (cat, os) => { if (!os.length) return; const og = document.createElement("optgroup"); og.label = cat; os.forEach(o => og.appendChild(o)); sel.appendChild(og); }; for (const [cat, keys] of g) add(cat, keys.map(k => { const o = opts.get(k); opts.delete(k); return o; }).filter(Boolean)); [...opts.values()].forEach(o => sel.appendChild(o)); sel.value = cur; }
let INTRO = new Set();
async function init() {
  U = await A.init();
  { const cf = A.cfg ? A.cfg() : {}; if (cf.intro && cf.intro !== "ch") INTRO = new Set((await J("intro/index.json")) || []); }
  const toc = $("toc");
  /* the page's own list of more collections (data-list: [[after, path, name]], each after its own); a page of one of
     them has data-local and is selected by its path */
  let list = COLLECTIONS.slice(), me = LOCAL ? location.pathname.replace(/[^/]*$/, "") : COL;
  if (ROOT.dataset.list) {
    const key = p => p === "/hexapla/" ? "" : p.split("/").length > 4 ? p : p.split("/")[2];
    for (const [after, path, name] of (await J(ROOT.dataset.list)) || []) {
      const i = list.findIndex(x => x[0] === key(after));
      list.splice(i < 0 ? list.length : i + 1, 0, [path, name]);
      if (path === me) TITLE[COL] = name;
    }
  }
  if (!TITLE[COL]) { const own = list.find(([k]) => k === me); TITLE[COL] = own ? own[1] : ((A.cfg && A.cfg().title) || ""); }
  let h = `<select class="work" aria-label="Collection">${list.map(([k, n]) => `<option value="${k}"${k === me ? " selected" : ""}>${n}</option>`).join("")}</select>`, last = null;
  for (const u of U) {
    if (u.group !== last) { if (u.group) h += `<h4>${esc(u.group)}</h4>`; last = u.group; }
    const labs = Array.from({ length: u.n }, (_, i) => u.disp(i + 1)), wide = labs.some(l => String(l).length > 3), long = labs.some(l => String(l).length > 7);
    h += `<details data-b="${u.key}"><summary>${esc(u.name)}</summary><div class="ch${long ? " long" : wide ? " wide" : ""}${u.n === 1 && U.length > 1 ? " one" : ""}">`
      + (INTRO.has(u.key) ? `<a href="#" class="intro" data-b="${u.key}" data-c="0" title="Introduction">Introduction</a>` : "")
      + labs.map((l, i) => `<a href="#" data-b="${u.key}" data-c="${i + 1}" title="${esc(u.title(i + 1))}">${esc(l)}</a>`).join("") + "</div></details>";
  }
  toc.innerHTML = h;
  await groupSel(toc.querySelector(".work"), ROOT.dataset.order);
  toc.querySelector(".work").onchange = e => { location.href = colHref(e.target.value); };
  toc.onclick = e => { const a = e.target.closest("a"); if (a) { e.preventDefault(); go(a.dataset.b, +a.dataset.c, null); return; }
    const s = e.target.closest("summary"); if (s && s.nextElementSibling.classList.contains("one")) { e.preventDefault(); go(s.parentNode.dataset.b, 1, null); } };
  const st = introPlace(decodeURIComponent(location.hash.slice(1))) || A.parse(decodeURIComponent(location.hash.slice(1))) || A.parse(localStorage["newHexPlace_" + COL] || "") || (A.first && A.parse(A.first())) || { u: COL === "virgil" && U.some(x => x.key === "aeneid") ? "aeneid" : U[0].key, c: 1, v: null };
  await go(st.u, st.c, st.v);
  const on = document.querySelector(".v.on, .row.on"); if (on && st.v != null) on.scrollIntoView({ block: "center" });
}
function introPlace(h) { const m = /^(.*) Introduction$/.exec(h || ""); const w = m && U.find(x => x.name === m[1] && INTRO.has(x.key)); return w ? { u: w.key, c: 0, v: null } : null; }
window.addEventListener("hashchange", () => { const r = introPlace(decodeURIComponent(location.hash.slice(1))) || A.parse(decodeURIComponent(location.hash.slice(1))); if (r && (r.u !== cur.u || r.c !== cur.c || (r.v != null && A.rowOf(cur.data, r.v) !== cur.v))) go(r.u, r.c, r.v); });
function goRef(s) { const r = A.parse(s); if (r) go(r.u, r.c, r.v); }

async function go(u, c, at) {
  const meta = U.find(x => x.key === u) || U[0]; u = meta.key;
  if (c === 0 && INTRO.has(u)) return goIntro(meta);
  c = Math.max(1, Math.min(c, meta.n));
  $("read").innerHTML = `<p class="empty">Loading…</p>`;
  const d = await A.load(u, c);
  cur = { u, c, v: null, data: d };
  document.title = `${A.refText(u, c)} | ${TITLE[COL]} | Hexapla | Soφia`;
  document.querySelectorAll(".toc summary").forEach(s => s.classList.toggle("on", s.parentNode.dataset.b === u));
  document.querySelectorAll(".toc .ch a").forEach(a => a.classList.toggle("on", a.dataset.b === u && +a.dataset.c === c));
  { const dt = document.querySelector(`.toc details[data-b="${u}"]`); if (dt && go.lastB !== u) { document.querySelectorAll(".toc details").forEach(x => x.open = x === dt); $("toc").scrollTop = dt.offsetTop - 56; } go.lastB = u; }
  /* the chapters (books, pages), each as long as its text, and this one's verses (passages, sections) under them */
  const lens = (await A.lengths(u)) || [];
  drawBar($("track"), Array.from({ length: meta.n }, (_, i) => [lens[i] || 1, meta.name + " " + meta.label(i + 1), i + 1 === c]), i => go(u, i + 1, null));
  drawBar($("vtrack"), d.rows.map(r => [textLen(r.en || r.o), A.refText(u, c, A.placeOf(d, r)), false]), i => { const r = d.rows[i]; pick(r.v); const el = document.querySelector(`.v[data-v="${CSS.escape(r.v)}"], .row[data-v="${CSS.escape(r.v)}"]`); if (el) el.scrollIntoView({ block: "center", behavior: "smooth" }); }, i => d.rows[i] && document.querySelector(`.v[data-v="${CSS.escape(d.rows[i].v)}"], .row[data-v="${CSS.escape(d.rows[i].v)}"]`));
  $("where").textContent = `${meta.n > 1 ? `${c} of ${meta.n}` : ""}`;
  const i = U.indexOf(meta);
  const prev = c > 1 ? [u, c - 1] : INTRO.has(u) ? [u, 0] : i > 0 ? [U[i - 1].key, U[i - 1].n] : null, next = c < meta.n ? [u, c + 1] : i < U.length - 1 ? [U[i + 1].key, INTRO.has(U[i + 1].key) ? 0 : 1] : null;
  const tl = p => { const m = U.find(x => x.key === p[0]); return p[1] === 0 ? `${m.name}: Introduction` : m.n > 1 ? `${m.name} ${m.label(p[1])}` : m.name; };
  const turn = `<div class="turn">${prev ? `<a href="#" data-u="${prev[0]}" data-c="${prev[1]}">‹ ${esc(tl(prev))}</a>` : "<span></span>"}${next ? `<a href="#" data-u="${next[0]}" data-c="${next[1]}">${esc(tl(next))} ›</a>` : "<span></span>"}</div>`;
  const sw = `<div class="views"><button data-view="read" class="${view === "read" ? "on" : ""}">Reading</button><button data-view="cols" class="${view === "cols" ? "on" : ""}">Columns</button></div>`;
  const other = otherTool(u, c);
  document.querySelector(".read .inner").classList.toggle("cols", view === "cols");
  $("read").innerHTML = `<div class="titlerow"><h1>${esc(d.title)}</h1><span style="display:flex;gap:16px;align-items:center">${other}${sw}</span></div>`
    + `<div class="sub"><span>${esc(d.work)}</span></div>` + (d.sub ? `<p class="sname">${esc(d.sub)}</p>` : "")
    + (d.basmala ? `<p class="basmala" lang="ar" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</p>` : "")
    + `<div class="bintro" id="bintro" hidden></div>`
    + (view === "cols" ? columns(d) : reading(d)) + (d.src ? `<p class="src" style="font:13px var(--sans);color:var(--muted);margin-top:30px">${d.src}</p>` : "") + turn;
  document.querySelectorAll(".views button").forEach(b => b.onclick = () => { view = b.dataset.view; localStorage.newView = view; go(cur.u, cur.c, cur.v); });
  document.querySelectorAll(".turn a").forEach(a => a.onclick = e => { e.preventDefault(); go(a.dataset.u, +a.dataset.c, null); });
  document.querySelectorAll(".v, .row").forEach(r => r.onclick = e => { if (!e.target.closest(".wd[data-s], .wd[data-i]")) pick(r.dataset.v); });
  if (view === "cols") wireColumns();
  document.querySelector(".read").scrollTop = 0;
  /* a book's (or each chapter's) introduction above its first verse, where the reader turns it on */
  const cf = A.cfg ? A.cfg() : {};
  if (cf.intro === "ch")
    J(`intro/${u}/${c}.json`).then(x => { const ib = $("bintro"); if (!x || !ib || cur.u !== u || cur.c !== c) return; ib.innerHTML = `<h2 class="ihead">${esc(x.t)}</h2>${introNotes(x.h)}`; ib.hidden = false; });
  fillUnder(d);
  const row = A.rowOf(d, at);
  pick(row != null && d.rows.some(r => r.v === row) ? row : d.rows.length ? d.rows[0].v : null);
}
/* a work's introduction, as its own chapter before the first */
async function goIntro(meta) {
  const u = meta.key, x = await J(`intro/${u}.json`);
  cur = { u, c: 0, v: null, data: { rows: [], d: null } };
  document.title = `${meta.name}: Introduction | ${TITLE[COL]} | Hexapla | Soφia`;
  history.replaceState(null, "", "#" + encodeURIComponent(meta.name + " Introduction"));
  document.querySelectorAll(".toc summary").forEach(s => s.classList.toggle("on", s.parentNode.dataset.b === u));
  document.querySelectorAll(".toc .ch a").forEach(a => a.classList.toggle("on", a.dataset.b === u && a.dataset.c === "0"));
  { const dt = document.querySelector(`.toc details[data-b="${u}"]`); if (dt && go.lastB !== u) { document.querySelectorAll(".toc details").forEach(y => y.open = y === dt); $("toc").scrollTop = dt.offsetTop - 56; } go.lastB = u; }
  $("where").textContent = "";
  const i = U.indexOf(meta), prev = i > 0 ? [U[i - 1].key, U[i - 1].n] : null, next = [u, 1];
  const tl = p => { const m = U.find(y => y.key === p[0]); return p[1] === 0 ? `${m.name}: Introduction` : m.n > 1 ? `${m.name} ${m.label(p[1])}` : m.name; };
  const turn = `<div class="turn">${prev ? `<a href="#" data-u="${prev[0]}" data-c="${prev[1]}">‹ ${esc(tl(prev))}</a>` : "<span></span>"}<a href="#" data-u="${next[0]}" data-c="${next[1]}">${esc(tl(next))} ›</a></div>`;
  $("read").innerHTML = `<div class="titlerow"><h1>${esc(x ? x.t : meta.name + ": Introduction")}</h1></div><div class="sub"><span>${esc(TITLE[COL] || "")}</span></div>`
    + `<div class="bintro ipage">${x ? introNotes(x.h) : "<p class=\"empty\">Not found.</p>"}</div>` + turn;
  document.querySelectorAll(".turn a").forEach(a => a.onclick = e => { e.preventDefault(); go(a.dataset.u, +a.dataset.c, null); });
  document.querySelector(".read").scrollTop = 0;
}
/* the same text in the other tool: the Talmud and Plato are in the Glossa too */
function otherTool(u, c) {
  if (COL === "talmud") return `<a class="other" href="${glossaHref(A.refText(u, c))}">Open in the Glossa ›</a>`;
  if (COL === "plato") { const w = U.find(x => x.key === u).w, sec = (w.parts[c - 1] || [])[1] || ""; return `<a class="other" href="${glossaHref(w.name + " " + String(sec).replace(/[a-e]\d*$/, ""))}">Open in the Glossa ›</a>`; }
  return "";
}
/* a verse's number before its words; a verse in two versions side by side has it in the first, or each side its own */
function numbered(r) {
  const n = `<sup>${esc(r.n)}</sup>`;
  if (/^<div class="pv own"|^<div style="display:grid/.test(r.en)) return r.en;
  if (/^<div class="pv/.test(r.en)) return r.en.replace('<div style="min-width:0;text-align:justify">', m => m + n + " ");
  return n + r.en;
}
const UNDER_SLOT = r => under ? `<div class="vnotes" data-for="${esc(r.v)}"></div>` : "";
/* the notes under each verse, filled as the verses come near the screen: the study panel's notes (not its cross-references) */
let underWatch = null;
function underOf(panels) {
  const ps = panels.filter(p => p[4] === "notes" && p[0] !== "xref");
  return ps.map(p => (ps.length > 1 || !/^Notes$/.test(p[1]) ? `<p class="unh">${esc(p[1])}</p>` : "") + p[3]).join("");
}
function fillUnder(d) {
  if (underWatch) { underWatch.disconnect(); underWatch = null; }
  if (!under) return;
  const fill = async el => { const ps = await A.side(d, el.dataset.for); if (cur.data !== d) return; const h = underOf(ps); if (h) el.innerHTML = h; else el.remove(); };
  const slots = document.querySelectorAll("#read .vnotes[data-for]");
  if (!("IntersectionObserver" in window)) { slots.forEach(fill); return; }
  underWatch = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { underWatch.unobserve(e.target); fill(e.target); } }), { root: document.querySelector(".read"), rootMargin: "900px 0px" });
  slots.forEach(s => underWatch.observe(s));
}
function reading(d) {
  if (HX && under) return d.rows.map(r => (r.head ? `<h3 class="vhead">${r.head}</h3>` : "") + `<div class="v vb" data-v="${esc(r.v)}"><div class="vt">${numbered(r)}</div></div>` + UNDER_SLOT(r)).join("");
  if (HX && LOCAL) return d.rows.map(r => (r.head ? `<h3 class="vhead">${r.head}</h3>` : "") + `<div class="v vb" data-v="${esc(r.v)}"><div class="vt">${numbered(r)}</div></div>`).join("");
  if (!HX && under) return `<div lang="${d.oLang}">${d.rows.map(r => `<div class="v" data-v="${esc(r.v)}" style="display:block;margin-bottom:10px"><sup>${esc(r.n)}</sup> <span class="cl" style="padding:0;display:inline">${r.o}</span></div>` + UNDER_SLOT(r)).join("")}</div>`;
  if (HX) return `<p>${d.rows.map(r => (r.head ? `</p><h3 class="vhead">${r.head}</h3><p>` : "") + `<span class="v" data-v="${esc(r.v)}"><sup>${esc(r.n)}</sup>${r.en}</span>`).join(" ")}</p>`;
  return `<div lang="${d.oLang}">${d.rows.map(r => `<div class="v" data-v="${esc(r.v)}" style="display:block;margin-bottom:10px"><sup>${esc(r.n)}</sup> <span class="cl" style="padding:0;display:inline">${r.o}</span></div>`).join("")}</div>`;
}
function columns(d) {
  const has = k => d.rows.some(r => r[k]);
  const all = cols.filter(k => k === "en" || k === "o"), use = all.filter(has), unused = ["en", "o"].filter(k => !all.includes(k) && has(k));
  const name = k => k === "en" ? d.enName : d.oName;
  const vw = Math.max(30, Math.max(0, ...d.rows.map(r => String(r.n).length)) * 8 + 12);
  const tpl = `grid-template-columns: ${vw}px ${use.map(k => `minmax(0, 1fr)`).join(" ")}`;
  return `<div class="grid"><div class="hrow" style="${tpl}"><div></div>` + use.map(k => `<div class="gh" draggable="true" data-c="${k}" title="Drag to move"><span>${esc(name(k))}</span>${use.length > 1 ? `<button class="rm" title="Remove">×</button>` : ""}</div>`).join("") + "</div>"
    + d.rows.map(r => (r.head ? `<div class="row" style="${tpl}"><div class="vhead">${r.head}</div></div>` : "") + `<div class="row" data-v="${esc(r.v)}" style="${tpl}"><div class="vn">${/^<div class="pv own"|^<div style="display:grid/.test(r.en || "") ? "" : esc(r.n)}</div>`
      + use.map(k => `<div class="cl" data-c="${k}" dir="${k === "o" ? d.oDir : "ltr"}" lang="${k === "o" ? d.oLang : "en"}">${r[k] || ""}</div>`).join("") + "</div>"
      + UNDER_SLOT(r).replace('class="vnotes"', `class="vnotes" style="padding-left:${vw + 10}px"`)).join("")
    + `</div>` + (unused.length ? `<div class="addcol"><select><option value="">+ Add a column</option>${unused.map(k => `<option value="${k}">${esc(name(k))}</option>`).join("")}</select></div>` : "");
}
function wireColumns() {
  const grid = document.querySelector(".grid"); if (!grid) return;
  const save = () => { localStorage["newCols_" + COL] = JSON.stringify(cols); go(cur.u, cur.c, cur.v); };
  grid.querySelectorAll(".gh .rm").forEach(b => b.onclick = () => { cols = cols.filter(k => k !== b.parentNode.dataset.c); save(); });
  const sel = document.querySelector(".addcol select"); if (sel) sel.onchange = () => { if (sel.value) { cols.push(sel.value); save(); } };
  let drag = null;
  grid.querySelectorAll(".gh").forEach(h => { h.ondragstart = () => { drag = h.dataset.c; h.classList.add("dragging"); }; h.ondragend = () => h.classList.remove("dragging"); h.ondragover = e => e.preventDefault();
    h.ondrop = e => { e.preventDefault(); const to = h.dataset.c; if (!drag || drag === to) return; cols.splice(cols.indexOf(drag), 1); cols.splice(cols.indexOf(to), 0, drag); save(); }; });
}

/* ── the study panel: a verse's (a passage's) languages, notes and commentary ── */
async function pick(v, then) {
  if (v == null) return;
  cur.v = v;
  const d = cur.data, row = d.rows.find(r => r.v === v), place = A.refText(cur.u, cur.c, A.placeOf(d, row));
  $("ref").textContent = place;
  history.replaceState(null, "", "#" + encodeURIComponent(place));
  try { localStorage["newHexPlace_" + COL] = place; } catch (e) {}
  document.querySelectorAll(".v, .row").forEach(s => s.classList.toggle("on", s.dataset.v === v));
  markBar($("vtrack"), i => (d.rows[i] || {}).v === v);
  const panels = (await A.side(d, v)).filter(p => !(under && p[4] === "notes" && p[0] !== "xref"));     // (the notes are under the verse)
  if (cur.v !== v) return;
  const TABS = [["lang", "Languages"], ["notes", "Notes"], ["comm", "Commentary"]];
  const count = g => panels.filter(p => p[4] === g).length;
  if (tab && !count(tab)) tab = TABS.map(x => x[0]).find(count) || tab;
  const isOpen = (k, i) => open[k] !== undefined ? open[k] : !k.startsWith("c") || i === 0;
  const shown = panels.filter(p => p[4] === tab);
  document.querySelector(".panes").classList.toggle("wide", !!tab && (panels.length > 0 || !under));
  const side = $("side");
  side.innerHTML = `<div class="tabbar">${TABS.map(([g, l]) => `<button data-g="${g}" class="${g === tab ? "on" : ""}"${count(g) ? "" : " disabled"}>${l}<small>${count(g) || ""}</small></button>`).join("")}<button class="x" title="Close">×</button></div>`
    + `<div class="tabbody"><div class="vref">${esc(place)}</div>`
    + shown.map(([k, label, desc, body], i) => `<section class="panel${isOpen(k, i) ? "" : " shut"}" data-k="${esc(k)}"><header><b>${esc(label)}</b><i>${esc(desc)}</i></header><div class="body">${body}</div></section>`).join("")
    + (shown.length ? "" : `<p class="empty">Nothing on this ${HX ? "verse" : "passage"}.</p>`) + "</div>";
  fillPv(side);
  side.querySelectorAll(".xmore").forEach(btn => btn.onclick = () => { [...btn.parentNode.querySelectorAll("li[hidden]")].slice(0, 15).forEach(li => li.hidden = false); fillPv(side);
    const left = btn.parentNode.querySelectorAll("li[hidden]").length; btn.hidden = !left; btn.textContent = `Show more (${left})`; });
  side.querySelectorAll(".tabbar [data-g]").forEach(b => b.onclick = () => { tab = tab === b.dataset.g ? null : b.dataset.g; localStorage.newTab = tab || ""; pick(cur.v); });
  side.querySelector(".tabbar .x").onclick = () => { tab = null; localStorage.newTab = ""; pick(cur.v); };
  side.querySelectorAll(".panel > header").forEach(h => h.onclick = () => { const p = h.parentNode; p.classList.toggle("shut"); open[p.dataset.k] = !p.classList.contains("shut"); localStorage.mockOpen = JSON.stringify(open); });
  if (then) then();
}
/* a cross-reference's words, filled in as they come into view */
function fillPv(root) {
  root.querySelectorAll(".pv[data-r]:not([data-done])").forEach(async el => {
    if (el.closest("[hidden]")) return; el.dataset.done = "1";
    if (A.preview) el.innerHTML = await A.preview(el.dataset.r, el.dataset.c);
  });
}
/* a word: its entry in the study panel, under the interlinear (or the vocabulary, or the original) */
async function showWord(key, form, tag, k) {
  const go2 = async () => {
    const side = $("side");
    let box = side.querySelector(".panel[data-k=il] .dictbox") || side.querySelector(".dictbox");
    if (!box) { const body = side.querySelector(".tabbody"); box = document.createElement("div"); box.className = "dictbox"; body.insertBefore(box, body.children[1] || null); }
    side.querySelectorAll("[data-s], [data-i]").forEach(x => x.classList.toggle("on", (x.dataset.s || x.dataset.i) === String(key)));
    if (HX) await A.dict(box, key); else await A.dict(box, key, form, tag, k);
    const dx = box.querySelector(".dict"); if (dx) dx.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  if (tab !== "lang") { tab = "lang"; await pick(cur.v); }
  await go2();
}
document.addEventListener("click", async e => {
  const w = e.target.closest("#read .wd[data-s], #read .wd[data-i]");
  if (w) {
    e.preventDefault();
    const v = w.closest("[data-v]").dataset.v;
    if (v !== cur.v || tab !== "lang") { tab = "lang"; await pick(v); }
    showWord(w.dataset.s || w.dataset.i, w.textContent, w.dataset.i ? (hmTag(w) || "") : "", w.dataset.k);
    return;
  }
  const s = e.target.closest("#side [data-s], #side [data-i]");
  if (s && !e.target.closest("a")) { e.preventDefault(); showWord(s.dataset.s || s.dataset.i, s.dataset.f || "", s.dataset.p || "", null); return; }
  const hg = e.target.closest("#side .hg[data-hk]");
  if (hg) { const t = document.querySelector(`#read .tag[data-k="${hg.dataset.hk}"]`); if (t) { t.scrollIntoView({ block: "center" }); t.click(); } return; }
  const a = e.target.closest("#side a.ref, #side .hx a.ref, #side .jas a, #read .vnotes a.ref");
  if (a) {
    const href = a.getAttribute("href") || "";
    if (a.dataset.col !== undefined && a.dataset.col !== COL) return;      // (another collection, or the Bible: its own page)
    if (href[0] === "#") { e.preventDefault(); goRef(decodeURIComponent(href.slice(1))); }
  }
});
/* an introduction's footnotes: its marks show their note in a window, while the pointer is on them */
function introNotes(h) {
  // body1 <h3>Notes</h3> notes1 body2 <h3>Notes</h3> notes2 ...: each body's marks open the notes that follow it
  const parts = h.split("<h3>Notes</h3>"); if (parts.length < 2) return h;
  const lead = /^(\s*<p><sup>[^<]+<\/sup>[\s\S]*?<\/p>)*/;
  let out = "", body = parts[0];
  for (let k = 1; k < parts.length; k++) {
    const notes = parts[k].match(lead)[0], rest = parts[k].slice(notes.length), N = {};
    notes.replace(/<p><sup>([^<]+)<\/sup>\s*([\s\S]*?)<\/p>/g, (_, n, t) => { N[n.trim()] = t; return ""; });
    out += body.replace(/<sup>([^<]+)<\/sup>/g, (all, n) => N[n.trim()] !== undefined ? `<sup class="inote" data-n="${esc(n.trim())}" data-t="${esc(N[n.trim()])}">${n}</sup>` : all) + "<h3>Notes</h3>" + notes;
    body = rest;
  }
  return out + body;
}
document.addEventListener("mouseover", e => {
  const a = e.target.closest && e.target.closest("sup.inote");
  if (!a) return;
  clearTimeout(popT); popA = a;
  pop.innerHTML = `<div class="rp-h">Note ${esc(a.dataset.n)}</div><div class="rp-t">${a.dataset.t}</div>`;
  pop.hidden = false;
  const r = a.getBoundingClientRect(), w = Math.min(460, innerWidth - 24);
  pop.style.width = w + "px";
  pop.style.left = Math.max(12, Math.min(r.left, innerWidth - w - 12)) + "px";
  const ht = pop.offsetHeight;
  pop.style.top = (r.bottom + 6 + ht < innerHeight ? r.bottom + 6 : Math.max(8, r.top - 6 - ht)) + "px";
});
/* a reference in a note: its verses in a window, while the pointer is on it */
const pop = document.createElement("div"); pop.id = "refpop"; pop.hidden = true; document.body.appendChild(pop);
let popT = null, popA = null;
/* a Scriptorium link's window: /scriptorium/#read/<slug>/<chapter>[/<verse>] read from the Scriptorium's own text files */
const SCR = {};
async function scrPreview(href) {
  const m = /#read\/([^/]+)(?:\/(\d+))?(?:\/([^/]+))?/.exec(href || ""); if (!m) return ["", ""];
  try {
    const slug = m[1], n = +(m[2] || 1), want = m[3] ? decodeURIComponent(m[3]) : null;
    const b = SCR[slug] || (SCR[slug] = await (await fetch(`${TXB}${slug}.json`)).json());
    const c = b.ch[n - 1]; if (!c) return [esc(b.t), ""];
    const key = slug + "/" + c[1], rows = SCR[key] || (SCR[key] = await (await fetch(`${TXB}${slug}/${c[1]}.json`)).json());
    const mine = rows[n - 1 - b.ch.findIndex(x => x[1] === c[1])];
    let vs = mine ? mine[1] : []; if (want) vs = vs.filter(v => v[0] === want);
    let t = vs.map(v => v[1]).join("\n\n"); if (t.length > 1400) t = t.slice(0, 1400).replace(/\s+\S*$/, "") + " …";
    const html = t.split(/\n\s*\n/).map(p => "<p>" + esc(p).replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>").replace(/\*([^*\n]+)\*/g, "<i>$1</i>").replace(/\n/g, "<br>") + "</p>").join("");
    const label = b.ch.length > 1 ? " " + c[0] + (want ? "." + want : "") : "";
    return [esc((b.a ? b.a + ", " : "") + b.t + label), html];
  } catch (_) { return ["", ""]; }
}
function hidePop() { clearTimeout(popT); pop.hidden = true; popA = null; }
document.addEventListener("mouseover", e => {
  const a = e.target.closest && e.target.closest("a.ref[data-r], a.ref.scr");
  if (e.target.closest && e.target.closest("#refpop")) { clearTimeout(popT); return; }
  if (!a) { if (e.target.closest && e.target.closest("sup.inote")) return; if (popA || !pop.hidden) { clearTimeout(popT); popT = setTimeout(hidePop, 250); } return; }
  if (a === popA && !pop.hidden) { clearTimeout(popT); return; }
  clearTimeout(popT); popA = a;
  popT = setTimeout(async () => {
    let hd, h;
    if (a.dataset.r) { h = A.preview ? await A.preview(a.dataset.r, a.dataset.col, a.dataset.p) : ""; hd = esc(a.dataset.r.replace(/-(?=\d+$)/, "–")); }
    else [hd, h] = await scrPreview(a.getAttribute("href"));
    if (popA !== a) return;
    pop.innerHTML = `<div class="rp-h">${hd}</div><div class="rp-t">${h || "Not in this library."}</div>`;
    pop.hidden = false;
    const r = a.getBoundingClientRect(), w = Math.min(460, innerWidth - 24);
    pop.style.width = w + "px";
    pop.style.left = Math.max(12, Math.min(r.left, innerWidth - w - 12)) + "px";
    const ht = pop.offsetHeight;
    pop.style.top = (r.bottom + 6 + ht < innerHeight ? r.bottom + 6 : Math.max(8, r.top - 6 - ht)) + "px";
  }, 180);
});
document.addEventListener("scroll", e => { if (e.target !== pop && !pop.contains(e.target)) hidePop(); }, true);
document.addEventListener("click", hidePop);
function hmTag(w) { const k = +w.dataset.k; const ln = cur.data.d && cur.data.d.g.find(g => g[0] === w.dataset.l); const c = ln && ln[1][+w.dataset.x]; return c ? c[2] : ""; }

/* hovering a word: the chapters it is also in light up in the book list (and its sentence's links in the text) */
let hovT = null, hovS = null;
function clearHas() { document.querySelectorAll(".toc .has").forEach(x => x.classList.remove("has")); hovS = null; }
document.addEventListener("mouseover", e => {
  const w = e.target.closest && e.target.closest("[data-s], .wd[data-i], .w[data-i], .vh[data-i]");
  if (!HX) { hm.unhilite(); const t = e.target.closest && e.target.closest("#read .tag[data-k]"); if (t) hm.hilite(t); }
  if (!w || !w.closest(".read, #side")) { clearTimeout(hovT); if (hovS) clearHas(); return; }
  const s = w.dataset.s || w.dataset.i;
  if (s === hovS) return;
  clearTimeout(hovT);
  hovT = setTimeout(async () => {
    const at = await A.occurs(s); clearHas(); hovS = s;
    const chs = new Set(), bks = new Set();
    at.forEach(([u, c]) => { bks.add(u); if (u === cur.u) chs.add(c); });
    document.querySelectorAll(".toc .ch a").forEach(a => { if (a.dataset.b === cur.u && chs.has(+a.dataset.c)) a.classList.add("has"); });
    document.querySelectorAll(".toc details").forEach(d => { if (bks.has(d.dataset.b) && d.dataset.b !== cur.u) d.querySelector("summary").classList.add("has"); });
  }, 120);
});
document.addEventListener("keydown", e => {
  if (e.target.closest("input, select, textarea") || !cur.data) return;
  const rows = cur.data.rows, i = rows.findIndex(r => r.v === cur.v);
  if (!rows.length) return;
  /* a verse's notes taller than the screen: the keys scroll through them first, then go on to the next verse */
  const pane = document.querySelector(".read"), box = pane.getBoundingClientRect(), at = k => document.querySelector(`.row[data-v="${CSS.escape(k)}"], .v[data-v="${CSS.escape(k)}"]`);
  const into = () => document.querySelector(".row.on, .v.on")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  if (e.key === "ArrowDown" && (i < rows.length - 1 || pane.scrollTop + pane.clientHeight < pane.scrollHeight - 2)) {
    e.preventDefault(); const nx = i < rows.length - 1 && at(rows[i + 1].v);
    const me0 = at(rows[i].v);
    if ((!nx || nx.getBoundingClientRect().top > box.bottom - 60) && (!me0 || me0.getBoundingClientRect().top < box.bottom)) { pane.scrollBy({ top: 80 }); return; }
    pick(rows[i + 1].v); into(); }
  if (e.key === "ArrowUp" && (i > 0 || pane.scrollTop > 0)) {
    e.preventDefault(); const me = at(rows[i].v);
    if (me && me.getBoundingClientRect().top < box.top - 2 || i === 0) { pane.scrollBy({ top: -80 }); return; }
    pick(rows[i - 1].v); into(); }
});
/* the bar's box: a passage */
const box = document.querySelector(".mbar input");
box.addEventListener("keydown", e => {
  if (e.key !== "Enter") return;
  if (window.siteSearchPicked && window.siteSearchPicked()) { window.siteSearchGo(); return; }   // (a choice in the list)
  const r = A.parse(e.target.value.trim());
  if (!r && window.siteSearchGo && window.siteSearchGo()) return;                                  // (not a passage here: the first text found)
  if (!r) { e.target.setCustomValidity("Try a passage such as " + A.refText(U[0].key, 1, null) + "."); e.target.reportValidity(); return; }
  e.target.value = ""; go(r.u, r.c, r.v).then(() => { const on = document.querySelector(".v.on, .row.on"); if (on && r.v != null) on.scrollIntoView({ block: "center" }); });
});
box.addEventListener("input", e => e.target.setCustomValidity(""));

/* the reading options: Columns, the accents, the panel's first tab, the sizes (the Bible's, shared) */
const OPT = Object.assign({ accents: true, txt: 1, notes: 1, vn: 1, intro: true }, JSON.parse(localStorage.mockOpts || "{}"));
const saveOpt = () => localStorage.mockOpts = JSON.stringify(OPT);
const opanel = $("opanel");
function sizes() { document.documentElement.classList.toggle("vbv", !!OPT.vbv); for (const k of ["txt", "notes", "vn"]) ROOT.style.setProperty("--" + k, OPT[k]); }
function stripAccents(root) { if (OPT.accents) return; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) if (/[\u0591-\u05AF]/.test(n.data)) n.data = n.data.replace(/[\u0591-\u05AF]/g, ""); }
new MutationObserver(ms => { if (!OPT.accents) ms.forEach(m => m.addedNodes.forEach(x => x.nodeType === 1 ? stripAccents(x) : x.nodeType === 3 && x.parentNode && stripAccents(x.parentNode))); }).observe(document.body, { childList: true, subtree: true });
function fillOpts() {
  opanel.querySelector('[data-o="side"]').checked = view === "cols";
  opanel.querySelector('[data-o="accents"]').checked = OPT.accents;
  opanel.querySelector('[data-o="vbv"]').checked = !!OPT.vbv;
  opanel.querySelector('[data-o="under"]').checked = under;
  const io = opanel.querySelector('[data-o="intro"]'); if (io) io.closest("label").hidden = true;
  opanel.querySelector(".o-acc").hidden = !A.hasAccents();
  opanel.querySelectorAll('[name="o-tab"]').forEach(r => r.checked = r.value === (tab || "notes"));
  opanel.querySelectorAll("[data-sz]").forEach(r => { r.value = OPT[r.dataset.sz]; r.nextElementSibling.textContent = (+OPT[r.dataset.sz]).toFixed(2).replace(/\.?0+$/, "") + "×"; });
}
opanel.addEventListener("input", e => { const r = e.target.closest("[data-sz]"); if (r) { OPT[r.dataset.sz] = +r.value; saveOpt(); sizes(); fillOpts(); } });
opanel.addEventListener("change", e => {
  const x = e.target;
  if (x.dataset.o === "side") { view = x.checked ? "cols" : "read"; localStorage.newView = view; go(cur.u, cur.c, A.placeOf(cur.data, cur.data.rows.find(r => r.v === cur.v))); }
  else if (x.dataset.o === "vbv") { OPT.vbv = x.checked; saveOpt(); sizes(); if (x.checked && view === "cols") { view = "read"; localStorage.newView = view; document.querySelector('.views button[data-view="read"]')?.click(); } }
  else if (x.dataset.o === "accents") { OPT.accents = x.checked; saveOpt(); go(cur.u, cur.c, null); }
  else if (x.dataset.o === "under") { under = x.checked; localStorage[UK] = under ? "1" : "0"; go(cur.u, cur.c, A.placeOf(cur.data, cur.data.rows.find(r => r.v === cur.v))).then(() => document.querySelector(".row.on, .v.on")?.scrollIntoView({ block: "center" })); }
  else if (x.dataset.o === "intro") { OPT.intro = x.checked; saveOpt(); go(cur.u, cur.c, null); }
  else if (x.name === "o-tab") { tab = x.value; localStorage.newTab = tab; pick(cur.v); }
  fillOpts();
});
opanel.querySelector(".oreset").onclick = () => {
  Object.assign(OPT, { accents: true, txt: 1, notes: 1, vn: 1, vbv: false }); saveOpt(); sizes();
  view = "cols"; localStorage.newView = view; cols = ["en", "o"]; localStorage["newCols_" + COL] = JSON.stringify(cols); tab = "notes"; localStorage.newTab = tab;
  go(cur.u, cur.c, null); fillOpts();
};
document.querySelector(".mbar .ropts").addEventListener("click", fillOpts);
sizes();
init();
