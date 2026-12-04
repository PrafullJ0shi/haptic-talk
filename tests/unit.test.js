'use strict';
const test = require('node:test');
const assert = require('node:assert');
const T = require('../js/timeline.js');
const D = require('../js/detector.js');

const sum = (a) => a.reduce((x, y) => x + y, 0);

test('syllable counter', () => {
  const n = (w) => T.syllabify(w).length;
  assert.strictEqual(n('hello'), 2);
  assert.strictEqual(n('world'), 1);
  assert.strictEqual(n('make'), 1);        // silent e
  assert.strictEqual(n('jumped'), 1);      // -ed
  assert.strictEqual(n('table'), 2);       // consonant + le
  assert.strictEqual(n('beautiful'), 3);
  assert.strictEqual(n('information'), 4);
  assert.strictEqual(n(''), 0);
  assert.strictEqual(n('123'), 0);
});

test('"hello world" gives two words, expected bursts and pauses', () => {
  const tl = T.buildTimeline('hello world');
  assert.strictEqual(tl.words.length, 2);
  const vowels = tl.segments.filter((s) => s.kind === 'vowel');
  assert.strictEqual(vowels.length, 3);                       // hel-lo world
  assert.ok(tl.segments.some((s) => s.kind === 'click'));     // the "d"
  assert.ok(tl.segments.some((s) => s.kind === 'hiss'));      // the "h"
  const gap = tl.segments.find((s) => s.kind === 'pause' && s.dur >= 80);
  assert.ok(gap, 'a word pause of about 90 ms');
  // stressed syllable is stronger than the unstressed one in "hello"
  assert.ok(vowels[0].amp > vowels[1].amp);
  // segments are contiguous and end at duration
  let t = 0;
  tl.segments.forEach((s) => { assert.ok(Math.abs(s.start - t) < 1e-6); t += s.dur; });
  assert.ok(Math.abs(t - tl.duration) < 1e-6);
  assert.ok(tl.duration > 400 && tl.duration < 900);
});

test('punctuation pauses are longer than word pauses; ? lengthens, ! is louder', () => {
  const a = T.buildTimeline('go go');
  const b = T.buildTimeline('go, go');
  const c = T.buildTimeline('go. go');
  assert.ok(b.duration > a.duration + 100);
  assert.ok(c.duration > b.duration + 100);
  const q = T.buildTimeline('go?'), p = T.buildTimeline('go.');
  assert.ok(q.duration > p.duration);
  const ex = T.buildTimeline('help!'), pl = T.buildTimeline('help');
  assert.ok(Math.max(...ex.segments.map((s) => s.amp)) >= Math.max(...pl.segments.map((s) => s.amp)));
});

test('speed scales the duration', () => {
  const slow = T.buildTimeline('hello world', { speed: 0.5 }).duration;
  const fast = T.buildTimeline('hello world', { speed: 2 }).duration;
  assert.ok(Math.abs(slow / fast - 4) < 0.05);
});

test('empty, blank and odd input are safe', () => {
  [undefined, null, '', '   ', '\n\n', '...', '!!??', '12345', '\u0928\u092e\u0938\u094d\u0924\u0947', 'x'.repeat(5000)].forEach((s) => {
    const tl = T.buildTimeline(s);
    assert.ok(Array.isArray(tl.segments));
    assert.ok(isFinite(tl.duration));
    const p = T.toVibratePattern(tl);
    assert.ok(Array.isArray(p));
    p.forEach((n) => assert.ok(Number.isInteger(n) && n >= 0));
  });
  assert.strictEqual(T.buildTimeline('').duration, 0);
  assert.deepStrictEqual(T.toVibratePattern(T.buildTimeline('')), []);
  assert.strictEqual(T.envelopeAt(T.buildTimeline(''), 10), 0);
  assert.strictEqual(T.buildTimeline('x'.repeat(5000)).words.length, 1);
});

test('vibrate pattern: alternating ints, starts with on, total matches timeline', () => {
  const tl = T.buildTimeline('hello world');
  const p = T.toVibratePattern(tl);
  assert.ok(p.length % 2 === 1, 'ends with an on entry');
  assert.ok(p[0] > 0, 'starts with on');
  assert.ok(Math.abs(sum(p) - tl.duration) < 40);
  p.forEach((n) => assert.ok(Number.isInteger(n) && n >= 0 && n <= 10000));
});

test('intensity is a duty cycle: lower intensity means less on-time', () => {
  const tl = T.buildTimeline('The quick brown fox jumps over the lazy dog.');
  const onTime = (p) => p.filter((_, i) => i % 2 === 0).reduce((a, b) => a + b, 0);
  const hi = onTime(T.toVibratePattern(tl, { intensity: 1 }));
  const lo = onTime(T.toVibratePattern(tl, { intensity: 0.3 }));
  assert.ok(lo < hi * 0.8, `low ${lo} should be well below high ${hi}`);
});

test('a leading pause is encoded as a zero-length on entry', () => {
  const p = T.toVibratePattern({ segments: [{ start: 0, dur: 100, amp: 0, ampEnd: 0, kind: 'pause' }, { start: 100, dur: 100, amp: 1, ampEnd: 1, kind: 'vowel' }], duration: 200 }, { intensity: 1 });
  assert.strictEqual(p[0], 0);
  assert.strictEqual(p[1], 100);
});

test('chunking respects the 99-entry Chrome limit and keeps timing', () => {
  const tl = T.buildTimeline('The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs.');
  const p = T.toVibratePattern(tl);
  const chunks = T.chunkPattern(p);
  assert.ok(p.length > 98 && chunks.length > 1);
  chunks.forEach((c) => assert.ok(c.pattern.length <= 98 && c.pattern.length % 2 === 0 || c === chunks[chunks.length - 1]));
  assert.deepStrictEqual([].concat(...chunks.map((c) => c.pattern)), p);
  assert.strictEqual(chunks[0].at, 0);
  assert.strictEqual(chunks[1].at, sum(chunks[0].pattern));
});

test('live pulse mapping', () => {
  assert.strictEqual(T.levelToPulse(0, 50), null);
  assert.strictEqual(T.levelToPulse(0.02, 50), null);
  const soft = T.levelToPulse(0.2, 50), loud = T.levelToPulse(0.95, 50);
  assert.ok(soft[0] < 50 && soft[0] >= 10);
  assert.ok(loud.length === 1 && loud[0] > 50);
  assert.ok(T.levelToPulse(0.6, 50)[0] > soft[0]);
});

test('pattern parsing for custom alerts', () => {
  assert.deepStrictEqual(T.parsePattern('80, 60 ,80'), [80, 60, 80]);
  assert.strictEqual(T.parsePattern(''), null);
  assert.strictEqual(T.parsePattern('abc'), null);
  assert.strictEqual(T.parsePattern('-5, 10'), null);
  assert.strictEqual(T.parsePattern('3000'), null);
  assert.strictEqual(T.parsePattern('0,0'), null);
  assert.strictEqual(T.parsePattern(new Array(30).fill(10).join(',')), null);
});

// ---- detector ----
function run(gen, secs, sens) {
  const d = D.createDetector({ sensitivity: sens || 0 });
  const ev = [];
  for (let t = 0; t < secs * 1000; t += 25) { const f = gen(t); f.t = t; d.push(f).forEach((e) => ev.push(e.type)); }
  return ev;
}
const quiet = (t) => ({ db: -66 + Math.sin(t) * 1.5, tonal: 6, peakHz: 1000, speechFrac: 0.5 });

test('detector: quiet room and steady noise give no events', () => {
  assert.deepStrictEqual(run(quiet, 8), []);
  assert.deepStrictEqual(run(() => ({ db: -40, tonal: 6, peakHz: 2000, speechFrac: 0.5 }), 8), []);
});
test('detector: a knock is a knock, twice is twice', () => {
  const k = (starts) => (t) => { for (const s of starts) if (t >= s && t < s + 150) return { db: -20 - (t - s) / 25 * 2, tonal: 8, peakHz: 900, speechFrac: 0.6 }; return quiet(t); };
  assert.deepStrictEqual(run(k([3000]), 6), ['knock']);
  assert.deepStrictEqual(run(k([3000, 3600]), 6), ['knock', 'knock']);
});
test('detector: steady loud tone is alarm-like, and not a knock', () => {
  const ev = run((t) => (t >= 3000 && t < 6000 ? { db: -25, tonal: 35, peakHz: 3100, speechFrac: 0.2 } : quiet(t)), 8);
  assert.ok(ev.includes('alarm'));
  assert.ok(!ev.includes('knock'));
});
test('detector: speech-like rhythm is detected, plain onset of a steady sound is not', () => {
  const sp = run((t) => (t >= 3000 && t < 7000 ? { db: -36 + 6 * Math.sin(2 * Math.PI * 4 * t / 1000), tonal: 14, peakHz: 300 + (t % 7) * 100, speechFrac: 0.8 } : quiet(t)), 9);
  assert.ok(sp.includes('speech'));
  assert.deepStrictEqual(run((t) => (t >= 3000 ? { db: -36, tonal: 14, peakHz: 500, speechFrac: 0.8 } : quiet(t)), 6), []);
});
test('detector: calibrates first, ignores the first 1.2 s', () => {
  assert.deepStrictEqual(run((t) => ({ db: -20, tonal: 35, peakHz: 3000, speechFrac: 0.2 }), 1.1), []);
});
test('features(): pure tone is tonal at the right pitch, loudness is in dB', () => {
  const sr = 48000, n = 1024, fd = new Float32Array(n).fill(-100);
  const bin = Math.round(3000 / (sr / 2 / n)); fd[bin] = -20; fd[bin - 1] = -35; fd[bin + 1] = -35;
  const td = new Float32Array(2048).map((_, i) => 0.3 * Math.sin(2 * Math.PI * 3000 * i / sr));
  const f = D.features(td, fd, sr);
  assert.ok(f.tonal > 24);
  assert.ok(Math.abs(f.peakHz - 3000) < 50);
  assert.ok(Math.abs(f.db - (20 * Math.log10(0.3 / Math.SQRT2))) < 0.5);
  assert.ok(f.high > 0.9);
  const silent = D.features(new Float32Array(2048), new Float32Array(n).fill(-Infinity), sr);
  assert.ok(isFinite(silent.db) && silent.tonal === 0);
});
test('level mapper: quiet floor is 0, louder is higher, sensitivity helps', () => {
  const mk = (s) => { const m = D.createLevelMapper({ sensitivity: s }); for (let i = 0; i < 40; i++) m.push(-65); return m; };
  const a = mk(0), b = mk(6);
  assert.strictEqual(a.push(-65), 0);
  assert.ok(a.push(-30) > a.push(-50));
  assert.ok(b.push(-58) > a.push(-58));
});
