#!/usr/bin/env python3
"""Builds downloads/doctors-gambit-screensavers.html: every screensaver in one file that works offline.
Run from the website folder: python3 tools/build-offline.py"""
import base64, json, pathlib, sys

root = pathlib.Path(__file__).resolve().parent.parent
read = lambda p: (root / p).read_text()

def uri(path):
    return 'data:image/webp;base64,' + base64.b64encode((root / path).read_bytes()).decode()

assets = {}
for f in sorted((root / 'assets/pieces3d').glob('*.webp')):
    assets['pieces3d/' + f.stem] = uri(f.relative_to(root))
for f in sorted((root / 'assets/textures').glob('*.webp')):
    assets['textures/' + f.stem] = uri(f.relative_to(root))

def swap(text, old, new):
    if old not in text:
        sys.exit('build-offline: pattern not found: ' + old)
    return text.replace(old, new)

saver = read('js/saver.js')
saver = swap(saver, "'assets/pieces3d/' + key + '.webp'", "DG_ASSETS['pieces3d/' + key]")
saver = swap(saver, "'assets/pieces3d/' + saver.icon + '.webp'", "DG_ASSETS['pieces3d/' + saver.icon]")
two = swap(read('js/savers-2d.js'), "'assets/textures/' + material + '.webp'", "DG_ASSETS['textures/' + material]")
scripts = [read('js/pieces.js'), saver, read('js/mesh.js'), two, read('js/savers-2d-more.js'), read('js/savers-3d.js')]

css = '\n'.join(l for l in read('css/style.css').splitlines()
                if l.startswith(('.saver-', '.has-saver', 'html.has-saver')))
auto = """
(function () {
  var id = location.hash.slice(1), list = window.DGSaver.all;
  if (!id) return;
  var pick = id === 'random' ? list[Math.floor(Math.random() * list.length)] : list.filter(function (s) { return s.id === id; })[0];
  var tile = pick && document.querySelector('[data-saver="' + pick.id + '"]');
  if (tile) tile.click();
})();
"""
page = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Doctor's Gambit screensavers</title>
<style>
html{{background:#241745;color:#F4E9D0;font:18px Georgia,serif}}
body{{margin:0;padding:24px;text-align:center}}
h1{{font-size:1.6rem;margin:0 0 8px}} p{{margin:0 auto 16px;max-width:36rem}}
{css}
.saver-list{{max-width:48rem;margin:16px auto}}
.saver-tile{{display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px 8px;border:3px solid #9A4F17;background:#180F30;color:#F4E9D0;font:1.05rem Georgia,serif;cursor:pointer}}
.saver-tile img{{height:6rem;width:auto}}
.saver-tile:hover{{border-color:#E6C27A;color:#E6C27A}}
</style></head><body>
<h1>Doctor's Gambit screensavers</h1>
<p>Pick one to fill the screen. Scroll or press + and - to change the speed. Tap or press another key to come back. Open this file with #random after its name to start a random one, or #maze, #flying, #pipes and so on.</p>
<div class="saver-list"></div>
<script>var DG_ASSETS = {json.dumps(assets)};</script>
"""
page += '\n'.join('<script>\n' + s + '\n</script>' for s in scripts) + '\n<script>' + auto + '</script>\n</body></html>\n'
(root / 'downloads').mkdir(exist_ok=True)
out = root / 'downloads/doctors-gambit-screensavers.html'
out.write_text(page)
print(out, round(out.stat().st_size / 1024), 'KB')
