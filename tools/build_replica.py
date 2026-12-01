# -*- coding: utf-8 -*-
"""Build the offline replica of overstock1.com from captured authenticated markup.

Input : .tmp-review/capture/*.html  (rendered DOM of each route)
        .tmp-review/site.css        (the site's compiled Tailwind build)
Output: overstock1-replica/         (index.html + one .html per screen + styles.css + app.js + assets/img)
"""
import hashlib
import os
import re
import shutil
import urllib.parse
import urllib.request

BASE = os.path.dirname(os.path.abspath(__file__))
CAP = os.path.join(BASE, "capture")
OUT = os.path.join(os.path.dirname(BASE), "overstock1-replica")
IMGDIR = os.path.join(OUT, "assets", "img")
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"

PAGES = [
    ("home", "index.html", "Furniture | Overstock", "Home"),
    ("record", "record.html", "Order History | Overstock", "Record"),
    ("orders", "orders.html", "Orders | Overstock", "Orders"),
    ("help", "help.html", "Support | Overstock", "Help"),
    ("my", "my.html", "My Profile | Overstock", "My"),
    ("address", "address.html", "Shipping Address | Overstock", "Shipping Address"),
    ("topup", "topup.html", "Top Up | Overstock", "Top up"),
    ("withdrawal", "withdrawal.html", "Withdrawal | Overstock", "Withdrawal"),
    ("history", "history.html", "Transaction History | Overstock", "Deposit and Withdrawal Records"),
    ("withdrawal-methods", "withdrawal-methods.html", "Withdrawal Methods | Overstock", "Withdrawal Methods"),
    ("security", "security.html", "Security Center | Overstock", "Security Center"),
    ("login", "login.html", "Login | Overstock", "Login"),
]

PRIVACY = [
    ("phản tặc888", "Demo User"),
    ("88884444255", "0900 000 000"),
    ("CMX1R362U1CIIBWNK27K01CTP", "DEMO00000000000000000000"),
]

img_cache = {}


def fetch_asset(url):
    """Download a remote asset once, return local relative path (or original url on failure)."""
    if url in img_cache:
        return img_cache[url]
    clean = url.replace("&amp;", "&")
    if clean.startswith("data:") or clean.startswith("assets/img/"):
        img_cache[url] = url
        return url
    if clean.startswith("//"):
        clean = "https:" + clean
    elif clean.startswith("/"):
        clean = "https://overstock1.com" + clean
    if not clean.startswith("http"):
        img_cache[url] = url
        return url
    try:
        req = urllib.request.Request(clean, headers={"User-Agent": UA, "Referer": "https://overstock1.com/"})
        with urllib.request.urlopen(req, timeout=45) as resp:
            data = resp.read()
            ctype = resp.headers.get("Content-Type", "")
    except Exception as exc:  # keep remote url, report later
        print("  ! failed", clean[:90], exc.__class__.__name__)
        img_cache[url] = clean
        return clean
    ext = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif",
           "image/svg+xml": ".svg", "video/mp4": ".mp4", "audio/mpeg": ".mp3"}.get(ctype.split(";")[0].strip(), "")
    if not ext:
        ext = os.path.splitext(urllib.parse.urlparse(clean).path)[1] or ".bin"
    name = hashlib.sha1(clean.encode()).hexdigest()[:12] + ext
    os.makedirs(IMGDIR, exist_ok=True)
    with open(os.path.join(IMGDIR, name), "wb") as f:
        f.write(data)
    rel = "assets/img/" + name
    print("  +", rel, len(data) // 1024, "KB", clean[:70])
    img_cache[url] = rel
    return rel


def extract_root(html):
    start = html.find('<div id="root"')
    if start < 0:
        raise SystemExit("no #root found")
    inner = start + html[start:].find(">") + 1
    depth = 1
    i = inner
    token = re.compile(r"<div\b|</div>")
    while depth:
        m = token.search(html, i)
        if not m:
            break
        if m.group(0) == "</div>":
            depth -= 1
            if depth == 0:
                return html[inner:m.start()]
        else:
            depth += 1
        i = m.end()
    raise SystemExit("unbalanced #root")


def strip_freebuff(html):
    """Remove the browser-extension badge ('Freebuff') and any script tags."""
    html = re.sub(r"<script\b.*?</script>", "", html, flags=re.S | re.I)
    for m in list(re.finditer(r"Freebuff", html)):
        pass
    # remove the smallest enclosing element that only holds the badge text
    changed = True
    while changed:
        changed = False
        m = re.search(r"<([a-z]+)([^>]*)>((?:(?!<\1\b)[\s\S])*?)Freebuff((?:(?!<\1\b)[\s\S])*?)</\1>", html)
        if m and "Freebuff" in m.group(0) and len(m.group(0)) < 600:
            html = html[:m.start()] + html[m.end():]
            changed = True
    html = html.replace("Freebuff", "")
    return html


def localize(html):
    def src_repl(m):
        return m.group(1) + fetch_asset(m.group(2).replace("&amp;", "&")) + m.group(1)

    html = re.sub(r'(src=")([^"]+)"', lambda m: m.group(1) + fetch_asset(m.group(2)) + '"', html)
    html = re.sub(r'(poster=")([^"]+)"', lambda m: m.group(1) + fetch_asset(m.group(2)) + '"', html)
    html = re.sub(r'(srcset=")([^"]+)"', lambda m: m.group(1) + m.group(2) + '"', html)
    return html


HEAD = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#ffffff">
<title>{title}</title>
<link rel="stylesheet" href="styles.css">
</head>
<body data-screen="{screen}">
<div id="root">{root}</div>
<script src="app.js"></script>
</body>
</html>
"""


def main():
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT, exist_ok=True)

    shutil.copyfile(os.path.join(BASE, "site.css"), os.path.join(OUT, "styles.css"))

    for capture, filename, title, label in PAGES:
        path = os.path.join(CAP, capture + ".html")
        if not os.path.exists(path):
            print("!! missing capture", capture)
            continue
        raw = open(path, encoding="utf-8").read()
        root = extract_root(raw)
        root = strip_freebuff(root)
        root = localize(root)
        for a, b in PRIVACY:
            root = root.replace(a, b)
        root = root.replace('href="/"', 'href="index.html"')
        root = root.replace(' crossorigin=""', "")
        html = HEAD.format(title=title, screen=capture, root=root)
        with open(os.path.join(OUT, filename), "w", encoding="utf-8") as f:
            f.write(html)
        print("wrote", filename, len(html) // 1024, "KB")

    print("assets:", len(os.listdir(IMGDIR)) if os.path.isdir(IMGDIR) else 0)


if __name__ == "__main__":
    main()
