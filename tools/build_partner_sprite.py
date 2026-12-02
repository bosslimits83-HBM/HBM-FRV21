"""Merge the 17 partner logo SVGs into one sprite file and point the marquee at it.

Run from anywhere: paths are resolved from this file (tools/ inside the site repo).

Before: each of the 9 pages loaded 17 separate .svg files (34 requests per page,
since the marquee is duplicated for the infinite scroll loop).
After:  one cached assets/img/partners-sprite.svg (408x24, 24-unit cells),
        rendered through CSS background-position at 44x44 per logo.

Idempotent: re-running rebuilds the sprite, refreshes the CSS block and leaves
already-converted markup alone.
"""
import os, re, sys

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG = os.path.join(SRC, "assets", "img")
CSS = os.path.join(SRC, "styles.css")

# marquee order (same order the pages render the logos in)
ITEMS = [
    ("starbucks",  "c5f4ea276cd3.svg", "Starbucks"),
    ("target",     "8eabf18c3ca5.svg", "Target"),
    ("apple",      "53a4c08911a6.svg", "Apple"),
    ("nike",       "64a13678df0d.svg", "Nike"),
    ("uniqlo",     "15650fd71d8c.svg", "Uniqlo"),
    ("ebay",       "4fffa03ea375.svg", "eBay"),
    ("etsy",       "476ccd7bdbb4.svg", "Etsy"),
    ("shopify",    "81a580d9288b.svg", "Shopify"),
    ("alibaba",    "210e4eb4d2f5.svg", "Alibaba"),
    ("aliexpress", "361f5953e390.svg", "AliExpress"),
    ("ikea",       "9e1c843d02fc.svg", "Ikea"),
    ("samsung",    "3cd7d2238c80.svg", "Samsung"),
    ("lg",         "e42d4dbd4f6f.svg", "LG"),
    ("dell",       "e87498ad48e9.svg", "Dell"),
    ("hp",         "919358e8e9a6.svg", "HP"),
    ("lenovo",     "c63c758ce707.svg", "Lenovo"),
    ("google",     "2ef342ad9915.svg", "Google"),
]

CELL = 24          # coordinate units per logo (all source files are viewBox 0 0 24 24)
RENDER = 44        # CSS px per logo
CSS_MARK = "/* partner logo sprite */"


def read_svg(name):
    text = open(os.path.join(IMG, name), encoding="utf-8").read()
    root = re.search(r"<svg\b([^>]*)>", text)
    if not root:
        sys.exit(f"no <svg> root in {name}")
    attrs = root.group(1)
    viewbox = re.search(r'viewBox="([^"]+)"', attrs)
    fill = re.search(r'fill="([^"]+)"', attrs)
    if not viewbox or viewbox.group(1).split() != ["0", "0", str(CELL), str(CELL)]:
        sys.exit(f"{name}: unexpected viewBox {viewbox and viewbox.group(1)}")
    if not fill:
        sys.exit(f"{name}: no fill on root")
    body = text[root.end():]
    body = body[: body.rfind("</svg>")]
    body = re.sub(r"<title>.*?</title>", "", body, flags=re.S)
    body = re.sub(r"\s+", " ", body).strip()
    return fill.group(1), body


def build_sprite():
    width = CELL * len(ITEMS)
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{CELL}" '
        f'viewBox="0 0 {width} {CELL}">'
    ]
    for i, (_slug, file, _label) in enumerate(ITEMS):
        fill, body = read_svg(file)
        parts.append(f'<g fill="{fill}" transform="translate({i * CELL} 0)">{body}</g>')
    parts.append("</svg>")
    svg = "".join(parts)
    with open(os.path.join(IMG, "partners-sprite.svg"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write(svg + "\n")
    return len(svg)


def build_css():
    total = RENDER * len(ITEMS)
    lines = [
        CSS_MARK,
        ".partner-logo.partner-sprite{display:block;width:%dpx;height:%dpx;"
        "background-image:url(\"assets/img/partners-sprite.svg\");"
        "background-repeat:no-repeat;background-size:%dpx %dpx;background-position:0 0}"
        % (RENDER, RENDER, total, RENDER),
    ]
    for i, (slug, _file, _label) in enumerate(ITEMS):
        lines.append(".partner-sprite.pl-%s{background-position:-%dpx 0}" % (slug, i * RENDER))
    return "\n".join(lines) + "\n"


def patch_css():
    text = open(CSS, encoding="utf-8").read()
    # drop only this block (marker + its .partner* rules); anything after it survives
    text = re.sub(
        r"\n*" + re.escape(CSS_MARK) + r"\n(?:\.partner[^\n]*\n)+", "\n", text
    )
    text = text.rstrip("\n") + "\n\n" + build_css()
    with open(CSS, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)


def patch_pages():
    files = [f for f in sorted(os.listdir(SRC)) if f.endswith(".html")]
    changed = []
    total = 0
    for name in files:
        path = os.path.join(SRC, name)
        text = open(path, encoding="utf-8").read()
        orig = text
        n = 0
        for slug, file, label in ITEMS:
            old = ('<img src="assets/img/%s" alt="%s" class="partner-logo" loading="lazy">'
                   % (file, label))
            new = ('<span class="partner-logo partner-sprite pl-%s" role="img" '
                   'aria-label="%s"></span>' % (slug, label))
            if old in text:
                n += text.count(old)
                text = text.replace(old, new)
        text = text.replace('href="styles.css"', 'href="styles.css?v=2"')
        if text != orig:
            with open(path, "w", encoding="utf-8", newline="\n") as fh:
                fh.write(text)
            changed.append((name, n))
            total += n
    return changed, total


if __name__ == "__main__":
    size = build_sprite()
    patch_css()
    changed, total = patch_pages()
    print(f"sprite: assets/img/partners-sprite.svg {size} bytes, {len(ITEMS)} cells")
    for name, n in changed:
        print(f"  {name}: {n} logos -> sprite")
    print(f"converted img tags: {total}")
