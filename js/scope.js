/* Haptic Talk: Fig. 1, the live waveform canvas. Colours come from the CSS tokens so dark mode works. */
(function (root) {
  'use strict';
  function Scope(canvas) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.w = 0; this.h = 0; this.resize();
    var self = this;
    root.addEventListener('resize', function () { self.resize(); });
  }
  Scope.prototype.resize = function () {
    var dpr = root.devicePixelRatio || 1, r = this.c.getBoundingClientRect();
    this.w = Math.max(10, Math.round(r.width)); this.h = Math.max(10, Math.round(r.height));
    this.c.width = this.w * dpr; this.c.height = this.h * dpr;
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  Scope.prototype.colors = function () {
    var cs = getComputedStyle(document.documentElement);
    var v = function (n) { return cs.getPropertyValue(n).trim(); };
    return { paper: v('--paper'), ink: v('--ink'), muted: v('--muted'), rule: v('--rule'), accent: v('--accent') };
  };
  Scope.prototype.clear = function () { var c = this.colors(); this.g.fillStyle = c.paper; this.g.fillRect(0, 0, this.w, this.h); return c; };

  function label(g, c, text, x, y, align) { g.fillStyle = c.muted; g.font = '12px "IBM Plex Sans", system-ui, sans-serif'; g.textAlign = align || 'left'; g.fillText(text, x, y); }

  /* Feel text: scope = last 250 ms of the signal sent to the outputs; strip = whole utterance. */
  Scope.prototype.drawText = function (tl, t, opts) {
    var g = this.g, W = this.w, H = this.h, c = this.clear();
    var scopeH = Math.round(H * 0.58), mid = scopeH / 2, stripTop = scopeH + 20, stripH = H - stripTop - 18;
    var HT = root.HT.timeline, pitch = (opts && opts.pitch) || 200, k = (opts && opts.intensity) || 0.8;
    g.lineWidth = 1; g.strokeStyle = c.rule; g.beginPath(); g.moveTo(0, mid + 0.5); g.lineTo(W, mid + 0.5); g.stroke();
    g.strokeStyle = c.ink; g.lineWidth = 1.5; g.beginPath();
    var win = 250, px = W * 0.8;
    for (var x = 0; x <= W; x++) {
      var tt = t - win * 0.8 + (x / W) * win;
      var a = t < 0 ? 0 : HT.envelopeAt(tl, tt) * (0.35 + 0.65 * k);
      var y = mid - a * (mid - 6) * Math.sin(2 * Math.PI * pitch * tt / 1000);
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
    if (t >= 0) { g.strokeStyle = c.accent; g.lineWidth = 2; g.beginPath(); g.moveTo(px, 2); g.lineTo(px, scopeH - 2); g.stroke(); }
    label(g, c, 'signal sent to outputs, last 250 ms', 2, 12);
    // strip
    g.strokeStyle = c.rule; g.lineWidth = 1; g.beginPath(); g.moveTo(0, stripTop - 6.5); g.lineTo(W, stripTop - 6.5); g.stroke();
    if (tl.duration > 0) {
      var base = stripTop + stripH / 2;
      tl.segments.forEach(function (s) {
        if (s.amp <= 0) return;
        var x0 = s.start / tl.duration * W, ww = Math.max(1, s.dur / tl.duration * W - 0.5), hh = Math.max(2, s.amp * stripH);
        g.fillStyle = (t >= 0 && s.start <= t) ? c.ink : c.muted; g.globalAlpha = (t >= 0 && s.start <= t) ? 1 : 0.7;
        g.fillRect(x0, base - hh / 2, ww, hh);
      });
      g.globalAlpha = 1;
      if (t >= 0) { var pxx = Math.min(W - 1, t / tl.duration * W); g.fillStyle = c.accent; g.fillRect(pxx - 1, stripTop - 2, 2, stripH + 4); }
      label(g, c, '0', 0, H - 2); label(g, c, (tl.duration / 1000).toFixed(1) + ' s', W, H - 2, 'right');
    }
  };

  /* Live: scope = current microphone waveform; strip = last 6 s of loudness. */
  Scope.prototype.drawLive = function (td, history, opts) {
    var g = this.g, W = this.w, H = this.h, c = this.clear();
    var scopeH = Math.round(H * 0.5), mid = scopeH / 2, stripTop = scopeH + 20, stripH = H - stripTop - 18;
    g.lineWidth = 1; g.strokeStyle = c.rule; g.beginPath(); g.moveTo(0, mid + 0.5); g.lineTo(W, mid + 0.5); g.stroke();
    if (td) {
      g.strokeStyle = c.ink; g.lineWidth = 1.5; g.beginPath();
      var peak = 0.02;
      for (var q = 0; q < td.length; q++) { var av = Math.abs(td[q]); if (av > peak) peak = av; }
      var gain = Math.min(40, 0.85 / peak);
      for (var x = 0; x < W; x++) {
        var i = Math.floor(x / W * td.length), y = mid - Math.max(-1, Math.min(1, td[i] * gain)) * (mid - 6);
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    label(g, c, 'microphone waveform, now (scaled to fit)', 2, 12);
    g.strokeStyle = c.rule; g.beginPath(); g.moveTo(0, stripTop - 6.5); g.lineTo(W, stripTop - 6.5); g.stroke();
    var n = history.length, bw = W / 240;
    for (var j = 0; j < n; j++) {
      var h = Math.max(1, history[j].level * stripH), xx = W - (n - j) * bw;
      g.fillStyle = history[j].mark ? c.accent : c.ink;
      g.fillRect(xx, stripTop + stripH - (history[j].mark ? stripH : h), bw + 0.4, history[j].mark ? stripH : h);
    }
    label(g, c, '6 s ago', 0, H - 2); label(g, c, 'now', W, H - 2, 'right');
  };

  root.HT = root.HT || {};
  root.HT.Scope = Scope;
})(self);
