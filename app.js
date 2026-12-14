/* APJML 본조사 설문 N=300 (FieldSpec R1.12 Part I, 자극 패키지 v13.3) - 자체 배포판
 * 응답자 문구는 survey_text.js(FieldSpec docx에서 자동 추출)에서만 가져온다.
 * 사양에 없는 안내 문구는 config.js 의 UI_TEXT 한 곳에만 있다.
 * 조건 이름은 이 파일에 없다: 서버가 자극 파일(중립 이름)과 블록 순서만 알려 준다.
 */
(function () {
  'use strict';
  var CFG = window.SURVEY_CONFIG || {};
  var UI = CFG.UI_TEXT || {};
  var T = window.SURVEY_TEXT;
  var FIELDS = window.SURVEY_FIELDS || [];
  var ITEMS = window.SURVEY_ITEMS || [];
  var REVIEW_PAGES = window.SURVEY_REVIEW_PAGES || [];
  var QS = new URLSearchParams(location.search);
  var MODE = QS.get('mode') === 'test' ? 'test' : 'live';
  var STORE = 'apjml_main_n300_r112_' + MODE;   // 옛 N=500(R1.8) 저장값과 섞이지 않게 새 이름
  var MIN_MS = Number(CFG.MIN_EXPOSURE_MS) || 25000;
  var ORDERS = T.block_orders;
  var MAIN_PAGES = 15;   // P0 P1 P2 STIM 6블록 PI WTP DIAG P4 P5 (모든 조건 같음)

  var SEC = {}, ITEM = {};
  T.sections.forEach(function (s) { SEC[s.code] = s; s.items.forEach(function (i) { ITEM[i.id] = i; }); });

  var $ = function (id) { return document.getElementById(id); };
  var content = $('content'), nextBtn = $('next'), barNote = $('bar-note'), progFill = $('progress-fill');
  var rvbar = $('rvbar'), overlay = $('overlay');
  var state = null, screens = [], cur = null, busy = false;

  /* ---------------- 도구 ---------------- */
  function now() { return Date.now(); }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined) return;
      if (k === 'text') e.textContent = v; else if (k === 'class') e.className = v; else e.setAttribute(k, v);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function ui(key, attrs) {
    var a = attrs || {};
    a['data-ui'] = key;
    a.text = String(UI[key] || '').replace('{EMAIL}', CFG.CONTACT_EMAIL || '');
    return a;
  }
  function logErr(where, e) {
    try { if (state) { state.errors.push({t: now(), w: where, m: String((e && e.message) || e).slice(0, 200)}); save(); } } catch (_) { /* */ }
  }
  function safe(where, fn) { return function () { try { return fn.apply(this, arguments); } catch (e) { logErr(where, e); } }; }
  function save() { if (!state) return; try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* 저장 불가: 진행은 계속 */ } }
  function load() { try { var s = localStorage.getItem(STORE); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function clearStore() { try { localStorage.removeItem(STORE); } catch (e) { /* */ } }
  function randHex(n) {
    var a = new Uint8Array(n), s = '';
    try { window.crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256); }
    for (var j = 0; j < n; j++) s += (a[j] < 16 ? '0' : '') + a[j].toString(16);
    return s;
  }
  function randInt(n) {
    try { var a = new Uint32Array(1); window.crypto.getRandomValues(a); return a[0] % n; } catch (e) { return Math.floor(Math.random() * n); }
  }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = randInt(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function fnv(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
  }
  function checkCode(str) { var s = fnv(str).toString(36).toUpperCase(); while (s.length < 6) s = '0' + s; return s.slice(-6); }
  function secs(a, b) { return (a && b) ? Math.round((b - a) / 100) / 10 : ''; }

  /* ---------------- 기기 ---------------- */
  function orient() {
    try { if (screen.orientation && screen.orientation.type) return screen.orientation.type; } catch (e) { /* */ }
    return window.innerWidth > window.innerHeight ? 'landscape' : 'portrait';
  }
  function orientKind(o) { return /landscape/.test(o) ? 'landscape' : 'portrait'; }
  function envInfo() {
    var ua = navigator.userAgent || '', tp = navigator.maxTouchPoints || 0;
    var iPad = /iPad/.test(ua) || (/Macintosh/.test(ua) && tp > 1);
    var mobile = /iPhone|iPod/.test(ua) || (/Android/.test(ua) && /Mobile/.test(ua)) || (/Mobi/.test(ua) && !iPad);
    var tablet = !mobile && (iPad || /Android/.test(ua) || /Tablet/.test(ua));
    var b = 'other', tests = [['SamsungBrowser', 'Samsung Internet'], ['Whale', 'Whale'], ['KAKAOTALK', 'KakaoTalk in-app'],
      ['NAVER', 'NAVER in-app'], ['Edg', 'Edge'], ['OPR', 'Opera'], ['FxiOS', 'Firefox'], ['Firefox', 'Firefox'],
      ['CriOS', 'Chrome'], ['Chrome', 'Chrome'], ['Safari', 'Safari']];
    for (var i = 0; i < tests.length; i++) if (ua.indexOf(tests[i][0]) >= 0) { b = tests[i][1]; break; }
    var os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : (/iPhone|iPad|iPod/.test(ua) || iPad) ? 'iOS/iPadOS'
      : /Mac OS X/.test(ua) ? 'macOS' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'other';
    return {device: mobile ? 'mobile' : tablet ? 'tablet' : 'pc', browser: b, os: os, ua: ua.slice(0, 200),
      vw: window.innerWidth, vh: window.innerHeight, sw: screen.width, sh: screen.height,
      dpr: window.devicePixelRatio || 1, touch: tp, orient: orient(), tz: -new Date().getTimezoneOffset()};
  }

  /* ---------------- P0 자리표시 처리 (FieldSpec P0 대괄호, 검증표 4-1) ---------------- */
  var P0_RULES = [
    {key: 'IRB_SCOPE_NOTE', tag: 'p', find: ' [현 설문·표본의 적용 범위 IRB 서면 확인 후 확정]',
      unresolved: ' [연구자 입력: 현 설문·표본의 적용 범위 IRB 서면 확인 후 확정]', fmt: function (v) { return v ? ' ' + v : ''; }},
    {key: 'DATA_ACCESS_DISPOSAL', tag: 'p', find: ' [접근 권한·폐기 방법: 연구자 확인 후 기입]',
      unresolved: ' [연구자 입력: 접근 권한·폐기 방법]', fmt: function (v) { return v ? ' ' + v : ''; }},
    {key: 'WITHDRAWAL', tag: 'w', find: '제출 후 철회 가능 범위와 절차는 [철회 및 문의 절차]를 따릅니다.',
      unresolved: '[연구자 입력: 철회 가능 범위와 절차]', fmt: function (v) { return v; }},
    {key: 'ETHICS_CONTACT', tag: 'a', find: ' · [연구윤리 문의처: 확인 후 기입]', unresolved: ' · [연구자 입력: 연구윤리 문의처]',
      fmt: function (v) { return v ? ' · ' + v : ''; }}
  ];
  function p0View() {
    var fill = CFG.P0_FILL || {}, out = [], problems = [], found = {};
    // (b) P0의 참여 대가 문장은 extract_text.py가 공개 파일을 만들 때 이미 뺐다. 혹시 남아 있으면 배포를 막는다(낱말은 유니코드로 적음).
    SEC.P0.intro.forEach(function (t, i) {
      if (/\uBCF4\uC0C1/.test(t)) problems.push('P0 rule b: removed sentence still present');
      var applied = [];
      P0_RULES.forEach(function (r) {
        var n = t.split(r.find).length - 1;
        if (!n) return;
        found[r.key] = (found[r.key] || 0) + n;
        var f = fill[r.key] || {};
        var rep = (f.value === null || f.value === undefined) ? r.unresolved : r.fmt(String(f.value));
        t = t.split(r.find).join(rep);
        applied.push(r.tag + ':' + r.key);
      });
      out.push({i: i, text: t, applied: applied});
    });
    P0_RULES.forEach(function (r) {
      var f = fill[r.key] || {};
      if (found[r.key] !== 1) problems.push('P0 원문에서 자리를 찾지 못함: ' + r.key);
      if (f.value === null || f.value === undefined) problems.push('미입력: ' + r.key);
      if (!f.confirmed) problems.push('미확인: ' + r.key);
    });
    return {paras: out, problems: problems};
  }

  /* ---------------- 화면 구성 ---------------- */
  function buildScreens(order) {
    var S = [{id: 'P0', kind: 'p0'}, {id: 'P1', kind: 'items', sec: 'P1', screenout: true}, {id: 'P2', kind: 'text', sec: 'P2', assign: true}];
    if (order && ORDERS[order]) {
      S.push({id: 'STIM', kind: 'stim'});
      ORDERS[order].forEach(function (b, i) { S.push({id: 'B-' + b, kind: 'items', sec: 'B-' + b, shuffle: true, withP3: i === 0}); });
      S.push({id: 'B-PI', kind: 'items', sec: 'B-PI', shuffle: true});
      S.push({id: 'B-WTP', kind: 'items', sec: 'B-WTP'});
      S.push({id: 'P3-DIAG', kind: 'items', sec: 'P3-DIAG'});
      S.push({id: 'P4', kind: 'items', sec: 'P4', ping: true});
      S.push({id: 'P5', kind: 'items', sec: 'P5', last: true});
      S.push({id: 'END', kind: 'end'});
    }
    S.forEach(function (s) { s.review = REVIEW_PAGES.indexOf(s.id) >= 0; });
    return S;
  }
  function idxOf(id) { for (var i = 0; i < screens.length; i++) if (screens[i].id === id) return i; return -1; }

  /* ---------------- 서버 통신 ---------------- */
  function postOnce(payload, timeout) {
    return new Promise(function (resolve, reject) {
      var ctrl = window.AbortController ? new AbortController() : null;
      var to = setTimeout(function () { if (ctrl) ctrl.abort(); reject('timeout'); }, timeout || Number(CFG.TIMEOUT_MS) || 20000);
      fetch(CFG.ENDPOINT_URL, {method: 'POST', body: JSON.stringify(payload), redirect: 'follow',
        headers: {'Content-Type': 'text/plain;charset=utf-8'}, signal: ctrl ? ctrl.signal : undefined})
        .then(function (r) { return r.json(); })
        .then(function (j) { clearTimeout(to); resolve(j); }, function (e) { clearTimeout(to); reject(e); });
    });
  }
  function api(payload, tries) {
    var max = tries || (1 + (CFG.RETRIES === undefined ? 3 : Number(CFG.RETRIES)));
    var delays = [1500, 3000, 6000, 6000];
    return new Promise(function (resolve, reject) {
      var n = 0;
      (function attempt() {
        n++;
        if (payload.action === 'submit' && payload.kind !== 'screenout') {
          state.submit.attempts++; payload.submit_attempts = state.submit.attempts; save();
        }
        var again = function (why) {
          if (n < max) setTimeout(attempt, delays[Math.min(n - 1, delays.length - 1)]);
          else reject(why || 'network');
        };
        if (!CFG.ENDPOINT_URL) { again('no_endpoint'); return; }
        postOnce(payload).then(function (j) {
          if (j && j.ok) resolve(j); else again((j && j.error) || 'bad_response');
        }, function (e) { again(String(e && e.message || e)); });
      })();
    });
  }
  function ping(page) {
    if (!CFG.ENDPOINT_URL || !state || !state.token) return;
    try { postOnce({action: 'ping', token: state.token, mode: MODE, page: page}, 8000).then(function () {}, function () {}); } catch (e) { /* */ }
  }

  /* ---------------- 진행 ---------------- */
  function setChrome(s) {
    var mainIdx = ['P0', 'P1', 'P2'].indexOf(s.id);
    if (mainIdx < 0) mainIdx = idxOf(s.id);
    if (s.kind === 'end' || s.kind === 'stop') $('progress').style.visibility = 'hidden';
    else { $('progress').style.visibility = 'visible'; progFill.style.width = (100 * mainIdx / MAIN_PAGES).toFixed(1) + '%'; }
    rvbar.hidden = !s.review;
    var cls = [];
    if (s.review) cls.push('rv');
    if (s.kind === 'stim') cls.push('stim');
    if (s.kind === 'end' || s.kind === 'stop') cls.push('nobar');
    document.body.className = cls.join(' ');
    placeBadge(s.kind === 'end' || s.kind === 'stop');
    nextBtn.textContent = s.last ? UI.submit : UI.next;
    nextBtn.setAttribute('data-ui', s.last ? 'submit' : 'next');
  }
  function refreshNext() {
    try { nextBtn.disabled = busy || !(cur && (!cur.ready || cur.ready())); } catch (e) { logErr('ready', e); nextBtn.disabled = false; }
  }
  function note(key, warn) {
    barNote.textContent = key ? String(UI[key] || '') : '';
    barNote.setAttribute('data-ui', key || '');
    barNote.className = warn ? 'warn' : '';
  }
  function render() {
    if (cur && cur.cleanup) { try { cur.cleanup(); } catch (e) { logErr('cleanup', e); } }
    cur = null;
    closeReview();
    var s = screens[state.idx];
    note('');
    content.innerHTML = '';
    content.setAttribute('data-screen', s.id);
    var L = state.page_log, last = L[L.length - 1];
    if (!last || last.id !== s.id || last.out) L.push({id: s.id, 'in': now()});
    setChrome(s);
    window.scrollTo(0, 0);
    try { R[s.kind](s); } catch (e) { logErr('render:' + s.id, e); if (!cur) cur = {}; }
    refreshNext();
    save();
  }
  function goNext() {
    if (busy || !cur || nextBtn.disabled) return;
    if (cur.validate && !cur.validate()) return;
    var s = screens[state.idx], target = null;
    try { target = cur.commit ? cur.commit() : null; } catch (e) { logErr('commit:' + s.id, e); }
    if (target && typeof target.then === 'function') {
      busy = true; refreshNext(); note('wait');
      target.then(function (t) { busy = false; advance(s, t); }, function (key) {
        busy = false; note(UI[key] ? key : 'net_error', true); refreshNext();
      });
      return;
    }
    advance(s, target);
  }
  function advance(s, target) {
    var L = state.page_log;
    if (L.length && L[L.length - 1].id === s.id) L[L.length - 1].out = now();
    if (target === 'stop') return;
    state.idx = (typeof target === 'number') ? target : state.idx + 1;
    // 사용자 클릭으로 기록을 하나 쌓아 둔다(크롬이 클릭 없이 쌓은 기록은 뒤로 가기에서 건너뛰므로)
    try { history.pushState({g: state.idx}, ''); } catch (e) { /* */ }
    save();
    render();
  }

  /* ---------------- 문항 ---------------- */
  function isLikert(opts) { return opts.length === 7 && opts.join('') === '1234567'; }
  function answered(id) { var v = state.answers[id]; return v !== undefined && v !== null && v !== ''; }
  function choiceGroup(item) {
    var id = item.id, likert = isLikert(item.options);
    var g = el('div', {'class': likert ? 'likert' : 'opts', role: 'radiogroup', 'aria-labelledby': 'qt-' + id});
    item.options.forEach(function (o, j) {
      var inp = el('input', {type: 'radio', 'class': 'vh', name: 'r-' + id, value: String(j + 1)});
      var lab = el('label', {'data-k': 'item:' + id + ':opt:' + j}, [inp, o]);
      if (state.answers[id] === j + 1) { inp.checked = true; lab.className = 'on'; }
      inp.addEventListener('change', safe('choice', function () {
        [].forEach.call(g.querySelectorAll('label'), function (l) { l.className = ''; });
        lab.className = 'on';
        state.answers[id] = j + 1;
        var q = g.parentNode; if (q && q.classList) q.classList.remove('need');
        save();
      }));
      g.appendChild(lab);
    });
    return g;
  }
  function ageInput(item) {
    var parts = item.options[0].split(/_+/);
    var inp = el('input', {type: 'text', inputmode: 'numeric', pattern: '[0-9]*', maxlength: '3', autocomplete: 'off',
      'aria-labelledby': 'qt-' + item.id});
    if (answered(item.id)) inp.value = String(state.answers[item.id]);
    inp.addEventListener('input', safe('age', function () {
      var d = inp.value.replace(/[^0-9]/g, '');
      if (d !== inp.value) inp.value = d;
      var n = d ? parseInt(d, 10) : null;
      state.answers[item.id] = (n && n > 0) ? n : null;
      save();
    }));
    return el('div', {'class': 'age', 'data-k': 'item:' + item.id + ':opt:0', 'data-render': 'age'},
      [el('span', {text: parts[0].trim()}), inp, el('span', {text: (parts[1] || '').trim()})]);
  }
  function question(item) {
    var box = el('div', {'class': 'q', 'data-item': item.id});
    box.appendChild(el('p', {'class': 'qt', id: 'qt-' + item.id, 'data-k': 'item:' + item.id + ':text', text: item.text}));
    if (item.anchor) box.appendChild(el('p', {'class': 'anchor', 'data-k': 'item:' + item.id + ':anchor', text: item.anchor}));
    box.appendChild(item.id === 'AGE' ? ageInput(item) : choiceGroup(item));
    return box;
  }
  /* 안내문 강조(R1.10 P3: 파란 굵은 문장·빨간 굵은 두 문장)는 손으로 적지 않고 FieldSpec docx의 글자 서식(run의 색·굵기)을
   * extract_text.py가 읽어 둔 intro_fmt 그대로 표시한다. 조각을 이어 붙인 글이 원문과 다르면 강조 없이 원문만 보인다. */
  function emphKids(code, t, i) {
    var fmt = (SEC[code].intro_fmt || {})[String(i)];
    if (!fmt || fmt.map(function (r) { return r[0]; }).join('') !== t) return [t];
    return fmt.map(function (r) {
      if (!r[1] && !r[2]) return r[0];
      var st = (r[1] ? 'color:#' + r[1] + ';' : '') + (r[2] ? 'font-weight:700;' : '');
      return el('strong', {'class': 'em', 'data-color': r[1] ? '#' + r[1] : '', style: st}, [r[0]]);
    });
  }
  function introParas(code) {
    return SEC[code].intro.map(function (t, i) { return el('p', {'class': 'intro', 'data-k': 'sec:' + code + ':intro:' + i}, emphKids(code, t, i)); });
  }
  function seqAdd(ids) { ids.forEach(function (id) { if (state.seq.indexOf(id) < 0) state.seq.push(id); }); }
  function validateIds(ids) {
    var miss = ids.filter(function (id) { return !answered(id); });
    [].forEach.call(content.querySelectorAll('.q'), function (q) { q.classList.toggle('need', miss.indexOf(q.getAttribute('data-item')) >= 0); });
    if (miss.length) {
      note('missing', true);
      var first = content.querySelector('.q.need');
      if (first) first.scrollIntoView({behavior: 'smooth', block: 'start'});
      return false;
    }
    note('');
    return true;
  }

  /* ---------------- 화면 종류 ---------------- */
  var R = {};

  R.p0 = function () {
    var v = p0View();
    state.p0_hash = ('00000000' + fnv(v.paras.map(function (p) { return p.text || ''; }).join('\n')).toString(16)).slice(-8);
    var c = el('div', {'class': 'card'});
    v.paras.forEach(function (p) {
      if (p.text === null) return;
      c.appendChild(el('p', {'class': 'intro', 'data-k': 'sec:P0:intro:' + p.i, 'data-sub': p.applied.join(',') || null, text: p.text}));
    });
    content.appendChild(c);
    content.appendChild(question(ITEM.CONSENT));
    seqAdd(['CONSENT']);
    cur = {
      validate: function () { return validateIds(['CONSENT']); },
      commit: function () {
        if (state.answers.CONSENT === 2) return screenout('decline', 'CONSENT');
        return null;
      }
    };
  };

  R.text = function (s) {
    content.appendChild(el('div', {'class': 'card'}, introParas(s.sec)));
    cur = {};
    if (s.assign) cur.commit = doAssign;
  };

  R.items = function (s) {
    var sec = SEC[s.sec], ids = sec.items.map(function (i) { return i.id; });
    if (s.shuffle) {
      var key = s.sec.replace('B-', '');
      if (!state.disp[key]) { state.disp[key] = shuffle(ids); save(); }
      ids = state.disp[key];
    }
    if (s.withP3) content.appendChild(el('div', {'class': 'card'}, introParas('P3')));
    if (sec.intro.length) content.appendChild(el('div', {}, introParas(s.sec)));
    ids.forEach(function (id) { content.appendChild(question(ITEM[id])); });
    if (s.screenout) {
      // 미끼 입력란(사람에게는 보이지 않음). 값이 들어오면 자동 입력으로 본다.
      var hp = el('input', {type: 'text', name: 'comment_extra', tabindex: '-1', autocomplete: 'off'});
      hp.addEventListener('input', function () { state.hp = hp.value ? 1 : 0; save(); });
      content.appendChild(el('div', {'class': 'hp', 'aria-hidden': 'true', 'data-ui': 'honeypot_hidden'}, [el('label', {}, ['comment', hp])]));
    }
    seqAdd(ids);
    if (s.ping) ping(s.id);
    cur = {
      validate: function () { return validateIds(ids); },
      commit: function () {
        if (s.screenout) {
          var bad = ids.filter(function (id) { return state.answers[id] === 2; });
          if (bad.length) return screenout('ineligible', bad.join(','));
        }
        if (s.last) { state.finished_at = now(); state.status = 'finished'; save(); }
        return null;
      }
    };
  };

  function screenout(kind, item) {
    state.status = kind === 'decline' ? 'declined' : 'ineligible';
    state.finished_at = now();
    save();
    if (CFG.ENDPOINT_URL) {
      api({action: 'submit', kind: 'screenout', kind_detail: kind, item: item, device_type: state.env.device, mode: MODE}, 3)
        .then(function () {}, function () {});
    }
    stop('end_screen');
    return 'stop';
  }

  function doAssign() {
    return api({action: 'assign', token: state.token, mode: MODE, device_type: state.env.device}).then(function (j) {
      if (j.closed) { state.status = 'closed'; save(); stop('closed'); return 'stop'; }
      if (j.done) { state.status = 'already'; save(); stop('already'); return 'stop'; }
      if (!j.arm || !ORDERS[j.order] || !/^s\/[a-z0-9]+\.html$/.test(j.stim || '')) throw 'bad_assign';
      state.assign = {arm: j.arm, stim: j.stim, order: j.order, resumed: !!j.resumed, late: !!j.late, at: now()};
      state.blocks = ORDERS[j.order].slice();
      save();
      screens = buildScreens(j.order);
      return idxOf('STIM');
    }, function () { throw 'net_error'; });
  }

  /* 자극 화면: 패키지 HTML을 같은 출처 iframe으로 그대로 넣고, 높이를 내용에 맞춘다(바깥 페이지가 스크롤) */
  function contentHeight(d) { try { return Math.ceil(d.documentElement.getBoundingClientRect().height); } catch (e) { return 0; } }
  R.stim = function () {
    var st = state.stim;
    st.file = state.assign.stim;
    st.history = st.history || [];
    if (!st.start_ts) st.start_ts = now();
    if (st.loaded_ts && !st.enable_ts) {
      // 25초가 끝나기 전에 새로고침·재접속: 같은 화면을 다시 띄우고 처음부터 다시 잰다(기록)
      st.restarts = (st.restarts || 0) + 1;
      st.history.push({loaded: st.loaded_ts, scroll: st.scroll_complete_ts || null, at: now()});
      st.loaded_ts = st.scroll_complete_ts = null;
      st.scroll_needed = null;
    } else if (st.loaded_ts && st.enable_ts) {
      st.history.push({reload_after_enable: now()});
    }
    st.layout = 'progress_hidden+next_in_flow';
    st.hidden_ms = st.hidden_ms || 0;
    var f = el('iframe', {id: 'stim-frame', src: st.file, title: UI.stim_title, scrolling: 'no'});
    content.appendChild(f);
    var doc = null, timer = null, poll = null, ro = null, done = false, hidAt = document.hidden ? now() : 0;
    function size() {
      if (!doc) return;
      var h = contentHeight(doc);
      if (h && Math.abs(f.offsetHeight - h) > 1) f.style.height = h + 'px';
    }
    function check() {
      if (done || !st.loaded_ts) return;
      size();
      var rect = f.getBoundingClientRect(), vb = window.innerHeight;
      var needed = (rect.top + window.pageYOffset + f.offsetHeight) > vb + 2;
      if (st.scroll_needed === null || st.scroll_needed === undefined) st.scroll_needed = needed;
      else if (needed) st.scroll_needed = true;
      if (st.scroll_needed && rect.bottom <= vb + 2 && !st.scroll_complete_ts) { st.scroll_complete_ts = now(); save(); }
      var timeOk = now() - st.loaded_ts >= MIN_MS;
      var scrollOk = CFG.REQUIRE_SCROLL_END === false || !st.scroll_needed || !!st.scroll_complete_ts || st.measure === 'no_access';
      if (timeOk && scrollOk && !st.enable_ts) { st.enable_ts = now(); save(); }
      refreshNext();
    }
    function onLoaded() {
      size();
      if (st.loaded_ts && st.enable_ts) { refreshNext(); return; }   // 이미 통과한 게이트는 다시 걸지 않음
      st.loaded_ts = now();
      st.viewport = window.innerWidth + 'x' + window.innerHeight;
      size(); save();
      timer = setTimeout(safe('stimTimer', check), MIN_MS + 30);
      check();
    }
    f.addEventListener('load', safe('stimLoad', function () {
      try { doc = f.contentDocument; if (!doc || !doc.body) doc = null; } catch (e) { doc = null; }
      if (!doc) {
        st.measure = 'no_access';
        f.removeAttribute('scrolling');
        f.style.height = Math.max(420, window.innerHeight - 90) + 'px';
        onLoaded();
        return;
      }
      st.measure = 'same_origin';
      var imgs = [].slice.call(doc.images);
      var waits = imgs.map(function (im) {
        return im.complete ? Promise.resolve() : new Promise(function (r) { im.addEventListener('load', r); im.addEventListener('error', r); });
      });
      Promise.all(waits).then(function () { return doc.fonts && doc.fonts.ready; }).then(safe('stimReady', function () {
        st.asset_errors = imgs.filter(function (im) { return !im.naturalWidth; }).map(function (im) { return im.getAttribute('src'); }).join(',');
        try { ro = new f.contentWindow.ResizeObserver(safe('ro', size)); ro.observe(doc.body); } catch (e) { /* 주기 확인으로 대체 */ }
        onLoaded();
      }));
    }));
    var onScroll = safe('stimScroll', check);
    var onResize = safe('stimResize', function () { size(); check(); });
    var onVis = safe('stimVis', function () {
      if (document.hidden) hidAt = now();
      else if (hidAt) { st.hidden_ms += now() - hidAt; hidAt = 0; save(); }
    });
    window.addEventListener('scroll', onScroll, {passive: true});
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVis);
    poll = setInterval(safe('stimPoll', check), 500);
    cur = {
      ready: function () { return !!st.enable_ts; },
      commit: function () { st.next_ts = now(); done = true; ping('STIM'); return null; },
      cleanup: function () {
        done = true;
        if (hidAt) { st.hidden_ms += now() - hidAt; hidAt = 0; }
        clearTimeout(timer); clearInterval(poll);
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVis);
        try { if (ro) ro.disconnect(); } catch (e) { /* */ }
      }
    };
  };

  /* 다시 보기(§0.3 B-7): 같은 HTML·같은 폭, 전체 화면, 맨 위에서 시작, 25초 제한 없음 */
  var openRec = null;
  function openReview() {
    var s = screens[state.idx];
    if (!s || !s.review || !state.assign) return;
    var body = overlay.querySelector('.ov-body');
    body.innerHTML = '';
    var f = el('iframe', {src: state.assign.stim, title: UI.stim_title, scrolling: 'no'});
    f.addEventListener('load', function () {
      try {
        var d = f.contentDocument;
        var fit = function () { f.style.height = contentHeight(d) + 'px'; };
        fit(); setTimeout(fit, 300); setTimeout(fit, 1200);
        try { new f.contentWindow.ResizeObserver(fit).observe(d.body); } catch (e) { /* */ }
      } catch (e) { f.removeAttribute('scrolling'); f.style.height = '100%'; }
    });
    body.appendChild(f);
    body.scrollTop = 0;
    // 스크롤 잠금으로 바깥 스크롤바가 사라져도 '설문으로 돌아가기'가 '다시 보기' 버튼과 같은 자리에 오게 스크롤바 폭만큼 띄운다
    var sbw = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
    overlay.querySelector('.ov-head').style.paddingRight = (16 + sbw) + 'px';
    overlay.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    openRec = {p: s.id, o: now(), c: null};
    state.reviews.push(openRec);
    save();
  }
  function closeReview() {
    if (overlay.hidden) return;
    overlay.hidden = true;
    overlay.querySelector('.ov-body').innerHTML = '';
    document.documentElement.style.overflow = '';
    if (openRec) { openRec.c = now(); openRec = null; }
    save();
  }

  /* 끝: 자동 전송 → 성공하면 P-END, 실패하면 예비 수단 + P-END */
  function pend() { return el('div', {'class': 'card'}, introParas('P-END')); }
  R.end = function () {
    var stat = el('div', {id: 'submit-status'});
    content.appendChild(stat);
    cur = {ready: function () { return false; }};
    if (state.submit.ok) { content.appendChild(pend()); return; }
    doSubmit(stat);
  };
  function doSubmit(stat) {
    // 완료 기록은 처음 한 번만 만들어 고정한다: 재전송·재접속 때 같은 확인 코드로 보내 서버가 중복 저장하지 않게
    if (!state.final) { state.final = buildRecord(); state.check_code = state.final.check_code; save(); }
    var r = state.final;
    stat.innerHTML = '';
    var old = content.querySelector('.pend'); if (old) old.remove();
    stat.appendChild(el('p', ui('saving', {'class': 'intro', id: 'submit-wait'})));
    var payload = {action: 'submit'};
    Object.keys(r).forEach(function (k) { payload[k] = r[k]; });
    api(payload).then(function () {
      state.submit.ok = true; state.submit.ok_at = now(); state.status = 'done'; save();
      stat.innerHTML = '';
      var p = pend(); p.className += ' pend'; p.id = 'pend';
      content.appendChild(p);
    }, function (why) {
      state.submit.ok = false; state.submit.last_error = String(why).slice(0, 120); save();
      var copy = {};
      Object.keys(r).forEach(function (k) { copy[k] = r[k]; });
      copy.submit_attempts = state.submit.attempts;
      copy.source = 'fallback';
      showFail(stat, copy);
    });
  }
  function showFail(stat, r) {
    stat.innerHTML = '';
    var text = JSON.stringify(r);
    var box = el('div', {'class': 'card', id: 'submit-fail'});
    box.appendChild(el('p', ui('fail_title', {'class': 'err'})));
    box.appendChild(el('p', ui('fail_howto', {'class': 'intro'})));
    box.appendChild(el('p', {}, [el('span', ui('check_code')), el('span', {text: ': ', 'data-ui': 'sep'}),
      el('span', {'class': 'code', id: 'check-code', 'data-ui': 'value', text: r.check_code})]));
    var fb = el('p', {'class': 'hint', id: 'copy-msg', 'data-ui': ''});
    var bCopy = el('button', ui('copy', {type: 'button', 'class': 'btn primary', id: 'btn-copy'}));
    bCopy.addEventListener('click', function () {
      copyText(text, function (ok) {
        var k = ok ? 'copied' : 'copy_failed';
        fb.textContent = UI[k]; fb.setAttribute('data-ui', k);
        state.submit.copied = (state.submit.copied || 0) + 1; save();
      });
    });
    var bRetry = el('button', ui('resend', {type: 'button', 'class': 'btn', id: 'btn-retry'}));
    bRetry.addEventListener('click', function () { doSubmit(stat); });
    box.appendChild(el('div', {'class': 'btn-row'}, [bCopy, bRetry]));
    box.appendChild(fb);
    var ta = el('textarea', {readonly: 'readonly', 'class': 'result', 'aria-label': UI.copy, id: 'result-text', 'data-ui': 'value'});
    ta.value = text;
    box.appendChild(ta);
    stat.appendChild(box);
    var p = pend(); p.className += ' pend'; p.id = 'pend';
    content.appendChild(p);
  }
  function copyText(text, done) {
    var fallback = function () {
      try {
        var ta = el('textarea', {readonly: 'readonly'}); ta.value = text;
        ta.style.position = 'fixed'; ta.style.top = '-1000px';
        document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
        var res = document.execCommand('copy'); ta.remove(); done(res);
      } catch (e) { done(false); }
    };
    try { if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(function () { done(true); }, fallback); else fallback(); }
    catch (e) { fallback(); }
  }

  /* 종료·안내 화면(비동의·부적격·마감·재참여·준비 중) */
  function stop(key) {
    if (cur && cur.cleanup) { try { cur.cleanup(); } catch (e) { /* */ } }
    cur = {ready: function () { return false; }};
    content.innerHTML = '';
    content.setAttribute('data-screen', 'STOP:' + key);
    setChrome({id: 'STOP', kind: 'stop'});
    content.appendChild(el('div', {'class': 'card'}, [el('p', ui(key, {'class': 'intro', id: 'stop-msg'}))]));
  }

  /* ---------------- 원자료 한 행 ---------------- */
  function buildRecord() {
    var a = state.answers, st = state.stim, e = state.env, v = {};
    var wtp = null;
    T.wtp_codes.forEach(function (w) { if (w.code === a.WTP_LADDER) wtp = w; });
    var rv = {}, rvTot = {n: 0, ms: 0};
    REVIEW_PAGES.forEach(function (p) { rv[p] = {n: 0, ms: 0}; });
    state.reviews.forEach(function (x) {
      if (!rv[x.p]) return;
      rv[x.p].n++; rvTot.n++;
      if (x.c) { rv[x.p].ms += x.c - x.o; rvTot.ms += x.c - x.o; }
    });
    var fin = state.finished_at || now();
    var started = state.started_at;
    v = {
      response_id: state.token, mode: MODE, client_version: CFG.VERSION || '',
      fieldspec_version: CFG.FIELDSPEC_VERSION || '', stimulus_version: CFG.STIMULUS_VERSION || '',
      arm: state.assign ? state.assign.arm : '', order_id: state.assign ? state.assign.order : '', p0_text_hash: state.p0_hash || '',
      started_at: new Date(started).toISOString(), finished_at: new Date(fin).toISOString(), tz_offset_min: e.tz,
      duration_total_sec: secs(started, fin),
      device_type: e.device, browser: e.browser, os: e.os, ua: e.ua, viewport_w: e.vw, viewport_h: e.vh,
      screen_w: e.sw, screen_h: e.sh, dpr: e.dpr, touch_points: e.touch, orientation_start: e.orient,
      orientation_changes: state.orient_changes.map(function (c) { return c.p + ':' + c.o + ':' + c.w + 'x' + c.h; }).join(';'),
      rotated: state.orient_changes.length ? 1 : 0,
      resume_count: state.resume.length, resume_pages: state.resume.map(function (x) { return x.p; }).join(';'),
      back_attempts: state.back, error_count: state.errors.length,
      block_order: (state.blocks || []).join('>'), display_seq: state.seq.join('>'),
      WTP_LOWER: wtp ? (wtp.lower === null ? 'NA' : wtp.lower) : '', WTP_UPPER: wtp ? (wtp.upper === null ? 'NA' : wtp.upper) : '',
      WTP_CENSOR: wtp ? wtp.censor : '',
      stimulus_file: st.file || '', stimulus_loaded_ts: st.loaded_ts || '', stimulus_start_ts: st.start_ts || '',
      stimulus_scroll_complete_ts: st.scroll_needed === false ? 'NA' : (st.scroll_complete_ts || ''),
      stimulus_enable_ts: st.enable_ts || '', stimulus_next_ts: st.next_ts || '',
      stimulus_scroll_needed: st.scroll_needed === true ? 1 : st.scroll_needed === false ? 0 : '',
      stimulus_load_to_enable_ms: (st.loaded_ts && st.enable_ts) ? st.enable_ts - st.loaded_ts : '',
      stimulus_dwell_ms: (st.start_ts && st.next_ts) ? st.next_ts - st.start_ts : '',
      stimulus_restarts: st.restarts || 0, stimulus_hidden_ms: st.hidden_ms || 0, stimulus_viewport: st.viewport || '',
      stimulus_layout: st.layout || '', stimulus_asset_errors: st.asset_errors || '', stimulus_measure: st.measure || '',
      REVIEW_N_TOTAL: rvTot.n, REVIEW_SEC_TOTAL: Math.round(rvTot.ms / 100) / 10,
      review_log: state.reviews.map(function (x) { return x.p + '@' + x.o + '-' + (x.c || '-'); }).join(';'),
      flag_honeypot: state.hp ? 1 : 0,
      page_times: state.page_log.map(function (x) { return x.id + ':' + secs(started, x['in']) + '-' + (x.out ? secs(started, x.out) : ''); }).join(';'),
      submit_attempts: state.submit.attempts
    };
    REVIEW_PAGES.forEach(function (p) {
      var k = p.replace('-', '_');
      v['REVIEW_N_' + k] = rv[p].n; v['REVIEW_SEC_' + k] = Math.round(rv[p].ms / 100) / 10;
    });
    ['TRN', 'CTL', 'TRU', 'SUR', 'PR', 'AUT', 'PI'].forEach(function (k) { v['ord_' + k] = (state.disp[k] || []).join('>'); });
    ITEMS.forEach(function (id) { v[id] = answered(id) ? a[id] : ''; });
    var r = {}, forCode = {};
    FIELDS.forEach(function (f) { if (f !== 'raw_json' && f !== 'check_code') r[f] = (v[f] === undefined || v[f] === null) ? '' : v[f]; });
    Object.keys(r).forEach(function (k) { if (k !== 'submit_attempts') forCode[k] = r[k]; });
    r.check_code = checkCode(JSON.stringify(forCode));
    var raw = {};
    Object.keys(state).forEach(function (k) { if (k !== 'submit' && k !== 'final') raw[k] = state[k]; });
    r.raw_json = JSON.stringify({record_version: 1, state: raw});
    return r;
  }

  /* ---------------- 시작 ---------------- */
  function newState() {
    return {v: 1, token: randHex(16), mode: MODE, client_version: CFG.VERSION || '', started_at: now(), status: 'in_progress',
      idx: 0, answers: {}, disp: {}, seq: [], page_log: [], stim: {}, reviews: [], assign: null, blocks: null,
      env: envInfo(), orient_changes: [], resume: [], back: 0, errors: [], submit: {attempts: 0}, hp: 0, p0_hash: ''};
  }
  function testBadge() {
    var b = el('div', {id: 'testbadge', 'data-ui': 'test_badge'}, ['TEST']);
    var a = el('a', {href: '#', text: '새로 시작', 'data-ui': 'test_badge'});
    // 새로 시작: 상태를 지운 뒤 beforeunload의 save()가 다시 쓰지 않도록 state를 비운다(save는 state가 없으면 쓰지 않음)
    a.addEventListener('click', function (ev) { ev.preventDefault(); state = null; clearStore(); location.reload(); });
    b.appendChild(a);
    testBadgeEl = b;
    placeBadge(document.body.classList.contains('nobar'));
  }
  /* TEST 표시 자리: 아래 띠 왼쪽 끝(흐름 안). 띠가 없는 종료·안내 화면에서만 body에 두어 왼쪽 아래 고정(styles.css) */
  var testBadgeEl = null;
  function placeBadge(nobar) {
    if (!testBadgeEl) return;
    var inner = document.querySelector('#bar .bar-inner');
    if (!nobar && inner) { if (testBadgeEl.parentNode !== inner) inner.insertBefore(testBadgeEl, inner.firstChild); }
    else if (testBadgeEl.parentNode !== document.body) document.body.appendChild(testBadgeEl);
  }
  function bindGlobal() {
    try {
      history.replaceState({g: 1}, '');
      history.pushState({g: 2}, '');
      window.addEventListener('popstate', function () {
        if (!overlay.hidden) closeReview(); else if (state) { state.back++; save(); }
        history.pushState({g: 2}, '');
      });
    } catch (e) { logErr('history', e); }
    window.addEventListener('beforeunload', function (ev) {
      save();
      if (state && state.status === 'in_progress' && state.idx > 0) { ev.preventDefault(); ev.returnValue = ''; }
    });
    var lastO = orientKind(state.env.orient);
    window.addEventListener('resize', safe('orient', function () {
      var o = orientKind(orient());
      if (o !== lastO) {
        lastO = o;
        var s = screens[state.idx] || {};
        state.orient_changes.push({t: now(), o: o, w: window.innerWidth, h: window.innerHeight, p: s.id || ''});
        save();
      }
    }));
    window.addEventListener('error', function (ev) { logErr('window', ev.message); });
    nextBtn.addEventListener('click', safe('next', goNext));
    $('rv-open').addEventListener('click', safe('openReview', openReview));
    $('rv-close').addEventListener('click', safe('closeReview', closeReview));
    $('rv-open').textContent = UI.review_open;
    $('rv-close').textContent = UI.review_close;
  }
  function start() {
    screens = buildScreens(state.assign ? state.assign.order : null);
    if (state.idx >= screens.length) state.idx = screens.length - 1;
    save();
    render();
  }
  function init() {
    if (MODE === 'test') {
      if (QS.get('new') === '1') { clearStore(); try { QS.delete('new'); history.replaceState(null, '', location.pathname + '?' + QS.toString()); } catch (e) { /* */ } }
      testBadge();
    }
    var saved = load();
    var v = p0View();
    if (MODE === 'live' && (!CFG.ENDPOINT_URL || v.problems.length)) {
      state = saved || newState();
      bindGlobal();
      try { console.warn('[설문 준비 중] ' + (CFG.ENDPOINT_URL ? '' : 'ENDPOINT_URL 없음; ') + v.problems.join('; ')); } catch (e) { /* */ }
      stop('not_ready');
      return;
    }
    if (saved && saved.v === 1 && saved.token) {
      state = saved;
      bindGlobal();
      if (state.status === 'done' || (state.status === 'finished' && state.submit && state.submit.ok)) { stop('already'); return; }
      if (state.status === 'declined' || state.status === 'ineligible') { stop('end_screen'); return; }
      if (state.status === 'closed') { stop('closed'); return; }
      if (state.status === 'already') { stop('already'); return; }
      var open = state.reviews.filter(function (x) { return !x.c; });
      open.forEach(function (x) { x.c = null; x.reload = 1; });
      screens = buildScreens(state.assign ? state.assign.order : null);
      state.resume.push({t: now(), p: (screens[state.idx] || {}).id || ''});
      start();
      return;
    }
    state = newState();
    if ((CFG.ALLOWED_DEVICES || ['pc', 'tablet', 'mobile']).indexOf(state.env.device) < 0) { bindGlobal(); stop('device_block'); return; }
    bindGlobal();
    if (MODE === 'live' && CFG.ENDPOINT_URL) {
      // 첫 화면 전에 마감 여부만 확인(실패하면 그냥 진행)
      content.setAttribute('data-screen', 'LOADING');
      postOnce({action: 'ping', mode: MODE}, 6000).then(function (j) {
        if (j && j.ok && j.open === false) { state.status = 'closed'; stop('closed'); return; }
        start();
      }, function () { start(); });
      return;
    }
    start();
  }
  window.__survey = {state: function () { return state; }, screens: function () { return screens; }, record: function () { return buildRecord(); }};
  try { init(); } catch (e) {
    logErr('init', e);
    content.textContent = String(UI.not_ready || '');
  }
})();
