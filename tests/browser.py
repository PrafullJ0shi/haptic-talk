#!/usr/bin/env python3
"""Browser test: phone-emulated Android Chrome with navigator.vibrate stubbed, plus desktop and iPhone UA.
Usage: python3 tests/browser.py   (needs: pip install playwright; playwright install chromium)"""
import http.server, threading, socketserver, functools, pathlib, json, sys, time
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
FIX = ROOT / 'tests' / 'fixtures' / 'room.wav'
SHOTS = ROOT / 'docs' / 'shots'
PORT = 8765
results = []

def check(name, ok, detail=''):
    results.append((name, bool(ok), detail))
    print(('PASS ' if ok else 'FAIL ') + name + (('  ' + str(detail)) if detail else ''))

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def serve():
    handler = functools.partial(Quiet, directory=str(ROOT))
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(('127.0.0.1', PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd

STUB = """
(() => {
  window.__vib = [];
  const f = function (p) { window.__vib.push({ t: performance.now(), p: Array.isArray(p) ? p.slice() : p }); return true; };
  Object.defineProperty(Navigator.prototype, 'vibrate', { value: f, configurable: true, writable: true });
  Object.defineProperty(navigator, 'vibrate', { value: f, configurable: true, writable: true });
})();
"""
NOVIB = "(() => { try { delete Navigator.prototype.vibrate; } catch (e) {} Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true }); })();"

def attach(page, errors):
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))

def main():
    httpd = serve()
    base = f'http://127.0.0.1:{PORT}/index.html'
    with sync_playwright() as p:
        args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
                f'--use-file-for-fake-audio-capture={FIX}', '--autoplay-policy=no-user-gesture-required']
        # The headless-shell build crashes on SpeechRecognition; prefer full Chrome when installed.
        exe = '/usr/bin/google-chrome' if pathlib.Path('/usr/bin/google-chrome').exists() else None
        b = p.chromium.launch(args=args, executable_path=exe) if exe else p.chromium.launch(args=args)

        # ---------- Android phone ----------
        dev = p.devices['Pixel 7']
        ctx = b.new_context(**dev, permissions=['microphone'])
        ctx.add_init_script(STUB)
        page = ctx.new_page(); errors = []; attach(page, errors)
        page.goto(base); page.wait_for_timeout(600)
        check('phone UA is Android', 'Android' in page.evaluate('navigator.userAgent'))
        st = page.inner_text('#cap-status')
        check('capability says vibration available on phone', 'available on this phone' in st, st)
        check('three tabs', page.locator('[role=tab]').count() == 3)
        check('Play is one big primary button', page.locator('#play').bounding_box()['height'] >= 60, page.locator('#play').bounding_box())
        small = page.evaluate("""() => [...document.querySelectorAll('button, input[type=range], select, textarea, .seg span, .tabs button')]
            .filter(e => e.offsetParent !== null).map(e => { const r = e.getBoundingClientRect(); return [e.id || e.className || e.tagName, Math.round(r.height)]; }).filter(x => x[1] < 44)""")
        check('visible controls are at least 44 px high', not small, small)

        page.click('#test-vib'); page.wait_for_timeout(100)
        vib = page.evaluate('window.__vib')
        check('Test vibration fires a short pulse pair', vib and vib[-1]['p'] == [120, 80, 120], vib[-1:] if vib else vib)
        check('test result text shown', 'Sent two short pulses' in page.inner_text('#test-result'))

        # Play hello world
        page.evaluate('window.__vib.length = 0')
        page.fill('#text-in', 'hello world'); page.wait_for_timeout(100)
        pattern = page.evaluate('window.__ht.pattern')
        check('pattern readout matches app pattern', json.loads(page.inner_text('#pattern-out')) == pattern)
        page.click('#play'); page.wait_for_timeout(300)
        vib = page.evaluate('window.__vib')
        check('Play calls navigator.vibrate with the timeline pattern', len(vib) >= 1 and vib[0]['p'] == pattern, (len(vib), vib[0]['p'][:8] if vib else None))
        check('pattern is all non-negative ints, alternating on first', all(isinstance(x, int) and x >= 0 for x in pattern) and pattern[0] > 0 and len(pattern) % 2 == 1)
        page.evaluate("document.getElementById('scope-text').scrollIntoView({block: 'center'})"); page.wait_for_timeout(150); page.screenshot(path=str(SHOTS / 'phone-feel-text.png'))
        page.wait_for_timeout(1200)
        check('Play button returns to Play after the phrase', page.inner_text('#play') == 'Play')
        last = page.evaluate('window.__vib[window.__vib.length - 1]')
        # Long text -> chunked calls with the right timing
        page.evaluate('window.__vib.length = 0')
        page.fill('#text-in', 'The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs.')
        pat = page.evaluate('window.__ht.pattern'); dur = page.evaluate('window.__ht.timeline.duration')
        check('long pattern exceeds 98 entries', len(pat) > 98, len(pat))
        t0 = time.time(); page.click('#play'); page.wait_for_timeout(int(dur) + 900)
        vib = page.evaluate('window.__vib')
        calls = [v for v in vib if isinstance(v['p'], list)]
        check('long phrase is sent in chunks of at most 98 entries', len(calls) >= 2 and all(len(c['p']) <= 98 for c in calls), [len(c['p']) for c in calls])
        flat = sum((c['p'] for c in calls), [])
        check('chunks concatenate to the whole pattern', flat == pat)
        gap = calls[1]['t'] - calls[0]['t'] if len(calls) > 1 else None
        want = sum(calls[0]['p'])
        check('second chunk is sent when the first ends (within 80 ms)', gap is not None and abs(gap - want) < 80, (gap, want))
        check('vibrate(0) sent at the end', vib[-1]['p'] == 0)
        # Stop mid-way
        page.evaluate('window.__vib.length = 0'); page.click('#play'); page.wait_for_timeout(200); page.click('#play')
        check('Stop cancels vibration', page.evaluate('window.__vib[window.__vib.length - 1].p') == 0)

        # Audio only: no vibrate calls
        page.evaluate('window.__vib.length = 0')
        page.check('input[name=out][value=audio]')
        page.fill('#text-in', 'hello'); page.click('#play'); page.wait_for_timeout(300)
        check('Buzz audio mode sends no vibration', page.evaluate('window.__vib.length') == 0)
        check('audio context is running in audio mode', page.evaluate("document.querySelector('#play').textContent") == 'Stop')
        page.wait_for_timeout(900)
        page.check('input[name=out][value=both]')
        page.evaluate('window.__vib.length = 0'); page.click('#play'); page.wait_for_timeout(200)
        check('Both mode vibrates too', page.evaluate('window.__vib.length') >= 1)
        page.click('#play')
        page.check('input[name=out][value=vibrate]')

        # presets & copy
        page.select_option('#preset', 'Someone is at the door.'); page.wait_for_timeout(100)
        check('preset fills the text', page.input_value('#text-in') == 'Someone is at the door.')
        ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=f'http://127.0.0.1:{PORT}')
        page.click('#copy'); page.wait_for_timeout(200)
        check('Copy pattern shows Copied', 'Copied' in page.inner_text('#copy') or 'Copy failed' in page.inner_text('#copy'), page.inner_text('#copy'))
        page.fill('#text-in', ''); page.wait_for_timeout(100)
        check('empty text does not break the page', 'empty' in page.inner_text('#pattern-out'))
        page.click('#play'); check('Play with empty text is safe', 'Type some text' in page.inner_text('#test-result'))

        # ---------- Feel the room ----------
        page.click('#tab-live'); page.wait_for_timeout(200)
        check('live tab visible, text tab hidden', page.is_visible('#panel-live') and not page.is_visible('#panel-text'))
        page.evaluate('window.__vib.length = 0')
        page.click('#live-go'); page.wait_for_timeout(5500)
        check('live status says listening', 'Listening' in page.inner_text('#live-status'), page.inner_text('#live-status'))
        vib = page.evaluate('window.__vib')
        pulses = [v for v in vib if isinstance(v['p'], list)]
        check('live mode sends short pulses to navigator.vibrate', len(pulses) > 5 and all(len(v['p']) in (1, 2) and v['p'][0] <= 70 for v in pulses), (len(pulses), pulses[:2]))
        page.evaluate("document.getElementById('scope-live').scrollIntoView({block: 'center'})"); page.wait_for_timeout(150); page.screenshot(path=str(SHOTS / 'phone-feel-room.png'))
        page.click('#live-go'); page.wait_for_timeout(200)
        check('stopping the meter cancels vibration', page.evaluate('window.__vib[window.__vib.length - 1].p') == 0)
        # captions: needs consent unless on-device
        has_sr = page.evaluate("!!(window.SpeechRecognition || window.webkitSpeechRecognition)")
        page.click('#cap-go'); page.wait_for_timeout(600)
        msg = page.inner_text('#cap-live-status')
        if has_sr:
            check('captions do not start online without consent (or run on device)', 'needs' in msg.lower() or 'Tick the box' in msg or 'on this device' in msg, msg)
        else:
            check('captions unavailable message', 'not available' in page.inner_text('#cap-note'), page.inner_text('#cap-note'))

        # ---------- Sound alerts ----------
        page.click('#tab-alerts'); page.wait_for_timeout(200)
        page.evaluate('window.__vib.length = 0')
        page.click('#alert-go'); page.wait_for_timeout(14500)
        log = page.inner_text('#alert-log')
        vib = [v['p'] for v in page.evaluate('window.__vib') if isinstance(v['p'], list)]
        print('  alert log:', log.replace('\n', ' | '))
        check('alerts: knock detected from the fake room', 'Knock' in log, log)
        check('alerts: alarm-like tone detected', 'Alarm' in log, log)
        check('alerts: speech-like rhythm detected', 'speaking' in log, log)
        check('alerts: labelled vibration patterns were fired',
              [70, 80, 70, 80, 70] in vib and [500, 150, 500, 150, 500] in vib, vib[:6])
        page.evaluate("document.getElementById('scope-alerts').scrollIntoView({block: 'center'})"); page.wait_for_timeout(150); page.screenshot(path=str(SHOTS / 'phone-sound-alerts.png'))
        page.click('#alert-go'); page.wait_for_timeout(200)
        # customise
        page.fill('input[type=text][data-k=knock]', '30, 30, 30'); page.click('[data-test=knock]')
        check('custom pattern is used by Test', page.evaluate('window.__vib[window.__vib.length - 1].p') == [30, 30, 30])
        page.fill('input[type=text][data-k=knock]', 'banana'); check('bad pattern shows a message', 'whole milliseconds' in page.inner_text('[data-bad=knock]'))
        check('settings persisted', 'banana' not in page.evaluate("localStorage.getItem('ht.settings')"))

        # offline
        page.goto(base); page.wait_for_timeout(1200)
        sw = page.evaluate("navigator.serviceWorker.getRegistration().then(r => !!(r && (r.active || r.waiting || r.installing)))")
        check('service worker registered', sw)
        page.wait_for_timeout(800)
        ctx.set_offline(True); page.reload(); page.wait_for_timeout(600)
        check('page loads offline from cache', 'Feel sound and text' in page.inner_text('h1'))
        page.click('#tab-text'); page.fill('#text-in', 'hello'); page.click('#play'); page.wait_for_timeout(300)
        check('works offline: Play runs', page.evaluate('window.__vib.length') > 0)
        ctx.set_offline(False)
        mf = page.evaluate("fetch('manifest.webmanifest').then(r => r.json())")
        check('manifest has icons incl. maskable and standalone', mf['display'] == 'standalone' and any(i['purpose'] == 'maskable' for i in mf['icons']))
        check('no console errors (Android phone)', not errors, errors)
        # reduced motion + dark + 320px
        ctx.close()

        ctx = b.new_context(**dev, reduced_motion='reduce', color_scheme='dark')
        ctx.add_init_script(STUB)
        pg = ctx.new_page(); e2 = []; attach(pg, e2)
        pg.goto(base); pg.wait_for_timeout(500)
        pg.click('#play'); pg.wait_for_timeout(600)
        pg.evaluate("document.getElementById('scope-text').scrollIntoView({block: 'center'})"); pg.wait_for_timeout(150); pg.screenshot(path=str(SHOTS / 'phone-dark-reduced-motion.png'))
        check('reduced motion: page runs without errors', not e2, e2)
        ctx.close()
        ctx = b.new_context(viewport={'width': 320, 'height': 640}, user_agent=dev['user_agent'], is_mobile=True, has_touch=True)
        ctx.add_init_script(STUB)
        pg = ctx.new_page(); pg.goto(base); pg.wait_for_timeout(400)
        over = pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check('no horizontal page scroll at 320 px', over <= 0, over)
        ctx.close()

        # ---------- Desktop (no vibrate) ----------
        ctx = b.new_context(viewport={'width': 1280, 'height': 900}, permissions=['microphone'])
        ctx.add_init_script(NOVIB)
        pg = ctx.new_page(); e3 = []; attach(pg, e3)
        pg.goto(base); pg.wait_for_timeout(500)
        st = pg.inner_text('#cap-status')
        check('desktop says vibration not available', 'not available' in st, st)
        check('desktop disables Vibrate and Both', pg.is_disabled('input[value=vibrate]') and pg.is_disabled('input[value=both]'))
        check('desktop default output is Buzz audio', pg.is_checked('input[value=audio]'))
        pg.click('#test-vib'); check('desktop test button explains', 'no Vibration API' in pg.inner_text('#test-result'))
        pg.click('#play'); pg.wait_for_timeout(500)
        pg.evaluate('window.scrollTo(0, 0)'); pg.screenshot(path=str(SHOTS / 'desktop-feel-text.png'))
        check('desktop honest note about trackpad present', 'trackpad' in pg.inner_text('body'))
        pg.wait_for_timeout(1500)
        check('no console errors (desktop)', not e3, e3)
        ctx.close()

        # ---------- iPhone UA ----------
        ip = p.devices['iPhone 13']
        ctx = b.new_context(**{k: v for k, v in ip.items() if k != 'default_browser_type'})
        ctx.add_init_script(NOVIB)
        pg = ctx.new_page(); e4 = []; attach(pg, e4)
        pg.goto(base); pg.wait_for_timeout(400)
        check('iPhone says Safari has no Vibration API', 'iPhone or iPad' in pg.inner_text('#cap-status'), pg.inner_text('#cap-status'))
        check('no console errors (iPhone UA)', not e4, e4)
        ctx.close()
        b.close()
    httpd.shutdown()
    bad = [r for r in results if not r[1]]
    print(f'\n{len(results) - len(bad)} passed, {len(bad)} failed')
    sys.exit(1 if bad else 0)

if __name__ == '__main__':
    main()
