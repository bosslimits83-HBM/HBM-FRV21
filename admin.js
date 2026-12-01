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
  if (F && !me) { location.replace("login.html?next=admin.html"); return; }

  if (me && !F.ownerId()) F.setOwner(me.id); /* lần đầu tiên mở quản trị: tài khoản này là admin tổng duy nhất */

  /* CHỈ ĐÚNG 2 tài khoản vào được bảng quản trị: admin tổng (cố định) và admin phụ do admin tổng
     chỉ định trong Cài đặt. Mọi tài khoản khác (kể cả nhân viên sale) bị đẩy về trang khách. */
  var isOwner = !!(me && F.ownerId() === me.id);
  var isSecond = !!(me && F.secondAdminId && F.secondAdminId() === me.id);
  if (me && !isOwner && !isSecond) { location.replace("my.html"); return; }

  var ROLE = isOwner ? "owner" : "admin2";
  var MY_CODE = "";

  var TITLES = {
    dashboard: "Tổng quan",
    members: "Thành viên",
    orders: "Đơn hàng",
    topup: "Nạp tiền",
    withdraw: "Rút tiền",
    sales: "Nhân viên sale",
    tiers: "Cấp VIP",
    banners: "Banner",
    products: "Sản phẩm",
    settings: "Cài đặt"
  };

  /* khớp với trang chủ: yêu cầu / hoa hồng / số đơn của từng cấp */
  var TIERS = [
    { name: "ROYAL VIP", art: "vip-royal.png", req: "$320.000", com: "2,5%", orders: 330 },
    { name: "SVIP", art: "vip-supreme.png", req: "$260.000", com: "2,0%", orders: 280 },
    { name: "VIP 7", art: "vip-7.png", req: "$200.000", com: "1,8%", orders: 250 },
    { name: "VIP 6", art: "vip-6.png", req: "$120.000", com: "1,5%", orders: 220 },
    { name: "VIP 5", art: "vip-5.png", req: "$80.000", com: "1,2%", orders: 180 },
    { name: "VIP 4", art: "vip-4.png", req: "$60.000", com: "0,9%", orders: 150 },
    { name: "VIP 3", art: "vip-3.png", req: "$30.000", com: "0,7%", orders: 120 },
    { name: "VIP 2", art: "vip-2.png", req: "$10.000", com: "0,6%", orders: 100 },
    { name: "VIP 1", art: "vip-1.png", req: "$5.000", com: "0,5%", orders: 60 }
  ];

  var pageTitle = document.getElementById("pageTitle");
  var crumb = document.getElementById("crumb");
  var content = document.querySelector(".content");

  function setTab(tab) {
    var section = document.getElementById("tab-" + tab);
    if (!section) return;

    Array.prototype.forEach.call(document.querySelectorAll(".section"), function (s) {
      s.classList.toggle("is-active", s === section);
    });
    Array.prototype.forEach.call(document.querySelectorAll(".nav__item[data-tab]"), function (b) {
      if (b.getAttribute("data-tab") === tab) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });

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

  /* ---------- bảng nạp tiền: chọn dòng, menu tác vụ, đóng băng tài khoản ---------- */
  var TOPUPS = [
    { id: "NP-24012", member: "Nguyễn Thu Hà", amount: "$2.000", bank: "Vietcombank", status: "pending", time: "08:31 · 01/12" },
    { id: "NP-24011", member: "Trần Minh Quân", amount: "$500", bank: "Techcombank", status: "approved", time: "08:04 · 01/12" },
    { id: "NP-24010", member: "Lê Phương Anh", amount: "$1.200", bank: "MB Bank", status: "approved", time: "07:52 · 01/12" },
    { id: "NP-24009", member: "Đỗ Hoàng Nam", amount: "$3.000", bank: "ACB", status: "pending", time: "07:20 · 01/12" },
    { id: "NP-24008", member: "Vũ Khánh Linh", amount: "$800", bank: "VIB", status: "rejected", time: "23:11 · 30/11" },
    { id: "NP-24007", member: "Phạm Gia Bảo", amount: "$1.500", bank: "Sacombank", status: "approved", time: "22:40 · 30/11" }
  ];
  var ADMIN_KEY = "f21admin.v1";
  var selected = {};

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
    var state = adminState();

    body.innerHTML = TOPUPS.map(function (row) {
      var status = state.status[row.id] || row.status;
      var frozen = state.frozen.indexOf(row.member) !== -1;
      return '<tr data-id="' + row.id + '" data-member="' + row.member + '">' +
        '<td class="col-check"><input type="checkbox" class="row-check" data-id="' + row.id + '" ' +
          (selected[row.id] ? "checked" : "") + ' aria-label="Chọn ' + row.id + '"></td>' +
        '<td class="mono">' + row.id + "</td>" +
        '<td><strong>' + row.member + "</strong>" +
          (frozen ? ' <span class="chip chip--frozen">Đã đóng băng</span>' : "") + "</td>" +
        '<td class="num">' + row.amount + "</td>" +
        "<td>" + row.bank + "</td>" +
        "<td>" + statusChip(status) + "</td>" +
        "<td>" + row.time + "</td>" +
        '<td class="col-menu"><div class="row-menu">' +
          '<button class="row-menu__btn" data-menu aria-haspopup="menu" aria-expanded="false" title="Tác vụ">⋮</button>' +
          '<div class="row-menu__list" role="menu" hidden>' +
            '<button role="menuitem" data-act="approve">Duyệt yêu cầu</button>' +
            '<button role="menuitem" data-act="reject">Từ chối</button>' +
            '<hr>' +
            '<button role="menuitem" data-act="freeze" class="' + (frozen ? "" : "danger") + '">' +
              (frozen ? "Bỏ đóng băng tài khoản" : "Đóng băng tài khoản") + "</button>" +
          "</div>" +
        "</div></td>" +
      "</tr>";
    }).join("");

    var all = document.getElementById("topup-all");
    if (all) all.checked = TOPUPS.every(function (r) { return selected[r.id]; });
    syncBulkBar();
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

  function setRowsStatus(ids, status) {
    var state = adminState();
    ids.forEach(function (id) { state.status[id] = status; });
    commitState(state);
    renderTopup();
    adminToast(status === "approved" ? "Đã duyệt " + ids.length + " yêu cầu." : "Đã từ chối " + ids.length + " yêu cầu.");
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

  var topupBody = document.getElementById("topup-body");
  if (topupBody) {
    topupBody.addEventListener("click", function (e) {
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
      if (actBtn) {
        e.stopPropagation();
        var row = actBtn.closest("tr");
        var id = row.getAttribute("data-id");
        var member = row.getAttribute("data-member");
        var act = actBtn.getAttribute("data-act");
        closeMenus();
        if (act === "approve") setRowsStatus([id], "approved");
        if (act === "reject") setRowsStatus([id], "rejected");
        if (act === "freeze") toggleFreeze([member]);
      }
    });

    topupBody.addEventListener("change", function (e) {
      var check = e.target.closest(".row-check");
      if (!check) return;
      selected[check.getAttribute("data-id")] = check.checked;
      var all = document.getElementById("topup-all");
      if (all) all.checked = TOPUPS.every(function (r) { return selected[r.id]; });
      syncBulkBar();
    });
  }

  var selectAll = document.getElementById("topup-all");
  if (selectAll) {
    selectAll.addEventListener("change", function () {
      TOPUPS.forEach(function (r) { selected[r.id] = selectAll.checked; });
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
      if (act === "approve") setRowsStatus(ids, "approved");
      if (act === "reject") setRowsStatus(ids, "rejected");
      if (act === "freeze") {
        var members = TOPUPS.filter(function (r) { return ids.indexOf(r.id) !== -1; })
          .map(function (r) { return r.member; });
        toggleFreeze(members);
      }
      selected = {};
      renderTopup();
    });
  }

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
    ok.onclick = function () {
      var vals = {};
      Array.prototype.forEach.call(modalEl.querySelectorAll("[data-field]"), function (f) {
        vals[f.getAttribute("data-field")] = f.value.trim();
      });
      if (opts.onSubmit && opts.onSubmit(vals) === false) return;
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
  var membersTableBody = document.querySelector("#tab-members tbody");
  function storedMembers() {
    var state = adminState();
    return state.members || [];
  }
  function memberRowHtml(m) {
    return '<tr data-member="' + m.name + '" data-added="' + m.id + '">' +
      '<td class="mono">' + m.id + "</td>" +
      '<td class="m-name"><strong>' + m.name + "</strong></td>" +
      '<td class="mono">' + m.phone + "</td>" +
      '<td><span class="chip">' + m.vip + "</span></td>" +
      '<td class="num">$0</td>' +
      "<td>0</td>" +
      '<td class="m-status"><span class="chip chip--ok">Đang hoạt động</span></td>' +
      '<td class="m-actions"></td>' +
    "</tr>";
  }
  function appendStoredMembers() {
    if (!membersTableBody) return;
    storedMembers().forEach(function (m) {
      if (membersTableBody.querySelector('[data-added="' + m.id + '"]')) return;
      membersTableBody.insertAdjacentHTML("afterbegin", memberRowHtml(m));
    });
  }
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
      var state = adminState();
      var n = 0;
      TOPUPS.forEach(function (r) {
        var current = state.status[r.id] || r.status;
        if (current !== "approved") { state.status[r.id] = "approved"; n++; }
      });
      commitState(state);
      renderTopup();
      adminToast(n ? "Đã duyệt " + n + " yêu cầu nạp." : "Không còn yêu cầu nạp nào chờ duyệt.");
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
      { label: "Banner 1", src: "assets/img/f21/banner-1.png", on: true },
      { label: "Banner 2", src: "assets/img/f21/banner-2.png", on: true },
      { label: "Banner 3", src: "assets/img/f21/banner-3.png", on: true }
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
          amodalField("Đường dẫn ảnh", "src", "assets/img/f21/banner-1.png") +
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
      var input = f.querySelector("input, select");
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
    var state = adminState();
    return TOPUPS.filter(function (r) { return (state.status[r.id] || r.status) === "pending"; }).length;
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
      '<div class="access-slot__who"><b>Admin phụ</b>' +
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
        "<td>" + (row.device || "—") + "</td>" +
      "</tr>";
    }).join("");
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
    if (whoRole) whoRole.textContent = ROLE === "owner" ? "Admin tổng · duy nhất" : "Admin phụ · 2/2";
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

  renderTiers();
  renderTopup();
  renderProducts();

  var initial = (location.hash || "").replace("#", "");
  setTab(TITLES[initial] ? initial : "dashboard");
})();
