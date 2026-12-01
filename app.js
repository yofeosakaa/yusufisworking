/* yusufisworking.com — simple version.
   One page with three doors; the games, demo tape and "by the lake" open in pop-up panels.
   All content comes from data.js (window.SITE). Plain JS, no build step. */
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
  var mm = function (q) { try { return window.matchMedia(q); } catch (e) { return { matches: false }; } };
  var RM = mm('(prefers-reduced-motion: reduce)').matches;
  var SLOW = RM ? 1.5 : 1; // games run slower with reduced motion
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var fmt = function (t) { t = t || 0; return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'); };

  /* ---------------- state ---------------- */
  var st = {
    muted: store.get('yiw-muted') === '1',
    won: store.get('yiw-yofe') === '1',
    tapeWon: false,
    green: false,
    cur: -1, playing: false, pt: 0, pd: 0,
    songOn: false, sT: 0, sD: 0
  };

  /* ---------------- sound (WebAudio, synthesized game sounds) ---------------- */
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
  function sfx(k) {
    if (st.muted) return;
    if (k === 'click') beep(700, 300, 0.07, 'square', 0.03);
    if (k === 'open') beep(330, 660, 0.14, 'sine', 0.04);
    if (k === 'close') beep(560, 220, 0.12, 'sine', 0.035);
    if (k === 'catch') { beep(880, 0, 0.06, 'square', 0.04); beep(1320, 0, 0.08, 'square', 0.04, 0.06); }
    if (k === 'hit') { noise(0.18, 0.12); beep(90, 50, 0.2, 'sawtooth', 0.05); }
    if (k === 'win') [523, 659, 784, 1046].forEach(function (f, j) { beep(f, 0, 0.18, 'square', 0.05, j * 0.12); });
    if (k === 'lose') [392, 330, 262, 196].forEach(function (f, j) { beep(f, 0, 0.2, 'triangle', 0.06, j * 0.14); });
    if (k === 'fly') { beep(1400, 2200, 0.08, 'sine', 0.04); beep(2800, 0, 0.05, 'sine', 0.02, 0.05); }
    if (k === 'doom') { beep(220, 28, 2.4, 'sawtooth', 0.06); tone(55, 58.5, 4, 0.06, 0); noise(1.8, 0.09, 0.2, 300); beep(880, 110, 1.2, 'square', 0.02, 0.9); }
    if (k === 'clunk') { noise(0.06, 0.1); beep(160, 90, 0.08, 'square', 0.05); }
    if (k === 'wow') { beep(300, 220, 0.5, 'sine', 0.05); beep(303, 160, 0.6, 'sine', 0.04); noise(0.3, 0.05); }
  }

  /* background texture: quiet looping ambience, downloaded only after the first click.
     Played through WebAudio so the volume works on iPhones too. Fades out while music plays and when muted. */
  var AMB = S.ambience || {};
  var AMB_SRC = AMB.src || 'assets/audio/ambience.mp3';
  var AMB_VOL = typeof AMB.volume === 'number' ? AMB.volume : 0.22;
  var amb = null, ambG = null, ambLoading = false, woke = false;
  function ambTarget() { return (st.muted || st.playing || st.songOn) ? 0 : 1; }
  function startAmb() {
    if (RM || amb || ambLoading || !window.fetch) return;
    var a = ac(); if (!a) return;
    ambLoading = true;
    fetch(AMB_SRC).then(function (r) { if (!r.ok) throw new Error('ambience ' + r.status); return r.arrayBuffer(); })
      .then(function (buf) {
        return new Promise(function (res, rej) { var p = a.decodeAudioData(buf, res, rej); if (p && p.then) p.then(res, rej); });
      })
      .then(function (b) {
        var s = a.createBufferSource(), g = a.createGain();
        s.buffer = b; s.loop = true;
        if (b.duration > 1) { s.loopStart = 0.05; s.loopEnd = b.duration - 0.05; }
        g.gain.value = 0; s.connect(g); g.connect(a.destination); s.start(0, 0.05);
        amb = s; ambG = g;
        ambLevel();
      })
      .catch(function () { ambLoading = false; });
  }
  function ambLevel() {
    if (!ambG || !_ac) return;
    var on = ambTarget(), t = _ac.currentTime;
    try { ambG.gain.cancelScheduledValues(t); ambG.gain.setTargetAtTime(on ? AMB_VOL : 0, t, on ? 0.8 : 0.08); } catch (e) {}
  }
  function wake() { if (woke) return; woke = true; setTimeout(startAmb, 250); }
  document.addEventListener('pointerdown', wake, true);
  ['touchend', 'click'].forEach(function (ev) {
    document.addEventListener(ev, function () { if (_ac && _ac.state === 'suspended' && _ac.resume) _ac.resume(); }, true);
  });

  function renderMute() {
    var b = $('#mute');
    b.classList.toggle('off', st.muted);
    $('#muteP').setAttribute('d', st.muted ? 'M5 2h1v1h1v-1h1v1h-1v1h1v1h-1v-1h-1v1h-1v-1h1v-1h-1z' : 'M5 2h1v1h-1zM6 3h1v2h-1zM5 5h1v1h-1z');
    b.setAttribute('aria-label', st.muted ? 'Sound off, turn on' : 'Sound on, turn off');
  }
  function toggleMute() {
    st.muted = !st.muted; store.set('yiw-muted', st.muted ? '1' : '0');
    if (audio) audio.muted = st.muted;
    if (song) song.muted = st.muted;
    if (!st.muted && woke && !amb) startAmb();
    ambLevel(); renderMute();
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
  var P = { K: '#101418', W: '#FFFFFF', G: '#B8C4D0', D: '#5A6878', Y: '#FFD23F', R: '#FF4A4A', P: '#C97BE8', Q: '#7A3FB0', N: '#3DFF7A', E: '#0A246A', O: '#000000', S: '#DDEBFF', C: '#EFE6CF', T: '#3A2416', F: '#FFF1A8', A: '#C8961E' };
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
    fly: sprite(['..NN..', '.NWWN.', 'NWWWWN', 'NWWWWN', '.NWWN.', '..NN..'], P),
    reye: sprite(['.RRRRRR.', 'RWWOOWWR', 'RWWOOWWR', '.RRRRRR.'], P),
    geye: sprite(EYE, { E: '#021A08', S: '#CFFFD8' }),
    giris: sprite(IRIS, { I: '#0E6A24', O: '#000000' })
  };
  var HEART = 'M1 0h2v1h1v-1h2v1h1v2h-1v1h-1v1h-1v1h-1v-1h-1v-1h-1v-1h-1v-2h1z';
  function heartSvg(w, h, fill) { return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 7 6" shape-rendering="crispEdges" aria-hidden="true"><path d="' + HEART + '" fill="' + fill + '"/></svg>'; }
  function frag(html) { var t = document.createElement('div'); t.innerHTML = html; return t.firstElementChild; }
  function hexA(hex, a) { var h = String(hex || '#5AA8FF').replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); var n = parseInt(h, 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }

  /* ---------------- content from data.js ---------------- */
  function applyContent() {
    $$('[data-ico]').forEach(function (el) { var k = el.getAttribute('data-ico'); if (I[k]) el.innerHTML = paths(I[k]); });
    $$('[data-link]').forEach(function (el) { var u = L[el.getAttribute('data-link')]; if (u) el.href = u; });
    if (S.name) $('#siteName').textContent = S.name;
    if (S.tagline) $('#tagline').textContent = S.tagline;
    (S.doors || []).forEach(function (d) {
      var c = $('#door-' + d.id); if (!c) return;
      if (d.tint) { c.style.setProperty('--tint', d.tint); c.style.setProperty('--tint-bg', hexA(d.tint, 0.22)); }
      if (d.title) $('.d-title', c).textContent = d.title;
      if (d.id !== 'music' && d.sub) $('.d-sub', c).textContent = d.sub;
      if ((d.id === 'films' || d.id === 'edit') && L[d.id]) c.href = L[d.id];
    });
    var handle = function (u) { var m = String(u || '').replace(/\/+$/, '').split('/'); return '@' + m[m.length - 1]; };
    if (L.instagram) $('#ctIg span').textContent = handle(L.instagram);
    if (L.x) $('#ctX span').textContent = handle(L.x);
    var em = String(L.email || '');
    if (em && em.indexOf('@') > 0 && em.charAt(0) !== '[') {
      var a = $('#ctEmail'); a.hidden = false; a.href = 'mailto:' + em; $('span', a).textContent = em;
      var f = $('#footEmail'); f.hidden = false; f.href = 'mailto:' + em; $('#footMailSep').hidden = false;
    }
    var T = S.demoTape || {};
    if (T.title) $('#tapeTitle').textContent = T.title;
    if (T.sub) $('#tapeSub').textContent = T.sub;
    var U = S.unreleased || {};
    if (U.tag) $('#lakeTag').textContent = U.tag;
    if (U.title) $('#lakeTitle').textContent = U.title;
    if (U.sub) $('#lakeSub').textContent = U.sub;
    if (U.cover) $$('.btlcover').forEach(function (el) { el.style.backgroundImage = 'url(' + U.cover + ')'; });
    var eq = $('#eq');
    [0, -.3, -.15, -.5, -.05, -.4, -.25, -.6, -.1, -.35, -.2, -.45, -.08, -.55, -.28, -.18].forEach(function (d) { var b = document.createElement('i'); b.style.animationDelay = d + 's'; eq.appendChild(b); });
  }

  /* ---------------- pop-up panels ---------------- */
  var order = []; // open panels, back to front
  var W = function (id) { return document.getElementById('w-' + id); };
  function isOpen(id) { return order.indexOf(id) >= 0; }
  function restack() {
    order.forEach(function (id, i) { W(id).style.zIndex = (id === 'lake' && st.green) ? 450 : 100 + i; });
    $('#scrim').hidden = order.length === 0;
    document.body.classList.toggle('locked', order.length > 0);
  }
  function show(id) {
    if (isOpen(id)) { order.splice(order.indexOf(id), 1); order.push(id); restack(); return; }
    var el = W(id);
    el.classList.remove('ready', 'shake');
    el.hidden = false; el.scrollTop = 0;
    order.push(id); restack();
    var btn = $('.mclose', el); if (btn) try { btn.focus({ preventScroll: true }); } catch (e) {}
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
    restack(); ambLevel();
  }
  function shake(id) { var el = W(id); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  $$('.modal').forEach(function (el) {
    el.addEventListener('animationend', function (e) {
      if (e.target !== el) return;
      if (e.animationName === 'jitter') el.classList.remove('shake');
      else el.classList.add('ready');
    });
  });

  /* ---------------- films / editing ---------------- */
  var navT = null;
  function go(dest) {
    var T = (S.transitions || {})[dest] || {}, href = L[dest];
    if (!href) return;
    sfx('click');
    var t = $('#trans');
    t.style.background = T.color || '#0A246A';
    $('#transLabel').textContent = T.label || 'opening';
    t.hidden = false;
    clearTimeout(navT);
    navT = setTimeout(function () { window.location.assign(href); }, RM ? 300 : 900);
  }
  function cancelGo() { clearTimeout(navT); $('#trans').hidden = true; }
  window.addEventListener('pageshow', function (e) { if (e.persisted) cancelGo(); });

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

  /* ---------------- music unlock (catch game) ---------------- */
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
      ready: ['yofe_ is locked', 'Move the cassette. Catch 10 notes, dodge the static.', 'Start', '#FFD23F'],
      lost: ['signal lost', 'The static got you. Try again.', 'Retry', '#FF8A8A'],
      won: ['access granted', 'yofe_ is unlocked.', '', '#3DFF7A']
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
    $('#cgHearts').innerHTML = [0, 1, 2].map(function (i) { return heartSvg(21, 18, i < cg.lives ? '#FF4A6A' : 'rgba(10,36,106,.2)'); }).join('');
    $('#cgPct').style.width = (cg.caught / CG.notesToWin * 100) + '%';
    $('#cgTxt').textContent = cg.caught + '/' + CG.notesToWin;
  }
  function cgAim(e) {
    var r = $('#cgStage').getBoundingClientRect();
    if (!r.width) return;
    cgSetX((e.clientX - r.left) / r.width * CG.areaW - 24);
  }
  $('#cgStage').addEventListener('pointermove', cgAim);
  $('#cgStage').addEventListener('pointerdown', function (e) { if (e.target.closest('button,a')) return; cgAim(e); });

  function renderMusic() {
    var d = {}; (S.doors || []).forEach(function (x) { if (x.id === 'music') d = x; });
    var c = $('#door-music');
    $('.d-sub', c).textContent = st.won ? (d.subUnlocked || 'yofe_ · unlocked') : (d.sub || 'locked · play to unlock');
    $('.d-go', c).textContent = st.won ? 'open →' : 'play →';
    $('#musicLock').style.display = st.won ? 'none' : '';
  }

  /* ---------------- tape unlock game ---------------- */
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
        renderTG(); renderTape(); return;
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
      ready: ['tape is locked', 'Stop the head inside the green. 3 in a row.', 'Start', '#FFD23F'],
      won: ['signal locked', 'The demo tape is yours.', '', '#3DFF7A']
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
    $('#tgBand').style.top = Math.floor(tg.pos * 142) + 'px';
    $('#tgZone').style.left = ((tg.c - tg.zw / 2) * 100).toFixed(1) + '%';
    $('#tgZone').style.width = (tg.zw * 100).toFixed(1) + '%';
    $('#tgHead').style.left = 'calc(' + (tg.pos * 100).toFixed(1) + '% - 7px)';
    $$('#tgDots span').forEach(function (s, i) { s.classList.toggle('on', i < tg.streak || tg.phase === 'won'); });
    $('#tgStreak').textContent = tg.streak + '/' + TA.hitsInARow;
  }

  /* ---------------- demo beats ---------------- */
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
    if (i === st.cur && st.playing) { audio.pause(); sfx('clunk'); st.playing = false; renderTape(); ambLevel(); return; }
    if (i !== st.cur) { audio.src = TR[i].src; st.pt = 0; st.pd = 0; }
    sfx('clunk');
    var p = audio.play();
    if (p && p.catch) p.catch(function () { st.playing = false; renderTape(); ambLevel(); });
    st.cur = i; st.playing = true;
    renderTape(); ambLevel();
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

  /* ---------------- by the lake ---------------- */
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
    var ph = lk.phase, cfg = LV[lk.lvl], isOpenSong = ph === 'open';
    var OV = {
      idle: ['locked', 'Two levels. Catch the lights on the lake before they go out.', 'Level 1 →', '#3DFF7A'],
      mid: ['level 1 clear', 'Faster now. Do not touch the eyes in the water.', 'Level 2 →', '#3DFF7A'],
      fail1: ['too slow', 'The lights went out.', 'Retry →', '#FF8A8A'],
      fail2: ['level 2 failed', 'Try again.', 'Retry →', '#FF8A8A']
    }[ph];
    var STX = { idle: 'locked · level 1 of 2', l1: 'level 1 of 2 · easy', fail1: 'locked · level 1 of 2', mid: 'locked · level 2 of 2', l2: 'level 2 of 2 · medium', fail2: 'locked · level 2 of 2', open: 'unlocked' }[ph];
    var s = $('#lakeStatus'); s.textContent = STX; s.classList.toggle('open', isOpenSong);
    $('#lakeCover').classList.toggle('big', isOpenSong);
    $('#lakePlayer').hidden = !isOpenSong;
    $('#lakeStage').hidden = isOpenSong;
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
      song.addEventListener('ended', function () { st.songOn = false; renderSong(); ambLevel(); });
    }
    song.muted = st.muted;
    if (st.songOn && !force) { song.pause(); sfx('clunk'); st.songOn = false; renderSong(); ambLevel(); return; }
    if (audio && st.playing) { audio.pause(); st.playing = false; renderTape(); }
    var p = song.play();
    if (p && p.catch) p.catch(function () { st.songOn = false; renderSong(); ambLevel(); });
    st.songOn = true; renderSong(); ambLevel();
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

  /* ---------------- green mode (reward for winning by the lake) ---------------- */
  var GEYES = [[6, 12.2, 150, 75, 0], [28, 76.7, 110, 55, -1.7], [52, 65.6, 190, 95, -3.1], [74, 52.2, 120, 60, -0.8], [88, 84.4, 90, 45, -4.2], [18, 44.4, 80, 40, -2.4], [62, 3.3, 130, 65, -5.1], [40, 27.8, 70, 35, -3.6]];
  var lastPt = { x: window.innerWidth / 2, y: window.innerHeight / 2 }, lastMove = 0;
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
      aimEyes();
    } else { g.hidden = true; g.innerHTML = ''; }
    restack();
  }
  function aimEyes() {
    $$('.geye').forEach(function (box) {
      var r = box.getBoundingClientRect();
      var ex = (lastPt.x - (r.left + r.width / 2)) / 120, ey = (lastPt.y - (r.top + r.height / 2)) / 260;
      var g = $('.iris', box);
      if (g) g.setAttribute('transform', 'translate(' + clamp(ex, -4, 5).toFixed(0) + ' ' + clamp(1.5 + ey, 1, 3).toFixed(0) + ')');
    });
  }
  window.addEventListener('pointermove', function (e) {
    if (!st.green) return;
    var now = Date.now(); if (now - lastMove < 60) return; lastMove = now;
    lastPt = { x: e.clientX, y: e.clientY }; aimEyes();
  });

  /* ---------------- actions (event delegation) ---------------- */
  var ACT = {
    films: function (el, e) { e.preventDefault(); go('films'); },
    edit: function (el, e) { e.preventDefault(); go('edit'); },
    game: function () {
      if (st.won && L.music) { window.open(L.music, '_blank', 'noopener'); return; }
      open('game');
    },
    tape: function () { open('tape'); },
    tapegame: function () { open('tg'); },
    lake: function () { openLake(); },
    contact: function () { open('contact'); },
    close: function (el) { close(el.getAttribute('data-win')); },
    'close-top': function () { if (order.length) close(order[order.length - 1]); },
    mute: function () { toggleMute(); },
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
    fn(el, e);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (!$('#trans').hidden) { cancelGo(); return; }
      if (order.length) { close(order[order.length - 1]); return; }
    }
    if (isOpen('game') && cg.phase === 'play' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault(); cgSetX(cg.px + (e.key === 'ArrowLeft' ? -40 : 40));
    }
  });

  /* ---------------- go ---------------- */
  applyContent();
  buildTracks();
  cgSetX(cg.px);
  renderCG(); renderTG(); renderTape(); renderLake(); renderSong(); renderMusic(); renderMute();
  restack();
})();
