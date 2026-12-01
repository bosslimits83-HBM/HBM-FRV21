# -*- coding: utf-8 -*-
"""Verify the replica: routing, in-screen controls, button coverage, console errors."""
import json
import os

from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8793/"
OUT = os.path.dirname(os.path.abspath(__file__))
PAGES = ["index.html", "record.html", "orders.html", "help.html", "my.html", "address.html",
         "topup.html", "withdrawal.html", "history.html", "withdrawal-methods.html", "security.html",
         "login.html"]

ROUTES = {
    "Home": "index.html", "Record": "record.html", "Orders": "orders.html", "Help": "help.html",
    "My": "my.html", "Shipping Address": "address.html", "Top up": "topup.html",
    "Withdrawal": "withdrawal.html", "Deposit and Withdrawal Records": "history.html",
    "Withdrawal Methods": "withdrawal-methods.html", "Security Center": "security.html",
    "Logout": "login.html", "Login Now": "index.html", "Go to Withdrawal Methods": "withdrawal-methods.html",
}
CLICKS = [
    ("index.html", "Record", "record.html"), ("record.html", "Orders", "orders.html"),
    ("orders.html", "Help", "help.html"), ("help.html", "My", "my.html"),
    ("index.html", "Home", "index.html"), ("record.html", "Home", "index.html"),
    ("my.html", "Shipping Address", "address.html"), ("my.html", "Top up", "topup.html"),
    ("my.html", "Withdrawal", "withdrawal.html"), ("my.html", "Deposit and Withdrawal Records", "history.html"),
    ("my.html", "Withdrawal Methods", "withdrawal-methods.html"), ("my.html", "Security Center", "security.html"),
    ("my.html", "Logout", "login.html"), ("login.html", "Login Now", "index.html"),
    ("withdrawal.html", "Go to Withdrawal Methods", "withdrawal-methods.html"),
    ("address.html", "back", "my.html"),
]
NO_NAV = [  # in-screen controls that must stay on the page
    ("record.html", "Shipped"), ("history.html", "Deposit"), ("withdrawal.html", "Bank Card"),
    ("withdrawal-methods.html", "USDT Wallets"), ("topup.html", "$50"), ("orders.html", "Load More"),
    ("help.html", "Track my order"),
]

CLICK_JS = """(label) => {
  const norm = t => (t || '').replace(/\\s+/g, ' ').trim();
  const el = [...document.querySelectorAll('button,a')].find(b => {
    const text = norm(b.textContent).replace(/^[^\\p{L}\\p{N}$]+/u, '');
    const title = norm(b.getAttribute('title') || b.getAttribute('aria-label') || '');
    return text === label || title === label;
  });
  if (!el) return false;
  el.click();
  return true;
}"""

report = {"pages": {}, "clickTests": [], "inScreenControls": [], "consoleErrors": {}}

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    ctx = browser.new_context(viewport={"width": 430, "height": 900}, device_scale_factor=1)
    page = ctx.new_page()
    errors = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("requestfailed", lambda r: errors.append("REQFAIL " + r.url[-40:]))

    for name in PAGES:
        errors.clear()
        page.goto(BASE + name, wait_until="load")
        page.wait_for_timeout(450)
        buttons = page.evaluate("""() => [...document.querySelectorAll('button,a')].map(b => {
            const r = b.getBoundingClientRect();
            return { label: b.textContent.replace(/\\s+/g,' ').trim().slice(0,40),
                     title: b.getAttribute('title') || '', back: !!b.querySelector('svg.lucide-arrow-left'),
                     bank: b.classList.contains('bank-row'),
                     w: Math.round(r.width), h: Math.round(r.height) };
        })""")
        known = set(ROUTES) | {"Register", "Forgot password?", "Add New Address", "Add New Card",
                              "Change Password", "Submit Request", "Load More", "Withdraw",
                              "Submit Withdrawal", "EN", "English", "Tiếng Việt", "Purchase Order",
                              "Pending", "Processing", "Shipped", "Delivered", "Cancelled",
                              "USDT Wallet", "Bank Card", "Bank Cards", "USDT Wallets", "All",
                              "Deposit", "Purchase Order"}
        unhandled = sorted({b["label"] or b["title"] for b in buttons
                            if (b["label"] or b["title"]) and (b["label"] not in known and b["title"] not in known)
                            and not b["back"] and not b["bank"] and not (b["label"] or "").startswith(("📦", "💳", "🔄", "📞", "$"))})
        report["pages"][name] = {
            "buttons": len(buttons),
            "unhandled": unhandled,
            "scrollWidth": page.evaluate("document.documentElement.scrollWidth"),
            "title": page.title(),
        }
        report["consoleErrors"][name] = errors[:4]
        os.makedirs(os.path.join(OUT, "shots"), exist_ok=True)
        page.screenshot(path=os.path.join(OUT, "shots", name.replace(".html", "") + ".png"), full_page=True)

    for start, label, expect in CLICKS:
        page.goto(BASE + start, wait_until="load")
        page.wait_for_timeout(320)
        if label == "back":
            clicked = page.evaluate("""() => { const b=[...document.querySelectorAll('button')]
                .find(x=>x.querySelector('svg.lucide-arrow-left')); if(!b) return false; b.click(); return true; }""")
        else:
            clicked = page.evaluate(CLICK_JS, label)
        if not clicked:
            report["clickTests"].append({"from": start, "button": label, "result": "BUTTON NOT FOUND"})
            continue
        page.wait_for_timeout(700)
        got = page.url.rsplit("/", 1)[-1]
        report["clickTests"].append({"from": start, "button": label,
                                     "result": "PASS" if got == expect else "WRONG -> " + got})

    for start, label in NO_NAV:
        page.goto(BASE + start, wait_until="load")
        page.wait_for_timeout(300)
        clicked = page.evaluate(CLICK_JS, label)
        page.wait_for_timeout(600)
        got = page.url.rsplit("/", 1)[-1]
        report["inScreenControls"].append({"page": start, "control": label,
                                           "stayed": got == start, "url": got, "clicked": clicked})

    browser.close()

passed = sum(1 for c in report["clickTests"] if c["result"] == "PASS")
stayed = sum(1 for c in report["inScreenControls"] if c["stayed"])
report["summary"] = {
    "routingClicks": f"{passed}/{len(report['clickTests'])}",
    "inScreenStayPut": f"{stayed}/{len(report['inScreenControls'])}",
    "unhandledButtons": {k: v["unhandled"] for k, v in report["pages"].items() if v["unhandled"]},
    "consoleErrors": {k: v for k, v in report["consoleErrors"].items() if v},
}
print(json.dumps(report["summary"], indent=1, ensure_ascii=False))
for c in report["clickTests"]:
    print(("  OK  " if c["result"] == "PASS" else "  FAIL"), c["from"], "->", c["button"], "|", c["result"])
for c in report["inScreenControls"]:
    print(("  OK  " if c["stayed"] else "  FAIL"), c["page"], "control", c["control"], "->", c["url"])
with open(os.path.join(OUT, "verify.json"), "w", encoding="utf-8") as f:
    json.dump(report, f, indent=1, ensure_ascii=False)
