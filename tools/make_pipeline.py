#!/usr/bin/env python3
"""Generates docs/pipeline.svg and injects the same SVG into index.html (Fig. 4).
Run once after editing the diagram: python3 tools/make_pipeline.py"""
import re, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
W, H = 960, 440
NW, NH = 168, 72
cols = {"A": 32, "B": 264, "C": 496, "D": 760}
rows = {1: 48, 2: 160, 3: 272}

nodes = [
    # key, col, row, name, sub, kind
    ("text", "A", 1, "Typed text", "Feel text tab", "input"),
    ("syl", "B", 1, "Syllables", "rule-based, English", "proc"),
    ("mic", "A", 3, "Microphone", "Room, Alerts tabs", "input"),
    ("lvl", "B", 3, "Level + bands", "dB, bands, pitch", "proc"),
    ("env", "C", 2, "Envelope", "loudness over time", "focal"),
    ("det", "C", 3, "Alert detector", "heuristic rules", "proc"),
    ("aud", "D", 1, "Buzz audio", "150-250 Hz carrier", "proc"),
    ("wav", "D", 2, "Waveform", "canvas, in sync", "proc"),
    ("vib", "D", 3, "Vibrate pulses", "navigator.vibrate", "focal"),
]
def box(key):
    for k, c, r, *_ in nodes:
        if k == key:
            return cols[c], rows[r]
X = lambda k: box(k)[0]
Y = lambda k: box(k)[1]

def elbow(pts, r=8):
    """Rounded right-angle path through pts (list of (x,y))."""
    d = f"M{pts[0][0]},{pts[0][1]}"
    for i in range(1, len(pts) - 1):
        (x0, y0), (x1, y1), (x2, y2) = pts[i - 1], pts[i], pts[i + 1]
        def toward(a, b):
            dx, dy = b[0] - a[0], b[1] - a[1]
            n = abs(dx) + abs(dy)
            return (dx / n * r, dy / n * r)
        a = toward((x1, y1), (x0, y0)); b = toward((x1, y1), (x2, y2))
        d += f" L{x1 + a[0]:g},{y1 + a[1]:g} Q{x1},{y1} {x1 + b[0]:g},{y1 + b[1]:g}"
    d += f" L{pts[-1][0]},{pts[-1][1]}"
    return d

paths = []
def straight(x0, y, x1): paths.append(f"M{x0},{y} L{x1},{y}")
# straight links
straight(X("text") + NW, Y("text") + 36, X("syl"))
straight(X("mic") + NW, Y("mic") + 36, X("lvl"))
straight(X("lvl") + NW, Y("lvl") + 48, X("det"))
straight(X("env") + NW, Y("env") + 36, X("wav"))
straight(X("det") + NW, Y("det") + 48, X("vib"))
# elbows
sx = X("syl") + NW // 2
paths.append(elbow([(sx, Y("syl") + NH), (sx, Y("env") + 24), (X("env"), Y("env") + 24)]))
paths.append(elbow([(sx, Y("lvl")), (sx, Y("env") + 48), (X("env"), Y("env") + 48)]))
ex = X("env") + NW; mx = ex + 48
paths.append(elbow([(ex, Y("env") + 18), (mx, Y("env") + 18), (mx, Y("aud") + 36), (X("aud"), Y("aud") + 36)]))
paths.append(elbow([(ex, Y("env") + 54), (mx, Y("env") + 54), (mx, Y("vib") + 24), (X("vib"), Y("vib") + 24)]))
# the straight Detector -> Vibrate link enters at +48; elbow enters at +24 (24 px apart)

style = {
    "input": ('fill="var(--ht-input, #E9E5DB)"', 'stroke="var(--ht-muted, #5D5A53)"'),
    "proc": ('fill="var(--ht-box, #FFFFFF)"', 'stroke="var(--ht-ink, #1B1A18)"'),
    "focal": ('fill="var(--ht-tint, #F3DDE3)"', 'stroke="var(--ht-accent, #A3123A)"'),
}
out = []
out.append(f'<svg id="pipeline" class="pipeline" viewBox="0 0 {W} {H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="pipeline-title pipeline-desc" width="{W}" height="{H}">')
out.append('<title id="pipeline-title">How Haptic Talk turns text and sound into touch</title>')
out.append('<desc id="pipeline-desc">Typed text goes through syllables and the microphone goes through level and bands; both become one envelope that drives the buzz audio, the waveform and the vibration pulses, and the microphone path also feeds an alert detector that triggers vibration.</desc>')
out.append('<defs><marker id="pipeline-arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="var(--ht-muted, #5D5A53)"/></marker></defs>')
out.append(f'<rect width="{W}" height="{H}" fill="var(--ht-paper, #F6F2EA)"/>')
for d in paths:
    out.append(f'<path d="{d}" fill="none" stroke="var(--ht-muted, #5D5A53)" stroke-width="1.5" marker-end="url(#pipeline-arrow)"/>')
for k, c, r, name, sub, kind in nodes:
    x, y = cols[c], rows[r]
    f, s = style[kind]
    out.append(f'<rect x="{x}" y="{y}" width="{NW}" height="{NH}" fill="var(--ht-paper, #F6F2EA)"/>')
    out.append(f'<rect x="{x}" y="{y}" width="{NW}" height="{NH}" rx="6" {f} {s} stroke-width="{2 if kind == "focal" else 1}"/>')
    out.append(f'<text x="{x + 16}" y="{y + 32}" font-family="\'IBM Plex Sans\', system-ui, sans-serif" font-size="14" font-weight="600" fill="var(--ht-ink, #1B1A18)">{name}</text>')
    out.append(f'<text x="{x + 16}" y="{y + 52}" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="12" fill="var(--ht-muted, #5D5A53)">{sub}</text>')
# legend strip
ly = 392
items = [("input", "Input"), ("proc", "Process or output"), ("focal", "Shared envelope and the felt result")]
lx = 32
for kind, label in items:
    f, s = style[kind]
    out.append(f'<rect x="{lx}" y="{ly}" width="16" height="16" rx="2" {f} {s} stroke-width="1"/>')
    out.append(f'<text x="{lx + 24}" y="{ly + 13}" font-family="\'IBM Plex Sans\', system-ui, sans-serif" font-size="12" fill="var(--ht-muted, #5D5A53)">{label}</text>')
    lx += 24 + len(label) * 7 + 32
out.append('</svg>')
svg = "\n".join(out)

(root / "docs").mkdir(exist_ok=True)
(root / "docs" / "pipeline.svg").write_text(svg.replace('width="960" height="440"', 'width="960" height="440"') + "\n")
html = (root / "index.html").read_text()
block = '<div class="figwrap">\n' + svg + '\n</div>'
if '<!--PIPELINE-->' in html:
    html = html.replace('<!--PIPELINE-->', '<!--PIPELINE-START-->\n' + block + '\n<!--PIPELINE-END-->')
else:
    html = re.sub(r'<!--PIPELINE-START-->.*?<!--PIPELINE-END-->', lambda m: '<!--PIPELINE-START-->\n' + block + '\n<!--PIPELINE-END-->', html, flags=re.S)
(root / "index.html").write_text(html)
print("ok", len(paths), "paths")
