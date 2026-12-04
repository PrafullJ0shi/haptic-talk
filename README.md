<p align="center"><img src="docs/banner.png" alt="Haptic Talk: feel sound and text through your phone" width="100%"></p>

[![Licence: MIT](https://img.shields.io/badge/licence-MIT-1B1A18)](LICENSE)
[![No build step](https://img.shields.io/badge/build-none%2C%20plain%20HTML%2FCSS%2FJS-1B1A18)](#run-it-locally)
[![Works offline](https://img.shields.io/badge/PWA-works%20offline-1B1A18)](#install-it-on-android)
[![Main target: Android Chrome](https://img.shields.io/badge/main%20target-Android%20Chrome-A3123A)](#limits)

**Live app: https://prafullj0shi.github.io/haptic-talk/**

Haptic Talk lets you feel text and sound through your phone. It is made for people who are deaf or hard of hearing, and it is also useful to anyone in a very loud place or a place where sound is not allowed. It is plain HTML, CSS and JavaScript. It has no server, no account and no build step, and it works offline once loaded.

## Three modes

| Tab | What it does | Output |
| --- | --- | --- |
| 1. Feel text | Turns typed text into the rhythm of speech: one burst per syllable, clicks for consonants, pauses at spaces and punctuation, stronger bursts on stressed syllables. | Vibration, audio buzz or both, plus a live waveform. Shows the exact millisecond pattern and can copy it. |
| 2. Feel the room | Listens through the microphone and vibrates in step with the loudness. Optional live captions. | Vibration, live waveform, captions where the browser supports them. |
| 3. Sound alerts | Watches for knock-like sounds, loud steady tones and speech-like rhythm, and fires a different vibration pattern for each. You can edit the patterns. | Labelled vibration patterns, a large on-screen banner, a short log. |

![Pipeline: text and microphone become one envelope that drives audio, waveform and vibration](docs/pipeline.png)

*Fig. 4. One envelope drives every output. Source: [`tools/make_pipeline.py`](tools/make_pipeline.py).*

## Screenshots

<p><img src="docs/shots/phone-feel-text.png" alt="Feel text tab on an Android phone, with the waveform and playhead" width="280"> <img src="docs/shots/desktop-feel-text.png" alt="Feel text tab on a desktop browser, which has no vibration and uses audio only" width="560"></p>

## Limits

Read these first. They are true, and the app says the same things on screen.

| Device | Vibration | Buzz audio and waveform |
| --- | --- | --- |
| Android, Chrome | Yes. This is the main target. | Yes |
| iPhone or iPad, Safari | No. Safari has no Vibration API. | Yes |
| Laptop or desktop | No motor. Some browsers expose the API anyway, with nothing to feel. | Yes |

- **A laptop trackpad cannot be reached from a web page.** The Mac-only project that inspired this, [os6/nospeaker](https://github.com/os6/nospeaker), drives the trackpad motor natively. A browser cannot. On a laptop you get the audio buzz and the waveform only.
- **The Vibration API only switches the motor on and off.** There is no strength control. Intensity is made with quick on-off pulse trains (a duty cycle), so it feels rougher than a real haptic engine. Chrome also accepts at most 99 entries per call, so long phrases are sent in timed chunks.
- **Android pauses vibration** when the screen is off or the page is hidden. Keep the screen on. The app asks the phone to stay awake while it listens.
- **Sound alerts are a rough helper, not a safety device.** They use loudness, pitch and rhythm rules. There is no machine learning and no certification. They miss sounds and they give false alarms. Do not use them instead of smoke alarms, carbon monoxide alarms or medical alert devices.
- **Live captions depend on your browser.** They use the browser's own `SpeechRecognition`. Chrome usually sends that audio to Google. The app keeps captions off until you allow it, and uses on-device recognition when the browser offers it. Firefox and Safari on iPhone give web pages no speech recognition. On some Android phones captions and the loudness meter fight over the microphone. If the meter freezes, turn captions off.
- **English rhythm rules.** Other scripts get one beat per letter.
- **I could not test on a real Android phone from the build machine.** The automated tests stub `navigator.vibrate` and check the pattern it receives. Please tap **Test vibration** on your own phone to confirm the motor responds.

## Privacy

There is no server. After the page loads, the app makes no network calls of its own. Microphone sound is analysed in the page by a Web Audio `AnalyserNode` and thrown away: it is not recorded, saved, played back or uploaded. The only exception is the optional online captions above, which belong to your browser and stay off until you allow them. Settings (speed, pitch, alert patterns) are stored in your browser's local storage.

## Install it on Android

1. Open the live app in Chrome on your Android phone.
2. Tap **Install on this device**, or use the Chrome menu and choose **Add to Home screen**.
3. Open it from the home screen. It works with no connection.
4. Open **Feel text** and tap **Test vibration**. Two short pulses mean your phone works.

## Run it locally

```
git clone https://github.com/PrafullJ0shi/haptic-talk
cd haptic-talk
python3 -m http.server 8000     # then open http://localhost:8000
```

Microphone access and the service worker need `https://` or `localhost`.

## Tests

```
npm test                 # node unit tests: syllables, timeline, vibration pattern, chunking, detector
python3 tests/make_fake_mic.py && npm run test:browser
```

The browser test uses Playwright with an emulated Pixel 7, a stubbed `navigator.vibrate`, and a synthetic room recording (quiet, a knock, an alarm-like tone, speech-like rhythm) fed through Chrome's fake microphone. It also checks the desktop, iPhone user agent, reduced motion, a 320 px screen and offline loading. It needs full Google Chrome (the headless-shell build crashes on `SpeechRecognition`).

## How the timeline works

1. **Text to syllables.** A small rule-based English syllable counter (vowel groups, silent e, `-ed`, `-es`, consonant plus `le`).
2. **Syllables to a timeline.** Vowel bursts last 90 ms (short) or 170 ms (long), consonants are clicks (14 ms), hisses (38 ms) or hums (28 ms), spaces pause 90 ms, commas 220 ms, full stops 380 ms. Stressed syllables are stronger. `?` lengthens the last vowel and `!` is louder.
3. **Timeline to outputs.** The same timeline becomes a vibration pattern (pulse trains), a Web Audio buzz (sawtooth carrier at 150 to 250 Hz with vowel-ish formant filters) and the waveform.

## Credit

Inspired by [os6/nospeaker](https://github.com/os6/nospeaker), a Mac app that makes a trackpad "talk" with its haptic motor, and by [Cody Collier's post about it](https://x.com/codycollier/status/2124505859883716918). No code from that project is used.

Fonts are subsets of IBM Plex Serif and IBM Plex Sans (SIL Open Font License). Design notes are in [DESIGN.md](DESIGN.md). Licence: MIT.
