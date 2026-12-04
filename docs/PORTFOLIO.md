# Haptic Talk

A free, open-source browser tool that turns text and room sound into vibration on a phone.

**Prafull Joshi**, December 2026
Live app: <https://prafullj0shi.github.io/haptic-talk/>
Source: <https://github.com/PrafullJ0shi/haptic-talk>
Licence: MIT

## The problem

People who are deaf or hard of hearing, and anyone in a loud or quiet place, often need a cue they can feel rather than hear. Phone operating systems can caption speech and watch for named sounds such as a doorbell or a siren. They do not turn typed text into the rhythm of speech on the phone motor, and they do not give a continuous sense of how loud the room is. Dedicated wristbands can do more, but they are paid, closed hardware.

## What I built

Haptic Talk is a single web page you can open or install. It has three modes:

- **Feel text.** Type or paste a phrase. Each syllable becomes a burst, consonants become clicks, and punctuation becomes a pause. Stressed syllables are stronger.
- **Feel the room.** The phone vibrates with the loudness around you and shows a live waveform. Live captions are optional.
- **Sound alerts.** A knock-like sound, a loud steady tone and speech-like rhythm each fire a different vibration pattern.

There is no account, no server and no build step. Once loaded, it works offline.

## How it works

The page uses only what the browser already provides.

- The [Vibration API](https://developer.mozilla.org/en-US/docs/Web/API/Vibration_API) drives the phone motor. Intensity is a duty cycle of on/off pulses, because the API has no strength control. Chrome accepts at most 99 entries per call, so long phrases are sent in timed chunks.
- A [Web Audio](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) buzz (a sawtooth carrier with simple formant filters) is the fallback when there is no motor, and an option when there is one. The same timeline drives the motor, the buzz and the waveform.
- Live captions use the browser's own `SpeechRecognition`. They stay off until the user starts them. If on-device recognition is not available, the user has to tick a box to allow the browser's online speech service.
- Sound alerts use loudness, pitch and rhythm rules, not machine learning. They were tuned on synthetic audio.
- A service worker and a web app manifest make it a [progressive web app](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps): it can be installed on the home screen and used with no connection.

Microphone sound is analysed in the page and is never recorded, saved, played back or uploaded by this app. The only exception is optional online captions, which belong to the browser.

## Who it helps

Deaf and hard-of-hearing people can feel the rhythm of a phrase, feel how loud a room is, and get a distinct pulse when something loud or speech-like happens. The same page is useful in a noisy workshop, a gym, a library or a meeting, where looking at a screen or hearing a cue is hard. Teachers and developers can also use it as a clear, open example of mapping sound and text to touch.

## How it compares

To my knowledge, this is the first free, open-source tool that puts text-to-touch, live room vibration and sound alerts in one browser page. That is not a claim that Haptic Talk has no competition, and it is not a claim that it detects sounds better than the tools below.

Android Sound Notifications and Live Transcribe, and Apple Sound Recognition, are built into the phone. They detect named sounds such as alarms, doorbells and a crying baby, they run in the background, and they are the right choice for reliable alerts. They do not turn typed text into speech-like vibration, and they do not offer a continuous loudness pulse.

[Neosensory Buzz](https://neosensory.com/feelthesound/) is a paid wristband with four motors. It is built to turn live sound into a richer sense of touch than a phone motor can make. It does not turn typed text into vibration.

Use the built-in Android or Apple tools, and keep working smoke alarms, if you need reliable alerts. Use a wristband such as Buzz if you want a richer sense of sound on the skin. Use Haptic Talk when you want typed text as touch, a live loudness pulse, and simple alerts, in one free page you can install and inspect.

## Tests and limits

18 unit tests and 51 browser tests pass. The browser suite uses Playwright with an emulated Pixel 7, a stubbed `navigator.vibrate`, and a synthetic room recording.

Real vibration works only in Chrome on Android, and only while the page is visible and the screen is on. Safari on iPhone has no Vibration API; a laptop or desktop has no motor. In those cases the page offers the audio buzz and the waveform only. Sound alerts are a rough helper, not a safety device: they miss sounds and they give false alarms. Syllable rules are for English. I have not yet tried the app on a real Android phone; the automated tests stub the motor and check the pattern it would have received.

## Cite this

Plain text:

> Joshi, P. (2026). Haptic Talk (Version 1.0.0) [Computer software]. https://doi.org/10.5281/zenodo.24830955

BibTeX:

```bibtex
@software{Joshi_Haptic_Talk_2026,
  author  = {Joshi, Prafull},
  doi     = {10.5281/zenodo.24830955},
  title   = {{Haptic Talk}},
  url     = {https://github.com/PrafullJ0shi/haptic-talk},
  version = {1.0.0},
  month   = {12},
  year    = {2026}
}
```

The same metadata is in [`CITATION.cff`](../CITATION.cff) at the root of the repository. GitHub shows a "Cite this repository" button on the repo page. This version is archived at [doi.org/10.5281/zenodo.24830955](https://doi.org/10.5281/zenodo.24830955). The concept DOI [10.5281/zenodo.24830954](https://doi.org/10.5281/zenodo.24830954) always points to the latest version.

## Contact

Prafull Joshi, [github.com/PrafullJ0shi](https://github.com/PrafullJ0shi).
