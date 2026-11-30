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
  var DEF = { en: true, tagged: true, all: true, size: 'm' };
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
      if (r.l != null) {
        var n = document.querySelector('.ln[data-l="' + r.l + '"]');
        if (n) { openLine(n, true); n.scrollIntoView({ block: 'center' }); }
      } else if (!same) {
        window.scrollTo(0, $('homer').offsetTop - 16);
      }
    });
  }
  function syncOpts() {
    var box = $('opts');
    box.querySelectorAll('[data-o]').forEach(function (i) { i.checked = !!opt[i.dataset.o]; });
    box.querySelectorAll('[data-size]').forEach(function (i) { i.checked = opt.size === i.value; });
  }

  function lineHtml(cells) {
    return cells.map(function (c) {
      var t = esc(c[0]);
      if (!opt.tagged || c[1] == null) return t;
      var m = t.match(/^([(\[«‘“]*)(.*?)([)\],.;:·!?»’”]*)$/);
      return m[1] + '<button type="button" class="tag" data-w="' + c[1] + '" data-p="' + esc(c[2] || '') + '">' + m[2] + '</button>' + m[3];
    }).join(' ');
  }
  function render() {
    var w = cur.w, b = cur.b, box = $('chapter');
    box.innerHTML = '<p class="wait">Loading…</p>';
    syncOpts();
    return get(w.slug + '/' + b + '.json').then(function (d) {
      cur.data = d;
      box.innerHTML = '';
      var head = el('div', 'chead');
      head.innerHTML = '<p class="work">Homer <span>' + esc(w.name) + '</span></p><h1>Book <span>' + b + '</span></h1>';
      box.appendChild(head);
      var body = el('div', 'lines' + (opt.en ? ' withen' : ''));
      // (no column heads when every line's panel is open: every row is stacked then, the English above its Greek)
      if (opt.en && !opt.all) body.appendChild(el('div', 'phead', '<span>English (Murray)</span><span>Greek</span>'));
      // Murray's paragraphs begin at the Greek's marked lines: each paragraph a row, the Greek lines it translates beside it
      var starts = d.e.map(function (e) { return parseInt(e[0], 10); }), ei = 0, row = null;
      function newRow(i) {
        row = el('div', 'chunk');     // the English first, the Greek beside it, as the Bible's King James
        if (opt.en) row.appendChild(el('div', 'en', i >= 0 && d.e[i] ? esc(d.e[i][1]) : ''));
        row.appendChild(el('div', 'gk'));
        body.appendChild(row);
      }
      d.g.forEach(function (ln) {
        var n = parseInt(ln[0], 10);
        if (!row) { while (ei + 1 < starts.length && starts[ei + 1] <= n) ei++; newRow(starts[ei] <= n ? ei : -1); }
        else if (opt.en && ei + 1 < starts.length && starts[ei + 1] <= n) { while (ei + 1 < starts.length && starts[ei + 1] <= n) ei++; newRow(ei); }
        var notes = d.n[ln[0]];
        var div = el('div', 'ln' + (notes ? ' hasn' : ''));
        div.dataset.l = ln[0];
        div.innerHTML = '<a class="vn' + (n % 5 === 0 ? ' five' : '') + '" href="#' + esc(encodeURIComponent(refText(w, b, ln[0]))) + '" title="Study line ' + esc(ln[0]) + (notes ? ' (with notes)' : '') + '">' + esc(ln[0]) + '</a><span class="vt" lang="grc">' + lineHtml(ln[1]) + '</span>';
        row.querySelector('.gk').appendChild(div);
      });
      box.appendChild(body);
      openAll(body);
      box.appendChild(el('p', 'src', 'Greek: ' + (w.slug === 'iliad' ? 'D. B. Monro and T. W. Allen, Oxford Classical Text (1920)' : 'A. T. Murray, Loeb Classical Library (1919)')
        + '. English: A. T. Murray, Loeb Classical Library (' + (w.slug === 'iliad' ? '1924' : '1919') + '). Each word’s dictionary form and parsing: the Ancient Greek Dependency Treebank (Perseus; Celano, Crane, Almas and others). '
        + 'Texts, commentaries and dictionaries from the Perseus Digital Library, CC BY-SA 3.0. Tap a line’s number for the line word by word and the commentators’ notes on it; a dotted number has notes.'));
      box.appendChild(nav());
    }).catch(function () {
      box.innerHTML = '<p class="wait">This book could not be loaded. Check your connection and try again.</p>';
    });
  }
  function rerender() {
    var open = document.querySelector('.ln.open');
    var l = open && open.dataset.l;
    return render().then(function () {
      if (l) { var n = document.querySelector('.ln[data-l="' + l + '"]'); if (n) { openLine(n, true); n.scrollIntoView({ block: 'nearest' }); } }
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

  // ── a line opened: its study panel ───────────────────────────────────────
  var commPick = null;
  function openLine(node, keep) {
    var open = document.querySelector('.ln.open');
    function shut(n) {
      n.classList.remove('open');
      var t = n._tools; if (t) { t.remove(); n._tools = null; }
      var c = n.closest('.chunk');
      if (c && !c.querySelector('.ln.open')) c.classList.remove('stk');
    }
    if (open && open !== node && !opt.all) shut(open);
    if (node.classList.contains('open')) { if (!keep) shut(node); return; }
    node.classList.add('open');
    var w = cur.w, b = cur.b, l = node.dataset.l, d = cur.data;
    var ln = d.g.filter(function (x) { return x[0] === l; })[0];
    var tools = el('div', 'tools');
    tools.innerHTML = '<div class="tabs"><span class="tl-h">' + esc(w.short + ' ' + b + '.' + l) + '</span><button type="button" class="close" aria-label="Close">×</button></div><div class="pane"><p class="wait">Loading…</p></div>';
    node._tools = tools;
    // the panel directly under its own line; the row it is in stacks (Murray's paragraph above, then the Greek lines,
    // each with its panel) so the panel has the page's width
    node.parentNode.insertBefore(tools, node.nextSibling);
    node.closest('.chunk').classList.add('stk');
    tools.querySelector('.close').addEventListener('click', function () { openLine(node); history.replaceState(null, '', '#' + encodeURIComponent(refText(w, b))); });
    var pane = tools.querySelector('.pane');
    var ids = ln[1].filter(function (c) { return c[1] != null; }).map(function (c) { return c[1]; });
    lexMany(ids).then(function (L) {
      var h = '<div class="il">';
      ln[1].forEach(function (c) {
        var e = c[1] != null ? L[c[1]] : null;
        var word = esc(c[0].replace(/[,.;:·!?»”]+$/, ''));
        h += '<span class="w">' + (c[1] != null ? '<button type="button" class="o tag" lang="grc" data-w="' + c[1] + '" data-p="' + esc(c[2] || '') + '">' + word + '</button>' : '<span class="o" lang="grc">' + word + '</span>')
          + '<span class="tr" lang="grc">' + (e ? esc(e.h) : '') + '</span>'
          + '<span class="gl">' + (e && e.s ? esc(shorten(e.s)) : '') + '</span>'
          + '<span class="ps">' + esc(parseShort(c[2])) + '</span></span>';
      });
      h += '</div><p class="src">Dictionary forms and parsing from the treebank; meanings from Cunliffe’s Homeric lexicon (or Middle Liddell, or Autenrieth). Tap a word for the whole entry and every line that uses it.</p>';
      pane.innerHTML = h;
      var notes = d.n[l];
      if (notes && notes.length) {
        pane.appendChild(el('h3', 'psec', 'Commentary'));
        var pick = el('div', 'cpick'), cbody = el('div', 'cbody');
        var start = Math.max(0, notes.map(function (x) { return w.comm[x[0]][0]; }).indexOf(commPick));
        notes.forEach(function (x, i) {
          var c = w.comm[x[0]];
          var btn = el('button', null, esc(c[0]));
          btn.type = 'button'; btn.title = c[1];
          btn.addEventListener('click', function (e) {
            if (e.isTrusted) commPick = c[0];
            pick.querySelectorAll('button').forEach(function (y) { y.setAttribute('aria-pressed', 'false'); });
            btn.setAttribute('aria-pressed', 'true');
            cbody.innerHTML = x[1] + '<p class="src">' + esc(c[1]) + '.</p>';
          });
          pick.appendChild(btn);
          if (i === start) btn.click();
        });
        pane.appendChild(pick); pane.appendChild(cbody);
      } else {
        pane.appendChild(el('p', 'none', 'The commentaries have no note on this line.'));
      }
    }).catch(function () { pane.innerHTML = '<p class="wait">Could not be loaded.</p>'; });
  }
  function shorten(s) { return s.length > 60 ? s.slice(0, 58).replace(/[;,]?\s+\S*$/, '') + '…' : s; }

  var watcher = null;
  function openAll(body) {
    if (watcher) { watcher.disconnect(); watcher = null; }
    if (!opt.all) return;
    var lines = body.querySelectorAll('.ln');
    if (!('IntersectionObserver' in window)) { lines.forEach(function (n) { openLine(n, true); }); return; }
    watcher = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { watcher.unobserve(e.target); openLine(e.target, true); } });
    }, { rootMargin: '900px 0px' });
    lines.forEach(function (n) { watcher.observe(n); });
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
      if (e.s) h += '<p>' + esc(e.s) + '</p>';
      else h += '<p class="none">' + (/^[Α-ΩἈ-Ὧ]/.test(e.h || '') ? 'A name. ' : '') + 'None of the dictionaries here has this word.</p>';
      if (e.c) h += '<details class="ls" open><summary>Cunliffe, A Lexicon of the Homeric Dialect</summary><div class="hx">' + e.c + '</div></details>';
      if (e.a) h += '<details class="ls"' + (e.c ? '' : ' open') + '><summary>Autenrieth, A Homeric Dictionary</summary><div class="hx">' + e.a + '</div></details>';
      h += '<p class="deriv"><a href="https://logeion.uchicago.edu/' + encodeURIComponent(e.h || form) + '" target="_blank" rel="noopener">Liddell and Scott, and more, at Logeion</a></p>';
      var count = refs.length / 3;
      h += '<h3>' + count + (count === 1 ? ' line' : ' lines') + ' in Homer</h3><ol class="conc"></ol><button type="button" class="more" hidden></button>';
      h += '<p class="src">Cunliffe (1924), Middle Liddell (1889) and Autenrieth (1895, in part), the Perseus Digital Library’s editions (CC BY-SA). The dictionary form and parsing from the Ancient Greek Dependency Treebank.</p>';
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
    if (t) { e.preventDefault(); entry(+t.dataset.w, t.textContent, t.dataset.p); return; }
    var a = e.target.closest('a.vn');
    if (a) {
      e.preventDefault();
      var node = a.closest('.ln');
      openLine(node);
      history.replaceState(null, '', node.classList.contains('open') ? a.getAttribute('href') : '#' + encodeURIComponent(refText(cur.w, cur.b)));
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(); });

  get('works.json').then(function (ws) {
    WORKS = ws;
    WORKS.forEach(function (w) { BY[w.slug] = w; });
    fillPickers();
    var sheet = $('sheet');
    sheet.querySelector('.x').addEventListener('click', closeSheet);
    sheet.querySelector('.back').addEventListener('click', function () { stack.pop(); var k = stack[stack.length - 1]; entry(k[0], k[1], k[2], false); });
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
