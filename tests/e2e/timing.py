#!/usr/bin/env python3
"""AT-3: measure how long the stimulus in "Центр и край" (ufov) is really on screen.
Counts painted animation frames between "stimulus inserted" and "mask inserted".
Run: python3 tests/e2e/timing.py [dist/zerde.html] → table level / planned ms / frames shown / actual ms.
Headless Chrome runs at ~60 Hz; real phones must be measured on the device (see docs/timing.md)."""
import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
URL = (ROOT / (sys.argv[1] if len(sys.argv) > 1 else 'dist/zerde.html')).resolve().as_uri()

PROBE = r"""(lv) => new Promise(done => {
  const frames = []; let stimAt = null, maskAt = null, stop = false;
  // rAF callbacks run before paint: a change made before frame N's callbacks is painted in frame N
  const loop = t => { frames.push(t); if (!stop) requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  const mo = new MutationObserver(() => {
    const box = document.querySelector('#stage .uf'); if (!box) return;
    const html = box.innerHTML;
    // document.timeline.currentTime = timestamp of the frame being produced (same value rAF callbacks receive)
    if (stimAt == null && html.includes('translate(150 150)')) stimAt = document.timeline.currentTime;
    else if (stimAt != null && maskAt == null && (html.match(/<path/g) || []).length > 100) {
      maskAt = document.timeline.currentTime;
      setTimeout(() => { stop = true; mo.disconnect();
        // painted with the stimulus: frames from the one that inserted it up to (not including) the one that masked it
        const shown = new Set(frames.filter(f => f >= stimAt && f < maskAt)).size;
        const gaps = frames.slice(1).map((f, i) => f - frames[i]).sort((a, b) => a - b);
        done({ lv, planned: window.__z.G.ufov.dur(lv), shown, frameMs: gaps[gaps.length >> 1] });
      }, 120);
    }
  });
  mo.observe(document.querySelector('#stage'), { childList: true, subtree: true });
  window.__z.start('ufov', { lv });
})"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(); pg.goto(URL + '?flags=test'); pg.wait_for_timeout(300)
    pg.evaluate("() => { __z.S.onb = {done: true, at: 1}; }")
    rows = []
    for lv in range(1, 21):
        trials = [pg.evaluate(PROBE, lv) for _ in range(5)]
        fm = sorted(t['frameMs'] for t in trials)[2]
        shown = [t['shown'] for t in trials]
        rows.append({'lv': lv, 'planned': trials[0]['planned'], 'frames': shown, 'frameMs': round(fm, 1),
                     'actualMin': round(min(shown) * fm), 'actualMax': round(max(shown) * fm), 'zero': shown.count(0)})
        pg.click('#quit')
    b.close()
print(f"{'ур.':>3} {'план, мс':>8} {'кадров':>14} {'факт, мс':>12} {'не показан':>10}")
for r in rows:
    print(f"{r['lv']:>3} {r['planned']:>8} {str(min(r['frames']))+'–'+str(max(r['frames'])):>14} {str(r['actualMin'])+'–'+str(r['actualMax']):>12} {r['zero']:>10}")
(ROOT / 'tests/e2e/out').mkdir(exist_ok=True)
(ROOT / 'tests/e2e/out/timing.json').write_text(json.dumps(rows, indent=1))
