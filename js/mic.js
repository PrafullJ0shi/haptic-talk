/* Haptic Talk: microphone analysis. Audio stays in this tab: it is analysed with an AnalyserNode
   and never recorded, uploaded or played back. */
(function (root) {
  'use strict';
  function Mic() { this.stream = null; this.ctx = null; this.timer = null; this.wake = null; }

  Mic.prototype.supported = function () {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && (root.AudioContext || root.webkitAudioContext));
  };

  Mic.prototype.start = async function (onFrame, onEnd) {
    var AC = root.AudioContext || root.webkitAudioContext;
    this.ctx = new AC();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    });
    var src = this.ctx.createMediaStreamSource(this.stream);
    var an = this.ctx.createAnalyser();
    an.fftSize = 2048; an.smoothingTimeConstant = 0;
    src.connect(an); // not connected to the speakers: no feedback, no playback
    var td = new Float32Array(an.fftSize), fd = new Float32Array(an.frequencyBinCount);
    var sr = this.ctx.sampleRate, self = this;
    this.stream.getAudioTracks().forEach(function (tr) { tr.onended = function () { self.stop(); if (onEnd) onEnd('The microphone stopped (another app may have taken it).'); }; });
    this.timer = setInterval(function () {
      an.getFloatTimeDomainData(td); an.getFloatFrequencyData(fd);
      var f = root.HT.detector.features(td, fd, sr);
      f.t = performance.now(); f.td = td;
      onFrame(f);
    }, 25);
    if (navigator.wakeLock && navigator.wakeLock.request) {
      try { this.wake = await navigator.wakeLock.request('screen'); } catch (e) { this.wake = null; }
    }
  };

  Mic.prototype.stop = function () {
    clearInterval(this.timer); this.timer = null;
    if (this.stream) { this.stream.getTracks().forEach(function (t) { t.stop(); }); this.stream = null; }
    if (this.ctx) { try { this.ctx.close(); } catch (e) { /* ignore */ } this.ctx = null; }
    if (this.wake) { try { this.wake.release(); } catch (e2) { /* ignore */ } this.wake = null; }
  };
  Mic.prototype.running = function () { return !!this.timer; };

  root.HT = root.HT || {};
  root.HT.Mic = Mic;
})(self);
