/* Haptic Talk: live captions through the browser's SpeechRecognition.
   Chrome normally sends this audio to Google's speech service. We only start it after the user
   allows it, or when the browser can recognise speech on the device. Our code makes no network calls. */
(function (root) {
  'use strict';
  var SR = root.SpeechRecognition || root.webkitSpeechRecognition;

  function Captions() { this.rec = null; this.active = false; this.mode = 'none'; }
  Captions.prototype.supported = function () { return !!SR; };

  /* Resolves 'device' when this browser can run recognition on the device, otherwise 'online'. */
  Captions.prototype.probe = async function (lang) {
    if (!SR) return 'none';
    try {
      if (typeof SR.available === 'function') {
        var a = await SR.available({ langs: [lang], processLocally: true });
        if (a === 'available') return 'device';
      }
    } catch (e) { /* older API shape */ }
    return 'online';
  };

  Captions.prototype.start = async function (cb, opts) {
    opts = opts || {};
    var lang = opts.lang || navigator.language || 'en-US';
    var mode = await this.probe(lang);
    if (mode === 'none') { cb.error('unsupported'); return false; }
    if (mode === 'online' && !opts.allowOnline) { cb.error('needs-consent'); return false; }
    var rec = new SR();
    rec.lang = lang; rec.continuous = true; rec.interimResults = true;
    if (mode === 'device') { try { rec.processLocally = true; } catch (e) { /* ignore */ } }
    var self = this;
    rec.onresult = function (ev) {
      var finalText = '', interim = '';
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        var r = ev.results[i];
        if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript;
      }
      cb.text(finalText, interim);
    };
    rec.onerror = function (ev) {
      if (ev.error === 'no-speech' || ev.error === 'aborted') return;
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed' || ev.error === 'audio-capture') self.active = false;
      cb.error(ev.error);
    };
    rec.onend = function () {
      if (self.active) { try { rec.start(); } catch (e) { /* already started */ } }
      else cb.end();
    };
    this.rec = rec; this.active = true; this.mode = mode;
    try { rec.start(); } catch (e) { this.active = false; cb.error('start-failed'); return false; }
    cb.mode(mode);
    return true;
  };

  Captions.prototype.stop = function () {
    this.active = false;
    if (this.rec) { try { this.rec.stop(); } catch (e) { /* ignore */ } this.rec = null; }
  };

  root.HT = root.HT || {};
  root.HT.Captions = Captions;
})(self);
