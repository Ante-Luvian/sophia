/* sophia.antepub.org/hexapla/homer/ and /hexapla/plato/: the Greek with its English beside it; every word opens its
   dictionary entry, parsing and place in its sentence, and each passage's study panel has it word by word with the old
   commentaries' notes. One reader for both: the page's main element names the collection (data-col), and everything is
   read from static files under /hexapla/<collection>/data/ (made by make_homer.py and make_plato.py). Homer's rows are
   Murray's five-line passages, numbered by line; Plato's are Stephanus's sections, a speech to a paragraph. */
(function () {
  'use strict';
  var MAIN = document.querySelector('main.hexapla');
  var COL = (MAIN && MAIN.dataset.col) || 'homer';
  // prose (Plato, Aristotle): rows are a page's sections; verse (Homer, Hesiod): rows are the translator's passages
  var PROSE = COL === 'plato' || COL === 'aristotle';
  var AUTHOR = { homer: 'Homer', plato: 'Plato', aristotle: 'Aristotle', hesiod: 'Hesiod', virgil: 'Virgil', ovid: 'Ovid',
    sophocles: 'Sophocles', aeschylus: 'Aeschylus', euripides: 'Euripides', quran: 'Quran', pali: 'Pali Canon', sanskrit: 'Sanskrit' }[COL] || 'Homer';
  // (the tragedians: plays of speeches, each play one part, Middle Liddell's meanings)
  var TRAGIC = COL === 'sophocles' || COL === 'aeschylus' || COL === 'euripides';
  // (Latin, Virgil's and Ovid's: Lewis and Short for the dictionary, LASLA's parsing, a part a book or a poem)
  var LATIN = COL === 'virgil' || COL === 'ovid';
  // (the Quran: Arabic, right to left; the Quranic Arabic Corpus's parsing, Wiktionary's meanings, Lane's Lexicon by root)
  var ARABIC = COL === 'quran';
  // (the Pali Canon: SuttaCentral's segments, a sutta or a file of them a part; the Digital Pali Dictionary)
  var PALI = COL === 'pali';
  // (Sanskrit: the Digital Corpus of Sanskrit's words, sandhi undone, in Devanagari; Monier-Williams)
  var SKT = COL === 'sanskrit';
  var LANG = LATIN ? 'la' : ARABIC ? 'ar' : PALI ? 'pi' : SKT ? 'sa' : 'grc', TONGUE = LATIN ? 'Latin' : ARABIC ? 'Arabic' : PALI ? 'Pali' : SKT ? 'Sanskrit' : 'Greek';
  var SEP = ARABIC || PALI ? ':' : '.';
  var D = '/hexapla/' + COL + '/data/';
  var cache = {};
  function get(path) {
    if (!cache[path]) {
      var once = function () {
        return fetch(D + path).then(function (r) {
          if (!r.ok) throw new Error(r.status);
          return r.json();
        });
      };
      // (once more, after a second, before giving up: a file the site is publishing at that moment, a dropped connection)
      cache[path] = once().catch(function () { return new Promise(function (ok) { setTimeout(ok, 1000); }).then(once); });
      cache[path].catch(function () { delete cache[path]; });
    }
    return cache[path];
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  var $ = function (id) { return document.getElementById(id); };
  var BUCKET = 250;
  document.body.classList.add('homer');
  if (COL === 'virgil' || COL === 'ovid') document.body.classList.add('latin');
  if (TRAGIC) document.body.classList.add('drama');
  if (ARABIC) document.body.classList.add('arabic');
  if (PALI) document.body.classList.add('pali');
  if (SKT) document.body.classList.add('sanskrit');

  var WORKS = [], BY = {};
  var cur = { w: null, b: 1, data: null };
  /* the reading options, as every Hexapla reader of an ancient text has them: a few modes, each a set of the options,
     and the options themselves under Reading options. en: the translation beside the original; wbw, voc, notes: what is
     under every passage (the interlinear, the vocabulary of the less common words, the commentaries' notes); marks: the
     words a commentator discusses marked in the text; cases: nouns and adjectives coloured by case; core: how often a word
     is used in the work to count as common (left out of the vocabulary, as the core list at the front of Steadman's
     commentaries); size: the text size, the Bible's too */
  var MODES = [
    ['read', 'Read', { en: false, wbw: false, voc: false, notes: false, marks: false }],
    ['learn', 'Learn', { en: false, wbw: false, voc: true, notes: false, marks: true }],
    ['study', 'Study', { en: true, wbw: true, voc: true, notes: true, marks: true }],
    ['translation', 'Translation', { en: true, wbw: false, voc: false, notes: false, marks: false }]
  ];
  // (common: 50 times in a poem of Homer's; in all of Plato or Aristotle, the page's own default, about the same few
  // hundred words)
  var CORE = MAIN && MAIN.querySelector('[data-core]');
  var DEF = { en: false, wbw: false, voc: true, notes: false, marks: true, cases: false,
    core: CORE && CORE.dataset.def ? +CORE.dataset.def : PROSE ? 250 : 50, size: 1 };
  var opt = {};
  var SIZES = { s: 0.88, m: 1, l: 1.15, xl: 1.3 };
  function setOpts(o) {
    for (var k in DEF) opt[k] = (o && k in o) ? o[k] : DEF[k];
    if (typeof opt.size === 'string') opt.size = SIZES[opt.size] || 1;   // (text size was four steps before the slider)
  }
  function modeOf() {
    for (var i = 0; i < MODES.length; i++) {
      var m = MODES[i][2], same = true;
      for (var k in m) if (!!opt[k] !== m[k]) same = false;
      if (same) return MODES[i][0];
    }
    return null;
  }
  var SHARED = ['size'];
  function stored(key) { try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (e) { return {}; } }
  (function () {
    var o = stored(COL + '-opts'), h = stored('hexapla-opts');
    if (o.v !== 3) o = {};                   // (the options before the modes: start again from Learn)
    SHARED.forEach(function (k) { if (k in h) o[k] = h[k]; });
    setOpts(o);
  })();
  function saveOpts() {
    try {
      var o = { v: 3 };
      for (var k in opt) o[k] = opt[k];
      localStorage.setItem(COL + '-opts', JSON.stringify(o));
      var h = stored('hexapla-opts');
      SHARED.forEach(function (k) { h[k] = opt[k]; });
      localStorage.setItem('hexapla-opts', JSON.stringify(h));
    } catch (e) {}
  }
  function applySize() { document.documentElement.style.setProperty('--hx-zoom', +opt.size || 1); }
  applySize();
  var GREEK_NUM = ' ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ';

  // ── the treebank's parsing (9 places: part of speech, person, number, tense, mood, voice, gender, case, degree) ──
  var P = {
    pos: { n: 'noun', v: 'verb', a: 'adjective', d: 'adverb', l: 'article', g: 'particle', c: 'conjunction', r: 'preposition',
      p: 'pronoun', m: 'numeral', i: 'interjection', e: 'exclamation' },
    per: { 1: '1st', 2: '2nd', 3: '3rd' },
    num: { s: 'singular', p: 'plural', d: 'dual' },
    ten: { p: 'present', i: 'imperfect', r: 'perfect', l: 'pluperfect', t: 'future perfect', f: 'future', a: 'aorist', q: 'past' },
    mood: { i: 'indicative', s: 'subjunctive', o: 'optative', n: 'infinitive', m: 'imperative', p: 'participle', d: 'gerund',
      g: 'gerundive', u: 'supine', j: 'jussive', x: 'absolutive', c: 'conditional' },
    voice: { a: 'active', p: 'passive', m: 'middle', e: 'middle or passive', d: 'deponent' },
    gen: { m: 'masculine', f: 'feminine', n: 'neuter', c: 'masculine or feminine' },
    cas: { n: 'nominative', g: 'genitive', d: 'dative', a: 'accusative', v: 'vocative', b: 'ablative', l: 'locative', i: 'instrumental' },
    deg: { c: 'comparative', s: 'superlative' }
  };
  var SHORT = {
    singular: 'sg.', plural: 'pl.', dual: 'du.', present: 'pres.', imperfect: 'impf.', perfect: 'perf.', pluperfect: 'plupf.',
    'future perfect': 'fut. perf.', future: 'fut.', aorist: 'aor.', indicative: 'ind.', subjunctive: 'subj.', optative: 'opt.',
    infinitive: 'inf.', imperative: 'imper.', participle: 'part.', active: 'act.', passive: 'pass.', middle: 'mid.',
    'middle or passive': 'mid./pass.', masculine: 'masc.', feminine: 'fem.', neuter: 'neut.', 'masculine or feminine': 'm./f.',
    nominative: 'nom.', genitive: 'gen.', dative: 'dat.', accusative: 'acc.', vocative: 'voc.', ablative: 'abl.', locative: 'loc.',
    gerund: 'ger.', gerundive: 'gerundive', supine: 'sup.', deponent: 'dep.', jussive: 'juss.', absolutive: 'abs.', conditional: 'cond.', instrumental: 'instr.',
    comparative: 'comp.', superlative: 'superl.', '1st': '1', '2nd': '2', '3rd': '3'
  };
  function parts(t) {
    if (!t) return null;
    var c = function (k, i) { return P[k][t[i]] || ''; };
    var pos = c('pos', 0), out = [];
    if (t[0] === 'v') {
      var person = c('per', 1);
      if (person) out.push(person);
      out.push(c('num', 2), c('ten', 3), c('mood', 4), c('voice', 5));
      if (/[pgdu]/.test(t[4])) out.push(c('gen', 6), c('cas', 7));      // (a participle, gerundive, gerund or supine)
    } else {
      out.push(c('per', 1), c('gen', 6), c('cas', 7), c('num', 2), c('deg', 8));
    }
    return { pos: pos, f: out.filter(Boolean) };
  }
  function parseLong(t) {
    var p = parts(t);
    if (!p) return '';
    var f = p.f.slice();
    if (f[0] && /^\d/.test(f[0])) f[0] += ' person';
    return (p.pos || '') + (f.length ? ': ' + f.join(' ') : '');
  }
  function parseShort(t) {
    var p = parts(t);
    if (!p) return '';
    if (!p.f.length) return p.pos;
    return p.f.map(function (x) { return SHORT[x] || x; }).join(' ');
  }

  // ── references: "Il. 1.1", "Iliad 1", "Od 9.105" ───────────────────────────
  function findWork(s) {
    // (spaces and stops left out of both: "Ath. Pol.", "Nicomachean Ethics", "nic eth")
    var flat = function (x) { return String(x || '').toLowerCase().replace(/[\s.\-]+/g, ''); };
    var k = flat(s);
    if (!k) return null;
    for (var i = 0; i < WORKS.length; i++) {
      var w = WORKS[i];
      if (flat(w.name).indexOf(k) === 0 || flat(w.short) === k || flat(w.slug).indexOf(k) === 0 || (w.abbr || []).indexOf(k) >= 0) return w;
    }
    return null;
  }
  /* prose references are Stephanus's for Plato ("Rep. 514a", "Phaedo 64": its page's first section), Bekker's for
     Aristotle ("NE 1094a1": page, column, line), or chapter and section where a work has no Bekker pages ("Ath. Pol.
     5.2"); a work's parts are the files it is cut into, a book, or some ten pages (make_plato.py) */
  function steph(k) {
    var m = /^(\d+)([a-e])(\d+)?/.exec(k || '');
    if (m) return +m[1] * 10000 + (m[2].charCodeAt(0) - 96) * 100 + (m[3] ? +m[3] : 0);
    m = /^(\d+)(?:\.(\d+))?/.exec(k || '');
    return m ? +m[1] * 10000 + (m[2] ? +m[2] : 0) : -1;
  }
  function partOf(w, sec) {
    var n = steph(sec);
    for (var i = 0; i < w.parts.length; i++) if (n <= steph(w.parts[i][2]) + 99) return i + 1;
    return w.parts.length;
  }
  /* a Pali reference: "MN 1", "SN 56.11", "AN 4.3" (in the file an4.1-10), "Dhp 5" (in dhp1-20), "MN 1:3.2" */
  function paliPart(w, n) {
    var i = w.labels.indexOf(n);
    if (i >= 0) return i + 1;
    var m = /^(.*?)(\d+)$/.exec(n);
    if (!m) return null;
    for (var j = 0; j < w.labels.length; j++) {
      var r = /^(.*?)(\d+)-(\d+)$/.exec(w.labels[j]);
      if (r && r[1] === m[1] && +r[2] <= +m[2] && +m[2] <= +r[3]) return j + 1;
    }
    return null;
  }
  function parseRef(s) {
    if (SKT) {                     // "BG 2.47", "ChU 6.8.7", "Katha 1.2": a part's label, then the verse
      var sm = String(s).trim().match(/^(.*?)\s*(\d+(?:\.\d+)*)?\s*$/), sw = sm && findWork(sm[1]);
      if (!sw) return null;
      if (!sm[2]) return { w: sw, b: 1, l: null };
      var nums = sm[2].split('.'), labs = sw.labels || null;
      var whole = labs ? labs.indexOf(sm[2]) : -1, head = labs ? labs.indexOf(nums.slice(0, -1).join('.')) : -1;
      if (!labs) return { w: sw, b: +nums[0], l: nums[1] || null };
      if (head >= 0 && nums.length > 1) return { w: sw, b: head + 1, l: nums[nums.length - 1] };
      if (whole >= 0) return { w: sw, b: whole + 1, l: null };
      return null;
    }
    if (PALI) {
      var pm = String(s).trim().match(/^([A-Za-z]+)\.?\s*([\d.\-]+)?(?:\s*:\s*(\S+))?\s*$/);
      var pw = pm ? findWork(pm[1]) : findWork(s);
      if (!pw) return null;
      if (!pm || !pm[2]) return { w: pw, b: 1, l: null };
      var pb = paliPart(pw, pm[2]);
      if (!pb) return null;
      var ranged = /-/.test(pw.labels[pb - 1]) && pw.labels[pb - 1] !== pm[2];
      return { w: pw, b: pb, l: pm[3] ? (ranged ? pm[2].split('.').pop() + ':' + pm[3] : pm[3]) : ranged ? pm[2].split('.').pop() : null };
    }
    if (PROSE) {
      var p = String(s).trim().match(/^(.*?)\s*(\d+)\s*(?:([a-e])\s*(\d+)?|\.(\d+))?(?:\.\d+)?\s*$/i);
      var pw = p ? findWork(p[1] || (cur.w ? cur.w.name : '')) : findWork(s);
      if (!pw) return null;
      if (!p) return { w: pw, b: 1, l: null };
      var paged = /^\d+[a-e]/.test(pw.parts[0][1]);
      if (!p[3] && !p[5] && +p[2] * 10000 < steph(pw.parts[0][1])) {      // a book's number ("Republic 3"), or a part's
        for (var bi = 0; bi < pw.parts.length; bi++) if (pw.parts[bi][0] === p[2]) return { w: pw, b: bi + 1, l: null };
        if (+p[2] <= pw.parts.length) return { w: pw, b: +p[2], l: null };
      }
      var sec = paged ? p[2] + (p[3] ? p[3].toLowerCase() + (p[4] || '') : 'a') : p[2] + (p[5] ? '.' + p[5] : '.1');
      return { w: pw, b: partOf(pw, sec), l: sec };
    }
    // (a work of a book's poems, Ovid's Amores: "Am. 1.5.10" is poem 1.5, line 10; "Am. 2" its second book's first poem)
    var mm = String(s).trim().match(/^(.*?)\s*(\d+(?:\s*[.:,]\s*\w+)*)\s*$/);
    var lw = mm ? findWork(mm[1] || (cur.w ? cur.w.name : '')) : null;
    if (lw && lw.labels) {
      var ns = mm[2].split(/\s*[.:,]\s*/), li = lw.labels.indexOf(ns[0] + '.' + ns[1]);
      if (ns.length > 1 && li >= 0) return { w: lw, b: li + 1, l: ns[2] || null };
      for (var q = 0; q < lw.labels.length; q++) if (lw.labels[q].split('.')[0] === ns[0]) return { w: lw, b: q + 1, l: null };
      return { w: lw, b: 1, l: null };
    }
    var m = String(s).trim().match(/^(.*?)\s*(\d+)(?:\s*[.:,]\s*(\d+\w?))?\s*$/);
    var w = m ? findWork(m[1] || (cur.w ? cur.w.name : '')) : findWork(s);
    if (!w && ARABIC && WORKS.length) {           // (a surah by its name: "Baqara 255", "al-Fatiha", "The Cow")
      var nm = String(s).trim().match(/^(.*?)\s*(\d+)?\s*$/), flat = function (x) { return x.toLowerCase().replace(/^(the |a[ln-]+-)/, '').replace(/[^a-z]/g, ''); };
      var k = flat(nm[1] || '');
      if (k.length > 2) for (var si = 0; si < WORKS[0].names.length; si++) {
        var sn = WORKS[0].names[si];
        if (flat(sn[0]).indexOf(k) === 0 || flat(sn[1]).indexOf(k) === 0) return { w: WORKS[0], b: si + 1, l: nm[2] || null };
      }
    }
    if (!w) return null;
    if (w.books === 1) return { w: w, b: 1, l: m ? (m[3] || m[2]) : null };    // a poem of one book (Hesiod's): "Theog. 116" is its line
    return { w: w, b: m ? +m[2] : 1, l: m && m[3] ? m[3] : null };
  }
  /* a unit's section: Plato's 2a.2 is in 2a, Aristotle's 1094a18.2 in 1094a18, the Athenian Constitution's 5.2.2 in 5.2 */
  function secOf(l) { var m = /^(\d+[a-e]\d*|\d+\.\d+)(?:\.\d+)?$/.exec(String(l)); return m ? m[1] : String(l); }
  function refText(w, b, l) {
    if (PROSE) return w.name + ' ' + (l ? secOf(l) : w.parts[b - 1][1]);
    if (PALI || SKT) return w.short + ' ' + bl(w, b) + (l ? SEP + l : '');
    if (w.books === 1) return w.name + (l ? ' ' + l : '');
    return w.name + ' ' + bl(w, b) + (l ? SEP + l : '');
  }
  /* a part's number as references give it: the book's, or a book's poem's (w.labels: "1.5") */
  function bl(w, b) { return w.labels ? w.labels[b - 1] : String(b); }
  function shortRef(w, b, l) { return PROSE ? w.short + ' ' + secOf(l) : w.books === 1 ? w.short + ' ' + l : w.short + ' ' + bl(w, b) + SEP + l; }
  function partCount(w) { return PROSE ? w.parts.length : w.books; }
  function partLabel(w, i) {
    if (PALI) return w.short + ' ' + bl(w, i) + (w.titles && w.titles[i - 1] ? ': ' + w.titles[i - 1] : '');
    if (SKT) return (w.unit || 'Chapter') + ' ' + bl(w, i) + (w.titles && w.titles[i - 1] ? ': ' + w.titles[i - 1] : '');
    if (ARABIC) return 'Surah ' + i + (w.names && w.names[i - 1][0] ? ': ' + w.names[i - 1][0] : '');
    if (!PROSE) return w.books === 1 ? w.name : LATIN ? (w.unit || 'Book') + ' ' + bl(w, i) : 'Book ' + i + ' (' + GREEK_NUM[i] + ')';
    var p = w.parts[i - 1], range = p[1] + '–' + p[2];
    return p[0] ? w.books + ' ' + p[0] + ': ' + range : range;
  }
  function go(w, b, l) { location.hash = encodeURIComponent(refText(w, b, l)); }

  // ── the book ──────────────────────────────────────────────────────────────
  function fillPickers() {
    var ws = $('s-work');
    WORKS.forEach(function (w) { var o = el('option', null, esc(w.name)); o.value = w.slug; ws.appendChild(o); });
    ws.addEventListener('change', function () { go(BY[ws.value], 1, null); });
    $('s-book').addEventListener('change', function () { go(cur.w, +$('s-book').value, null); });
  }
  function route() {
    var h = decodeURIComponent(location.hash.slice(1));
    // (with nothing asked for, the collection's chief work: Virgil's Aeneid, though the Eclogues come first in the list)
    var r = (h && parseRef(h)) || { w: (COL === 'virgil' && BY.aeneid) || WORKS[0], b: 1, l: null };
    var b = Math.min(Math.max(r.b, 1), partCount(r.w));
    var same = cur.w === r.w && cur.b === b;
    cur.w = r.w; cur.b = b;
    $('s-work').value = r.w.slug;
    var bs = $('s-book');
    if (bs.dataset.w !== r.w.slug) {
      bs.innerHTML = '';
      for (var i = 1; i <= partCount(r.w); i++) { var o = el('option', null, esc(partLabel(r.w, i))); o.value = i; bs.appendChild(o); }
      bs.dataset.w = r.w.slug;
    }
    bs.value = b;
    document.title = ARABIC ? partLabel(r.w, b).replace(/^Surah (\d+): /, 'Surah $1, ') + ' | Quran | Hexapla | Soφia' : (PROSE ? r.w.name + (partCount(r.w) > 1 && r.w.parts[b - 1][0] ? ', ' + r.w.books + ' ' + r.w.parts[b - 1][0] : '') : refText(r.w, b)) + ' | ' + AUTHOR + ' | Hexapla | Soφia';
    (same ? Promise.resolve() : render()).then(function () {
      var k = r.l != null && cur.data ? chunkOf(cur.data, r.l) : null;
      if (k != null) {
        var n = document.querySelector('.verse[data-v="' + k + '"]');
        if (n) { showPanel(n, true); n.scrollIntoView({ block: 'center' }); }
      } else if (!same) {
        window.scrollTo(0, MAIN.offsetTop - 16);
      }
    });
  }
  function syncOpts() {
    [$('opts'), $('rbar')].forEach(function (box) {
      box.querySelectorAll('[data-o]').forEach(function (i) { i.checked = !!opt[i.dataset.o]; });
    });
    $('opts').querySelectorAll('[data-zoom]').forEach(function (i) { i.value = opt.size; i.nextElementSibling.value = (+opt.size) + '×'; });
    var cs = $('opts').querySelector('[data-core]');
    if (cs) cs.value = String(opt.core);
    var m = modeOf();
    $('rbar').querySelectorAll('[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.mode === m)); });
  }
  /* the bar stays at the top of the window, and the English and Greek heads under it */
  function barHeight() {
    var sb = document.querySelector('.sbar'), s = sb ? sb.offsetHeight : 0, h = s + $('rbar').offsetHeight;
    document.documentElement.style.setProperty('--sbar-h', s + 'px');
    document.documentElement.style.setProperty('--rbar-h', h + 'px');
    document.documentElement.style.setProperty('--rbar-hz', (h / (+opt.size || 1)) + 'px');
    return h;
  }
  var sbarEl = document.querySelector('.sbar');
  if (sbarEl && window.ResizeObserver) new ResizeObserver(function () { barHeight(); }).observe(sbarEl);

  // a case's class, for the colours by case (nominative ... vocative)
  var CASE = { n: 'cn', g: 'cg', d: 'cd', a: 'ca', v: 'cv', b: 'cb' };
  var JOIN = '\u2060';
  /* a line's words, spaced, but for those joined to the word before (Latin's enclitic -que: make_virgil.py) */
  function joinUp(cells, f) {
    return cells.map(function (c, x) { return (x && c[0].charAt(0) !== JOIN ? ' ' : '') + f(c, x); }).join('');
  }
  function lineHtml(ln, cells, marks) {
    var noted = {};
    (marks || []).forEach(function (m) { noted[m[0]] = 1; });
    return joinUp(cells, function (c, x) {
      var t = esc(c[0].replace(JOIN, ''));
      if (c[1] == null) return t;
      var m = t.match(/^([(\[«‘“]*)(.*?)([)\],.;:·!?»’”]*)$/);
      var cls = 'tag' + (opt.cases && c[2] && CASE[c[2][7]] && /[nap]/.test(c[2][0]) ? ' ' + CASE[c[2][7]] : '') + (opt.marks && noted[x] ? ' nm' : '');
      return m[1] + '<button type="button" class="' + cls + '" data-i="' + c[1] + '" data-k="' + (c[4] || 0) + '" data-l="' + esc(ln) + '" data-x="' + x + '">' + m[2] + '</button>' + m[3];
    });
  }
  /* the book's words by their number, for the sentence's links: idx[k] = {c: cell, l: line, x: place}; deps[k]: the words
     that depend on k; grp[g]: the words a καί joins, and the καί */
  function indexBook(d) {
    var idx = {}, deps = {}, grp = {};
    d.g.forEach(function (ln) {
      ln[1].forEach(function (c, x) {
        if (!c[4]) return;
        idx[c[4]] = { c: c, l: ln[0], x: x };
        if (c[5]) (deps[c[5]] = deps[c[5]] || []).push(c[4]);
        if (c[7]) (grp[c[7]] = grp[c[7]] || []).push(c[4]);
      });
    });
    cur.idx = idx; cur.deps = deps; cur.grp = grp;
  }
  /* the rows, as the Bible's verses: Murray marks his English at every fifth Greek line, and each of his chunks (1.1 is
     lines 1-5, 1.5 is 6-10, ...) is a row, his English first and the Greek lines it translates beside it (make_homer.py) */
  function chunkLines(d, c) {
    var on = false, out = [];
    for (var i = 0; i < d.g.length; i++) {
      if (d.g[i][0] === c[1]) on = true;
      if (on) out.push(d.g[i]);
      if (d.g[i][0] === c[2]) break;
    }
    return out;
  }
  function chunkOf(d, line) {      // the chunk a line is in (a reference to Il. 1.3 opens chunk 1.1)
    if (PROSE) {
      // the row it is in: the last at or before it (Bekker's 1094a10 is in the row from 1094a1), or, before the first
      // (a page's first section is not always a), the first
      var s = secOf(line), n = steph(s), at = null;
      for (var j = 0; j < d.c.length; j++) {
        if (d.c[j][0] === s) return s;
        if (steph(d.c[j][0]) <= n) at = d.c[j][0];
      }
      return at != null ? at : d.c.length ? d.c[0][0] : null;
    }
    if (PALI) {                    // (segments in order: the row whose first segment is the last at or before it)
      var at = -1, row = null, s = String(line);
      for (var gi = 0; gi < d.g.length; gi++) if (d.g[gi][0] === s || (at < 0 && d.g[gi][0].indexOf(s + ':') === 0)) { at = gi; break; }
      if (at < 0) return null;
      var firstOf = {};
      d.c.forEach(function (c) { firstOf[c[1]] = c[0]; });
      for (var gj = 0; gj <= at; gj++) if (firstOf[d.g[gj][0]] != null) row = firstOf[d.g[gj][0]];
      return row;
    }
    var n = parseInt(line, 10);
    for (var i = 0; i < d.c.length; i++) if (parseInt(d.c[i][1], 10) <= n && n <= parseInt(d.c[i][2], 10)) return d.c[i][0];
    return null;
  }
  function render() {
    var w = cur.w, b = cur.b, box = $('chapter');
    box.innerHTML = '<p class="wait">Loading…</p>';
    closePop();
    syncOpts();
    return get(w.slug + '/' + b + '.json').then(function (d) {
      cur.data = d;
      indexBook(d);
      var en = {};
      d.e.forEach(function (e) { en[e[0]] = e[1]; });
      box.innerHTML = '';
      var place = !location.hash && stored(COL + '-place');
      if (place && BY[place.w] && !(place.w === w.slug && place.b === b && (!place.l || place.l === (d.g[0] && d.g[0][0])))) {
        var pw = BY[place.w];
        box.appendChild(el('p', 'resume', 'Continue where you left off: <a href="#' + esc(encodeURIComponent(refText(pw, place.b, place.l))) + '">'
          + esc(refText(pw, place.b, place.l)) + '</a>'));
      }
      var head = el('div', 'chead');
      if (PROSE) {
        var pt = w.parts[b - 1];
        head.innerHTML = '<p class="work">' + AUTHOR + (pt[0] ? ' <span>' + esc(w.name) + '</span>' : '') + '</p><h1>' + (pt[0] ? esc(w.books) + ' <span>' + esc(pt[0]) + '</span>' : esc(w.name)) + '</h1>'
          + '<p class="steph">' + (w.refs ? esc(w.refs) + ' ' : '') + esc(pt[1] + '–' + pt[2]) + '</p>'
          + (w.trans ? '' : '<p class="steph">No English translation of this work is here; the Greek alone.</p>');
      } else if (PALI) {
        head.innerHTML = '<p class="work">' + esc(w.name) + ' <span>' + esc(w.en) + '</span></p><h1>' + esc(w.short) + ' <span>' + esc(bl(w, b)) + '</span></h1>'
          + (w.titles && w.titles[b - 1] ? '<p class="steph">' + esc(w.titles[b - 1]) + '</p>' : '');
        document.body.classList.toggle('pverse', /^(dhp|thag|thig|snp|kp)$/.test(w.slug));
      } else if (SKT) {
        head.innerHTML = '<p class="work">' + esc(w.name) + '</p><h1>' + esc(w.unit || 'Chapter') + ' <span>' + esc(bl(w, b)) + '</span></h1>'
          + (w.titles && w.titles[b - 1] ? '<p class="steph">' + (w.names && w.names[b - 1] ? '<i>' + esc(w.names[b - 1]) + '</i>, ' : '') + esc(w.titles[b - 1]) + '</p>' : '');
      } else if (ARABIC) {
        var sn = w.names && w.names[b - 1];
        head.innerHTML = '<p class="work">The Quran</p><h1>Surah <span>' + b + '</span></h1>' + (sn ? '<p class="steph">' + esc(sn[0]) + (sn[1] ? ', ' + esc(sn[1]) : '') + '</p>' : '')
          + (b !== 1 && b !== 9 ? '<p class="basmala" lang="ar">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</p>' : '');
      } else {
        head.innerHTML = '<p class="work">' + AUTHOR + (w.books === 1 ? '' : ' <span>' + esc(w.name) + '</span>') + '</p><h1>' + (w.books === 1 ? esc(w.name) : esc(w.unit || 'Book') + ' <span>' + esc(bl(w, b)) + '</span>') + '</h1>'
          + (LATIN && !w.trans ? '<p class="steph">No English translation of this work is here; the Latin alone.</p>' : '');
      }
      box.appendChild(head);
      if (opt.cases) box.appendChild(el('p', 'caselegend', 'Colours by case: <span class="cn">nominative</span> · <span class="cg">genitive</span> · '
        + (ARABIC ? '<span class="ca">accusative</span>' : '<span class="cd">dative</span> · <span class="ca">accusative</span> · ' + (LATIN ? '<span class="cb">ablative</span> · ' : '') + '<span class="cv">vocative</span>')));
      var side = opt.en && !((PROSE || LATIN) && !w.trans);
      var body = el('div', 'verses' + (side ? ' par' : ''));
      document.body.classList.toggle('side', !!side);
      if (side) {
        body.style.setProperty('--cols', 2);
        body.appendChild(el('div', 'phead', '<span>English (' + esc(w.tshort || (w.trans ? w.trans.replace(/\s*\(.*$/, '').split(' ').pop() : 'Murray')) + ')</span><span>' + TONGUE + '</span>'));
      }
      d.c.forEach(function (c, ci) {
        var v = el('div', 'verse');
        v.dataset.v = c[0];
        var lines = chunkLines(d, c);
        var greek = lines.map(function (ln, li) {
          if (PROSE)            // a speech, or its part in this section: its speaker's name where it begins
            return '<span class="gline sp">' + (ln[2] ? '<span class="spk">' + esc(ln[2]) + '</span> ' : '') + lineHtml(ln[0], ln[1], d.m[ln[0]]) + '</span>';
          if (PALI) return '<span class="gline">' + lineHtml(ln[0], ln[1], d.m[ln[0]]) + '</span> ';
          if (ARABIC)              // (a verse: its number at its end, in the ring that marks it)
            return '<span class="gline">' + lineHtml(ln[0], ln[1], d.m[ln[0]]) + ' <span class="aya">\u06DD' + arDigits(ln[0]) + '</span></span><span class="vslot" lang="en"></span>';
          // a line the commentators note: its number opens their notes
          var pr = opt.marks && d.n[ln[0]] ? '<button type="button" class="pr nl" data-nl="' + esc(ln[0]) + '" title="The notes on this line">' + esc(ln[0]) + '</button>'
            : '<span class="pr">' + esc(ln[0]) + '</span>';
          // (a play: the speaker's name over the first line of each speech)
          return (ln[2] ? '<span class="spk gspk" lang="' + LANG + '">' + esc(ln[2]) + '</span>' : '')
            + '<span class="gline">' + pr + ' ' + lineHtml(ln[0], ln[1], d.m[ln[0]]) + '</span>'
            // (verse: the vocabulary of each VOC_LINES lines straight after them, filled in by showPanel)
            + ((li + 1) % VOC_LINES === 0 || li === lines.length - 1 ? '<span class="vslot" lang="en"></span>' : '');
        }).join('');
        // numbered by its first Greek line (Murray's key 1.5 is lines 6-10: the row is 6), as a Bible verse by its number;
        // Plato's by its Stephanus section
        v.dataset.l = c[1];
        var span = PROSE ? c[0] : (c[1] === c[2] ? c[1] : c[1] + '–' + c[2]);
        var named = PROSE || w.books === 1 ? w.short + ' ' + span : w.short + ' ' + bl(w, b) + SEP + span;
        var vn = '<a class="vn" href="#' + esc(encodeURIComponent(refText(w, b, c[1]))) + '" aria-label="Study ' + esc(named) + '">' + esc(c[1]) + '</a> ';
        var eng = en[c[0]] || '';
        // (a section the translation marks no break at, Ion 539d, a quotation of Homer: its English is the one before's)
        if (typeof eng !== 'string' && !eng.length && ci > 0)
          eng = '<span class="eu none">Translated with ' + esc(d.c[ci - 1][0]) + '.</span>';
        else if (typeof eng !== 'string')         // Plato's: [[speaker, text] ...]
          eng = eng.map(function (u) { return '<span class="eu">' + (u[0] ? '<span class="spk">' + esc(u[0]) + '</span> ' : '') + esc(u[1]) + '</span>'; }).join('');
        else eng = esc(eng);
        if (side) {
          v.innerHTML = '<div class="pk">' + vn + '<span class="vt">' + eng + '</span></div>'
            + '<div class="pc pc-g" lang="' + LANG + '" data-name="' + TONGUE + '">' + greek + '</div>';
        } else {
          v.innerHTML = vn + '<span class="vt" lang="' + LANG + '">' + greek + '</span>';
        }
        body.appendChild(v);
      });
      box.appendChild(body);
      openAll(body);
      if (PROSE) box.appendChild(el('p', 'src', esc(w.src)));      // (make_plato.py's, the work's own)
      else if (w.src) box.appendChild(el('p', 'src', esc(w.src)));
      else box.appendChild(el('p', 'src', 'Greek: ' + (w.slug === 'iliad' ? 'D. B. Monro and T. W. Allen, Oxford Classical Text (1920)' : 'A. T. Murray, Loeb Classical Library (1919)')
        + '. English: A. T. Murray, Loeb Classical Library (' + (w.slug === 'iliad' ? '1924' : '1919') + '), set beside the Greek lines each of his passages translates. Each word’s dictionary form and parsing: the Ancient Greek Dependency Treebank (Perseus; Celano, Crane, Almas and others). '
        + 'Texts, commentaries and dictionaries from the Perseus Digital Library, CC BY-SA 3.0.'));
      box.appendChild(nav());
    }).catch(function () {
      box.innerHTML = '<p class="wait">This book could not be loaded. Check your connection and try again.</p>';
    });
  }
  function rerender() {
    // the passage at the top of the window stays there, and any opened in full stay open
    // (a passage begun above the menu bar: its beginning just under the bar, so the passage, Rep. 10c, is what one sees)
    var bar = $('rbar') ? $('rbar').getBoundingClientRect().bottom : 0;
    var top = verseAtTop(bar + (window.innerHeight - bar) / 4);   // (the one being read: not the last lines of the one before)
    var off = top ? Math.max(top.getBoundingClientRect().top, bar + 8) : 0;
    var full = [].map.call(document.querySelectorAll('.verse.open'), function (n) { return n.dataset.v; });
    var v = top && top.dataset.v;
    return render().then(function () {
      full.forEach(function (k) { var n = document.querySelector('.verse[data-v="' + k + '"]'); if (n) showPanel(n, true); });
      if (v) keepAt(v, off);
    });
  }
  /* a passage held where it was on the screen while the panels above it fill in (each as its words load, and pushing it
     down), until they are done or the reader scrolls */
  var unkeep = null;
  function keepAt(v, off) {
    if (unkeep) unkeep();
    var fix = function () {
      var n = document.querySelector('.verse[data-v="' + v + '"]');
      if (n) { var d = n.getBoundingClientRect().top - off; if (Math.abs(d) > 1) window.scrollBy(0, d); }
    };
    var ro = 'ResizeObserver' in window ? new ResizeObserver(fix) : null, t = null;
    var evs = ['wheel', 'touchstart', 'keydown', 'mousedown'];
    unkeep = function () {
      if (ro) ro.disconnect();
      clearTimeout(t);
      evs.forEach(function (ev) { window.removeEventListener(ev, unkeep, true); });
      unkeep = null;
    };
    evs.forEach(function (ev) { window.addEventListener(ev, unkeep, { capture: true, passive: true }); });
    if (ro) ro.observe($('chapter'));
    t = setTimeout(unkeep, 3000);
    fix();
  }
  function verseAtTop(at) {
    var y = at != null ? at : ($('rbar') ? $('rbar').getBoundingClientRect().bottom : 0) + 12;
    var vs = document.querySelectorAll('#chapter .verse');
    // (by its text, not the study panel under it: the passage before's panel still on the screen is not where one is)
    for (var i = 0; i < vs.length; i++) {
      var tl = vs[i].querySelector(':scope > .tools');
      if ((tl ? tl.getBoundingClientRect().top : vs[i].getBoundingClientRect().bottom) > y) return vs[i];
    }
    return null;
  }
  function nav() {
    var w = cur.w, b = cur.b, i = WORKS.indexOf(w), n = el('nav', 'cnav');
    var prev = b > 1 ? [w, b - 1] : i > 0 ? [WORKS[i - 1], partCount(WORKS[i - 1])] : null;
    var next = b < partCount(w) ? [w, b + 1] : i < WORKS.length - 1 ? [WORKS[i + 1], 1] : null;
    var label = function (p) { return PROSE ? p[0].name + (partCount(p[0]) > 1 ? ', ' + partLabel(p[0], p[1]) : '') : refText(p[0], p[1]); };
    var a = function (p, cls) { return '<a class="' + cls + '" href="#' + esc(encodeURIComponent(refText(p[0], p[1]))) + '">' + esc(label(p)) + '</a>'; };
    n.innerHTML = (prev ? a(prev, 'prev') : '<span></span>') + '<span class="fleuron" aria-hidden="true">❧</span>' + (next ? a(next, 'next') : '<span></span>');
    return n;
  }

  // ── the dictionary ────────────────────────────────────────────────────────
  /* a name: its headword capitalized (not merely a letter between Ἀ and Ὧ, which takes in ὦ and ὥς) */
  function isName(h) { if (ARABIC) return false; var c = (h || '').charAt(0); return !!c && c !== c.toLowerCase(); }
  function lex(id) { return get('lex/' + Math.floor(id / BUCKET) + '.json').then(function (d) { return d[id]; }); }
  /* how often a word is used: in the poem (Homer's counts are by work), or in all of Plato */
  // (Hesiod's poems are short: his words counted in all three, as Plato's in all the dialogues)
  var ALL = PROSE || COL === 'hesiod' || LATIN || TRAGIC;
  function cnt(e, wi) { return !e ? 0 : ALL ? (e.t != null ? e.t : (e.n || []).reduce(function (a, x) { return a + x; }, 0)) : (e.n ? e.n[wi] : 0); }
  function inWork(e, wi) { return !e || !e.n ? 0 : (PROSE ? (e.n[wi] || 0) : e.n[wi]); }
  function lexMany(ids) {
    var bs = {};
    ids.forEach(function (i) { bs[Math.floor(i / BUCKET)] = 1; });
    return Promise.all(Object.keys(bs).map(function (k) { return get('lex/' + k + '.json'); })).then(function (all) {
      var out = {};
      all.forEach(function (d) { for (var k in d) out[k] = d[k]; });
      return out;
    });
  }

  // ── a chunk opened: its study panel beneath it, as the Bible's verse ─────
  /* the Greek in Latin letters, as the Bible's word by word spells it (MACULA's arche, eskenosen, hemin) */
  var TR = { α: 'a', β: 'b', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'e', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o',
    π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'u', φ: 'ph', χ: 'ch', ψ: 'ps', ω: 'o', ϝ: 'w' };
  /* Arabic in Latin letters, as a grammar spells it: long vowels with a macron, ʿayn and hamza marked, a doubled letter
     twice; the Quran's marks of letters not said (۟) and its small waw and ya (ۥ ۦ) read as they are */
  var AR = { 'ء': 'ʾ', 'أ': 'ʾ', 'إ': 'ʾ', 'ؤ': 'ʾ', 'ئ': 'ʾ', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'ḥ', 'خ': 'kh',
    'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 'ṣ', 'ض': 'ḍ', 'ط': 'ṭ', 'ظ': 'ẓ', 'ع': 'ʿ', 'غ': 'gh',
    'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'ة': 'h', 'و': 'w', 'ي': 'y' };
  var AV = { 'َ': 'a', 'ِ': 'i', 'ُ': 'u', 'ً': 'an', 'ٍ': 'in', 'ٌ': 'un' };
  function arTranslit(s) {
    var out = '', last = '';
    if (/^ٱل/.test(s)) { out = 'al-'; s = s.slice(2).replace(/^ْ/, ''); }      // (the article: al-kitābu)
    for (var i = 0; i < s.length; i++) {
      var ch = s[i], nx = s[i + 1] || '';
      if (nx === '\u06DF') { i++; continue; }                      // (a letter written, not said)
      if (ch === 'ّ') { if (out !== last && out !== 'al-' + last) out += last; continue; }   // (doubled; not at the word's start, ٱلرَّحْمَٰن)
      if (AV[ch]) { out += AV[ch]; last = ''; continue; }
      if (ch === 'ٰ' || ch === 'ٓ') { out = out.replace(/a$/, '') + 'ā'; continue; }
      if (ch === 'ۥ') { out += 'ū'; continue; }
      if (ch === 'ۦ') { out += 'ī'; continue; }
      if (ch === 'آ') { out += 'ʾā'; continue; }
      if (ch === 'ٱ') continue;
      if (ch === 'ا' || ch === 'ى') { if (/a$/.test(out)) out = out.slice(0, -1) + 'ā'; else if (!out) out += 'a'; else if (!/[iuūīā]$/.test(out)) out += 'ā'; continue; }
      if (ch === 'و' && /u$/.test(out) && !AV[nx] && nx !== 'ّ') { out = out.slice(0, -1) + 'ū'; continue; }
      if (ch === 'ي' && /i$/.test(out) && !AV[nx] && nx !== 'ّ') { out = out.slice(0, -1) + 'ī'; continue; }
      var c = AR[ch];
      if (c != null) { out += c; last = c; }
    }
    return out;
  }
  function arDigits(n) { return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  /* Devanagari as IAST */
  var DV = { 'अ': 'a', 'आ': 'ā', 'इ': 'i', 'ई': 'ī', 'उ': 'u', 'ऊ': 'ū', 'ऋ': 'ṛ', 'ॠ': 'ṝ', 'ऌ': 'ḷ', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au' };
  var DS = { 'ा': 'ā', 'ि': 'i', 'ी': 'ī', 'ु': 'u', 'ू': 'ū', 'ृ': 'ṛ', 'ॄ': 'ṝ', 'ॢ': 'ḷ', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au' };
  var DC = { 'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ṅ', 'च': 'c', 'छ': 'ch', 'ज': 'j', 'झ': 'jh', 'ञ': 'ñ', 'ट': 'ṭ', 'ठ': 'ṭh',
    'ड': 'ḍ', 'ढ': 'ḍh', 'ण': 'ṇ', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n', 'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
    'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'ś', 'ष': 'ṣ', 'स': 's', 'ह': 'h' };
  function devTranslit(s) {
    var out = '', chars = Array.from(s);
    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i], nx = chars[i + 1];
      if (DC[ch]) out += DC[ch] + (nx === '्' ? '' : DS[nx] ? '' : 'a');
      else if (DS[ch]) out += DS[ch];
      else if (DV[ch]) out += DV[ch];
      else if (ch === 'ं') out += 'ṃ';
      else if (ch === 'ः') out += 'ḥ';
      else if (ch === 'ँ') out += 'm̐';
      else if (ch === 'ऽ') out += '’';
      else if (ch !== '्') out += ch;
    }
    return out;
  }
  function translit(word) {
    if (ARABIC) return arTranslit(word);
    if (SKT) return devTranslit(word);
    var s = word.normalize('NFD').toLowerCase(), out = '', rough = false;
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ch === '̔') { rough = true; continue; }
      if (/[̀-ͯ]/.test(ch)) continue;
      var t = TR[ch];
      if (t == null) continue;
      if (ch === 'γ' && /[γκξχ]/.test(s.slice(i + 1).replace(/[̀-ͯ]/g, '')[0] || '')) t = 'n';
      out += t;
    }
    if (rough) out = /^r/.test(out) ? 'rh' + out.slice(1) : 'h' + out;
    return out;
  }
  var commPick = null;      // the commentator last chosen: shown first on the next passage too, where he comments
  function autoParts() { return { wbw: opt.wbw, voc: opt.voc, notes: opt.notes }; }
  function anyPart(p) { return p.wbw || p.voc || p.notes; }
  /* a passage's panel beneath it, as the Bible's verse: full (its Study button: the interlinear, the vocabulary and the
     notes), or what the options put under every passage (false), or none (null) */
  function showPanel(node, full) {
    var old = node.querySelector('.tools');
    if (old) old.remove();
    var slots = node.querySelectorAll('.vslot');
    slots.forEach(function (s) { s.innerHTML = ''; });
    node.classList.remove('open', 'auto');
    var parts = full ? { wbw: true, voc: true, notes: true } : autoParts();
    var sb = node.querySelector('.study');
    if (sb) { sb.setAttribute('aria-expanded', String(!!full)); sb.textContent = full ? 'Close' : 'Study'; }
    if (full === null || !anyPart(parts)) return;
    node.classList.add(full ? 'open' : 'auto');
    var w = cur.w, b = cur.b, d = cur.data, k = node.dataset.v;
    var c = d.c.filter(function (x) { return x[0] === k; })[0];
    var lines = chunkLines(d, c);
    var tools = el('div', 'tools'), pane = el('div', 'pane');
    if (full) {
      var tabs = el('div', 'tabs');
      tabs.appendChild(el('span', 'tname', 'Study ' + esc(PROSE ? w.short + ' ' + c[0] : shortRef(w, b, c[1] === c[2] ? c[1] : c[1] + '–' + c[2]))));
      var close = el('button', 'close', '×');
      close.type = 'button'; close.setAttribute('aria-label', 'Close');
      close.addEventListener('click', function (e) { e.stopPropagation(); toggleFull(node); });
      tabs.appendChild(close);
      tools.appendChild(tabs);
    }
    tools.appendChild(pane);
    node.appendChild(tools);
    pane.innerHTML = '<p class="wait">Loading…</p>';
    var ids = [];
    lines.forEach(function (ln) { ln[1].forEach(function (x) { if (x[1] != null) ids.push(x[1]); }); });
    var wi = WORKS.indexOf(w);
    lexMany(ids).then(function (L) {
      var common = function (e) { return cnt(e, wi) >= opt.core; };
      var murray = false;
      var h = '';
      if (parts.wbw) h += '<div class="il">';
      if (parts.wbw) lines.forEach(function (ln) {
        ln[1].forEach(function (x) {
          var e = x[1] != null ? L[x[1]] : null;
          var word = x[0].replace(JOIN, '').replace(/^[(\[«‘“—]+|[,.;:·!?»’”)\]—]+$/g, '');
          var gl = x[3];
          if (gl != null) murray = true;
          if (gl === '-') gl = '';
          else if (gl == null) gl = e && e.s ? gloss(e.s, e.h) : '';
          h += '<span class="w"' + (x[2] ? ' title="' + esc(parseLong(x[2])) + '"' : '') + '><span class="o" lang="' + LANG + '">' + esc(word) + '</span>'
            + (LATIN || PALI ? '' : '<span class="tr">' + esc(translit(word)) + '</span>')
            + '<span class="gl">' + esc(gl) + '</span>'
            + (e ? '<button type="button" class="sn" lang="' + LANG + '" data-w="' + x[1] + '" data-p="' + esc(x[2] || '') + '" data-f="' + esc(word) + '">' + esc(e.h) + '</button>' : '<span class="sn"></span>')
            + '</span>';
        });
      });
      if (parts.wbw) h += '</div><p class="src">' + (ARABIC ? 'Each word’s meaning with its prefixes’ and pronoun’s, from its parts: a guide to the Arabic, not a translation.' : SKT ? 'Glosses from the Digital Corpus of Sanskrit: each word’s dictionary form’s first meaning.' : PALI ? 'Glosses from the Digital Pāḷi Dictionary: each word’s headword’s first meaning.' : murray ? 'Glosses keyed to Murray’s translation.' : PROSE || TRAGIC ? 'Glosses from Middle Liddell.' : LATIN ? 'Glosses from Whitaker’s Words, else Lewis and Short.' : COL === 'hesiod' ? 'Glosses from Cunliffe’s Homeric lexicon, Autenrieth and Middle Liddell.' : 'Glosses from Cunliffe’s Homeric lexicon.')
        + ' Tap a red word for its dictionary entry.</p>';
      if (parts.voc && slots.length) vocSlots(lines, slots, L, wi, common);
      else if (parts.voc) h += vocab(lines, L, wi, common);
      if (!full && (PALI || ARABIC || SKT) && !parts.wbw && h.indexOf('class="voc"') < 0) h = '';     // (no list where every word is common)
      pane.innerHTML = h;
      // (only the vocabulary asked for, and it in the Greek: no panel under the passage)
      if (!h && !full && !parts.notes) { tools.remove(); node.classList.remove('auto'); return; }
      if (!parts.notes) return;
      // the commentators' notes, as the Bible's NET notes: on each line of the passage, under the words
      var byComm = {};
      lines.forEach(function (ln) {
        (d.n[ln[0]] || []).forEach(function (x) { (byComm[x[0]] = byComm[x[0]] || []).push([ln[0], paras(x[1])]); });
      });
      var cs = Object.keys(byComm).map(Number).sort(function (a, z) { return a - z; });
      if (!cs.length) { if (!h) { tools.remove(); node.classList.remove('auto'); } return; }
      if (h) pane.appendChild(el('h3', 'psec', 'Commentary'));
      var pick = el('div', 'cpick'), cbody = el('div', 'cbody');
      var start = Math.max(0, cs.map(function (i) { return w.comm[i][0]; }).indexOf(commPick));
      cs.forEach(function (ci, i) {
        var cm = w.comm[ci];
        var btn = el('button', null, esc(cm[0]));
        btn.type = 'button'; btn.title = cm[1];
        btn.addEventListener('click', function (e) {
          if (e.isTrusted) commPick = cm[0];
          pick.querySelectorAll('button').forEach(function (y) { y.setAttribute('aria-pressed', 'false'); });
          btn.setAttribute('aria-pressed', 'true');
          cbody.innerHTML = byComm[ci].map(function (n) { return '<div class="cline"><span class="nn">' + esc(n[0]) + '</span>' + n[1] + '</div>'; }).join('')
            + '<p class="src">' + esc(cm[1]) + '.</p>';
        });
        pick.appendChild(btn);
        if (i === start) btn.click();
      });
      pane.appendChild(pick); pane.appendChild(cbody);
    }).catch(function (err) { console.error('study panel', err); pane.innerHTML = '<p class="wait">Could not be loaded.</p>'; });
  }
  /* the vocabulary, as the page facing the Greek in Steadman's commentaries: every word of the passage not on the core
     list, once, in alphabetical order, "headword, endings: meaning, how often in the poem" */
  function bareKey(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function byGreek(a, z) { var l = LATIN ? 'la' : ARABIC ? 'ar' : PALI || SKT ? 'en' : 'el'; return bareKey(a.h).localeCompare(bareKey(z.h), l) || a.h.localeCompare(z.h, l); }
  function vocEntry(id, e, n) {
    return '<p><button type="button" class="vh" lang="' + LANG + '" data-w="' + id + '">' + esc(e.h) + '</button>'
      + (e.g ? ', <span lang="' + LANG + '">' + esc(e.g) + '</span>' : '')
      + (e.v ? ': ' + esc(e.v) : isName(e.h) ? ': a name' : '') + ', ' + n + '</p>';
  }
  /* verse: the vocabulary of every VOC_LINES lines, straight after them in the Greek, so that a reader learns a few
     words at a time; prose (Plato's sections), one list */
  var VOC_LINES = 5;
  function vocGroups(lines) {
    if (PROSE || PALI) return [lines];
    var out = [];
    for (var s = 0; s < lines.length; s += VOC_LINES) out.push(lines.slice(s, s + VOC_LINES));
    return out;
  }
  function vocList(g, L, seen, common) {
    var list = [];              // (a word in the list of the lines it first comes in)
    g.forEach(function (ln) {
      ln[1].forEach(function (x) {
        var e = x[1] != null ? L[x[1]] : null;
        if (!e || seen[x[1]] || common(e)) return;
        seen[x[1]] = 1;
        list.push({ id: x[1], h: e.h, e: e });
      });
    });
    return list.sort(byGreek);
  }
  function vocSlots(lines, slots, L, wi, common) {
    var seen = {};
    vocGroups(lines).forEach(function (g, i) {
      var list = vocList(g, L, seen, common);
      if (slots[i] && list.length) slots[i].innerHTML = '<span class="voc">' + list.map(function (x) { return vocEntry(x.id, x.e, cnt(x.e, wi)); }).join('') + '</span>';
    });
  }
  function vocab(lines, L, wi, common) {
    var seen = {}, groups = vocGroups(lines), h = '<h3 class="psec">Vocabulary</h3>';
    groups.forEach(function (g) {
      var list = vocList(g, L, seen, common);
      if (groups.length > 1) h += '<p class="vrange">Lines ' + esc(g[0][0]) + '–' + esc(g[g.length - 1][0]) + '</p>';
      h += list.length ? '<div class="voc">' + list.map(function (x) { return vocEntry(x.id, x.e, cnt(x.e, wi)); }).join('') + '</div>'
        : '<p class="src">' + (groups.length > 1 ? 'Every word in these lines is a common one or listed above.' : 'Every word here is a common one.') + '</p>';
    });
    return h;
  }
  function paras(ps) { return ps.map(function (p) { return '<p>' + p + '</p>'; }).join(''); }
  function toggleFull(node) {
    showPanel(node, node.classList.contains('open') ? false : true);
    history.replaceState(null, '', '#' + encodeURIComponent(refText(cur.w, cur.b, node.classList.contains('open') ? node.dataset.l : null)));
  }

  // ── a word tapped: what it means, its parsing, and where it stands in its sentence ──
  /* the treebank's relations, as a reader would say them; the word they name is the one this word goes with */
  var REL = {
    SBJ: 'Subject of', OBJ: 'Object of', ATR: 'Goes with', ADV: 'Modifies', PNOM: 'Predicate with', OCOMP: 'Complement of the object of',
    ATV: 'Goes with', AtvV: 'Goes with', AuxP: 'Preposition, with', AuxC: 'Conjunction: its clause goes with', AuxY: 'Particle, with',
    AuxZ: 'Particle, with', AuxV: 'Goes with', ExD: 'Outside the clause, with'
  };
  function isCoord(c) { return /^(COORD|APOS)/.test(c[6] || ''); }
  /* the words a word goes with: what it depends on, or, where it depends on a καί, each of the words the καί joins */
  function governors(me) {
    var h = me.c[5], g = h && cur.idx[h];
    if (!g) return [];
    if (isCoord(g.c)) return (cur.grp[g.c[7]] || []).filter(function (k) { return k !== h && !isCoord(cur.idx[k].c); });
    return [h];
  }
  function dependents(me) {
    var k = me.c[4], out = (cur.deps[k] || []).slice();
    if (me.c[7] && !isCoord(me.c)) {      // one of the words a καί joins: what depends on the καί depends on it too
      (cur.grp[me.c[7]] || []).forEach(function (j) {
        if (isCoord(cur.idx[j].c)) (cur.deps[j] || []).forEach(function (x) { if (cur.idx[x].c[7] !== me.c[7]) out.push(x); });
      });
    }
    return out;
  }
  function wordOf(k) { var i = cur.idx[k]; return i ? i.c[0].replace(/^[(\[«‘“]+|[,.;:·!?»’”)\]]+$/g, '') : ''; }
  function tagsOf(k) { return document.querySelectorAll('#chapter .tag[data-k="' + k + '"]'); }
  function hilite(btn) {
    var me = cur.idx[+btn.dataset.k];
    btn.classList.add('hi-me');
    if (!me) return;
    var mark = function (ks, cls) { ks.forEach(function (k) { tagsOf(k).forEach(function (t) { if (t !== btn) t.classList.add(cls); }); }); };
    if (isCoord(me.c)) mark((cur.grp[me.c[7]] || []), 'hi-co');
    else if (me.c[7]) mark((cur.grp[me.c[7]] || []).filter(function (k) { return !isCoord(cur.idx[k].c); }), 'hi-co');
    mark(dependents(me), 'hi-dep');
    mark(governors(me), 'hi-gov');
  }
  function unhilite() {
    document.querySelectorAll('#chapter .hi-me, #chapter .hi-gov, #chapter .hi-dep, #chapter .hi-co').forEach(function (t) {
      t.classList.remove('hi-me', 'hi-gov', 'hi-dep', 'hi-co');
    });
  }
  function relLine(me) {
    if (!me) return '';
    var c = me.c, rel = (c[6] || '').replace('~', ''), gs = governors(me);
    // (each a button: tapped, it is as the word in the text tapped)
    var names = function (ks) { return ks.map(function (k) { return '<button type="button" class="hg" lang="' + LANG + '" data-hk="' + k + '">' + esc(wordOf(k)) + '</button>'; }).join(', '); };
    if (isCoord(c)) {
      var joined = (cur.grp[c[7]] || []).filter(function (k) { return k !== c[4]; });
      return joined.length ? (rel === 'APOS' ? 'Sets side by side ' : 'Joins ') + names(joined) : '';
    }
    if (rel === 'PRED') return 'The main verb' + (c[7] ? ', one of the verbs joined by ' + names((cur.grp[c[7]] || []).filter(function (k) { return isCoord(cur.idx[k].c); })) : '');
    if (c[6] && c[6].slice(-1) === '~') return gs.length ? 'In apposition, with ' + names(gs) : 'In apposition';
    if (rel === 'ExD' && c[2] && c[2][7] === 'v') return 'Addressed: the vocative';
    var say = REL[rel];
    if (!say || !gs.length) return '';
    return say + ' ' + names(gs);
  }
  var pop = null, popFor = null;
  function closePop() {
    if (pop) pop.remove();
    pop = null; popFor = null;
    unhilite();
  }
  function placePop(btn) {
    var r = btn.getBoundingClientRect(), pw = pop.offsetWidth;
    var left = Math.min(Math.max(r.left + window.scrollX, window.scrollX + 8), window.scrollX + document.documentElement.clientWidth - pw - 8);
    var top = r.bottom + window.scrollY + 6;
    if (r.bottom + pop.offsetHeight + 12 > window.innerHeight && r.top - pop.offsetHeight - 6 > 0) top = r.top + window.scrollY - pop.offsetHeight - 6;
    pop.style.left = left + 'px'; pop.style.top = top + 'px';
  }
  /* the first tap: a card under the word (its meaning, parsing, how often, its place in the sentence); the second tap on
     the same word, or Full entry: the dictionary in the sidebar */
  function wordPop(btn) {
    var id = +btn.dataset.i, form = btn.textContent;
    var me = cur.idx[+btn.dataset.k], tag = me ? me.c[2] : '';
    if (popFor === btn) { closePop(); entry(id, form, tag); return; }
    closePop();
    popFor = btn;
    hilite(btn);
    pop = el('div', 'pop');
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', form);
    pop.innerHTML = '<p class="wait">Loading…</p>';
    document.body.appendChild(pop);
    placePop(btn);
    var w = cur.w, wi = WORKS.indexOf(w), line = btn.dataset.l, x = +btn.dataset.x;
    lex(id).then(function (e) {
      if (popFor !== btn) return;
      e = e || {};
      var h = '<div class="ph"><span class="pf" lang="' + LANG + '">' + esc(form) + '</span>' + (tag ? ' <span class="pp">' + esc(parseLong(tag)) + '</span>' : '')
        + '<button type="button" class="px" aria-label="Close">×</button></div>';
      h += '<p class="pm"><b lang="' + LANG + '">' + esc(e.h || form) + '</b>' + (ARABIC && e.h ? ' <i>' + esc(arTranslit(e.h)) + '</i>' : '')
        + (e.ipa ? ' <span class="pipa" title="IPA, the restored classical pronunciation">/' + esc(e.ipa) + '/</span>' : '') + (e.g ? ', <span lang="' + LANG + '">' + esc(e.g) + '</span>' : '')
        + (e.v ? ': ' + esc(e.v) : isName(e.h || '') ? ': a name' : '') + '</p>';
      if (ARABIC && (e.r || (me && me.c[8]))) h += '<p class="prel">' + (me && me.c[8] ? 'With ' + esc(me.c[8]) : '') + (e.r ? (me && me.c[8] ? '. ' : '') + 'Root <span lang="ar">' + esc(e.r) + '</span>' + (e.g ? ', ' + esc(e.g) : '') : '') + '</p>';
      var rl = relLine(me);
      if (rl) h += '<p class="prel">' + rl + '</p>';
      var times = function (k) { return k.toLocaleString('en') + (k === 1 ? ' time' : ' times'); };
      if (PALI && me && me.c[8]) h += '<p class="prel">' + esc(me.c[8]) + '</p>';
      if (PALI && e.t) h += '<p class="pn">' + times(e.t) + ' in these texts' + (e.t >= opt.core ? ', one of their common words' : '') + '</p>';
      else if (ARABIC && e.t) h += '<p class="pn">' + times(e.t) + ' in the Quran' + (e.t >= opt.core ? ', one of its common words' : '') + '</p>';
      else if (e.n && ALL) h += '<p class="pn">' + times(cnt(e, wi)) + ' in ' + AUTHOR + ', ' + inWork(e, wi).toLocaleString('en') + ' in the ' + esc(w.name)
        + (cnt(e, wi) >= opt.core ? '; one of his common words' : '') + '</p>';
      else if (e.n) h += '<p class="pn">' + times(e.n[wi]) + ' in the ' + esc(w.name)
        + (e.n[wi] >= opt.core ? ', one of its common words' : '') + '</p>';
      var notes = ((cur.data.m || {})[line] || []).filter(function (m) { return m[0] === x; });
      var by = [];
      notes.forEach(function (m) { var nm = w.comm[m[1]][0]; if (by.indexOf(nm) < 0) by.push(nm); });
      h += '<p class="pa"><button type="button" class="pfull" data-w="' + id + '" data-f="' + esc(form) + '" data-p="' + esc(tag || '') + '">Full entry</button>'
        + (by.length ? ' <button type="button" class="pnote" data-nl="' + esc(line) + '" data-nx="' + x + '">Notes: ' + esc(by.join(', ')) + '</button>' : '') + '</p>';
      pop.innerHTML = h;
      placePop(btn);
    }).catch(function () { if (pop) pop.innerHTML = '<p class="wait">Could not be loaded.</p>'; });
  }

  /* the commentators' notes on a line in the sidebar: all of them, or those on one of its words */
  function noteSheet(line, x, push) {
    var w = cur.w, b = cur.b, d = cur.data, body = openSheet(['notes', line, x], push);
    // (Plato's notes are on a section, under its first unit: a word's mark names that unit, its 4th place)
    var under = line, want = null;
    if (x != null) {
      want = {};
      ((d.m || {})[line] || []).forEach(function (m) { if (m[0] === x) { want[m[1] + ':' + m[2]] = 1; if (m[3]) under = m[3]; } });
    }
    var all = d.n[under] || [];
    var cells = (d.g.filter(function (g) { return g[0] === line; })[0] || [null, []])[1];
    var h = '<p class="num">' + esc(shortRef(w, b, line)) + (x != null && cells[x] ? ' · <span lang="' + LANG + '">' + esc(cells[x][0]) + '</span>' : '') + '</p>'
      + '<h2>' + (x != null ? 'The notes on this word' : PROSE ? 'The notes on this section' : 'The notes on this line') + '</h2>'
      + '<p class="pv" lang="' + LANG + '">' + joinUp(cells, function (c, i) { return i === x ? '<b>' + esc(c[0].replace(JOIN, '')) + '</b>' : esc(c[0].replace(JOIN, '')); }) + '</p>';
    all.forEach(function (n) {
      var ps = n[1].filter(function (p, pi) { return !want || want[n[0] + ':' + pi]; });
      if (!ps.length) return;
      h += '<h3>' + esc(w.comm[n[0]][0]) + '</h3><div class="cbody">' + paras(ps) + '</div><p class="src">' + esc(w.comm[n[0]][1]) + '.</p>';
    });
    if (x != null) h += '<p><button type="button" class="more" data-nl="' + esc(under) + '">All the notes on ' + (PROSE ? '' : 'line ') + esc(secOf(under)) + '</button></p>';
    body.innerHTML = h;
    body.scrollTop = 0;
  }
  /* a word's gloss where Murray's word by word isn't to hand (the Odyssey): the dictionary's first sense, its first words,
     as short as the Bible's glosses */
  function gloss(s, head) {
    var g = s.split(/;\s*/)[0].replace(/^(As (?:fem|masc|neut)\.? pl\.?|Of persons|Of things)[,:]?\s*/i, '');
    var w = g.split(/,\s*/);
    g = w[0] + (w[1] && (w[0] + w[1]).length < 22 ? ', ' + w[1] : '');
    if (g.length > 30) g = g.slice(0, 28).replace(/\s+\S*$/, '') + '…';
    return isName(head || '') ? g : g.charAt(0).toLowerCase() + g.slice(1);
  }

  /* what the options put under every passage: each passage's as it nears the screen */
  var watcher = null;
  function openAll(body) {
    if (watcher) { watcher.disconnect(); watcher = null; }
    if (!anyPart(autoParts())) return;
    var verses = body.querySelectorAll('.verse');
    var one = function (n) { if (!n.classList.contains('open')) showPanel(n, false); };
    if (!('IntersectionObserver' in window)) { verses.forEach(one); return; }
    watcher = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { watcher.unobserve(e.target); one(e.target); } });
    }, { rootMargin: '900px 0px' });
    verses.forEach(function (n) { watcher.observe(n); });
  }

  /* where the reader is, kept in the browser for the Continue link: saved only once the reader has scrolled */
  var moved = false, placeT = null;
  ['wheel', 'touchmove', 'keydown'].forEach(function (ev) { window.addEventListener(ev, function () { moved = true; }, { passive: true }); });
  window.addEventListener('scroll', function () {
    if (!moved || placeT) return;
    placeT = setTimeout(function () {
      placeT = null;
      var v = verseAtTop();
      if (!v || !cur.w) return;
      try { localStorage.setItem(COL + '-place', JSON.stringify({ w: cur.w.slug, b: cur.b, l: v.dataset.l })); } catch (e) {}
    }, 600);
  }, { passive: true });

  // ── the sidebar: a word's entry, with Back ────────────────────────────────
  var stack = [];
  function openSheet(key, push) {
    var sheet = $('sheet');
    if (push !== false) stack.push(key);
    sheet.hidden = false;
    document.body.classList.add('sheet-open');
    sheet.querySelector('.back').hidden = stack.length < 2;
    var body = sheet.querySelector('.sbody');
    body.innerHTML = '<p class="wait">Loading…</p>';
    return body;
  }
  function closeSheet() {
    $('sheet').hidden = true; stack = [];
    document.body.classList.remove('sheet-open');
  }
  function entry(id, form, tag, push) {
    var body = openSheet([id, form, tag], push);
    Promise.all([lex(id), get('conc/' + Math.floor(id / BUCKET) + '.json')]).then(function (r) {
      var e = r[0] || {}, refs = r[1][id] || [];
      if (ARABIC && e.ri != null) return get('lane/' + Math.floor(e.ri / 50) + '.json').then(function (ld) { e.lane = ld[e.ri]; return [e, refs]; });
      return [e, refs];
    }).then(function (r) {
      var e = r[0], refs = r[1];
      if (PROSE) {                     // (a word twice in a speech: the speech once)
        var seen = {}, u = [];
        for (var j = 0; j < refs.length; j += 3) {
          var key = refs[j] + ' ' + refs[j + 1] + ' ' + refs[j + 2];
          if (!seen[key]) { seen[key] = 1; u.push(refs[j], refs[j + 1], refs[j + 2]); }
        }
        refs = u;
      }
      var h = '';
      if (form && (tag || form !== e.h)) h += '<p class="num"><span lang="' + LANG + '">' + esc(form) + '</span>' + (tag ? ' · ' + esc(parseLong(tag)) : '') + '</p>';
      h += '<h2 lang="' + LANG + '">' + esc((SKT && e.hd) || e.h || '') + '</h2>';
      if (SKT && e.h) h += '<p class="tl"><i>' + esc(e.h) + '</i>' + (e.g ? ' · ' + esc(e.g) : '') + '</p>';
      else if (e.h && !PALI) h += '<p class="tl">' + (LATIN ? '' : '<i>' + esc(translit(e.h)) + '</i>') + (e.ipa ? ' <span class="ipa" title="IPA, the restored classical pronunciation with its pitch accent">/' + esc(e.ipa) + '/</span>' : '') + '</p>';
      if (e.s) h += '<p>' + (e.sx || esc(e.s)) + '</p>';   // sx: the same, its cross-references buttons (.xr)
      else if (!e.ls) h += '<p class="none">' + (isName(e.h || '') ? 'A name. ' : '') + 'None of the dictionaries here has this word.</p>';
      if (e.c) h += '<details class="ls" open><summary>Cunliffe, A Lexicon of the Homeric Dialect</summary><div class="hx">' + e.c + '</div></details>';
      if (e.a) h += '<details class="ls"' + (e.c ? '' : ' open') + '><summary>Autenrieth, A Homeric Dictionary</summary><div class="hx">' + e.a + '</div></details>';
      if (e.l) h += '<details class="ls" open><summary>Middle Liddell, An Intermediate Greek-English Lexicon</summary><div class="hx">' + e.l + '</div></details>';
      if (e.ls) h += '<details class="ls" open><summary>Lewis and Short, A Latin Dictionary</summary><div class="hx lsx">' + e.ls + '</div></details>';
      if (SKT) {
        if (e.mw) h += '<details class="ls" open><summary>Monier-Williams, A Sanskrit-English Dictionary</summary><div class="hx mw">' + e.mw + '</div></details>';
        else h += '<p class="none">Monier-Williams has no headword spelt so.</p>';
      } else if (PALI) {
        if (e.d) h += '<div class="hx dpd">' + e.d + '</div>';
        h += '<p class="deriv"><a href="https://www.dpdict.net/?q=' + encodeURIComponent(e.h || form) + '" target="_blank" rel="noopener">The Digital Pāḷi Dictionary’s entry</a></p>';
      } else if (ARABIC) {
        if (e.r) h += '<p class="tl">Root <span lang="ar">' + esc(e.r) + '</span>' + (e.g ? ' · ' + esc(e.g) : '') + '</p>';
        if (e.lane) h += '<details class="ls lane"><summary>Lane, An Arabic-English Lexicon: the root <span lang="ar">' + esc(e.r) + '</span></summary><div class="hx">' + e.lane + '</div></details>';
        else if (e.r) h += '<p class="none">This root is not in Lane’s Lexicon here (his own work ended with the letter ق).</p>';
        h += '<p class="deriv"><a href="https://en.wiktionary.org/wiki/' + encodeURIComponent((e.h || form).replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '').replace(/ٱ/g, 'ا')) + '#Arabic" target="_blank" rel="noopener">Wiktionary’s entry</a></p>';
      } else h += '<p class="deriv"><a href="https://logeion.uchicago.edu/' + encodeURIComponent(LATIN ? (e.k || e.h || form).normalize('NFD').replace(/[̀-ͯ]/g, '') : e.h || form) + '" target="_blank" rel="noopener">'
        + (LATIN ? 'Lewis and Short, and more, at Logeion' : 'Liddell and Scott, and more, at Logeion') + '</a></p>';
      var count = refs.length / 3, all = (PALI || ARABIC) && e.t > count ? e.t : count;
      h += '<h3>' + all.toLocaleString('en') + (PALI ? (all === 1 ? ' use' : ' uses') + ' in these texts' + (all > count ? ' (the first ' + count.toLocaleString('en') + ' places)' : '') : ARABIC ? (count === 1 ? ' verse' : ' verses') + ' in the Quran' : SKT ? (count === 1 ? ' verse' : ' verses') + ' here' : PROSE ? (count === 1 ? ' passage' : ' passages') + ' in ' + AUTHOR : (count === 1 ? ' line' : ' lines') + ' in ' + AUTHOR)
        + '</h3><ol class="conc"></ol><button type="button" class="more" hidden></button>';
      h += SKT ? '<p class="src">Monier-Williams (1899), the Cologne Digital Sanskrit Lexicon’s edition (CC BY-NC-SA). The short meanings, the dictionary form and the parsing from the Digital Corpus of Sanskrit (Oliver Hellwig), CC BY.</p>'
        : PALI ? '<p class="src">The Digital Pāḷi Dictionary (Bodhirasa and others), CC BY-NC-SA 4.0: the headword and parsing from its table of every inflected form; where a word could be more than one, the one it counts most often in the early texts.</p>'
        : ARABIC ? '<p class="src">Meanings from English Wiktionary (CC BY-SA), where it has the word. Lane, An Arabic-English Lexicon (1863–93), the Perseus Digital Library’s edition. The dictionary form, root and parsing from the Quranic Arabic Corpus (University of Leeds), GPL.</p>'
        : LATIN ? '<p class="src">Lewis and Short (1879), the Perseus Digital Library’s edition (CC BY-SA); the short meaning from William Whitaker’s Words, where it has the word. The dictionary form and parsing from LASLA (Université de Liège), by way of LiLa (CC BY-NC-SA). The IPA is the restored classical pronunciation, its vowel lengths Lewis and Short’s; a vowel it leaves unmarked is written short.</p>'
        : PROSE ? '<p class="src">Middle Liddell (1889), the Perseus Digital Library’s edition (CC BY-SA). The dictionary form and parsing from GLAUx (Keersmaekers, CC BY-SA). The IPA is the classical pronunciation, from Wiktionary.</p>'
        : TRAGIC ? '<p class="src">Middle Liddell (1889), else Cunliffe (1924) and Autenrieth (1895, in part), the Perseus Digital Library’s editions (CC BY-SA). The dictionary form and parsing from the Ancient Greek Dependency Treebank, or GLAUx (Keersmaekers) where the play’s source line says so (CC BY-SA). The IPA is the classical pronunciation, from Wiktionary.</p>'
        : '<p class="src">Cunliffe (1924), Middle Liddell (1889) and Autenrieth (1895, in part), the Perseus Digital Library’s editions (CC BY-SA). The dictionary form and parsing from the Ancient Greek Dependency Treebank. The IPA is the classical pronunciation, from Wiktionary.</p>';
      body.innerHTML = h;
      body.scrollTop = 0;
      var ol = body.querySelector('.conc'), btn = body.querySelector('.more'), shown = 0;
      function more() {
        for (var i = shown; i < Math.min(shown + 25, count); i++) {
          (function (w, b, l) {
            var li = el('li', null, '<a class="ref" href="#' + esc(encodeURIComponent(refText(w, b, l))) + '">' + esc(shortRef(w, b, l)) + '</a> <span class="pv" lang="' + LANG + '"></span>');
            ol.appendChild(li);
            get(w.slug + '/' + b + '.json').then(function (d) {
              var ln = d.g.filter(function (x) { return x[0] === l; })[0];
              if (!ln) return;
              var cs = ln[1], a = 0, z = cs.length;
              if (PROSE) {                 // a speech: the words about the first use, as a line of verse would be
                var at = 0;
                while (at < cs.length && cs[at][1] !== id) at++;
                a = Math.max(0, at - 6); z = Math.min(cs.length, at + 7);
              }
              li.querySelector('.pv').innerHTML = (a > 0 ? '… ' : '') + joinUp(cs.slice(a, z), function (c) { return c[1] === id ? '<b>' + esc(c[0].replace(JOIN, '')) + '</b>' : esc(c[0].replace(JOIN, '')); }) + (z < cs.length ? ' …' : '');
            });
          })(WORKS[refs[i * 3]], refs[i * 3 + 1], refs[i * 3 + 2]);
        }
        shown = Math.min(shown + 25, count);
        btn.hidden = shown >= count;
        btn.textContent = 'Show more (' + (count - shown) + ')';
      }
      btn.addEventListener('click', more);
      more();
    }).catch(function () { body.innerHTML = '<p class="wait">Could not be loaded.</p>'; });
  }
  (function () {
    var root = document.documentElement, w = null;
    try { w = +localStorage.getItem('hexapla-sheet-w'); } catch (e) {}
    if (w) root.style.setProperty('--sheet-w', w + 'px');
    var grip = el('div', 'grip');
    grip.setAttribute('aria-hidden', 'true');
    $('sheet').appendChild(grip);
    grip.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      grip.setPointerCapture(e.pointerId);
      document.body.classList.add('sheet-drag');
      function move(ev) {
        w = Math.round(Math.min(Math.max(window.innerWidth - ev.clientX, 260), window.innerWidth * 0.75));
        root.style.setProperty('--sheet-w', w + 'px');
      }
      function up() {
        grip.removeEventListener('pointermove', move);
        grip.removeEventListener('pointerup', up);
        document.body.classList.remove('sheet-drag');
        try { localStorage.setItem('hexapla-sheet-w', w); } catch (e) {}
      }
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', up);
    });
  })();

  // ── wiring ────────────────────────────────────────────────────────────────
  /* with a mouse: resting on a word shows its card, a click opens its entry in the sidebar; on a touch screen the first
     tap shows the card and the second opens the entry (wordPop) */
  var lastPointer = '', hovT = null, leaveT = null;
  document.addEventListener('pointerdown', function (e) { lastPointer = e.pointerType; }, true);
  var hoverWord = function (e) { return e.pointerType === 'mouse' && e.target.closest && e.target.closest('#chapter .tag[data-i]'); };
  document.addEventListener('pointerover', function (e) {
    if (e.pointerType !== 'mouse') return;
    if (pop && pop.contains(e.target)) { clearTimeout(leaveT); return; }
    var g = hoverWord(e);
    if (!g) return;
    clearTimeout(leaveT); clearTimeout(hovT);
    if (popFor === g) return;
    hovT = setTimeout(function () { if (popFor !== g) wordPop(g); }, 180);
  });
  document.addEventListener('pointerout', function (e) {
    if (e.pointerType !== 'mouse') return;
    var g = hoverWord(e), inPop = pop && pop.contains(e.target), to = e.relatedTarget;
    if (!g && !inPop) return;
    if (to && ((g && g.contains(to)) || (pop && pop.contains(to)))) return;
    clearTimeout(hovT);
    // (a moment to cross from the word to its card)
    leaveT = setTimeout(function () { if (pop && !pop.matches(':hover') && !(popFor && popFor.matches(':hover'))) closePop(); }, 300);
  });
  document.addEventListener('click', function (e) {
    var g = e.target.closest('#chapter .tag[data-i]');
    if (g && lastPointer === 'mouse') {
      e.preventDefault(); clearTimeout(hovT); closePop();
      var me = cur.idx[+g.dataset.k];
      entry(+g.dataset.i, g.textContent, me ? me.c[2] : '');
      return;
    }
    if (g) { e.preventDefault(); wordPop(g); return; }
    if (pop && e.target.closest('.pop .px')) { closePop(); return; }
    var hg = pop && e.target.closest('.pop .hg[data-hk]');
    if (hg) {
      var tw = document.querySelector('#chapter .tag[data-i][data-k="' + hg.dataset.hk + '"]');
      if (tw) {
        var r = tw.getBoundingClientRect();
        if (r.top < barHeight() || r.bottom > window.innerHeight) tw.scrollIntoView({ block: 'center' });
        wordPop(tw);
      }
      return;
    }
    var nl = e.target.closest('[data-nl]');
    if (nl) { e.preventDefault(); closePop(); noteSheet(nl.dataset.nl, nl.dataset.nx != null ? +nl.dataset.nx : null); return; }
    var t = e.target.closest('[data-w]');
    if (t) { e.preventDefault(); closePop(); entry(+t.dataset.w, t.dataset.f || t.textContent, t.dataset.p); return; }
    if (pop && !pop.contains(e.target)) closePop();
    var r = e.target.closest('a.ref, .cnav a');
    if (r && $('sheet').contains(r)) closeSheet();
    var st = e.target.closest('button.study, a.vn');
    if (st && !$('sheet').contains(st)) {
      e.preventDefault();
      toggleFull(st.closest('.verse'));
    }
  });
  // (the arrow keys turn the book; a picker lets go of them once a work or book is chosen)
  document.addEventListener('change', function (e) { if (e.target.matches('.sbar select')) e.target.blur(); });
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target.closest('input, select, textarea, [contenteditable]')) return;
    var a = e.key === 'ArrowRight' ? document.querySelector('.cnav a.next') : e.key === 'ArrowLeft' ? document.querySelector('.cnav a.prev') : null;
    if (a) { e.preventDefault(); location.hash = a.getAttribute('href').slice(1); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (pop) closePop();
    else if (!$('sheet').hidden) closeSheet();
  });
  window.addEventListener('resize', function () { barHeight(); if (pop && popFor) placePop(popFor); });

  get('works.json').then(function (ws) {
    WORKS = ws;
    WORKS.forEach(function (w) { BY[w.slug] = w; });
    fillPickers();
    var sheet = $('sheet');
    sheet.querySelector('.x').addEventListener('click', closeSheet);
    sheet.querySelector('.back').addEventListener('click', function () { stack.pop(); var k = stack[stack.length - 1]; if (k[0] === 'notes') noteSheet(k[1], k[2], false); else entry(k[0], k[1], k[2], false); });
    $('s-go').addEventListener('submit', function (e) {
      e.preventDefault();
      var r = parseRef($('s-ref').value);
      if (!r) { $('s-ref').setCustomValidity('Try a reference such as ' + $('s-ref').placeholder + '.'); $('s-ref').reportValidity(); return; }
      $('s-ref').value = '';
      go(r.w, Math.min(r.b, partCount(r.w)), r.l);
    });
    $('s-ref').addEventListener('input', function () { this.setCustomValidity(''); });
    var ob = $('opts'), rb = $('rbar');
    function changed(e) {
      var i = e.target, d = i.dataset;
      if (d.o) opt[d.o] = i.checked;
      else if ('core' in d) opt.core = +i.value;
      else return;
      saveOpts();
      rerender();
    }
    ob.addEventListener('input', function (e) {         // the text-size slider works as it is dragged
      var i = e.target;
      if (!('zoom' in i.dataset)) return;
      opt.size = +i.value; i.nextElementSibling.value = opt.size + '×';
      saveOpts(); applySize(); barHeight();
    });
    ob.addEventListener('change', changed);
    rb.addEventListener('change', changed);
    rb.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mode]');
      if (!b) return;
      MODES.forEach(function (m) { if (m[0] === b.dataset.mode) for (var k in m[2]) opt[k] = m[2][k]; });
      saveOpts();
      rerender();
    });
    ob.querySelector('.oreset').addEventListener('click', function () { setOpts(); saveOpts(); applySize(); barHeight(); rerender(); });
    syncOpts();
    barHeight();
    window.addEventListener('hashchange', route);
    route();
  });
})();
