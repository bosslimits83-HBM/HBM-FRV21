"""Install the Forever 21 VIP card art + 3 banners from D:\\overstone\\ảnh.

The 13 source PNGs are the branded card designs (ROYAL, SUPREME, VIP 1-7) and
three photo banners. They are copied into assets/img/f21/ and wired into
index.html at the slots that already held artwork, so positions do not move:

  • Banner 1/2/3 <img>           -> f21/banner-1..3.png
  • membership card background   -> f21/vip-*.png (full-bleed cover)
  • the small duplicated crown badge is dropped (the new art already carries it)
"""
import os
import re
import shutil

SRC = r"D:\overstone\ảnh"
OUT = os.path.join("assets", "img", "f21")

ART = {
    "cda374b8-bc2f-47da-a09e-154eca5795d2.png": "vip-royal.png",     # ROYAL VIP
    "978fbf9f-9646-4f9d-8dfe-b71b7d63985a.png": "vip-supreme.png",   # SVIP / SUPREME
    "8fd58b0b-8e4b-4672-bf1c-fdc25edcb3e2.png": "vip-7.png",
    "46c00c6d-a27b-43a2-b816-e9984fb888a3.png": "vip-6.png",
    "dd45595f-33c4-424d-8967-3e89a0252125.png": "vip-5.png",
    "90d860e8-752c-424a-9318-644d3be8016f.png": "vip-4.png",
    "1e63b7f8-a4fc-4121-b062-3d12a1318b50.png": "vip-3.png",
    "f46f9b3f-2111-4b02-b583-c8ef7ab91921.png": "vip-2.png",
    "e9d46a94-454e-412f-adbf-9cde6f4a4912.png": "vip-1.png",
    "3cfc6082-551e-4da6-82c3-b50c9cddd635.png": "banner-1.png",
    "84fb35a2-c516-4850-80b2-5499969f0ce3.png": "banner-2.png",
    "9647e10b-4ba0-4874-9d75-f5d54728df9f.png": "banner-3.png",
}

SLOTS = {
    # tier card art: old hashed asset -> new branded art
    "assets/img/2c75229b9076.png": "assets/img/f21/vip-royal.png",
    "assets/img/9eb3a9f8d213.png": "assets/img/f21/vip-supreme.png",
    "assets/img/be131f0f9a9a.png": "assets/img/f21/vip-7.png",
    "assets/img/4f5af3bd5273.png": "assets/img/f21/vip-6.png",
    "assets/img/a76ddac163b1.png": "assets/img/f21/vip-5.png",
    "assets/img/fa14fe1d154d.png": "assets/img/f21/vip-4.png",
    "assets/img/78125876a1e9.png": "assets/img/f21/vip-3.png",
    "assets/img/0bbc3e477d4f.png": "assets/img/f21/vip-2.png",
    "assets/img/9f1df6546c9a.png": "assets/img/f21/vip-1.png",
    # home banners
    "assets/img/27047d940206.jpg": "assets/img/f21/banner-1.png",
    "assets/img/00616aabc1f2.jpg": "assets/img/f21/banner-2.png",
    "assets/img/21dfdfc05c15.jpg": "assets/img/f21/banner-3.png",
}

os.makedirs(OUT, exist_ok=True)
for src_name, dst_name in ART.items():
    shutil.copyfile(os.path.join(SRC, src_name), os.path.join(OUT, dst_name))

html = open("index.html", encoding="utf-8").read()
before = html

# 1. drop the duplicated small crown badge (new art carries the crown + tier number)
html = re.sub(
    r'<div class="relative z-10 mb-2">.*?Badge"[^>]*>\s*</div>\s*</div>\s*</div>',
    "", html, flags=re.S)

# 2. card art becomes a full-bleed cover layer
html = html.replace(
    '<div class="absolute right-4 top-1/2 -translate-y-1/2 opacity-60 pointer-events-none">',
    '<div class="absolute inset-0 pointer-events-none">')
html = html.replace(
    'class="w-36 h-36 object-contain brightness-125 contrast-110 rounded-2xl"',
    'class="w-full h-full object-cover"')

# 3. point every slot at the new art
for old, new in SLOTS.items():
    html = html.replace(old, new)

# 4. alt text follows the art
html = html.replace('alt="ROYAL VIP Background"', 'alt="ROYAL VIP card"')
html = html.replace('alt="SVIP Background"', 'alt="SVIP card"')
for n in range(1, 8):
    html = html.replace('alt="VIP %d Background"' % n, 'alt="VIP %d card"' % n)

open("index.html", "w", encoding="utf-8", newline="").write(html)
print("art files:", len(os.listdir(OUT)))
print("hashed refs left:", len(re.findall(r"assets/img/[0-9a-f]{12}\.png", html)))
print("banner refs:", html.count("banner-"))
print("vip refs:", html.count("f21/vip-"))
print("changed:", html != before)
