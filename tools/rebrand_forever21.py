"""Rebrand the replica pages to Forever 21 and attach the luxury theme layer.

- swaps the Overstock SVG wordmark for the Forever 21 wordmark
- replaces brand strings in titles / aria-labels / alt text
- links luxury.css right after styles.css
- sets the gold theme-color
"""
import glob
import re

WORDMARK = '<span class="brand-wordmark">Forever 21</span>'
LOGO_SVG = re.compile(r'(data-testid="ostk-logo"[^>]*>)\s*<svg\b.*?</svg>\s*', re.S)

changed = []
for path in sorted(glob.glob("*.html")):
    html = open(path, encoding="utf-8").read()
    before = html

    html = LOGO_SVG.sub(lambda m: m.group(1) + WORDMARK, html)
    html = html.replace('aria-label="Overstock Home"', 'aria-label="Forever 21 Home"')
    html = html.replace('alt="Overstock"', 'alt="Forever 21"')
    html = re.sub(r'\s*\|\s*Overstock</title>', " | Forever 21</title>", html)
    html = html.replace('content="#ffffff"', 'content="#c9a961"')
    html = re.sub(r'(<link rel="stylesheet" href="styles\.css">)',
                  r'\1<link rel="stylesheet" href="luxury.css">', html)
    html = html.replace("Overstock", "Forever 21")

    if html != before:
        open(path, "w", encoding="utf-8", newline="").write(html)
        changed.append(path)

js = open("app.js", encoding="utf-8").read()
js_new = js.replace("Offline replica of overstock1.com", "Offline replica of the Forever 21 reference app")
if js_new != js:
    open("app.js", "w", encoding="utf-8", newline="").write(js_new)
    changed.append("app.js")

print("changed:", ", ".join(changed))
print("remaining 'Overstock' hits:", sum(open(p, encoding="utf-8").read().count("Overstock")
                                         for p in glob.glob("*.html")))
print("luxury.css links:", sum('<link rel="stylesheet" href="luxury.css">' in open(p, encoding="utf-8").read()
                               for p in glob.glob("*.html")))
print("wordmarks:", sum("brand-wordmark" in open(p, encoding="utf-8").read() for p in glob.glob("*.html")))
