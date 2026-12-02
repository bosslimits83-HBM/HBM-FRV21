"""Build the upload folder for Freebuff Sites: only files the pages actually reference.

Exits non-zero when a referenced asset is missing, so a broken link can never be
deployed silently. Run through deploy/publish.sh; paths resolve from this file.
"""
import os, re, shutil, sys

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

total = 0
count = 0
for root, _dirs, files in os.walk(OUT):
    for f in files:
        total += os.path.getsize(os.path.join(root, f))
        count += 1

print(f"html/css/js: {len(html_js)}  assets: {len(copied)}  files: {count}  size: {total/1048576:.2f} MB")
print(f"assets kept out (unreferenced): "
      f"{sum(1 for _r, _d, fs in os.walk(os.path.join(SRC, 'assets')) for _f in fs) - len(copied)}")

if missing:
    print(f"LOI: {len(missing)} asset duoc tham chieu nhung khong ton tai:", file=sys.stderr)
    for rel in missing:
        print("  " + rel, file=sys.stderr)
    sys.exit(1)

manifest = os.path.join(os.path.dirname(OUT), "sites.json").replace("\\", "/")
print(f"manifest: {manifest}")
