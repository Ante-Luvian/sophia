/* sophia.antepub.org/hexapla/homer/: the Iliad and Odyssey in Greek with Murray's English beside them; every word opens
   its dictionary entry and parsing, and each line's study panel has it word by word with the old commentaries' notes.
   Everything is read from static files under /hexapla/homer/data/ (made by make_homer.py). */
(function () {
  'use strict';
  var D = '/hexapla/homer/data/';
  var cache = {};
  function get(path) {
    if (!cache[path]) {
      cache[path] = fetch(D + path).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      });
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

  var WORKS = [], BY = {};
  var cur = { w: null, b: 1, data: null };
  // wbw, voc, notes: what the study panel shows; core: how often a word is used in the poem to count as common (left out
  // of the vocabulary, and of the word by word with rare), as the core list at the front of Steadman's commentaries
  var DEF = { en: true, tagged: true, all: true, size: 'm', wbw: true, voc: false, notes: true, core: 50, rare: false };
  var opt = {};
  function setOpts(o) { for (var k in DEF) opt[k] = (o && k in o) ? o[k] : DEF[k]; }
  // the options every Hexapla reader has (every study panel open, tappable words, text size) are the Bible's too,
  // kept with its own (hexapla-opts); Murray beside the Greek is Homer's alone
  var SHARED = ['all', 'tagged', 'size'];
  function stored(key) { try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (e) { return {}; } }
  (function () {
    var o = stored('homer-opts'), h = stored('hexapla-opts');
    delete o.all;                            // (every panel open is the default; only the Bible's newer options can turn it off)
    if (!(h.v >= 2)) delete h.all;
    SHARED.forEach(function (k) { if (k in h) o[k] = h[k]; });
    setOpts(o);
  })();
  function saveOpts() {
    try {
      localStorage.setItem('homer-opts', JSON.stringify(opt));
      var h = stored('hexapla-opts');
      SHARED.forEach(function (k) { h[k] = opt[k]; });
      h.v = 2;
      localStorage.setItem('hexapla-opts', JSON.stringify(h));
    } catch (e) {}
  }
  var SIZES = { s: 0.88, m: 1, l: 1.15, xl: 1.3 };
  function applySize() { document.documentElement.style.setProperty('--hx-zoom', SIZES[opt.size] || 1); }
  applySize();
  var GREEK_NUM = ' ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ';

  // ── the treebank's parsing (9 places: part of speech, person, number, tense, mood, voice, gender, case, degree) ──
  var P = {
    pos: { n: 'noun', v: 'verb', a: 'adjective', d: 'adverb', l: 'article', g: 'particle', c: 'conjunction', r: 'preposition',
      p: 'pronoun', m: 'numeral', i: 'interjection', e: 'exclamation' },
    per: { 1: '1st', 2: '2nd', 3: '3rd' },
    num: { s: 'singular', p: 'plural', d: 'dual' },
    ten: { p: 'present', i: 'imperfect', r: 'perfect', l: 'pluperfect', t: 'future perfect', f: 'future', a: 'aorist' },
    mood: { i: 'indicative', s: 'subjunctive', o: 'optative', n: 'infinitive', m: 'imperative', p: 'participle' },
    voice: { a: 'active', p: 'passive', m: 'middle', e: 'middle or passive' },
    gen: { m: 'masculine', f: 'feminine', n: 'neuter', c: 'masculine or feminine' },
    cas: { n: 'nominative', g: 'genitive', d: 'dative', a: 'accusative', v: 'vocative', l: 'locative' },
    deg: { c: 'comparative', s: 'superlative' }
  };
  var SHORT = {
    singular: 'sg.', plural: 'pl.', dual: 'du.', present: 'pres.', imperfect: 'impf.', perfect: 'perf.', pluperfect: 'plupf.',
    'future perfect': 'fut. perf.', future: 'fut.', aorist: 'aor.', indicative: 'ind.', subjunctive: 'subj.', optative: 'opt.',
    infinitive: 'inf.', imperative: 'imper.', participle: 'part.', active: 'act.', passive: 'pass.', middle: 'mid.',
    'middle or passive': 'mid./pass.', masculine: 'masc.', feminine: 'fem.', neuter: 'neut.', 'masculine or feminine': 'm./f.',
    nominative: 'nom.', genitive: 'gen.', dative: 'dat.', accusative: 'acc.', vocative: 'voc.', locative: 'loc.',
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
      if (t[4] === 'p') out.push(c('gen', 6), c('cas', 7));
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
    var k = s.toLowerCase().replace(/[\s.]+/g, '');
    if (!k) return null;
    for (var i = 0; i < WORKS.length; i++) {
      var w = WORKS[i];
      if (w.name.toLowerCase().indexOf(k) === 0 || w.short.toLowerCase().replace('.', '') === k || w.slug.indexOf(k) === 0) return w;
    }
    return null;
  }
  function parseRef(s) {
    var m = String(s).trim().match(/^(.*?)\s*(\d+)(?:\s*[.:,]\s*(\d+\w?))?\s*$/);
    var w = m ? findWork(m[1] || (cur.w ? cur.w.name : '')) : findWork(s);
    if (!w) return null;
    return { w: w, b: m ? +m[2] : 1, l: m && m[3] ? m[3] : null };
  }
  function refText(w, b, l) { return w.name + ' ' + b + (l ? '.' + l : ''); }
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
    var r = (h && parseRef(h)) || { w: WORKS[0], b: 1, l: null };
    var b = Math.min(Math.max(r.b, 1), r.w.books);
    var same = cur.w === r.w && cur.b === b;
    cur.w = r.w; cur.b = b;
    $('s-work').value = r.w.slug;
    var bs = $('s-book');
    if (bs.dataset.w !== r.w.slug) {
      bs.innerHTML = '';
      for (var i = 1; i <= r.w.books; i++) { var o = el('option', null, 'Book ' + i + ' (' + GREEK_NUM[i] + ')'); o.value = i; bs.appendChild(o); }
      bs.dataset.w = r.w.slug;
    }
    bs.value = b;
    document.title = refText(r.w, b) + ' | Homer | Hexapla | Soφia';
    (same ? Promise.resolve() : render()).then(function () {
      var k = r.l != null && cur.data ? chunkOf(cur.data, r.l) : null;
      if (k != null) {
        var n = document.querySelector('.verse[data-v="' + k + '"]');
        if (n) { openVerse(n, true); n.scrollIntoView({ block: 'center' }); }
      } else if (!same) {
        window.scrollTo(0, $('homer').offsetTop - 16);
      }
    });
  }
  function syncOpts() {
    var box = $('opts');
    box.querySelectorAll('[data-o]').forEach(function (i) { i.checked = !!opt[i.dataset.o]; });
    box.querySelectorAll('[data-size]').forEach(function (i) { i.checked = opt.size === i.value; });
    var cs = box.querySelector('[data-core]');
    if (cs) cs.value = String(opt.core);
  }

  function lineHtml(cells) {
    return cells.map(function (c) {
      var t = esc(c[0]);
      if (!opt.tagged || c[1] == null) return t;
      var m = t.match(/^([(\[«‘“]*)(.*?)([)\],.;:·!?»’”]*)$/);
      return m[1] + '<button type="button" class="tag" data-w="' + c[1] + '" data-p="' + esc(c[2] || '') + '">' + m[2] + '</button>' + m[3];
    }).join(' ');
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
    var n = parseInt(line, 10);
    for (var i = 0; i < d.c.length; i++) if (parseInt(d.c[i][1], 10) <= n && n <= parseInt(d.c[i][2], 10)) return d.c[i][0];
    return null;
  }
  function render() {
    var w = cur.w, b = cur.b, box = $('chapter');
    box.innerHTML = '<p class="wait">Loading…</p>';
    syncOpts();
    return get(w.slug + '/' + b + '.json').then(function (d) {
      cur.data = d;
      var en = {};
      d.e.forEach(function (e) { en[e[0]] = e[1]; });
      box.innerHTML = '';
      var head = el('div', 'chead');
      head.innerHTML = '<p class="work">Homer <span>' + esc(w.name) + '</span></p><h1>Book <span>' + b + '</span></h1>';
      box.appendChild(head);
      var body = el('div', 'verses' + (opt.en ? ' par' : ''));
      document.body.classList.toggle('side', !!opt.en);
      if (opt.en) {
        body.style.setProperty('--cols', 2);
        body.appendChild(el('div', 'phead', '<span>English (Murray)</span><span>Greek</span>'));
      }
      d.c.forEach(function (c) {
        var v = el('div', 'verse');
        v.dataset.v = c[0];
        var lines = chunkLines(d, c);
        var greek = lines.map(function (ln) {
          return '<span class="gline"><span class="pr">' + esc(ln[0]) + '</span> ' + lineHtml(ln[1]) + '</span>';
        }).join('');
        // numbered by its first Greek line (Murray's key 1.5 is lines 6-10: the row is 6), as a Bible verse by its number
        v.dataset.l = c[1];
        var span = c[1] === c[2] ? c[1] : c[1] + '–' + c[2];
        var vn = '<a class="vn" href="#' + esc(encodeURIComponent(refText(w, b, c[1]))) + '" aria-label="Study ' + esc(w.short + ' ' + b + '.' + span) + '">' + esc(c[1]) + '</a> ';
        var study = ' <button type="button" class="study" aria-expanded="false" aria-label="Study ' + esc(w.short + ' ' + b + '.' + span) + '">Study</button>';
        if (opt.en) {
          v.innerHTML = '<div class="pk">' + vn + '<span class="vt">' + esc(en[c[0]] || '') + '</span>' + study + '</div>'
            + '<div class="pc pc-g" lang="grc" data-name="Greek">' + greek + '</div>';
        } else {
          v.innerHTML = vn + '<span class="vt" lang="grc">' + greek + '</span>' + study;
        }
        body.appendChild(v);
      });
      box.appendChild(body);
      openAll(body);
      box.appendChild(el('p', 'src', 'Greek: ' + (w.slug === 'iliad' ? 'D. B. Monro and T. W. Allen, Oxford Classical Text (1920)' : 'A. T. Murray, Loeb Classical Library (1919)')
        + '. English: A. T. Murray, Loeb Classical Library (' + (w.slug === 'iliad' ? '1924' : '1919') + '), set beside the Greek lines each of his passages translates. Each word’s dictionary form and parsing: the Ancient Greek Dependency Treebank (Perseus; Celano, Crane, Almas and others). '
        + 'Texts, commentaries and dictionaries from the Perseus Digital Library, CC BY-SA 3.0.'));
      box.appendChild(nav());
    }).catch(function () {
      box.innerHTML = '<p class="wait">This book could not be loaded. Check your connection and try again.</p>';
    });
  }
  function rerender() {
    var open = document.querySelector('.verse.open');
    var v = open && open.dataset.v;
    return render().then(function () {
      if (v) { var n = document.querySelector('.verse[data-v="' + v + '"]'); if (n) { openVerse(n, true); n.scrollIntoView({ block: 'nearest' }); } }
    });
  }
  function nav() {
    var w = cur.w, b = cur.b, i = WORKS.indexOf(w), n = el('nav', 'cnav');
    var prev = b > 1 ? [w, b - 1] : i > 0 ? [WORKS[i - 1], WORKS[i - 1].books] : null;
    var next = b < w.books ? [w, b + 1] : i < WORKS.length - 1 ? [WORKS[i + 1], 1] : null;
    var a = function (p, cls) { return '<a class="' + cls + '" href="#' + esc(encodeURIComponent(refText(p[0], p[1]))) + '">' + esc(refText(p[0], p[1])) + '</a>'; };
    n.innerHTML = (prev ? a(prev, 'prev') : '<span></span>') + '<span class="fleuron" aria-hidden="true">❧</span>' + (next ? a(next, 'next') : '<span></span>');
    return n;
  }

  // ── the dictionary ────────────────────────────────────────────────────────
  function lex(id) { return get('lex/' + Math.floor(id / BUCKET) + '.json').then(function (d) { return d[id]; }); }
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
  function translit(word) {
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
  function openVerse(node, keep) {
    var open = document.querySelector('.verse.open');
    function shut(n) {
      n.classList.remove('open');
      var o = n.querySelector('.tools'); if (o) o.remove();
      var s = n.querySelector('.study'); if (s) { s.setAttribute('aria-expanded', 'false'); s.textContent = 'Study'; }
    }
    if (open && open !== node && !opt.all) shut(open);
    if (node.classList.contains('open')) { if (!keep) shut(node); return; }
    node.classList.add('open');
    var sb = node.querySelector('.study');
    if (sb) { sb.setAttribute('aria-expanded', 'true'); sb.textContent = 'Close'; }
    var w = cur.w, b = cur.b, d = cur.data, k = node.dataset.v;
    var c = d.c.filter(function (x) { return x[0] === k; })[0];
    var lines = chunkLines(d, c);
    var tools = el('div', 'tools'), tabs = el('div', 'tabs'), pane = el('div', 'pane');
    tabs.setAttribute('role', 'tablist');
    var tab = el('button', null, 'Greek &amp; notes');
    tab.type = 'button'; tab.setAttribute('role', 'tab'); tab.setAttribute('aria-selected', 'true');
    tabs.appendChild(tab);
    var close = el('button', 'close', '×');
    close.type = 'button'; close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', function (e) { e.stopPropagation(); openVerse(node); history.replaceState(null, '', '#' + encodeURIComponent(refText(w, b))); });
    tabs.appendChild(close);
    tools.appendChild(tabs); tools.appendChild(pane);
    node.appendChild(tools);
    pane.innerHTML = '<p class="wait">Loading…</p>';
    var ids = [];
    lines.forEach(function (ln) { ln[1].forEach(function (x) { if (x[1] != null) ids.push(x[1]); }); });
    var wi = WORKS.indexOf(w);
    lexMany(ids).then(function (L) {
      var common = function (e) { return e && e.n && e.n[wi] >= opt.core; };
      var murray = false;
      var h = '';
      if (opt.wbw) h += '<div class="il">';
      if (opt.wbw) lines.forEach(function (ln) {
        ln[1].forEach(function (x) {
          var e = x[1] != null ? L[x[1]] : null;
          var word = x[0].replace(/^[(\[«‘“]+|[,.;:·!?»’”)\]]+$/g, '');
          if (opt.rare && common(e)) {      // a common word, left bare: the reader is expected to know it
            h += '<span class="w cmn"><span class="o" lang="grc">' + esc(word) + '</span></span>';
            return;
          }
          var gl = x[3];
          if (gl != null) murray = true;
          if (gl === '-') gl = '';
          else if (gl == null) gl = e && e.s ? gloss(e.s, e.h) : '';
          h += '<span class="w"' + (x[2] ? ' title="' + esc(parseLong(x[2])) + '"' : '') + '><span class="o" lang="grc">' + esc(word) + '</span>'
            + '<span class="tr">' + esc(translit(word)) + '</span>'
            + '<span class="gl">' + esc(gl) + '</span>'
            + (e ? '<button type="button" class="sn" lang="grc" data-w="' + x[1] + '" data-p="' + esc(x[2] || '') + '" data-f="' + esc(word) + '">' + esc(e.h) + '</button>' : '<span class="sn"></span>')
            + '</span>';
        });
      });
      if (opt.wbw) h += '</div><p class="src">' + (murray ? 'Glosses keyed to Murray’s translation.' : 'Glosses from Cunliffe’s Homeric lexicon.')
        + ' Tap a red word for its dictionary entry.</p>';
      if (opt.voc) h += vocab(lines, L, wi, common);
      if (!opt.wbw && !opt.voc && !opt.notes) h += '<p class="src">Choose what the study panel shows under Reading options.</p>';
      pane.innerHTML = h;
      if (!opt.notes) return;
      // the commentators' notes, as the Bible's NET notes: on each line of the passage, under the words
      var byComm = {};
      lines.forEach(function (ln) {
        (d.n[ln[0]] || []).forEach(function (x) { (byComm[x[0]] = byComm[x[0]] || []).push([ln[0], x[1]]); });
      });
      var cs = Object.keys(byComm).map(Number).sort(function (a, z) { return a - z; });
      if (!cs.length) return;
      pane.appendChild(el('h3', 'psec', 'Commentary'));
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
    }).catch(function () { pane.innerHTML = '<p class="wait">Could not be loaded.</p>'; });
  }
  /* the vocabulary, as the page facing the Greek in Steadman's commentaries: every word of the passage not on the core
     list, once, in alphabetical order, "headword, endings: meaning, how often in the poem" */
  function bareKey(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function byGreek(a, z) { return bareKey(a.h).localeCompare(bareKey(z.h), 'el') || a.h.localeCompare(z.h, 'el'); }
  function vocEntry(id, e, n) {
    return '<p><button type="button" class="vh" lang="grc" data-w="' + id + '">' + esc(e.h) + '</button>'
      + (e.g ? ', <span lang="grc">' + esc(e.g) + '</span>' : '')
      + (e.v ? ': ' + esc(e.v) : /^[Α-ΩἈ-Ὧ]/.test(e.h) ? ': a name' : '') + ', ' + n + '</p>';
  }
  function vocab(lines, L, wi, common) {
    var seen = {}, list = [];
    lines.forEach(function (ln) {
      ln[1].forEach(function (x) {
        var e = x[1] != null ? L[x[1]] : null;
        if (!e || seen[x[1]] || common(e)) return;
        seen[x[1]] = 1;
        list.push({ id: x[1], h: e.h, e: e });
      });
    });
    list.sort(byGreek);
    var name = cur.w.name;
    return '<h3 class="psec">Vocabulary</h3>'
      + (list.length ? '<div class="voc">' + list.map(function (x) { return vocEntry(x.id, x.e, x.e.n[wi]); }).join('') + '</div>'
        : '<p class="src">Every word here is a common one.</p>')
      + '<p class="src">The words used fewer than ' + opt.core + ' times in the ' + esc(name) + ', with how often. '
      + '<button type="button" class="corelist">The common words</button></p>';
  }
  /* the core list in the sidebar: the words used opt.core or more times, alphabetical, to learn before reading */
  function coreList(push) {
    var w = cur.w, body = openSheet(['core'], push);
    get(w.slug + '/core.json').then(function (c) {
      var list = c.filter(function (x) { return x[4] >= opt.core; })
        .map(function (x) { return { id: x[0], h: x[1], e: { h: x[1], g: x[2], v: x[3] }, n: x[4] }; }).sort(byGreek);
      body.innerHTML = '<h2>The ' + esc(w.name) + '’s common words</h2>'
        + '<p>The ' + list.length + ' words used ' + opt.core + ' or more times in the poem, with how often. '
        + 'Learn them first: the vocabulary under each passage leaves them out.</p>'
        + '<div class="voc core">' + list.map(function (x) { return vocEntry(x.id, x.e, x.n); }).join('') + '</div>'
        + '<p class="src">Counted from the Ancient Greek Dependency Treebank. Meanings from Autenrieth, Cunliffe and Middle Liddell.</p>';
      body.scrollTop = 0;
    }).catch(function () { body.innerHTML = '<p class="wait">Could not be loaded.</p>'; });
  }
  /* a word's gloss where Murray's word by word isn't to hand (the Odyssey): the dictionary's first sense, its first words,
     as short as the Bible's glosses */
  function gloss(s, head) {
    var g = s.split(/;\s*/)[0].replace(/^(As (?:fem|masc|neut)\.? pl\.?|Of persons|Of things)[,:]?\s*/i, '');
    var w = g.split(/,\s*/);
    g = w[0] + (w[1] && (w[0] + w[1]).length < 22 ? ', ' + w[1] : '');
    if (g.length > 30) g = g.slice(0, 28).replace(/\s+\S*$/, '') + '…';
    return /^[Α-ΩἈ-Ὧ]/.test(head || '') ? g : g.charAt(0).toLowerCase() + g.slice(1);
  }

  /* every passage's panel open (the Bible's option, shared): each opens as it nears the screen */
  var watcher = null;
  function openAll(body) {
    if (watcher) { watcher.disconnect(); watcher = null; }
    if (!opt.all) return;
    var verses = body.querySelectorAll('.verse');
    if (!('IntersectionObserver' in window)) { verses.forEach(function (n) { openVerse(n, true); }); return; }
    watcher = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { watcher.unobserve(e.target); openVerse(e.target, true); } });
    }, { rootMargin: '900px 0px' });
    verses.forEach(function (n) { watcher.observe(n); });
  }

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
      var h = '';
      if (form) h += '<p class="num"><span lang="grc">' + esc(form) + '</span>' + (tag ? ' · ' + esc(parseLong(tag)) : '') + '</p>';
      h += '<h2 lang="grc">' + esc(e.h || '') + '</h2>';
      if (e.h) h += '<p class="tl"><i>' + esc(translit(e.h)) + '</i>' + (e.ipa ? ' <span class="ipa" title="IPA, the restored classical pronunciation with its pitch accent">/' + esc(e.ipa) + '/</span>' : '') + '</p>';
      if (e.s) h += '<p>' + esc(e.s) + '</p>';
      else h += '<p class="none">' + (/^[Α-ΩἈ-Ὧ]/.test(e.h || '') ? 'A name. ' : '') + 'None of the dictionaries here has this word.</p>';
      if (e.c) h += '<details class="ls" open><summary>Cunliffe, A Lexicon of the Homeric Dialect</summary><div class="hx">' + e.c + '</div></details>';
      if (e.a) h += '<details class="ls"' + (e.c ? '' : ' open') + '><summary>Autenrieth, A Homeric Dictionary</summary><div class="hx">' + e.a + '</div></details>';
      h += '<p class="deriv"><a href="https://logeion.uchicago.edu/' + encodeURIComponent(e.h || form) + '" target="_blank" rel="noopener">Liddell and Scott, and more, at Logeion</a></p>';
      var count = refs.length / 3;
      h += '<h3>' + count + (count === 1 ? ' line' : ' lines') + ' in Homer</h3><ol class="conc"></ol><button type="button" class="more" hidden></button>';
      h += '<p class="src">Cunliffe (1924), Middle Liddell (1889) and Autenrieth (1895, in part), the Perseus Digital Library’s editions (CC BY-SA). The dictionary form and parsing from the Ancient Greek Dependency Treebank. The IPA is the classical pronunciation, from Wiktionary.</p>';
      body.innerHTML = h;
      body.scrollTop = 0;
      var ol = body.querySelector('.conc'), btn = body.querySelector('.more'), shown = 0;
      function more() {
        for (var i = shown; i < Math.min(shown + 25, count); i++) {
          (function (w, b, l) {
            var li = el('li', null, '<a class="ref" href="#' + esc(encodeURIComponent(refText(w, b, l))) + '">' + esc(w.short + ' ' + b + '.' + l) + '</a> <span class="pv" lang="grc"></span>');
            ol.appendChild(li);
            get(w.slug + '/' + b + '.json').then(function (d) {
              var ln = d.g.filter(function (x) { return x[0] === l; })[0];
              if (ln) li.querySelector('.pv').innerHTML = ln[1].map(function (c) { return c[1] === id ? '<b>' + esc(c[0]) + '</b>' : esc(c[0]); }).join(' ');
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
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-w]');
    if (t) { e.preventDefault(); entry(+t.dataset.w, t.dataset.f || t.textContent, t.dataset.p); return; }
    if (e.target.closest('button.corelist')) { coreList(); return; }
    var r = e.target.closest('a.ref, .cnav a');
    if (r && $('sheet').contains(r)) closeSheet();
    var st = e.target.closest('button.study, a.vn');
    if (st && !$('sheet').contains(st)) {
      e.preventDefault();
      var node = st.closest('.verse');
      openVerse(node);
      history.replaceState(null, '', '#' + encodeURIComponent(refText(cur.w, cur.b, node.classList.contains('open') ? node.dataset.l : null)));
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(); });

  get('works.json').then(function (ws) {
    WORKS = ws;
    WORKS.forEach(function (w) { BY[w.slug] = w; });
    fillPickers();
    var sheet = $('sheet');
    sheet.querySelector('.x').addEventListener('click', closeSheet);
    sheet.querySelector('.back').addEventListener('click', function () { stack.pop(); var k = stack[stack.length - 1]; if (k[0] === 'core') coreList(false); else entry(k[0], k[1], k[2], false); });
    $('s-go').addEventListener('submit', function (e) {
      e.preventDefault();
      var r = parseRef($('s-ref').value);
      if (!r) { $('s-ref').setCustomValidity('Try a reference such as Il. 1.1 or Odyssey 9.105.'); $('s-ref').reportValidity(); return; }
      $('s-ref').value = '';
      go(r.w, Math.min(r.b, r.w.books), r.l);
    });
    $('s-ref').addEventListener('input', function () { this.setCustomValidity(''); });
    var ob = $('opts');
    ob.addEventListener('change', function (e) {
      var i = e.target, d = i.dataset;
      if (d.o) opt[d.o] = i.checked;
      else if ('core' in d) opt.core = +i.value;
      else if ('size' in d) { opt.size = i.value; saveOpts(); applySize(); return; }
      else return;
      saveOpts();
      rerender();
    });
    ob.querySelector('.oreset').addEventListener('click', function () { setOpts(); saveOpts(); applySize(); rerender(); });
    syncOpts();
    window.addEventListener('hashchange', route);
    route();
  });
})();
