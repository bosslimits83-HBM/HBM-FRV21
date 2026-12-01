# -*- coding: utf-8 -*-
"""Add the deposit bank picker (bottom sheet) to topup.html — idempotent.

    python tools/add_banks.py
"""
import html
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PAGE = os.path.join(ROOT, "topup.html")
CSS = os.path.join(ROOT, "styles.css")

START = "<!-- bank-picker:start -->"
END = "<!-- bank-picker:end -->"

CSS_MARK = "/* ---------- replica addition: deposit bank picker ---------- */"
CSS_BLOCK = """/* ---------- replica addition: deposit bank picker ---------- */
.bank-backdrop{position:fixed;inset:0;background:rgba(17,24,39,.45);z-index:55}
.bank-panel{position:fixed;left:50%;transform:translateX(-50%);bottom:0;width:100%;max-width:28rem;background:#fff;
  border-radius:1.5rem 1.5rem 0 0;box-shadow:0 -12px 30px rgba(0,0,0,.18);z-index:60;overflow:hidden;
  padding-bottom:env(safe-area-inset-bottom,0)}
.bank-handle{width:2.5rem;height:.25rem;border-radius:9999px;background:#e5e7eb;margin:.625rem auto .25rem}
.bank-head{display:flex;align-items:center;justify-content:space-between;padding:.25rem 1rem .75rem}
.bank-head strong{font-size:1rem;line-height:1.5rem;color:#111827}
.bank-close{width:2rem;height:2rem;display:grid;place-items:center;color:#6b7280;border-radius:9999px}
.bank-close:hover{background:#f3f4f6}
.bank-search-wrap{padding:0 .75rem .75rem;border-bottom:1px solid #f3f4f6}
.bank-search{width:100%;padding:.625rem .75rem;background:#f9fafb;border:1px solid #e5e7eb;border-radius:.75rem;
  font-size:.875rem;line-height:1.25rem;color:#374151;outline:none}
.bank-search:focus{border-color:#3b82f6;box-shadow:0 0 0 2px rgba(59,130,246,.2)}
.bank-list{max-height:min(60vh,22rem);overflow-y:auto;-webkit-overflow-scrolling:touch}
.bank-row{width:100%;display:flex;align-items:center;justify-content:space-between;gap:.75rem;padding:.875rem 1rem;
  font-size:.875rem;line-height:1.25rem;color:#374151;text-align:left;background:#fff;border-bottom:1px solid #f9fafb}
.bank-row:hover{background:#f9fafb}
.bank-row[aria-selected="true"]{color:#2563eb;background:#eff6ff;font-weight:500}
.bank-check{width:1rem;height:1rem;flex:0 0 auto;opacity:0}
.bank-row[aria-selected="true"] .bank-check{opacity:1}
.bank-empty{padding:1rem;font-size:.875rem;color:#9ca3af;text-align:center}
#bank-select:focus-visible{outline:2px solid #3b82f6;outline-offset:2px}
"""

CHEVRON = ('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" '
           'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" '
           'class="lucide lucide-chevron-down w-4 h-4"><path d="m6 9 6 6 6-6"></path></svg>')
CHECK = ('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" '
         'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" '
         'class="lucide lucide-check bank-check"><path d="M20 6 9 17l-5-5"></path></svg>')
X = ('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" '
     'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" '
     'class="lucide lucide-x w-5 h-5"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>')


def block(banks):
    rows = "\n".join(
        '      <button type="button" class="bank-row" role="option" aria-selected="false" data-bank="{n}">'
        "<span>{n}</span>{c}</button>".format(n=html.escape(b, quote=True), c=CHECK)
        for b in banks
    )
    return (
        START + "\n"
        '<div class="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 mb-5" id="bank-card">\n'
        '  <span class="block text-sm text-gray-700 mb-3">Select Bank</span>\n'
        '  <button type="button" id="bank-select" aria-haspopup="dialog" aria-expanded="false"\n'
        '    class="w-full px-4 py-4 bg-gray-50 border border-gray-200 rounded-2xl text-sm text-gray-500 '
        'flex items-center justify-between">\n'
        '    <span id="bank-selected">Choose your bank</span>' + CHEVRON + "\n"
        "  </button>\n"
        '  <p class="text-xs text-gray-400 mt-2">Ngân hàng dùng để chuyển khoản khi nạp tiền.</p>\n'
        "</div>\n"
        '<div id="bank-backdrop" class="bank-backdrop hidden"></div>\n'
        '<div id="bank-panel" class="bank-panel hidden" role="dialog" aria-modal="true" aria-label="Select Bank">\n'
        '  <div class="bank-handle"></div>\n'
        '  <div class="bank-head"><strong>Select Bank</strong>\n'
        '    <button type="button" class="bank-close" id="bank-close" aria-label="Close bank list">' + X + "</button>\n"
        "  </div>\n"
        '  <div class="bank-search-wrap">\n'
        '    <input id="bank-search" class="bank-search" type="text" placeholder="Search bank" '
        'autocomplete="off" aria-label="Search bank">\n'
        "  </div>\n"
        '  <div id="bank-list" class="bank-list">\n'
        + rows + "\n"
        '    <p class="bank-empty hidden" id="bank-empty">No bank found</p>\n'
        "  </div>\n"
        "</div>\n"
        + END + "\n"
    )


def remove_old(page):
    """Drop a previously inserted block (marked or unmarked)."""
    if START in page:
        return re.sub(re.escape(START) + r".*?" + re.escape(END) + r"\n?", "", page, flags=re.S)
    idx = page.find('id="bank-card"')
    if idx < 0:
        return page
    start = page.rfind("<div", 0, idx)
    depth, i = 1, page.find(">", idx) + 1
    for m in re.finditer(r"<div\b|</div>", page[i:]):
        depth += -1 if m.group(0) == "</div>" else 1
        if depth == 0:
            end = i + m.end()
            break
    return page[:start] + page[end:]


def main():
    banks = json.load(open(os.path.join(HERE, "banks.json"), encoding="utf-8"))
    page = remove_old(open(PAGE, encoding="utf-8").read())

    anchor = '<button class="w-full bg-blue-600 text-white py-4 rounded-2xl shadow-lg hover:shadow-xl'
    idx = page.find(anchor)
    if idx < 0:
        raise SystemExit("submit button not found in topup.html")
    page = page[:idx] + block(banks) + page[idx:]
    open(PAGE, "w", encoding="utf-8").write(page)
    print("bank picker written with", len(banks), "banks")

    css = open(CSS, encoding="utf-8").read()
    if CSS_MARK in css:
        css = css[:css.index(CSS_MARK)].rstrip("\n") + "\n"
    open(CSS, "w", encoding="utf-8").write(css + "\n" + CSS_BLOCK)
    print("bank picker styles written")


if __name__ == "__main__":
    main()
