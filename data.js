/* Forever 21 — hành vi thật cho từng trang (dùng window.F21 trong store.js).
   Mọi thao tác đều ghi dữ liệu thật và còn lại sau khi tải lại trang: đăng ký/đăng nhập, địa chỉ, nạp,
   rút, lịch sử, đổi mật khẩu, thẻ rút. */
(function () {
  "use strict";

  var F = window.F21;
  if (!F) return;

  var screen = document.body.getAttribute("data-screen") || "";

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function norm(el) { return (el && el.textContent || "").replace(/\s+/g, " ").trim(); }
  function byText(sel, label) {
    return $$(sel).filter(function (el) {
      /* trang tiếng Việt: đối chiếu nhãn gốc lưu trong data-en */
      return norm(el) === label || norm(el.getAttribute("data-en") || "") === label;
    })[0] || null;
  }
  function esc(str) {
    return String(str == null ? "" : str).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function dateLabel(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return "";
    return d.toLocaleString("en-GB", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  }

  /* ---------------- toast ---------------- */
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
    toastTimer = setTimeout(function () { toastEl.style.opacity = "0"; }, 2600);
  }

  /* ---------------- thanh "khách" cho trang cần đăng nhập ---------------- */
  var GUARDED = {
    my: "My", address: "Shipping Address", topup: "Top Up", withdrawal: "Withdrawal",
    history: "Records", security: "Security Center", "withdrawal-methods": "Withdrawal Methods"
  };
  var user = F.currentUser();

  /* tài khoản bị đóng băng từ trang quản trị: chặn ngay trên mọi trang khách */
  if (user && user.frozen) {
    F.logout();
    location.replace("login.html?locked=1");
    return;
  }

  if (GUARDED[screen] && !user) {
    var bar = document.createElement("div");
    bar.className = "bg-[#faf4e7] border-b border-[#eadfc8] text-[12px] text-[#6b6047] px-6 py-2 flex items-center gap-2 justify-center";
    bar.innerHTML = 'You are browsing as a guest. <a href="login.html" class="text-[#8a6a28] underline">Sign in</a>' +
      ' <span class="opacity-40">·</span> <a href="login.html?mode=register" class="text-[#8a6a28] underline">Create account</a>';
    document.body.insertBefore(bar, document.body.firstChild);
  }

  /* ---------------- đăng nhập / đăng ký / quên mật khẩu ---------------- */
  function initAuth() {
    var phone = $('input[type="tel"]');
    var password = $('input[type="password"]');
    var loginBtn = byText("button", "Login Now");
    var registerBtn = byText("button", "Register");
    var forgotBtn = byText("button", "Forgot password?");
    if (!phone || !password || !loginBtn) return;

    var error = document.createElement("p");
    error.className = "hidden mb-4 text-xs text-red-600";
    error.setAttribute("role", "alert");
    loginBtn.parentNode.insertBefore(error, loginBtn);

    function fail(message) {
      error.textContent = message;
      error.classList.remove("hidden");
    }
    function clear() { error.textContent = ""; error.classList.add("hidden"); }

    if (/[?&]locked=1/.test(location.search)) {
      fail("This account is temporarily locked. Please contact support.");
    }

    loginBtn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      clear();
      var result = F.login(phone.value, password.value);
      if (result.error) { fail(result.error); return; }
      var next = new URLSearchParams(location.search).get("next");
      location.href = next || "my.html";
    });

    password.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); loginBtn.click(); }
    });

    forgotBtn && forgotBtn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      clear();
      if (!F.findAccount(phone.value)) { fail("No account found for this phone number."); return; }
      var result = F.setPassword(phone.value, password.value);
      if (result.error) { fail(result.error); return; }
      toast("Password updated — sign in with the new password.");
    });

    /* form đăng ký (modal) */
    var modal = document.createElement("div");
    modal.id = "register-modal";
    modal.className = "hidden fixed inset-0 z-[60] flex items-center justify-center p-4";
    modal.innerHTML =
      '<div class="absolute inset-0 bg-black/55" data-reg-close></div>' +
      '<form class="pst-reg" aria-label="Create account">' +
        '<img class="pst-hero" src="assets/img/f21/poster-hero.jpg" alt="Forever 21 streetwear collection" width="1280" height="519">' +
        '<h2 class="pst-h">Create account</h2>' +
        '<label class="pst-field"><span class="pst-label">Full Name</span>' +
          '<input name="name" type="text" placeholder="Full Name" class="pst-input" autocomplete="name"></label>' +
        '<label class="pst-field"><span class="pst-label">Phone Number</span>' +
          '<input name="phone" type="tel" inputmode="tel" placeholder="Phone Number" class="pst-input" autocomplete="tel"></label>' +
        '<label class="pst-field"><span class="pst-label">Password</span>' +
          '<input name="password" type="password" placeholder="At least 6 characters" class="pst-input" autocomplete="new-password"></label>' +
        '<label class="pst-field"><span class="pst-label">Referral code <span class="pst-opt">(optional)</span></span>' +
          '<input name="ref" type="text" inputmode="numeric" placeholder="Code from your branch" class="pst-input pst-input--code"></label>' +
        '<p class="hidden mt-3 text-xs text-red-600" role="alert"></p>' +
        '<div class="pst-row">' +
          '<button type="button" data-reg-close class="pst-btn pst-btn--ghost">Cancel</button>' +
          '<button type="submit" class="pst-btn">Create account</button>' +
        "</div>" +
      "</form>";
    document.body.appendChild(modal);

    var regError = $("p", modal);
    function openModal() {
      var refInput = $('[name="ref"]', modal);
      var preset = new URLSearchParams(location.search).get("ref");
      if (refInput && preset && !refInput.value) refInput.value = preset.toUpperCase();
      modal.classList.remove("hidden");
      $('[name="name"]', modal).focus();
    }
    function closeModal() { modal.classList.add("hidden"); regError.classList.add("hidden"); }

    registerBtn && registerBtn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      openModal();
    });

    $$("[data-reg-close]", modal).forEach(function (el) { el.addEventListener("click", closeModal); });

    $("form", modal).addEventListener("submit", function (e) {
      e.preventDefault();
      var refEl = $('[name="ref"]', modal);
      var result = F.register($('[name="name"]', modal).value, $('[name="phone"]', modal).value, $('[name="password"]', modal).value, refEl ? refEl.value : "");
      if (result.error) { regError.textContent = result.error; regError.classList.remove("hidden"); return; }
      location.href = "my.html";
    });

    if (new URLSearchParams(location.search).get("mode") === "register") openModal();
  }

  /* ---------------- hồ sơ (My) ---------------- */
  function initProfile() {
    var who = F.currentUser();

    /* thẻ hồ sơ: lấy đúng tài khoản đang đăng nhập, khách thì để trống trung tính */
    var nameEl = $("#profile-name");
    var phoneEl = $("#profile-phone");
    var idEl = $("#profile-id");
    if (nameEl) nameEl.textContent = who ? who.name : "Guest";
    if (phoneEl) phoneEl.textContent = who ? who.phone : "Not signed in";
    if (idEl) idEl.textContent = who ? who.id : "—";

    var logout = $('button[title="Logout"]');
    if (logout) {
      logout.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        F.logout();
        location.href = "login.html";
      });
    }
  }

  /* ---------------- địa chỉ giao hàng ---------------- */
  function initAddress() {
    var form = $("#address-form");
    if (!form) return;

    var empty = $("#address-empty");
    var list = $("#address-list");
    var error = $("#address-error");
    var nameInput = form.querySelector('[name="fullName"]');
    var phoneInput = form.querySelector('[name="phone"]');
    var addressInput = form.querySelector('[name="address"]');
    var heading = form.querySelector("h2");
    var submit = form.querySelector('button[type="submit"]');
    var editingId = null;

    function showError(message, field) {
      error.textContent = message;
      error.classList.remove("hidden");
      if (field) field.focus();
    }
    function clearError() { error.textContent = ""; error.classList.add("hidden"); }

    function refreshEmpty() {
      if (!empty) return;
      var hasRows = list && list.children.length > 0;
      empty.classList.toggle("hidden", hasRows || !form.classList.contains("hidden"));
    }

    function render() {
      if (!list) return;
      var rows = F.addresses();
      list.innerHTML = rows.map(function (a) {
        return '<div class="bg-white rounded-2xl p-4 shadow-sm border border-gray-100" data-address="' + a.id + '">' +
          '<div class="flex items-start justify-between gap-3">' +
            '<div class="min-w-0">' +
              '<p class="text-gray-900 font-medium truncate">' + esc(a.name) + "</p>" +
              '<p class="text-sm text-gray-500 mt-1">' + esc(a.phone) + "</p>" +
              '<p class="text-sm text-gray-700 mt-2 whitespace-pre-line">' + esc(a.address) + "</p>" +
            "</div>" +
            (a.isDefault ? '<span class="shrink-0 text-[10px] uppercase tracking-wider px-2 py-1 rounded-full bg-blue-50 text-blue-600">Default</span>' : "") +
          "</div>" +
          '<div class="flex items-center gap-2 mt-3 pt-3 border-t border-gray-100">' +
            (a.isDefault ? "" : '<button data-act="default" class="text-xs px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600">Set default</button>') +
            '<button data-act="edit" class="text-xs px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600">Edit</button>' +
            '<button data-act="delete" class="text-xs px-3 py-1.5 rounded-lg border border-gray-200 text-red-600 ml-auto">Delete</button>' +
          "</div>" +
        "</div>";
      }).join("");
      refreshEmpty();
    }

    function openForm(address) {
      editingId = address ? address.id : null;
      heading.textContent = address ? "Edit Address" : "Add New Address";
      submit.textContent = address ? "Save changes" : "Save";
      nameInput.value = address ? address.name : "";
      phoneInput.value = address ? address.phone : "";
      addressInput.value = address ? address.address : "";
      clearError();
      form.classList.remove("hidden");
      if (empty) empty.classList.add("hidden");
      nameInput.focus();
    }

    function closeForm() {
      editingId = null;
      heading.textContent = "Add New Address";
      submit.textContent = "Save";
      form.classList.add("hidden");
      form.reset();
      clearError();
      refreshEmpty();
    }

    var addButton = $("#address-add-top");
    if (addButton) {
      addButton.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (form.classList.contains("hidden")) openForm(null); else closeForm();
      });
    }

    var cancel = $("#address-cancel");
    if (cancel) {
      cancel.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        closeForm();
      });
    }

    phoneInput.addEventListener("input", function () {
      var cleaned = this.value.replace(/[^\d+\s-]/g, "");
      if (cleaned !== this.value) this.value = cleaned;
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = nameInput.value.trim();
      var phone = phoneInput.value.trim();
      var address = addressInput.value.trim();

      if (name.length < 2) { showError("Please enter your full name.", nameInput); return; }
      if (phone.replace(/\D/g, "").length < 8) { showError("Please enter a valid phone number.", phoneInput); return; }
      if (address.length < 5) { showError("Please enter your full address.", addressInput); return; }

      if (editingId) {
        F.updateAddress(editingId, { name: name, phone: phone, address: address });
        toast("Address updated.");
      } else {
        F.addAddress({ name: name, phone: phone, address: address });
        toast("Address saved.");
      }
      closeForm();
      render();
    });

    if (list) {
      list.addEventListener("click", function (e) {
        var btn = e.target.closest("button[data-act]");
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        var id = btn.closest("[data-address]").getAttribute("data-address");
        var row = F.addresses().filter(function (a) { return a.id === id; })[0];
        if (!row) return;

        var act = btn.getAttribute("data-act");
        if (act === "default") { F.setDefaultAddress(id); render(); toast("Default address updated."); }
        if (act === "edit") openForm(row);
        if (act === "delete") {
          if (window.confirm("Delete this address?")) { F.removeAddress(id); render(); toast("Address deleted."); }
        }
      });
    }

    render();
  }

  /* ---------------- nạp tiền ---------------- */
  function initTopup() {
    var submit = byText("button", "Submit Request");
    var amountInput = $('input[type="number"]');
    if (!submit || !amountInput) return;

    submit.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      var amount = Number(amountInput.value);
      var chosen = $("#bank-selected");
      var bank = chosen ? chosen.textContent.trim() : "";
      if (!bank || /Choose your bank/i.test(bank)) { toast("Please select a bank first."); return; }
      if (!(amount > 0)) { toast("Enter a valid amount."); return; }

      var record = F.addRequest("topup", { amount: amount, bank: bank, method: bank });
      toast("Top-up request " + F.money(amount) + " via " + bank + " submitted.");
      amountInput.value = "";
      if (chosen) chosen.textContent = "Choose your bank";
      /* gửi yêu cầu xong thì mở thẳng khung chat chăm sóc khách hàng để xác nhận */
      location.href = "help.html?topup=" + encodeURIComponent(record.id) +
        "&amount=" + encodeURIComponent(amount) +
        "&bank=" + encodeURIComponent(bank);
    });
  }

  /* ---------------- rút tiền ---------------- */
  function initWithdraw() {
    var submit = byText("button", "Submit Withdrawal");
    var amountInput = $('input[type="number"]');
    var pwdInput = $('input[type="password"]');
    if (!submit || !amountInput) return;

    function refreshState() {
      var ready = Number(amountInput.value) > 0 && (!pwdInput || pwdInput.value.length >= 4);
      submit.disabled = !ready;
      submit.classList.toggle("bg-gray-300", !ready);
      submit.classList.toggle("text-gray-500", !ready);
      submit.classList.toggle("cursor-not-allowed", !ready);
      submit.classList.toggle("bg-blue-600", ready);
      submit.classList.toggle("text-white", ready);
    }

    amountInput.addEventListener("input", refreshState);
    if (pwdInput) pwdInput.addEventListener("input", refreshState);
    refreshState();

    submit.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (submit.disabled) return;

      var methodBtn = $$("button").filter(function (b) { return /^(USDT Wallet|Bank Card)$/.test(norm(b)) && b.parentElement === (submit.closest("div") || {}).parentElement; })[0];
      var method = methodBtn ? norm(methodBtn) : "USDT Wallet";
      var amount = Number(amountInput.value);
      if (!(amount > 0)) { toast("Enter a valid amount."); return; }

      F.addRequest("withdraw", { amount: amount, method: method, bank: method });
      toast("Withdrawal request " + F.money(amount) + " submitted.");
      amountInput.value = "";
      if (pwdInput) pwdInput.value = "";
      refreshState();
      paintBalances(); /* số dư tạm giữ tăng lên ngay */
    });
  }

  /* ---------------- lịch sử nạp / rút ---------------- */
  function initHistory() {
    var all = F.requests().filter(function (r) { return r.type === "topup" || r.type === "withdraw"; });
    var list = $$("div.space-y-3").filter(function (d) { return d.querySelector("*") === null; })[0];
    var emptyState = $$("div").filter(function (d) { return /No transactions found/.test(norm(d)) && d.className.indexOf("text-center") >= 0; })[0];
    if (!list) return;

    var filter = "All";

    function draw() {
      var rows = all.filter(function (r) {
        if (filter === "Deposit") return r.type === "topup";
        if (filter === "Withdrawal") return r.type === "withdraw";
        return true;
      });

      if (emptyState) emptyState.classList.toggle("hidden", rows.length > 0);
      renderRows(rows);
    }

    function renderRows(rows) {
      list.innerHTML = rows.map(function (r) {
      var isTopup = r.type === "topup";
      var title = isTopup ? "Top Up" : r.type === "withdraw" ? "Withdrawal" : "Order";
      var status = r.status === "approved" ? "Approved"
        : r.status === "rejected" ? "Rejected"
        : r.status === "pending" || !r.status ? "Pending" : r.status;
      return '<div class="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center gap-3">' +
        '<div class="w-10 h-10 rounded-xl flex items-center justify-center ' + (isTopup ? "bg-green-50 text-green-600" : "bg-amber-50 text-amber-600") + '">' +
          '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>' +
        "</div>" +
        '<div class="min-w-0 flex-1">' +
          '<p class="text-sm text-gray-900 font-medium">' + title + (r.method ? " · " + esc(r.method) : "") + "</p>" +
          '<p class="text-xs text-gray-400 mt-0.5">' + dateLabel(r.createdAt) + " · " + esc(r.id) + "</p>" +
        "</div>" +
        '<div class="text-right">' +
          '<p class="text-sm text-gray-900">' + F.money(r.amount) + "</p>" +
          '<span class="text-[10px] uppercase tracking-wider ' +
            (r.status === "approved" ? "text-green-600" : r.status === "rejected" ? "text-red-500" : "text-amber-600") +
            '">' + status + "</span>" +
          (r.status === "rejected" && r.reason
            ? '<p class="text-[10px] text-red-500 mt-0.5">' + esc(r.reason) + "</p>" : "") +
          (isTopup && r.status === "approved"
            ? '<p class="text-[10px] text-green-600 mt-0.5">+ credited to your balance</p>' : "") +
        "</div>" +
      "</div>";
      }).join("");
      paintBalances();
    }

    /* tổng nạp/rút lấy từ sổ cái — chỉ tính khoản đã duyệt */
    var wallet = F.balanceOf ? F.balanceOf() : { totalIn: 0, totalOut: 0 };
    var topups = wallet.totalIn;
    var withdrawals = wallet.totalOut;
    $$("p").forEach(function (p) {
      var label = p.textContent.trim();
      if (label !== "Total Deposits" && label !== "Total Withdrawals") return;
      var card = p.parentElement && p.parentElement.parentElement;
      var value = card && card.querySelector("p.text-2xl");
      if (value) value.textContent = F.money(label === "Total Deposits" ? topups : withdrawals);
    });

    $$("button").forEach(function (btn) {
      var label = norm(btn);
      if (label !== "All" && label !== "Deposit" && label !== "Withdrawal") return;
      if (!/Deposit|Withdrawal|All/.test(label)) return;
      btn.addEventListener("click", function () {
        filter = label;
        draw();
      });
    });

    draw();
  }

  /* ---------------- đổi mật khẩu ---------------- */
  function initSecurity() {
    var heading = $$("h2").filter(function (h) { return /Change Password/i.test(norm(h)); })[0];
    if (!heading) return;
    var card = heading.closest("div");
    if (!card) return;

    var inputs = $$('input[type="password"]', card);
    var current = inputs[0];
    var next = inputs[1];
    var confirm = inputs[2];
    var submit = $$("button", card).filter(function (b) { return b.getAttribute("type") !== "button"; }).pop() || byText("button", "Change Password");
    if (!current || !next || !submit) return;

    submit.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      var account = F.currentUser();
      if (!account) { toast("Sign in to change your password."); return; }
      if (!next.value || next.value.length < 6) { toast("New password must be at least 6 characters."); next.focus(); return; }
      if (confirm && confirm.value !== next.value) { toast("New passwords do not match."); confirm.focus(); return; }

      /* store tự kiểm tra mật khẩu cũ bằng hash và chặn dò mật khẩu */
      var changed = F.changePassword(current.value, next.value);
      if (changed && changed.error) { toast(changed.error); current.focus(); return; }
      current.value = "";
      next.value = "";
      if (confirm) confirm.value = "";
      toast("Password changed.");
    });
  }

  /* ---------------- thẻ rút tiền ---------------- */
  function initMethods() {
    var addBtn = byText("button", "Add New Card");
    if (!addBtn) return;
    var list = addBtn.parentElement.querySelector("div.space-y-4");
    if (!list) return;

    function render() {
      var rows = F.cards();
      list.innerHTML = rows.map(function (c) {
        return '<div class="bg-white rounded-2xl px-4 py-3.5 shadow-sm border border-gray-200 flex items-center gap-3">' +
          '<div class="w-9 h-9 rounded-xl bg-[#faf4e7] text-[#8a6a28] flex items-center justify-center">' +
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg>' +
          "</div>" +
          '<div class="min-w-0"><p class="text-sm text-gray-900 font-medium">' + esc(c.label) + "</p>" +
          '<p class="text-xs text-gray-400">' + esc(c.holder) + "</p></div>" +
        "</div>";
      }).join("");
    }

    var modal = document.createElement("div");
    modal.id = "card-modal";
    modal.className = "hidden fixed inset-0 z-[60] flex items-center justify-center p-4";
    modal.innerHTML =
      '<div class="absolute inset-0 bg-black/40" data-card-close></div>' +
      '<form class="relative w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl border border-[#eadfc8]">' +
        '<h2 class="text-lg mb-4">Add New Card</h2>' +
        '<label class="block mb-3"><span class="block text-xs text-gray-600 mb-1.5">Card Number</span>' +
          '<input name="number" type="tel" inputmode="numeric" placeholder="Card number" class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm"></label>' +
        '<label class="block"><span class="block text-xs text-gray-600 mb-1.5">Card Holder</span>' +
          '<input name="holder" type="text" placeholder="Full name on card" class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm"></label>' +
        '<p class="hidden mt-3 text-xs text-red-600" role="alert"></p>' +
        '<div class="flex gap-3 mt-5">' +
          '<button type="button" data-card-close class="flex-1 py-2.5 rounded-xl border border-gray-300 text-gray-700 text-sm">Cancel</button>' +
          '<button type="submit" class="flex-1 py-2.5 rounded-xl bg-blue-600 text-white text-sm">Save card</button>' +
        "</div>" +
      "</form>";
    document.body.appendChild(modal);

    var modalError = $("p", modal);
    function closeModal() { modal.classList.add("hidden"); modalError.classList.add("hidden"); }
    $$("[data-card-close]", modal).forEach(function (el) { el.addEventListener("click", closeModal); });

    $("form", modal).addEventListener("submit", function (e) {
      e.preventDefault();
      var number = $('[name="number"]', modal).value.replace(/\s/g, "");
      var holder = $('[name="holder"]', modal).value.trim();
      if (number.replace(/\D/g, "").length < 4) {
        modalError.textContent = "Enter a valid card number.";
        modalError.classList.remove("hidden");
        return;
      }
      if (holder.length < 2) {
        modalError.textContent = "Enter the card holder name.";
        modalError.classList.remove("hidden");
        return;
      }
      F.addCard("•••• " + number.slice(-4), holder);
      closeModal();
      render();
      toast("Card added.");
    });

    addBtn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      modal.classList.remove("hidden");
      $('[name="number"]', modal).value = "";
      $('[name="holder"]', modal).value = "";
      $('[name="number"]', modal).focus();
    });

    render();
  }

  /* ---------------- đơn hàng ---------------- */
  function initOrders() {
    var submit = byText("button", "Purchase Order");
    if (!submit) return;

    var grid = document.getElementById("productGrid");
    var hint = $("#order-hint");
    var box = $("#order-summary");
    var boxImg = $("#order-summary-img");
    var boxName = $("#order-summary-name");
    var boxMeta = $("#order-summary-meta");
    var boxClear = $("#order-summary-clear");
    var selected = null;

    function money(value) {
      var n = Number(value);
      if (!isFinite(n)) return "";
      var txt = n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      return "$" + txt.replace(/\.00$/, "");
    }

    function cardData(card) {
      return {
        name: card.getAttribute("data-name") || "",
        brand: card.getAttribute("data-brand") || "",
        price: card.getAttribute("data-price") || "0",
        commission: card.getAttribute("data-commission") || "",
        img: card.getAttribute("data-img") || ""
      };
    }

    function priceLabel(value) {
      var n = Number(value) || 0;
      return "$" + n.toLocaleString("en-US", {
        minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
        maximumFractionDigits: 2
      });
    }

    function cardHtml(p) {
      var comm = Number(p.comm) || 0;
      return '<div class="bg-white rounded-xl overflow-hidden shadow-sm border border-gray-100 product-card" ' +
        'role="button" tabindex="0" aria-pressed="false" ' +
        'data-name="' + esc(p.name) + '" data-brand="' + esc(p.brand) + '" ' +
        'data-price="' + (Number(p.price) || 0) + '" data-commission="+$' + comm.toFixed(2) + '" ' +
        'data-img="' + esc(p.img) + '">' +
        '<div class="aspect-square bg-gray-50"><img src="' + esc(p.img) + '" alt="' + esc(p.name) +
          '" class="w-full h-full object-cover"></div>' +
        '<div class="p-2"><p class="text-xs text-gray-800 truncate font-medium">' + esc(p.name) + "</p>" +
        '<p class="text-[10px] text-gray-500">' + esc(p.brand) + "</p>" +
        '<div class="flex items-center justify-between mt-1">' +
          '<span class="text-xs text-red-500 font-semibold">' + priceLabel(p.price) + "</span>" +
          '<span class="text-[10px] text-green-600">+$' + comm.toFixed(2) + "</span>" +
        "</div></div></div>";
    }

    /* danh mục lấy từ store.js — sản phẩm ẩn ở quản trị sẽ không hiện cho khách */
    function fillGrid() {
      if (!grid || !F.products) return;
      var list = F.products().filter(function (p) { return p.status !== "hidden"; });
      grid.innerHTML = list.length
        ? list.map(cardHtml).join("")
        : '<p class="col-span-2 text-center text-xs text-gray-500 py-6">No products available right now.</p>';
    }

    function cardsNow() { return $$(".product-card"); }

    function paint() {
      cardsNow().forEach(function (card) {
        var on = card === selected;
        card.classList.toggle("is-selected", on);
        card.setAttribute("aria-pressed", on ? "true" : "false");
      });
      if (selected) {
        var d = cardData(selected);
        if (box) box.style.display = "flex";
        if (boxImg) { boxImg.src = d.img; boxImg.alt = d.name; }
        if (boxName) boxName.textContent = d.name;
        if (boxMeta) boxMeta.textContent = d.brand + " · " + money(d.price) + " · " + d.commission;
        if (hint) hint.textContent = "Order total " + money(d.price) + " — tap Purchase Order to confirm";
      } else {
        if (box) box.style.display = "none";
        if (hint) hint.textContent = "Select a product, then tap Purchase Order";
      }
    }

    function bindCards() {
      cardsNow().forEach(function (card) {
        card.addEventListener("click", function () {
          selected = selected === card ? null : card;
          paint();
        });
        card.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
            e.preventDefault();
            card.click();
          }
        });
      });
    }

    fillGrid();
    bindCards();
    paint();

    /* quản trị thêm/sửa/ẩn sản phẩm ở tab khác → trang này tự cập nhật */
    window.addEventListener("storage", function (e) {
      if (!e.key || e.key.indexOf("products") === -1) return;
      selected = null;
      fillGrid();
      bindCards();
      paint();
    });

    if (boxClear) {
      boxClear.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        selected = null;
        paint();
      });
    }

    submit.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (!selected) {
        toast("Select a product first.");
        return;
      }
      var d = cardData(selected);
      F.addRequest("order", {
        amount: Number(d.price),
        product: d.name,
        brand: d.brand,
        price: Number(d.price),
        commission: d.commission,
        refBy: user && user.refBy ? user.refBy : null,
        refByStaff: user && user.refByStaff ? user.refByStaff : "",
        customerName: user ? user.name : "Guest",
        customerPhone: user ? user.phone : ""
      });
      toast("Order submitted — " + d.name + " (" + money(d.price) + "). We will contact you to confirm.");
      selected = null;
      paint();
    });
  }

  /* ---------------- chat hỗ trợ: âm thanh thông báo + trả lời tự động ---------------- */
  function initChat() {
    var input = $('input[type="text"][placeholder^="Type your message"]');
    var sendBtn = $$("button").filter(function (b) { return b.querySelector("svg.lucide-send"); })[0];
    var listWrap = $$("div.space-y-4").filter(function (d) { return d.querySelector("div.rounded-3xl"); })[0];
    if (!input || !sendBtn || !listWrap) return;

    var scroller = listWrap.closest(".overflow-y-auto") || listWrap.parentElement;
    var audio = document.querySelector("audio") || new Audio("assets/img/noti.mp3");
    audio.preload = "auto";
    var soundOn = F.chatAudio();

    /* câu chào và câu trả lời tự động do admin đặt trong Cài đặt hệ thống */
    var autoReply = F.autoReply ? F.autoReply() : { on: true, text: "" };
    var messages = F.chat();
    if (!messages.length) {
      messages = [{ from: "bot", text: autoReply.text || "Hello! 👋 Welcome to Forever 21 Support. How can we help you today?", at: Date.now() }];
      F.saveChat(messages);
    }

    function clock(ts) {
      var d = new Date(ts);
      return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    }

    function sizeLabel(bytes) {
      var n = Number(bytes) || 0;
      if (n < 1024) return n + " B";
      if (n < 1048576) return Math.max(1, Math.round(n / 1024)) + " KB";
      return (n / 1048576).toFixed(1) + " MB";
    }

    function bubble(msg) {
      var mine = msg.from === "user";
      var body;
      var pic = msg.image || (msg.kind === "image" ? msg.data : "");
      if (pic) {
        body = '<img src="' + pic + '" alt="attachment" class="max-w-full rounded-2xl">';
      } else if (msg.kind === "file" && msg.data) {
        body = '<a href="' + msg.data + '" download="' + esc(msg.name || "attachment") + '" class="flex flex-col gap-0.5 text-sm underline">' +
          "<span>📄 " + esc(msg.name || "attachment") + "</span>" +
          '<span class="text-xs opacity-70">' + sizeLabel(msg.size) + "</span></a>";
      } else {
        body = '<p class="text-sm leading-relaxed whitespace-pre-line">' + esc(msg.text) + "</p>";
      }
      if (msg.text && (pic || msg.kind === "file")) {
        body += '<p class="text-sm leading-relaxed whitespace-pre-line mt-2">' + esc(msg.text) + "</p>";
      }
      return '<div class="flex ' + (mine ? "justify-end flex-row-reverse" : "justify-start") + ' items-end gap-2">' +
        '<div class="w-8 h-8 rounded-full flex items-center justify-center shadow-lg mb-1 ' +
          (mine ? "bg-gray-900 text-white" : "bg-gradient-to-br from-purple-400 to-blue-500 text-white") + '">' +
          '<span class="text-xs">' + (mine ? "U" : "A") + "</span></div>" +
        '<div class="flex flex-col ' + (mine ? "items-end" : "items-start") + ' max-w-[75%]">' +
          '<div class="rounded-3xl px-5 py-3 shadow-lg ' + (mine
            ? "bg-blue-600 text-white rounded-br-md"
            : "bg-white text-gray-800 rounded-bl-md border border-gray-100") + '">' + body + "</div>" +
          '<p class="text-xs mt-1 px-2 text-gray-500">' + clock(msg.at) + "</p>" +
        "</div></div>";
    }

    function scrollDown() {
      if (scroller) scroller.scrollTop = scroller.scrollHeight;
    }

    var rendered = 0; /* số tin đang có trong khung */

    function render() {
      listWrap.innerHTML = messages.map(bubble).join("");
      rendered = messages.length;
      scrollDown();
    }

    /* store là chuẩn: chỉ vẽ thêm tin chưa có, không vẽ lại cả khung */
    function sync() {
      var fresh = F.chat();
      if (fresh.length < rendered) { /* chat bị đặt lại ở nơi khác */
        messages = fresh;
        render();
        return [];
      }
      var added = fresh.slice(rendered);
      if (!added.length) return [];
      messages = fresh;
      listWrap.insertAdjacentHTML("beforeend", added.map(bubble).join(""));
      rendered = fresh.length;
      scrollDown();
      return added;
    }

    function add(msg) {
      /* đọc lại store trước khi ghi: tin CSKH vừa gửi trong lúc khung đang mở không bị ghi đè */
      var list = F.chat();
      list.push(msg);
      F.saveChat(list);
      sync();
    }

    function playSound() {
      if (!soundOn) return;
      try {
        audio.currentTime = 0;
        var p = audio.play();
        if (p && p.catch) p.catch(function () {});
      } catch (err) { /* trình duyệt chặn phát tự động */ }
    }

    function typingOn() {
      listWrap.insertAdjacentHTML("beforeend",
        '<div class="flex justify-start items-end gap-2" id="chat-typing">' +
          '<div class="w-8 h-8 rounded-full flex items-center justify-center shadow-lg mb-1 bg-gradient-to-br from-purple-400 to-blue-500 text-white"><span class="text-xs">A</span></div>' +
          '<div class="rounded-3xl px-5 py-3 shadow-lg bg-white border border-gray-100 rounded-bl-md flex gap-1.5 items-center">' +
            '<span class="chat-dot"></span><span class="chat-dot"></span><span class="chat-dot"></span></div></div>');
      scrollDown();
    }
    function typingOff() {
      var el = document.getElementById("chat-typing");
      if (el) el.remove();
    }

    /* trả lời tự động theo từ khoá */
    function answerFor(text) {
      var t = text.toLowerCase();
      if (/📦|track|order|delivery|ship/.test(t)) {
        return "I can help with that. Your latest order is OD-88214 and it is being prepared. Share the order ID if you need a specific update.";
      }
      if (/💳|pay|top ?up|deposit|bank|balance|nạp|nap tien|chuyển khoản/.test(t)) {
        return "Top-up requests are reviewed within 30 minutes. Once approved the amount appears in your balance and in Records.";
      }
      if (/🔄|return|refund|exchange/.test(t)) {
        return "Returns are accepted within 7 days of delivery. Tell me the order ID and I will open a return request for you.";
      }
      if (/📞|agent|human|call|support/.test(t)) {
        return "I am connecting you to a human agent. Average wait is about 1 minute — keep this chat open.";
      }
      if (/vip|tier|member|commission/.test(t)) {
        return "Your VIP tier depends on total top-ups: VIP 1 starts at $5,000 and ROYAL VIP at $320,000. Members see the current tier on the My screen.";
      }
      if (/withdraw|card|usdt|rút|rut tien/.test(t)) {
        return "Withdrawals go to your saved USDT wallet or bank card. Add one in Withdrawal Methods, then submit the amount and payment password.";
      }
      if (/hi|hello|hey|thanks|thank you/.test(t)) {
        return "Happy to help! Ask me about orders, payments, returns or your VIP tier.";
      }
      return "Thanks for the details — I have logged this. A support agent will follow up here shortly.";
    }

    var replyTimer = null;
    function botReply(text) {
      typingOn();
      clearTimeout(replyTimer);
      replyTimer = setTimeout(function () {
        typingOff();
        /* chưa có CSKH trả lời thì dùng nội dung "Trả lời tự động" của admin */
        var pending = autoReply.on && autoReply.text && !messages.some(function (m) { return m.from === "admin"; });
        add({ from: "bot", text: pending ? autoReply.text : answerFor(text), at: Date.now() });
        playSound();
      }, 900 + Math.random() * 700);
    }

    function send(text) {
      var value = (text == null ? input.value : text).trim();
      if (!value) return;
      add({ from: "user", text: value, at: Date.now() });
      input.value = "";
      sendBtn.disabled = true;
      botReply(value);
    }

    sendBtn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      send();
    });

    input.addEventListener("input", function () { sendBtn.disabled = !input.value.trim(); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); send(); }
    });

    /* trả lời nhanh: gửi luôn thay vì chỉ điền vào ô */
    $$("button").forEach(function (btn) {
      if (!/^(📦|💳|🔄|📞)/.test(norm(btn))) return;
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        send(norm(btn).replace(/^\S+\s/, ""));
      });
    });

    /* emoji */
    var smile = $$("button").filter(function (b) { return b.querySelector("svg.lucide-smile"); })[0];
    if (smile) {
      smile.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        input.value += "😊";
        sendBtn.disabled = false;
        input.focus();
      });
    }

    /* đính kèm ảnh */
    var clipBtn = $$("button").filter(function (b) { return b.querySelector("svg.lucide-paperclip"); })[0];
    var fileInput = $('input[type="file"]');
    if (clipBtn && fileInput) {
      clipBtn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        fileInput.click();
      });
      fileInput.addEventListener("change", function () {
        var file = fileInput.files && fileInput.files[0];
        if (!file) return;
        if (file.size > 900 * 1024) { toast("Please choose an image under 900 KB."); return; }
        var reader = new FileReader();
        reader.onload = function () {
          add({ from: "user", image: reader.result, at: Date.now() });
          botReply("image attachment");
        };
        reader.readAsDataURL(file);
        fileInput.value = "";
      });
    }

    /* công tắc âm thanh thông báo trên header chat */
    var title = $$("h2").filter(function (h) { return /Support/i.test(norm(h)); })[0];
    var headerRow = title && title.closest("div.flex");
    if (headerRow) {
      var toggle = document.createElement("button");
      toggle.id = "chat-sound";
      toggle.className = "ml-auto p-2 rounded-full border border-[#eadfc8] text-[#8a6a28] bg-white/70";
      toggle.setAttribute("type", "button");
      toggle.innerHTML =
        '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8">' +
        '<path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M16 8.5a4.5 4.5 0 0 1 0 7"/><path d="M19 6a8 8 0 0 1 0 12"/></svg>';
      function paint() {
        toggle.setAttribute("aria-pressed", String(soundOn));
        toggle.title = soundOn ? "Notification sound: on" : "Notification sound: off";
        toggle.style.opacity = soundOn ? "1" : ".45";
      }
      paint();
      toggle.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        soundOn = !soundOn;
        F.setChatAudio(soundOn);
        paint();
        toast(soundOn ? "Notification sound on." : "Notification sound off.");
        if (soundOn) playSound();
      });
      headerRow.appendChild(toggle);
    }

    render();
    input.focus();

    /* CSKH trả lời từ trang quản trị → hiện ra trong vài giây mà không cần F5 */
    setInterval(function () {
      var added = sync();
      if (added.some(function (m) { return m.from === "admin"; })) playSound();
    }, 3000);

    /* trang Tôi: Nạp tiền / Rút tiền → chat mở sẵn câu soạn, khách chỉ cần bấm gửi */
    var qs = new URLSearchParams(location.search);
    var vi = false;
    try { vi = localStorage.getItem("f21.v1.lang") === "vi"; } catch (err) {}
    var DRAFT = {
      topup: {
        vi: "Xin chào, tôi muốn nạp tiền vào tài khoản. Vui lòng gửi cho tôi thông tin chuyển khoản để nạp tiền.",
        en: "Hi support, I would like to top up my account. Please send me the bank details so I can make the deposit."
      },
      withdraw: {
        vi: "Xin chào, tôi muốn rút tiền từ tài khoản. Vui lòng hướng dẫn tôi các bước tiếp theo.",
        en: "Hi support, I would like to withdraw funds from my account. Please tell me the next steps."
      }
    };
    var kind = qs.get("draft");
    var draft = DRAFT[kind] && DRAFT[kind][vi ? "vi" : "en"];
    if (draft) {
      input.value = draft;
      sendBtn.disabled = false;
    }

    /* nạp tiền xong ở trang Top Up → gửi sẵn tin xác nhận, theo ngôn ngữ đang chọn */
    var topupId = qs.get("topup");
    if (topupId) {
      var paid = qs.get("amount") ? "$" + (Number(qs.get("amount")) || 0).toLocaleString("en-US") : "";
      var bank = qs.get("bank") || "";
      send(vi
        ? "Xin chào, tôi vừa gửi yêu cầu nạp tiền " + topupId +
          (paid ? " số tiền " + paid : "") + (bank ? " qua " + bank : "") + ". Vui lòng xác nhận giúp tôi."
        : "Hi support, I just submitted a top-up request " + topupId +
          (paid ? " for " + paid : "") + (bank ? " via " + bank : "") + ". Please confirm it for me.");
    }

    /* đã dùng query xong → bỏ khỏi URL để F5 không điền lại / gửi trùng */
    if ((draft || topupId) && history.replaceState) history.replaceState(null, "", "help.html");
  }

  /* ---------------- số dư thật trên mọi trang khách (Available / Frozen Balance) ---------------- */
  function paintBalances() {
    if (!F.balanceOf || !F.currentUser()) return;
    var bal = F.balanceOf();
    function asMoney(n) {
      return "$" + (Number(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    var values = {
      "Available Balance": asMoney(bal.available),
      "Current Balance": asMoney(bal.available),
      "Frozen Balance": asMoney(bal.frozen)
    };
    $$("p").forEach(function (p) {
      var label = p.textContent.trim();
      if (!Object.prototype.hasOwnProperty.call(values, label)) return;
      var value = p.nextElementSibling;
      if (value && value.tagName === "P") value.textContent = values[label];
    });
  }
  paintBalances();

  if (screen === "login") initAuth();
  if (screen === "my") initProfile();
  if (screen === "address") initAddress();
  if (screen === "topup") initTopup();
  if (screen === "withdrawal") initWithdraw();
  if (screen === "history") initHistory();
  if (screen === "security") initSecurity();
  if (screen === "withdrawal-methods") initMethods();
  if (screen === "orders") initOrders();
  if (screen === "help") initChat();
})();
