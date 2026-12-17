(function () {
  'use strict';

  var DAY = 24 * 60 * 60 * 1000;
  var MAX_LEVEL = 5;
  var INTERVALS = [1, 2, 4, 7, 15];
  var STORE_KEY = 'vocab_state_v3';

  var state = loadState();
  var books = [];
  var book = null;
  var session = null;
  var voiceMap = {};
  var voicesReady = false;
  var pendingAnswer = null;

  // ---------------- 状态 ----------------
  function defaultState() {
    return {
      version: 3,
      currentBook: null,
      dailyNew: 30,
      dailyReview: 100,
      today: { date: '', byBook: {} },
      progress: {},
      days: [],
      favorites: {},
      remotes: []
    };
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return defaultState();
      return Object.assign(defaultState(), JSON.parse(raw));
    } catch (e) {
      return defaultState();
    }
  }

  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  function rollDay() {
    var k = todayKey();
    if (!state.today || state.today.date !== k) {
      state.today = { date: k, byBook: {} };
      saveState();
    }
  }

  function todayOf(bookId) {
    rollDay();
    if (!state.today.byBook[bookId]) {
      state.today.byBook[bookId] = { newLearned: 0, reviewed: 0, seconds: 0 };
    }
    return state.today.byBook[bookId];
  }

  function progressOf(bookId) {
    if (!state.progress[bookId]) state.progress[bookId] = {};
    return state.progress[bookId];
  }

  // ---------------- 词书 ----------------
  function flatten(b) {
    if (!b._flat) {
      b._flat = b.units.reduce(function (acc, u) {
        return acc.concat(u.words.map(function (w) {
          return Object.assign({ unitId: u.id, unitName: u.name }, w);
        }));
      }, []);
    }
    return b._flat;
  }

  function findBook(id) {
    for (var i = 0; i < books.length; i++) if (books[i].id === id) return books[i];
    return null;
  }

  function selectBook(id) {
    var b = findBook(id);
    if (!b) return;
    book = b;
    state.currentBook = b.id;
    saveState();
    document.body.setAttribute('data-lang', b.lang || '');
    document.title = b.name + ' · 单词';
    updateVoiceTip();
    renderHome();
  }

  // ---------------- 队列 ----------------
  function dueList() {
    if (!book) return [];
    var prog = progressOf(book.id);
    var now = Date.now();
    return flatten(book).filter(function (w) {
      var r = prog[w.id];
      return r && r.level < MAX_LEVEL && r.due <= now;
    });
  }

  function newList() {
    if (!book) return [];
    var prog = progressOf(book.id);
    return flatten(book).filter(function (w) { return !prog[w.id]; });
  }

  function planNew() {
    if (!book) return 0;
    var left = Math.max(0, state.dailyNew - todayOf(book.id).newLearned);
    return Math.min(left, newList().length);
  }

  // ---------------- 发音 ----------------
  function pickVoices() {
    if (!('speechSynthesis' in window)) return;
    var list = window.speechSynthesis.getVoices() || [];
    if (!list.length) return;
    voicesReady = true;
    voiceMap = {};
    list.forEach(function (v) {
      var key = (v.lang || '').toLowerCase().split('-')[0];
      if (key && !voiceMap[key]) voiceMap[key] = v;
    });
    updateVoiceTip();
  }

  var voiceTipShown = false;

  function updateVoiceTip() {
    if (!book || !voicesReady || voiceTipShown) return;
    var key = (book.lang || '').toLowerCase().split('-')[0];
    if (!voiceMap[key]) {
      voiceTipShown = true;
      toast('这台设备没有' + (book.language || '') + '语音包，可能没有声音');
    }
  }

  function speak(text, rate, lang) {
    if (!('speechSynthesis' in window) || !text) return;
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = lang || (book && book.lang) || 'ko-KR';
      u.rate = rate || 0.85;
      var key = (u.lang || '').toLowerCase().split('-')[0];
      if (voiceMap[key]) u.voice = voiceMap[key];
      window.speechSynthesis.speak(u);
    } catch (e) { /* ignore */ }
  }

  if ('speechSynthesis' in window) {
    pickVoices();
    window.speechSynthesis.onvoiceschanged = pickVoices;
  }

  // ---------------- 首页 ----------------
  function renderHome() {
    if (!book) return;
    var prog = progressOf(book.id);
    var all = flatten(book);
    var learned = all.filter(function (w) { return prog[w.id]; }).length;
    var today = todayOf(book.id);

    document.getElementById('book-cover').textContent = book.short || book.name;
    document.getElementById('book-name').textContent = book.name;
    document.getElementById('book-src').textContent = book.desc || (book.language || '');
    document.getElementById('book-bar').style.width =
      (all.length ? Math.round(learned / all.length * 100) : 0) + '%';
    document.getElementById('book-count').textContent = learned + '/' + all.length + ' 词';

    document.getElementById('ov-streak').textContent = (state.days || []).length + '天';
    document.getElementById('ov-new').textContent = today.newLearned + '词';
    document.getElementById('ov-review').textContent = today.reviewed + '词';
    document.getElementById('ov-min').textContent = Math.floor(today.seconds / 60) + '分钟';

    var pn = planNew();
    var pr = dueList().length;
    document.getElementById('plan-new').textContent = pn;
    document.getElementById('plan-review').textContent = pr;

    var btnLearn = document.getElementById('btn-learn');
    btnLearn.disabled = pn === 0;
    btnLearn.textContent = pn === 0 ? '新词已学完' : '学习新词';

    var btnReview = document.getElementById('btn-review');
    btnReview.disabled = pr === 0;
    btnReview.textContent = pr === 0 ? '暂无复习' : '复习单词';
  }

  // ---------------- 视图 ----------------
  function showView(name) {
    ['home', 'study', 'quiz', 'list', 'done', 'error', 'listen', 'speak', 'me'].forEach(function (n) {
      document.getElementById('view-' + n).classList.toggle('active', n === name);
    });

    var bars = (name === 'home' || name === 'listen' || name === 'speak' || name === 'me');
    document.getElementById('main-tabbar').classList.toggle('hidden', !bars);

    var tabs = document.querySelectorAll('#main-tabbar .tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('active', tabs[i].getAttribute('data-view') === name);
    }

    window.scrollTo(0, 0);
    if (name === 'home') renderHome();
    if (name === 'listen') renderListen();
    if (name === 'speak') renderSpeak();
    if (name === 'me') renderMe();
  }

  // ---------------- 收藏 ----------------
  function isFav(id) {
    return !!(state.favorites && state.favorites[id]);
  }

  function toggleFav(id) {
    if (!state.favorites) state.favorites = {};
    if (state.favorites[id]) delete state.favorites[id];
    else state.favorites[id] = 1;
    saveState();
    return !!state.favorites[id];
  }

  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1800);
  }

  // ---------------- 学习流程 ----------------
  function startSession(mode) {
    var items = mode === 'learn' ? newList().slice(0, planNew()) : dueList().slice(0, state.dailyReview);
    if (!items.length) { toast('今天没有要' + (mode === 'learn' ? '学的新词' : '复习的词') + '了'); return; }
    session = {
      mode: mode,
      items: items,
      index: 0,
      known: 0,
      unknown: 0,
      start: Date.now(),
      stage: 'front'
    };
    if (mode === 'review') showQuiz();
    else showFront();
  }

  function currentWord() { return session.items[session.index]; }

  function updateCounter() {
    var txt = (session.index + 1) + '/' + session.items.length;
    document.getElementById('st-count').textContent = txt;
    document.getElementById('qz-count').textContent = txt;
  }

  function showFront() {
    var w = currentWord();
    session.stage = 'front';
    session.answered = false;
    updateCounter();
    document.getElementById('st-roman').textContent = w.roman || '';
    document.getElementById('st-word').textContent = w.word;

    var exs = exampleList(w);
    var exBox = document.getElementById('stf-ex');
    if (exs.length) {
      exBox.style.display = 'flex';
      document.getElementById('stf-ex-ko').textContent = exs[0].ko || '';
    } else {
      exBox.style.display = 'none';
    }

    document.getElementById('st-front').style.display = 'block';
    var sheetEl = document.getElementById('st-detail');
    sheetEl.classList.remove('show');
    sheetEl.style.transform = '';
    sheetEl.style.display = 'none';
    document.getElementById('dt-mask').classList.remove('show');
    document.getElementById('st-bottom-front').style.display = 'flex';
    document.getElementById('st-bottom-detail').style.display = 'none';
    showView('study');
  }

  function showQuiz() {
    var w = currentWord();
    session.stage = 'quiz';
    updateCounter();
    document.getElementById('qz-roman').textContent = w.roman || '';
    document.getElementById('qz-word').textContent = w.word;

    var exEl = document.getElementById('qz-example');
    if (w.examples && w.examples.length) {
      exEl.textContent = w.examples[0].ko;
      exEl.style.display = 'block';
    } else {
      exEl.style.display = 'none';
    }

    var opts = buildOptions(w);
    var box = document.getElementById('qz-options');
    box.innerHTML = '';
    opts.forEach(function (o) {
      var b = document.createElement('button');
      b.className = 'option';
      var p = document.createElement('span');
      p.className = 'p';
      p.textContent = (o.pos && o.pos !== '其他') ? o.pos : '';
      var c = document.createElement('span');
      c.className = 'c';
      c.textContent = o.cn;
      b.appendChild(p);
      b.appendChild(c);
      b.addEventListener('click', function () { pickOption(b, o, w); });
      box.appendChild(b);
    });
    showView('quiz');
  }

  function buildOptions(w) {
    var pool = flatten(book).filter(function (x) {
      return x.id !== w.id && x.cn && x.cn !== w.cn;
    });
    var same = pool.filter(function (x) { return x.pos === w.pos; });
    var others = pool.filter(function (x) { return x.pos !== w.pos; });
    var pick = shuffle(same).concat(shuffle(others)).slice(0, 3).map(function (x) {
      return { cn: x.cn, pos: x.pos, correct: false };
    });
    pick.push({ cn: w.cn, pos: w.pos, correct: true });
    return shuffle(pick);
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function pickOption(btn, opt, w) {
    if (!session || session.stage !== 'quiz') return;
    var buttons = document.querySelectorAll('#qz-options .option');
    for (var i = 0; i < buttons.length; i++) buttons[i].style.pointerEvents = 'none';
    if (opt.correct) {
      btn.classList.add('right');
      submit(true);
      setTimeout(function () { showDetail(); }, 520);
    } else {
      btn.classList.add('wrong');
      for (var k = 0; k < buttons.length; k++) {
        if (buttons[k].querySelector('.c').textContent === w.cn) buttons[k].classList.add('right');
      }
      submit(false);
      setTimeout(function () { showDetail(); }, 780);
    }
  }

  function submit(known) {
    var w = currentWord();
    var prog = progressOf(book.id);
    var existing = prog[w.id];
    var isNew = !existing;
    var rec = existing || { level: 0, due: 0, seen: 0, wrong: 0 };

    rec.seen += 1;
    if (known === 'fuzzy') {
      rec.due = Date.now() + DAY;
      session.fuzzy = (session.fuzzy || 0) + 1;
    } else if (known) {
      rec.level = Math.min(rec.level + 1, MAX_LEVEL);
      rec.due = Date.now() + INTERVALS[rec.level - 1] * DAY;
      session.known += 1;
    } else {
      rec.level = 0;
      rec.wrong += 1;
      rec.due = Date.now() + DAY;
      session.unknown += 1;
    }
    prog[w.id] = rec;

    var today = todayOf(book.id);
    if (isNew) today.newLearned += 1;
    else today.reviewed += 1;

    if ((state.days || []).indexOf(todayKey()) === -1) {
      state.days = (state.days || []).concat(todayKey());
    }
    saveState();
  }

  function fmtDate(ts) {
    var d = new Date(ts);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' +
      ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }

  function showDetail(answered) {
    var w = currentWord();
    session.stage = 'detail';
    if (answered !== false) session.answered = true;
    updateCounter();
    showView('study');

    document.getElementById('st-front').style.display = 'none';
    var sheet = document.getElementById('st-detail');
    sheet.style.display = 'block';
    sheet.scrollTop = 0;
    sheet.style.transform = '';
    void sheet.offsetHeight;
    sheet.classList.add('show');
    document.getElementById('dt-mask').classList.add('show');

    document.getElementById('dt-booktag').textContent = book.short || book.name;
    document.getElementById('dt-bookname').textContent = '词库: ' + book.name;

    var catEl = document.getElementById('dt-cat');
    if (w.category) {
      catEl.textContent = '类别: ' + w.category;
      catEl.style.display = '';
    } else {
      catEl.style.display = 'none';
    }

    var star = document.getElementById('dt-star');
    star.classList.toggle('on', isFav(w.id));
    star.onclick = function () {
      var on = toggleFav(w.id);
      star.classList.toggle('on', on);
      toast(on ? '已收藏' : '已取消收藏');
    };

    document.getElementById('dt-word').textContent = w.word;
    document.getElementById('dt-roman').textContent = w.roman || '';

    var ipa = document.getElementById('dt-ipa');
    if (w.ipa) {
      ipa.textContent = '[' + w.ipa + ']';
      ipa.style.display = '';
    } else {
      ipa.style.display = 'none';
    }

    document.getElementById('dt-pos').textContent = (w.pos && w.pos !== '其他') ? w.pos : '';
    document.getElementById('dt-cn').textContent = w.cn || '';

    renderStatus(w);
    renderExamples(w);
    renderFamily(w);
    renderParticles(w);
    renderMnemonic(w);
    renderAnalysis(w);
    renderRelatedWords(w);
    renderColl(w);
    renderRel(w);
    renderSpoken(w);
    renderCulture(w);
    initCollapse();

    if (session.answered) {
      document.getElementById('st-bottom-front').style.display = 'none';
      document.getElementById('st-bottom-detail').style.display = 'flex';
    } else {
      document.getElementById('st-bottom-front').style.display = 'flex';
      document.getElementById('st-bottom-detail').style.display = 'none';
    }
    speak(w.word);
  }

  function revealDetail() {
    if (!session || session.stage !== 'front') return;
    showDetail(false);
  }

  function closeDetail() {
    if (session && session.answered) return;
    var sheet = document.getElementById('st-detail');
    sheet.classList.remove('show');
    document.getElementById('dt-mask').classList.remove('show');
    setTimeout(function () {
      sheet.style.display = 'none';
      sheet.style.transform = '';
      if (session && session.stage === 'detail' && !session.answered) {
        session.stage = 'front';
        document.getElementById('st-front').style.display = 'block';
      }
    }, 300);
  }

  function renderStatus(w) {
    var box = document.getElementById('dt-status');
    box.innerHTML = '';
    var rec = progressOf(book.id)[w.id];
    if (!rec) {
      var s = document.createElement('span');
      s.textContent = '新词 · 还没学过';
      box.appendChild(s);
      return;
    }
    var b = document.createElement('b');
    b.textContent = rec.level >= MAX_LEVEL ? '已掌握' : (rec.level > 0 ? '复习中' : '待复习');
    box.appendChild(b);

    var t = document.createElement('span');
    if (rec.level >= MAX_LEVEL) t.textContent = '已连续答对 ' + MAX_LEVEL + ' 次';
    else if (rec.due && rec.due > Date.now()) t.textContent = '下次复习 ' + fmtDate(rec.due);
    else t.textContent = '现在可以复习';
    box.appendChild(t);
  }

  function exampleList(w) {
    if (w.examples && w.examples.length) return w.examples;
    if (w.example) return [{ ko: w.example, cn: w.example_cn || '' }];
    return [];
  }

  function renderExamples(w) {
    var box = document.getElementById('dt-examples');
    box.innerHTML = '';
    var list = exampleList(w);
    if (!list.length) {
      box.innerHTML = '<p class="note">这个词还没有例句</p>';
      return;
    }
    list.forEach(function (e) {
      var row = document.createElement('div');
      row.className = 'exrow';

      var txt = document.createElement('div');
      txt.className = 'txt';
      var ko = document.createElement('div');
      ko.className = 'ko';
      ko.innerHTML = highlight(e.ko || '', w.word);
      txt.appendChild(ko);
      if (e.cn) {
        var cn = document.createElement('div');
        cn.className = 'cn';
        cn.textContent = e.cn;
        txt.appendChild(cn);
      }

      var sp = document.createElement('button');
      sp.className = 'speaker sm';
      sp.textContent = '🔊';
      sp.onclick = function () { speak(e.ko || w.word); };

      row.appendChild(txt);
      row.appendChild(sp);
      box.appendChild(row);
    });
  }

  function kvChip(text, cls) {
    var s = document.createElement('span');
    s.className = 'chip' + (cls ? ' ' + cls : '');
    s.textContent = text;
    return s;
  }

  function kvRow(label, content) {
    var r = document.createElement('div');
    r.className = 'kv';
    var k = document.createElement('span');
    k.className = 'k';
    k.textContent = label;
    var v = document.createElement('span');
    v.className = 'v';
    if (typeof content === 'string') v.textContent = content;
    else v.appendChild(content);
    r.appendChild(k);
    r.appendChild(v);
    return r;
  }

  function renderFamily(w) {
    var block = document.getElementById('dt-family-block');
    var fam = w.family || [];
    var conj = w.conjugations || [];
    var conf = w.confusables || [];
    var hasAny = w.roman || w.origin || w.frequency || w.stem ||
                 conj.length || conf.length || fam.length;
    if (!hasAny) { block.style.display = 'none'; return; }
    block.style.display = '';

    var box = document.getElementById('dt-family');
    box.innerHTML = '';

    if (w.roman) box.appendChild(kvRow('罗马音', kvChip(w.roman)));

    if (w.origin) {
      var oc = 'green';
      if (w.origin.indexOf('汉字') > -1) oc = 'purple';
      box.appendChild(kvRow('词源', kvChip(w.origin, oc)));
    }
    if (w.frequency) box.appendChild(kvRow('词频', kvChip(w.frequency, 'purple')));
    if (w.stem) box.appendChild(kvRow('词干', w.stem));

    if (conj.length) {
      var cv = document.createElement('span');
      conj.forEach(function (c, i) {
        if (i) cv.appendChild(document.createTextNode(' · '));
        cv.appendChild(document.createTextNode(c.ko + (c.cn ? '（' + c.cn + '）' : '')));
      });
      box.appendChild(kvRow('活用', cv));
    }

    if (conf.length) {
      var cw = document.createElement('span');
      conf.forEach(function (c) {
        cw.appendChild(kvChip(((c.ko || '') + ' ' + (c.cn || '')).trim(), 'pink'));
      });
      box.appendChild(kvRow('易混词', cw));
    }

    fam.forEach(function (f) {
      var row = document.createElement('div');
      row.className = 'famitem';
      if (f.pos) {
        var p = document.createElement('span');
        p.className = 'p';
        p.textContent = f.pos;
        row.appendChild(p);
      }
      var wd = document.createElement('span');
      wd.className = 'w';
      wd.textContent = f.word || f.ko || '';
      row.appendChild(wd);
      if (f.cn) {
        var c = document.createElement('span');
        c.className = 'c';
        c.textContent = f.cn;
        row.appendChild(c);
      }
      box.appendChild(row);
    });
  }

  function renderParticles(w) {
    var block = document.getElementById('dt-particle-block');
    var list = w.particles || [];
    if (!list.length) { block.style.display = 'none'; return; }
    block.style.display = '';
    var box = document.getElementById('dt-particles');
    box.innerHTML = '';
    list.forEach(function (p) {
      var d = document.createElement('div');
      d.className = 'partitem';
      var b = document.createElement('b');
      b.textContent = p.slot + '：';
      d.appendChild(b);
      d.appendChild(document.createTextNode(p.form || ''));
      box.appendChild(d);
    });
  }

  function renderMnemonic(w) {
    var block = document.getElementById('dt-mnemonic-block');
    if (!w.mnemonic) { block.style.display = 'none'; return; }
    block.style.display = '';
    document.getElementById('dt-mnemonic').textContent = w.mnemonic;
  }

  function renderRelatedWords(w) {
    var block = document.getElementById('dt-related-block');
    var list = w.relatedWords || [];
    if (!list.length) { block.style.display = 'none'; return; }
    block.style.display = '';
    var box = document.getElementById('dt-related');
    box.innerHTML = '';
    var p = document.createElement('div');
    p.className = 'relflow';
    list.forEach(function (r) {
      var b = document.createElement('b');
      b.textContent = r.ko || r.word || '';
      p.appendChild(b);
      if (r.cn) {
        var c = document.createElement('span');
        c.className = 'd';
        c.textContent = r.cn + '；';
        p.appendChild(c);
      } else {
        p.appendChild(document.createTextNode('；'));
      }
      p.appendChild(document.createTextNode(' '));
    });
    box.appendChild(p);
  }

  function renderAnalysis(w) {
    var block = document.getElementById('dt-analysis-block');
    var list = w.analysis || [];
    if (!list.length) { block.style.display = 'none'; return; }
    block.style.display = '';
    var box = document.getElementById('dt-analysis');
    box.innerHTML = '';
    list.forEach(function (a) {
      var d = document.createElement('div');
      d.className = 'ana-item';
      var b = document.createElement('b');
      b.textContent = a.word || '';
      d.appendChild(b);
      d.appendChild(document.createTextNode(a.note || ''));
      box.appendChild(d);
    });
  }

  function initCollapse() {
    var secs = document.querySelectorAll('#st-detail .sec.card');
    for (var i = 0; i < secs.length; i++) {
      var sec = secs[i];
      var head = sec.querySelector('.sec-head');
      if (!head || head.querySelector('.chev')) continue;
      var chev = document.createElement('span');
      chev.className = 'chev';
      chev.textContent = '⌃';
      head.appendChild(chev);
      head.addEventListener('click', function (e) {
        e.currentTarget.parentNode.classList.toggle('collapsed');
      });
    }
  }

  function renderColl(w) {
    var block = document.getElementById('dt-coll-block');
    var list = w.collocations || [];
    if (!list.length) { block.style.display = 'none'; return; }
    block.style.display = '';
    var ul = document.getElementById('dt-coll');
    ul.innerHTML = '';
    list.forEach(function (c) {
      var li = document.createElement('li');
      li.textContent = c.cn ? (c.ko + ' = ' + c.cn) : c.ko;
      ul.appendChild(li);
    });
  }

  function fillRel(id, list) {
    var box = document.getElementById(id);
    box.innerHTML = '';
    list.forEach(function (x) {
      var d = document.createElement('div');
      d.className = 'relitem';
      if (typeof x === 'string') {
        d.textContent = x;
      } else {
        d.textContent = x.word || x.ko || '';
        if (x.cn) {
          var c = document.createElement('div');
          c.className = 'cn';
          c.textContent = '(' + x.cn + ')';
          d.appendChild(c);
        }
      }
      box.appendChild(d);
    });
  }

  function renderRel(w) {
    var syn = w.synonyms || [];
    var ant = w.antonyms || [];
    fillRel('dt-syn', syn);
    fillRel('dt-ant', ant);
    document.getElementById('dt-syn-block').style.display = syn.length ? '' : 'none';
    document.getElementById('dt-ant-block').style.display = ant.length ? '' : 'none';
    document.getElementById('dt-rel-block').style.display = (syn.length || ant.length) ? 'flex' : 'none';
  }

  function renderSpoken(w) {
    var block = document.getElementById('dt-spoken-block');
    var s = w.spoken;
    if (!s) { block.style.display = 'none'; return; }
    block.style.display = '';
    var box = document.getElementById('dt-spoken');
    box.innerHTML = '';
    if (s.phrase) {
      var p = document.createElement('div');
      p.style.fontWeight = '600';
      p.style.marginBottom = '6px';
      p.textContent = s.phrase;
      box.appendChild(p);
    }
    var n = document.createElement('p');
    n.className = 'note';
    n.textContent = s.note || '';
    box.appendChild(n);
  }

  function renderCulture(w) {
    var block = document.getElementById('dt-culture-block');
    if (!w.culture) { block.style.display = 'none'; return; }
    block.style.display = '';
    document.getElementById('dt-culture').textContent = w.culture;
  }

  function highlight(text, word) {
    if (!word) return escapeHtml(text);
    var safeWord = escapeHtml(word);
    var safeText = escapeHtml(text);
    return safeText.split(safeWord).join('<em>' + safeWord + '</em>');
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function nextWord() {
    session.index += 1;
    if (session.index >= session.items.length) return finishSession();
    if (session.mode === 'review') showQuiz();
    else showFront();
  }

  function finishSession() {
    var today = todayOf(book.id);
    var secs = Math.round((Date.now() - session.start) / 1000);
    today.seconds += secs;
    saveState();

    document.getElementById('done-text').innerHTML =
      '认识 <b>' + session.known + '</b> 个 · 模糊 <b>' + (session.fuzzy || 0) +
      '</b> 个 · 不认识 <b>' + session.unknown + '</b> 个<br>' +
      '今天新学 <b>' + today.newLearned + '</b> 词，复习 <b>' + today.reviewed + '</b> 词';
    session = null;
    showView('done');
  }

  // ---------------- 词表 ----------------
  function renderList(keyword) {
    var body = document.getElementById('ls-body');
    body.innerHTML = '';
    var kw = (keyword || '').trim().toLowerCase();
    var prog = progressOf(book.id);

    book.units.forEach(function (u) {
      var words = u.words.filter(function (w) {
        if (!kw) return true;
        return w.word.indexOf(kw) > -1 ||
               (w.cn || '').toLowerCase().indexOf(kw) > -1 ||
               (w.roman || '').toLowerCase().indexOf(kw) > -1;
      });
      if (!words.length) return;

      var head = document.createElement('div');
      head.className = 'unit-head';
      head.textContent = u.name + ' · ' + words.length + ' 词';
      body.appendChild(head);

      words.forEach(function (w) {
        var row = document.createElement('div');
        row.className = 'wrow';

        var dot = document.createElement('span');
        dot.className = 'dot' + (prog[w.id] ? ' lv' : '');

        var left = document.createElement('div');
        var wd = document.createElement('div');
        wd.className = 'w';
        wd.textContent = w.word;
        var rm = document.createElement('div');
        rm.className = 'r';
        rm.textContent = w.roman || '';
        left.appendChild(wd);
        left.appendChild(rm);

        var cn = document.createElement('div');
        cn.className = 'c';
        cn.textContent = w.cn || '';

        row.appendChild(dot);
        row.appendChild(left);
        row.appendChild(cn);
        row.addEventListener('click', function () { speak(w.word); });
        body.appendChild(row);
      });
    });

    if (!body.children.length) {
      var p = document.createElement('div');
      p.className = 'empty';
      p.textContent = '没有找到匹配的单词';
      body.appendChild(p);
    }
  }

  // ---------------- 弹层 ----------------
  function openSheet(id) { document.getElementById(id).classList.add('show'); }
  function closeSheet(id) { document.getElementById(id).classList.remove('show'); }

  function openSettings() {
    document.getElementById('set-daily').value = String(state.dailyNew);
    document.getElementById('set-review').value = String(state.dailyReview);
    openSheet('sheet-settings');
  }

  function exportBackup() {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '背单词-备份-' + todayKey() + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('已导出备份');
  }

  function renderBookSheet() {
    var body = document.getElementById('books-body');
    body.innerHTML = '';
    books.forEach(function (b) {
      var prog = progressOf(b.id);
      var all = flatten(b);
      var learned = all.filter(function (w) { return prog[w.id]; }).length;

      var item = document.createElement('div');
      item.className = 'sheet-item' + (book && b.id === book.id ? ' on' : '');

      var cover = document.createElement('div');
      cover.className = 'cover';
      cover.textContent = b.short || b.name;

      var meta = document.createElement('div');
      var nm = document.createElement('div');
      nm.className = 'nm';
      nm.textContent = b.name;
      var sub = document.createElement('div');
      sub.className = 'sub';
      sub.textContent = (b.desc || b.language || '') + ' · ' + all.length + ' 词';
      meta.appendChild(nm);
      meta.appendChild(sub);

      var right = document.createElement('div');
      right.className = 'right';
      right.textContent = learned + '/' + all.length;

      item.appendChild(cover);
      item.appendChild(meta);
      item.appendChild(right);
      item.addEventListener('click', function () {
        selectBook(b.id);
        renderBookSheet();
        closeSheet('sheet-books');
        toast('已切换到 ' + b.name);
      });
      body.appendChild(item);
    });
  }

  // ---------------- 听力 ----------------
  var playTimer = null;
  var playToken = 0;

  function renderListen() {
    var body = document.getElementById('listen-body');
    body.innerHTML = '';

    var groups = [
      { title: '今天要学的新词', desc: '还没学过，先听一遍再学', items: newList().slice(0, planNew()) },
      { title: '待复习的词', desc: '到期该复习了，适合通勤盲听', items: dueList().slice(0, state.dailyReview) }
    ];

    groups.forEach(function (g) {
      var card = document.createElement('div');
      card.className = 'card listen-card';

      var t = document.createElement('div');
      t.className = 't';
      t.textContent = g.title;

      var d = document.createElement('div');
      d.className = 'd';
      d.textContent = g.desc + ' · ' + g.items.length + ' 词';

      var acts = document.createElement('div');
      acts.className = 'listen-actions';

      var play = document.createElement('button');
      play.className = 'btn btn-primary';
      play.textContent = '▶ 开始听';
      play.disabled = !g.items.length;
      play.onclick = function () { playGroup(g.items, g.title); };

      var stop = document.createElement('button');
      stop.className = 'btn btn-ghost';
      stop.textContent = '■ 停止';
      stop.onclick = stopPlay;

      acts.appendChild(play);
      acts.appendChild(stop);

      card.appendChild(t);
      card.appendChild(d);
      card.appendChild(acts);
      body.appendChild(card);
    });

    var now = document.createElement('p');
    now.className = 'note';
    now.id = 'listen-now';
    now.style.padding = '10px 4px 4px';
    body.appendChild(now);

    var tip = document.createElement('p');
    tip.className = 'note';
    tip.style.padding = '6px 4px 0';
    tip.textContent = '每个词间隔约 2 秒，用的是系统语音包。手机上如果没声音，去 设置 → 辅助功能 → 朗读内容 下载韩语语音。';
    body.appendChild(tip);
  }

  function stopPlay() {
    playToken += 1;
    clearTimeout(playTimer);
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setPlaying('');
  }

  function setPlaying(text) {
    var el = document.getElementById('listen-now');
    if (!el) return;
    el.textContent = text;
    el.className = text ? 'note playing' : 'note';
  }

  function playGroup(items, title) {
    stopPlay();
    if (!items.length) { toast('这组没有词'); return; }
    var token = playToken;
    var i = 0;

    (function step() {
      if (token !== playToken || i >= items.length) { stopPlay(); return; }
      var w = items[i];
      setPlaying('正在播放 ' + (i + 1) + '/' + items.length + '：' + w.word);
      speak(w.word);
      i += 1;
      playTimer = setTimeout(step, 2200);
    })();

    toast(title + ' · ' + items.length + ' 词');
  }

  // ---------------- 口语 ----------------
  var speakScene = -1;
  var speakIndex = 0;
  var countTimer = null;

  function stopCount() {
    clearInterval(countTimer);
    countTimer = null;
  }

  function renderSpeak() {
    var body = document.getElementById('speak-body');
    body.innerHTML = '';
    var data = window.VOCAB_PHRASES || [];

    if (!data.length) {
      var empty = document.createElement('p');
      empty.className = 'note';
      empty.textContent = '没有加载到口语库（data/phrases.js）。';
      body.appendChild(empty);
      return;
    }

    if (speakScene < 0) {
      data.forEach(function (g, i) {
        var card = document.createElement('div');
        card.className = 'card listen-card';

        var t = document.createElement('div');
        t.className = 't';
        t.textContent = g.scene;

        var d = document.createElement('div');
        d.className = 'd';
        d.textContent = g.sentences.length + ' 句常用表达';

        var acts = document.createElement('div');
        acts.className = 'listen-actions';
        var b = document.createElement('button');
        b.className = 'btn btn-primary';
        b.textContent = '开始跟读';
        b.onclick = function () {
          speakScene = i;
          speakIndex = 0;
          renderSpeak();
        };
        acts.appendChild(b);

        card.appendChild(t);
        card.appendChild(d);
        card.appendChild(acts);
        body.appendChild(card);
      });
      return;
    }

    var group = data[speakScene];
    if (!group) { speakScene = -1; renderSpeak(); return; }
    var item = group.sentences[speakIndex];

    var card = document.createElement('div');
    card.className = 'card sec';

    var meta = document.createElement('div');
    meta.className = 'phrase-meta';
    meta.textContent = group.scene + ' · 第 ' + (speakIndex + 1) + '/' + group.sentences.length + ' 句';
    card.appendChild(meta);

    var ko = document.createElement('div');
    ko.className = 'phrase-ko';
    ko.textContent = item.ko;
    card.appendChild(ko);

    if (item.roman) {
      var ro = document.createElement('div');
      ro.className = 'pron';
      ro.textContent = item.roman;
      card.appendChild(ro);
    }

    var cn = document.createElement('div');
    cn.className = 'phrase-cn';
    cn.textContent = item.cn;
    card.appendChild(cn);

    if (item.tip) {
      var tip = document.createElement('p');
      tip.className = 'note';
      tip.style.marginTop = '10px';
      tip.textContent = item.tip;
      card.appendChild(tip);
    }

    var btns = document.createElement('div');
    btns.className = 'phrase-btns';

    var normal = document.createElement('button');
    normal.className = 'btn btn-ghost';
    normal.textContent = '▶ 正常';
    normal.onclick = function () { speak(item.ko, 0.92, 'ko-KR'); };

    var slow = document.createElement('button');
    slow.className = 'btn btn-ghost';
    slow.textContent = '🐢 慢速';
    slow.onclick = function () { speak(item.ko, 0.55, 'ko-KR'); };

    var shadow = document.createElement('button');
    shadow.className = 'btn btn-primary';
    shadow.textContent = '跟读 3 秒';
    shadow.onclick = function () {
      stopCount();
      var n = 3;
      shadow.textContent = '跟读 ' + n + ' 秒';
      countTimer = setInterval(function () {
        n -= 1;
        if (n <= 0) {
          stopCount();
          shadow.textContent = '跟读 3 秒';
          speak(item.ko, 0.92, 'ko-KR');
        } else {
          shadow.textContent = '跟读 ' + n + ' 秒';
        }
      }, 1000);
    };

    btns.appendChild(normal);
    btns.appendChild(slow);
    btns.appendChild(shadow);
    card.appendChild(btns);

    var nav = document.createElement('div');
    nav.className = 'phrase-nav';

    var prev = document.createElement('button');
    prev.className = 'chip-btn';
    prev.textContent = '‹ 上一句';
    prev.onclick = function () {
      stopCount();
      speakIndex = (speakIndex - 1 + group.sentences.length) % group.sentences.length;
      renderSpeak();
    };

    var back = document.createElement('button');
    back.className = 'chip-btn';
    back.textContent = '场景列表';
    back.onclick = function () {
      stopCount();
      speakScene = -1;
      renderSpeak();
    };

    var next = document.createElement('button');
    next.className = 'chip-btn';
    next.textContent = '下一句 ›';
    next.onclick = function () {
      stopCount();
      speakIndex = (speakIndex + 1) % group.sentences.length;
      renderSpeak();
    };

    nav.appendChild(prev);
    nav.appendChild(back);
    nav.appendChild(next);
    card.appendChild(nav);

    body.appendChild(card);

    var note = document.createElement('p');
    note.className = 'note';
    note.style.padding = '10px 4px 0';
    note.textContent = '跟着读一遍，用「慢速」听清每个音，再用「正常」对一遍节奏。';
    body.appendChild(note);
  }

  // ---------------- 我的 ----------------
  function mkSec(title) {
    var c = document.createElement('div');
    c.className = 'sec card';
    if (title) {
      var h = document.createElement('div');
      h.className = 'sec-head';
      h.textContent = title;
      c.appendChild(h);
    }
    return c;
  }

  function mkRow(label, value, onClick) {
    var d = document.createElement('div');
    d.className = 'field';
    d.style.borderBottom = '0';
    d.style.padding = '12px 0';

    var k = document.createElement('span');
    k.className = 'k';
    k.textContent = label;

    var v = document.createElement('span');
    v.style.color = '#9C968B';
    v.style.fontSize = '14px';
    v.textContent = value;

    d.appendChild(k);
    d.appendChild(v);
    if (onClick) {
      d.style.cursor = 'pointer';
      d.addEventListener('click', onClick);
    }
    return d;
  }

  function renderMe() {
    var body = document.getElementById('me-body');
    body.innerHTML = '';

    var prog = book ? progressOf(book.id) : {};
    var all = book ? flatten(book) : [];
    var learned = all.filter(function (w) { return prog[w.id]; }).length;
    var mastered = all.filter(function (w) { return prog[w.id] && prog[w.id].level >= MAX_LEVEL; }).length;
    var favs = Object.keys(state.favorites || {}).length;

    var stat = mkSec('学习统计');
    var grid = document.createElement('div');
    grid.className = 'overview-grid';
    [[learned, '已学词'], [mastered, '已掌握'], [(state.days || []).length + '天', '累计打卡'], [favs, '收藏']]
      .forEach(function (p) {
        var it = document.createElement('div');
        it.className = 'ov-item';
        var n = document.createElement('div');
        n.className = 'n';
        n.textContent = p[0];
        var l = document.createElement('div');
        l.className = 'l';
        l.textContent = p[1];
        it.appendChild(n);
        it.appendChild(l);
        grid.appendChild(it);
      });
    stat.appendChild(grid);
    body.appendChild(stat);

    var set = mkSec('学习设置');
    set.appendChild(mkRow('每日新词上限', state.dailyNew + ' 词', function () { openSettings(); }));
    set.appendChild(mkRow('每日复习上限', (state.dailyReview >= 9999 ? '不限' : state.dailyReview + ' 词'), function () { openSettings(); }));
    set.appendChild(mkRow('当前词库', book ? book.name : '—', function () { renderBookSheet(); openSheet('sheet-books'); }));
    body.appendChild(set);

    var data = mkSec('数据');
    data.appendChild(mkRow('导出学习记录', 'JSON 备份', exportBackup));
    data.appendChild(mkRow('清空当前词库进度', '不可恢复', function () {
      if (!book) return;
      if (!window.confirm('清空《' + book.name + '》的全部学习进度？')) return;
      delete state.progress[book.id];
      saveState();
      renderMe();
      renderHome();
      toast('已清空');
    }));
    body.appendChild(data);

    var about = mkSec('关于');
    var p = document.createElement('p');
    p.className = 'note';
    p.textContent = '当前是本地模式：没有账号、没有云端，进度只存在这台设备上。换设备或清理浏览器数据会丢失，重要进度请用上面的「导出学习记录」备份。';
    about.appendChild(p);
    body.appendChild(about);
  }

  // ---------------- 在线词书 ----------------
  function addRemoteBook(url) {
    url = (url || '').trim();
    if (!/^https?:\/\//i.test(url)) { toast('请填 http(s) 开头的链接'); return; }
    if ((state.remotes || []).indexOf(url) > -1) { toast('这个链接已经添加过了'); return; }

    var before = (window.VOCAB_BOOKS || []).length;

    function done() {
      var list = window.VOCAB_BOOKS || [];
      if (list.length > before) {
        state.remotes = (state.remotes || []).concat(url);
        saveState();
        books = list;
        renderBookSheet();
        toast('已添加：' + list[list.length - 1].name);
      } else {
        toast('文件加载成功，但里面没有词书数据');
      }
    }

    if (/\.json(\?|$)/i.test(url)) {
      fetch(url)
        .then(function (r) { return r.json(); })
        .then(function (data) {
          window.VOCAB_BOOKS = window.VOCAB_BOOKS || [];
          window.VOCAB_BOOKS.push(data);
          done();
        })
        .catch(function () { toast('加载失败：检查链接，或对方服务器不允许跨域'); });
      return;
    }

    var s = document.createElement('script');
    s.src = url;
    s.onload = done;
    s.onerror = function () { toast('加载失败，检查链接是否正确'); };
    document.head.appendChild(s);
  }

  function loadRemotes() {
    (state.remotes || []).forEach(function (url) {
      var s = document.createElement('script');
      s.src = url;
      s.onload = function () {
        books = window.VOCAB_BOOKS || books;
        if (state.currentBook) {
          var t = findBook(state.currentBook);
          if (t && book && t.id !== book.id) selectBook(t.id);
        }
        renderBookSheet();
      };
      document.head.appendChild(s);
    });
  }

  // ---------------- 事件 ----------------
  function bindEvents() {
    document.getElementById('btn-learn').addEventListener('click', function () { startSession('learn'); });
    document.getElementById('btn-review').addEventListener('click', function () { startSession('review'); });

    document.getElementById('open-list').addEventListener('click', function () {
      document.getElementById('ls-input').value = '';
      renderList('');
      showView('list');
    });
    document.getElementById('btn-open-list').addEventListener('click', function () {
      document.getElementById('ls-input').value = '';
      renderList('');
      showView('list');
    });
    document.getElementById('ls-back').addEventListener('click', function () { showView('home'); });
    document.getElementById('ls-input').addEventListener('input', function (e) {
      renderList(e.target.value);
    });

    document.getElementById('btn-switch-book').addEventListener('click', function () {
      renderBookSheet();
      openSheet('sheet-books');
    });
    document.getElementById('books-cancel').addEventListener('click', function () { closeSheet('sheet-books'); });
    document.getElementById('books-close').addEventListener('click', function () { closeSheet('sheet-books'); });

    document.getElementById('btn-add-online').addEventListener('click', function () {
      var f = document.getElementById('online-form');
      f.style.display = (f.style.display === 'none' || !f.style.display) ? 'block' : 'none';
    });
    document.getElementById('btn-online-ok').addEventListener('click', function () {
      addRemoteBook(document.getElementById('online-url').value);
      document.getElementById('online-url').value = '';
    });

    document.getElementById('plan-settings').addEventListener('click', openSettings);
    document.getElementById('bell-btn').addEventListener('click', openSettings);
    document.getElementById('set-cancel').addEventListener('click', function () { closeSheet('sheet-settings'); });
    document.getElementById('set-close').addEventListener('click', function () {
      state.dailyNew = parseInt(document.getElementById('set-daily').value, 10) || 30;
      state.dailyReview = parseInt(document.getElementById('set-review').value, 10) || 100;
      saveState();
      closeSheet('sheet-settings');
      renderHome();
    });

    // 学习页
    document.getElementById('st-back').addEventListener('click', function () { showView('home'); });
    document.getElementById('st-speak').addEventListener('click', function () {
      if (session) speak(currentWord().word);
    });
    document.getElementById('btn-know').addEventListener('click', function () {
      if (!session) return;
      if (session.stage === 'detail') { submit(true); nextWord(); return; }
      showQuiz();
    });
    document.getElementById('btn-unknown').addEventListener('click', function () {
      if (!session) return;
      if (session.stage === 'detail') { submit(false); nextWord(); return; }
      submit(false);
      showDetail();
    });

    document.getElementById('btn-fuzzy').addEventListener('click', function () {
      if (!session) return;
      if (session.stage === 'detail') { submit('fuzzy'); nextWord(); return; }
      submit('fuzzy');
      showDetail();
    });
    document.getElementById('stf-reveal').addEventListener('click', revealDetail);
    document.getElementById('st-front').addEventListener('click', revealDetail);
    var wa = document.querySelector('.word-area');
    if (wa) wa.addEventListener('click', revealDetail);

    // 底部弹层：点遮罩关闭 + 下滑关闭
    document.getElementById('dt-mask').addEventListener('click', closeDetail);
    (function () {
      var sheet = document.getElementById('st-detail');
      var startY = 0, dy = 0, dragging = false;
      sheet.addEventListener('touchstart', function (e) {
        if (sheet.scrollTop > 0) return;
        dragging = true;
        dy = 0;
        startY = e.touches[0].clientY;
        sheet.style.transition = 'none';
      }, { passive: true });
      sheet.addEventListener('touchmove', function (e) {
        if (!dragging) return;
        dy = e.touches[0].clientY - startY;
        if (dy > 0) sheet.style.transform = 'translateY(' + dy + 'px)';
      }, { passive: true });
      sheet.addEventListener('touchend', function () {
        if (!dragging) return;
        dragging = false;
        sheet.style.transition = '';
        sheet.style.transform = '';
        if (dy > 110) closeDetail();
      });
    })();
    document.getElementById('stf-pron').addEventListener('click', function (e) {
      e.stopPropagation();
      if (session) speak(currentWord().word);
    });
    document.getElementById('stf-ex-speak').addEventListener('click', function (e) {
      e.stopPropagation();
      if (!session) return;
      var exs = exampleList(currentWord());
      speak(exs.length ? exs[0].ko : currentWord().word);
    });
    document.getElementById('st-front').addEventListener('click', function (e) {
      if (e.target.closest('button')) return;
      revealDetail();
    });
    document.getElementById('btn-next').addEventListener('click', nextWord);
    document.getElementById('dt-speak').addEventListener('click', function () {
      if (session) speak(currentWord().word);
    });

    // 选择题
    document.getElementById('qz-back').addEventListener('click', function () { showView('home'); });
    document.getElementById('qz-unknown').addEventListener('click', function () {
      if (!session || session.stage !== 'quiz') return;
      submit(false);
      showDetail();
    });

    document.getElementById('done-btn').addEventListener('click', function () { showView('home'); });

    document.getElementById('ov-export').addEventListener('click', exportBackup);

    document.getElementById('main-tabbar').addEventListener('click', function (e) {
      var t = e.target.closest('.tab');
      if (!t) return;
      var v = t.getAttribute('data-view');
      if (v) showView(v);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeSheet('sheet-books');
        closeSheet('sheet-settings');
      }
    });
  }

  // ---------------- 启动 ----------------
  function boot() {
    bindEvents();
    books = window.VOCAB_BOOKS || [];
    if (!books.length) {
      showView('error');
      return;
    }
    var target = findBook(state.currentBook) || books[0];
    selectBook(target.id);
    loadRemotes();
    showView('home');
  }

  boot();
})();
