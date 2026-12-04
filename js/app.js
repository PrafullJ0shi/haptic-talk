/* Haptic Talk: UI wiring for the three modes. */
(function () {
  'use strict';
  var HT = window.HT, TL = HT.timeline, DET = HT.detector;
  var $ = function (id) { return document.getElementById(id); };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- capability ---------- */
  var ua = navigator.userAgent || '';
  var hasVibrate = typeof navigator.vibrate === 'function';
  var isAndroid = /Android/i.test(ua);
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function vib(p) { try { return hasVibrate ? navigator.vibrate(p) : false; } catch (e) { return false; } }
  var vibReal = hasVibrate && isAndroid;

  (function showCapability() {
    var s = $('cap-status'), d = $('cap-detail');
    if (vibReal) {
      s.textContent = 'Vibration: available on this phone.';
      d.textContent = 'Android Chrome accepts vibration. Open the Feel text tab and tap Test vibration to confirm your phone responds.';
    } else if (hasVibrate) {
      s.textContent = 'Vibration: the browser accepts it, but this is probably not a phone.';
      d.textContent = 'Most laptops have no vibration motor, so you may feel nothing. Buzz audio and the waveform work. A laptop trackpad motor cannot be reached from a web page.';
    } else if (isIOS) {
      s.textContent = 'Vibration: not available on iPhone or iPad.';
      d.textContent = 'Safari has no Vibration API. You get the audio buzz, the waveform and captions. Open this page in Chrome on an Android phone to feel it.';
    } else {
      s.textContent = 'Vibration: not available in this browser.';
      d.textContent = 'Desktop browsers have no Vibration API or no motor. You get the audio buzz and the waveform. Open this page in Chrome on an Android phone to feel it.';
    }
  })();

  /* ---------- settings ---------- */
  var defaults = { out: vibReal ? 'vibrate' : 'audio', speed: 1, pitch: 200, intensity: 80, liveVib: true, liveSens: 0, alertSens: 0, text: 'Hello, how are you?', alerts: {} };
  var S = Object.assign({}, defaults);
  try { Object.assign(S, JSON.parse(localStorage.getItem('ht.settings') || '{}')); } catch (e) { /* ignore */ }
  if (!hasVibrate && S.out !== 'audio') S.out = 'audio';
  function save() { try { localStorage.setItem('ht.settings', JSON.stringify(S)); } catch (e) { /* ignore */ } }

  /* ---------- tabs ---------- */
  var tabs = ['text', 'live', 'alerts'];
  function stopAll(reason) { stopText(); stopLive(reason); stopAlerts(reason); stopCaptions(); }
  function selectTab(name, focus) {
    var current = tabs.filter(function (n) { return !$('panel-' + n).hidden; })[0];
    if (current && current !== name) stopAll('Stopped because you changed tab.');
    tabs.forEach(function (n) {
      var on = n === name;
      $('panel-' + n).hidden = !on;
      $('tab-' + n).setAttribute('aria-selected', on ? 'true' : 'false');
      $('tab-' + n).tabIndex = on ? 0 : -1;
    });
    if (focus) $('tab-' + name).focus();
    window.scrollTo(0, 0);
    redrawIdle();
    try { history.replaceState(null, '', '#' + name); } catch (e) { /* ignore */ }
  }
  tabs.forEach(function (n, i) {
    $('tab-' + n).addEventListener('click', function () { selectTab(n); });
    $('tab-' + n).addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); selectTab(tabs[(i + d + tabs.length) % tabs.length], true); }
    });
  });

  var scopes = {};
  function scope(name) { return scopes[name] || (scopes[name] = new HT.Scope($('scope-' + name))); }

  /* ================= 1. Feel text ================= */
  var buzz = new HT.BuzzPlayer();
  var tl = TL.buildTimeline(''), pattern = [], playing = null;
  var textIn = $('text-in');

  function bindSlider(id, key, fmt, after) {
    var el = $(id), out = $(id + '-o');
    el.value = S[key];
    function upd() { S[key] = +el.value; out.textContent = fmt(+el.value); save(); if (after) after(); }
    el.addEventListener('input', upd);
    out.textContent = fmt(+el.value);
  }
  bindSlider('speed', 'speed', function (v) { return v.toFixed(1) + 'x'; }, function () { rebuild(); });
  bindSlider('pitch', 'pitch', function (v) { return v + ' Hz'; });
  bindSlider('intensity', 'intensity', function (v) { return v + '%'; }, function () { rebuild(); });

  Array.prototype.forEach.call(document.getElementsByName('out'), function (r) {
    r.checked = r.value === S.out;
    if (!hasVibrate && r.value !== 'audio') { r.disabled = true; r.title = 'Not available in this browser'; }
    r.addEventListener('change', function () { S.out = r.value; save(); });
  });

  function renderWords() {
    var box = $('now-words'); box.textContent = '';
    tl.words.forEach(function (w, i) {
      var sp = document.createElement('span'); sp.textContent = w.text; sp.dataset.i = i; box.appendChild(sp); box.appendChild(document.createTextNode(' '));
    });
  }
  function rebuild() {
    S.text = textIn.value; save();
    $('text-count').textContent = textIn.value.length + ' of ' + TL.MAX_CHARS;
    tl = TL.buildTimeline(textIn.value, { speed: S.speed });
    pattern = TL.toVibratePattern(tl, { intensity: S.intensity / 100 });
    var chunks = TL.chunkPattern(pattern);
    $('pattern-out').textContent = pattern.length ? '[' + pattern.join(', ') + ']' : '(empty: type some text)';
    $('pattern-meta').textContent = pattern.length
      ? pattern.length + ' entries, ' + Math.round(TL.patternTotal(pattern)) + ' ms, on-off in ms starting with on. Sent in ' + chunks.length + ' call' + (chunks.length > 1 ? 's' : '') + ' (Chrome allows 99 entries per call).'
      : 'No pattern yet.';
    renderWords();
    if (!playing) drawText(-1);
  }
  function drawText(t) { scope('text').drawText(tl, t, { pitch: S.pitch, intensity: S.intensity / 100 }); }

  textIn.value = S.text || defaults.text;
  textIn.addEventListener('input', function () { if (playing) stopText(); $('preset').value = ''; rebuild(); });
  $('preset').addEventListener('change', function (e) { if (e.target.value) { textIn.value = e.target.value; rebuild(); } });

  var playBtn = $('play');
  function stopText() {
    if (!playing) return;
    playing.timers.forEach(clearTimeout); cancelAnimationFrame(playing.raf);
    buzz.stop(); vib(0); playing = null;
    playBtn.textContent = 'Play';
    drawText(-1);
    Array.prototype.forEach.call($('now-words').children, function (s) { s.className = ''; });
  }
  function startText() {
    if (!tl.duration) { $('test-result').textContent = 'Type some text first.'; return; }
    var out = S.out, notes = '';
    if ((out === 'vibrate' || out === 'both') && !hasVibrate) { out = 'audio'; notes = 'This browser cannot vibrate, so only the audio buzz is playing.'; }
    var useVib = out !== 'audio', useAudio = out !== 'vibrate';
    if (useAudio && !buzz.supported()) { useAudio = false; notes = 'This browser has no WebAudio.'; }
    $('test-result').textContent = notes;
    var lead = 60, start = performance.now() + lead, timers = [];
    if (useAudio) buzz.play(tl, { pitch: S.pitch, intensity: S.intensity / 100 });
    if (useVib) {
      TL.chunkPattern(pattern).forEach(function (c) {
        timers.push(setTimeout(function () { vib(c.pattern); }, Math.max(0, lead + c.at - 4)));
      });
    }
    playing = { start: start, timers: timers, raf: 0, last: 0 };
    playBtn.textContent = 'Stop';
    function frame(now) {
      if (!playing) return;
      var t = now - start;
      if (t > tl.duration + 200) { stopText(); return; }
      if (!reduceMotion || now - playing.last > 125) {
        playing.last = now;
        drawText(Math.max(0, t));
        var spans = $('now-words').children;
        for (var i = 0, k = 0; i < spans.length; i++) {
          var w = tl.words[+spans[i].dataset.i]; if (!w) continue;
          spans[i].className = t >= w.end ? 'done' : (t >= w.start ? 'now' : '');
        }
      }
      playing.raf = requestAnimationFrame(frame);
    }
    playing.raf = requestAnimationFrame(frame);
  }
  playBtn.addEventListener('click', function () { if (playing) stopText(); else startText(); });

  $('test-vib').addEventListener('click', function () {
    var r = $('test-result');
    if (!hasVibrate) { r.textContent = 'This browser has no Vibration API, so there is nothing to test. Use Buzz audio, or open the page in Chrome on an Android phone.'; return; }
    var ok = vib([120, 80, 120]);
    if (!ok) r.textContent = 'The browser refused the vibration. Tap the page once more, and check that vibration is not switched off in your phone settings.';
    else if (!vibReal) r.textContent = 'The browser accepted the call, but this device is probably not a phone. You may feel nothing.';
    else r.textContent = 'Sent two short pulses. If you felt them, your phone works. If not, check silent mode and the system vibration or touch feedback setting.';
  });

  $('copy').addEventListener('click', function () {
    var txt = JSON.stringify(pattern), b = $('copy');
    function done(ok) { b.textContent = ok ? 'Copied' : 'Copy failed, select the text above'; setTimeout(function () { b.textContent = 'Copy pattern'; }, 1800); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { done(true); }, function () { done(false); });
    else { var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; } ta.remove(); done(ok); }
  });

  /* ================= shared mic helpers ================= */
  function micError(e) {
    var n = e && e.name;
    if (n === 'NotAllowedError' || n === 'SecurityError') return 'Microphone permission was blocked. Allow it in the browser site settings, then tap Start again.';
    if (n === 'NotFoundError') return 'No microphone was found on this device.';
    if (n === 'NotReadableError') return 'The microphone is busy. Close other apps that use it, then try again.';
    return 'Could not start the microphone: ' + ((e && e.message) || n || 'unknown error');
  }
  var micSupported = new HT.Mic().supported();

  /* ================= 2. Feel the room ================= */
  var live = null; // {mic, mapper, hist, ...}
  var liveOpts = { sensitivity: S.liveSens };
  var liveBtn = $('live-go');
  $('live-vib').checked = !!S.liveVib && hasVibrate;
  $('live-vib').disabled = !hasVibrate;
  $('live-vib').addEventListener('change', function (e) { S.liveVib = e.target.checked; save(); if (!e.target.checked) vib(0); });
  $('live-sens').value = S.liveSens;
  $('live-sens-o').textContent = fmtSens(S.liveSens);
  function fmtSens(v) { return (v > 0 ? '+' : '') + v; }
  $('live-sens').addEventListener('input', function (e) { S.liveSens = liveOpts.sensitivity = +e.target.value; $('live-sens-o').textContent = fmtSens(S.liveSens); save(); });

  async function startLive() {
    if (!micSupported) { $('live-status').textContent = 'This browser cannot open the microphone from a web page.'; return; }
    var st = { mic: new HT.Mic(), mapper: DET.createLevelMapper(liveOpts), hist: [], td: null, level: 0, lastVib: 0, vibbing: false, raf: 0, lastDraw: 0, lastText: 0 };
    live = st;
    liveBtn.disabled = true; $('live-status').textContent = 'Asking for the microphone…';
    try {
      await st.mic.start(function (f) {
        var l = st.mapper.push(f.db);
        st.level = Math.max(l, st.level * 0.8);
        st.td = f.td;
        st.hist.push({ level: st.level }); if (st.hist.length > 240) st.hist.shift();
        if (S.liveVib && hasVibrate && f.t - st.lastVib >= 50) {
          st.lastVib = f.t;
          var p = TL.levelToPulse(st.level, 50, 1);
          if (p) { vib(p); st.vibbing = true; } else if (st.vibbing) { vib(0); st.vibbing = false; }
        }
      }, function (msg) { stopLive(msg); });
    } catch (e) {
      live = null; liveBtn.disabled = false;
      $('live-status').textContent = micError(e); return;
    }
    liveBtn.disabled = false; liveBtn.textContent = 'Stop listening';
    $('live-status').textContent = 'Listening. Keep this screen on. Sound stays on this phone.';
    (function frame(now) {
      if (live !== st) return;
      if (!reduceMotion || now - st.lastDraw > 125) { st.lastDraw = now; scope('live').drawLive(st.td, st.hist, { gain: 6 }); }
      if (now - st.lastText > 200) { st.lastText = now; $('live-level').textContent = Math.round(st.level * 100) + '%'; }
      st.raf = requestAnimationFrame(frame);
    })(performance.now());
  }
  function stopLive(msg) {
    if (!live) return;
    cancelAnimationFrame(live.raf); live.mic.stop(); vib(0); live = null;
    liveBtn.textContent = 'Start listening'; liveBtn.disabled = false;
    $('live-status').textContent = msg || 'Not listening.';
    $('live-level').textContent = '0%';
    scope('live').drawLive(null, []);
  }
  liveBtn.addEventListener('click', function () { if (live) stopLive(); else startLive(); });

  /* ---------- captions ---------- */
  var caps = new HT.Captions(), capText = '';
  var capBtn = $('cap-go');
  var capOnline = $('cap-online');
  if (!caps.supported()) {
    $('cap-note').textContent = 'Live captions are not available in this browser. Chrome on Android and desktop Chrome and Edge have them. Firefox and Safari on iPhone do not give web pages speech recognition. The loudness meter still works.';
    capBtn.disabled = true; capOnline.disabled = true;
  }
  function stopCaptions() {
    caps.stop(); capBtn.textContent = 'Start captions'; $('cap-interim').textContent = '';
  }
  capBtn.addEventListener('click', async function () {
    if (caps.active) { stopCaptions(); $('cap-live-status').textContent = 'Captions stopped.'; return; }
    capText = ''; $('cap-final').textContent = ''; $('cap-interim').textContent = '';
    var st = $('cap-live-status'); st.textContent = 'Starting captions…';
    var ok = await caps.start({
      text: function (fin, interim) {
        capText = (capText + fin).slice(-1500);
        $('cap-final').textContent = capText; $('cap-interim').textContent = interim;
        var box = $('captions'); box.scrollTop = box.scrollHeight;
      },
      mode: function (m) { st.textContent = m === 'device' ? 'Captions running on this device.' : 'Captions running through your browser\u2019s online speech service (in Chrome, Google).'; },
      error: function (code) {
        var msg = {
          'unsupported': 'Captions are not available in this browser.',
          'needs-consent': 'On-device captions are not available here. Tick the box above to allow your browser\u2019s online speech service, then start again.',
          'not-allowed': 'Microphone permission was blocked for captions.',
          'service-not-allowed': 'The browser blocked its speech service.',
          'audio-capture': 'Captions could not get the microphone. If the loudness meter is running, stop it first.',
          'network': 'Captions need a network connection in this browser and could not reach it.'
        }[code] || 'Captions stopped: ' + code;
        st.textContent = msg; capBtn.textContent = 'Start captions';
      },
      end: function () { capBtn.textContent = 'Start captions'; }
    }, { allowOnline: capOnline.checked });
    if (ok) capBtn.textContent = 'Stop captions';
  });

  /* ================= 3. Sound alerts ================= */
  var ALERTS = {
    knock: { label: 'Knock or door-like', desc: 'A sharp bang that fades within a quarter of a second.', def: '70, 80, 70, 80, 70' },
    alarm: { label: 'Alarm-like tone', desc: 'A loud, steady tone with a fixed pitch, such as a beeping alarm. Needs about a third of a second.', def: '500, 150, 500, 150, 500' },
    speech: { label: 'Someone is speaking', desc: 'Voice-like loudness rhythm for about a second and a half.', def: '60, 60, 120, 60, 60, 60, 120' }
  };
  var alertCfg = {};
  Object.keys(ALERTS).forEach(function (k) {
    var saved = (S.alerts && S.alerts[k]) || {};
    alertCfg[k] = { on: saved.on !== false, pat: saved.pat || ALERTS[k].def };
  });
  function saveAlerts() { S.alerts = alertCfg; save(); }
  (function renderAlertList() {
    var ul = $('alert-list');
    Object.keys(ALERTS).forEach(function (k) {
      var li = document.createElement('li'), a = ALERTS[k];
      li.innerHTML = '<label class="name"><input type="checkbox" data-k="' + k + '"><span></span></label><p class="desc"></p>' +
        '<div class="pat"><input type="text" inputmode="text" aria-label="Pattern in milliseconds for ' + a.label + '" data-k="' + k + '"><button type="button" class="btn btn-secondary" data-test="' + k + '">Test</button><button type="button" class="btn btn-secondary" data-reset="' + k + '">Reset</button></div>' +
        '<p class="bad" data-bad="' + k + '"></p>';
      li.querySelector('.name span').textContent = a.label;
      li.querySelector('.desc').textContent = a.desc + ' Pattern is on, off, on, off in milliseconds.';
      var cb = li.querySelector('input[type=checkbox]'), tx = li.querySelector('input[type=text]');
      cb.checked = alertCfg[k].on; tx.value = alertCfg[k].pat;
      cb.addEventListener('change', function () { alertCfg[k].on = cb.checked; saveAlerts(); });
      tx.addEventListener('input', function () {
        var p = TL.parsePattern(tx.value), bad = li.querySelector('[data-bad]');
        if (p) { alertCfg[k].pat = tx.value; saveAlerts(); bad.textContent = ''; }
        else bad.textContent = 'Use whole milliseconds like 80, 60, 80. Up to 24 numbers, 2000 ms each, 6 s in total.';
      });
      li.querySelector('[data-test]').addEventListener('click', function () {
        var p = TL.parsePattern(tx.value) || TL.parsePattern(ALERTS[k].def);
        if (!hasVibrate) { showBanner('Test: ' + a.label + ' (this browser cannot vibrate)'); return; }
        vib(p);
      });
      li.querySelector('[data-reset]').addEventListener('click', function () { tx.value = ALERTS[k].def; alertCfg[k].pat = ALERTS[k].def; li.querySelector('[data-bad]').textContent = ''; saveAlerts(); });
      ul.appendChild(li);
    });
  })();

  var alertOpts = { sensitivity: S.alertSens }, alertRun = null, alertBtn = $('alert-go'), bannerTimer = 0;
  $('alert-sens').value = S.alertSens; $('alert-sens-o').textContent = fmtSens(S.alertSens);
  $('alert-sens').addEventListener('input', function (e) {
    S.alertSens = alertOpts.sensitivity = +e.target.value; $('alert-sens-o').textContent = fmtSens(S.alertSens); save();
    if (alertRun) alertRun.det.setSensitivity(S.alertSens);
  });
  function showBanner(text) {
    var b = $('banner'); b.textContent = text; b.hidden = false;
    clearTimeout(bannerTimer); bannerTimer = setTimeout(function () { b.hidden = true; }, 6000);
  }
  function logAlert(label) {
    var ol = $('alert-log'); if (ol.children.length === 1 && ol.firstChild.className === 'note') ol.textContent = '';
    var li = document.createElement('li'), d = new Date();
    li.textContent = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '  ' + label;
    ol.insertBefore(li, ol.firstChild); while (ol.children.length > 8) ol.removeChild(ol.lastChild);
  }
  async function startAlerts() {
    if (!micSupported) { $('alert-status').textContent = 'This browser cannot open the microphone from a web page.'; return; }
    var st = { mic: new HT.Mic(), det: DET.createDetector(alertOpts), hist: [], td: null, raf: 0, lastDraw: 0, mapper: DET.createLevelMapper({ sensitivity: 0 }), started: 0, calibrated: false };
    alertRun = st; alertBtn.disabled = true; $('alert-status').textContent = 'Asking for the microphone…';
    try {
      await st.mic.start(function (f) {
        st.td = f.td;
        var entry = { level: st.mapper.push(f.db) };
        st.hist.push(entry); if (st.hist.length > 240) st.hist.shift();
        st.det.push(f).forEach(function (ev) {
          var a = ALERTS[ev.type], cfg = alertCfg[ev.type];
          if (!cfg.on) return;
          entry.mark = true;
          var p = TL.parsePattern(cfg.pat) || TL.parsePattern(a.def);
          vib(p);
          showBanner(a.label);
          logAlert(a.label);
        });
        if (!st.calibrated && f.t - st.started > 1300) { st.calibrated = true; $('alert-status').textContent = 'Watching. Keep this screen on. Sound stays on this phone.'; }
      }, function (msg) { stopAlerts(msg); });
    } catch (e) { alertRun = null; alertBtn.disabled = false; $('alert-status').textContent = micError(e); return; }
    st.started = performance.now();
    alertBtn.disabled = false; alertBtn.textContent = 'Stop watching';
    $('alert-status').textContent = 'Calibrating to the room. Stay quiet for a second…';
    (function frame(now) {
      if (alertRun !== st) return;
      if (!reduceMotion || now - st.lastDraw > 125) { st.lastDraw = now; scope('alerts').drawLive(st.td, st.hist, { gain: 6 }); }
      st.raf = requestAnimationFrame(frame);
    })(performance.now());
  }
  function stopAlerts(msg) {
    if (!alertRun) return;
    cancelAnimationFrame(alertRun.raf); alertRun.mic.stop(); vib(0); alertRun = null;
    alertBtn.textContent = 'Start watching'; alertBtn.disabled = false;
    $('alert-status').textContent = msg || 'Not watching.';
    scope('alerts').drawLive(null, []);
  }
  alertBtn.addEventListener('click', function () { if (alertRun) stopAlerts(); else startAlerts(); });

  /* ---------- page lifecycle, redraw, install ---------- */
  function redrawIdle() {
    requestAnimationFrame(function () {
      if (!$('panel-text').hidden) { scope('text').resize(); if (!playing) drawText(-1); }
      if (!$('panel-live').hidden && !live) { scope('live').resize(); scope('live').drawLive(null, []); }
      if (!$('panel-alerts').hidden && !alertRun) { scope('alerts').resize(); scope('alerts').drawLive(null, []); }
    });
  }
  window.addEventListener('resize', redrawIdle);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener && window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redrawIdle);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { vib(0); }
    else { [live, alertRun].forEach(function (r) { if (r && navigator.wakeLock && !r.mic.wake) navigator.wakeLock.request('screen').then(function (w) { r.mic.wake = w; }, function () {}); }); }
  });

  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; $('install').hidden = false; });
  $('install').addEventListener('click', function () { if (deferred) { deferred.prompt(); deferred = null; $('install').hidden = true; } });
  window.addEventListener('appinstalled', function () { $('install').hidden = true; });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache is optional */ });
  }

  var initial = (location.hash || '').slice(1);
  rebuild();
  selectTab(tabs.indexOf(initial) >= 0 ? initial : 'text');
  window.__ht = { get pattern() { return pattern; }, get timeline() { return tl; } }; // read-only handles for the test page
})();
