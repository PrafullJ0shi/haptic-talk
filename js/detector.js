/* Haptic Talk: on-device loudness and sound-pattern heuristics. No ML, no network.
   features(): one analysis frame from the microphone. createDetector(): knock / alarm / speech rules.
   createLevelMapper(): loudness above the room floor, 0..1, for the live vibration meter. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.HT = root.HT || {};
  root.HT.detector = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* timeData: Float32Array samples (-1..1). freqDb: Float32Array of dB per FFT bin (AnalyserNode style).
     Returns {db, low, mid, high, speechFrac, tonal, peakHz}. */
  function features(timeData, freqDb, sampleRate) {
    var sum = 0, i;
    for (i = 0; i < timeData.length; i++) sum += timeData[i] * timeData[i];
    var rms = Math.sqrt(sum / Math.max(1, timeData.length));
    var db = 20 * Math.log10(rms + 1e-9);
    var binHz = sampleRate / (2 * freqDb.length);
    var low = 0, mid = 0, high = 0, speech = 0, all = 0;
    var tMax = -1, tIdx = -1, tSum = 0, tCount = 0;
    var p = new Array(freqDb.length);
    for (i = 0; i < freqDb.length; i++) {
      var d = freqDb[i];
      p[i] = isFinite(d) ? Math.pow(10, d / 10) : 0;
      var hz = i * binHz;
      if (hz >= 80 && hz < 400) low += p[i];
      else if (hz >= 400 && hz < 2000) mid += p[i];
      else if (hz >= 2000 && hz < 6000) high += p[i];
      if (hz >= 60 && hz < 8000) all += p[i];
      if (hz >= 100 && hz < 3400) speech += p[i];
      if (hz >= 800 && hz < 5000) { tSum += p[i]; tCount++; if (p[i] > tMax) { tMax = p[i]; tIdx = i; } }
    }
    var band = low + mid + high || 1;
    var tonal = 0, peakHz = 0;
    if (tIdx > 0 && tCount > 3 && tSum > 0) {
      var peak3 = (p[tIdx - 1] + p[tIdx] + (p[tIdx + 1] || 0));
      var rest = (tSum - peak3) / Math.max(1, tCount - 3) + 1e-30;
      tonal = 10 * Math.log10((peak3 / 3) / rest);
      peakHz = tIdx * binHz;
    }
    return { db: db, low: low / band, mid: mid / band, high: high / band, speechFrac: all > 0 ? speech / all : 0, tonal: tonal, peakHz: peakHz };
  }

  /* Tracks the quiet floor of the room (fast down, slow up). */
  function createFloor(initial) {
    var floor = initial == null ? null : initial;
    return {
      update: function (db) {
        if (floor === null) floor = db;
        else if (db < floor) floor += (db - floor) * 0.2;
        else floor += (db - floor) * 0.0015;
        floor = Math.max(-90, Math.min(-35, floor));
        return floor;
      },
      get: function () { return floor === null ? -70 : floor; }
    };
  }

  /* Map loudness above the floor to 0..1. sensitivity -6..+6 dB (positive = reacts to quieter sound). */
  function createLevelMapper(opts) {
    opts = opts || {};
    var fl = createFloor();
    var range = opts.range || 36;
    return {
      push: function (db) {
        var f = fl.update(db);
        var gate = 6 - (opts.sensitivity || 0);
        var l = (db - (f + gate)) / range;
        return Math.max(0, Math.min(1, l));
      },
      floor: fl.get
    };
  }

  function createDetector(opts) {
    opts = opts || {};
    var sens = opts.sensitivity || 0; // dB
    var fl = createFloor();
    var hist = [];      // frames in the last 3 s
    var startT = null, pending = null;
    var last = { knock: -1e9, alarm: -1e9, speech: -1e9 };
    function thr(x) { return x - sens; }

    function window_(t, ms) { var out = []; for (var i = hist.length - 1; i >= 0 && hist[i].t >= t - ms; i--) out.unshift(hist[i]); return out; }

    function push(f) {
      var events = [], t = f.t;
      if (startT === null) startT = t;
      var floor = fl.update(f.db);
      var fr = { t: t, db: f.db, above: f.db - floor, tonal: f.tonal, peakHz: f.peakHz, speechFrac: f.speechFrac };
      hist.push(fr);
      while (hist.length && hist[0].t < t - 3000) hist.shift();
      if (t - startT < 1200) return events; // calibrating

      // Alarm-like: loud, tonal, stable pitch, 300 ms or more inside the last 1.5 s
      var w15 = window_(t, 1500);
      var tl = w15.filter(function (x) { return x.above >= thr(18) && x.tonal >= 24 && x.peakHz >= 500 && x.peakHz <= 5000; });
      var loud15 = w15.filter(function (x) { return x.above >= thr(18); });
      var alarmNow = false;
      var stillTonal = w15.slice(-4).some(function (x) { return x.above >= thr(18) && x.tonal >= 24; });
      if (stillTonal && tl.length >= 12 && loud15.length && tl.length / loud15.length >= 0.7) {
        var hz = tl.map(function (x) { return x.peakHz; }).sort(function (a, b) { return a - b; });
        var med = hz[hz.length >> 1];
        var stable = hz.filter(function (h) { return Math.abs(h - med) <= med * 0.08; }).length / hz.length;
        if (stable >= 0.7) alarmNow = true;
      }
      if (alarmNow && t - last.alarm > 2500) { last.alarm = t; events.push({ type: 'alarm', t: t }); pending = null; }

      // Knock-like: sharp rise, then gone within about 250 ms, not tonal
      if (pending) {
        if (f.db > pending.peak) pending.peak = f.db;
        if (t - pending.t0 >= 260) {
          if (f.db <= pending.peak - 14 && t - last.alarm > 1500) { last.knock = pending.t0; events.push({ type: 'knock', t: t }); }
          pending = null;
        }
      } else if (t - last.knock > 500 && fr.above >= thr(16) && f.tonal < 20) {
        var base = window_(t - 80, 220);
        if (base.length >= 3) {
          var m = base.reduce(function (a, x) { return a + x.db; }, 0) / base.length;
          if (f.db - m >= thr(12)) pending = { t0: t, peak: f.db };
        }
      }

      // Speech-like: 1.5 s of speech-band energy with 2 to 8 Hz loudness bumps, not alarm-like
      var w = window_(t, 1500);
      if (w.length >= 30 && t - last.speech > 3000 && t - last.alarm > 3000 && !pending) {
        var active = w.filter(function (x) { return x.above >= thr(9); });
        if (active.length / w.length >= 0.6) {
          var sf = active.reduce(function (a, x) { return a + x.speechFrac; }, 0) / active.length;
          var tonalFrac = w.filter(function (x) { return x.tonal >= 24; }).length / w.length;
          if (sf >= 0.6 && tonalFrac < 0.5) {
            var sm = w.map(function (x, i) {
              var a = Math.max(0, i - 1), b = Math.min(w.length - 1, i + 1);
              return (w[a].db + w[i].db + w[b].db) / 3;
            });
            var mean = sm.reduce(function (a, b) { return a + b; }, 0) / sm.length;
            var high = false, peaks = 0;
            sm.forEach(function (v) {
              if (!high && v > mean + 1.5) { high = true; peaks++; }
              else if (high && v < mean - 1.5) high = false;
            });
            if (peaks >= 3 && peaks <= 12) { last.speech = t; events.push({ type: 'speech', t: t }); }
          }
        }
      }
      return events;
    }
    return { push: push, floor: fl.get, setSensitivity: function (s) { sens = s; } };
  }

  return { features: features, createFloor: createFloor, createLevelMapper: createLevelMapper, createDetector: createDetector };
});
