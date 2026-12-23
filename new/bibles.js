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
  const get = u => { if (!memo.has(u)) memo.set(u, fetch("https://bolls.life" + u).then(r => r.ok ? r.json() : null).catch(() => null)); return memo.get(u); };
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
  const clean = t => parse.parseFromString(String(t).replace(/<S>\d+<\/S>/g, "").replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, "").replace(/<br\s*\/?>/gi, " "), "text/html")
    .body.textContent.replace(/\s+/g, " ").replace(/ ([,.;:!?”’)])/g, "$1").trim();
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
    return Object.keys(out).length ? out : null;
  }
  return { LIST, NAME, chapter };
})();
