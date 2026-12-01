/* yusufisworking.com — landing page logic.
   Ported from design/LandingMain.reference.html (plain JS, no build step).
   All content comes from data.js (window.SITE). */
(function () {
  'use strict';

  var S = window.SITE || {};
  var L = S.links || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var store = {
    get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  };
  var mm = function (q) { try { return window.matchMedia(q); } catch (e) { return { matches: false, addEventListener: function () {} }; } };
  var RM = mm('(prefers-reduced-motion: reduce)').matches;
  var phoneMQ = mm('(max-width: 767px)');
  var isPhone = function () { return phoneMQ.matches; };
  var SLOW = RM ? 1.5 : 1; // games run slower with reduced motion
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var fmt = function (t) { t = t || 0; return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'); };

  /* ---------------- state ---------------- */
  var st = {
    muted: store.get('yiw-muted') === '1',
    won: store.get('yiw-yofe') === '1',
    tapeWon: false,
    startOpen: false,
    green: false,
    cur: -1, playing: false, pt: 0, pd: 0,
    songOn: false, sT: 0, sD: 0
  };

  /* ---------------- sound (WebAudio, all synthesized) ---------------- */
  var _ac = null;
  function ac() {
    if (st.muted) return null;
    try {
      _ac = _ac || new (window.AudioContext || window.webkitAudioContext)();
      if (_ac.state === 'suspended' && _ac.resume) _ac.resume();
      return _ac;
    } catch (e) { return null; }
  }
  function beep(f1, f2, dur, type, vol, delay) {
    var a = ac(); if (!a) return;
    try {
      var t = a.currentTime + (delay || 0);
      var o = a.createOscillator(), g = a.createGain(); o.type = type || 'square';
      o.frequency.setValueAtTime(f1, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(vol || 0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) {}
  }
  function noise(dur, vol, delay, freq) {
    var a = ac(); if (!a) return;
    try {
      var n = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
      f.type = freq ? 'bandpass' : 'lowpass'; f.frequency.value = freq || 1800;
      s.buffer = b; g.gain.value = vol || 0.08; s.connect(f); f.connect(g); g.connect(a.destination); s.start(a.currentTime + (delay || 0));
    } catch (e) {}
  }
  function tone(f1, f2, dur, vol, delay) { beep(f1, 0, dur, 'sine', vol, delay); beep(f2, 0, dur, 'sine', vol, delay); }
  function dtmf(n, delay) {
    var R = [697, 770, 852, 941], C = [1209, 1336, 1477], K = '123456789*0#'.indexOf(n);
    if (K < 0) return; tone(R[Math.floor(K / 3)], C[K % 3], 0.08, 0.025, delay);
  }
  function sfx(k) {
    if (st.muted) return;
    var i;
    if (k === 'hover') beep(1600, 0, 0.03, 'square', 0.012);
    if (k === 'click') beep(700, 300, 0.07, 'square', 0.04);
    if (k === 'open') { beep(220, 880, 0.22, 'sine', 0.06); noise(0.12, 0.03); }
    if (k === 'close') beep(700, 160, 0.18, 'sine', 0.05);
    if (k === 'catch') { beep(880, 0, 0.06, 'square', 0.04); beep(1320, 0, 0.08, 'square', 0.04, 0.06); }
    if (k === 'hit') { noise(0.18, 0.12); beep(90, 50, 0.2, 'sawtooth', 0.05); }
    if (k === 'win') [523, 659, 784, 1046].forEach(function (f, j) { beep(f, 0, 0.18, 'square', 0.05, j * 0.12); });
    if (k === 'lose') [392, 330, 262, 196].forEach(function (f, j) { beep(f, 0, 0.2, 'triangle', 0.06, j * 0.14); });
    if (k === 'tick') beep(2200, 0, 0.015, 'square', 0.01);
    if (k === 'warp') { beep(120, 1400, 1.6, 'sawtooth', 0.035); noise(0.5, 0.04); }
    if (k === 'dialup') {
      tone(350, 440, 0.6, 0.025, 0);
      '5550174'.split('').forEach(function (n, j) { dtmf(n, 0.7 + j * 0.12); });
      beep(2100, 0, 0.55, 'sine', 0.025, 1.65);
      for (i = 0; i < 8; i++) beep(i % 2 ? 2400 : 1200, 0, 0.045, 'square', 0.012, 2.25 + i * 0.05);
      beep(980, 1650, 0.5, 'sawtooth', 0.01, 2.7); noise(0.9, 0.05, 2.65, 1800);
    }
    if (k === 'dial') {
      tone(350, 440, 0.45, 0.03, 0);
      '20512'.split('').forEach(function (n, j) { dtmf(n, 0.5 + j * 0.13); });
      tone(440, 480, 0.9, 0.025, 1.25);
    }
    if (k === 'ring') { tone(440, 480, 0.9, 0.03, 0); tone(440, 480, 0.9, 0.03, 1.6); }
    if (k === 'fly') { beep(1400, 2200, 0.08, 'sine', 0.04); beep(2800, 0, 0.05, 'sine', 0.02, 0.05); }
    if (k === 'doom') { beep(220, 28, 2.4, 'sawtooth', 0.06); tone(55, 58.5, 4, 0.06, 0); noise(1.8, 0.09, 0.2, 300); beep(880, 110, 1.2, 'square', 0.02, 0.9); }
    if (k === 'clunk') { noise(0.06, 0.1); beep(160, 90, 0.08, 'square', 0.05); }
    if (k === 'wow') { beep(300, 220, 0.5, 'sine', 0.05); beep(303, 160, 0.6, 'sine', 0.04); noise(0.3, 0.05); }
  }

  /* background texture: a quiet looping ambience (replaces the old 49 Hz drone).
     Downloaded only after the first click, played through WebAudio so the volume works on iPhones too.
     Fades out while music plays and when muted. */
  var AMB = S.ambience || {};
  var AMB_SRC = AMB.src || 'assets/audio/ambience.mp3';
  var AMB_VOL = typeof AMB.volume === 'number' ? AMB.volume : 0.22;
  var drone = null, droneG = null, droneLoading = false, woke = false;
  function droneTarget() { return (st.muted || st.playing || st.songOn) ? 0 : 1; }
  function startDrone() {
    if (RM || drone || droneLoading || !window.fetch) return;
    var a = ac(); if (!a) return;
    droneLoading = true;
    fetch(AMB_SRC).then(function (r) { if (!r.ok) throw new Error('ambience ' + r.status); return r.arrayBuffer(); })
      .then(function (buf) {
        return new Promise(function (res, rej) { var p = a.decodeAudioData(buf, res, rej); if (p && p.then) p.then(res, rej); });
      })
      .then(function (b) {
        var s = a.createBufferSource(), g = a.createGain();
        s.buffer = b; s.loop = true;
        if (b.duration > 1) { s.loopStart = 0.05; s.loopEnd = b.duration - 0.05; } // skip mp3 edge silence so the loop doesn't click
        g.gain.value = 0; s.connect(g); g.connect(a.destination); s.start(0, 0.05);
        drone = s; droneG = g;
        droneLevel();
      })
      .catch(function () { droneLoading = false; });
  }
  function droneLevel() {
    if (!droneG || !_ac) return;
    var on = droneTarget(), t = _ac.currentTime;
    try {
      droneG.gain.cancelScheduledValues(t);
      droneG.gain.setTargetAtTime(on ? AMB_VOL : 0, t, on ? 0.8 : 0.08);
    } catch (e) {}
  }

  /* ---------------- pixel sprites ---------------- */
  function sprite(rows, pal) {
    var by = {};
    rows.forEach(function (r, y) {
      r.split('').forEach(function (ch, x) { var c = pal[ch]; if (c) (by[c] = by[c] || []).push('M' + x + ' ' + y + 'h1v1h-1z'); });
    });
    return Object.keys(by).map(function (c) { return { c: c, d: by[c].join('') }; });
  }
  function paths(layers) { return layers.map(function (l) { return '<path d="' + l.d + '" fill="' + l.c + '"/>'; }).join(''); }
  var P = { K: '#101418', W: '#FFFFFF', G: '#B8C4D0', D: '#5A6878', Y: '#FFD23F', B: '#2A6CF0', L: '#9CD0FF', R: '#FF4A4A', P: '#C97BE8', Q: '#7A3FB0', N: '#3DFF7A', E: '#0A246A', I: '#1A4FB0', O: '#000000', S: '#DDEBFF', C: '#EFE6CF', T: '#3A2416', F: '#FFF1A8', A: '#C8961E' };
  var EYE = ['....EEEEEEEE....', '..EESSSSSSSSEE..', '.ESSSSSSSSSSSSE.', 'ESSSSSSSSSSSSSSE', 'ESSSSSSSSSSSSSSE', '.ESSSSSSSSSSSSE.', '..EESSSSSSSSEE..', '....EEEEEEEE....'];
  var IRIS = ['......II........', '.....IIII.......', '.....IOOI.......', '.....IOOI.......', '......II........'];
  var I = {
    folder: sprite(['................', '.KKKKKK.........', 'KYFFFFYK........', 'KYYYYYYKKKKKKKK.', 'KYFFFFFFFFFFFFYK', 'KYFYYYYYYYYYYYAK', 'KYFYYYYYYYYYYYAK', 'KYFYYYYYYYYYYYAK', 'KYFYYYYYYYYYYYAK', 'KYFYYYYYYYYYYYAK', 'KYFYYYYYYYYYYYAK', 'KYFYYYYYYYYYYYAK', 'KYAAAAAAAAAAAAAK', 'KKKKKKKKKKKKKKKK'], P),
    tape: sprite(['................', '.KKKKKKKKKKKKKK.', '.KPPPPPPPPPPPPK.', '.KCCCCCCCCCCCCK.', '.KCKKKKKKKKKKCK.', '.KCKWTKKKKTWKCK.', '.KCKKKKKKKKKKCK.', '.KCCCCCCCCCCCCK.', '.KNNNNNNNNNNNNK.', '.KKKDDDDDDDDKKK.', '.KKDDKDDDDKDDKK.', '.KKKKKKKKKKKKKK.'], P),
    mail: sprite(['................', '................', '.KKKKKKKKKKKKKK.', '.KWWWWWWWWWWWWK.', '.KKWWWWWWWWWWKK.', '.KWKWWWWWWWWKWK.', '.KWWKWWWWWWKWWK.', '.KWWWKWWWWKWWWK.', '.KWWWWKRRKWWWWK.', '.KWWWWWKKWWWWWK.', '.KWWWWWWWWWWWWK.', '.KKKKKKKKKKKKKK.'], P),
    lock: sprite(['..KKKK..', '.K....K.', '.K....K.', 'KKKKKKKK', 'KYYYYYYK', 'KYYKKYYK', 'KYYYYYYK', 'KKKKKKKK'], P),
    player: sprite(['KKKKKKKKKKKKKKKK', 'KPPPPPPPPPPPPPPK', 'KPWWWWWWWWWWWWPK', 'KPWKKWWWWWWKKWPK', 'KPWKGKWWWWKGKWPK', 'KPWKKWWWWWWKKWPK', 'KPWWWWWWWWWWWWPK', 'KPPPPQQQQQQPPPPK', 'KPPPQGQGGQGQPPPK', 'KKKKKKKKKKKKKKKK'], P),
    note: sprite(['...NN...', '...NNN..', '...N.NN.', '...N....', '...N....', '.NNN....', 'NNNN....', '.NN.....'], P),
    statics: [0, 1, 2].map(function (s) {
      var rows = [];
      for (var y = 0; y < 8; y++) { var r = ''; for (var x = 0; x < 8; x++) r += ((x * 7 + y * 13 + s * 5) % 5 < 2 ? 'W' : ((x + y + s) % 3 ? 'G' : 'D')); rows.push(r); }
      return sprite(rows, P);
    }),
    eye: sprite(EYE, P),
    iris: sprite(IRIS, P),
    fly: sprite(['..NN..', '.NWWN.', 'NWWWWN', 'NWWWWN', '.NWWN.', '..NN..'], P),
    reye: sprite(['.RRRRRR.', 'RWWOOWWR', 'RWWOOWWR', '.RRRRRR.'], P),
    geye: sprite(EYE, { E: '#021A08', S: '#CFFFD8' }),
    giris: sprite(IRIS, { I: '#0E6A24', O: '#000000' })
  };
  var HEART = 'M1 0h2v1h1v-1h2v1h1v2h-1v1h-1v1h-1v1h-1v-1h-1v-1h-1v-1h-1v-2h1z';
  function heartSvg(w, h, fill) { return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 7 6" shape-rendering="crispEdges" aria-hidden="true"><path d="' + HEART + '" fill="' + fill + '"/></svg>'; }
  function frag(html) { var t = document.createElement('div'); t.innerHTML = html; return t.firstElementChild; }

  /* ---------------- content from data.js ---------------- */
  function applyContent() {
    $$('[data-ico]').forEach(function (el) { var k = el.getAttribute('data-ico'); if (I[k]) el.innerHTML = paths(I[k]); });
    $$('[data-link]').forEach(function (el) { var u = L[el.getAttribute('data-link')]; if (u) el.href = u; });
    if (S.name) $('#siteName').textContent = S.name;
    if (S.tagline) $('#tagline').textContent = S.tagline;
    (S.doors || []).forEach(function (d) {
      var c = $('#door-' + d.id); if (!c) return;
      if (d.screen) $('.screen', c).style.background = 'radial-gradient(circle at 50% 40%, ' + d.screen[0] + ', ' + d.screen[1] + ' 75%)';
      if (d.id !== 'music') { $('.ctitle', c).textContent = d.title; $('.csub', c).textContent = d.sub; }
      if (d.id === 'films' || d.id === 'edit') c.href = L[d.id] || c.href;
    });
    $('.ico[data-act="films"]').href = L.films || '#';
    $('.ico[data-act="edit"]').href = L.edit || '#';
    var handle = function (u) { var m = String(u || '').replace(/\/+$/, '').split('/'); return '@' + m[m.length - 1]; };
    if (L.instagram) $('#ctIg span').textContent = handle(L.instagram);
    if (L.x) $('#ctX span').textContent = handle(L.x);
    var em = String(L.email || '');
    if (em && em.indexOf('@') > 0 && em.charAt(0) !== '[') { var a = $('#ctEmail'); a.hidden = false; a.href = 'mailto:' + em; $('span', a).textContent = em; }
    var T = S.demoTape || {};
    if (T.title) $('#tapeTitle').textContent = T.title;
    if (T.sub) $('#tapeSub').textContent = T.sub;
    var U = S.unreleased || {};
    if (U.tag) $('#lakeTag').textContent = U.tag;
    if (U.title) $('#lakeTitle').textContent = U.title;
    if (U.sub) $('#lakeSub').textContent = U.sub;
    if (U.cover) $$('.btlcover').forEach(function (el) { el.style.backgroundImage = 'url(' + U.cover + ')'; });
    // clock ticks
    var ck = $('#clock');
    for (var i = 0; i < 12; i++) { var t = document.createElement('span'); t.className = 'tick'; t.style.transform = 'rotate(' + (i * 30) + 'deg)'; ck.insertBefore(t, ck.firstChild); }
    // eq bars
    var eq = $('#eq');
    [0, -.3, -.15, -.5, -.05, -.4, -.25, -.6, -.1, -.35, -.2, -.45, -.08, -.55, -.28, -.18].forEach(function (d) { var b = document.createElement('i'); b.style.animationDelay = d + 's'; eq.appendChild(b); });
  }

  /* ---------------- windows ---------------- */
  var BASE = { main: [118, 26], tape: [470, 110], contact: [330, 300], game: [260, 190], tg: [300, 240], lake: [230, 56] };
  var NAMES = { main: 'yusufisworking.com', tape: 'demo_beats.tape', game: 'yofe_unlock.exe', contact: 'contact.exe', tg: 'tape_align.exe', lake: 'by_the_lake.exe' };
  var IDS = Object.keys(BASE);
  var offs = {}; IDS.forEach(function (id) { offs[id] = { x: 0, y: 0 }; });
  var order = ['main']; // open windows, back to front
  var W = function (id) { return document.getElementById('w-' + id); };
  function isOpen(id) { return order.indexOf(id) >= 0; }
  function place(id) { var el = W(id); el.style.left = (BASE[id][0] + offs[id].x) + 'px'; el.style.top = (BASE[id][1] + offs[id].y) + 'px'; }
  function restack() {
    order.forEach(function (id, i) {
      var z = 10 + i;
      if (id === 'lake' && st.green) z = 450;
      if (id === 'main' && isPhone()) z = 1;
      W(id).style.zIndex = z;
    });
    document.body.classList.toggle('sheet-open', isPhone() && order.some(function (id) { return id !== 'main'; }));
    renderTasks();
  }
  function front(id) { var i = order.indexOf(id); if (i < 0 || i === order.length - 1) return; order.splice(i, 1); order.push(id); restack(); }
  function show(id) {
    if (isOpen(id)) { front(id); return; }
    var el = W(id);
    el.classList.remove('spawn', 'boot', 'shake');
    el.hidden = false;
    if (isPhone()) el.scrollTop = 0;
    void el.offsetWidth;
    if (!RM) el.classList.add('spawn');
    order.push(id); restack();
  }
  function open(id) { sfx('open'); show(id); }
  function close(id) { sfx('close'); hideWin(id); }
  function hideWin(id) {
    if (!isOpen(id)) return;
    if (id === 'game') { clearInterval(cgLoop); cg.phase = st.won ? 'won' : 'ready'; cg.items = []; renderCG(); }
    if (id === 'tg') { clearInterval(tgLoop); tg.phase = st.tapeWon ? 'won' : 'ready'; renderTG(); }
    if (id === 'tape' && audio) { audio.pause(); st.playing = false; renderTape(); }
    if (id === 'lake') {
      clearInterval(lakeLoop); clearTimeout(songT);
      if (song) song.pause();
      st.songOn = false;
      var ph = lk.phase;
      lk.phase = ph === 'open' ? 'open' : (ph === 'l2' || ph === 'mid' || ph === 'fail2') ? 'mid' : 'idle';
      lk.items = [];
      setGreen(false); renderLake(); renderSong();
    }
    order.splice(order.indexOf(id), 1);
    W(id).hidden = true;
    restack(); droneLevel(); renderNow();
  }
  function shake(id) { var el = W(id); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  IDS.forEach(function (id) {
    var el = W(id);
    place(id);
    el.addEventListener('animationend', function (e) {
      if (e.target !== el) return;
      if (e.animationName === 'zoomopen') el.classList.remove('spawn', 'boot');
      if (e.animationName === 'jitter') el.classList.remove('shake');
    });
    el.addEventListener('pointerdown', function () { front(id); });
  });

  /* drag by title bar (desktop only) */
  var drag = null;
  $$('.win .atb').forEach(function (bar) {
    bar.addEventListener('pointerdown', function (e) {
      if (isPhone() || e.button > 0 || e.target.closest('button')) return;
      var id = bar.parentNode.getAttribute('data-win');
      drag = { id: id, sx: e.clientX, sy: e.clientY, bx: offs[id].x, by: offs[id].y };
      e.preventDefault();
    });
  });
  function dragMove(e) {
    var d = drag, b = BASE[d.id], el = W(d.id);
    var x = d.bx + e.clientX - d.sx, y = d.by + e.clientY - d.sy;
    var vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
    x = clamp(x, -b[0] - el.offsetWidth + 80, vw - b[0] - 80);
    y = clamp(y, -b[1], vh - b[1] - 80);
    offs[d.id] = { x: Math.round(x), y: Math.round(y) };
    place(d.id);
  }
  window.addEventListener('pointerup', function () { drag = null; });
  window.addEventListener('pointercancel', function () { drag = null; });

  /* ---------------- taskbar ---------------- */
  function renderTasks() {
    var top = order[order.length - 1];
    $('#tasks').innerHTML = order.filter(function (id) { return !(isPhone() && id === 'main'); }).map(function (id) {
      return '<button class="gbtn task' + (id === top ? ' top' : '') + '" data-act="front" data-win="' + id + '">' + NAMES[id] + '</button>';
    }).join('');
  }
  function renderNow() {
    var el = $('#nowPlaying'), T = (S.demoTape || {}).tracks || [];
    var t = st.playing && st.cur >= 0 && T[st.cur] ? T[st.cur].title : st.songOn ? (S.unreleased || {}).title : '';
    el.hidden = !t; el.textContent = t ? '♪ ' + t : '';
  }
  function renderMute() {
    $('#muteP').setAttribute('d', st.muted ? 'M5 2h1v1h1v-1h1v1h-1v1h1v1h-1v-1h-1v1h-1v-1h1v-1h-1z' : 'M5 2h1v1h-1zM6 3h1v2h-1zM5 5h1v1h-1z');
    $('#muteP').setAttribute('fill', st.muted ? '#FF6A6A' : '#9CF0FF');
    $('#mute').setAttribute('aria-label', st.muted ? 'Sound off, turn on' : 'Sound on, turn off');
  }
  function toggleMute() {
    st.muted = !st.muted; store.set('yiw-muted', st.muted ? '1' : '0');
    if (audio) audio.muted = st.muted;
    if (song) song.muted = st.muted;
    if (!st.muted && woke && !drone) startDrone();
    droneLevel(); renderMute();
  }

  /* clock gadget + taskbar clock + views meter */
  function renderClock() {
    var d = new Date(), h, m, s;
    if (st.green) { h = -((d.getHours() % 12) * 30 + d.getMinutes() / 2); m = -d.getMinutes() * 6; s = -d.getSeconds() * 37; }
    else { h = (d.getHours() % 12) * 30 + d.getMinutes() / 2; m = d.getMinutes() * 6; s = d.getSeconds() * 6; }
    $('#hh').style.transform = 'rotate(' + h + 'deg)';
    $('#hm').style.transform = 'rotate(' + m + 'deg)';
    $('#hs').style.transform = 'rotate(' + s + 'deg)';
    $('#tclock').textContent = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    var ang = 0.6 * Math.PI, nx = 70 - Math.cos(ang) * 54 + Math.sin(Date.now() / 900) * 2, ny = 72 - Math.sin(ang) * 54;
    var n = $('#needle'); n.setAttribute('x2', nx.toFixed(1)); n.setAttribute('y2', ny.toFixed(1));
  }

  /* ---------------- start menu ---------------- */
  function setStart(v) {
    st.startOpen = v;
    $('#start').hidden = !v; $('#startBack').hidden = !v;
    $('#startOrb').setAttribute('aria-expanded', v ? 'true' : 'false');
    if (v) renderStartApps();
  }
  function renderStartApps() {
    var D = {}; (S.doors || []).forEach(function (d) { D[d.id] = d; });
    var apps = [
      { n: 'yusufisworking.com', d: 'the main window', ico: 'folder', act: 'main' },
      { n: 'Filmmaking portfolio', d: (D.films || {}).sub || '', ico: 'folder', act: 'films' },
      { n: 'YouTube editing portfolio', d: (D.edit || {}).sub || '', ico: 'folder', act: 'edit' },
      { n: st.won ? 'Music · yofe_' : 'Music (locked)', d: st.won ? 'unlocked' : 'play to unlock', ico: 'folder', act: 'game' },
      { n: 'demo beats', d: st.tapeWon ? 'year old demos' : 'locked tape', ico: 'tape', act: 'tape' },
      { n: 'by the lake', d: 'unreleased', cover: true, act: 'lake' },
      { n: 'contact.exe', d: 'book a call', ico: 'mail', act: 'contact' }
    ];
    $('#startApps').innerHTML = apps.map(function (a) {
      var pic = a.cover ? '<span class="btlcover smi-cover" aria-hidden="true"' + ((S.unreleased || {}).cover ? ' style="background-image:url(' + S.unreleased.cover + ')"' : '') + '></span>'
        : '<svg width="32" height="32" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">' + paths(I[a.ico]) + '</svg>';
      return '<button class="smi" data-act="' + a.act + '">' + pic + '<span class="smi-t"><span class="smi-n">' + a.n + '</span><span class="smi-d">' + a.d + '</span></span></button>';
    }).join('');
  }
  function showDesktop() {
    sfx('close');
    order.slice().forEach(function (id) { hideWin(id); });
    setStart(false);
  }

  /* ---------------- films / editing transition ---------------- */
  var navT = null, tickTs = [];
  function go(dest) {
    var T = (S.transitions || {})[dest] || {}, href = L[dest];
    if (!href) return;
    setStart(false);
    sfx('click'); sfx('warp');
    var blocks = '';
    for (var i = 0; i < 160; i++) blocks += '<span style="background:' + T.blocks + ';animation-delay:' + (Math.random() * 0.6).toFixed(2) + 's"></span>';
    var box = $('#trans');
    box.innerHTML = '<div class="blocks">' + blocks + '</div>' +
      '<section class="aero tdlg' + (RM ? '' : ' spawn') + '" role="dialog" aria-label="' + T.file + '">' +
        '<div class="atb"><span>' + T.file + '</span><span class="abtn aclose" aria-hidden="true">×</span></div>' +
        '<div class="pane t-pane">' +
          '<div class="t-row"><svg width="56" height="56" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">' + paths(I.folder) + '</svg>' +
          '<div class="t-txt"><span class="t-op">OPENING</span><span class="t-url">' + T.url + '</span></div></div>' +
          '<div class="t-prog"><div style="background:repeating-linear-gradient(90deg,' + T.bar + ' 0 12px,transparent 12px 15px)"></div></div>' +
          '<div class="t-btns"><button class="gbtn" data-act="cancel-go">◀ Back</button><a class="gbtn" href="' + href + '">Continue ▶</a></div>' +
        '</div></section>';
    box.hidden = false;
    tickTs.forEach(clearTimeout); tickTs = [];
    for (i = 0; i < 12; i++) tickTs.push(setTimeout(function () { sfx('tick'); }, 800 + i * 160));
    clearTimeout(navT);
    var framed = true; try { framed = window.self !== window.top; } catch (e) {}
    if (!framed) navT = setTimeout(function () { window.location.assign(href); }, 2800);
  }
  function cancelGo() {
    clearTimeout(navT); tickTs.forEach(clearTimeout); tickTs = [];
    sfx('close');
    $('#trans').hidden = true; $('#trans').innerHTML = '';
  }
  // coming back with the browser's back button: don't leave the loader up
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) { clearTimeout(navT); tickTs.forEach(clearTimeout); $('#trans').hidden = true; $('#trans').innerHTML = ''; }
  });

  /* keyed node list (keeps CSS animations running between ticks) */
  function sync(box, map, items, make, upd) {
    var seen = {};
    items.forEach(function (it) {
      var n = map[it.id];
      if (!n) { n = make(it); map[it.id] = n; box.appendChild(n); }
      upd(n, it); seen[it.id] = 1;
    });
    Object.keys(map).forEach(function (id) { if (!seen[id]) { map[id].remove(); delete map[id]; } });
  }
  var nid = 0;

  /* ---------------- yofe_unlock.exe (catch game) ---------------- */
  var CG = Object.assign({ notesToWin: 10, lives: 3, noteEvery: 9, staticEvery: 13, areaW: 400, areaH: 280 }, (S.games || {}).yofeCatch);
  var cg = { phase: st.won ? 'won' : 'ready', items: [], caught: st.won ? CG.notesToWin : 0, lives: CG.lives, px: 176 };
  var cgLoop = null, cgNodes = {};
  function cgSetX(x) { cg.px = clamp(x, 0, CG.areaW - 48); $('#cgPlayer').style.left = (cg.px / CG.areaW * 100) + '%'; }
  function cgStart() {
    clearInterval(cgLoop); sfx('click');
    cg.phase = 'play'; cg.items = []; cg.caught = 0; cg.lives = CG.lives;
    renderCG();
    var t = 0;
    cgLoop = setInterval(function () {
      t++;
      if (cg.phase !== 'play') { clearInterval(cgLoop); return; }
      var items = cg.items.map(function (it) { it.y += it.vy; return it; });
      if (t % CG.noteEvery === 0) items.push({ id: nid++, x: Math.random() * (CG.areaW - 24), y: -24, vy: 4 + Math.random() * 2, kind: 'note' });
      if (t % CG.staticEvery === 6) items.push({ id: nid++, x: Math.random() * (CG.areaW - 24), y: -24, vy: 6 + Math.random() * 2.5, kind: 'static', v: nid % 3 });
      var hit = false;
      items = items.filter(function (it) {
        if (it.y + 24 >= 244 && it.y <= 270 && it.x + 24 > cg.px + 2 && it.x < cg.px + 46) {
          if (it.kind === 'note') { cg.caught++; sfx('catch'); } else { cg.lives--; hit = true; sfx('hit'); }
          return false;
        }
        return it.y < CG.areaH + 10;
      });
      cg.items = items;
      if (hit) shake('game');
      if (cg.caught >= CG.notesToWin) {
        cg.phase = 'won'; cg.caught = CG.notesToWin; clearInterval(cgLoop); sfx('win');
        st.won = true; store.set('yiw-yofe', '1'); renderMusic();
      } else if (cg.lives <= 0) { cg.phase = 'lost'; clearInterval(cgLoop); sfx('lose'); }
      renderCG();
    }, 60 * SLOW);
  }
  function renderCG() {
    var OV = {
      ready: ['yofe_ IS LOCKED', 'Move the cassette. Catch 10 notes, dodge the static.', 'START', '#FFD23F'],
      lost: ['SIGNAL LOST', 'The static got you. Try again.', 'RETRY', '#FF6A6A'],
      won: ['ACCESS GRANTED', 'yofe_ is unlocked.', '', '#3DFF7A']
    }[cg.phase];
    $('#cgOv').hidden = !OV;
    if (OV) {
      $('#cgOvT').textContent = OV[0]; $('#cgOvT').style.color = OV[3];
      $('#cgOvS').textContent = OV[1];
      $('#cgOvB').hidden = !OV[2]; $('#cgOvB').textContent = OV[2];
      $('#cgOvLink').hidden = cg.phase !== 'won';
    }
    sync($('#cgItems'), cgNodes, cg.items, function (it) {
      return frag('<svg class="it" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true">' + paths(it.kind === 'note' ? I.note : I.statics[it.v || 0]) + '</svg>');
    }, function (n, it) {
      n.style.left = (it.x / CG.areaW * 100) + '%'; n.style.top = (it.y / CG.areaH * 100) + '%';
    });
    $('#cgHearts').innerHTML = [0, 1, 2].map(function (i) { return heartSvg(21, 18, i < cg.lives ? '#FF4A6A' : 'rgba(10,36,106,.25)'); }).join('');
    $('#cgPct').style.width = (cg.caught / CG.notesToWin * 100) + '%';
    $('#cgTxt').textContent = 'UNLOCKING ' + cg.caught + '/' + CG.notesToWin;
  }
  function cgAim(e) {
    var s = $('#cgStage'), r = s.getBoundingClientRect();
    if (!r.width) return;
    cgSetX((e.clientX - r.left) / r.width * CG.areaW - 24);
  }
  $('#cgStage').addEventListener('pointermove', cgAim);
  $('#cgStage').addEventListener('pointerdown', function (e) { if (e.target.closest('button,a')) return; cgAim(e); });

  function renderMusic() {
    var d = {}; (S.doors || []).forEach(function (x) { if (x.id === 'music') d = x; });
    var c = $('#door-music');
    $('.ctitle', c).textContent = st.won ? (d.titleUnlocked || 'MUSIC') : (d.title || 'MUSIC (LOCKED)');
    $('.csub', c).textContent = st.won ? (d.subUnlocked || 'yofe_ unlocked') : (d.sub || 'beat the game to get in');
    $('.go', c).textContent = st.won ? 'OPEN ▶' : 'PLAY TO UNLOCK ▶';
    $('#musicLock').style.display = st.won ? 'none' : '';
    if (st.startOpen) renderStartApps();
  }

  /* ---------------- tape_align.exe ---------------- */
  var TA = Object.assign({ hitsInARow: 3, startZone: 0.22, zoneShrink: 0.72, startSpeed: 0.018, speedUp: 1.3, tickMs: 30 }, (S.games || {}).tapeAlign);
  var tg = { phase: 'ready', pos: 0, dir: 1, streak: 0, c: 0.5, zw: TA.startZone, sp: TA.startSpeed, missAt: 0 };
  var tgLoop = null;
  function tgStart() {
    clearInterval(tgLoop); sfx('clunk');
    tg = { phase: 'play', pos: 0, dir: 1, streak: 0, c: 0.3 + Math.random() * 0.4, zw: TA.startZone, sp: TA.startSpeed, missAt: 0 };
    renderTG();
    tgLoop = setInterval(function () {
      if (tg.phase !== 'play') { clearInterval(tgLoop); return; }
      tg.pos += tg.dir * tg.sp;
      if (tg.pos >= 1) { tg.pos = 1; tg.dir = -1; }
      if (tg.pos <= 0) { tg.pos = 0; tg.dir = 1; }
      renderTG();
    }, TA.tickMs * SLOW);
  }
  function tgStop() {
    if (tg.phase !== 'play') return;
    if (Math.abs(tg.pos - tg.c) <= tg.zw / 2) {
      tg.streak++;
      if (tg.streak >= TA.hitsInARow) {
        clearInterval(tgLoop); sfx('win'); tg.phase = 'won'; st.tapeWon = true;
        renderTG(); renderTape(); renderMobileRows(); return;
      }
      sfx('catch');
      tg.c = 0.15 + Math.random() * 0.7; tg.zw *= TA.zoneShrink; tg.sp *= TA.speedUp;
    } else {
      sfx('wow'); shake('tg');
      tg.streak = 0; tg.c = 0.3 + Math.random() * 0.4; tg.zw = TA.startZone; tg.sp = TA.startSpeed; tg.missAt = Date.now();
    }
    renderTG();
  }
  function renderTG() {
    var OV = {
      ready: ['TAPE IS LOCKED', 'Stop the head inside the green. 3 in a row.', 'START', '#FFD23F'],
      won: ['SIGNAL LOCKED', 'The demo tape is yours.', '', '#3DFF7A']
    }[tg.phase];
    $('#tgOv').hidden = !OV;
    if (OV) {
      $('#tgOvT').textContent = OV[0]; $('#tgOvT').style.color = OV[3]; $('#tgOvS').textContent = OV[1];
      $('#tgOvB').hidden = !OV[2]; $('#tgOvB').textContent = OV[2];
      $('#tgOvPlay').hidden = !st.tapeWon;
    }
    var clear = tg.phase === 'won' ? 1 : tg.streak / TA.hitsInARow;
    var missing = Date.now() - tg.missAt < 400;
    var w = $('#tgWords');
    w.style.filter = 'blur(' + (8 * (1 - clear)).toFixed(1) + 'px)';
    w.style.transform = 'translateX(' + (missing ? 18 : ((1 - clear) * Math.sin(Date.now() / 300 + tg.pos * 9) * 6)).toFixed(1) + 'px)';
    var nz = (0.95 - 0.85 * clear).toFixed(2);
    $('#tgNoise').style.opacity = nz; $('#tgBand').style.opacity = nz;
    $('#tgBand').style.top = Math.floor(tg.pos * 150) + 'px';
    $('#tgZone').style.left = ((tg.c - tg.zw / 2) * 100).toFixed(1) + '%';
    $('#tgZone').style.width = (tg.zw * 100).toFixed(1) + '%';
    $('#tgHead').style.left = 'calc(' + (tg.pos * 100).toFixed(1) + '% - 7px)';
    $$('#tgDots span').forEach(function (s, i) { s.classList.toggle('on', i < tg.streak || tg.phase === 'won'); });
    $('#tgStreak').textContent = 'TRACKING ' + tg.streak + '/' + TA.hitsInARow;
  }

  /* ---------------- demo_beats.tape ---------------- */
  var TR = ((S.demoTape || {}).tracks || []);
  var audio = null, lastAT = 0;
  function play(i) {
    if (song && st.songOn) { song.pause(); st.songOn = false; renderSong(); }
    if (!st.tapeWon) { sfx('clunk'); open('tg'); return; }
    if (!TR[i]) return;
    if (!audio) {
      audio = new Audio(); audio.preload = 'none';
      audio.addEventListener('timeupdate', function () { var n = Date.now(); if (n - lastAT < 250) return; lastAT = n; st.pt = audio.currentTime; st.pd = audio.duration || 0; renderTape(); });
      audio.addEventListener('ended', function () { play((st.cur + 1) % TR.length); });
    }
    audio.muted = st.muted;
    if (i === st.cur && st.playing) { audio.pause(); sfx('clunk'); st.playing = false; renderTape(); droneLevel(); renderNow(); return; }
    if (i !== st.cur) { audio.src = TR[i].src; st.pt = 0; st.pd = 0; }
    sfx('clunk');
    var p = audio.play();
    if (p && p.catch) p.catch(function () { st.playing = false; renderTape(); droneLevel(); renderNow(); });
    st.cur = i; st.playing = true;
    renderTape(); droneLevel(); renderNow();
  }
  function buildTracks() {
    $('#trackList').innerHTML = TR.map(function (t, i) {
      return '<button class="trk" role="listitem" data-act="track" data-i="' + i + '"><span class="trk-no">' + (t.no || 'A' + (i + 1)) + '</span><span class="trk-n"></span><span class="trk-d">' + (t.length || '') + '</span></button>';
    }).join('');
  }
  function renderTape() {
    var won = st.tapeWon, p = st.pd ? Math.min(1, st.pt / st.pd) : 0;
    var b = $('#tapeBadge');
    b.textContent = won ? (st.playing ? 'PLAYING' : 'SIDE A') : 'LOCKED';
    b.style.color = won ? '#BFFFD0' : '#FFD9A0';
    $('#reelL').setAttribute('r', (9 + 14 * (1 - p)).toFixed(1));
    $('#reelR').setAttribute('r', (9 + 14 * p).toFixed(1));
    $$('#w-tape .hub').forEach(function (h) {
      h.classList.toggle('reel', won); h.classList.toggle('twitch', !won);
      h.classList.toggle('paused', won && !st.playing);
    });
    $('#tapeLock').hidden = won;
    $('#tapeSeekWrap').hidden = !won; $('#tapeUnlock').hidden = won;
    var pp = $('#tapePP');
    pp.textContent = !won ? '🔒' : st.playing ? '❚❚' : '▶';
    pp.setAttribute('aria-label', !won ? 'Locked, play to unlock' : st.playing ? 'Pause' : 'Play');
    $('#tapeProg').style.width = (p * 100).toFixed(1) + '%';
    $('#tapeTime').textContent = fmt(st.pt);
    $$('#trackList .trk').forEach(function (r, i) {
      $('.trk-n', r).textContent = won ? TR[i].title : '▒▒▒▒▒▒▒▒';
      r.classList.toggle('on', i === st.cur);
    });
  }
  $('#tapeSeek').addEventListener('click', function (e) {
    if (!audio || !st.pd) return;
    var r = e.currentTarget.getBoundingClientRect();
    audio.currentTime = clamp((e.clientX - r.left) / r.width, 0, 1) * st.pd;
  });
  function renderMobileRows() {
    var s = $('.mrow[data-act="tape"] .mrow-s');
    if (s) s.textContent = st.tapeWon ? 'year old demos · unlocked' : 'year old demos · locked tape';
  }

  /* ---------------- by_the_lake.exe ---------------- */
  var LG = (S.games || {}).lake || {};
  var LV = {
    1: Object.assign({ need: 8, spawnEvery: 12, lightLife: 30, drift: 0, eyeEvery: 0, eyeLife: 45, lives: 3, timeTicks: 417 }, LG[1] || LG['1']),
    2: Object.assign({ need: 12, spawnEvery: 9, lightLife: 22, drift: 2.2, eyeEvery: 22, eyeLife: 45, lives: 3, timeTicks: 417 }, LG[2] || LG['2'])
  };
  var lk = { phase: 'idle', items: [], caught: 0, lives: 3, t: 0, lvl: 1 };
  var lakeLoop = null, songT = null, lakeNodes = {};
  function openLake() {
    open('lake');
    if (lk.phase === 'open') { setGreen(true); sfx('doom'); clearTimeout(songT); songT = setTimeout(function () { songPlay(true); }, 1900); }
  }
  function lakeGo() { lakeStart(lk.phase === 'mid' || lk.phase === 'fail2' ? 2 : 1); }
  function lakeStart(lvl) {
    var cfg = LV[lvl]; clearInterval(lakeLoop); sfx('clunk');
    lk = { phase: 'l' + lvl, items: [], caught: 0, lives: cfg.lives || 3, t: 0, lvl: lvl };
    renderLake();
    lakeLoop = setInterval(function () {
      if (lk.phase !== 'l1' && lk.phase !== 'l2') { clearInterval(lakeLoop); return; }
      lk.t++;
      var t = lk.t;
      lk.items = lk.items.map(function (it) {
        it.x += it.vx; it.y += it.vy;
        if (it.x < 4 || it.x > 372) it.vx = -it.vx;
        if (it.kind === 'fly' && (it.y < 26 || it.y > 150)) it.vy = -it.vy;
        it.age++; return it;
      }).filter(function (it) { return it.age < it.ttl; });
      if (t % cfg.spawnEvery === 0) {
        var a = Math.random() * 6.28;
        lk.items.push({ id: nid++, kind: 'fly', x: 10 + Math.random() * 360, y: 30 + Math.random() * 120, vx: Math.cos(a) * cfg.drift, vy: Math.sin(a) * cfg.drift, age: 0, ttl: cfg.lightLife });
      }
      if (cfg.eyeEvery && t % cfg.eyeEvery === 0) lk.items.push({ id: nid++, kind: 'eye', x: 10 + Math.random() * 340, y: 175 + Math.random() * 40, vx: (Math.random() - 0.5) * 1.2, vy: 0, age: 0, ttl: cfg.eyeLife || 45 });
      if (t >= cfg.timeTicks) { clearInterval(lakeLoop); sfx('lose'); lk.items = []; lk.phase = 'fail' + lk.lvl; }
      renderLake();
    }, 60 * SLOW);
  }
  function lakeHit(id) {
    if (lk.phase !== 'l1' && lk.phase !== 'l2') return;
    var it = null; lk.items.forEach(function (q) { if (q.id === id) it = q; });
    if (!it) return;
    lk.items = lk.items.filter(function (q) { return q.id !== id; });
    if (it.kind === 'fly') {
      lk.caught++; sfx('fly');
      if (lk.caught >= LV[lk.lvl].need) {
        clearInterval(lakeLoop); lk.items = [];
        if (lk.lvl === 1) { sfx('win'); lk.phase = 'mid'; }
        else {
          lk.phase = 'open'; setGreen(true); sfx('doom');
          clearTimeout(songT); songT = setTimeout(function () { songPlay(true); }, 1900);
        }
      }
    } else {
      lk.lives--; sfx('hit'); shake('lake');
      if (lk.lives <= 0) { clearInterval(lakeLoop); sfx('lose'); lk.items = []; lk.phase = 'fail2'; }
    }
    renderLake();
  }
  $('#lakeStage').addEventListener('pointerdown', function (e) {
    var b = e.target.closest('[data-k]'); if (!b) return;
    e.preventDefault();
    lakeHit(+b.getAttribute('data-k'));
  });
  function renderLake() {
    var ph = lk.phase, cfg = LV[lk.lvl], open = ph === 'open';
    var OV = {
      idle: ['LOCKED', 'Two levels. Catch the lights on the lake before they go out.', 'LEVEL 1 ▶', '#3DFF7A'],
      mid: ['LEVEL 1 CLEAR', 'Faster now. Do not touch the eyes in the water.', 'LEVEL 2 ▶', '#3DFF7A'],
      fail1: ['TOO SLOW', 'The lights went out.', 'RETRY ▶', '#FF6A6A'],
      fail2: ['LEVEL 2 FAILED', 'Try again.', 'RETRY ▶', '#FF6A6A']
    }[ph];
    var ST = { idle: 'LOCKED · LEVEL 1 OF 2', l1: 'LEVEL 1 OF 2 · EASY', fail1: 'LOCKED · LEVEL 1 OF 2', mid: 'LOCKED · LEVEL 2 OF 2', l2: 'LEVEL 2 OF 2 · MEDIUM', fail2: 'LOCKED · LEVEL 2 OF 2', open: 'UNLOCKED' }[ph];
    var s = $('#lakeStatus'); s.textContent = ST; s.classList.toggle('open', open);
    $('#lakeCover').classList.toggle('big', open);
    $('#lakePlayer').hidden = !open;
    $('#lakeStage').hidden = open;
    $('#lakeOv').hidden = !OV;
    if (OV) { $('#lakeOvT').textContent = OV[0]; $('#lakeOvT').style.color = OV[3]; $('#lakeOvS').textContent = OV[1]; $('#lakeOvB').textContent = OV[2]; }
    $('#lakeLvl').textContent = 'LEVEL ' + lk.lvl;
    $('#lakeCount').textContent = lk.caught + '/' + cfg.need;
    var hs = $('#lakeHearts'), showL = lk.lvl === 2 && ph === 'l2';
    hs.hidden = !showL;
    if (showL) hs.innerHTML = [0, 1, 2].map(function (i) { return heartSvg(14, 12, i < lk.lives ? '#FF4A6A' : 'rgba(61,255,122,.2)'); }).join('');
    $('#lakeTimer').style.width = (Math.max(0, 1 - lk.t / cfg.timeTicks) * 100).toFixed(1) + '%';
    sync($('#lakeItems'), lakeNodes, lk.items, function (it) {
      var fly = it.kind === 'fly';
      return frag('<button class="lt ' + (fly ? 'fl' : 'ey') + '" data-k="' + it.id + '" aria-label="' + (fly ? 'Light' : 'Eye') + '"><svg class="' + (fly ? 'fly' : 'reyeb') + '" viewBox="' + (fly ? '0 0 6 6' : '0 0 8 4') + '" shape-rendering="crispEdges" aria-hidden="true">' + paths(fly ? I.fly : I.reye) + '</svg></button>');
    }, function (n, it) {
      n.style.left = (it.x / 400 * 100).toFixed(2) + '%'; n.style.top = (it.y / 240 * 100).toFixed(2) + '%';
    });
  }

  /* the unreleased song */
  var song = null, lastST = 0;
  function songPlay(force) {
    var U = S.unreleased || {};
    if (!song) {
      song = new Audio(U.src); song.preload = 'none';
      song.addEventListener('timeupdate', function () { var n = Date.now(); if (n - lastST < 250) return; lastST = n; st.sT = song.currentTime; st.sD = song.duration || 0; renderSong(); });
      song.addEventListener('ended', function () { st.songOn = false; renderSong(); droneLevel(); renderNow(); });
    }
    song.muted = st.muted;
    if (st.songOn && !force) { song.pause(); sfx('clunk'); st.songOn = false; renderSong(); droneLevel(); renderNow(); return; }
    if (audio && st.playing) { audio.pause(); st.playing = false; renderTape(); }
    var p = song.play();
    if (p && p.catch) p.catch(function () { st.songOn = false; renderSong(); droneLevel(); renderNow(); });
    st.songOn = true; renderSong(); droneLevel(); renderNow();
  }
  function renderSong() {
    $('#eq').classList.toggle('run', st.songOn);
    var pp = $('#songPP'); pp.textContent = st.songOn ? '❚❚' : '▶'; pp.setAttribute('aria-label', st.songOn ? 'Pause' : 'Play');
    $('#songProg').style.width = (st.sD ? Math.min(100, st.sT / st.sD * 100) : 0).toFixed(1) + '%';
    $('#songTime').textContent = fmt(st.sT);
  }
  $('#songSeek').addEventListener('click', function (e) {
    if (!song || !st.sD) return;
    var r = e.currentTarget.getBoundingClientRect();
    song.currentTime = clamp((e.clientX - r.left) / r.width, 0, 1) * st.sD;
  });

  /* ---------------- green mode ---------------- */
  var GEYES = [[6, 12.2, 150, 75, 0], [28, 76.7, 110, 55, -1.7], [52, 65.6, 190, 95, -3.1], [74, 52.2, 120, 60, -0.8], [88, 84.4, 90, 45, -4.2], [18, 44.4, 80, 40, -2.4], [62, 3.3, 130, 65, -5.1], [40, 27.8, 70, 35, -3.6]];
  function setGreen(v) {
    if (st.green === v) return;
    st.green = v;
    var g = $('#green');
    if (v) {
      g.innerHTML = '<div class="flood"></div><div class="gtint"></div><div class="gdark"></div><div class="gnoise"></div><div class="gvig"></div>' +
        '<div class="geyes">' + GEYES.map(function (e) {
          return '<div class="geye" style="left:' + e[0] + '%;top:' + e[1] + '%;width:' + e[2] + 'px;height:' + e[3] + 'px"><svg class="gskyeye" viewBox="0 0 16 8" shape-rendering="crispEdges" style="animation-delay:' + e[4] + 's">' + paths(I.geye) + '<g class="iris">' + paths(I.giris) + '</g></svg></div>';
        }).join('') + '</div><div class="tear"></div><div class="tear t2"></div><div class="inv2"></div>';
      g.hidden = false;
      aimEyes(lastPt.x, lastPt.y);
    } else { g.hidden = true; g.innerHTML = ''; }
    restack(); renderClock(); renderTrail();
  }

  /* ---------------- eye + cursor trail ---------------- */
  var lastPt = { x: -999, y: -999 }, trailPts = [], lastMove = 0;
  var trailEls = [];
  (function () { var t = $('#trail'); for (var i = 0; i < 7; i++) { var s = document.createElement('span'); s.hidden = true; t.appendChild(s); trailEls.push(s); } })();
  function renderTrail() {
    trailEls.forEach(function (el, i) {
      var p = trailPts[i];
      if (!p) { el.hidden = true; return; }
      var sz = Math.max(2, 8 - i);
      el.hidden = false;
      el.style.width = sz + 'px'; el.style.height = sz + 'px';
      el.style.transform = 'translate(' + (p.x + 8 + i * 2) + 'px,' + (p.y + 10 + i * 3) + 'px)';
      el.style.background = st.green ? 'rgba(61,255,122,' + (0.9 - i * 0.12) + ')' : i % 2 ? 'rgba(143,193,255,' + (0.8 - i * 0.1) + ')' : 'rgba(255,255,255,' + (0.9 - i * 0.12) + ')';
    });
  }
  function aimEyes(x, y) {
    var w = $('#skyeyeWrap'), r = w.getBoundingClientRect();
    var ex = (x - (r.left + r.width / 2)) / 120, ey = (y - (r.top + r.height / 2)) / 260;
    var tr = 'translate(' + clamp(ex, -4, 5).toFixed(0) + ' ' + clamp(1.5 + ey, 1, 3).toFixed(0) + ')';
    $$('.iris').forEach(function (g) { g.setAttribute('transform', tr); });
  }
  window.addEventListener('pointermove', function (e) {
    if (drag) { dragMove(e); return; }
    if (e.pointerType && e.pointerType !== 'mouse') return;
    var now = Date.now(); if (now - lastMove < 60) return; lastMove = now;
    lastPt = { x: e.clientX, y: e.clientY };
    if (!RM && !isPhone()) { trailPts.unshift(lastPt); trailPts.length = Math.min(trailPts.length, 7); renderTrail(); }
    aimEyes(e.clientX, e.clientY);
  });
  document.addEventListener('mouseleave', function () { trailPts = []; renderTrail(); });

  /* ---------------- first click: dial-up, then the drone ---------------- */
  function wake() {
    if (woke) return; woke = true;
    sfx('dialup');
    setTimeout(startDrone, 3400);
  }
  document.addEventListener('pointerdown', wake, true);
  ['touchend', 'click'].forEach(function (ev) {
    document.addEventListener(ev, function () { if (_ac && _ac.state === 'suspended' && _ac.resume) _ac.resume(); }, true);
  });

  /* hover blip (mouse only) */
  var hovSel = '.ico,.card,.gbtn,.smi,.mrow,.ct-links a';
  document.addEventListener('pointerover', function (e) {
    if (e.pointerType !== 'mouse') return;
    var el = e.target.closest(hovSel); if (!el) return;
    if (e.relatedTarget && el.contains(e.relatedTarget)) return;
    sfx('hover');
  });

  /* ---------------- actions (event delegation) ---------------- */
  var ACT = {
    films: function (el, e) { e.preventDefault(); go('films'); },
    edit: function (el, e) { e.preventDefault(); go('edit'); },
    game: function () { open('game'); },
    tape: function () { open('tape'); },
    tapegame: function () { open('tg'); },
    lake: function () { openLake(); },
    contact: function () { show('contact'); sfx('dial'); },
    main: function () { open('main'); },
    close: function (el) { close(el.getAttribute('data-win')); },
    front: function (el) { var id = el.getAttribute('data-win'); front(id); if (isPhone()) W(id).scrollTop = 0; },
    start: function () { sfx(st.startOpen ? 'close' : 'open'); setStart(!st.startOpen); },
    desktop: function () { showDesktop(); },
    mute: function () { toggleMute(); },
    ring: function () { sfx('ring'); return true; },
    'cancel-go': function () { cancelGo(); },
    'cg-start': function () { cgStart(); },
    'cg-left': function () { cgSetX(cg.px - 40); },
    'cg-right': function () { cgSetX(cg.px + 40); },
    'tg-start': function () { tgStart(); },
    'tg-stop': function (el, e) { if (e.target.closest('.ov')) return; tgStop(); },
    'play-first': function () { hideWin('tg'); show('tape'); play(0); },
    'tape-toggle': function () { play(st.cur < 0 ? 0 : st.cur); },
    'tape-prev': function () { play(st.cur <= 0 ? TR.length - 1 : st.cur - 1); },
    'tape-next': function () { play((st.cur + 1) % TR.length); },
    track: function (el) { play(+el.getAttribute('data-i')); },
    'lake-go': function () { lakeGo(); },
    'song-toggle': function () { songPlay(false); }
  };
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]'); if (!el) return;
    var fn = ACT[el.getAttribute('data-act')]; if (!fn) return;
    if (el.closest('#start') && el.getAttribute('data-act') !== 'ring') setStart(false);
    fn(el, e);
  });
  $('#startBack').addEventListener('pointerdown', function () { setStart(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && st.startOpen) { setStart(false); return; }
    if (isOpen('game') && cg.phase === 'play' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault(); cgSetX(cg.px + (e.key === 'ArrowLeft' ? -40 : 40));
    }
  });
  phoneMQ.addEventListener && phoneMQ.addEventListener('change', function () { restack(); trailPts = []; renderTrail(); });

  /* ---------------- go ---------------- */
  applyContent();
  buildTracks();
  cgSetX(cg.px);
  renderCG(); renderTG(); renderTape(); renderLake(); renderSong(); renderMusic(); renderMute(); renderNow(); renderClock(); renderMobileRows();
  restack();
  setInterval(renderClock, 1000);
})();
