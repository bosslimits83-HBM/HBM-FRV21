/* Offline replica of the Forever 21 reference app — routing + screen interactions.
   Every button routes to the screen it opens in the reference app. */
(function () {
  "use strict";

  var SCREEN = document.body.getAttribute("data-screen") || "";

  /* button label -> screen file (matches the reference app's routes) */
  var ROUTES = {
    "Home": "index.html",
    "Record": "record.html",
    "Orders": "orders.html",
    "Help": "help.html",
    "My": "my.html",
    "Customer Support": "help.html",
    "Shipping Address": "address.html",
    /* nút Nạp tiền / Rút tiền mở khung chat chăm sóc khách hàng, soạn sẵn nội dung */
    "Top up": "help.html?draft=topup",
    "Withdrawal": "help.html?draft=withdraw",
    "Deposit and Withdrawal Records": "history.html",
    "Withdrawal Methods": "withdrawal-methods.html",
    "Security Center": "security.html",
    "Logout": "login.html",
    "Login Now": "index.html",
    "Go to Withdrawal Methods": "withdrawal-methods.html"
  };



  function norm(t) {
    return (t || "").replace(/\s+/g, " ").trim();
  }

  /* icon-only buttons label themselves with title/aria-label; inline arrows are stripped */
  function labelOf(el) {
    /* bản tiếng Việt giữ nhãn gốc trong data-en để điều hướng vẫn đúng */
    var text = norm(el.getAttribute("data-en") || el.textContent);
    if (!text) text = norm(el.getAttribute("title") || el.getAttribute("aria-label") || "");
    if (ROUTES[text]) return text;
    var stripped = norm(text.replace(/^[^\p{L}\p{N}$]+/u, ""));
    return stripped || text;
  }

  var ACTIVE_TOKENS = ["bg-blue-600", "text-white", "shadow-md", "border-blue-600", "bg-blue-50", "text-blue-600"];

  var toastEl = null, toastTimer = null;
  function toast(message) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className =
        "fixed left-1/2 -translate-x-1/2 top-4 z-[999] bg-gray-900 text-white text-sm px-4 py-2.5 rounded-xl shadow-lg transition-opacity duration-200";
      toastEl.style.opacity = "0";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = message;
    toastEl.style.opacity = "1";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.style.opacity = "0"; }, 2200);
  }

  /* ---------- language menu (EN) ---------- */
  var langMenu = null;
  function closeLang() {
    if (langMenu) { langMenu.remove(); langMenu = null; }
  }
  function currentLang() {
    try { return localStorage.getItem("f21.v1.lang") === "vi" ? "vi" : "en"; }
    catch (err) { return "en"; }
  }
  function langRow(code, label) {
    var active = currentLang() === code;
    return '<button data-lang="' + code + '" class="w-full px-4 py-3 text-left transition-colors flex items-center justify-between ' +
      (active ? "bg-amber-50 text-[#8a6a28]" : "hover:bg-gray-50 text-gray-700") + '">' +
      '<span class="text-sm font-medium">' + label + "</span>" +
      (active ? '<div class="w-2 h-2 bg-[#c9a961] rounded-full"></div>' : "") + "</button>";
  }
  function openLang(host) {
    closeLang();
    langMenu = document.createElement("div");
    langMenu.innerHTML =
      '<div class="fixed inset-0 z-40" data-close="1"></div>' +
      '<div class="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden z-50">' +
        langRow("en", "English") + langRow("vi", "Tiếng Việt") +
      "</div>";
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    host.appendChild(langMenu);
  }

  /* ---------- record status chips ---------- */
  function selectChip(chip) {
    var group = chip.parentElement;
    Array.prototype.forEach.call(group.children, function (btn) {
      btn.className = "flex-1 py-4 text-sm relative transition-colors text-center text-gray-400";
      var span = btn.firstElementChild;
      if (span) span.innerHTML = norm(span.textContent);
    });
    chip.className = "flex-1 py-4 text-sm relative transition-colors text-center text-blue-600 font-medium";
    var label = norm(chip.textContent);
    chip.innerHTML = '<span class="relative inline-block">' + label +
      '<div class="absolute -bottom-4 left-0 right-0 h-0.5 bg-blue-600"></div></span>';
  }

  /* ---------- withdrawal tabs ---------- */
  function selectWithdrawalTab(btn) {
    var group = btn.parentElement;
    Array.prototype.forEach.call(group.querySelectorAll("button"), function (b) {
      b.className = b.className
        .replace("text-white", "text-gray-500")
        .replace("bg-blue-600", "bg-gray-100");
      if (b === btn) {
        b.className = b.className
          .replace("text-gray-500", "text-white")
          .replace("bg-gray-100", "bg-blue-600");
      }
    });
  }

  /* ---------- help chat ---------- */
  /* ---------- deposit bank picker (topup screen) ---------- */
  function closeBanks() {
    var panel = document.getElementById("bank-panel");
    var backdrop = document.getElementById("bank-backdrop");
    var trigger = document.getElementById("bank-select");
    if (panel) panel.classList.add("hidden");
    if (backdrop) backdrop.classList.add("hidden");
    if (trigger) trigger.setAttribute("aria-expanded", "false");
  }

  function openBanks() {
    var panel = document.getElementById("bank-panel");
    var backdrop = document.getElementById("bank-backdrop");
    var trigger = document.getElementById("bank-select");
    if (!panel) return;
    panel.classList.remove("hidden");
    if (backdrop) backdrop.classList.remove("hidden");
    if (trigger) trigger.setAttribute("aria-expanded", "true");
    var search = document.getElementById("bank-search");
    if (search) search.focus();
  }

  function initBankPicker() {
    var search = document.getElementById("bank-search");
    if (!search) return;
    search.addEventListener("input", function () {
      var q = search.value.trim().toLowerCase();
      var shown = 0;
      Array.prototype.forEach.call(document.querySelectorAll(".bank-row"), function (row) {
        var hit = !q || row.textContent.toLowerCase().indexOf(q) >= 0;
        row.classList.toggle("hidden", !hit);
        if (hit) shown++;
      });
      var empty = document.getElementById("bank-empty");
      if (empty) empty.classList.toggle("hidden", shown > 0);
    });
  }

  /* ---------- click routing ---------- */
  document.addEventListener("click", function (e) {
    /* the sheet backdrop and close control are not buttons */
    if (e.target.id === "bank-backdrop" || (e.target.closest && e.target.closest("#bank-close"))) {
      closeBanks();
      return;
    }

    var el = e.target.closest("button, a");
    if (!el) return;

    /* deposit bank picker (bottom sheet) */
    if (el.id === "bank-select") {
      var sheet = document.getElementById("bank-panel");
      if (sheet && !sheet.classList.contains("hidden")) closeBanks(); else openBanks();
      return;
    }
    if (el.id === "bank-close") { closeBanks(); return; }
    if (el.classList.contains("bank-row")) {
      e.preventDefault();
      Array.prototype.forEach.call(document.querySelectorAll(".bank-row"), function (row) {
        row.setAttribute("aria-selected", row === el ? "true" : "false");
      });
      document.getElementById("bank-selected").textContent = el.getAttribute("data-bank");
      var trigger = document.getElementById("bank-select");
      if (trigger) { trigger.classList.remove("text-gray-500"); trigger.classList.add("text-gray-700"); }
      var search = document.getElementById("bank-search");
      if (search) { search.value = ""; search.dispatchEvent(new Event("input")); }
      closeBanks();
      return;
    }

    if (el.closest("[data-close]")) { closeLang(); return; }

    /* language dropdown */
    var pick = el.getAttribute && el.getAttribute("data-lang");
    if (pick) {
      try { localStorage.setItem("f21.v1.lang", pick === "vi" ? "vi" : "en"); } catch (err) {}
      closeLang();
      toast(pick === "vi" ? "Ngôn ngữ: Tiếng Việt" : "Language: English");
      /* trang chủ mở mặc định tiếng Anh: bấm VI chỉ đổi cho lượt xem này (?lang=vi),
         tải lại trang chủ là về tiếng Anh; các trang khác vẫn nhớ lựa chọn */
      var next = SCREEN === "home" && pick === "vi" ? "index.html?lang=vi" : location.href;
      setTimeout(function () { location.replace(next); }, 350);
      return;
    }
    if (/^(EN|VI)$/.test(norm(el.textContent))) { openLang(el.parentElement); return; }
    if (norm(el.textContent) === "English" || norm(el.textContent) === "Tiếng Việt") { closeLang(); return; }

    /* sub-page back arrow */
    if (el.tagName === "BUTTON" && el.querySelector("svg.lucide-arrow-left")) {
      if (history.length > 1) history.back(); else location.href = "my.html";
      return;
    }

    var label = labelOf(el);

    /* status chips */
    if (SCREEN === "record" && /^(Pending|Processing|Shipped|Delivered|Cancelled)$/.test(label)) {
      selectChip(el); return;
    }

    /* withdrawal tabs */
    if (SCREEN === "withdrawal" && /^(USDT Wallet|Bank Card)$/.test(label) && el.parentElement.querySelectorAll("button").length >= 2) {
      selectWithdrawalTab(el); return;
    }

    /* segmented tabs (transaction filters, withdrawal methods) */
    if (((SCREEN === "history" && /^(All|Deposit|Withdrawal)$/.test(label)) ||
         /^(Bank Cards|USDT Wallets)$/.test(label)) && el.parentElement) {
      var siblings = el.parentElement.querySelectorAll("button");
      if (siblings.length >= 2) {
        Array.prototype.forEach.call(siblings, function (b) {
          ACTIVE_TOKENS.forEach(function (t) { b.classList.remove(t); });
          b.classList.add("text-gray-600");
        });
        ACTIVE_TOKENS.forEach(function (t) { el.classList.remove(t); });
        el.classList.remove("text-gray-600");
        el.classList.add("bg-blue-600", "text-white", "shadow-md");
        return;
      }
    }

    /* top up quick amounts */
    if (SCREEN === "topup" && /^\$[\d,]+$/.test(label)) {
      Array.prototype.forEach.call(el.parentElement.children, function (b) {
        b.className = b.className.replace(/border-blue-600|bg-blue-50|text-blue-600/g, "");
      });
      el.className += " border-blue-600 bg-blue-50 text-blue-600";
      var amount = document.querySelector('#root input[type="number"], #root input[type="text"]');
      if (amount) amount.value = label.replace(/[^0-9]/g, "");
      return;
    }

    /* password reveal on the login screen */
    if (SCREEN === "login" && el.querySelector("svg") && el.className.indexOf("absolute") >= 0) {
      var pwd = document.querySelector('#root input[type="password"], #root input[type="text"][placeholder*="password"]');
      if (pwd) pwd.type = pwd.type === "password" ? "text" : "password";
      return;
    }

    /* everything else: route to the matching screen */
    if (ROUTES[label]) {
      e.preventDefault();
      if (ROUTES[label]) location.href = ROUTES[label];
      return;
    }


    /* notification bell */
    if (el.querySelector("svg.lucide-bell")) { toast("No new notifications."); return; }
  });

  initBankPicker();

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { closeLang(); closeBanks(); }
  });
})();
