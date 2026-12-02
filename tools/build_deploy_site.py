"""Build the upload folder for Freebuff Sites: only files the pages actually reference.

Also stamps every script/stylesheet reference with a content hash (?v=<hash>) in the
copied HTML, so a new deploy gets new asset URLs and another machine only needs F5.
Exits non-zero when a referenced asset is missing, so a broken link can never be
deployed silently. Run through deploy/publish.sh; paths resolve from this file.
"""
import hashlib, os, re, shutil, sys

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(SRC, "deploy", "site")

if os.path.isdir(OUT):
    shutil.rmtree(OUT)
os.makedirs(OUT)

html_js = [f for f in os.listdir(SRC) if f.endswith((".html", ".css", ".js"))]
refs = set()
for name in html_js:
    text = open(os.path.join(SRC, name), encoding="utf-8", errors="ignore").read()
    refs.update(re.findall(r"assets/[A-Za-z0-9_./\-]+\.(?:png|jpg|jpeg|webp|svg|mp4|mp3|gif)", text))

copied = []
missing = []
for name in html_js:
    shutil.copy2(os.path.join(SRC, name), os.path.join(OUT, name))
for rel in sorted(refs):
    src = os.path.join(SRC, rel)
    if not os.path.isfile(src):
        missing.append(rel)
        continue
    dst = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy2(src, dst)
    copied.append(rel)

# ?v=<hash nội dung>: đổi nội dung là đổi URL, nên bản mới không bị cache cũ chặn
def content_hash(path):
    with open(path, "rb") as fh:
        return hashlib.sha256(fh.read()).hexdigest()[:10]

def read_text(path):
    return open(path, encoding="utf-8", errors="ignore").read()

def write_text(path, text):
    open(path, "w", encoding="utf-8", newline="").write(text)

# 1) ảnh/video/âm thanh: gắn hash ngay trong URL ở HTML, CSS và JS (data.js giữ đường dẫn ảnh)
ASSET_EXT = ("png", "jpg", "jpeg", "webp", "svg", "mp4", "mp3", "gif")
asset_hash = {}
for root, _dirs, files in os.walk(os.path.join(OUT, "assets")):
    for f in files:
        path = os.path.join(root, f)
        rel = os.path.relpath(path, OUT).replace("\\", "/")
        asset_hash[rel] = content_hash(path)

asset_re = re.compile(r"(assets/[A-Za-z0-9_./\-]+\.(?:%s))(?!\?v=)" % "|".join(ASSET_EXT))
asset_refs = [0]

def stamp_asset_urls(text):
    def repl(m):
        h = asset_hash.get(m.group(1))
        if not h:
            return m.group(0)
        asset_refs[0] += 1
        return f"{m.group(1)}?v={h}"
    return asset_re.sub(repl, text)

text_files = [n for n in sorted(os.listdir(OUT)) if n.endswith((".html", ".css", ".js"))]
for name in text_files:
    path = os.path.join(OUT, name)
    write_text(path, stamp_asset_urls(read_text(path)))

# 2) .js/.css: hash SAU khi đã gắn hash asset, rồi gắn ?v= vào thẻ src/href trong HTML
hashes = {n: content_hash(os.path.join(OUT, n)) for n in text_files if n.endswith((".js", ".css"))}

ref_re = re.compile(r'((?:src|href)=")([^"]+\.(?:js|css))(?:\?v=[^"]*)?(")')
stamped = [0]
for name in [n for n in text_files if n.endswith(".html")]:
    path = os.path.join(OUT, name)

    def bump(m):
        base = m.group(2).split("/")[-1]
        if base not in hashes:
            return m.group(0)
        stamped[0] += 1
        return f"{m.group(1)}{m.group(2)}?v={hashes[base]}{m.group(3)}"

    write_text(path, ref_re.sub(bump, read_text(path)))

total = 0
count = 0
for root, _dirs, files in os.walk(OUT):
    for f in files:
        total += os.path.getsize(os.path.join(root, f))
        count += 1

print(f"html/css/js: {len(html_js)}  assets: {len(copied)}  files: {count}  size: {total/1048576:.2f} MB")
print(f"?v=<hash>: {stamped[0]} tham chieu js/css + {asset_refs[0]} URL anh/video trong "
      f"{sum(1 for n in os.listdir(OUT) if n.endswith('.html'))} trang")
print(f"assets kept out (unreferenced): "
      f"{sum(1 for _r, _d, fs in os.walk(os.path.join(SRC, 'assets')) for _f in fs) - len(copied)}")

if missing:
    print(f"LOI: {len(missing)} asset duoc tham chieu nhung khong ton tai:", file=sys.stderr)
    for rel in missing:
        print("  " + rel, file=sys.stderr)
    sys.exit(1)

manifest = os.path.join(os.path.dirname(OUT), "sites.json").replace("\\", "/")
print(f"manifest: {manifest}")
