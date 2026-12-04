/* Haptic Talk: text -> rhythm timeline -> vibration pattern.
   Pure functions, no DOM. Works in the browser and in Node (tests). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.HT = root.HT || {};
  root.HT.timeline = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var FUNCTION_WORDS = ['a', 'an', 'the', 'of', 'to', 'in', 'on', 'at', 'is', 'it', 'and', 'or', 'but', 'for',
    'as', 'by', 'be', 'am', 'are', 'was', 'i', 'we', 'he', 'she', 'you', 'my', 'me', 'do', 'so', 'if', 'that', 'this'];
  var DIGIT_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

  // Base timings in ms at speed 1.0
  var T = {
    vowelShort: 90, vowelLong: 170, click: 14, hiss: 38, hum: 28,
    syllableGap: 10, wordGap: 90, comma: 220, stop: 380, newline: 420, dash: 160,
    maxCluster: 3
  };
  var MAX_CHARS = 400;

  function isVowelAt(w, i) {
    var c = w[i];
    if ('aeiou'.indexOf(c) >= 0) return true;
    if (c === 'y') return i > 0 || !(w[i + 1] && 'aeiou'.indexOf(w[i + 1]) >= 0);
    return false;
  }

  // Split consonant string into units: digraphs count as one sound.
  function consonantUnits(s) {
    var out = [], i = 0;
    while (i < s.length) {
      var two = s.substr(i, 2);
      if (['ch', 'sh', 'th', 'ph', 'wh', 'ck', 'ng'].indexOf(two) >= 0) { out.push(two); i += 2; }
      else { out.push(s[i]); i += 1; }
    }
    return out;
  }

  /* Rule-based syllables for one English-ish word.
     Returns [{text, onset, nucleus, coda, vowel, long}] */
  function syllabify(word) {
    var w = String(word || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '');
    if (!w) return [];
    var groups = [], i = 0;
    while (i < w.length) {
      if (isVowelAt(w, i)) {
        var s = i;
        while (i < w.length && isVowelAt(w, i)) i++;
        groups.push([s, i]);
      } else i++;
    }
    if (!groups.length) groups.push([w.length - 1, w.length]); // "hmm", "tsk": one syllable on last letter
    var silentE = false;
    if (groups.length > 1) {
      var last = groups[groups.length - 1];
      if (last[0] === w.length - 1 && w[w.length - 1] === 'e') {
        var prev = w[w.length - 2];
        var leEnding = prev === 'l' && w.length > 2 && !isVowelAt(w, w.length - 3);
        if (!leEnding && !isVowelAt(w, w.length - 2)) { groups.pop(); silentE = true; }
      } else if (/ed$/.test(w) && last[0] === w.length - 2 && !/[td]ed$/.test(w)) {
        groups.pop();
      } else if (/es$/.test(w) && last[0] === w.length - 2 && !/(s|x|z|ch|sh|ce|ge)es$/.test(w)) {
        groups.pop();
      }
    }
    var syl = [];
    for (var g = 0; g < groups.length; g++) {
      var gs = groups[g][0], ge = groups[g][1];
      var prevEnd = g === 0 ? 0 : groups[g - 1][1];
      var cluster = w.slice(prevEnd, gs);
      var onset = '';
      if (g === 0) onset = cluster;
      else {
        var units = consonantUnits(cluster);
        if (units.length >= 2) { syl[g - 1].coda += units[0]; onset = units.slice(1).join(''); }
        else onset = cluster;
      }
      syl.push({ onset: onset, nucleus: w.slice(gs, ge), coda: '', vowel: w[gs], long: false });
    }
    var tail = w.slice(groups[groups.length - 1][1]);
    var lastS = syl[syl.length - 1];
    if (silentE) { lastS.coda += tail.replace(/e$/, ''); lastS.long = true; }
    else lastS.coda += tail;
    for (var k = 0; k < syl.length; k++) {
      var s2 = syl[k];
      if (s2.nucleus.length >= 2) s2.long = true;
      if (k === syl.length - 1 && !s2.coda && !silentE && s2.nucleus.length === 1 && syl.length === 1 && 'aeiou'.indexOf(s2.nucleus) >= 0) s2.long = true; // "go", "be"
      s2.text = s2.onset + s2.nucleus + s2.coda;
    }
    return syl;
  }

  function stressIndex(word, n) {
    if (n <= 1) return 0;
    if (/(tion|sion|cian)$/i.test(word)) return n - 2;
    if (n === 2) return 0;
    return 1;
  }

  function tokenize(text) {
    var tokens = [], re = /([A-Za-z\u00C0-\u024F']+|\d+|[^\s\w]|\n|\S)/g, m;
    var s = String(text == null ? '' : text).slice(0, MAX_CHARS);
    var pending = s.split(/\r?\n/);
    for (var li = 0; li < pending.length; li++) {
      re.lastIndex = 0;
      while ((m = re.exec(pending[li]))) {
        var t = m[0];
        if (/^\d+$/.test(t)) {
          t.split('').forEach(function (d, di) { tokens.push({ type: 'word', text: DIGIT_WORDS[+d], digit: true, cont: di > 0, display: di === 0 ? t : '' }); });
        } else if (/^[A-Za-z\u00C0-\u024F']+$/.test(t)) tokens.push({ type: 'word', text: t });
        else if (/[.!?]/.test(t)) tokens.push({ type: 'punct', text: t, pause: T.stop, mark: t });
        else if (/[,;:]/.test(t)) tokens.push({ type: 'punct', text: t, pause: T.comma, mark: t });
        else if (/[-\u2013\u2014]/.test(t)) tokens.push({ type: 'punct', text: t, pause: T.dash, mark: t });
        else if (/\p{L}/u.test(t)) tokens.push({ type: 'word', text: t, other: true });
      }
      if (li < pending.length - 1) tokens.push({ type: 'punct', text: '\n', pause: T.newline, mark: '\n' });
    }
    return tokens;
  }

  function classify(unit) {
    if (unit === 'ch') return 'affricate';
    if ('pbtdkgcqx'.indexOf(unit[0]) >= 0 || unit === 'ck') return 'click';
    if ('fvszhjw'.indexOf(unit[0]) >= 0 || unit === 'sh' || unit === 'th' || unit === 'ph' || unit === 'wh') return 'hiss';
    return 'hum'; // m n l r y ng
  }

  /* Build the timeline. opts: {speed 0.5..2}. Returns
     {segments:[{start,dur,amp,ampEnd,kind,vowel,word}], words:[{text,start,end}], duration} */
  function buildTimeline(text, opts) {
    opts = opts || {};
    var speed = Math.min(2.5, Math.max(0.4, +opts.speed || 1));
    var k = 1 / speed;
    var segs = [], words = [], cursor = 0;

    function add(kind, dur, amp, ampEnd, extra) {
      dur = dur * k;
      if (dur <= 0) return;
      var s = { start: cursor, dur: dur, amp: amp, ampEnd: ampEnd == null ? amp : ampEnd, kind: kind };
      if (extra) for (var key in extra) s[key] = extra[key];
      segs.push(s);
      cursor += dur;
    }
    function pause(ms) {
      if (!ms) return;
      var lastSeg = segs[segs.length - 1];
      if (lastSeg && lastSeg.kind === 'pause') { lastSeg.dur += ms * k; cursor += ms * k; }
      else add('pause', ms, 0, 0);
    }

    var tokens = tokenize(text);
    // Which words are followed by ? or !
    var nextMark = {};
    for (var ti = 0; ti < tokens.length; ti++) {
      if (tokens[ti].type === 'word') {
        var j = ti + 1; while (j < tokens.length && tokens[j].type === 'word' && tokens[j].digit) j++;
        nextMark[ti] = tokens[j] && tokens[j].type === 'punct' ? tokens[j].mark : '';
      }
    }
    var wordIndex = 0;
    for (var t = 0; t < tokens.length; t++) {
      var tok = tokens[t];
      if (tok.type === 'punct') { if (segs.length) pause(tok.pause); continue; }
      var wStart = cursor;
      var curWord = tok.cont ? wordIndex - 1 : wordIndex;
      var sylls;
      if (tok.other) sylls = tok.text.replace(/[^\p{L}]/gu, '').split('').map(function (c) { return { onset: '', nucleus: 'a', coda: '', vowel: 'a', long: false, text: c }; });
      else sylls = syllabify(tok.text);
      var n = sylls.length;
      var isFn = n === 1 && FUNCTION_WORDS.indexOf(tok.text.toLowerCase()) >= 0;
      var si = stressIndex(tok.text, n);
      var shout = tok.text.length > 1 && tok.text === tok.text.toUpperCase() && /[A-Z]/.test(tok.text);
      var mark = nextMark[t] || '';
      for (var s = 0; s < n; s++) {
        var sy = sylls[s];
        var stressed = !isFn && s === si;
        var amp = isFn ? 0.5 : (stressed ? 1 : 0.6);
        if (shout || mark === '!') amp = Math.min(1, amp * 1.15 + (stressed ? 0 : 0.05));
        // onset consonants
        var onsetUnits = consonantUnits(sy.onset).slice(-T.maxCluster);
        onsetUnits.forEach(function (u) { addConsonant(u, amp, curWord); });
        // vowel
        var vdur = sy.long && !isFn ? T.vowelLong : T.vowelShort;
        if (s === n - 1) vdur *= 1.15;
        if (s === n - 1 && mark === '?') vdur *= 1.4;
        if (!stressed && n > 1) vdur *= 0.85;
        add('vowel', vdur, amp, amp * 0.7, { vowel: sy.vowel, word: curWord, stressed: stressed });
        // coda consonants
        consonantUnits(sy.coda).slice(0, T.maxCluster).forEach(function (u) { addConsonant(u, amp, curWord); });
        if (s < n - 1) pause(T.syllableGap);
      }
      if (tok.cont && words.length) words[words.length - 1].end = cursor;
      else { words.push({ text: tok.display || tok.text, start: wStart, end: cursor }); wordIndex++; }
      pause(T.wordGap);
    }
    function addConsonant(u, amp, w) {
      var cls = classify(u), a = 0.55 + 0.35 * amp;
      if (cls === 'click') add('click', T.click, a, a, { word: w });
      else if (cls === 'affricate') { add('click', T.click, a, a, { word: w }); add('hiss', T.hiss, 0.4, 0.4, { word: w }); }
      else if (cls === 'hiss') add('hiss', T.hiss, 0.4, 0.4, { word: w });
      else add('hum', T.hum, 0.5, 0.5, { word: w });
      pause(4);
    }
    // trim trailing pause
    while (segs.length && segs[segs.length - 1].kind === 'pause') { segs.pop(); }
    var duration = segs.length ? segs[segs.length - 1].start + segs[segs.length - 1].dur : 0;
    return { segments: segs, words: words, duration: duration };
  }

  function envelopeAt(tl, t) {
    var segs = tl.segments;
    if (!segs.length || t < 0 || t > tl.duration) return 0;
    var lo = 0, hi = segs.length - 1;
    while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (segs[mid].start <= t) lo = mid; else hi = mid - 1; }
    var s = segs[lo];
    if (t > s.start + s.dur) return 0;
    var f = s.dur ? (t - s.start) / s.dur : 0;
    return s.amp + (s.ampEnd - s.amp) * f;
  }

  /* Vibration on/off pattern, alternating [on, off, on, off, ...] in ms.
     Intensity is encoded as duty cycle of a pulse train (the Vibration API has no amplitude). */
  function toVibratePattern(tl, opts) {
    opts = opts || {};
    var intensity = opts.intensity == null ? 0.8 : opts.intensity;
    var period = opts.period || 28, minOn = opts.minOn || 8;
    var out = [], state = null, lastEnd = 0;
    function until(tEnd, on) {
      var e = Math.round(tEnd);
      var ms = e - lastEnd;
      if (ms <= 0) return;
      if (state === null) { if (!on) { out.push(0); } out.push(ms); state = on; }
      else if (state === on) out[out.length - 1] += ms;
      else { out.push(ms); state = on; }
      lastEnd = e;
    }
    tl.segments.forEach(function (s) {
      var end = s.start + s.dur;
      if (s.amp <= 0 && s.ampEnd <= 0) { until(end, false); return; }
      var n = Math.max(1, Math.floor(s.dur / period));
      if (s.dur <= period * 1.5) {
        var a1 = Math.min(1, s.amp * intensity);
        var on1 = Math.min(s.dur, Math.max(minOn, Math.round(s.dur * (0.45 + 0.55 * a1))));
        until(s.start + on1, true); until(end, false);
        return;
      }
      var step = s.dur / n;
      for (var i = 0; i < n; i++) {
        var a = Math.min(1, (s.amp + (s.ampEnd - s.amp) * (i / n)) * intensity);
        var t0 = s.start + i * step;
        if (a >= 0.92) { until(t0 + step, true); continue; }
        var duty = 0.2 + 0.8 * a;
        var on = Math.max(minOn, Math.round(step * duty));
        if (step - on < 3) { until(t0 + step, true); continue; }
        until(t0 + on, true); until(t0 + step, false);
      }
    });
    if (out.length % 2 === 0 && out.length) out.pop(); // drop trailing off
    return out;
  }

  /* Chrome accepts at most 99 entries per vibrate() call. Split at even indices (an "on" entry),
     with the start time of each chunk so the player can call vibrate() again exactly then. */
  function chunkPattern(pattern, maxEntries) {
    maxEntries = maxEntries || 98;
    if (maxEntries % 2) maxEntries -= 1;
    var chunks = [], at = 0;
    for (var i = 0; i < pattern.length; i += maxEntries) {
      var part = pattern.slice(i, i + maxEntries);
      chunks.push({ at: at, pattern: part });
      at += part.reduce(function (a, b) { return a + b; }, 0);
    }
    return chunks;
  }

  function patternTotal(p) { return p.reduce(function (a, b) { return a + b; }, 0); }

  /* One live pulse for the mic meter: level 0..1 over one tick. Returns [on, off] or null (silence). */
  function levelToPulse(level, tick, intensity) {
    tick = tick || 50;
    var l = Math.min(1, Math.max(0, level * (intensity == null ? 1 : intensity)));
    if (l < 0.04) return null;
    var duty = 0.25 + 0.75 * l;
    if (duty >= 0.92) return [tick + 15];
    var on = Math.max(10, Math.round(tick * duty));
    return [on, tick - on];
  }

  /* Parse "80, 60, 80" into a safe vibrate pattern, or null. */
  function parsePattern(str) {
    var parts = String(str == null ? '' : str).split(/[\s,;]+/).filter(Boolean);
    if (!parts.length || parts.length > 24) return null;
    var nums = parts.map(Number);
    if (nums.some(function (n) { return !isFinite(n) || n < 0 || n > 2000 || Math.round(n) !== n; })) return null;
    if (patternTotal(nums) > 6000 || nums.every(function (n) { return n === 0; })) return null;
    return nums;
  }

  return {
    syllabify: syllabify, tokenize: tokenize, buildTimeline: buildTimeline, envelopeAt: envelopeAt,
    toVibratePattern: toVibratePattern, chunkPattern: chunkPattern, patternTotal: patternTotal,
    levelToPulse: levelToPulse, parsePattern: parsePattern, MAX_CHARS: MAX_CHARS
  };
});
