/* Forever 21 — bảng quản trị (tiếng Việt).
   Chuyển tab ngang, dựng danh sách cấp VIP từ dữ liệu trang chủ,
   lọc bảng theo ô tìm kiếm và bộ lọc trạng thái. */
(function () {
  "use strict";

  /* ---------- vai trò người đang đăng nhập ----------
     Admin tổng là DUY NHẤT: mã tài khoản được ghi một lần vào f21.v1.ownerId.
     Nhân viên sale: tài khoản có role "sale", chỉ thấy khách/đơn mang mã mời của mình.
     Khách thường không vào được trang này. */
  var F = window.F21 || null;
  var me = F && F.currentUser ? F.currentUser() : null;
  /* chưa đăng nhập: form đăng nhập quản trị bằng tài khoản admin cấu hình trong owner.config.js */
  if (F && !me) { showAdminLogin(""); return; }

  /* Admin tổng chỉ thuộc về TÀI KHOẢN ĐỊNH TRƯỚC khai báo ở store.js (OWNER_ACCOUNT).
     Trên máy/trình duyệt mới, người mở admin.html đầu tiên KHÔNG còn tự động thành admin tổng:
     tài khoản khác chỉ thấy thông báo chặn. */
  if (me && !F.ownerId()) {
    var claim = F.claimOwner ? F.claimOwner() : { error: "Thiếu hàm claimOwner." };
    if (claim.error) { showOwnerGate(claim.error); return; }
  }

  /* CHỈ ĐÚNG 2 tài khoản vào được bảng quản trị: admin tổng (cố định) và admin phụ do admin tổng
     chỉ định trong Cài đặt. Mọi tài khoản khác (kể cả nhân viên sale) bị đẩy về trang khách. */
  var isOwner = !!(me && F.ownerId() === me.id);
  var isSecond = !!(me && F.secondAdminId && F.secondAdminId() === me.id);
  if (me && !isOwner && !isSecond) { location.replace("my.html"); return; }

  var ROLE = isOwner ? "owner" : "admin2";

  /* ---------- quyền hạn của admin phụ ----------
     Admin tổng luôn toàn quyền. Admin phụ chỉ thấy những tab admin tổng đã cấp;
     mức "view" chỉ đọc: ẩn nút duyệt/từ chối/đóng băng và ô trả lời CSKH. */
  var ROLE_LABELS = {
    full: "Toàn quyền vận hành",
    ops: "Vận hành & duyệt tiền",
    support: "Chăm sóc khách hàng",
    view: "Chỉ xem"
  };
  var PERMISSIONS = {
    full: ["dashboard", "members", "orders", "topup", "withdraw", "inbox", "products", "banners", "tiers", "settings"],
    ops: ["dashboard", "members", "orders", "topup", "withdraw", "inbox"],
    support: ["dashboard", "members", "inbox"],
    view: ["dashboard", "members", "orders", "topup", "withdraw", "inbox"]
  };
  var MY_ROLE = ROLE === "owner" ? "full" : (F.secondAdminRole ? F.secondAdminRole() : "full");
  var ALLOWED_TABS = PERMISSIONS[MY_ROLE] || PERMISSIONS.full;
  var READ_ONLY = ROLE !== "owner" && MY_ROLE === "view";

  function canUse(tab) {
    return ROLE === "owner" || ALLOWED_TABS.indexOf(tab) !== -1;
  }

  function applyPermissions() {
    document.body.classList.toggle("is-readonly", READ_ONLY);
    if (ROLE === "owner") return;
    Array.prototype.forEach.call(document.querySelectorAll(".nav__item[data-tab]"), function (b) {
      if (!canUse(b.getAttribute("data-tab"))) b.hidden = true;
    });
    if (!READ_ONLY) return;
    ["approveAllTopups", "addMember", "topup-all", "order-all", "topup-bulk", "exportWithdraw", "inboxForm"]
      .forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.hidden = true;
      });
  }

  /* form đăng nhập quản trị: tài khoản + mật khẩu khai báo trong owner.config.js (máy nào cũng vào được);
     trang chỉ đối chiếu với khoá băm PBKDF2, không giữ mật khẩu gốc */
  function showAdminLogin(message) {
    var config = F.adminConfig ? F.adminConfig() : { configured: false, user: "" };
    var shell = document.querySelector(".shell");
    if (shell) shell.style.display = "none";
    var gate = document.createElement("div");
    gate.className = "gate";
    gate.innerHTML =
      '<form class="gate__card" id="adminLoginForm">' +
        '<div class="gate__eyebrow">Forever 21 · Bảng quản trị</div>' +
        '<h1 class="gate__title">Đăng nhập quản trị</h1>' +
        (config.configured
          ? '<p class="gate__text">Dùng tài khoản admin khai báo trong <code>owner.config.js</code> — không dùng chung với tài khoản khách.</p>'
          : '<p class="gate__text"><b>Chưa cấu hình</b> — thêm <code>admin: { user, salt, key }</code> vào ' +
            '<code>owner.config.js</code> của bản triển khai, rồi tải lại trang này.</p>') +
        '<div class="gate__form">' +
          '<label class="gate__label" for="adminUser">Tài khoản</label>' +
          '<input class="gate__input" id="adminUser" autocomplete="username" placeholder="Tài khoản admin" value="' +
            escAttr(config.user || "") + '">' +
          '<label class="gate__label" for="adminPass">Mật khẩu</label>' +
          '<input class="gate__input" id="adminPass" type="password" autocomplete="current-password" placeholder="Mật khẩu admin">' +
        '</div>' +
        '<p class="gate__error" id="adminLoginMsg" role="status">' + escAttr(message || "") + '</p>' +
        '<div class="gate__actions">' +
          '<button class="gate__btn" type="submit" id="adminLoginBtn">Đăng nhập</button>' +
          '<a class="gate__btn gate__btn--ghost" href="index.html">Về trang chủ</a>' +
        '</div>' +
        '<p class="gate__hint">Tối đa 2 tài khoản vào được bảng quản trị: tài khoản admin này và ' +
          'admin phụ do admin tổng chỉ định. Sai 5 lần trong 10 phút sẽ tạm khoá 10 phút.</p>' +
      '</form>';
    document.body.appendChild(gate);
    var form = document.getElementById("adminLoginForm");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = document.getElementById("adminLoginMsg");
      var btn = document.getElementById("adminLoginBtn");
      var result = F.adminLogin
        ? F.adminLogin(document.getElementById("adminUser").value, document.getElementById("adminPass").value)
        : { error: "Thiếu hàm adminLogin." };
      if (result.error) { btn.disabled = false; msg.textContent = result.error; return; }
      btn.disabled = true;
      location.replace("admin.html");
    });
  }

  /* chặn khi máy này chưa có admin tổng và tài khoản đang đăng nhập không phải người định trước */
  function showOwnerGate(reason) {
    var seed = F.ownerSeed ? F.ownerSeed() : { phone: "", configured: false };
    var who = me ? me.name + " · " + me.phone : "chưa đăng nhập";
    var ownerLine = seed.configured
      ? 'số điện thoại <b>' + seed.phone + '</b>'
      : '<b>chưa cấu hình</b> — tạo tệp <code>owner.config.js</code> với ' +
        '<code>window.F21_OWNER = { phone: "09…" }</code>';
    var reasonLine = reason ? '<div class="gate__who">' + reason + '</div>' : "";
    var gate = document.createElement("div");
    gate.className = "gate";
    gate.innerHTML =
      '<div class="gate__card">' +
        '<div class="gate__eyebrow">Forever 21 · Bảng quản trị</div>' +
        '<h1 class="gate__title">Trang quản trị chưa được khởi tạo</h1>' +
        '<p class="gate__text">Máy này chưa có admin tổng. Quyền admin tổng chỉ trao cho ' +
          '<b>tài khoản định trước</b> — ' + ownerLine + '.</p>' +
        reasonLine +
        '<div class="gate__who">Đang đăng nhập: <b>' + who + '</b> — không đúng tài khoản định trước.</div>' +
        '<div class="gate__actions">' +
          '<a class="gate__btn" href="login.html?next=admin.html">Đăng nhập tài khoản định trước</a>' +
          '<button class="gate__btn gate__btn--ghost" type="button" id="gateAdminLogin">Đăng nhập admin</button>' +
          '<a class="gate__btn gate__btn--ghost" href="my.html">Về trang của tôi</a>' +
        '</div>' +
        '<p class="gate__hint">Máy mới: đăng nhập đúng tài khoản có số điện thoại trên rồi mở lại trang này. ' +
          'Số điện thoại admin tổng không còn nằm trong mã nguồn — xem <code>owner.config.js</code>.</p>' +
      '</div>';
    var shell = document.querySelector(".shell");
    if (shell) shell.style.display = "none"; /* ẩn bảng quản trị phía sau lớp chặn */
    document.body.appendChild(gate);
    /* đăng xuất tài khoản khách để tới form đăng nhập admin trong owner.config.js */
    var swap = document.getElementById("gateAdminLogin");
    if (swap) swap.addEventListener("click", function () { F.logout(); location.reload(); });
  }
  var MY_CODE = "";

  var TITLES = {
    dashboard: "Tổng quan",
    members: "Thành viên",
    orders: "Đơn hàng",
    topup: "Nạp tiền",
    withdraw: "Rút tiền",
    inbox: "Hộp thư CSKH",
    sales: "Nhân viên sale",
    tiers: "Cấp VIP",
    banners: "Banner",
    products: "Sản phẩm",
    settings: "Cài đặt"
  };

  /* khớp với trang chủ: yêu cầu / hoa hồng / số đơn của từng cấp */
  var TIERS = [
    { name: "ROYAL VIP", art: "vip-royal.jpg", req: "$320.000", com: "2,5%", orders: 330 },
    { name: "SVIP", art: "vip-supreme.jpg", req: "$260.000", com: "2,0%", orders: 280 },
    { name: "VIP 7", art: "vip-7.jpg", req: "$200.000", com: "1,8%", orders: 250 },
    { name: "VIP 6", art: "vip-6.jpg", req: "$120.000", com: "1,5%", orders: 220 },
    { name: "VIP 5", art: "vip-5.jpg", req: "$80.000", com: "1,2%", orders: 180 },
    { name: "VIP 4", art: "vip-4.jpg", req: "$60.000", com: "0,9%", orders: 150 },
    { name: "VIP 3", art: "vip-3.jpg", req: "$30.000", com: "0,7%", orders: 120 },
    { name: "VIP 2", art: "vip-2.jpg", req: "$10.000", com: "0,6%", orders: 100 },
    { name: "VIP 1", art: "vip-1.jpg", req: "$5.000", com: "0,5%", orders: 60 }
  ];

  var pageTitle = document.getElementById("pageTitle");
  var crumb = document.getElementById("crumb");
  var content = document.querySelector(".content");

  function setTab(tab) {
    if (!canUse(tab)) tab = "dashboard";
    var section = document.getElementById("tab-" + tab);
    if (!section) return;

    Array.prototype.forEach.call(document.querySelectorAll(".section"), function (s) {
      s.classList.toggle("is-active", s === section);
    });
    Array.prototype.forEach.call(document.querySelectorAll(".nav__item[data-tab]"), function (b) {
      if (b.getAttribute("data-tab") === tab) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });

    if (tab === "dashboard") renderDashboard();
    pageTitle.textContent = TITLES[tab] || "Tổng quan";
    crumb.textContent = "Bảng quản trị / " + (TITLES[tab] || "Tổng quan");
    document.title = TITLES[tab] + " | Quản trị Forever 21";
    if (history.replaceState) history.replaceState(null, "", "#" + tab);
    if (content) content.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  /* ---------- dựng danh sách cấp VIP ---------- */
  function renderTiers() {
    var list = document.getElementById("tierList");
    if (list) {
      list.innerHTML = TIERS.slice(0, 5).map(function (t) {
        return '<div class="tier">' +
          '<img src="assets/img/f21/' + t.art + '" alt="' + t.name + '">' +
          '<div class="tier__name">' + t.name + "</div>" +
          '<div class="tier__meta">' + t.com + " · " + t.orders + " đơn<br>yêu cầu " + t.req + "</div>" +
          "</div>";
      }).join("");
    }

    var grid = document.getElementById("tierGrid");
    if (grid) {
      grid.innerHTML = TIERS.map(function (t) {
        return '<article class="tier-card">' +
          '<img src="assets/img/f21/' + t.art + '" alt="Thẻ ' + t.name + '">' +
          '<div class="tier-card__body">' +
            "<h4>" + t.name + "</h4>" +
            '<div class="tier-card__row"><span>Yêu cầu</span><b>' + t.req + "</b></div>" +
            '<div class="tier-card__row"><span>Hoa hồng</span><b>' + t.com + "</b></div>" +
            '<div class="tier-card__row"><span>Số đơn</span><b>' + t.orders + "</b></div>" +
            '<label class="switch"><input type="checkbox" data-tier="' + t.name + '"' + (tiersOpen()[t.name] === false ? "" : " checked") + '><span class="switch__track"></span>Đang mở</label>' +
          "</div>" +
        "</article>";
      }).join("");
    }
  }

  /* ---------- lọc bảng ---------- */
  function rowsOf(section) {
    return Array.prototype.slice.call(section.querySelectorAll("table[data-filterable] tbody tr"));
  }

  function applyFilters(section) {
    var rows = rowsOf(section);
    if (!rows.length) return;

    /* ô tìm kiếm nằm ở topbar nên không thuộc section */
    var input = document.getElementById("globalSearch");
    var q = (input && input.value ? input.value : "").toLowerCase().trim();

    var terms = [];
    Array.prototype.forEach.call(section.querySelectorAll(".toolbar select"), function (sel) {
      var v = sel.value;
      if (!v || /^Tất cả/.test(v)) return;
      terms.push(v.toLowerCase());
    });

    rows.forEach(function (row) {
      var text = (row.textContent || "").toLowerCase();
      var okQuery = !q || text.indexOf(q) !== -1;
      var okTerms = terms.every(function (t) { return text.indexOf(t) !== -1; });
      row.style.display = okQuery && okTerms ? "" : "none";
    });
  }

  function activeSection() {
    return document.querySelector(".section.is-active");
  }

  /* ---------- sự kiện ---------- */
  Array.prototype.forEach.call(document.querySelectorAll(".nav__item[data-tab]"), function (btn) {
    btn.addEventListener("click", function () {
      setTab(btn.getAttribute("data-tab"));
      applyFilters(activeSection());
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll("[data-go]"), function (btn) {
    btn.addEventListener("click", function () { setTab(btn.getAttribute("data-go")); });
  });

  var search = document.getElementById("globalSearch");
  if (search) {
    search.addEventListener("input", function () {
      var section = activeSection();
      if (section && !section.querySelector("table[data-filterable]")) {
        var target = document.getElementById("tab-members");
        if (target) setTab("members");
        section = activeSection();
      }
      applyFilters(section);
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll(".toolbar select"), function (sel) {
    sel.addEventListener("change", function () { applyFilters(activeSection()); });
  });

  /* ---------- Nạp tiền / Rút tiền: đọc yêu cầu THẬT của khách (không còn mảng demo) ---------- */
  var ADMIN_KEY = "f21admin.v1";
  var selected = {};
  var requestIndex = {};   /* id yêu cầu → yêu cầu thật kèm userId */
  var topupIds = [];
  var withdrawIds = [];

  function escAttr(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function requestRows(type) {
    var rows = F && F.allRequests ? F.allRequests(type) : [];
    rows.forEach(function (r) { requestIndex[r.id] = r; });
    return rows;
  }

  /* giờ ngắn "HH:MM · DD/MM" cho mọi danh sách — nhận chuỗi ISO hoặc số ms */
  function shortTime(value) {
    if (!value) return "—";
    var d = new Date(Number(value) || value);
    if (isNaN(d.getTime())) return "—";
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") +
      " · " + String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0");
  }

  function rowMenu(row, frozen) {
    if (READ_ONLY) return "";
    var status = row.status || "pending";
    var head = status === "pending"
      ? '<button role="menuitem" data-act="approve">' +
          (row.type === "withdraw" ? "Duyệt và chi tiền" : "Duyệt và cộng tiền") + "</button>" +
        '<button role="menuitem" data-act="reject">Từ chối (nhập lý do)</button><hr>'
      : "";
    return '<button class="row-menu__btn" data-menu aria-haspopup="menu" aria-expanded="false" title="Tác vụ">⋮</button>' +
      '<div class="row-menu__list" role="menu" hidden>' + head +
        '<button role="menuitem" data-act="freeze" class="' + (frozen ? "" : "danger") + '">' +
          (frozen ? "Bỏ đóng băng tài khoản" : "Đóng băng tài khoản") + "</button>" +
      "</div>";
  }

  function adminState() {
    try {
      var s = JSON.parse(localStorage.getItem(ADMIN_KEY));
      return s && s.frozen ? s : { status: {}, frozen: [] };
    } catch (err) { return { status: {}, frozen: [] }; }
  }
  function commitState(state) {
    try { localStorage.setItem(ADMIN_KEY, JSON.stringify(state)); } catch (err) {}
  }

  var adminToastEl = null, adminToastTimer = null;
  function adminToast(message) {
    if (!adminToastEl) {
      adminToastEl = document.createElement("div");
      adminToastEl.className = "admin-toast";
      document.body.appendChild(adminToastEl);
    }
    adminToastEl.textContent = message;
    adminToastEl.classList.add("is-visible");
    clearTimeout(adminToastTimer);
    adminToastTimer = setTimeout(function () { adminToastEl.classList.remove("is-visible"); }, 2400);
  }

  function statusChip(status) {
    if (status === "approved") return '<span class="chip chip--ok">Đã duyệt</span>';
    if (status === "rejected") return '<span class="chip chip--bad">Từ chối</span>';
    return '<span class="chip chip--warn">Chờ duyệt</span>';
  }

  function renderTopup() {
    var body = document.getElementById("topup-body");
    if (!body) return;
    var rows = requestRows("topup");
    topupIds = rows.map(function (r) { return r.id; });

    body.innerHTML = rows.length ? rows.map(function (row) {
      var status = row.status || "pending";
      var account = accountById(row.userId);
      var frozen = !!(account && account.frozen);
      var name = account ? account.name : row.customerName;
      return '<tr data-id="' + row.id + '" data-user="' + row.userId + '" data-member="' + escAttr(name) + '">' +
        '<td class="col-check"><input type="checkbox" class="row-check" data-id="' + row.id + '" ' +
          (selected[row.id] ? "checked" : "") + ' aria-label="Chọn ' + row.id + '"></td>' +
        '<td class="mono">' + row.id + "</td>" +
        "<td><strong>" + escAttr(name) + "</strong>" +
          (frozen ? ' <span class="chip chip--frozen">Đã đóng băng</span>' : "") + "</td>" +
        '<td class="num">' + money2(amountOf(row.amount)) + "</td>" +
        "<td>" + escAttr(row.bank || row.method || "—") + "</td>" +
        "<td>" + statusChip(status) +
          (status === "rejected" && row.reason ? '<div class="row-note">' + escAttr(row.reason) + "</div>" : "") + "</td>" +
        "<td>" + shortTime(row.createdAt) + "</td>" +
        '<td class="col-menu"><div class="row-menu">' + rowMenu(row, frozen) + "</div></td>" +
      "</tr>";
    }).join("") : '<tr><td colspan="8" class="table-empty">Chưa có yêu cầu nạp tiền nào từ khách.</td></tr>';

    var all = document.getElementById("topup-all");
    if (all) all.checked = topupIds.length > 0 && topupIds.every(function (id) { return selected[id]; });

    var summary = document.getElementById("topupSummary");
    if (summary) {
      var pendingRows = rows.filter(function (r) { return (r.status || "pending") === "pending"; });
      var total = pendingRows.reduce(function (s, r) { return s + amountOf(r.amount); }, 0);
      summary.textContent = pendingRows.length + " yêu cầu đang chờ · tổng " + money2(total) +
        " · " + rows.length + " yêu cầu tổng";
    }
    var navTopup = document.getElementById("navTopupCount");
    if (navTopup) {
      navTopup.textContent = String(rows.filter(function (r) { return (r.status || "pending") === "pending"; }).length);
    }
    syncBulkBar();
  }

  function renderWithdraw() {
    var body = document.getElementById("withdraw-body");
    if (!body) return;
    var rows = requestRows("withdraw");
    withdrawIds = rows.map(function (r) { return r.id; });

    body.innerHTML = rows.length ? rows.map(function (row) {
      var status = row.status || "pending";
      var account = accountById(row.userId);
      var frozen = !!(account && account.frozen);
      var name = account ? account.name : row.customerName;
      return '<tr data-id="' + row.id + '" data-user="' + row.userId + '" data-member="' + escAttr(name) + '">' +
        '<td class="mono">' + row.id + "</td>" +
        "<td><strong>" + escAttr(name) + "</strong>" +
          (frozen ? ' <span class="chip chip--frozen">Đã đóng băng</span>' : "") + "</td>" +
        '<td class="num">' + money2(amountOf(row.amount)) + "</td>" +
        "<td>" + escAttr(row.method || row.bank || "—") + "</td>" +
        "<td>" + statusChip(status) +
          (status === "rejected" && row.reason ? '<div class="row-note">' + escAttr(row.reason) + "</div>" : "") + "</td>" +
        "<td>" + shortTime(row.createdAt) + "</td>" +
        '<td class="col-menu"><div class="row-menu">' + rowMenu(row, frozen) + "</div></td>" +
      "</tr>";
    }).join("") : '<tr><td colspan="7" class="table-empty">Chưa có yêu cầu rút tiền nào từ khách.</td></tr>';

    var summary = document.getElementById("withdrawSummary");
    if (summary) {
      var pendingRows = rows.filter(function (r) { return (r.status || "pending") === "pending"; });
      summary.textContent = pendingRows.length + " yêu cầu đang chờ xử lý · " + rows.length + " yêu cầu tổng";
    }
    var navWithdraw = document.getElementById("navWithdrawCount");
    if (navWithdraw) {
      navWithdraw.textContent = String(rows.filter(function (r) { return (r.status || "pending") === "pending"; }).length);
    }
  }

  function syncBulkBar() {
    var bar = document.getElementById("topup-bulk");
    var count = document.getElementById("topup-bulk-count");
    if (!bar) return;
    var n = Object.keys(selected).filter(function (k) { return selected[k]; }).length;
    bar.hidden = n === 0;
    if (count) count.textContent = String(n);
  }

  function closeMenus() {
    Array.prototype.forEach.call(document.querySelectorAll(".row-menu__list"), function (list) {
      list.hidden = true;
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-menu]"), function (btn) {
      btn.setAttribute("aria-expanded", "false");
    });
  }

  /* bảng yêu cầu (nạp/rút): mở menu ⋮ của dòng và giao tác vụ cho handler riêng */
  function bindRequestTable(bodyId, onAct) {
    var body = document.getElementById(bodyId);
    if (!body) return;
    body.addEventListener("click", function (e) {
      var menuBtn = e.target.closest("[data-menu]");
      if (menuBtn) {
        e.stopPropagation();
        var list = menuBtn.nextElementSibling;
        var wasOpen = !list.hidden;
        closeMenus();
        if (!wasOpen) { list.hidden = false; menuBtn.setAttribute("aria-expanded", "true"); }
        return;
      }
      var actBtn = e.target.closest("[data-act]");
      if (!actBtn) return;
      e.stopPropagation();
      var row = actBtn.closest("tr");
      closeMenus();
      onAct(actBtn.getAttribute("data-act"), row.getAttribute("data-id"), row.getAttribute("data-user"));
    });
  }

  /* duyệt / từ chối thật: ghi trạng thái vào yêu cầu của khách + một dòng sổ cái khi duyệt */
  /* duyệt/từ chối: truyền kèm phiên bản đã đọc lúc mở hộp xác nhận để phát hiện
     admin khác vừa xử lý cùng yêu cầu; mỗi yêu cầu chỉ ghi được một lần */
  function reviewIds(ids, status, reason, versions) {
    var done = 0, firstError = "";
    ids.forEach(function (id) {
      var row = requestIndex[id];
      if (!row) return;
      var result = F.reviewRequest(row.userId, id, status, {
        reason: reason,
        expectedVersion: versions && versions[id] != null ? versions[id] : undefined
      });
      if (result && result.error) { if (!firstError) firstError = result.error; return; }
      done++;
    });
    selected = {};
    renderTopup();
    renderWithdraw();
    renderDashboard();
    if (done && !firstError) {
      adminToast(status === "approved"
        ? "Đã duyệt " + done + " yêu cầu và cập nhật số dư khách."
        : "Đã từ chối " + done + " yêu cầu.");
      return;
    }
    if (done) {
      adminToast("Đã xử lý " + done + "/" + ids.length + " yêu cầu. " + firstError);
      return;
    }
    if (firstError) adminToast(firstError);
  }

  function askReason(ids, type) {
    if (!ids.length) return;
    openModal({
      title: "Từ chối " + ids.length + " yêu cầu " + (type === "withdraw" ? "rút tiền" : "nạp tiền"),
      bodyHtml: amodalField("Lý do từ chối (khách sẽ thấy)", "reason", ""),
      okLabel: "Từ chối yêu cầu",
      onSubmit: function (v) {
        if (!v.reason || v.reason.length < 3) {
          adminToast("Nhập lý do từ chối (ít nhất 3 ký tự).");
          return false;
        }
        reviewIds(ids, "rejected", v.reason);
      }
    });
  }

  /* hộp xác nhận trước khi duyệt — nạp thì cộng vào ví, rút thì trừ khỏi ví.
     Một chỗ dựng chung: số yêu cầu, tổng tiền, danh sách mã; rút thì thêm ví còn lại của khách. */
  var APPROVE_UI = {
    topup: { noun: "nạp", verb: "cộng", prep: "vào", link: "cho", prefix: "", title: "Xác nhận duyệt", ok: "Duyệt và cộng" },
    withdraw: { noun: "rút", verb: "trừ", prep: "khỏi", link: "để chi cho", prefix: "-", title: "Xác nhận chi", ok: "Chi" }
  };

  function requestRowsHtml(rows, prefix) {
    return rows.slice(0, 8).map(function (r) {
      return '<div class="amodal__row"><span>' + r.id + " · " + escAttr(r.customerName) +
        "</span><b>" + prefix + money2(amountOf(r.amount)) + "</b></div>";
    }).join("") + (rows.length > 8
      ? '<div class="amodal__row"><span>…</span><b>+' + (rows.length - 8) + " yêu cầu</b></div>"
      : "");
  }

  /* ví từng khách sau khi chi: "$X → $Y", hoặc "$X khả dụng · cần $Y" khi không đủ */
  function walletImpact(rows) {
    var before = {}, spent = {}, after = {};
    rows.forEach(function (r) {
      if (before[r.userId] == null) {
        before[r.userId] = (F.balanceOf(r.userId) || {}).available || 0;
        after[r.userId] = before[r.userId];
      }
      spent[r.userId] = (spent[r.userId] || 0) + amountOf(r.amount);
      after[r.userId] -= amountOf(r.amount);
    });
    var short = Object.keys(after).filter(function (uid) { return after[uid] < 0; });
    return {
      rows: Object.keys(after).map(function (uid) {
        var account = accountById(uid);
        var value = short.indexOf(uid) !== -1
          ? money2(before[uid]) + " khả dụng · cần " + money2(spent[uid])
          : money2(before[uid]) + " → " + money2(after[uid]);
        return '<div class="amodal__row"><span>Ví ' + escAttr(account ? account.name : "khách") +
          "</span><b>" + value + "</b></div>";
      }).join(""),
      warning: short.length
        ? '<p class="amodal__note amodal__note--bad">Số dư khả dụng không đủ cho ' + short.length +
          " khách — bấm xác nhận sẽ bị chặn, không trừ tiền.</p>"
        : ""
    };
  }

  function confirmApprove(ids, type) {
    var ui = APPROVE_UI[type];
    var rows = ids.map(function (id) { return requestIndex[id] || null; })
      .filter(function (r) { return !!r; });
    var pending = rows.filter(function (r) { return (r.status || "pending") === "pending"; });
    if (!pending.length) {
      adminToast("Không còn yêu cầu " + ui.noun + " nào chờ duyệt.");
      return;
    }
    var total = pending.reduce(function (sum, r) { return sum + amountOf(r.amount); }, 0);
    var skipped = rows.length - pending.length;
    var impact = type === "withdraw" ? walletImpact(pending) : { rows: "", warning: "" };

    openModal({
      title: ui.title + " " + pending.length + " yêu cầu " + ui.noun,
      bodyHtml:
        '<p class="amodal__note">Sẽ ' + ui.verb + " <b>" + money2(total) + "</b> " + ui.prep +
          " ví khách " + ui.link + " <b>" + pending.length + " yêu cầu</b>" +
          (skipped ? " (" + skipped + " yêu cầu đã xử lý sẽ được bỏ qua)" : "") +
          ". Mỗi yêu cầu ghi một dòng sổ cái ngay khi xác nhận, không tự hoàn tác được.</p>" +
        '<div class="amodal__list">' + requestRowsHtml(pending, ui.prefix) + impact.rows + "</div>" +
        impact.warning,
      okLabel: ui.ok + " " + money2(total),
      onSubmit: function () {
        /* gửi kèm đúng phiên bản đã hiển thị trong hộp xác nhận */
        var versions = {};
        pending.forEach(function (r) { versions[r.id] = Number(r.version) || 0; });
        reviewIds(pending.map(function (r) { return r.id; }), "approved", null, versions);
      }
    });
  }

  function toggleFreeze(keys) {
    var state = adminState();
    var frozenNow = 0, thawedNow = 0;
    keys.forEach(function (key) {
      var acc = F.accounts().filter(function (a) { return a.id === key || a.name === key; })[0] || null;
      var wasFrozen = acc ? !!acc.frozen : state.frozen.indexOf(key) !== -1;
      if (acc) F.setFrozen(acc.id, !wasFrozen);
      var at = state.frozen.indexOf(key);
      if (wasFrozen) { if (at !== -1) state.frozen.splice(at, 1); thawedNow++; }
      else { if (at === -1) state.frozen.push(key); frozenNow++; }
    });
    commitState(state);
    renderTopup();
    renderCustomers();
    if (frozenNow) adminToast("Đã đóng băng " + frozenNow + " tài khoản — khách bị chặn đăng nhập ngay.");
    if (thawedNow) adminToast("Đã bỏ đóng băng " + thawedNow + " tài khoản.");
  }

  function selectedIds() {
    return Object.keys(selected).filter(function (k) { return selected[k]; });
  }

  bindRequestTable("topup-body", function (act, id, userId) {
    if (act === "approve") confirmApprove([id], "topup");
    if (act === "reject") askReason([id], (requestIndex[id] || {}).type);
    if (act === "freeze" && userId) toggleFreeze([userId]);
  });

  var topupBody = document.getElementById("topup-body");
  if (topupBody) {
    topupBody.addEventListener("change", function (e) {
      var check = e.target.closest(".row-check");
      if (!check) return;
      selected[check.getAttribute("data-id")] = check.checked;
      var all = document.getElementById("topup-all");
      if (all) all.checked = topupIds.length > 0 && topupIds.every(function (id) { return selected[id]; });
      syncBulkBar();
    });
  }

  var selectAll = document.getElementById("topup-all");
  if (selectAll) {
    selectAll.addEventListener("change", function () {
      topupIds.forEach(function (id) { selected[id] = selectAll.checked; });
      renderTopup();
    });
  }

  var bulkBar = document.getElementById("topup-bulk");
  if (bulkBar) {
    bulkBar.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-bulk]");
      if (!btn) return;
      var ids = selectedIds();
      if (!ids.length) return;
      var act = btn.getAttribute("data-bulk");
      if (act === "approve") { confirmApprove(ids, "topup"); return; }
      if (act === "reject") { askReason(ids); return; }
      if (act === "freeze") {
        var users = ids.map(function (id) { return (requestIndex[id] || {}).userId; })
          .filter(function (u, i, arr) { return u && arr.indexOf(u) === i; });
        toggleFreeze(users);
      }
      selected = {};
      renderTopup();
    });
  }

  /* ---------- rút tiền: cùng bộ tác vụ trên yêu cầu thật ---------- */
  bindRequestTable("withdraw-body", function (act, id, userId) {
    if (act === "approve") confirmApprove([id], "withdraw");
    if (act === "reject") askReason([id], "withdraw");
    if (act === "freeze" && userId) toggleFreeze([userId]);
  });

  /* ---------- hộp thư CSKH: đọc và trả lời hội thoại thật của khách ---------- */
  var inboxUser = null;

  function renderInbox() {
    if (!F || !F.allChats) return;
    var chats = F.allChats();
    var listEl = document.getElementById("inboxList");
    var summary = document.getElementById("inboxSummary");
    var navBadge = document.getElementById("navInboxCount");
    var unreadChats = chats.filter(function (c) { return c.unread > 0; }).length;

    if (summary) {
      summary.textContent = chats.length + " hội thoại · " + unreadChats + " chưa đọc" +
        (chats.length ? " · mới nhất " + shortTime(chats[0].lastAt) : "");
    }
    if (navBadge) navBadge.textContent = String(unreadChats);

    if (inboxUser && !chats.some(function (c) { return c.userId === inboxUser; })) inboxUser = null;

    if (listEl) {
      listEl.innerHTML = chats.length ? chats.map(function (c) {
        return '<button type="button" class="inbox__item' + (c.userId === inboxUser ? " is-active" : "") +
          '" data-user="' + c.userId + '" role="listitem">' +
          '<span class="inbox__who"><b>' + escAttr(c.name) + "</b>" +
            "<span>" + escAttr(c.phone || "không có SĐT") + "</span></span>" +
          '<span class="inbox__last">' +
            (c.lastFrom === "admin" ? "CSKH: " : c.lastFrom === "bot" ? "Bot: " : "") +
            escAttr(String(c.lastText || "").slice(0, 60)) + "</span>" +
          '<span class="inbox__meta"><span>' + shortTime(c.lastAt) + "</span>" +
            (c.unread ? '<span class="inbox__badge">' + c.unread + "</span>" : "") +
          "</span></button>";
      }).join("") : '<div class="table-empty">Chưa có hội thoại nào từ khách.</div>';
    }

    renderInboxThread(chats.filter(function (c) { return c.userId === inboxUser; })[0] || null);
  }

  function fileSizeLabel(bytes) {
    var n = Number(bytes) || 0;
    if (n < 1024) return n + " B";
    if (n < 1048576) return Math.max(1, Math.round(n / 1024)) + " KB";
    return (n / 1048576).toFixed(1) + " MB";
  }

  /* nội dung một tin trong hộp thư: ảnh, tài liệu (bấm để tải) và chữ kèm theo */
  function inboxMessageBody(m) {
    var html = "";
    var pic = m.image || (m.kind === "image" ? m.data : "");
    if (pic) {
      html += '<img class="inbox__img" src="' + pic + '" alt="' + escAttr(m.name || "Ảnh") + '">';
    } else if (m.kind === "file" && m.data) {
      html += '<a class="inbox__file" href="' + m.data + '" download="' + escAttr(m.name || "tệp") + '">' +
        "<span>📄 " + escAttr(m.name || "tệp") + "</span>" +
        '<span class="inbox__file-size">' + fileSizeLabel(m.size) + "</span></a>";
    }
    if (m.text) html += "<span>" + escAttr(m.text) + "</span>";
    return html || '<span class="inbox__file-size">(không có nội dung)</span>';
  }

  function renderInboxThread(chat) {
    var head = document.getElementById("inboxHead");
    var box = document.getElementById("inboxMessages");
    var form = document.getElementById("inboxForm");
    if (!head || !box || !form) return;

    if (!chat) {
      head.innerHTML = "<b>Chọn một hội thoại bên trái</b>";
      box.innerHTML = '<div class="table-empty">Hội thoại của khách sẽ hiện ở đây.</div>';
      form.hidden = false;
      setComposeEnabled(false);
      return;
    }

    head.innerHTML = "<b>" + escAttr(chat.name) + "</b> · " + escAttr(chat.phone || "—") +
      " · " + chat.count + " tin nhắn · khách nhắn cuối " + shortTime(chat.lastAt);

    var agentName = escAttr((F.currentUser() || {}).name || "");
    box.innerHTML = chat.messages.map(function (m) {
      var fromAdmin = m.from === "admin";
      var who = fromAdmin
        ? "CSKH · " + agentName
        : (m.from === "bot" ? "Bot tự động" : "Khách");
      return '<div class="inbox__msg' + (fromAdmin ? " inbox__msg--mine" : "") + '">' +
        '<div class="inbox__bubble">' + inboxMessageBody(m) + "</div>" +
        '<span class="inbox__stamp">' + who + " · " + shortTime(m.at) + "</span></div>";
    }).join("");
    box.scrollTop = box.scrollHeight;
    form.hidden = false;
    setComposeEnabled(!READ_ONLY);
  }

  /* khung soạn tin luôn hiện; chỉ khoá lại khi chưa chọn hội thoại hoặc ở chế độ chỉ xem */
  function setComposeEnabled(on) {
    var input = document.getElementById("inboxInput");
    var attach = document.getElementById("inboxAttach");
    var send = document.getElementById("inboxSend");
    var idle = "Chọn hội thoại bên trái để trả lời…";
    if (input) {
      input.disabled = !on;
      if (on) input.placeholder = "Trả lời khách hoặc gửi ảnh, tài liệu…";
      else input.placeholder = idle;
    }
    if (attach) { attach.disabled = !on; attach.title = on ? "Gửi ảnh hoặc tài liệu (tối đa 900 KB)" : idle; }
    if (send) send.disabled = !on;
  }

  var inboxListEl = document.getElementById("inboxList");
  if (inboxListEl) {
    inboxListEl.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-user]");
      if (!btn) return;
      inboxUser = btn.getAttribute("data-user");
      inboxPendingFile = null;
      if (F.markChatSeen) F.markChatSeen(inboxUser);
      paintPendingFile();
      renderInbox();
    });
  }

  /* ---------- gửi ảnh / tài liệu trong hội thoại ---------- */
  var inboxPendingFile = null;

  function paintPendingFile() {
    var box = document.getElementById("inboxPending");
    if (!box) return;
    box.hidden = !inboxPendingFile;
    if (!inboxPendingFile) { box.innerHTML = ""; return; }
    box.innerHTML = '<span class="inbox__chip">' +
      (inboxPendingFile.kind === "image"
        ? '<img class="inbox__chip-img" src="' + inboxPendingFile.data + '" alt="">'
        : '<span>📄</span>') +
      '<span class="inbox__chip-name">' + escAttr(inboxPendingFile.name) + "</span>" +
      '<span class="inbox__chip-size">' + fileSizeLabel(inboxPendingFile.size) + "</span>" +
      '<button class="inbox__chip-x" type="button" id="inboxPendingX" aria-label="Bỏ tệp">×</button></span>';
    var x = document.getElementById("inboxPendingX");
    if (x) x.addEventListener("click", function () { inboxPendingFile = null; paintPendingFile(); });
  }

  /* ảnh: thu nhỏ còn tối đa 1200px và nén JPEG để vừa bộ nhớ localStorage */
  function prepareAttachment(file) {
    var reader = new FileReader();
    if (!/^image\//.test(file.type || "")) {
      reader.onload = function () {
        inboxPendingFile = { kind: "file", name: file.name, size: file.size, type: file.type || "", data: reader.result };
        paintPendingFile();
      };
      reader.readAsDataURL(file);
      return;
    }
    var img = new Image();
    reader.onload = function () {
      img.onload = function () {
        var scale = Math.min(1, 1200 / Math.max(img.width, img.height));
        var canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale) || 1;
        canvas.height = Math.round(img.height * scale) || 1;
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        var data = canvas.toDataURL("image/jpeg", 0.8);
        inboxPendingFile = { kind: "image", name: file.name, size: Math.round(data.length * 0.75), type: "image/jpeg", data: data };
        paintPendingFile();
      };
      img.onerror = function () {
        inboxPendingFile = { kind: "image", name: file.name, size: file.size, type: file.type, data: reader.result };
        paintPendingFile();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  var inboxAttachBtn = document.getElementById("inboxAttach");
  var inboxFileInput = document.getElementById("inboxFile");
  if (inboxAttachBtn && inboxFileInput) {
    inboxAttachBtn.addEventListener("click", function () { inboxFileInput.click(); });
    inboxFileInput.addEventListener("change", function () {
      var file = inboxFileInput.files && inboxFileInput.files[0];
      inboxFileInput.value = "";
      if (!file) return;
      if (READ_ONLY) { adminToast("Bạn đang ở chế độ chỉ xem — không thể gửi tệp."); return; }
      if (file.size > 900 * 1024) { adminToast("Tệp vượt quá 900 KB — chọn tệp nhỏ hơn."); return; }
      prepareAttachment(file);
    });
  }

  var inboxForm = document.getElementById("inboxForm");
  if (inboxForm) {
    inboxForm.addEventListener("submit", function (e) {
      e.preventDefault();
      if (READ_ONLY) { adminToast("Bạn đang ở chế độ chỉ xem — không thể trả lời."); return; }
      var input = document.getElementById("inboxInput");
      if (!input || !inboxUser) return;
      var att = inboxPendingFile;
      var result = F.sendAgentMessage(inboxUser, input.value, att);
      if (result && result.error) { adminToast(result.error); return; }
      input.value = "";
      inboxPendingFile = null;
      paintPendingFile();
      renderInbox();
      adminToast(att ? "Đã gửi tệp \"" + att.name + "\" tới khách." : "Đã gửi trả lời tới khách.");
    });
  }

  var inboxRefreshBtn = document.getElementById("inboxRefresh");
  if (inboxRefreshBtn) {
    inboxRefreshBtn.addEventListener("click", function () {
      renderInbox();
      adminToast("Đã làm mới hộp thư.");
    });
  }

  /* tự làm mới khi đang mở tab hộp thư (khách nhắn / bot trả lời) */
  setInterval(function () {
    var sec = document.getElementById("tab-inbox");
    if (!sec || !sec.classList.contains("is-active")) return;
    var input = document.getElementById("inboxInput");
    var typing = document.activeElement === input && input && input.value;
    if (typing) return;
    renderInbox();
  }, 6000);

  document.addEventListener("click", function (e) {
    if (!e.target.closest(".row-menu")) closeMenus();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeMenus();
  });

  /* ---------- thành viên: nút đóng băng tài khoản ---------- */
  function memberRows() {
    return Array.prototype.slice.call(document.querySelectorAll("#tab-members tbody tr[data-member]"));
  }

  function renderMembers() {
    var rows = memberRows();
    if (!rows.length) return;
    var state = adminState();

    rows.forEach(function (tr) {
      var member = tr.getAttribute("data-member");
      var frozen = state.frozen.indexOf(member) !== -1;

      var status = tr.querySelector(".m-status");
      if (status) {
        status.innerHTML = frozen
          ? '<span class="chip chip--muted">Tạm khoá</span>'
          : '<span class="chip chip--ok">Đang hoạt động</span>';
      }

      var actions = tr.querySelector(".m-actions");
      if (actions) {
        actions.innerHTML =
          '<button class="btn btn--ghost ' + (frozen ? "btn--ghost-ok" : "btn--ghost-danger") + '" data-mact="freeze" ' +
            'title="' + (frozen ? "Mở lại tài khoản này" : "Đóng băng tài khoản này") + '">' +
            (frozen ? "Bỏ đóng băng" : "Đóng băng") + "</button>";
      }

      var nameCell = tr.querySelector(".m-name");
      if (nameCell) {
        var chip = nameCell.querySelector(".chip--frozen");
        if (frozen && !chip) {
          nameCell.insertAdjacentHTML("beforeend", ' <span class="chip chip--frozen">Đã đóng băng</span>');
        } else if (!frozen && chip) {
          chip.remove();
        }
      }
    });
  }

  var membersBody = document.querySelector("#tab-members tbody");
  if (membersBody) {
    membersBody.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-mact]");
      if (!btn) return;
      if (btn.getAttribute("data-mact") !== "freeze") return;
      e.stopPropagation();
      var tr = btn.closest("tr");
      var target = tr.getAttribute("data-uid") || tr.getAttribute("data-member");
      if (!target) return;
      toggleFreeze([target]);
    });
  }

  /* ---------- quản lý sản phẩm (dùng chung danh mục với trang khách) ---------- */
  function productList() {
    return F && F.products ? F.products() : [];
  }

  function saveProducts(list) {
    if (F && F.saveProducts) F.saveProducts(list);
  }

  function vnd(value) {
    var n = Math.round(Number(value) * 100) / 100;
    if (!isFinite(n)) n = 0;
    var parts = String(n).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return "$" + parts.join(",");
  }

  function findProduct(list, id) {
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) return i; }
    return -1;
  }

  var productBody = document.getElementById("productBody");
  var productForm = document.getElementById("productForm");
  var productPanel = document.getElementById("productFormPanel");
  var editingId = null;

  function renderProducts() {
    if (!productBody) return;
    var list = productList();

    productBody.innerHTML = list.map(function (p) {
      var active = p.status !== "hidden";
      return '<tr data-pid="' + p.id + '">' +
        '<td><img class="product-thumb" src="' + p.img + '" alt="' + p.name + '"></td>' +
        '<td><strong>' + p.name + '</strong><span class="product-sub">' + p.cat + " · Mã " + p.id + "</span></td>" +
        "<td>" + p.brand + "</td>" +
        '<td class="num">' + vnd(p.price) + "</td>" +
        '<td class="num">' + vnd(p.comm) + "</td>" +
        '<td><button class="chip ' + (active ? "chip--ok" : "chip--muted") + '" data-pact="toggle" data-pid="' + p.id + '">' +
          (active ? "Đang bán" : "Đang ẩn") + "</button></td>" +
        '<td><div class="row-actions">' +
          '<button class="btn btn--ghost" data-pact="edit" data-pid="' + p.id + '">Sửa</button>' +
          '<button class="btn btn--ghost btn--ghost-danger" data-pact="delete" data-pid="' + p.id + '">Xoá</button>' +
        "</div></td>" +
      "</tr>";
    }).join("");

    var activeCount = list.filter(function (p) { return p.status !== "hidden"; }).length;
    var summary = document.getElementById("productSummary");
    if (summary) {
      summary.textContent = list.length + " sản phẩm · " + activeCount + " đang bán · " +
        (list.length - activeCount) + " đang ẩn";
    }
    var badge = document.getElementById("navProductCount");
    if (badge) badge.textContent = String(list.length);

    var section = document.getElementById("tab-products");
    if (section && section.classList.contains("is-active")) applyFilters(section);
  }

  function openProductForm(item) {
    if (!productForm || !productPanel) return;
    editingId = item ? item.id : null;
    document.getElementById("productFormTitle").textContent = item ? "Sửa sản phẩm" : "Thêm sản phẩm";
    document.getElementById("pf-name").value = item ? item.name : "";
    document.getElementById("pf-brand").value = item ? item.brand : "";
    document.getElementById("pf-cat").value = item ? item.cat : "Áo";
    document.getElementById("pf-price").value = item ? item.price : "";
    document.getElementById("pf-comm").value = item ? item.comm : "";
    document.getElementById("pf-img").value = item ? item.img : "assets/img/f21/products/p1.jpg";
    document.getElementById("pf-status").value = item && item.status === "hidden" ? "hidden" : "active";
    productPanel.hidden = false;
    if (productPanel.scrollIntoView) productPanel.scrollIntoView({ behavior: "smooth", block: "center" });
    document.getElementById("pf-name").focus();
  }

  function closeProductForm() {
    editingId = null;
    if (productPanel) productPanel.hidden = true;
    if (productForm) productForm.reset();
  }

  var addProductBtn = document.getElementById("productAdd");
  if (addProductBtn) {
    addProductBtn.addEventListener("click", function () {
      setTab("products");
      openProductForm(null);
    });
  }

  var cancelProductBtn = document.getElementById("productCancel");
  if (cancelProductBtn) cancelProductBtn.addEventListener("click", closeProductForm);

  if (productForm) {
    productForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = document.getElementById("pf-name").value.trim();
      var brand = document.getElementById("pf-brand").value.trim();
      var price = Number(document.getElementById("pf-price").value);
      var comm = Number(document.getElementById("pf-comm").value) || 0;
      var img = document.getElementById("pf-img").value.trim() || "assets/img/f21/products/p1.jpg";

      if (!name || !brand) { adminToast("Nhập tên và thương hiệu sản phẩm."); return; }
      if (!price || price <= 0) { adminToast("Giá phải lớn hơn 0."); return; }
      if (!/^(https?:)?\/\//.test(img) && !/\.(jpg|jpeg|png|webp|svg)$/i.test(img)) {
        adminToast("Ảnh phải là đường dẫn .jpg/.png/.webp/.svg");
        return;
      }

      var list = productList();
      var payload = {
        name: name,
        brand: brand,
        cat: document.getElementById("pf-cat").value,
        price: price,
        comm: comm,
        img: img,
        status: document.getElementById("pf-status").value
      };

      if (editingId) {
        var at = findProduct(list, editingId);
        if (at !== -1) list[at] = Object.assign({}, list[at], payload);
        adminToast("Đã cập nhật sản phẩm.");
      } else {
        payload.id = "SP-" + String(Date.now()).slice(-5);
        payload.createdAt = new Date().toISOString();
        list.unshift(payload);
        adminToast("Đã thêm sản phẩm mới.");
      }

      saveProducts(list);
      closeProductForm();
      renderProducts();
    });
  }

  if (productBody) {
    productBody.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-pact]");
      if (!btn) return;
      var id = btn.getAttribute("data-pid");
      var act = btn.getAttribute("data-pact");
      var list = productList();
      var at = findProduct(list, id);
      if (at === -1) return;

      if (act === "edit") openProductForm(list[at]);

      if (act === "toggle") {
        list[at].status = list[at].status === "hidden" ? "active" : "hidden";
        saveProducts(list);
        renderProducts();
        adminToast(list[at].status === "hidden" ? "Đã ẩn sản phẩm." : "Đã mở bán sản phẩm.");
      }

      if (act === "delete") {
        if (!window.confirm('Xoá sản phẩm "' + list[at].name + '"?')) return;
        list.splice(at, 1);
        saveProducts(list);
        renderProducts();
        adminToast("Đã xoá sản phẩm.");
      }
    });
  }

  /* ---------- kích hoạt toàn bộ nút quản trị ---------- */
  function saveExtra(patch) {
    var state = adminState();
    Object.keys(patch).forEach(function (k) { state[k] = patch[k]; });
    commitState(state);
    return state;
  }

  function csvCell(v) {
    return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
  }
  function toCsv(rows) {
    return rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n");
  }
  function downloadFile(name, text) {
    var blob = new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 800);
  }

  /* ---------- modal dùng chung ---------- */
  var modalEl = null;
  function amodalField(label, key, value, type) {
    return '<label class="amodal__field"><span>' + label + '</span><input data-field="' + key + '" type="' +
      (type || "text") + '" value="' + (value || "") + '"></label>';
  }
  function amodalSelect(label, key, options, value) {
    return '<label class="amodal__field"><span>' + label + '</span><select data-field="' + key + '">' +
      options.map(function (o) {
        return '<option' + (o === value ? " selected" : "") + ">" + o + "</option>";
      }).join("") + "</select></label>";
  }
  function closeModal() { if (modalEl) modalEl.classList.remove("is-open"); }
  function openModal(opts) {
    if (!modalEl) {
      modalEl = document.createElement("div");
      modalEl.className = "amodal";
      modalEl.innerHTML = '<div class="amodal__card" role="dialog" aria-modal="true">' +
        '<div class="amodal__head"><h3></h3><button class="amodal__x" type="button" aria-label="Đóng">×</button></div>' +
        '<div class="amodal__body"></div>' +
        '<div class="amodal__foot"><button class="btn amodal__ok" type="button">Lưu</button>' +
        '<button class="btn btn--ghost amodal__cancel" type="button">Huỷ</button></div></div>';
      document.body.appendChild(modalEl);
      modalEl.addEventListener("click", function (e) { if (e.target === modalEl) closeModal(); });
      modalEl.querySelector(".amodal__x").addEventListener("click", closeModal);
      modalEl.querySelector(".amodal__cancel").addEventListener("click", closeModal);
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeModal(); });
    }
    modalEl.querySelector("h3").textContent = opts.title;
    modalEl.querySelector(".amodal__body").innerHTML = opts.bodyHtml;
    var ok = modalEl.querySelector(".amodal__ok");
    ok.textContent = opts.okLabel || "Lưu";
    ok.disabled = false;
    ok.onclick = function () {
      if (ok.disabled) return;  /* khoá ngay sau lần bấm đầu: không gửi hai lần */
      ok.disabled = true;
      var vals = {};
      Array.prototype.forEach.call(modalEl.querySelectorAll("[data-field]"), function (f) {
        vals[f.getAttribute("data-field")] = f.value.trim();
      });
      if (opts.onSubmit && opts.onSubmit(vals) === false) { ok.disabled = false; return; }
      closeModal();
    };
    modalEl.classList.add("is-open");
    var first = modalEl.querySelector("[data-field]");
    if (first) setTimeout(function () { first.focus(); }, 30);
  }

  /* ---------- tổng quan: xuất báo cáo CSV ---------- */
  var exportReportBtn = document.getElementById("exportReport");
  if (exportReportBtn) {
    exportReportBtn.addEventListener("click", function () {
      var rows = [["Chỉ số", "Giá trị", "Ghi chú"]];
      Array.prototype.forEach.call(document.querySelectorAll("#tab-dashboard .kpi"), function (k) {
        rows.push([
          k.querySelector(".kpi__label").textContent,
          k.querySelector(".kpi__value").textContent,
          k.querySelector(".kpi__foot").textContent
        ]);
      });
      rows.push([]);
      rows.push(["Ngày", "Doanh thu"]);
      Array.prototype.forEach.call(document.querySelectorAll("#tab-dashboard .chart__col"), function (c) {
        rows.push([c.querySelector(".chart__x").textContent, c.querySelector(".chart__bar span").textContent]);
      });
      downloadFile("bao-cao-forever21.csv", toCsv(rows));
      adminToast("Đã xuất báo cáo CSV.");
    });
  }

  /* ---------- rút tiền: xuất danh sách CSV ---------- */
  var exportWithdrawBtn = document.getElementById("exportWithdraw");
  if (exportWithdrawBtn) {
    exportWithdrawBtn.addEventListener("click", function () {
      var rows = [["Mã", "Thành viên", "Số tiền", "Phương thức", "Trạng thái", "Thời gian"]];
      Array.prototype.forEach.call(document.querySelectorAll("#tab-withdraw tbody tr"), function (tr) {
        rows.push(Array.prototype.map.call(tr.children, function (td) { return td.textContent.trim(); }));
      });
      downloadFile("rut-tien-forever21.csv", toCsv(rows));
      adminToast("Đã xuất danh sách rút tiền.");
    });
  }

  /* ---------- thành viên: thêm mới ---------- */
  var addMemberBtn = document.getElementById("addMember");
  if (addMemberBtn) {
    addMemberBtn.addEventListener("click", function () {
      openModal({
        title: "Thêm khách hàng",
        bodyHtml: '<div class="amodal__grid">' +
          amodalField("Họ tên", "name", "") +
          amodalField("Điện thoại", "phone", "") +
          amodalField("Mật khẩu", "password", "123456", "password") +
          amodalSelect("Gắn mã giới thiệu", "ref", ["Khách lẻ (không mã)"].concat(saleCodes()), "Khách lẻ (không mã)") +
          "</div>",
        okLabel: "Thêm khách hàng",
        onSubmit: function (v) {
          var code = v.ref && v.ref !== "Khách lẻ (không mã)" ? v.ref.split(" · ")[0] : "";
          var result = F.createCustomer({ name: v.name, phone: v.phone, password: v.password, refCode: code });
          if (result.error) { adminToast(result.error); return false; }
          renderCustomers();
          adminToast('Đã thêm khách "' + v.name + '".');
        }
      });
    });
  }

  /* ---------- nạp tiền: duyệt tất cả ---------- */
  var approveAllBtn = document.getElementById("approveAllTopups");
  if (approveAllBtn) {
    approveAllBtn.addEventListener("click", function () {
      var ids = requestRows("topup")
        .filter(function (r) { return (r.status || "pending") === "pending"; })
        .map(function (r) { return r.id; });
      confirmApprove(ids, "topup");
    });
  }

  /* ---------- đơn hàng: chọn dòng + duyệt ---------- */
  var orderSection = document.getElementById("tab-orders");
  var ORDER_CHIPS = {
    pending: '<span class="chip chip--warn">Chờ duyệt</span>',
    processing: '<span class="chip">Đang xử lý</span>',
    delivered: '<span class="chip chip--ok">Đã giao</span>',
    refund: '<span class="chip chip--bad">Hoàn tiền</span>'
  };
  function orderRows() {
    return orderSection ? Array.prototype.slice.call(orderSection.querySelectorAll("tbody tr")) : [];
  }
  function orderCode(tr) {
    var cell = tr.querySelector(".mono");
    return cell ? cell.textContent.trim() : "";
  }
  function setOrderChip(tr, status) {
    var chip = tr.querySelector(".chip");
    if (chip && ORDER_CHIPS[status]) chip.outerHTML = ORDER_CHIPS[status];
  }
  function setupOrderCheckboxes() {
    if (!orderSection) return;
    var headRow = orderSection.querySelector("thead tr");
    if (!headRow || headRow.querySelector("#order-all")) return;
    headRow.insertAdjacentHTML("afterbegin", '<th class="col-check"><input type="checkbox" id="order-all" aria-label="Chọn tất cả đơn"></th>');
    orderRows().forEach(function (tr) {
      tr.insertAdjacentHTML("afterbegin", '<td class="col-check"><input type="checkbox" class="order-check" aria-label="Chọn đơn"></td>');
    });
    var all = document.getElementById("order-all");
    if (all) {
      all.addEventListener("change", function () {
        Array.prototype.forEach.call(orderSection.querySelectorAll(".order-check"), function (c) { c.checked = all.checked; });
      });
    }
  }
  function applyOrderStatus() {
    var saved = adminState().orderStatus || {};
    orderRows().forEach(function (tr) {
      var code = orderCode(tr);
      if (code && saved[code]) setOrderChip(tr, saved[code]);
    });
  }
  var approveOrdersBtn = document.getElementById("approveOrders");
  if (approveOrdersBtn) {
    approveOrdersBtn.addEventListener("click", function () {
      var picked = orderRows().filter(function (tr) {
        var box = tr.querySelector(".order-check");
        return box && box.checked;
      });
      if (!picked.length) { adminToast("Chọn đơn cần duyệt trước."); return; }
      var saved = Object.assign({}, adminState().orderStatus || {});
      picked.forEach(function (tr) {
        var code = orderCode(tr);
        saved[code] = "processing";
        setOrderChip(tr, "processing");
        var box = tr.querySelector(".order-check");
        if (box) box.checked = false;
      });
      saveExtra({ orderStatus: saved });
      adminToast("Đã duyệt " + picked.length + " đơn.");
    });
  }

  /* ---------- banner: đổi trạng thái + thêm mới ---------- */
  var bannerGridEl = document.getElementById("bannerGrid");
  function bannerList() {
    var saved = adminState().banners;
    if (Array.isArray(saved) && saved.length) return saved;
    return [
      { label: "Banner 1", src: "assets/img/f21/banner-1.jpg", on: true },
      { label: "Banner 2", src: "assets/img/f21/banner-2.jpg", on: true },
      { label: "Banner 3", src: "assets/img/f21/banner-3.jpg", on: true }
    ];
  }
  function renderBanners() {
    if (!bannerGridEl) return;
    var list = bannerList();
    bannerGridEl.innerHTML = list.map(function (b, i) {
      return '<div class="banner-card">' +
        '<img src="' + b.src + '" alt="' + b.label + '">' +
        '<div class="banner-card__body"><b>' + b.label + "</b>" +
          '<label class="switch"><input type="checkbox" data-banner="' + i + '"' + (b.on ? " checked" : "") +
          '><span class="switch__track"></span>Hiển thị</label>' +
        "</div></div>";
    }).join("");
    var sub = document.querySelector("#tab-banners .h-group p");
    if (sub) {
      var on = list.filter(function (b) { return b.on; }).length;
      sub.textContent = list.length + " banner · " + on + " đang hiển thị · tỉ lệ 1672 × 941";
    }
  }
  if (bannerGridEl) {
    bannerGridEl.addEventListener("change", function (e) {
      var box = e.target.closest("[data-banner]");
      if (!box) return;
      var list = bannerList().slice();
      list[Number(box.getAttribute("data-banner"))].on = box.checked;
      saveExtra({ banners: list });
      renderBanners();
      adminToast(box.checked ? "Đã bật hiển thị banner." : "Đã tắt hiển thị banner.");
    });
  }
  var addBannerBtn = document.getElementById("addBanner");
  if (addBannerBtn) {
    addBannerBtn.addEventListener("click", function () {
      openModal({
        title: "Tải banner mới",
        bodyHtml: '<div class="amodal__grid">' +
          amodalField("Tên banner", "label", "Banner " + (bannerList().length + 1)) +
          amodalField("Đường dẫn ảnh", "src", "assets/img/f21/banner-1.jpg") +
          '</div><p class="amodal__hint">Dùng ảnh có sẵn trong assets/img (tỉ lệ 1672 × 941).</p>',
        okLabel: "Thêm banner",
        onSubmit: function (v) {
          if (!v.label) { adminToast("Nhập tên banner."); return false; }
          if (!/\.(jpg|jpeg|png|webp|svg)$/i.test(v.src)) { adminToast("Đường dẫn ảnh không hợp lệ."); return false; }
          var list = bannerList().slice();
          list.push({ label: v.label, src: v.src, on: true });
          saveExtra({ banners: list });
          renderBanners();
          adminToast("Đã thêm banner mới.");
        }
      });
    });
  }

  /* ---------- cấp VIP: bật/tắt + lưu ---------- */
  function tiersOpen() {
    var state = adminState();
    return state.tiers || {};
  }
  var tierGridEl = document.getElementById("tierGrid");
  if (tierGridEl) {
    tierGridEl.addEventListener("change", function (e) {
      var box = e.target.closest("[data-tier]");
      if (!box) return;
      var map = Object.assign({}, tiersOpen());
      map[box.getAttribute("data-tier")] = box.checked;
      saveExtra({ tiers: map });
      adminToast((box.checked ? "Đã mở " : "Đã đóng ") + box.getAttribute("data-tier") + ".");
    });
  }
  var saveTiersBtn = document.getElementById("saveTiers");
  if (saveTiersBtn) {
    saveTiersBtn.addEventListener("click", function () { adminToast("Đã lưu cấu hình cấp VIP."); });
  }

  /* ---------- cài đặt: lưu và khôi phục ---------- */
  var settingsSection = document.getElementById("tab-settings");
  function settingFields() {
    if (!settingsSection) return [];
    return Array.prototype.slice.call(settingsSection.querySelectorAll(".field")).map(function (f) {
      var labelEl = f.querySelector("label");
      var input = f.querySelector("input, select, textarea");
      if (!input || input.type === "password" || f.closest("[data-no-save]")) return null;
      return labelEl && input ? { key: labelEl.textContent.trim(), input: input } : null;
    }).filter(Boolean);
  }
  function applySettings() {
    var saved = adminState().settings || {};
    settingFields().forEach(function (f) {
      if (!(f.key in saved)) return;
      if (f.input.type === "checkbox") f.input.checked = !!saved[f.key];
      else f.input.value = saved[f.key];
    });
  }
  var saveSettingsBtn = document.getElementById("saveSettings");
  if (saveSettingsBtn) {
    saveSettingsBtn.addEventListener("click", function () {
      var out = {};
      settingFields().forEach(function (f) {
        out[f.key] = f.input.type === "checkbox" ? f.input.checked : f.input.value;
      });
      saveExtra({ settings: out });
      adminToast("Đã lưu cài đặt hệ thống.");
    });
  }

  /* ---------- chuông thông báo ---------- */
  var bellBtn = document.querySelector('.topbar .icon-btn[aria-label="Thông báo"]');
  var notifEl = null;
  function closeNotif() { if (notifEl) notifEl.classList.remove("is-open"); }
  function pendingTopupCount() {
    return (F && F.allRequests ? F.allRequests("topup") : [])
      .filter(function (r) { return (r.status || "pending") === "pending"; }).length;
  }
  function chipsWith(rootSelector, text) {
    var root = document.querySelector(rootSelector);
    if (!root) return 0;
    return Array.prototype.filter.call(root.querySelectorAll(".chip"), function (c) {
      return c.textContent.indexOf(text) !== -1;
    }).length;
  }
  function toggleNotif() {
    if (!notifEl) {
      notifEl = document.createElement("div");
      notifEl.className = "notif";
      document.body.appendChild(notifEl);
      notifEl.addEventListener("click", function (e) {
        var item = e.target.closest("[data-notif]");
        if (!item) return;
        setTab(item.getAttribute("data-notif"));
        closeNotif();
      });
    }
    var hidden = productList().filter(function (p) { return p.status === "hidden"; }).length;
    notifEl.innerHTML =
      '<div class="notif__head">Thông báo vận hành</div>' +
      '<button class="notif__item" type="button" data-notif="topup"><span>Yêu cầu nạp chờ duyệt</span><b>' + pendingTopupCount() + "</b></button>" +
      '<button class="notif__item" type="button" data-notif="withdraw"><span>Yêu cầu rút chờ duyệt</span><b>' + chipsWith("#tab-withdraw", "Chờ duyệt") + "</b></button>" +
      '<button class="notif__item" type="button" data-notif="orders"><span>Đơn chờ duyệt</span><b>' + chipsWith("#tab-orders", "Chờ duyệt") + "</b></button>" +
      '<button class="notif__item" type="button" data-notif="products"><span>Sản phẩm đang ẩn</span><b>' + hidden + "</b></button>";

    var rect = bellBtn.getBoundingClientRect();
    notifEl.style.top = rect.bottom + 10 + "px";
    notifEl.style.left = Math.max(12, rect.right - 264) + "px";
    notifEl.classList.add("is-open");
  }
  if (bellBtn) {
    bellBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      toggleNotif();
    });
  }
  document.addEventListener("click", function (e) {
    if (notifEl && notifEl.classList.contains("is-open") && !e.target.closest(".notif")) closeNotif();
  });

  /* ---------- nút ngôn ngữ ---------- */
  var langBtn = document.getElementById("langBtn");
  if (langBtn) {
    langBtn.addEventListener("click", function () { adminToast("Trang quản trị đang hiển thị tiếng Việt."); });
  }

  /* ================= KHÁCH HÀNG · NHÂN SỰ · ĐƠN HÀNG (dữ liệu thật) ================= */
  function money2(v) { return vnd(Number(v) || 0); }

  function scopedCustomers() {
    var list = F ? F.customers() : [];
    return list;
  }

  function scopedOrders() {
    var list = F ? F.allOrders() : [];
    return list;
  }

  function saleCodes() {
    return (F ? F.sales() : []).map(function (s) {
      return s.code + " · " + s.name + (s.active === false ? " (đã ngừng)" : "");
    });
  }

  function refCell(code) {
    if (!code) return '<span class="chip chip--muted">Khách lẻ</span>';
    var s = F && F.findSale ? F.findSale(code) : null;
    return '<span class="code-pill">' + code + (s ? " · " + s.name : "") + "</span>";
  }

  function isFrozen(acc) {
    return !!(acc && acc.frozen);
  }

  function renderCustomers() {
    var body = document.getElementById("memberBody");
    if (!body) return;
    var list = scopedCustomers();
    var sub = document.querySelector("#tab-members .h-group p");
    if (sub) sub.textContent = list.length + " khách hàng · toàn hệ thống";

    if (!list.length) {
      body.innerHTML = '<tr><td colspan="8" class="table-empty">' +
        "Chưa có khách hàng nào đăng ký." +
        "</td></tr>";
      return;
    }

    body.innerHTML = list.map(function (c) {
      var frozen = isFrozen(c);
      return '<tr data-member="' + c.name + '" data-uid="' + c.id + '">' +
        '<td class="mono">' + c.id + "</td>" +
        '<td class="m-name"><strong>' + c.name + "</strong>" +
          (frozen ? ' <span class="chip chip--frozen">Đã đóng băng</span>' : "") + "</td>" +
        '<td class="mono">' + c.phone + "</td>" +
        "<td>" + refCell(c.refBy) + "</td>" +
        '<td class="num">' + (c.orderCount || 0) + "</td>" +
        '<td class="num">' + money2(c.total) + "</td>" +
        '<td class="m-status"><span class="chip ' + (frozen ? "chip--muted" : "chip--ok") + '">' +
          (frozen ? "Tạm khoá" : "Đang hoạt động") + "</span></td>" +
        '<td class="m-actions"><button class="btn btn--ghost ' + (frozen ? "btn--ghost-ok" : "btn--ghost-danger") +
          '" data-mact="freeze">' + (frozen ? "Bỏ đóng băng" : "Đóng băng") + "</button></td>" +
      "</tr>";
    }).join("");
  }

  function saleRowStats(code, rate) {
    var customers = (F ? F.customers() : []).filter(function (c) { return c.refBy === code; });
    var orders = (F ? F.allOrders() : []).filter(function (o) { return o.refBy === code; });
    var revenue = orders.reduce(function (s, o) { return s + (Number(o.amount) || 0); }, 0);
    var commission = revenue * (Number(rate) || 0) / 100;
    return { customers: customers.length, orders: orders.length, revenue: revenue, commission: commission };
  }

  function renderSales() {
    var body = document.getElementById("saleBody");
    if (!body) return;
    var list = F ? F.sales() : [];
    var badge = document.getElementById("navSaleCount");
    if (badge) badge.textContent = String(list.length);

    if (!list.length) {
      body.innerHTML = '<tr><td colspan="10" class="table-empty">Chưa cấp mã mời cho nhân viên sale nào.</td></tr>';
      return;
    }

    body.innerHTML = list.map(function (s) {
      var st = saleRowStats(s.code, s.rate);
      var off = s.active === false;
      return '<tr data-code="' + s.code + '">' +
        '<td class="mono"><div class="code-edit">' +
          '<input class="code-input" data-code-input data-code="' + s.code + '" value="' + s.code +
            '" spellcheck="false" aria-label="Mã mời của ' + s.name + '">' +
          '<button class="btn-code" data-sact="save-code" data-code="' + s.code +
            '" title="Lưu mã mời">Lưu</button>' +
          '<button class="btn-code btn-code--ghost" data-sact="copy" data-code="' + s.code +
            '" title="Sao chép">⧉</button>' +
        "</div></td>" +
        "<td><strong>" + s.name + "</strong></td>" +
        '<td class="mono">' + s.phone + "</td>" +
        '<td class="num">' + (Number(s.rate) || 0) + "%</td>" +
        '<td class="num">' + st.customers + "</td>" +
        '<td class="num">' + st.orders + "</td>" +
        '<td class="num">' + money2(st.revenue) + "</td>" +
        '<td class="num">' + money2(st.commission) + "</td>" +
        '<td><span class="chip ' + (off ? "chip--muted" : "chip--ok") + '">' +
          (off ? "Đã ngừng" : "Đang hoạt động") + "</span></td>" +
        '<td><div class="row-actions">' +
          '<button class="btn btn--ghost" data-sact="rate" data-code="' + s.code + '">Đổi %</button>' +
          '<button class="btn btn--ghost" data-sact="toggle" data-code="' + s.code + '">' +
            (off ? "Cấp lại" : "Ngừng") + "</button>" +
        "</div></td>" +
      "</tr>";
    }).join("");
  }

  function renderOrders() {
    var body = document.getElementById("orderBody");
    if (!body) return;
    var list = scopedOrders();
    var saved = adminState().orderStatus || {};
    var pending = list.filter(function (o) { return (saved[o.id] || o.status) === "pending"; }).length;
    var sub = document.querySelector("#tab-orders .h-group p");
    if (sub) sub.textContent = list.length + " đơn · " + pending + " chờ duyệt";

    if (!list.length) {
      body.innerHTML = '<tr><td colspan="8" class="table-empty">Chưa có đơn hàng nào.</td></tr>';
      return;
    }

    body.innerHTML = list.map(function (o) {
      var status = saved[o.id] || o.status || "pending";
      return '<tr data-id="' + o.id + '">' +
        '<td class="mono">' + o.id + "</td>" +
        "<td><strong>" + o.customerName + "</strong></td>" +
        "<td>" + (o.product || "—") + "</td>" +
        '<td class="num">' + money2(o.amount || o.price) + "</td>" +
        '<td class="num">' + (o.commission || "—") + "</td>" +
        "<td>" + refCell(o.refBy) + "</td>" +
        "<td>" + (ORDER_CHIPS[status] || ORDER_CHIPS.pending) + "</td>" +
        '<td>' + (o.createdAt ? new Date(o.createdAt).toLocaleDateString("vi-VN") : "") + "</td>" +
      "</tr>";
    }).join("");
  }

  /* ---------- cấp mã mời cho nhân viên sale ---------- */
  var grantBtn = document.getElementById("grantSale");
  if (grantBtn) {
    grantBtn.addEventListener("click", function () {
      openModal({
        title: "Cấp mã mời cho nhân viên sale",
        bodyHtml: '<div class="amodal__grid">' +
          amodalField("Tên nhân viên", "name", "") +
          amodalField("Điện thoại đăng nhập", "phone", "") +
          amodalField("Mật khẩu", "password", "123456", "password") +
          amodalField("Hoa hồng (%)", "rate", "6", "number") +
          '</div><p class="amodal__hint">Hệ thống tự sinh mã mời riêng. Nhân viên đưa mã này cho khách khi đăng ký — khách sẽ thuộc về đúng người đó.</p>',
        okLabel: "Cấp quyền",
        onSubmit: function (v) {
          var r = F.grantSale(v);
          if (r.error) { adminToast(r.error); return false; }
          renderSales();
          renderCustomers();
          adminToast("Đã cấp mã mời " + r.sale.code + " cho " + r.sale.name + ".");
        }
      });
    });
  }

  var saleBody = document.getElementById("saleBody");
  if (saleBody) {
    saleBody.addEventListener("keydown", function (e) {
      if (e.key !== "Enter") return;
      var box = e.target.closest("[data-code-input]");
      if (!box) return;
      e.preventDefault();
      var row = box.closest("tr");
      var saveBtn = row && row.querySelector('[data-sact="save-code"]');
      if (saveBtn) saveBtn.click();
    });
    saleBody.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-sact]");
      if (!btn) return;
      var act = btn.getAttribute("data-sact");
      var code = btn.getAttribute("data-code");
      var s = F.findSale(code);
      if (!s) return;

      if (act === "copy") {
        var input = btn.closest("tr").querySelector("[data-code-input]");
        var val = input ? input.value.trim().toUpperCase() : code;
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(val);
        adminToast("Đã sao chép mã " + val + ".");
      }

      if (act === "save-code") {
        var row = btn.closest("tr");
        var box = row.querySelector("[data-code-input]");
        if (!box) return;
        var r = F.setSaleCode(code, box.value);
        if (r.error) { adminToast(r.error); box.value = code; return; }
        renderSales();
        renderCustomers();
        renderOrders();
        adminToast("Đã lưu mã mời " + box.value.trim().toUpperCase() + " — có hiệu lực ngay.");
      }

      if (act === "toggle") {
        var off = s.active !== false;
        F.updateSale(code, { active: !off });
        renderSales();
        renderCustomers();
        adminToast(off ? "Đã ngừng mã " + code + "." : "Đã cấp lại mã " + code + ".");
      }

      if (act === "rate") {
        openModal({
          title: "Hoa hồng · " + s.name,
          bodyHtml: amodalField("Hoa hồng (%)", "rate", String(Number(s.rate) || 0), "number"),
          okLabel: "Lưu",
          onSubmit: function (v) {
            F.updateSale(code, { rate: Number(String(v.rate).replace(",", ".")) || 0 });
            renderSales();
            adminToast("Đã cập nhật hoa hồng cho " + s.name + ".");
          }
        });
      }
    });
  }

  /* ---------- Tổng quan: số liệu thật lấy từ dữ liệu đang lưu ---------- */
  function dayKey(value) {
    var d = new Date(value);
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }

  function amountOf(value) {
    var n = Number(String(value == null ? "" : value).replace(/[^0-9.]/g, ""));
    return isFinite(n) ? n : 0;
  }

  function setKpi(valueId, footId, value, footHtml) {
    var v = document.getElementById(valueId);
    if (v) v.textContent = value;
    var f = document.getElementById(footId);
    if (f) f.innerHTML = footHtml;
  }

  function renderDashboard() {
    if (!F) return;

    var orders = F.allOrders ? F.allOrders() : [];
    var topups = F.allRequests ? F.allRequests("topup") : [];
    var orderState = adminState().orderStatus || {};

    var now = new Date();
    var monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    var prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
    var today = dayKey(now);

    var revenue = 0, thisMonth = 0, lastMonth = 0, pending = 0, processing = 0;

    orders.forEach(function (o) {
      var status = orderState[o.id] || o.status || "pending";
      var at = o.createdAt ? new Date(o.createdAt).getTime() : 0;
      if (status !== "refunded") {
        var value = amountOf(o.amount != null ? o.amount : o.price);
        revenue += value;
        if (at >= monthStart) thisMonth += value;
        else if (at >= prevStart) lastMonth += value;
      }
      if (status === "pending") pending++;
      else if (status === "processing") processing++;
    });

    var revFoot;
    if (lastMonth > 0) {
      var pct = Math.round(((thisMonth - lastMonth) / lastMonth) * 1000) / 10;
      revFoot = '<span class="delta' + (pct < 0 ? " delta--down" : "") + '">' +
        (pct > 0 ? "+" : "") + String(pct).replace(".", ",") + "%</span> so với tháng trước";
    } else {
      revFoot = '<span class="delta">' + money2(thisMonth) + "</span> ghi nhận trong tháng này";
    }
    setKpi("kpiRevenue", "kpiRevenueFoot", money2(revenue), revFoot);

    var customers = F.customers ? F.customers() : [];
    var weekAgo = Date.now() - 7 * 86400000;
    var fresh = customers.filter(function (c) {
      return c.createdAt && new Date(c.createdAt).getTime() >= weekAgo;
    }).length;
    setKpi("kpiMembers", "kpiMembersFoot", String(customers.length),
      '<span class="delta">+' + fresh + "</span> trong 7 ngày");

    setKpi("kpiPending", "kpiPendingFoot", String(pending),
      '<span class="delta">' + processing + "</span> đơn đang xử lý · " + orders.length + " đơn tổng");

    var todayTotal = 0, todayCount = 0, waiting = 0;
    topups.forEach(function (t) {
      var status = t.status || "pending";
      if (status === "pending") waiting++;
      if (status !== "approved" || !t.createdAt || dayKey(t.createdAt) !== today) return;
      todayTotal += amountOf(t.amount);
      todayCount++;
    });
    setKpi("kpiTopup", "kpiTopupFoot", money2(todayTotal),
      '<span class="delta">' + waiting + "</span> yêu cầu chờ duyệt · " + todayCount + " hôm nay");

    /* biểu đồ 7 ngày: doanh thu từng ngày, cao nhất = 100% */
    var dayLabels = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
    var startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    var days = [];
    for (var i = 6; i >= 0; i--) {
      var d = new Date(startOfToday - i * 86400000);
      days.push({ key: dayKey(d), label: dayLabels[d.getDay()], total: 0 });
    }
    var bucket = {};
    days.forEach(function (day) { bucket[day.key] = day; });
    orders.forEach(function (o) {
      var status = orderState[o.id] || o.status || "pending";
      if (status === "refunded" || !o.createdAt) return;
      var slot = bucket[dayKey(o.createdAt)];
      if (slot) slot.total += amountOf(o.amount != null ? o.amount : o.price);
    });

    var maxDay = Math.max.apply(null, days.map(function (day) { return day.total; }).concat([0]));
    var chart = document.getElementById("revChart");
    if (chart) {
      chart.innerHTML = days.map(function (day) {
        var h = maxDay && day.total > 0 ? Math.max(3, Math.round(day.total / maxDay * 100)) : 0;
        return '<div class="chart__col"><div class="chart__bar" style="height:' + h + '%" title="' +
          day.label + " · " + money2(day.total) + '"><span>' + money2(day.total) + "</span></div>" +
          '<div class="chart__x">' + day.label + "</div></div>";
      }).join("");
    }

    /* xu hướng: 3 ngày gần nhất so với 3 ngày trước đó */
    var recentDays = days.slice(4).reduce(function (s, day) { return s + day.total; }, 0);
    var olderDays = days.slice(1, 4).reduce(function (s, day) { return s + day.total; }, 0);
    var trend = document.getElementById("revTrend");
    if (trend) {
      if (recentDays > olderDays) { trend.textContent = "Đang tăng"; trend.className = "chip chip--ok"; }
      else if (recentDays < olderDays) { trend.textContent = "Đang giảm"; trend.className = "chip chip--bad"; }
      else { trend.textContent = "Đi ngang"; trend.className = "chip"; }
    }

    /* 5 yêu cầu nạp tiền gần nhất */
    var topupBody = document.getElementById("dashTopups");
    if (topupBody) {
      var recentTopups = topups.slice(0, 5);
      topupBody.innerHTML = recentTopups.length ? recentTopups.map(function (t) {
        var status = t.status || "pending";
        var at = t.createdAt ? new Date(t.createdAt) : null;
        var when = at && !isNaN(at.getTime())
          ? at.toTimeString().slice(0, 5) + " · " +
            String(at.getDate()).padStart(2, "0") + "/" + String(at.getMonth() + 1).padStart(2, "0")
          : "—";
        return "<tr>" +
          '<td class="mono">' + t.id + "</td>" +
          "<td><strong>" + t.customerName + "</strong></td>" +
          '<td class="num">' + money2(amountOf(t.amount)) + "</td>" +
          "<td>" + (t.bank || t.method || "—") + "</td>" +
          "<td>" + statusChip(status) + "</td>" +
          "<td>" + when + "</td>" +
        "</tr>";
      }).join("") : '<tr><td colspan="6" class="table-empty">Chưa có yêu cầu nạp tiền nào.</td></tr>';
    }

    var stamp = document.getElementById("dashUpdated");
    if (stamp) {
      stamp.textContent = "Cập nhật lúc " +
        now.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) + " · " +
        now.toLocaleDateString("vi-VN");
    }
  }

  /* ---------- Cài đặt: quyền truy cập (đúng 2 người) · lịch sử đăng nhập · đổi mật khẩu ---------- */
  function fmtTime(iso) {
    var d = new Date(iso);
    if (!iso || isNaN(d.getTime())) return "—";
    return d.toLocaleString("vi-VN", { hour12: false });
  }

  function accountById(id) {
    return (F ? F.accounts() : []).filter(function (a) { return a.id === id; })[0] || null;
  }

  function renderAdminAccess() {
    var ownerSlot = document.getElementById("adminSlotOwner");
    var secondSlot = document.getElementById("adminSlotSecond");
    var select = document.getElementById("admin2Select");
    if (!ownerSlot || !secondSlot || !F) return;

    var owner = accountById(F.ownerId());
    var secondId = F.secondAdminId ? F.secondAdminId() : null;
    var second = accountById(secondId);

    ownerSlot.innerHTML = '<span class="access-slot">1/2</span>' +
      '<div class="access-slot__who"><b>Admin tổng · duy nhất</b>' +
      "<span>" + (owner ? owner.name + " · " + owner.phone : "—") + "</span></div>" +
      '<span class="chip chip--ok">Đang hoạt động</span>';

    secondSlot.innerHTML = '<span class="access-slot">2/2</span>' +
      '<div class="access-slot__who"><b>Admin phụ' + (second ? " · " + ROLE_LABELS[F.secondAdminRole ? F.secondAdminRole() : "full"] : "") + '</b>' +
      "<span>" + (second ? second.name + " · " + second.phone : "Chưa chỉ định người thứ hai") + "</span></div>" +
      (second ? '<span class="chip chip--ok">Đang hoạt động</span>' : '<span class="chip chip--muted">Trống</span>');

    if (select) {
      var options = (F.accounts() || []).filter(function (a) { return a.id !== F.ownerId(); });
      select.innerHTML = options.length
        ? options.map(function (a) {
            return '<option value="' + a.id + '"' + (a.id === secondId ? " selected" : "") + ">" +
              a.name + " · " + a.phone + (a.role === "sale" ? " (sale)" : "") + "</option>";
          }).join("")
        : '<option value="">Chưa có tài khoản nào khác</option>';
    }

    var roleSelect = document.getElementById("admin2Role");
    var roleHint = document.getElementById("admin2RoleHint");
    var currentRole = F.secondAdminRole ? F.secondAdminRole() : "full";
    if (roleSelect) {
      roleSelect.value = currentRole;
      roleSelect.disabled = !second;
    }
    if (roleHint) {
      roleHint.textContent = second
        ? "Admin phụ đang có quyền: " + ROLE_LABELS[currentRole] +
          " — thay đổi áp dụng từ lần tải trang sau của admin phụ."
        : "Chưa có admin phụ nên chưa cấp được quyền hạn.";
    }
  }

  var admin2RoleSelect = document.getElementById("admin2Role");
  if (admin2RoleSelect) {
    admin2RoleSelect.addEventListener("change", function () {
      var role = admin2RoleSelect.value;
      var result = F.setSecondAdminRole(role);
      if (result && result.error) { adminToast(result.error); return; }
      renderAdminAccess();
      adminToast("Đã cấp quyền \"" + ROLE_LABELS[role] + "\" cho admin phụ — admin phụ tải lại trang để áp dụng.");
    });
  }

  var saveAdmin2Btn = document.getElementById("saveAdmin2");
  if (saveAdmin2Btn) {
    saveAdmin2Btn.addEventListener("click", function () {
      var select = document.getElementById("admin2Select");
      var id = select ? select.value : "";
      if (!id) { adminToast("Chưa có tài khoản nào để cấp quyền."); return; }
      var result = F.setSecondAdmin(id);
      if (result && result.error) { adminToast(result.error); return; }
      renderAdminAccess();
      renderLoginLog();
      adminToast("Đã gán quyền admin phụ cho " + (result.user ? result.user.name : "tài khoản") + ".");
    });
  }

  var clearAdmin2Btn = document.getElementById("clearAdmin2");
  if (clearAdmin2Btn) {
    clearAdmin2Btn.addEventListener("click", function () {
      F.setSecondAdmin(null);
      renderAdminAccess();
      renderLoginLog();
      adminToast("Đã gỡ quyền admin phụ — chỉ còn admin tổng vào được.");
    });
  }

  function renderLoginLog() {
    var body = document.getElementById("loginLogBody");
    if (!body || !F) return;
    var log = F.loginLog ? F.loginLog() : [];
    var count = document.getElementById("loginLogCount");
    if (count) count.textContent = String(log.length);

    if (!log.length) {
      body.innerHTML = '<tr><td colspan="5" class="table-empty">Chưa có lượt đăng nhập nào được ghi.</td></tr>';
      return;
    }

    body.innerHTML = log.slice(0, 50).map(function (row) {
      var role = F.ownerId() === row.userId
        ? '<span class="chip chip--ok">Admin tổng</span>'
        : (F.secondAdminId && F.secondAdminId() === row.userId
          ? '<span class="chip chip--ok">Admin phụ</span>'
          : (row.role === "sale"
            ? '<span class="chip">Sale</span>'
            : '<span class="chip chip--muted">Khách</span>'));
      return "<tr>" +
        '<td class="mono">' + fmtTime(row.at) + "</td>" +
        "<td><strong>" + row.name + "</strong>" +
          (row.kind === "register" ? ' <span class="chip chip--muted">Đăng ký mới</span>' : "") + "</td>" +
        '<td class="mono">' + row.phone + "</td>" +
        "<td>" + role + "</td>" +
        "<td>" + (row.device || "—") +
          (row.newDevice ? ' <span class="chip chip--warn">Thiết bị mới</span>' : "") + "</td>" +
      "</tr>";
    }).join("");
  }

  /* ---------- thông báo thiết bị đang đăng nhập (theo tên trình duyệt/HDH, không dùng mã thiết bị) ---------- */
  function renderDeviceNotice() {
    if (!F || !F.currentSession) return;
    var session = F.currentSession();
    if (!session) return;

    var who = document.getElementById("deviceWho");
    var label = document.getElementById("deviceLabel");
    var at = document.getElementById("deviceAt");
    var state = document.getElementById("deviceState");
    var hint = document.getElementById("deviceHint");
    var isNew = !!session.newDevice;

    if (who) who.textContent = session.user.name + " · " + session.user.phone;
    if (label) label.textContent = session.device + " (" + session.deviceType + ")";
    if (at) at.textContent = session.at ? fmtTime(session.at) : "—";
    if (state) {
      state.textContent = isNew ? "Thiết bị mới" : "Thiết bị quen thuộc";
      state.className = "chip " + (isNew ? "chip--warn" : "chip--ok");
    }
    if (hint) {
      hint.textContent = isNew
        ? "Trình duyệt này chưa từng đăng nhập tài khoản trên trước đây. Nếu không phải bạn, đổi mật khẩu ngay bên dưới."
        : "Thiết bị được nhận biết theo tên trình duyệt và hệ điều hành — không lưu mã định danh thiết bị.";
    }

    var contentEl = document.querySelector(".content");
    if (!contentEl) return;
    var old = document.getElementById("deviceNotice");
    if (old) old.parentNode.removeChild(old);

    var seen = F.deviceNoticeSeen ? F.deviceNoticeSeen() : null;
    if (!isNew || seen === session.entryId) return;

    var box = document.createElement("div");
    box.id = "deviceNotice";
    box.className = "device-notice";
    box.innerHTML =
      '<div class="device-notice__body">' +
        '<div class="device-notice__title">Thiết bị đang đăng nhập: ' + session.device + "</div>" +
        '<div class="device-notice__text">Tài khoản <b>' + session.user.name +
          "</b> vừa đăng nhập từ một thiết bị mới lúc " + fmtTime(session.at) +
          ". Nếu không phải bạn, hãy đổi mật khẩu và kiểm tra lại lịch sử đăng nhập.</div>" +
      "</div>" +
      '<div class="device-notice__actions">' +
        '<button class="device-notice__btn" type="button" id="deviceNoticePwd">Đổi mật khẩu</button>' +
        '<button class="device-notice__btn device-notice__btn--ghost" type="button" id="deviceNoticeOk">Đã hiểu</button>' +
      "</div>";

    var pwdBtn = box.querySelector("#deviceNoticePwd");
    if (pwdBtn) {
      pwdBtn.addEventListener("click", function () {
        setTab("settings");
        var field = document.getElementById("pwdCurrent");
        if (field) { field.scrollIntoView({ block: "center" }); field.focus(); }
      });
    }
    var okBtn = box.querySelector("#deviceNoticeOk");
    if (okBtn) {
      okBtn.addEventListener("click", function () {
        if (F.dismissDeviceNotice) F.dismissDeviceNotice(session.entryId);
        if (box.parentNode) box.parentNode.removeChild(box);
      });
    }

    contentEl.insertBefore(box, contentEl.firstChild);
  }

  var clearLogBtn = document.getElementById("clearLoginLog");
  if (clearLogBtn) {
    clearLogBtn.addEventListener("click", function () {
      F.clearLoginLog();
      renderLoginLog();
      adminToast("Đã xoá lịch sử đăng nhập trên máy này.");
    });
  }

  var changePwdBtn = document.getElementById("changePwd");
  if (changePwdBtn) {
    changePwdBtn.addEventListener("click", function () {
      var current = document.getElementById("pwdCurrent");
      var next = document.getElementById("pwdNew");
      var confirm = document.getElementById("pwdConfirm");
      var msg = document.getElementById("pwdMsg");
      if (!current || !next || !confirm) return;
      function say(text, ok) {
        if (!msg) return;
        msg.textContent = text;
        msg.className = "pwd-msg " + (ok ? "pwd-msg--ok" : "pwd-msg--err");
      }
      if (next.value !== confirm.value) { say("Mật khẩu nhập lại không khớp.", false); return; }
      var result = F.changePassword(current.value, next.value);
      if (result.error) { say(result.error, false); return; }
      current.value = "";
      next.value = "";
      confirm.value = "";
      say("Đã đổi mật khẩu — lần đăng nhập sau dùng mật khẩu mới.", true);
      adminToast("Đổi mật khẩu thành công.");
    });
  }

  renderAdminAccess();
  renderLoginLog();

  /* ---------- nhận diện người đang đăng nhập trên sidebar ---------- */
  (function paintWho() {
    var whoName = document.getElementById("whoName");
    var whoRole = document.getElementById("whoRole");
    if (whoName) whoName.textContent = me ? me.name : "Quản trị viên";
    if (whoRole) {
      whoRole.textContent = ROLE === "owner"
        ? "Admin tổng · duy nhất"
        : "Admin phụ · " + (ROLE_LABELS[MY_ROLE] || "Toàn quyền vận hành");
    }
    if (ROLE !== "owner") {
      Array.prototype.forEach.call(document.querySelectorAll("[data-owner-only]"), function (el) { el.hidden = true; });
    }
  })();

  renderCustomers();
  renderOrders();
  renderSales();
  setupOrderCheckboxes();
  applyOrderStatus();
  renderBanners();
  applySettings();
  renderAdminAccess();
  renderLoginLog();
  renderDeviceNotice();
  renderDashboard();

  renderTiers();
  renderTopup();
  renderWithdraw();
  renderInbox();
  renderProducts();
  applyPermissions();

  /* admin khác vừa duyệt trên tab/máy khác → cập nhật bảng để không duyệt lại yêu cầu đã xử lý */
  window.addEventListener("storage", function (e) {
    if (e.key && e.key.indexOf("f21.v1.requests") !== 0) return;
    renderTopup();
    renderWithdraw();
    renderDashboard();
  });

  /* nút đăng xuất ở chân thanh bên: xoá phiên rồi về form đăng nhập quản trị */
  var exitBtn = document.getElementById("adminLogout");
  if (exitBtn) exitBtn.addEventListener("click", function () {
    if (F.logout) F.logout();
    location.replace("admin.html");
  });

  var initial = (location.hash || "").replace("#", "");
  setTab(TITLES[initial] ? initial : "dashboard");
})();
