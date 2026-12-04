<p align="center"><img src="docs/banner.png" alt="Haptic Talk: feel sound and text through your phone" width="100%"></p>

[![Licence: MIT](https://img.shields.io/badge/licence-MIT-1B1A18)](LICENSE)
[![No build step](https://img.shields.io/badge/build-none%2C%20plain%20HTML%2FCSS%2FJS-1B1A18)](#run-it-locally)
[![Works offline](https://img.shields.io/badge/PWA-works%20offline-1B1A18)](#how-to-use-it)
[![Main target: Android Chrome](https://img.shields.io/badge/main%20target-Android%20Chrome-A3123A)](#limits)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24830955.svg)](https://doi.org/10.5281/zenodo.24830955)

**Live app: https://prafullj0shi.github.io/haptic-talk/**

## What it is

Haptic Talk is a free, open-source tool that runs in the browser. It turns text and sound into vibration on your phone. It was built first for people who are deaf or hard of hearing, and it is useful to anyone in a loud place or a place where sound is not allowed. There is no account, no server and no build step. Once loaded, it works offline.

## How to use it

1. Open [https://prafullj0shi.github.io/haptic-talk/](https://prafullj0shi.github.io/haptic-talk/) in Chrome on an Android phone.
2. Tap **Install on this device**, or use the Chrome menu and choose **Add to Home screen**. Open it from the home screen after that. It works with no connection and needs no account.
3. Open **Feel text** and tap **Test vibration** first. Two short pulses mean your phone motor is responding. If you feel nothing, check silent mode and the system vibration or touch feedback setting.
4. **Feel text.** Type or paste a phrase, or pick one from the list, then tap **Play**. Each syllable becomes a burst, consonants become clicks, spaces and punctuation become pauses, and stressed syllables are stronger. You can use vibration, an audio buzz, or both, and you can copy the millisecond pattern.
5. **Feel the room.** Tap **Start listening**. The phone vibrates with the loudness around you and shows a live waveform. Live captions are optional and stay off until you start them. If on-device recognition is not available, you have to tick a box to allow your browser's online speech service (in Chrome, that sends the audio to Google).
6. **Sound alerts.** Tap **Start watching**. A knock-like sound, a loud steady tone and speech-like rhythm each fire a different vibration pattern. You can edit, test and reset those patterns.

Microphone access and the service worker need `https://` or `localhost`. Keep the screen on while listening: Android pauses vibration when the screen is off or the page is hidden. The app asks the phone to stay awake while it listens.

## What's good about it

- **Text becomes touch.** Built-in phone tools caption speech or watch for named sounds. They do not turn typed text into the rhythm of speech on the motor. Haptic Talk does.
- **Free to use and to inspect.** You can install it on the home screen, use it offline, and read or improve the code.
- **Sound stays on the device.** Microphone sound is analysed in the page and is never recorded, saved, played back or uploaded by this app. The only exception is optional online captions, which belong to your browser and stay off until you allow them. In Chrome, that service sends the audio to Google.
- **Made for one hand.** A tab bar sits at the bottom of the screen, the main button is large, the type is high contrast, and the live figure calms down when `prefers-reduced-motion` is on.

## Where it helps

- **Deaf and hard-of-hearing people**, who can feel the rhythm of a phrase, feel the loudness of a room and get a distinct vibration when something loud or speech-like happens.
- **Anyone in a noisy workshop, a gym, a library or a meeting**, where looking at a screen or hearing a cue is hard, and a pulse on the phone is enough.
- **Teachers and developers** who want a clear, open example of how sound and text can be mapped to touch.

## How it compares

To our knowledge, this is the first free, open-source tool that puts text-to-touch, live room vibration and sound alerts in one browser page. Other pages and libraries can turn text into a vibration pattern, and the tools below do sound detection better than Haptic Talk. This is not a claim that Haptic Talk has no competition, and it is not a claim that it detects sounds better than they do.

| | Haptic Talk | Android Sound Notifications and Live Transcribe | Apple Sound Recognition | Neosensory Buzz (Sound Awareness wristband) |
| --- | --- | --- | --- | --- |
| What it is | A web page you open or install | Built into Android, or the [Live Transcribe & Notifications](https://play.google.com/store/apps/details?id=com.google.audio.hearing.visualization.accessibility.scribe) app | Built into iPhone and iPad, and on some Apple Watch models | Paid wristband with four motors on the wrist |
| Typed text as speech-like vibration | Yes | No. Live Transcribe shows speech as text and can [vibrate when a name you add is spoken](https://support.google.com/accessibility/android/answer/9158064). | No. Name Recognition can notify you when your name is said. | No. It turns live sound into vibration, not typed text. |
| Live room loudness as continuous vibration | Yes, while the page is open and the screen is on | No continuous loudness meter. It notifies you when a selected sound type is detected. | No continuous loudness meter. It notifies you when a selected sound is detected. | Yes. Surrounding sound is turned into vibration patterns on the wrist. |
| Sound alerts | Rough rules for knock-like sounds, loud steady tones and speech-like rhythm. Tuned on synthetic audio. Not a safety device. | [Detects named sounds](https://support.google.com/accessibility/android/answer/10092548) such as smoke and fire alarms, sirens, baby sounds, dog barking, knocking, doorbells, appliance beeps, landline rings and running water. Alerts by vibration and/or camera flash. Runs in the background. Google says the audio stays on the device. | [Listens continuously](https://support.apple.com/guide/iphone/use-sound-recognition-iphf2dc33312/ios) for named sounds such as a doorbell, a siren or a crying baby, and for custom alarms, appliances or doorbells you train. Runs in the background and notifies you. Apple says not to rely on it in high-risk or emergency situations. | The wristband is sold for feeling voices, doorbells, alarms, sirens and other sounds around you, with richer patterns than a phone motor can make. |
| Feel quality | The phone motor, on and off only (intensity is a duty cycle) | The phone motor | iPhone notifications (the phone's Taptic Engine if the system uses it for that alert) | Four independent motors, each with 255 intensity levels. A real motor on the wrist feels much more than on/off pulses on a phone. |
| Cost and code | Free, open source, runs in the browser | Free, built in | Free, built in | Paid hardware |

Sources checked on 4 December 2026: [Android Sound Notifications](https://support.google.com/accessibility/android/answer/10092548), [Live Transcribe](https://support.google.com/accessibility/android/answer/9158064), [Apple Sound Recognition](https://support.apple.com/guide/iphone/use-sound-recognition-iphf2dc33312/ios), [Apple accessibility features](https://www.apple.com/accessibility/features/), [Neosensory](https://neosensory.com/) and the [Buzz product page](https://neosensory.com/feelthesound/). The Neosensory price was not confirmed on a live page in this update, so it is not listed.

If you need reliable alerts for alarms or doorbells, use the built-in Android or Apple tools, and keep working smoke alarms and medical alert devices. If you want a richer sense of sound on the skin, a wristband such as Buzz is built for that. Use Haptic Talk when you want typed text as touch, a live loudness pulse, and simple alerts, in one free page you can install and inspect.

## Limits

Read these first. They are true, and the app says the same things on screen.

| Device | Vibration | Buzz audio and waveform |
| --- | --- | --- |
| Android, Chrome | Yes. This is the main target. | Yes |
| iPhone or iPad, Safari | No. Safari has no Vibration API. | Yes |
| Laptop or desktop | No motor. Some browsers expose the API anyway, with nothing to feel. | Yes |

- **Real vibration works only in Android Chrome**, and only as on/off pulses. There is no strength control. Intensity is made with quick on-off pulse trains, so it feels rougher than a real haptic engine. Chrome also accepts at most 99 entries per call, so long phrases are sent in timed chunks. Android pauses vibration when the screen is off or the page is hidden.
- **iPhone and desktop get the audio buzz and the waveform only.** A laptop trackpad motor cannot be reached from a web page. The Mac-only project that inspired this, [os6/nospeaker](https://github.com/os6/nospeaker), drives the trackpad motor natively. A browser cannot.
- **Sound alerts are a rough helper, not a safety device.** They use loudness, pitch and rhythm rules, tuned on synthetic audio. There is no machine learning and no certification. They miss sounds and they give false alarms. Do not use them instead of smoke alarms, carbon monoxide alarms or medical alert devices.
- **Syllable rules are for English.** Other scripts get one beat per letter.
- **Live captions are not available in Firefox, or in Safari on iPhone.** They use the browser's own `SpeechRecognition`. On some Android phones, captions and the loudness meter fight over the microphone. If the meter freezes, turn captions off.
- **I could not test on a real Android phone from the build machine.** The automated tests stub `navigator.vibrate` and check the pattern it receives. Please tap **Test vibration** on your own phone to confirm the motor responds.

## Privacy

There is no server. After the page loads, the app makes no network calls of its own. Microphone sound is analysed in the page by a Web Audio `AnalyserNode` and thrown away. Settings (speed, pitch, alert patterns) are stored in your browser's local storage.

## Screenshots

<p><img src="docs/shots/phone-feel-text.png" alt="Feel text tab on an Android phone, with the waveform and playhead" width="280"> <img src="docs/shots/desktop-feel-text.png" alt="Feel text tab on a desktop browser, which has no vibration and uses audio only" width="560"></p>

![Pipeline: text and microphone become one envelope that drives audio, waveform and vibration](docs/pipeline.png)

*Fig. 4. One envelope drives every output. Source: [`tools/make_pipeline.py`](tools/make_pipeline.py).*

## Run it locally

```
git clone https://github.com/PrafullJ0shi/haptic-talk
cd haptic-talk
python3 -m http.server 8000     # then open http://localhost:8000
```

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

## Credit and citation

Haptic Talk is by [Prafull Joshi](https://github.com/PrafullJ0shi). If you use it, please cite the repository. The metadata is in [`CITATION.cff`](CITATION.cff); GitHub shows a **Cite this repository** button on the [repo page](https://github.com/PrafullJ0shi/haptic-talk). A one-page write-up, including a BibTeX snippet, is in [docs/PORTFOLIO.md](docs/PORTFOLIO.md).

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24830955.svg)](https://doi.org/10.5281/zenodo.24830955)

This version is archived at [doi.org/10.5281/zenodo.24830955](https://doi.org/10.5281/zenodo.24830955). The concept DOI [10.5281/zenodo.24830954](https://doi.org/10.5281/zenodo.24830954) always points to the latest version.

Inspired by [os6/nospeaker](https://github.com/os6/nospeaker), a Mac app that makes a trackpad "talk" with its haptic motor, and by [Cody Collier's post about it](https://x.com/codycollier/status/2124505859883716918). No code from that project is used.

Fonts are subsets of IBM Plex Serif and IBM Plex Sans (SIL Open Font License). Design notes are in [DESIGN.md](DESIGN.md). Licence: MIT. Copyright (c) 2026 Prafull Joshi.
