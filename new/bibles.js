/* English Bibles beside the Hexapla's KJV and the Glossa's Douay-Rheims, read a chapter at a time from bolls.life
   (as ScriptureBot reads them): nothing of theirs is kept in these repositories. The NIV and its family are left out:
   bolls.life serves a notice in their place. */
"use strict";
const BIBLES = (() => {
  const LIST = [
    ["DRB", "Douay-Rheims"], ["ASV", "American Standard Version"], ["BSB", "Berean Standard Bible"],
    ["ESV", "English Standard Version"], ["NASB", "New American Standard Bible"], ["NKJV", "New King James Version"],
    ["NRSVCE", "New Revised Standard Version, Catholic Edition"], ["RSV", "Revised Standard Version"],
    ["RSV2CE", "Revised Standard Version, Second Catholic Edition"], ["NABRE", "New American Bible, Revised Edition"],
    ["NJB1985", "New Jerusalem Bible"], ["CSB17", "Christian Standard Bible"], ["LSB", "Legacy Standard Bible"],
    ["LSV", "Literal Standard Version"], ["WEB", "World English Bible"], ["YLT", "Young’s Literal Translation"],
    ["GNV", "Geneva Bible"], ["LXXE", "Brenton’s Septuagint"], ["NET", "New English Translation"],
    ["NLT", "New Living Translation"], ["AMP", "Amplified Bible"], ["MSG", "The Message"], ["CEB", "Common English Bible"],
    ["CEVD", "Contemporary English Version"], ["GNTD", "Good News Translation"], ["GNT", "Good News Bible"],
    ["ERV", "Easy-to-Read Version"], ["ISV", "International Standard Version"], ["MEV", "Modern English Version"],
    ["NLV", "New Life Version"], ["AUV", "An Understandable Version"], ["CJB", "Complete Jewish Bible"],
    ["TLV", "Tree of Life Version"], ["TS2009", "The Scriptures"], ["SPE", "Samaritan Pentateuch"],
    ["LBP", "Lamsa’s Peshitta"], ["WPNT", "Pickering’s New Testament"]];
  const NAME = Object.fromEntries(LIST);
  /* bolls.life's numbers for the Apocrypha (the 66 books are 1-66 in the usual order) */
  const APOC = { "1-esdras": 67, "2-esdras": 77, tobit: 68, judith: 69, "wisdom-of-solomon": 70, sirach: 71, baruch: 73,
    "song-of-the-three-children": 88, susanna: 78, "bel-and-the-dragon": 79, "prayer-of-manasseh": 76, "1-maccabees": 74, "2-maccabees": 75 };
  const memo = new Map();
  /* (bolls.life turns away bursts of requests, 429: tried again after a pause, and a failure not remembered) */
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function fetchJson(u) {
    for (const pause of [0, 1200, 3000, 6000]) {
      if (pause) await wait(pause);
      try { const r = await fetch("https://bolls.life" + u); if (r.ok) return await r.json(); if (r.status !== 429 && r.status < 500) return null; } catch (e) {}
    }
    throw new Error("unreachable");
  }
  const get = u => { if (!memo.has(u)) { const p = fetchJson(u); memo.set(u, p); p.catch(() => memo.delete(u)); } return memo.get(u).catch(() => null); };
  /* books: the Hexapla's books.json ([name, slug, ot|nt|ap, chapters]) */
  const idOf = (slug, books) => { const i = books.filter(b => b[2] !== "ap").findIndex(b => b[1] === slug); return i >= 0 && i < 66 ? i + 1 : APOC[slug] || null; };
  /* (Brenton numbers the Psalms as the Greek does: the English psalm as [Greek psalm, first verse, last verse]) */
  function greekPsalms(n) {
    const S = { 9: [[9, 1, 20]], 10: [[9, 21, 0]], 114: [[113]], 115: [[114]], 116: [[115]] };
    if (S[n]) return S[n];
    if (n <= 8 || n >= 148) return [[n]];
    if (n === 147) return [[146], [147]];
    return [[n - 1]];
  }
  const parse = new DOMParser();
  /* (the LSB sets a section's heading in bold before the verse; the ISV's notes leave a stray letter: "d The Word") */
  const clean = t => parse.parseFromString(String(t).replace(/<S>\d+<\/S>/g, "").replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, "")
      .replace(/^\s*<b>[^<]*<\/b>\s*<br\s*\/?>/i, "").replace(/<br\s*\/?>/gi, " "), "text/html")
    .body.textContent.replace(/\s+/g, " ").replace(/ ([,.;:!?”’)])/g, "$1").trim().replace(/^(?:[a-z] )+(?=[A-Z])/, "");
  /* the RSV-CE and the MEV run a section's heading into its first verse as plain words ("The Word Became Flesh In the
     beginning"): cut where the text the version follows begins (the RSV's, the NKJV's), the words before it a heading's */
  const HEADED = { RSV2CE: "RSV", MEV: "NKJV" };
  const wds = s => s.toLowerCase().replace(/[^a-z\s]/g, "").split(/\s+/).filter(Boolean);
  function unhead(t, ref) {
    const w = t.split(" "), lw = wds(t), r = wds(ref || "").slice(0, 3);
    if (r.length < 2) return t;
    for (let i = 2; i <= Math.min(14, lw.length - r.length); i++) {
      if (r.every((x, j) => lw[i + j] === x)
        && w.slice(0, i).every(x => /^[A-Z(‘“'"]/.test(x) || /^(of|the|and|to|in|for|on|a|an|at|by|with|from|into|upon|is|his|her|their|our|who|over|through)$/.test(x))
        && /^[A-Z]/.test(w[i - 1])) return w.slice(i).join(" ");
    }
    return t;
  }
  /* a chapter as {verse: text}, numbered as the KJV numbers it; null where the translation hasn't the book */
  async function chapter(code, slug, c, books) {
    const id = idOf(slug, books); if (!id) return null;
    const have = await get(`/get-books/${code}/`);
    if (!have || !have.some(b => b.bookid === id)) return null;
    const parts = code === "LXXE" && id === 19 ? greekPsalms(c) : [[c]];
    const out = {};
    let shift = 0;
    for (const [i, [gc, v1, v2]] of parts.entries()) {
      const vs = await get(`/get-text/${code}/${id}/${gc}/`); if (!vs) continue;
      if (i && !v1) shift = { 116: 9, 147: 11 }[c] || 0;
      for (const x of vs) {
        if (v1 && (x.verse < v1 || (v2 && x.verse > v2))) continue;
        const t = clean(x.text); if (t && !/^dummy verses/i.test(t)) out[x.verse + (v1 ? 1 - v1 : shift)] = t;
      }
    }
    if (HEADED[code] && Object.keys(out).length) {
      const ref = (await chapter(HEADED[code], slug, c, books)) || {};
      for (const v in out) out[v] = unhead(out[v], ref[v]);
    }
    return Object.keys(out).length ? out : null;
  }
  return { LIST, NAME, chapter };
})();
