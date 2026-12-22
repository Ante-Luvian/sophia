/* sophia.antepub.org/hexapla/: the King James Bible with its Hebrew and Greek word by word, Strong's dictionary and
   concordance, cross-references, the New Testament's quotations of the Old, and the Fathers' commentary.
   Everything is read from static files under /hexapla/data/ (made by make_hexapla.py); nothing runs on a server. */
(function () {
  'use strict';
  /* the collection: the Bible, or a scripture laid out as it is (data-col on <main>: quran, made by make_quran_layout.py),
     its own data under /hexapla/<col>/data/ in the same files */
  var MAIN = document.getElementById('hexapla');
  var COL = (MAIN && MAIN.dataset.col) || 'bible', QURAN = COL === 'quran';
  var D = (MAIN && MAIN.dataset.data) || (COL === 'bible' ? '/hexapla/data/' : '/hexapla/' + COL + '/data/');   // (data-data: a collection kept in its own repository)
  var OKEY = COL === 'bible' ? 'hexapla-opts' : 'hexapla-opts-' + COL;
  var ENGLISH = QURAN ? 'Pickthall' : 'King James';
  /* a collection laid out by make_sefaria_layout.py or make_hadith_layout.py says how it is named in config.json:
     {work: {group: line over the title}, english: {group: the English column's name}, orig: {name, lang, rtl},
      groups: {group: the book picker's heading}, html: the English has <b> and <i>, src: {group: the chapter's
      source line}, notes: the notes tab's name, notesSrc: {group: their source}, xsrc: the cross-references' source,
      commCh: the commentaries a file a chapter, lex: {letter: [name, source line]}} */
  var CFG = {};
  function cfgOf(k, b) { var x = CFG[k]; return x && typeof x === 'object' ? (x[b && b.t] != null ? x[b.t] : x._) : x; }
  function englishName(b) { return cfgOf('english', b) || ENGLISH; }
  function chLabel(b, ch) { return b.labels ? b.labels[ch - 1] : ch; }
  var cache = {};
  function get(path) {
    if (!cache[path]) {
      // (a collection's build stamp on its data, so a rebuilt file is fetched anew, not the browser's old copy)
      var stamp = MAIN && MAIN.dataset.stamp && path.charAt(0) !== '/' ? '?s=' + MAIN.dataset.stamp : '';
      cache[path] = fetch((path.charAt(0) === '/' ? path : D + path) + stamp).then(function (r) {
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

  var BOOKS = [], BY_SLUG = {}, BY_NAME = {}, HAVE = {}, PAR = {}, NETH = {};
  var cur = { book: null, ch: 1 };
  /* the reading options (the menu under the book picker), remembered in this browser */
  /* all: every verse's study panel open; tab: the panel's tab that opens first */
  var DEF = { tagged: true, side: true, refs: true, accents: true, cols: QURAN ? 'o' : 'ogsl', all: true, tab: 'words', lay: 'cols', size: 1, txt: 1.3, vn: 1.3, notes: 1, v: 2 };   // (the verses a little larger than the word by word's 1.25rem Greek)
  var opt = {};
  function setOpts(o) {
    if (o && !(o.v >= 2)) delete o.all;      // (every panel open became the default: older saved options had it off)
    for (var k in DEF) opt[k] = (o && k in o) ? o[k] : DEF[k];
    opt.v = DEF.v;
    if (typeof opt.size === 'string') opt.size = SIZES[opt.size] || 1;   // (text size was four steps before the slider)
    if (['words', 'notes', 'Cross-references', 'Quoted'].indexOf(opt.tab) < 0) opt.tab = 'words';   // (NET notes and Commentary were tabs once)
  }
  var SIZES = { s: 0.88, m: 1, l: 1.15, xl: 1.3 };
  try { setOpts(JSON.parse(localStorage.getItem(OKEY) || '{}')); } catch (e) { setOpts(); }
  function saveOpts() { try { localStorage.setItem(OKEY, JSON.stringify(opt)); } catch (e) {} }
  function applySize() {
    var s = document.documentElement.style;
    // (opt.size is the classical readers' whole-page size, kept here only so the two stay in step; the Bible scales its text alone)
    s.setProperty('--hx-txt', +opt.txt || 1);   // the Scripture's own text, not the notes or the study panels
    s.setProperty('--hx-vn', +opt.vn || 1);     // the verse numbers
    s.setProperty('--hx-notes', +opt.notes || 1);   // the study panels and the sidebar
  }
  applySize();
  /* Hebrew without its cantillation marks (and meteg), keeping the vowels */
  function heb(s) { return opt.accents ? s : s.replace(/[֑-ֽ֯]/g, ''); }
  /* the side-by-side columns (make_parallel.py): o is the Hebrew, or the Greek in the New Testament */
  var COLS = {
    o: { name: function (b) { return CFG.orig ? CFG.orig.name : QURAN ? 'Arabic' : b.t === 'nt' ? 'Greek' : 'Hebrew'; },
      lang: function (b) { return CFG.orig ? CFG.orig.lang : QURAN ? 'ar' : b.t === 'nt' ? 'grc' : 'he'; },
      rtl: function (b) { return CFG.orig ? !!CFG.orig.rtl : b.t !== 'nt'; } },
    g: { name: function () { return 'Septuagint'; }, lang: function () { return 'grc'; }, rtl: function () { return false; } },
    s: { name: function () { return 'Peshitta'; }, lang: function () { return 'syc'; }, rtl: function () { return true; } },
    l: { name: function () { return 'Vulgate'; }, lang: function () { return 'la'; }, rtl: function () { return false; } }
  };

  // ── references ────────────────────────────────────────────────────────────
  var ALIAS = {
    gen: 'Genesis', ge: 'Genesis', gn: 'Genesis', ex: 'Exodus', exod: 'Exodus', lev: 'Leviticus', lv: 'Leviticus',
    num: 'Numbers', nm: 'Numbers', deut: 'Deuteronomy', dt: 'Deuteronomy', josh: 'Joshua', judg: 'Judges', jdg: 'Judges',
    ru: 'Ruth', '1sam': '1 Samuel', '2sam': '2 Samuel', '1kgs': '1 Kings', '2kgs': '2 Kings', '1ki': '1 Kings', '2ki': '2 Kings',
    '1chr': '1 Chronicles', '2chr': '2 Chronicles', neh: 'Nehemiah', est: 'Esther', esth: 'Esther', jb: 'Job',
    ps: 'Psalms', psa: 'Psalms', psalm: 'Psalms', pss: 'Psalms', prov: 'Proverbs', pr: 'Proverbs', eccl: 'Ecclesiastes',
    ecc: 'Ecclesiastes', qoh: 'Ecclesiastes', song: 'Song of Solomon', sos: 'Song of Solomon', canticles: 'Song of Solomon',
    isa: 'Isaiah', is: 'Isaiah', jer: 'Jeremiah', lam: 'Lamentations', ezek: 'Ezekiel', ez: 'Ezekiel', dan: 'Daniel',
    hos: 'Hosea', jl: 'Joel', am: 'Amos', obad: 'Obadiah', ob: 'Obadiah', jon: 'Jonah', mic: 'Micah', nah: 'Nahum',
    hab: 'Habakkuk', zeph: 'Zephaniah', hag: 'Haggai', zech: 'Zechariah', zec: 'Zechariah', mal: 'Malachi',
    mt: 'Matthew', matt: 'Matthew', mk: 'Mark', mrk: 'Mark', lk: 'Luke', jn: 'John', jhn: 'John', ac: 'Acts',
    rom: 'Romans', ro: 'Romans', '1cor': '1 Corinthians', '2cor': '2 Corinthians', gal: 'Galatians', eph: 'Ephesians',
    phil: 'Philippians', php: 'Philippians', col: 'Colossians', '1thess': '1 Thessalonians', '2thess': '2 Thessalonians',
    '1th': '1 Thessalonians', '2th': '2 Thessalonians', '1tim': '1 Timothy', '2tim': '2 Timothy', tit: 'Titus',
    phlm: 'Philemon', philem: 'Philemon', heb: 'Hebrews', jas: 'James', jam: 'James', '1pet': '1 Peter', '2pet': '2 Peter',
    '1pt': '1 Peter', '2pt': '2 Peter', '1jn': '1 John', '2jn': '2 John', '3jn': '3 John', jud: 'Jude', rev: 'Revelation',
    apoc: 'Revelation', apocalypse: 'Revelation', revelations: 'Revelation', q: 'Quran', koran: 'Quran', qur: 'Quran', surah: 'Quran', sura: 'Quran',
    '1esd': '1 Esdras', '2esd': '2 Esdras', tob: 'Tobit', jdt: 'Judith', wis: 'Wisdom of Solomon', wisdom: 'Wisdom of Solomon',
    sir: 'Sirach', ecclus: 'Sirach', ecclesiasticus: 'Sirach', bar: 'Baruch', sus: 'Susanna', bel: 'Bel and the Dragon',
    '1macc': '1 Maccabees', '2macc': '2 Maccabees', '1mac': '1 Maccabees', '2mac': '2 Maccabees', manasseh: 'Prayer of Manasseh'
  };
  function norm(s) {
    return s.toLowerCase().replace(/^(i{1,3})\s+(?=[a-z])/, function (m, r) { return r.length + ' '; })
      .replace(/^first\s+/, '1 ').replace(/^second\s+/, '2 ').replace(/^third\s+/, '3 ').replace(/[\s.]+/g, '');
  }
  function findBook(raw) {
    var k = norm(raw);
    if (!k) return null;
    if (BY_NAME[k]) return BY_NAME[k];
    if (ALIAS[k]) return BY_NAME[norm(ALIAS[k])];
    for (var i = 0; i < BOOKS.length; i++) if (BOOKS[i].key.indexOf(k) === 0) return BOOKS[i];
    return null;
  }
  /* "John 3:16", "1 Cor 13", "Ps 23:1-4", "Jude 1:14-15" -> {book, ch, v, v2} */
  /* the Quran: "2:255" alone, or a surah by its name, "Al-Baqara 255", "Baqara 255" */
  function flat(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^(al|an|ar|as|at|ad|adh|ash|az|aṣ)[-\s]/, '').replace(/[^a-z0-9]/g, ''); }
  function lone(s) {
    s = String(s).trim();
    if (BOOKS.length !== 1) return s;
    if (/^\d/.test(s)) return BOOKS[0].name + ' ' + s;
    var m = s.match(/^(.*?)\s*(\d+)?\s*$/), k = flat(m[1]), names = BOOKS[0].names || [];
    if (k.length > 2) for (var i = 0; i < names.length; i++) {
      if (flat(names[i][0]) === k || flat(names[i][0]).indexOf(k) === 0) return BOOKS[0].name + ' ' + (i + 1) + (m[2] ? ':' + m[2] : '');
    }
    return s;
  }
  function parseLabeled(s) {
    var m = String(s).trim().match(/^(.+?)\s+([^\s]+)$/);
    if (!m) return null;
    var book = findBook(m[1]);
    if (!book || !book.labels) return null;
    var parts = m[2].split(':');
    for (var k = parts.length; k >= 1; k--) {
      var i = book.labels.indexOf(parts.slice(0, k).join(':'));
      if (i < 0) continue;
      var rest = parts.slice(k), v = null, v2 = null;
      if (rest.length) { var vm = rest[0].match(/^(\d+)(?:[-–](\d+))?$/); if (!vm) continue; v = +vm[1]; v2 = vm[2] ? +vm[2] : null; }
      return { book: book, ch: i + 1, v: v, ch2: null, v2: v2 };
    }
    return null;
  }
  function parseRef(s) {
    s = lone(s);
    var lab = parseLabeled(s);
    if (lab) return lab;
    var m = String(s).trim().match(/^(.+?)\s*(\d+)(?:\s*[:.]\s*(\d+)(?:\s*[-–]\s*(?:(\d+)\s*:\s*)?(\d+))?)?\s*$/);
    var book, ch = 1, v = null, v2 = null, ch2 = null;
    if (m) {
      book = findBook(m[1]);
      ch = +m[2]; v = m[3] ? +m[3] : null; ch2 = m[4] ? +m[4] : null; v2 = m[5] ? +m[5] : null;
      if (book && book.chapters === 1 && v == null && !/\d\s*$/.test(m[1])) { v = ch; ch = 1; }   // "Jude 14"
    } else {
      book = findBook(s);
    }
    if (!book) return null;
    return { book: book, ch: ch, v: v, ch2: ch2, v2: v2 };
  }
  function refText(b, ch, v) { return b.name + ' ' + chLabel(b, ch) + (v ? ':' + v : ''); }

  /* Arabic in Latin letters, as a grammar spells it (homer.js's): long vowels with a macron, ʿayn and hamza marked */
  var AR = { 'ء': 'ʾ', 'أ': 'ʾ', 'إ': 'ʾ', 'ؤ': 'ʾ', 'ئ': 'ʾ', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'ḥ', 'خ': 'kh',
    'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 'ṣ', 'ض': 'ḍ', 'ط': 'ṭ', 'ظ': 'ẓ', 'ع': 'ʿ', 'غ': 'gh',
    'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'ة': 'h', 'و': 'w', 'ي': 'y' };
  var AV = { 'َ': 'a', 'ِ': 'i', 'ُ': 'u', 'ً': 'an', 'ٍ': 'in', 'ٌ': 'un' };
  function arTranslit(s) {
    var out = '', last = '';
    if (/^ٱل/.test(s)) { out = 'al-'; s = s.slice(2).replace(/^ْ/, ''); }
    for (var i = 0; i < s.length; i++) {
      var ch = s[i], nx = s[i + 1] || '';
      if (nx === '\u06DF') { i++; continue; }
      if (ch === 'ّ') { if (out !== last && out !== 'al-' + last) out += last; continue; }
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

  // ── text ──────────────────────────────────────────────────────────────────
  function text(b) {
    return get('text/' + b.slug + '.json').then(function (t) {
      // (a book whose chapters are numbered from elsewhere, as the Additions to Esther's 10 to 16: read as 1, 2, 3 …,
      //  the printed numbers kept as its chapters' labels)
      if (!t[1] && !t._n) {
        var ks = Object.keys(t).filter(function (k) { return /^\d+$/.test(k); }).sort(function (x, y) { return x - y; });
        if (ks.length) {
          var o = { _n: 1 };
          ks.forEach(function (k, i) { o[i + 1] = t[k]; });
          b.labels = ks; t = o;
          cache['text/' + b.slug + '.json'] = Promise.resolve(o);
        }
      }
      return t;
    });
  }
  /* the KJV words of a reference string, e.g. "1 John 4:9-10" (null if not found) */
  function passage(ref) {
    var r = parseRef(ref);
    if (!r || r.v == null) return Promise.resolve(null);
    return text(r.book).then(function (t) {
      var out = [], c = r.ch, last = r.ch2 || r.ch, endV = r.v2 || r.v;
      for (; c <= last; c++) {
        (t[c] || []).forEach(function (p) {
          if ((c > r.ch || p[0] >= r.v) && (c < last || p[0] <= endV)) out.push(p);
        });
      }
      return out.length ? out : null;
    });
  }
  function versesHtml(ps) {
    return ps.map(function (p) { return '<sup>' + p[0] + '</sup>' + (CFG.html ? p[1] : lordSc(esc(p[1]))); }).join(' ');
  }
  function refLink(ref, base) {
    return '<a class="ref" href="' + esc(base || '') + '#' + esc(encodeURIComponent(ref)) + '">' + esc(ref) + '</a>';
  }

  // ── the chapter ───────────────────────────────────────────────────────────
  function fillPickers() {
    var bs = $('s-book'), groups = CFG.groups || { ot: 'Old Testament', nt: 'New Testament', ap: 'Apocrypha', qu: 'Quran' }, og = {};
    if (BOOKS.length === 1) bs.hidden = true;           // (the Quran: one book, its surahs the chapters)
    BOOKS.forEach(function (b) {
      if (!og[b.t]) { og[b.t] = el('optgroup'); og[b.t].label = groups[b.t]; bs.appendChild(og[b.t]); }
      var o = el('option', null, esc(b.name)); o.value = b.slug; og[b.t].appendChild(o);
    });
    bs.addEventListener('change', function () { go(BY_SLUG[bs.value], 1, null); });
    $('s-ch').addEventListener('change', function () { go(cur.book, +$('s-ch').value, null); });
  }
  function go(b, ch, v) {
    location.hash = encodeURIComponent(refText(b, ch, v));
  }

  function route() {
    var h = decodeURIComponent(location.hash.slice(1));
    var r = (h && parseRef(h)) || (CFG.first && parseRef(CFG.first)) || { book: BY_NAME[norm('John')] || BOOKS[0], ch: 1, v: null };
    var ch = Math.min(Math.max(r.ch, 1), r.book.chapters);
    var same = cur.book === r.book && cur.ch === ch;
    cur.book = r.book; cur.ch = ch;
    $('s-book').value = r.book.slug;
    var cs = $('s-ch');
    if (cs.dataset.book !== r.book.slug) {
      cs.innerHTML = '';
      for (var i = 1; i <= r.book.chapters; i++) {
        var nm = r.book.names && r.book.names[i - 1];
        var o = el('option', null, nm ? i + '. ' + esc(nm[0]) : esc(chLabel(r.book, i))); o.value = i; cs.appendChild(o);
      }
      cs.dataset.book = r.book.slug;
    }
    cs.value = ch;
    document.title = (CFG.title ? refText(r.book, ch) + ' | ' + CFG.title : QURAN ? 'Surah ' + ch + (r.book.names ? ', ' + r.book.names[ch - 1][0] : '') + ' | Quran' : refText(r.book, ch)) + ' | Hexapla | So\u03c6ia';
    (same ? Promise.resolve() : render()).then(function () {
      if (r.v != null) {
        var n = document.querySelector('.verse[data-v="' + r.v + '"]');
        if (n) { openVerse(n, true); n.scrollIntoView({ block: 'center' }); }
      } else if (!same) {
        window.scrollTo(0, $('hexapla').offsetTop - 16);
      }
    });
  }

  /* the columns this book has, in the reader's choice */
  function shown(b) {
    var have = PAR[b.slug] || [];
    return 'ogls'.split('').filter(function (c) { return have.indexOf(c) >= 0 && opt.cols.indexOf(c) >= 0; });   // the Vulgate before the Peshitta
  }
  /* the menu's boxes as the options stand, for this book */
  function syncOpts() {
    var box = $('opts'), b = cur.book;
    if (!box) return;
    var have = (b && PAR[b.slug]) || [];
    box.querySelectorAll('[data-o]').forEach(function (i) { i.checked = !!opt[i.dataset.o]; });
    box.querySelectorAll('[data-col]').forEach(function (i) {
      var c = i.dataset.col, lab = i.closest('label');
      i.checked = opt.cols.indexOf(c) >= 0;
      i.disabled = !opt.side || have.indexOf(c) < 0;
      lab.classList.toggle('off', i.disabled);
      lab.title = have.indexOf(c) < 0 && b ? 'Not for ' + b.name : '';
    });
    box.querySelectorAll('[data-tab]').forEach(function (i) {
      i.checked = opt.tab === i.value;
      if (i.value === 'words') i.closest('label').lastChild.textContent = QURAN ? ' Arabic word by word' : CFG.orig ? ' ' + CFG.orig.name + ' word by word, with the notes' : ' ' + (b && b.t === 'nt' ? 'Greek' : 'Hebrew') + ' word by word, with the NET notes';
    });
    box.querySelectorAll('[data-lay]').forEach(function (i) { i.checked = opt.lay === i.value; i.disabled = !opt.side; });
    ['txt', 'vn', 'notes'].forEach(function (k) {
      box.querySelectorAll('[data-' + k + ']').forEach(function (i) { i.value = opt[k]; i.nextElementSibling.value = (+opt[k]) + '×'; });
    });
  }

  function render() {
    var b = cur.book, ch = cur.ch, box = $('chapter');
    box.innerHTML = '<p class="wait">Loading…</p>';
    syncOpts();
    var il = b.il ? get('il/' + b.slug + '/' + ch + '.json').catch(function () { return null; }) : Promise.resolve(null);
    var use = opt.side ? shown(b) : [];
    var par = use.length ? parOf(b, ch).catch(function () { return {}; }) : Promise.resolve(null);
    document.body.classList.toggle('side', !!use.length);
    return Promise.all([text(b), il, par]).then(function (res) {
      var t = res[0][ch] || [], l = res[1], pr = res[2];
      box.innerHTML = '';
      var head = el('div', 'chead');
      if (QURAN) {
        var sn = b.names && b.names[ch - 1];
        head.innerHTML = '<p class="work">The Quran <span>Pickthall’s English</span></p><h1>Surah <span>' + ch + '</span></h1>'
          + (sn ? '<p class="sname">' + esc(sn[0]) + (sn[1] ? ' <span>' + esc(sn[1]) + '</span>' : '') + '</p>' : '')
          + (ch !== 1 && ch !== 9 ? '<p class="basmala" lang="ar" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</p>' : '');
      } else if (CFG.work) {
        var wk = cfgOf('work', b) || ['', ''];
        head.innerHTML = '<p class="work">' + esc(wk[0]) + (wk[1] ? ' <span>' + esc(wk[1]) + '</span>' : '') + '</p><h1>' + esc(b.short || b.name) + ' <span>' + esc(chLabel(b, ch)) + '</span></h1>'
          + (b.cnames && b.cnames[ch - 1] ? '<p class="sname">' + esc(b.cnames[ch - 1]) + '</p>' : '');
      } else
      head.innerHTML = '<p class="work">The Holy Bible <span>' + 'King James Version' + '</span></p><h1>' + esc(b.name) + ' <span>' + (b.chapters > 1 ? esc(chLabel(b, ch)) : '') + '</span></h1>';
      box.appendChild(head);
      /* a book's (or with intro "ch", each chapter's) introduction above its first verse, where the reader turns it on */
      if (CFG.intro && opt.intro && (CFG.intro === 'ch' || ch === 1)) {
        var ib = el('div', 'bintro');
        box.appendChild(ib);
        get('intro/' + b.slug + (CFG.intro === 'ch' ? '/' + ch : '') + '.json').then(function (x) {
          ib.innerHTML = '<h2 class="ihead">' + esc(x.t) + '</h2>' + x.h;
        }).catch(function () { ib.remove(); });
      }
      var body = el('div', 'verses' + (pr ? ' par' + (opt.lay === 'stack' ? ' stack' : '') + (opt.refs ? '' : ' norefs') : ''));
      if (pr) {
        body.style.setProperty('--cols', use.length + 1);
        var hr = el('div', 'phead');
        hr.innerHTML = '<span>' + esc(englishName(b)) + '</span>' + use.map(function (c) { return '<span>' + esc(COLS[c].name(b)) + '</span>'; }).join('');
        body.appendChild(hr);
      }
      t.forEach(function (p) {
        if (p[2]) body.appendChild(el('h3', 'vhead', p[2]));     // (a section's heading, where the edition has one)
        var d = el('div', 'verse');
        d.dataset.v = p[0];
        var words = (opt.tagged && l && l.k[p[0]] && l.k[p[0]].length) ? taggedHtml(l.k[p[0]]) : CFG.html ? p[1] : lordSc(esc(p[1]));
        var whole = CFG.html && /^<div style="display:grid/.test(words);   // (two texts side by side, numbered within: no number of its own)
        var pv = CFG.html && /^<div class="pv[ "]/.test(words);   // (one verse in two versions side by side: its number in the first)
        if (pv) {
          if (!/^<div class="pv own"/.test(words))   // ("pv own": each side carries its own chapter and verse)
          words = words.replace('<div style="min-width:0;text-align:justify">', '<div style="min-width:0;text-align:justify"><a class="vn" href="#' + esc(encodeURIComponent(refText(b, ch, p[0]))) + '" aria-label="Study verse ' + p[0] + '">' + p[0] + '</a> ');
          whole = true;
        }
        var kjv = '<span class="vl">' + (whole ? '' : '<a class="vn" href="#' + esc(encodeURIComponent(refText(b, ch, p[0]))) + '" aria-label="Study verse ' + p[0] + '">' + p[0] + '</a> ') + '<span class="vt">' + words + '</span></span>'
          + ' <button type="button" class="study" aria-expanded="false" aria-label="Study verse ' + p[0] + '">Study</button>';
        if (!pr) {
          d.innerHTML = kjv;
        } else {
          var h = '<div class="pk">' + kjv + '</div>';
          use.forEach(function (c) {
            var s = (pr[c] || {})[p[0]], ref = ((pr.r || {})[c] || {})[p[0]];
            var rtl = COLS[c].rtl(b);
            h += '<div class="pc pc-' + c + '" lang="' + COLS[c].lang(b) + '" data-name="' + esc(COLS[c].name(b)) + '"' + (rtl ? ' dir="rtl"' : '') + '>'
              + (ref ? '<span class="pr" dir="ltr">' + esc(ref) + '</span> ' : '')
              + (s ? parText(s, COLS[c].lang(b) === 'he') : '<span class="nil" dir="ltr" title="Nothing here: the ' + esc(COLS[c].name(b)) + ' has this verse with another, or not at all">·</span>')
              + '</div>';
          });
          d.innerHTML = h;
        }
        body.appendChild(d);
      });
      box.appendChild(body);
      openAll(body);
      if (CFG.src) box.appendChild(el('p', 'src', cfgOf('src', b) || ''));
      else if (QURAN) box.appendChild(el('p', 'src', 'English: Marmaduke Pickthall, <i>The Meaning of the Glorious Koran</i> (1930). Arabic: the Medina mushaf, as the Quranic Arabic Corpus gives it. '
        + 'Word by word from the Quranic Arabic Corpus and Wiktionary. Tap a dictionary form for its entry and every verse that uses the word. '
        + (CFG.notesSrc ? CFG.notesSrc + ' ' : '') + 'Cross-references: the verses Ibn Kathir cites on each passage.'));
      if (COL === 'bible') box.appendChild(el('p', 'src', (pr ? 'Each text is set beside the KJV verse it translates; a small reference gives the text’s own numbering where it differs. '
        + (b.slug === 'sirach' ? 'Hebrew: David Kahana’s edition of the Cairo Genizah manuscripts; where they are lost, his restoration, in square brackets. '
          : 'Hebrew and Greek: MACULA. ') + 'Septuagint: Swete, <i>The Old Testament in Greek</i> (1909–30). Vulgate: the Clementine edition (1592). '
        + 'Peshitta: Peshitta Institute, Leiden, and SEDRA.' + (opt.tagged ? ' The Septuagint’s Strong’s numbers are those the CATSS Septuagint gives each spelling. A Vulgate word opens Lewis and Short’s Latin dictionary, a Peshitta word SEDRA’s Syriac one.' : '') + ' ' : '')
        + 'Word by word from the MACULA Hebrew and Greek linguistic datasets. Tap a number for Strong’s dictionary and every verse that uses the word. '
        + 'NET Bible® text and notes copyright ©1996, 2019 by Biblical Studies Press, L.L.C. All rights reserved. '
        + 'Cross-references: the Treasury of Scripture Knowledge, as ranked by readers at openbible.info.'));
      box.appendChild(nav());
    }).catch(function () {
      box.innerHTML = '<p class="wait">This chapter could not be loaded. Check your connection and try again.</p>';
    });
  }
  /* the chapter again (a switch changed), keeping the verse being studied open */
  function rerender() {
    var open = document.querySelector('.verse.open');
    var v = open && open.dataset.v;
    return render().then(function () {
      if (v) { var n = document.querySelector('.verse[data-v="' + v + '"]'); if (n) { openVerse(n, true); n.scrollIntoView({ block: 'nearest' }); } }
    });
  }
  /* the side-by-side columns of a chapter; a collection whose original is its word by word (config ilPar) draws its
     column from the word by word: {o: {verse: [[word, "J<n>", 0] ...]}} */
  function parOf(b, ch) {
    if (!CFG.ilPar) return get('par/' + b.slug + '/' + ch + '.json');
    return get('il/' + b.slug + '/' + ch + '.json').then(function (l) {
      var o = {};
      for (var v in l.w) o[v] = l.w[v].map(function (c) { return [c[0], c[1] || '', 0]; });
      return { o: o };
    });
  }
  /* Hebrew and Aramaic in Latin letters, from the vowel points (a reader's guide, not the scholars' full system) */
  var HE = { 'א': 'ʾ', 'ב': 'v', 'ג': 'g', 'ד': 'd', 'ה': 'h', 'ו': 'v', 'ז': 'z', 'ח': 'ḥ', 'ט': 'ṭ', 'י': 'y', 'כ': 'kh', 'ך': 'kh',
    'ל': 'l', 'מ': 'm', 'ם': 'm', 'נ': 'n', 'ן': 'n', 'ס': 's', 'ע': 'ʿ', 'פ': 'f', 'ף': 'f', 'צ': 'ts', 'ץ': 'ts', 'ק': 'q', 'ר': 'r', 'ש': 'sh', 'ת': 't' };
  var HARD = { 'ב': 'b', 'כ': 'k', 'ך': 'k', 'פ': 'p', 'ף': 'p' };
  var HV = { 'ַ': 'a', 'ָ': 'a', 'ֲ': 'a', 'ֶ': 'e', 'ֵ': 'e', 'ֱ': 'e', 'ִ': 'i', 'ֹ': 'o', 'ֺ': 'o', 'ֳ': 'o', 'ֻ': 'u', 'ׇ': 'o' };
  function heTranslit(s) {
    s = s.replace(/[֑-֯׀׃־״׳"'.,;:!?()\[\]]/g, '');
    var out = '', i = 0, first = true;
    while (i < s.length) {
      var ch = s[i], marks = '';
      i++;
      while (i < s.length && /[ְ-ׇ]/.test(s[i])) marks += s[i++];
      if (!HE[ch]) { out += ch; continue; }
      var dg = marks.indexOf('ּ') >= 0, v = '';
      for (var k = 0; k < marks.length; k++) if (HV[marks[k]]) v = HV[marks[k]];
      if (ch === 'ו' && marks.indexOf('ֹ') >= 0 && !/[ִֵֶַָֻ]/.test(marks)) { out += 'o'; first = false; continue; }
      if (ch === 'ו' && dg && !v) { out += 'u'; first = false; continue; }
      if (!v && marks.indexOf('ְ') < 0 && !first) {         // (letters that only lengthen the vowel before)
        if (ch === 'י' || ch === 'א') continue;
        if (ch === 'ה' && !dg && i >= s.length) continue;
      }
      var c = dg && HARD[ch] ? HARD[ch] : HE[ch];
      if (ch === 'ש' && marks.indexOf('ׂ') >= 0) c = 's';
      if (ch === 'א' || ch === 'ע') c = first ? '' : c;
      out += c + v + (marks.indexOf('ְ') >= 0 && first ? 'e' : '');
      first = false;
    }
    return out;
  }
  /* a side-by-side verse: a string, or (Hebrew/Greek, Septuagint) [word, Strong's number, 1 if the next piece joins on];
     with Strong's ticked, each numbered word opens the dictionary */
  function parText(s, hebrew) {
    var f = hebrew ? heb : function (x) { return x; };
    if (typeof s === 'string') return esc(f(s));
    return s.map(function (w, i) {
      var t = esc(f(w[0]));
      if (opt.tagged && w[1]) {
        var m = t.match(/^(.*?)([)\]»܀-܍,.;:·!?’'·׃׀]*)$/);
        t = '<button type="button" class="tag" data-s="' + w[1] + '" title="' + w[1] + '">' + m[1] + '</button>' + m[2];
      }
      return t + (w[2] || i === s.length - 1 ? '' : ' ');
    }).join('');
  }
  function taggedHtml(k) {
    return k.map(function (e) {
      var ph = esc(e[0]);
      var lead = ph.match(/^[\s,.;:!?’')(]+/);
      lead = lead ? lead[0] : '';
      ph = ph.slice(lead.length);
      return lead + (e[1] ? '<button type="button" class="tag" data-s="' + e[1] + '" title="' + e[1] + '">' + lordSc(ph) + '</button>' : lordSc(ph));
    }).join(' ').replace(/ ([,.;:!?])/g, '$1');
  }
  /* the KJV's words in capitals (LORD, GOD, JEHOVAH, the inscriptions) as the printed Bibles set them: the first letter a
     capital, the rest small capitals; in the text only, not in the tags (escaped text in, html out) */
  function lordSc(h) {
    if (COL !== 'bible') return h;
    return h.replace(/(^|>)([^<]*)/g, function (m, a, t) {
      return a + t.replace(/\b([A-Z])([A-Z]+(?:['’]S)?)\b/g, function (w, f, r) { return f + '<span class="lsc">' + r.toLowerCase() + '</span>'; });
    });
  }
  function nav() {
    var b = cur.book, ch = cur.ch, i = BOOKS.indexOf(b), n = el('nav', 'cnav');
    var prev = ch > 1 ? [b, ch - 1] : i > 0 ? [BOOKS[i - 1], BOOKS[i - 1].chapters] : null;
    var next = ch < b.chapters ? [b, ch + 1] : i < BOOKS.length - 1 ? [BOOKS[i + 1], 1] : null;
    n.innerHTML = (prev ? '<a class="prev" href="#' + esc(encodeURIComponent(refText(prev[0], prev[1]))) + '">' + esc(refText(prev[0], prev[0].chapters > 1 ? prev[1] : null)) + '</a>' : '<span></span>')
      + '<span class="fleuron" aria-hidden="true">❧</span>'
      + (next ? '<a class="next" href="#' + esc(encodeURIComponent(refText(next[0], next[1]))) + '">' + esc(refText(next[0], next[0].chapters > 1 ? next[1] : null)) + '</a>' : '<span></span>');
    return n;
  }

  // ── a verse opened: its tools beneath it ─────────────────────────────────
  function openVerse(node, keep) {
    var open = document.querySelector('.verse.open');
    function shut(n) {
      n.classList.remove('open');
      var o = n.querySelector('.tools'); if (o) o.remove();
      var s = n.querySelector('.study'); if (s) { s.setAttribute('aria-expanded', 'false'); s.textContent = 'Study'; }
    }
    if (open && open !== node && !opt.all) shut(open);
    if (node.classList.contains('open')) {
      if (keep) return;
      shut(node); return;
    }
    node.classList.add('open');
    var sb = node.querySelector('.study');
    if (sb) { sb.setAttribute('aria-expanded', 'true'); sb.textContent = 'Close'; }
    var b = cur.book, ch = cur.ch, v = +node.dataset.v, ref = refText(b, ch, v);
    var tools = el('div', 'tools');
    var tabs = el('div', 'tabs'), pane = el('div', 'pane');
    tabs.setAttribute('role', 'tablist');
    tools.appendChild(tabs); tools.appendChild(pane);
    node.appendChild(tools);
    var list = [];
    var net = hasNet(b, ch, v), lang = CFG.orig ? CFG.orig.name : QURAN ? 'Arabic' : b.t === 'ot' ? 'Hebrew' : 'Greek';
    var own = hasNotes(b, ch, v);     // (a collection's own notes; in the Bible, beside the NET's)
    if (!net && own) { net = 'own'; own = false; }
    if (b.il || net) list.push([b.il ? lang + (net ? ' & notes' : '') : net === 'own' ? 'Notes' : 'NET notes', function () { return langPane(b, ch, v, net, own); }, 'words']);
    if (CFG.xref !== false) list.push(['Cross-references', function () { return xrefPane(b, ch, v); }]);
    if (COL === 'bible') list.push(['Quoted', function () { return quotesPane(ref); }]);
    if (!list.length && !hasComm(b, ch, v)) {      // (nothing to study on this passage: a hadith with no notes)
      tools.remove(); node.classList.remove('open');
      if (sb) { sb.setAttribute('aria-expanded', 'false'); sb.textContent = 'Study'; sb.hidden = true; }
      return;
    }
    var first = null, want = opt.tab;
    list.forEach(function (t, i) {
      var key = t[2] || t[0];
      var btn = el('button', null, esc(t[0]));
      btn.type = 'button'; btn.setAttribute('role', 'tab');
      btn.addEventListener('click', function (e) {
        tabs.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-selected', 'false'); });
        if (e.isTrusted) { opt.tab = key; saveOpts(); syncOpts(); }       // (the reader's pick opens first from now on)
        btn.setAttribute('aria-selected', 'true');
        pane.innerHTML = '<p class="wait">Loading…</p>';
        t[1]().then(function (h) { pane.innerHTML = ''; if (typeof h === 'string') pane.innerHTML = h; else pane.appendChild(h); })
          .catch(function () { pane.innerHTML = '<p class="wait">Could not be loaded.</p>'; });
      });
      tabs.appendChild(btn);
      if (key === want) first = btn;
    });
    if (hasComm(b, ch, v)) {           // the Fathers (and later more) open in the sidebar, beside the verse
      var cb = el('button', 'cside', 'Commentary');
      cb.type = 'button'; cb.title = 'Open the commentary on ' + ref + ' in the sidebar';
      cb.addEventListener('click', function () { commentary(b, ch, v); });
      tabs.appendChild(cb);
    }
    var close = el('button', 'close', '×');
    close.type = 'button'; close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', function (e) { e.stopPropagation(); openVerse(node); history.replaceState(null, '', '#' + encodeURIComponent(refText(b, ch))); });
    tabs.appendChild(close);
    (first || tabs.querySelector('button')).click();
  }

  function wordsPane(b, ch, v) {
    return get('il/' + b.slug + '/' + ch + '.json').then(function (l) {
      var cells = l.w[v];
      var lang = CFG.orig ? CFG.orig.name : QURAN ? 'Arabic' : b.t === 'ot' ? 'Hebrew' : 'Greek';
      var x = (l.x || {})[v];
      if (!cells || !cells.length) return '<p class="none">' + (x === 'joined'
        ? 'In the ' + lang + ' these words are part of the verse before.'
        : x === 'next' ? 'In the ' + lang + ' these words are part of the verse after.'
        : 'This verse is not in the ' + lang + ' text the word-by-word is made from.') + '</p>';
      var h = '';
      if (l.o[v]) h += '<p class="note">' + lang + ' ' + esc(l.o[v]) + '</p>';
      h += '<div class="il' + (l.rtl ? ' rtl' : '') + '"' + (l.rtl ? ' dir="rtl"' : '') + '>';
      if (QURAN) cells.forEach(function (c) {   // [Arabic, , "Q<n>", gloss, its dictionary form, parsing, its prefixes and pronouns]
        h += '<span class="w" title="' + esc(c[5] + (c[6] ? '. With ' + c[6] : '')) + '"><span class="o" lang="ar">' + esc(c[0]) + '</span>'
          + '<span class="tr" dir="ltr">' + esc(c[1] || arTranslit(c[0])) + '</span>'
          + '<span class="gl" dir="ltr">' + esc(c[3]) + '</span>'
          + '<button type="button" class="sn ar" data-s="' + c[2] + '" lang="ar">' + esc(c[4] || c[2]) + '</button>'
          + '</span>';
      });
      else if (CFG.orig) cells.forEach(function (c) {   // [word, "J<n>"]; l.d {"J<n>": [Jastrow's headword, its meaning]}
        var e = c[1] && l.d ? l.d[c[1]] : null;
        h += '<span class="w"><span class="o" lang="' + CFG.orig.lang + '">' + esc(heb(c[0])) + '</span>'
          + '<span class="tr" dir="ltr">' + esc(heTranslit(c[0])) + '</span>'
          + '<span class="gl" dir="ltr">' + esc(e ? e[1] : '') + '</span>'
          + (e ? '<button type="button" class="sn he" data-s="' + c[1] + '" lang="he">' + esc(e[0]) + '</button>' : '<span class="sn"></span>')
          + '</span>';
      });
      else cells.forEach(function (c) {
        h += '<span class="w"><span class="o" lang="' + (b.t === 'ot' ? 'he' : 'grc') + '">' + esc(b.t === 'ot' ? heb(c[0]) : c[0]) + '</span>'
          + '<span class="tr" dir="ltr">' + esc(c[1]) + '</span>'
          + '<span class="gl" dir="ltr">' + esc(c[3]) + '</span>'
          + (c[2] ? '<button type="button" class="sn" data-s="' + c[2] + '" dir="ltr">' + c[2] + '</button>' : '<span class="sn"></span>')
          + '</span>';
      });
      return h + '</div>';
    });
  }

  /* the option "open the study panel under every verse": each verse's panel opens as it nears the screen */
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

  function xrefPane(b, ch, v) {
    return get('xref/' + b.slug + '.json').then(function (x) {
      var refs = (x[ch] && x[ch][v]) || [];
      if (refs.some(function (r) { return r[2]; })) {      // (Sefaria's links: the Bible, the Mishnah, the Talmud)
        var bx = el('div'), ol2 = el('ol', 'xrefs');
        refs.forEach(function (r) {
          var li = el('li', null, refLink(r[0], r[2] && r[2] !== location.pathname ? r[2] : '') + (r[3] ? ' <span class="pv">' + esc(r[3]) + '</span>' : ' <span class="pv"></span>'));
          ol2.appendChild(li);
          if (r[2] === '/hexapla/' && !r[3]) bibleVerse(r[0]).then(function (t) { if (t) li.querySelector('.pv').innerHTML = t; });
          else if (!r[2] || r[2] === location.pathname) passage(r[0]).then(function (ps) { if (ps) li.querySelector('.pv').innerHTML = versesHtml(ps); });
        });
        bx.appendChild(ol2);
        return bx;
      }
      if (!refs.length) return '<p class="none">No cross-references for this verse.</p>';
      var box = el('div');
      var ol = el('ol', 'xrefs');
      box.appendChild(ol);
      var shown = 0;
      function more() {
        refs.slice(shown, shown + 15).forEach(function (r) {
          var li = el('li', null, refLink(r[0]) + ' <span class="pv"></span>');
          ol.appendChild(li);
          passage(r[0]).then(function (ps) { if (ps) li.querySelector('.pv').innerHTML = versesHtml(ps); });
        });
        shown += 15;
        btn.hidden = shown >= refs.length;
        btn.textContent = 'Show more (' + (refs.length - shown) + ')';
      }
      var btn = el('button', 'more'); btn.type = 'button';
      btn.addEventListener('click', more);
      box.appendChild(btn);
      more();
      return box;
    });
  }

  /* a Bible verse's King James words, read from the Bible's own files, for a cross-reference from another collection */
  function bibleVerse(ref) {
    var m = String(ref).match(/^(.+?)\s+(\d+):(\d+)(?:-(\d+))?/);
    if (!m) return Promise.resolve(null);
    var s = m[1].toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return fetch('/hexapla/data/text/' + s + '.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (t) {
      if (!t) return null;
      var lo = +m[3], hi = +(m[4] || m[3]);
      return (t[m[2]] || []).filter(function (p) { return p[0] >= lo && p[0] <= hi; }).map(function (p) { return '<sup>' + p[0] + '</sup>' + esc(p[1]); }).join(' ') || null;
    }).catch(function () { return null; });
  }
  /* the notes on a verse (notes/<slug>/<ch>.json {verse: [HTML ...]}): a translator's footnotes, an explanation */
  var NOTESH = {};
  function hasNotes(b, ch, v) { return !!(NOTESH[b.slug] && NOTESH[b.slug][ch] && NOTESH[b.slug][ch].indexOf(v) >= 0); }
  function notesPane(b, ch, v) {
    return get('notes/' + b.slug + '/' + ch + '.json').then(function (d) {
      var ns = d[v] || [];
      if (!ns.length) return '<p class="none">No notes on this passage.</p>';
      var kind = cfgOf('noteKind', b) || 'Translator’s note';
      /* a translation's verse with its note numbers, then the notes, as the NET's are shown:
         [label, [the verse in pieces], [note numbers], {number: note}]; or plain HTML notes */
      var h = ns.map(function (n) {
        if (typeof n === 'string') return n.charAt(0) === '<' && n.slice(0, 3) === '<p ' ? n : '<ol class="netn"><li>' + n + '</li></ol>';
        var vt = n[1].map(function (s, i) { return esc(s) + (i < n[2].length ? '<sup class="nm">' + n[2][i] + '</sup>' : ''); }).join('');
        return '<p class="netv"><span class="nk">' + esc(n[0]) + '</span> ' + vt + '</p><ol class="netn">'
          + n[2].concat(Object.keys(n[3]).filter(function (k) { return n[2].indexOf(k) < 0; })).filter(function (k) { return n[3][k]; }).map(function (k) {
            return '<li><span class="nn">' + esc(k) + '</span><span class="nk">' + kind + '</span> ' + esc(n[3][k]).replace(/\n/g, '<br>') + '</li>';
          }).join('') + '</ol>';
      }).join('');
      return h;
    });
  }
  function md(s) {
    return s.split(/\n{2,}/).map(function (para) {
      var h = esc(para.trim()).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>').replace(/\n/g, '<br>');
      return h ? '<p>' + h + '</p>' : '';
    }).join('');
  }
  function hasNet(b, ch, v) { return !!(NETH[b.slug] && NETH[b.slug][ch] && NETH[b.slug][ch].indexOf(v) >= 0); }
  function hasComm(b, ch, v) { return !!(HAVE[b.slug] && HAVE[b.slug][ch] && HAVE[b.slug][ch].indexOf(v) >= 0); }
  /* the study panel's first tab: the Hebrew or Greek word by word, then the NET's notes on the verse */
  function langPane(b, ch, v, net, also) {
    var fail = function () { return '<p class="wait">Could not be loaded.</p>'; };
    var own = net === 'own';
    return Promise.all([b.il ? wordsPane(b, ch, v).catch(fail) : '', net ? (own ? notesPane : netPane)(b, ch, v).catch(fail) : '',
                        also ? notesPane(b, ch, v).catch(fail) : '']).then(function (r) {
      return r[0] + (r[1] ? (b.il ? '<h3 class="psec">' + (own ? esc(cfgOf('notes', b) || 'Notes') : 'NET notes') + '</h3>' : '') + r[1] : '')
        + (r[2] ? '<h3 class="psec">' + esc(cfgOf('notes', b) || 'Notes') + '</h3>' + r[2] : '');
    });
  }
  var commPick = null;      // the commentator last chosen: shown first on the next verse too, where he comments
  function commPane(b, ch, v) {
    return (CFG.commCh ? get('comm/' + b.slug + '/' + ch + '.json').then(function (d) { return d[v] || []; })
      : get('comm/' + b.slug + '/' + ch + '/' + v + '.json')).then(function (groups) {
      var box = el('div', 'comm');
      var pick = el('div', 'cpick');
      var body = el('div', 'cbody');
      var start = Math.max(0, groups.map(function (g) { return g[0]; }).indexOf(commPick));
      groups.forEach(function (g, i) {
        var btn = el('button', null, esc(g[0]));
        btn.type = 'button'; btn.title = g[1];
        btn.addEventListener('click', function (e) {
          if (e.isTrusted) commPick = g[0];
          pick.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
          btn.setAttribute('aria-pressed', 'true');
          var inner = (g[3] ? '<blockquote class="douay">' + md(g[3]) + '</blockquote>' : '') + g[2].map(md).join('<hr>');
          body.innerHTML = g[4] === 'he' ? '<div class="hecomm" dir="rtl" lang="he">' + inner + '</div>' : inner;
        });
        pick.appendChild(btn);
        if (i === start) setTimeout(function () { btn.click(); });
      });
      box.appendChild(pick); box.appendChild(body);
      return box;
    });
  }

  /* the NET Bible's notes (make_netnotes.py): the NET's verse with its note numbers, then the notes */
  var NET_KIND = { tn: 'Translator’s note', sn: 'Study note', tc: 'Text-critical note', map: 'Map note' };
  function netPane(b, ch, v) {
    return get('net/' + b.slug + '/' + ch + '.json').then(function (d) {
      var e = d.v[v];
      if (!e) return '<p class="none">No NET notes for this verse.</p>';
      var h = '';
      var note = function (n, title) {
        return '<li><span class="nn">' + n + '</span>' + (title ? '<span class="nh">' + esc(title) + '</span> ' : '')
          + (d.t[n] || []).map(function (p) { return '<span class="nk">' + (NET_KIND[p[0]] || esc(p[0])) + '</span> ' + p[1]; }).join('<br>') + '</li>';
      };
      var list = (e.h || []).map(function (n) { return note(n, (d.hd || {})[n]); });
      var vt = e.s.map(function (s, i) { return esc(s) + (i < e.n.length ? '<sup class="nm">' + e.n[i] + '</sup>' : ''); }).join('');
      list = list.concat(e.n.map(function (n) { return note(n); }));
      h += '<p class="netv"><span class="nk">NET</span> ' + vt + '</p><ol class="netn">' + list.join('') + '</ol>';
      return h;
    });
  }

  function overlaps(ref, span) {
    var a = parseRef(ref), s = parseRef(span);
    if (!a || !s || a.book !== s.book || s.v == null) return false;
    var lo = s.ch * 1000 + s.v, hi = (s.ch2 || s.ch) * 1000 + (s.v2 || s.v), x = a.ch * 1000 + a.v;
    return x >= lo && x <= hi;
  }
  function quotesPane(ref) {
    return get('quotes.json').then(function (q) {
      var rows = q.otnt.filter(function (p) { return overlaps(ref, p[0]) || overlaps(ref, p[1]); });
      var ap = q.apoc.filter(function (p) { return overlaps(ref, p[0]); });
      if (!rows.length && !ap.length) return '<p class="none">This verse is not among the New Testament’s quotations of the Old.</p>';
      var box = el('div', 'quotes');
      rows.forEach(function (p) {
        var d = el('div', 'pair', '<p>' + refLink(p[0]) + ' <span class="pv"></span></p><p class="arrow" aria-hidden="true">↓</p><p>' + refLink(p[1]) + ' <span class="pv"></span></p>');
        box.appendChild(d);
        var pv = d.querySelectorAll('.pv');
        passage(p[0]).then(function (ps) { if (ps) pv[0].innerHTML = versesHtml(ps); });
        passage(p[1]).then(function (ps) { if (ps) pv[1].innerHTML = versesHtml(ps); });
      });
      ap.forEach(function (p) {
        box.appendChild(el('div', 'pair', '<p>' + refLink(p[0]) + '</p><p class="arrow" aria-hidden="true">↑</p><p><i>' + esc(p[1]) + '</i></p><p class="note">' + esc(p[2]) + '</p>'));
      });
      return box;
    });
  }

  // ── the sidebar: Strong's entries and commentaries, with Back ─────────────
  var stack = [];           // what the sidebar has shown: a Strong's number, or "c|slug|chapter|verse" for a commentary
  function bucket(n) { return n[0] + Math.floor(+n.slice(1) / 100); }
  function openSheet(key, push) {
    var sheet = $('sheet');
    if (push === 'replace' && stack.length) stack[stack.length - 1] = key;
    else if (push !== false) stack.push(key);
    var was = !sheet.hidden;
    sheet.hidden = false;
    document.body.classList.add('sheet-open');
    if (!was) keepInView();
    sheet.querySelector('.back').hidden = stack.length < 2;
    var body = sheet.querySelector('.sbody');
    body.innerHTML = '<p class="wait">Loading…</p>';
    return body;
  }
  function showSheet(key, push) {
    if (key.indexOf('c|') === 0) { var p = key.split('|'); commentary(BY_SLUG[p[1]], +p[2], +p[3], push); }
    else strongs(key, push);
  }
  function sheetIsComm() { return !$('sheet').hidden && stack.length && stack[stack.length - 1].indexOf('c|') === 0; }
  function commentary(b, ch, v, push) {
    var body = openSheet('c|' + b.slug + '|' + ch + '|' + v, push), ref = refText(b, ch, v);
    commPane(b, ch, v).then(function (box) {
      body.innerHTML = '<p class="num">Commentary</p><h2 class="cref">' + esc(ref) + '</h2>';
      body.appendChild(box);
      body.scrollTop = 0;
    }).catch(function () { body.innerHTML = '<p class="wait">Could not be loaded.</p>'; });
  }
  function ipa(s) { return s ? ' <span class="ipa" title="IPA">/' + esc(s) + '/</span>' : ''; }
  /* Lewis and Short (make_lexica.py), laid out as Strong's is: {h headword, pr pronunciation, ipa, g part of speech,
     s short definition (w: from Whitaker's Words), f forms, e etymology, d [[depth, number, html]] the whole entry
     from the Perseus edition, k key, more} */
  function latinEntry(n, e) {
    var h = '<p class="num">' + n + '</p><h2 lang="la">' + esc(e.h) + '</h2>'
      + '<p class="tl">' + (e.pr ? esc(e.pr) : '') + ipa(e.ipa) + '</p>';
    if (e.g || e.f) h += '<p class="pos">' + esc(e.g || '') + (e.g && e.f ? ': ' : '') + (e.f ? '<span lang="la">' + esc(e.f) + '</span>' : '') + '</p>';
    if (e.s) h += '<p>' + esc(e.s) + '</p>';
    if (e.e) h += '<p class="deriv">' + esc(e.e) + '</p>';
    if (e.d && e.d.length) {
      h += '<details class="ls"><summary>The whole entry in Lewis and Short</summary><div lang="en">' + e.d.map(function (p) {
        var html = p.length === 3 ? (p[1] ? '<b class="sn-n">' + esc(p[1]) + '.</b> ' : '') + p[2] : esc(p[1]);
        return '<p class="d' + Math.min(p[0], 4) + '">' + html + '</p>';
      }).join('') + (e.more ? '<p class="deriv">Shortened here: <a href="https://logeion.uchicago.edu/' + encodeURIComponent(e.k) + '" target="_blank" rel="noopener">all of it at Logeion</a>.</p>' : '') + '</div></details>';
    }
    return h;
  }
  /* SEDRA (make_lexica.py): {h headword, v vocalized, p romanized, ipa, g part of speech, r root, d glosses} */
  function syriacEntry(n, e) {
    return '<p class="num">' + n + '</p><h2 lang="syc" dir="rtl">' + esc(e.v || e.h) + '</h2>'
      + '<p class="tl">' + (e.p ? '<i>' + esc(e.p) + '</i>' : '') + ipa(e.ipa) + '</p>'
      + (e.g ? '<p class="pos">' + esc(e.g) + '</p>' : '')
      + (e.d.length ? '<p>' + esc(e.d.join('; ')) + '</p>' : '<p class="none">No English gloss in SEDRA.</p>')
      + (e.r ? '<p class="deriv">Root <span lang="syc" dir="rtl">' + esc(e.r) + '</span></p>' : '');
  }
  /* the Quran's dictionary (make_quran.py): {h headword, r root (spaced), ri its Lane entry, g verb form, pn a name,
     s meanings, v the short one, t uses} */
  function arabicEntry(n, e, lane) {
    var h = '<p class="num">Arabic</p><h2 lang="ar" dir="rtl">' + esc(e.h) + '</h2>'
      + '<p class="tl"><i>' + esc(arTranslit(e.h)) + '</i>' + (e.g ? ', ' + esc(e.g) : '') + (e.pn ? ', a name' : '') + '</p>';
    if (e.s) h += '<p>' + esc(e.s) + '</p>';
    else h += '<p class="none">' + (e.pn ? 'A name. ' : '') + 'Wiktionary has no meaning for this word.</p>';
    if (e.r) h += '<p class="deriv">Root <span lang="ar">' + esc(e.r) + '</span></p>';
    if (lane) h += '<details class="ls"><summary>Lane, <i>An Arabic-English Lexicon</i>: the root <span lang="ar">' + esc(e.r) + '</span></summary><div class="lane" lang="en">' + lane + '</div></details>';
    else if (e.r) h += '<p class="none">This root is not in Lane’s Lexicon here (his own work ended with the letter ق).</p>';
    h += '<p class="deriv"><a href="https://en.wiktionary.org/wiki/' + encodeURIComponent(e.h.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '').replace(/ٱ/g, 'ا')) + '#Arabic" target="_blank" rel="noopener">Wiktionary’s entry</a></p>';
    return h;
  }
  /* Jastrow (make_jastrow.py): {h headword, m morphology, d the entry's HTML, a other spellings} */
  function jastrowEntry(n, e) {
    return '<p class="num">Jastrow</p><h2 lang="he" dir="rtl">' + esc(e.h) + '</h2>'
      + (e.m ? '<p class="pos">' + esc(e.m) + '</p>' : '')
      + '<div class="jas" lang="en">' + (e.d || '<p class="none">No definition.</p>') + '</div>';
  }
  function strongs(n, push) {
    var body = openSheet(n, push);
    var dict = n[0] === 'J' && CFG.dict ? CFG.dict + bucket(n) + '.json' : 'strongs/' + bucket(n) + '.json';
    Promise.all([get(dict), get('conc/' + bucket(n) + '.json').catch(function () { return {}; })]).then(function (r) {
      var e = r[0][n], refs = r[1][n] || [];
      var kind = n[0], col = kind === 'L' ? 'l' : kind === 'S' ? 's' : kind === 'Q' || kind === 'J' ? 'o' : null;
      if (kind === 'Q' && e && e.ri != null && !e.lane) {      // (Lane's entry for its root, fifty roots to a file)
        return get('lane/' + Math.floor(e.ri / 50) + '.json').then(function (l) { e.lane = l[e.ri] || ''; strongs(n, 'replace'); }).catch(function () { e.lane = ''; strongs(n, 'replace'); });
      }
      if (!e) { body.innerHTML = '<h2>' + n + '</h2><p class="none">Not in ' + (col ? 'the dictionary' : 'Strong’s dictionary') + '.</p>'; return; }
      var link = function (s) {
        return esc(s).replace(/\b([GH])(\d+)\b/g, '<button type="button" class="sn" data-s="$1$2">$1$2</button>');
      };
      var h, count = refs.length / 3;
      if (kind === 'J') h = jastrowEntry(n, e);
      else if (kind === 'Q') h = arabicEntry(n, e, e.lane);
      else if (kind === 'L') h = latinEntry(n, e);
      else if (kind === 'S') h = syriacEntry(n, e);
      else {
        var heb = kind === 'H';
        h = '<p class="num">' + n + '</p><h2 lang="' + (heb ? 'he' : 'grc') + '"' + (heb ? ' dir="rtl"' : '') + '>' + esc(e[0]) + '</h2>'
          + '<p class="tl"><i>' + esc(e[1]) + '</i>' + (e[2] ? ', ' + esc(e[2]) : '') + ipa(e[6]) + '</p>';
        if (e[4]) h += '<p>' + link(e[4]) + '</p>';
        if (e[5]) h += '<p class="deriv">' + link(e[5]) + '</p>';
        if (e[3]) h += '<p class="kjv"><span>In the KJV</span> ' + link(e[3]) + '</p>';
      }
      var unit = CFG.unit || 'verse';
      h += '<h3>' + (count ? (count >= 1000 && kind === 'J' ? 'More than 1,000 ' + unit + 's' : count + (count === 1 ? ' ' + unit : ' ' + unit + 's')) + (col ? ' in the ' + (kind === 'J' ? (CFG.title || 'text') : col === 'o' ? 'Quran' : col === 'l' ? 'Vulgate' : 'Peshitta') : '') : 'No verses in the interlinear') + '</h3><ol class="conc"></ol><button type="button" class="more" hidden></button>';
      h += '<p class="src">' + (kind === 'J'
        ? 'Marcus Jastrow, <i>A Dictionary of the Targumim, the Talmud Babli and Yerushalmi, and the Midrashic Literature</i> (1903), as Sefaria has it; each word’s entry from Sefaria’s table of the forms its words take, or its letters without their prefixes and endings: a guess where a spelling could be more than one word.'
        : kind === 'Q'
        ? 'Meanings from English Wiktionary (CC BY-SA), where it has the word. Lane, <i>An Arabic-English Lexicon</i> (1863–93), the Perseus Digital Library’s edition. The dictionary form, root and parsing from the Quranic Arabic Corpus (University of Leeds), GPL.'
        : kind === 'L'
        ? 'Lewis and Short, <i>A Latin Dictionary</i> (1879), the Perseus Digital Library’s edition (CC BY-SA)' + (e.w ? '; the short definition from Whitaker’s Words, where Lewis and Short explains the word only in grammar' : '') + '. The pronunciation is the Church’s, with the vowel lengths Lewis and Short marks. Each word’s dictionary form from Collatinus (Ouvrard and Verkerk) and, in the New Testament, the PROIEL treebank (CC BY-NC-SA); a guess where a spelling could be two words.'
        : kind === 'S'
        ? 'SEDRA, Beth Mardutho: The Syriac Institute (CC BY-NC 4.0). Each word’s headword from SEDRA’s word list and the ETCBC’s tagged Syriac New Testament; Old Testament words are matched by spelling, so a few may be wrong. The pronunciation is read from SEDRA’s vowel points (East Syriac: ā where the West says o); b, g, d, k, p, t are shown soft (v, gh, dh, kh, f, th) only where the points mark them so.'
        : 'Strong’s Exhaustive Concordance (1890), from the Open Scriptures edition. The IPA is ' + (kind === 'G' ? 'the Erasmian pronunciation, from the Greek' : 'the Tiberian vowels the transliteration spells, stressed where Strong’s pronunciation puts it') + '.') + '</p>';
      body.innerHTML = h;
      body.scrollTop = 0;
      var ol = body.querySelector('.conc'), btn = body.querySelector('.more'), shown = 0;
      function more() {
        for (var i = shown; i < Math.min(shown + 25, count); i++) {
          (function (b, c, v) {
            var r = refText(b, c, v);
            var li = el('li', null, refLink(r) + ' <span class="pv"></span>');
            ol.appendChild(li);
            if (col) {      // the verse in the Vulgate or Peshitta, the word marked
              parOf(b, c).then(function (d) {
                var toks = (d[col] || {})[v];
                if (!toks) return;
                var pv = li.querySelector('.pv');
                if (col === 's' || col === 'o') { pv.setAttribute('lang', col === 'o' ? (kind === 'J' ? 'he' : 'ar') : 'syc'); pv.setAttribute('dir', 'rtl'); }
                else pv.setAttribute('lang', 'la');
                pv.innerHTML = toks.map(function (w, i) {
                  var t = esc(w[0]);
                  return (w[1] === n ? '<b>' + t + '</b>' : t) + (w[2] || i === toks.length - 1 ? '' : ' ');
                }).join('');
              });
            } else text(b).then(function (t) {
              var p = (t[c] || []).filter(function (x) { return x[0] === v; })[0];
              if (p) li.querySelector('.pv').innerHTML = CFG.html ? p[1] : lordSc(esc(p[1]));
            });
          })(BOOKS[refs[i * 3]], refs[i * 3 + 1], refs[i * 3 + 2]);
        }
        shown = Math.min(shown + 25, count);
        btn.hidden = shown >= count;
        btn.textContent = 'Show more (' + (count - shown) + ')';
      }
      btn.addEventListener('click', more);
      more();
    }).catch(function () { body.innerHTML = '<p class="wait">Could not be loaded.</p>'; });
  }
  function closeSheet() {
    $('sheet').hidden = true; stack = [];
    document.body.classList.remove('sheet-open');
    keepInView();
  }
  /* the text reflows when the sheet opens, closes or is resized: keep the verse being studied where it was */
  function keepInView() {
    var v = document.querySelector('.verse.open');
    if (v) v.scrollIntoView({ block: 'nearest' });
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
        keepInView();
      }
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', up);
    });
  })();

  /* a commentary in the sidebar follows the reader to the next verse they study, where there is one */
  function follow(node) {
    var b = cur.book, ch = cur.ch, v = +node.dataset.v;
    if (node.classList.contains('open') && sheetIsComm() && hasComm(b, ch, v)) commentary(b, ch, v, 'replace');
  }

  // ── wiring ────────────────────────────────────────────────────────────────
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-s]');
    if (t) { e.preventDefault(); strongs(t.dataset.s); return; }
    var st = e.target.closest('button.study');
    if (st) {
      var sn = st.closest('.verse');
      openVerse(sn);
      follow(sn);
      history.replaceState(null, '', '#' + encodeURIComponent(refText(cur.book, cur.ch, sn.classList.contains('open') ? +sn.dataset.v : null)));
      return;
    }
    var a = e.target.closest('a.ref, .cnav a, a.vn');
    if (a && $('sheet').contains(a)) closeSheet();
    if (a && a.classList.contains('vn')) {
      e.preventDefault();
      var node = a.closest('.verse');
      openVerse(node);
      follow(node);
      history.replaceState(null, '', node.classList.contains('open') ? a.getAttribute('href') : '#' + encodeURIComponent(refText(cur.book, cur.ch)));
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(); });
  // (the arrow keys turn the chapter; a picker lets go of them once a book or chapter is chosen)
  document.addEventListener('change', function (e) { if (e.target.matches('.sbar select')) e.target.blur(); });
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target.closest('input, select, textarea, [contenteditable]')) return;
    var a = e.key === 'ArrowRight' ? document.querySelector('.cnav a.next') : e.key === 'ArrowLeft' ? document.querySelector('.cnav a.prev') : null;
    if (a) { e.preventDefault(); location.hash = a.getAttribute('href').slice(1); }
  });

  (COL === 'bible' ? Promise.resolve({}) : get('config.json').catch(function () { return {}; })).then(function (c) { CFG = c || {}; return get('books.json'); }).then(function (bs) {
    BOOKS = bs.map(function (b) {
      var o = { name: b[0], slug: b[1], t: b[2], chapters: b[3], il: b[4], names: b[5], key: norm(b[0]) };
      if (b[6]) { o.labels = b[6].labels; o.short = b[6].short; o.cnames = b[6].cnames; if (b[6].alias) b[6].alias.forEach(function (a) { ALIAS[norm(a)] = b[0]; }); }
      return o;
    });
    BOOKS.forEach(function (b) { BY_SLUG[b.slug] = b; BY_NAME[b.key] = b; });
    fillPickers();
    var sheet = $('sheet');
    sheet.querySelector('.x').addEventListener('click', closeSheet);
    sheet.querySelector('.back').addEventListener('click', function () { stack.pop(); showSheet(stack[stack.length - 1], false); });
    $('s-go').addEventListener('submit', function (e) {
      e.preventDefault();
      var q = $('s-ref').value.trim(), m = COL !== 'bible' ? null : q.match(/^([GHLSghls])\s*0*(\d+)$/);
      if (m) { strongs(m[1].toUpperCase() + m[2]); return; }
      var r = parseRef(q);
      if (!r) { $('s-ref').setCustomValidity(CFG.example ? 'Try a reference such as ' + CFG.example + '.' : QURAN ? 'Try a reference such as 2:255, or a surah’s name such as Al-Baqara 255.' : 'Try a reference such as John 3:16, or a Strong’s number such as G26.'); $('s-ref').reportValidity(); return; }
      $('s-ref').value = '';
      go(r.book, Math.min(r.ch, r.book.chapters), r.v);
    });
    $('s-ref').addEventListener('input', function () { this.setCustomValidity(''); });
    var ob = $('opts');
    ob.addEventListener('input', function (e) {         // the slider moves the numbers as it is dragged
      var i = e.target, k = ['vn', 'txt', 'notes'].filter(function (k) { return k in i.dataset; })[0];
      if (!k) return;
      opt[k] = +i.value; i.nextElementSibling.value = opt[k] + '×';
      saveOpts(); applySize();
    });
    ob.addEventListener('change', function (e) {
      var i = e.target, d = i.dataset;
      if ('vn' in d || 'txt' in d || 'notes' in d) return;
      if (d.o) opt[d.o] = i.checked;
      else if (d.col) opt.cols = i.checked ? opt.cols + d.col : opt.cols.replace(d.col, '');
      else if ('tab' in d) opt.tab = i.value;
      else if ('lay' in d) opt.lay = i.value;
      else return;
      saveOpts();
      rerender();
    });
    ob.querySelector('.oreset').addEventListener('click', function () {
      setOpts(); saveOpts(); applySize(); syncOpts(); rerender();
    });
    syncOpts();
    Promise.all([
      get('comm/have.json').then(function (h) { HAVE = h; }).catch(function () {}),
      get('par/books.json').then(function (p) { PAR = p; }).catch(function () {}),
      get('net/have.json').then(function (p) { NETH = p; }).catch(function () {}),
      get('notes/have.json').then(function (p) { NOTESH = p; }).catch(function () {})
    ]).then(function () {
      window.addEventListener('hashchange', route);
      route();
    });
  });
})();


/* the search bar stays at the top of the window; the column heads sit under it */
(function () {
  var sb = document.querySelector('.sbar');
  if (!sb) return;
  function h() { document.documentElement.style.setProperty('--sbar-h', sb.offsetHeight + 'px'); }
  h();
  if (window.ResizeObserver) new ResizeObserver(h).observe(sb); else window.addEventListener('resize', h);
})();

/* on this computer only (never on the live site): collections kept in hexapla/local/, which is not published, join the list */
if (/^(127\.0\.0\.1|localhost)$/.test(location.hostname)) {
  fetch('/hexapla/local/collections.json').then(function (r) { return r.ok ? r.json() : []; }).then(function (cs) {
    var s = document.getElementById('s-col');
    if (!s) return;
    cs.forEach(function (c) {
      if (s.querySelector('option[value="' + c[1] + '"]')) return;
      var after = s.querySelector('option[value="' + c[0] + '"]'), o = document.createElement('option');
      o.value = c[1]; o.textContent = c[2];
      if (after) after.after(o); else s.appendChild(o);
    });
  }).catch(function () {});
}