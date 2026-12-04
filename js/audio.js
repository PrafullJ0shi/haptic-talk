/* Haptic Talk: WebAudio buzz. Renders the same timeline as a low-frequency
   amplitude-modulated buzz (150 to 250 Hz carrier, vowel-ish formant filters). */
(function (root) {
  'use strict';
  var FORMANTS = { a: [800, 1200], e: [500, 1800], i: [320, 2200], o: [500, 900], u: [330, 800], y: [350, 2000] };

  function BuzzPlayer() { this.ctx = null; this.nodes = null; this.stopTimer = null; }

  BuzzPlayer.prototype.supported = function () { return !!(root.AudioContext || root.webkitAudioContext); };

  BuzzPlayer.prototype._ensure = function () {
    if (this.ctx) return;
    var AC = root.AudioContext || root.webkitAudioContext;
    this.ctx = new AC();
  };

  BuzzPlayer.prototype.play = function (tl, opts) {
    this.stop();
    this._ensure();
    var ctx = this.ctx;
    if (ctx.state === 'suspended') ctx.resume();
    opts = opts || {};
    var pitch = Math.min(250, Math.max(150, opts.pitch || 200));
    var level = 0.9 * Math.min(1, Math.max(0.1, opts.intensity == null ? 0.8 : opts.intensity));
    var t0 = ctx.currentTime + 0.06;

    var osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = pitch;
    var env = ctx.createGain(); env.gain.value = 0;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; lp.Q.value = 0.5;
    var f1 = ctx.createBiquadFilter(); f1.type = 'peaking'; f1.Q.value = 4; f1.gain.value = 12; f1.frequency.value = 600;
    var f2 = ctx.createBiquadFilter(); f2.type = 'peaking'; f2.Q.value = 4; f2.gain.value = 9; f2.frequency.value = 1400;
    var master = ctx.createGain(); master.gain.value = 0.5;
    osc.connect(env); env.connect(lp); lp.connect(f1); f1.connect(f2); f2.connect(master);

    var noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = noiseBuf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    var noise = ctx.createBufferSource(); noise.buffer = noiseBuf; noise.loop = true;
    var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500;
    var ng = ctx.createGain(); ng.gain.value = 0;
    noise.connect(hp); hp.connect(ng); ng.connect(master);
    master.connect(ctx.destination);

    var g = env.gain, n = ng.gain;
    g.cancelScheduledValues(0); n.cancelScheduledValues(0);
    tl.segments.forEach(function (s) {
      if (s.amp <= 0 && s.ampEnd <= 0) return;
      var a = s.start / 1000 + t0, dur = s.dur / 1000;
      var att = Math.min(0.006, dur / 3);
      var target = s.kind === 'hiss' ? n : g;
      var scale = s.kind === 'hiss' ? level * 0.5 : level * (s.kind === 'hum' ? 0.8 : 1);
      target.setValueAtTime(0, a);
      target.linearRampToValueAtTime(s.amp * scale, a + att);
      target.linearRampToValueAtTime(s.ampEnd * scale, a + dur * 0.85);
      target.linearRampToValueAtTime(0, a + dur);
      if (s.kind === 'vowel') {
        var fm = FORMANTS[s.vowel] || FORMANTS.a;
        f1.frequency.setValueAtTime(fm[0], a); f2.frequency.setValueAtTime(fm[1], a);
        osc.frequency.setValueAtTime(pitch * (s.stressed ? 1.06 : 1), a);
      }
    });
    osc.start(t0); noise.start(t0);
    var end = t0 + tl.duration / 1000 + 0.1;
    osc.stop(end); noise.stop(end);
    this.nodes = [osc, noise, master];
    var self = this;
    this.stopTimer = setTimeout(function () { self.stop(); }, (end - ctx.currentTime) * 1000 + 50);
    return t0;
  };

  BuzzPlayer.prototype.stop = function () {
    clearTimeout(this.stopTimer);
    if (this.nodes) {
      try { this.nodes[2].gain.value = 0; this.nodes[0].stop(); this.nodes[1].stop(); } catch (e) { /* already stopped */ }
      try { this.nodes[2].disconnect(); } catch (e2) { /* ignore */ }
      this.nodes = null;
    }
  };

  root.HT = root.HT || {};
  root.HT.BuzzPlayer = BuzzPlayer;
})(self);
