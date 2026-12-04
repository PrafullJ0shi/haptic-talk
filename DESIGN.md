# Design

Haptic Talk is an accessibility tool that reads like a short technical report: plain words, numbers with units, one figure per claim, large type, high contrast. This file is written before any code.

## Direction

- **Tufte first.** Thin lines, no boxes around the figure, no gridlines heavier than a hairline, direct labels on the signal instead of legends.
- **NASA report second.** Numbered sections, a figure number and a one-line caption under every figure, units on every number, a plain "Limits" section that is always visible.
- **Made for one hand.** The three modes sit in a bar at the bottom of the screen. Every control is at least 48 px high. One primary button per mode.
- **Say what is true.** The page tests the browser and says what it found. It never claims a laptop trackpad vibrates. It never claims a certified alarm.

## Avoid

- More than one accent colour. No gradients, glows, shadows or neon.
- Emoji, generic card grids, vague taglines.
- Inter, Roboto, Space Grotesk or Geist as the reading face.
- Hover-only or hidden-by-default facts. Limits and privacy are always on the page.
- Diagrams over 9 nodes, diagonal connectors, or raw Mermaid renders.
- Animation that is not needed. With `prefers-reduced-motion` the live figure redraws about 8 times a second and nothing slides or fades.

## Type

Two families only, both self-hosted (SIL OFL, subset to Latin) with system fallbacks, so the app works offline.

| Role | Family | Fallback |
| --- | --- | --- |
| Titles, figure captions, live captions | IBM Plex Serif 600 and italic | Georgia, serif |
| Body, controls, tables | IBM Plex Sans 400 to 600 | system-ui, sans-serif |
| Numbers that are code (ms patterns) | system monospace | ui-monospace, Menlo, Consolas, monospace |

Scale: 12, 14, 16, 20, 28, 44 px. Nothing else. Body is 16, controls are 20, live captions are 28. Spacing scale: 4, 8, 16, 24, 40, 64 px. Diagram geometry sits on a 4 px grid.

## Colour

| Token | Light | Dark | Job |
| --- | --- | --- | --- |
| paper | `#F6F2EA` | `#141311` | Ground |
| ink | `#1B1A18` | `#EFEAE0` | Text, lines |
| muted | `#5D5A53` | `#B4AEA2` | Secondary text |
| rule | `#D2CBBC` | `#3A3731` | Hairlines |
| accent | `#A3123A` | `#F0708F` | The playhead, the primary button, one or two figure elements |

Body text on paper is at least 7:1. The accent on paper is at least 5.5:1. State is never carried by colour alone: every state also has words.

## Figures

- Figs. 1 to 3 are the live signal, one per mode: top is the waveform (sent to the outputs, or from the microphone), bottom is the whole phrase or the last six seconds of loudness. The accent marks the playhead and detected sounds only.
- Fig. 4 is the pipeline diagram, built to the diagram-design checklist: at most 9 nodes, accent on two nodes, right-angle connectors, no shadows, 4 px grid. Its source is `tools/make_pipeline.py`.

## Components

- Tab bar: three tabs, 56 px high, bottom of the screen, current tab is underlined by a 4 px accent rule and bold.
- Primary button: full width, 64 px high, accent fill, paper text, 20 px, square corners (radius 4 px).
- Secondary button: 48 px high, 1 px ink outline, ink text.
- Sliders: 48 px touch height, native range input, accent thumb.
- Pattern readout: monospace 14 px, hairline top and bottom, wraps.
- Alert banner: ink fill, paper text, 28 px, shown only when a sound is detected, announced to screen readers.

## README

One banner, four badges that carry information (licence, no build step, works offline, Android Chrome primary), a Limits section, one pipeline figure.
