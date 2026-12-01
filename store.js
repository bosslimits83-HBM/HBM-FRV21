/* Forever 21 — lớp dữ liệu thật cho bản dựng (localStorage, phân vùng theo tài khoản).
   Không còn dữ liệu giả trong bộ nhớ trang: mọi thay đổi được ghi lại và còn sau khi F5. */
(function () {
  "use strict";

  var NS = "f21.v1.";

  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(NS + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(NS + key, JSON.stringify(value));
      return true;
    } catch (err) {
      return false;
    }
  }

  function uid(prefix) {
    return prefix + "-" + Date.now().toString(36).slice(-5).toUpperCase() +
      Math.floor(Math.random() * 90 + 10);
  }

  function digits(value) {
    return String(value || "").replace(/\D/g, "");
  }

  function money(value) {
    var n = Number(value) || 0;
    return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  /* ---------------- tài khoản & phiên đăng nhập ---------------- */
  function accounts() {
    return read("accounts", []);
  }

  function findAccount(phone) {
    var p = digits(phone);
    return accounts().filter(function (a) { return a.phone === p; })[0] || null;
  }

  function register(name, phone, password, refCode) {
    var p = digits(phone);
    if (name.trim().length < 2) return { error: "Please enter your full name." };
    if (p.length < 8) return { error: "Phone number must have at least 8 digits." };
    if (!password || password.length < 6) return { error: "Password must be at least 6 characters." };
    if (findAccount(p)) return { error: "This phone number is already registered." };

    var referrer = null;
    var code = String(refCode || "").replace(/\s+/g, "").toUpperCase();
    if (code) {
      referrer = findSale(code);
      if (!referrer) return { error: "Referral code not found." };
      if (referrer.active === false) return { error: "This referral code is no longer active." };
    }

    var list = accounts();
    var account = {
      id: uid("U"),
      name: name.trim(),
      phone: p,
      password: password,
      role: "customer",
      refBy: referrer ? referrer.code : null,
      refByStaff: referrer ? referrer.name : "",
      refAt: referrer ? new Date().toISOString() : null,
      createdAt: new Date().toISOString()
    };
    list.push(account);
    write("accounts", list);
    write("session", { userId: account.id, at: Date.now() });
    recordLogin(account, "register");
    return { user: account };
  }

  function login(phone, password) {
    var account = findAccount(phone);
    if (!account) return { error: "No account found for this phone number." };
    if (account.password !== password) return { error: "Incorrect password." };
    if (account.frozen) return { error: "This account is temporarily locked. Please contact support." };
    write("session", { userId: account.id, at: Date.now() });
    recordLogin(account, "login");
    return { user: account };
  }

  /* ---------------- tên thiết bị (KHÔNG tạo mã định danh thiết bị) ----------------
     Chỉ đọc tên trình duyệt + hệ điều hành từ chuỗi userAgent để hiển thị và so sánh.
     Không sinh ID, không lấy dấu vân tay, không lưu gì thêm về máy. */
  function deviceInfo() {
    var agent = String(navigator.userAgent || "");
    var os = /Android/i.test(agent) ? "Android"
      : /iPhone|iPad|iPod/i.test(agent) ? "iPhone/iPad"
      : /Windows/i.test(agent) ? "Windows"
      : /Mac OS X|Macintosh/i.test(agent) ? "macOS"
      : /Linux/i.test(agent) ? "Linux"
      : "Hệ điều hành khác";
    var browser = /Edg\//i.test(agent) ? "Edge"
      : /OPR\/|Opera/i.test(agent) ? "Opera"
      : /Chrome\//i.test(agent) ? "Chrome"
      : /Firefox\//i.test(agent) ? "Firefox"
      : /Safari\//i.test(agent) ? "Safari"
      : "Trình duyệt khác";
    var phone = /Mobi|Android|iPhone|iPad|iPod/i.test(agent);
    return { label: browser + " · " + os, type: phone ? "Điện thoại" : "Máy tính" };
  }

  /* ---------------- lịch sử đăng nhập (lưu trên máy này) ----------------
     Mỗi lượt đăng nhập ghi lại nhãn thiết bị; lượt đầu tiên của một tài khoản từ một nhãn
     chưa từng xuất hiện được đánh dấu newDevice → trang quản trị hiện thông báo thiết bị mới. */
  function recordLogin(account, kind) {
    if (!account) return null;
    var log = read("loginLog", []);
    if (!Array.isArray(log)) log = [];
    var info = deviceInfo();
    var known = log.some(function (e) { return e.userId === account.id && e.device === info.label; });
    var entry = {
      id: uid("LG"),
      userId: account.id,
      name: account.name,
      phone: account.phone,
      role: account.role || "customer",
      kind: kind || "login",
      device: info.label,
      deviceType: info.type,
      newDevice: !known,
      at: new Date().toISOString()
    };
    log.unshift(entry);
    write("loginLog", log.slice(0, 300));
    return entry;
  }

  function loginLog() {
    var log = read("loginLog", []);
    return Array.isArray(log) ? log : [];
  }

  function clearLoginLog() {
    write("loginLog", []);
  }

  /* phiên đang dùng trên máy này: thiết bị, giờ đăng nhập, có phải thiết bị mới không */
  function currentSession() {
    var user = currentUser();
    if (!user) return null;
    var entry = loginLog().filter(function (e) { return e.userId === user.id; })[0] || null;
    var info = deviceInfo();
    /* luôn hiển thị thiết bị THẬT đang mở trang; nếu lượt đăng nhập gần nhất ghi nhãn khác
       (ví dụ dữ liệu cũ chỉ lưu "Máy tính") thì coi như thiết bị mới để người dùng xác nhận lại */
    var sameDevice = !!(entry && entry.device === info.label);
    return {
      user: user,
      at: entry ? entry.at : null,
      device: info.label,
      deviceType: info.type,
      newDevice: entry ? (sameDevice ? !!entry.newDevice : true) : true,
      entryId: entry ? entry.id : null
    };
  }

  /* đã bấm "Đã hiểu" thông báo thiết bị mới của lượt đăng nhập nào */
  function deviceNoticeSeen() {
    return read("deviceNoticeSeen", null);
  }

  function dismissDeviceNotice(entryId) {
    write("deviceNoticeSeen", entryId || null);
  }

  /* đổi mật khẩu của CHÍNH tài khoản đang đăng nhập (cần đúng mật khẩu cũ) */
  function changePassword(current, next) {
    var user = currentUser();
    if (!user) return { error: "Bạn chưa đăng nhập." };
    if (String(user.password || "") !== String(current == null ? "" : current)) {
      return { error: "Mật khẩu hiện tại không đúng." };
    }
    if (!next || String(next).length < 6) return { error: "Mật khẩu mới phải từ 6 ký tự." };
    if (String(next) === String(current)) return { error: "Mật khẩu mới phải khác mật khẩu hiện tại." };
    var at = new Date().toISOString();
    write("accounts", accounts().map(function (a) {
      return a.id === user.id ? Object.assign({}, a, { password: String(next), passwordChangedAt: at }) : a;
    }));
    return { ok: true };
  }

  function setPassword(phone, password) {
    var account = findAccount(phone);
    if (!account) return { error: "No account found for this phone number." };
    if (!password || password.length < 6) return { error: "Password must be at least 6 characters." };
    var list = accounts().map(function (a) {
      return a.id === account.id ? Object.assign({}, a, { password: password }) : a;
    });
    write("accounts", list);
    return { user: account };
  }

  function currentUser() {
    var session = read("session", null);
    if (!session || !session.userId) return null;
    return accounts().filter(function (a) { return a.id === session.userId; })[0] || null;
  }

  function logout() {
    write("session", null);
  }

  function ownerKey() {
    var user = currentUser();
    return user ? user.id : "guest";
  }

  /* ---------------- nhân viên sale: mỗi người MỘT mã mời để biết khách của ai ----------------
     Admin tổng là duy nhất (một tài khoản, ghi ở ownerId). Mỗi nhân viên sale được cấp một mã mời
     riêng (code) và tự đưa mã đó cho khách. Khách đăng ký bằng mã nào thì gắn vĩnh viễn với nhân
     viên đó (refBy) — đổi mã về sau không làm thay đổi khách cũ. */
  var SALE_KEY = "sales";
  var SALE_SEQ_KEY = "saleSeq";
  var REF_START = 100001;

  function saleList() {
    var list = read(SALE_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function normalizeCode(code) {
    return String(code || "").replace(/\s+/g, "").toUpperCase();
  }

  function findSale(code) {
    var c = normalizeCode(code);
    if (!c) return null;
    return saleList().filter(function (s) { return normalizeCode(s.code) === c; })[0] || null;
  }

  function nextSaleCode() {
    var n = Number(read(SALE_SEQ_KEY, REF_START)) || REF_START;
    var list = saleList();
    while (list.some(function (s) { return normalizeCode(s.code) === String(n); })) n++;
    write(SALE_SEQ_KEY, n + 1);
    return String(n);
  }

  function saveSaleList(list) {
    write(SALE_KEY, list);
    return list;
  }

  function grantSale(data) {
    var name = String(data && data.name || "").trim();
    var p = digits(data && data.phone);
    var password = String(data && data.password || "");
    if (name.length < 2) return { error: "Nhập tên nhân viên sale." };
    if (p.length < 8) return { error: "Số điện thoại phải có ít nhất 8 số." };
    if (password.length < 6) return { error: "Mật khẩu phải từ 6 ký tự." };
    if (findAccount(p)) return { error: "Số điện thoại này đã có tài khoản." };

    var code = nextSaleCode();
    var createdAt = new Date().toISOString();
    var account = {
      id: uid("U"),
      name: name,
      phone: p,
      password: password,
      role: "sale",
      refCode: code,
      refBy: null,
      createdAt: createdAt
    };

    var list = accounts();
    list.push(account);
    write("accounts", list);

    var sale = {
      code: code,
      accountId: account.id,
      name: name,
      phone: p,
      rate: Number(String(data && data.rate || "0").replace(",", ".")) || 0,
      active: true,
      frozen: false,
      createdAt: createdAt
    };
    saveSaleList(saleList().concat([sale]));
    return { sale: sale, account: account };
  }

  /* đổi mã mời của một nhân viên: mã cũ của khách và của đơn được chuyển theo,
     nên khách cũ vẫn thuộc đúng người sau khi đổi mã. */
  function setSaleCode(oldCode, newCode) {
    var from = normalizeCode(oldCode);
    var raw = String(newCode == null ? "" : newCode).trim().toUpperCase();
    if (!/^[A-Z0-9]{2,12}$/.test(raw)) {
      return { error: "Mã mời chỉ gồm chữ và số, 2–12 ký tự (không dấu cách)." };
    }
    var to = raw;
    if (from === to) return { ok: true };

    var list = saleList();
    if (list.some(function (s) { return normalizeCode(s.code) === to; })) {
      return { error: "Mã " + to + " đã dùng cho nhân viên khác." };
    }

    var found = null;
    list = list.map(function (s) {
      if (normalizeCode(s.code) !== from) return s;
      found = Object.assign({}, s, { code: to });
      return found;
    });
    if (!found) return { error: "Không tìm thấy nhân viên sale." };
    saveSaleList(list);

    var accs = accounts().map(function (a) {
      var next = a;
      if (a.refCode && normalizeCode(a.refCode) === from) next = Object.assign({}, next, { refCode: to });
      if (a.refBy && normalizeCode(a.refBy) === from) next = Object.assign({}, next, { refBy: to, refByStaff: found.name });
      return next;
    });
    write("accounts", accs);

    var reqs = read("requests", {});
    Object.keys(reqs).forEach(function (uid) {
      reqs[uid] = (reqs[uid] || []).map(function (r) {
        return r.refBy && normalizeCode(r.refBy) === from ? Object.assign({}, r, { refBy: to }) : r;
      });
    });
    write("requests", reqs);

    return { sale: found };
  }

  function updateSale(code, patch) {
    var c = normalizeCode(code);
    var found = null;
    var list = saleList().map(function (s) {
      if (normalizeCode(s.code) !== c) return s;
      found = Object.assign({}, s, patch);
      return found;
    });
    if (!found) return { error: "Không tìm thấy nhân viên sale." };
    saveSaleList(list);
    return { sale: found };
  }

  /* ---------------- admin tổng: DUY NHẤT, ghi một lần và không đổi ----------------
     TÀI KHOẢN ĐỊNH TRƯỚC: quyền admin tổng chỉ trao cho đúng tài khoản có cặp số điện thoại
     + mật khẩu khai báo dưới đây. Máy/trình duyệt mới KHÔNG còn tự trao quyền cho người mở
     admin.html đầu tiên; người đó phải đăng nhập đúng tài khoản này.
     ➜ Triển khai sang máy khác: sửa OWNER_ACCOUNT thành tài khoản admin của bạn rồi tải lại trang. */
  var OWNER_ACCOUNT = { phone: "0900000001", password: "123456" };
  var OWNER_KEY = "ownerId";

  function ownerId() {
    return read(OWNER_KEY, null);
  }

  function ownerSeed() {
    return { phone: digits(OWNER_ACCOUNT.phone), password: String(OWNER_ACCOUNT.password) };
  }

  /* tài khoản này có đúng là tài khoản admin tổng định trước không */
  function isOwnerAccount(account) {
    var seed = ownerSeed();
    return !!(account && account.phone === seed.phone &&
      String(account.password || "") === seed.password);
  }

  /* nhận quyền admin tổng cho tài khoản đang đăng nhập, chỉ khi:
     · chưa ai giữ quyền (hoặc tài khoản giữ quyền đã bị xoá), và
     · tài khoản đang đăng nhập đúng người định trước ở OWNER_ACCOUNT. */
  function claimOwner() {
    var current = ownerId();
    var holder = current ? accounts().filter(function (a) { return a.id === current; })[0] : null;
    if (holder) return { id: current, existed: true };

    var user = currentUser();
    if (!user) return { error: "Chưa đăng nhập." };
    if (!isOwnerAccount(user)) return { error: "Tài khoản này không phải admin tổng định trước." };

    write(OWNER_KEY, user.id);
    write("accounts", accounts().map(function (a) {
      return a.id === user.id ? Object.assign({}, a, { role: "owner" }) : a;
    }));
    return { id: user.id, user: user, claimed: true };
  }

  /* admin phụ: người thứ hai duy nhất được vào bảng quản trị, do admin tổng chỉ định.
     Tổng cộng chỉ có 2 tài khoản vào được: admin tổng + admin phụ. */
  var ADMIN2_KEY = "admin2Id";

  function secondAdminId() {
    return read(ADMIN2_KEY, null);
  }

  function setSecondAdmin(id) {
    var owner = ownerId();
    if (!id || id === owner) {
      write(ADMIN2_KEY, null);
      return { ok: true, id: null };
    }
    var account = accounts().filter(function (a) { return a.id === id; })[0] || null;
    if (!account) return { error: "Không tìm thấy tài khoản." };
    write(ADMIN2_KEY, id);
    return { id: id, user: account };
  }

  function isAdminAccount(id) {
    if (!id) return false;
    return ownerId() === id || secondAdminId() === id;
  }

  /* quyền hạn của admin phụ, do admin tổng cấp trong Cài đặt:
     full  = toàn quyền vận hành
     ops   = vận hành & duyệt tiền (đơn, nạp, rút, CSKH, thành viên)
     support = chăm sóc khách hàng (CSKH, thành viên)
     view  = chỉ xem, không thao tác */
  var ADMIN2_ROLE_KEY = "admin2Role";
  var ADMIN2_ROLES = ["full", "ops", "support", "view"];

  function secondAdminRole() {
    var role = read(ADMIN2_ROLE_KEY, "full");
    return ADMIN2_ROLES.indexOf(role) === -1 ? "full" : role;
  }

  function setSecondAdminRole(role) {
    if (ADMIN2_ROLES.indexOf(role) === -1) return { error: "Quyền hạn không hợp lệ." };
    write(ADMIN2_ROLE_KEY, role);
    return { role: role };
  }

  /* đóng băng tài khoản khách: ghi thẳng vào tài khoản nên trang khách đọc được ngay */
  function setFrozen(id, on) {
    var found = null;
    var list = accounts().map(function (a) {
      if (a.id !== id) return a;
      found = Object.assign({}, a, {
        frozen: !!on,
        frozenAt: on ? new Date().toISOString() : null
      });
      return found;
    });
    if (!found) return { error: "Không tìm thấy tài khoản." };
    write("accounts", list);
    return { user: found };
  }

  function isFrozen(id) {
    var account = accounts().filter(function (a) { return a.id === id; })[0];
    return !!(account && account.frozen);
  }

  /* ---------------- danh mục sản phẩm: MỘT nguồn chung cho trang quản trị và trang khách ----------------
     Trước đây mỗi bên giữ danh sách riêng; nay thêm/sửa/ẩn sản phẩm ở quản trị là ghi vào đây và
     trang khách (Orders → Available Products) đọc lại đúng danh sách đó. */
  var PRODUCT_KEY = "products";
  var DEFAULT_PRODUCTS = [
    { id: "SP-001", name: "Calvin Klein Modern Tee Navy", brand: "Calvin Klein", cat: "Áo", price: 35.0, comm: 0.06, img: "assets/img/1f92f8eda316.jpg", status: "active" },
    { id: "SP-002", name: "Ralph Lauren Polo Crewneck Forest", brand: "Ralph Lauren", cat: "Áo", price: 437.8, comm: 0.79, img: "assets/img/9552ec7ee97a.jpg", status: "active" },
    { id: "SP-003", name: "Salomon Ultra Pioneer Cycling Biking", brand: "Salomon", cat: "Giày", price: 143.99, comm: 0.26, img: "assets/img/7156626eac2d.jpg", status: "active" },
    { id: "SP-004", name: "Nike Therma-FIT Hoodie Heather Grey", brand: "Nike", cat: "Áo", price: 71.25, comm: 0.13, img: "assets/img/5608e411f293.jpg", status: "active" },
    { id: "SP-005", name: "Tommy Hilfiger Custom Shirt Sand", brand: "Tommy Hilfiger", cat: "Áo", price: 71.55, comm: 0.13, img: "assets/img/75a367fa8c74.jpg", status: "active" },
    { id: "SP-006", name: "Champion Powerblend Sweatshirt Khaki Tan", brand: "Champion", cat: "Áo", price: 52.5, comm: 0.09, img: "assets/img/8ccc570c93b6.jpg", status: "active" },
    { id: "SP-007", name: "Ralph Lauren Custom Shirt Heather", brand: "Ralph Lauren", cat: "Áo", price: 118.75, comm: 0.21, img: "assets/img/bede6fe08f8f.jpg", status: "active" },
    { id: "SP-008", name: "Gucci Blade T-Shirt Forest Green", brand: "Gucci", cat: "Áo", price: 649.0, comm: 1.17, img: "assets/img/d294a94bfa3e.jpg", status: "active" },
    { id: "SP-009", name: "Zara Faux Leather Bomber Jacket Black", brand: "Zara", cat: "Áo", price: 159.0, comm: 0.29, img: "assets/img/f21/products/p1.jpg", status: "active" },
    { id: "SP-010", name: "COS Cashmere Blend Crewneck Ivory", brand: "COS", cat: "Áo", price: 225.0, comm: 0.41, img: "assets/img/f21/products/p2.jpg", status: "active" },
    { id: "SP-011", name: "Massimo Dutti Belted Trench Coat Sand", brand: "Massimo Dutti", cat: "Áo", price: 349.0, comm: 0.63, img: "assets/img/f21/products/p3.jpg", status: "active" },
    { id: "SP-012", name: "Axel Arigato Court Sneakers White", brand: "Axel Arigato", cat: "Giày", price: 178.5, comm: 0.32, img: "assets/img/f21/products/p4.jpg", status: "active" },
    { id: "SP-013", name: "Suitsupply Navy Wool Blazer", brand: "Suitsupply", cat: "Áo", price: 459.0, comm: 0.83, img: "assets/img/f21/products/p5.jpg", status: "active" },
    { id: "SP-014", name: "Polène Numéro Neuf Tote Camel", brand: "Polène", cat: "Túi xách", price: 289.0, comm: 0.52, img: "assets/img/f21/products/p6.jpg", status: "active" },
    { id: "SP-015", name: "Omega Seamaster Diver 300M Steel", brand: "Omega", cat: "Đồng hồ", price: 6400.0, comm: 11.52, img: "assets/img/f21/products/p7.jpg", status: "active" },
    { id: "SP-016", name: "Bottega Veneta Intrecciato Leather Tote", brand: "Bottega Veneta", cat: "Túi xách", price: 3900.0, comm: 7.02, img: "assets/img/f21/products/p8.jpg", status: "active" },
    { id: "SP-017", name: "Moncler Maya Down Jacket Black", brand: "Moncler", cat: "Áo", price: 1850.0, comm: 3.33, img: "assets/img/f21/products/p9.jpg", status: "active" },
    { id: "SP-018", name: "Cartier Love Bracelet 18k Yellow Gold", brand: "Cartier", cat: "Trang sức", price: 7350.0, comm: 13.23, img: "assets/img/f21/products/p10.jpg", status: "active" },
    { id: "SP-019", name: "Brunello Cucinelli Cashmere Overcoat Camel", brand: "Brunello Cucinelli", cat: "Áo", price: 4950.0, comm: 8.91, img: "assets/img/f21/products/p11.jpg", status: "active" },
    { id: "SP-020", name: "Rimowa Original Cabin Aluminium", brand: "Rimowa", cat: "Vali", price: 2350.0, comm: 4.23, img: "assets/img/f21/products/p12.jpg", status: "active" }
  ];

  function products() {
    var saved = read(PRODUCT_KEY, null);
    if (Array.isArray(saved)) return saved;

    /* nhập danh sách admin đã lưu trước đây (khoá cũ) để không mất chỉnh sửa */
    var legacy = null;
    try { legacy = JSON.parse(localStorage.getItem("f21admin.v1.products")); } catch (err) { legacy = null; }
    var seed = Array.isArray(legacy) && legacy.length
      ? legacy
      : DEFAULT_PRODUCTS.map(function (p) { return Object.assign({}, p); });
    write(PRODUCT_KEY, seed);
    return seed;
  }

  function saveProducts(list) {
    write(PRODUCT_KEY, Array.isArray(list) ? list : []);
    return list;
  }

  function visibleProducts() {
    return products().filter(function (p) { return p.status !== "hidden"; });
  }

  /* admin tổng tạo tài khoản khách trực tiếp (không tạo phiên đăng nhập) */
  function createCustomer(data) {
    var name = String(data && data.name || "").trim();
    var p = digits(data && data.phone);
    var password = String(data && data.password || "");
    var referrer = data && data.refCode ? findSale(data.refCode) : null;
    if (name.length < 2) return { error: "Nhập họ tên khách hàng." };
    if (p.length < 8) return { error: "Số điện thoại phải có ít nhất 8 số." };
    if (password && password.length < 6) return { error: "Mật khẩu phải từ 6 ký tự." };
    if (findAccount(p)) return { error: "Số điện thoại này đã có tài khoản." };

    var account = {
      id: uid("U"),
      name: name,
      phone: p,
      password: password || "123456",
      role: "customer",
      refBy: referrer ? referrer.code : null,
      refByStaff: referrer ? referrer.name : "",
      refAt: referrer ? new Date().toISOString() : null,
      createdAt: new Date().toISOString()
    };
    var list = accounts();
    list.push(account);
    write("accounts", list);
    return { user: account };
  }

  /* ---------------- khách hàng & đơn của mọi tài khoản (cho trang quản trị) ---------------- */
  function commissionOf(value) {
    var n = Number(String(value == null ? "" : value).replace(/[^0-9.]/g, ""));
    return isFinite(n) ? n : 0;
  }

  function customers() {
    var all = read("requests", {});
    return accounts().filter(function (a) {
      return a.role !== "sale" && a.role !== "staff" && a.role !== "branch";
    }).map(function (a) {
      var orders = (all[a.id] || []).filter(function (r) { return r.type === "order"; });
      var total = 0, commission = 0;
      orders.forEach(function (o) {
        total += Number(o.amount) || Number(o.price) || 0;
        commission += commissionOf(o.commission);
      });
      return Object.assign({}, a, {
        orderCount: orders.length,
        total: total,
        commission: commission,
        lastOrderAt: orders.length ? orders[0].createdAt : null
      });
    });
  }

  /* mọi yêu cầu (nạp / rút / đơn) của tất cả tài khoản, kèm tên khách — dùng cho Tổng quan */
  function allRequests(type) {
    var all = read("requests", {});
    var byId = {};
    accounts().forEach(function (a) { byId[a.id] = a; });
    var out = [];
    Object.keys(all).forEach(function (userId) {
      (all[userId] || []).forEach(function (r) {
        if (type && r.type !== type) return;
        var acc = byId[userId] || null;
        out.push(Object.assign({}, r, {
          userId: userId,
          customerName: acc ? acc.name : "—",
          customerPhone: acc ? acc.phone : ""
        }));
      });
    });
    return out.sort(function (x, y) {
      return String(y.createdAt || "").localeCompare(String(x.createdAt || ""));
    });
  }

  function allOrders() {
    var all = read("requests", {});
    var byId = {};
    accounts().forEach(function (a) { byId[a.id] = a; });
    var out = [];
    Object.keys(all).forEach(function (userId) {
      (all[userId] || []).forEach(function (r) {
        if (r.type !== "order") return;
        var acc = byId[userId] || null;
        out.push(Object.assign({}, r, {
          userId: userId,
          customerName: acc ? acc.name : "—",
          customerPhone: acc ? acc.phone : "",
          refBy: r.refBy || (acc ? acc.refBy : null) || null,
          refByStaff: r.refByStaff || (acc ? acc.refByStaff : "") || ""
        }));
      });
    });
    return out.sort(function (x, y) {
      return String(y.createdAt || "").localeCompare(String(x.createdAt || ""));
    });
  }

  /* ---------------- địa chỉ giao hàng ---------------- */
  function addresses() {
    var all = read("addresses", {});
    return all[ownerKey()] || [];
  }

  function saveAddresses(list) {
    var all = read("addresses", {});
    all[ownerKey()] = list;
    write("addresses", all);
  }

  function addAddress(data) {
    var list = addresses();
    var record = {
      id: uid("AD"),
      name: data.name,
      phone: data.phone,
      address: data.address,
      isDefault: list.length === 0 || !!data.isDefault,
      createdAt: new Date().toISOString()
    };
    if (record.isDefault) {
      list = list.map(function (a) { return Object.assign({}, a, { isDefault: false }); });
    }
    list.unshift(record);
    saveAddresses(list);
    return record;
  }

  function updateAddress(id, data) {
    var list = addresses().map(function (a) {
      return a.id === id ? Object.assign({}, a, data) : a;
    });
    saveAddresses(list);
  }

  function removeAddress(id) {
    var list = addresses().filter(function (a) { return a.id !== id; });
    if (list.length && !list.some(function (a) { return a.isDefault; })) {
      list[0] = Object.assign({}, list[0], { isDefault: true });
    }
    saveAddresses(list);
  }

  function setDefaultAddress(id) {
    var list = addresses().map(function (a) {
      return Object.assign({}, a, { isDefault: a.id === id });
    });
    saveAddresses(list);
  }

  /* ---------------- yêu cầu nạp / rút / đơn hàng ---------------- */
  function requests() {
    var all = read("requests", {});
    return all[ownerKey()] || [];
  }

  function addRequest(type, data) {
    var all = read("requests", {});
    var list = all[ownerKey()] || [];
    var record = Object.assign({
      id: (type === "topup" ? "NP-" : type === "withdraw" ? "RT-" : "OD-") + String(Date.now()).slice(-5),
      type: type,
      status: "pending",
      createdAt: new Date().toISOString()
    }, data);
    list.unshift(record);
    all[ownerKey()] = list;
    write("requests", all);
    return record;
  }

  /* ---------------- ví số dư & sổ cái ----------------
     Số dư KHÔNG lưu riêng — luôn tính lại từ sổ cái (credit − debit) nên không bao giờ lệch.
     Mỗi lần duyệt nạp/rút ghi đúng MỘT dòng sổ cái gắn với mã yêu cầu; từ chối thì không ghi sổ. */
  function amountOf(value) {
    if (typeof value === "number") return isFinite(value) ? value : 0;
    var s = String(value == null ? "" : value).replace(/[^0-9.,]/g, "");
    if (!s) return 0;
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
    var n = Number(s);
    return isFinite(n) ? n : 0;
  }

  function ledgerAll() {
    var all = read("ledger", {});
    return all && typeof all === "object" ? all : {};
  }

  function ledger(userId) {
    var list = ledgerAll()[userId || ownerKey()];
    return Array.isArray(list) ? list : [];
  }

  function addLedgerEntry(userId, entry) {
    var all = ledgerAll();
    var list = Array.isArray(all[userId]) ? all[userId] : [];
    var record = Object.assign({
      id: uid("GD"),
      at: new Date().toISOString()
    }, entry);
    list.unshift(record);
    all[userId] = list.slice(0, 500);
    write("ledger", all);
    return record;
  }

  function balanceOf(userId) {
    var id = userId || ownerKey();
    var available = 0, totalIn = 0, totalOut = 0;
    ledger(id).forEach(function (e) {
      var credit = Number(e.credit) || 0;
      var debit = Number(e.debit) || 0;
      available += credit - debit;
      totalIn += credit;
      totalOut += debit;
    });
    /* tiền khách đang xin rút nhưng chưa duyệt → hiển thị ở ô "Frozen Balance" */
    var frozen = (read("requests", {})[id] || []).reduce(function (sum, r) {
      return r.type === "withdraw" && (r.status || "pending") === "pending"
        ? sum + amountOf(r.amount) : sum;
    }, 0);
    return { available: available, frozen: frozen, totalIn: totalIn, totalOut: totalOut };
  }

  /* duyệt / từ chối yêu cầu nạp hoặc rút — kết quả ghi thẳng vào yêu cầu (một nguồn duy nhất) */
  function reviewRequest(userId, requestId, status, extra) {
    var all = read("requests", {});
    var list = Array.isArray(all[userId]) ? all[userId] : [];
    var target = list.filter(function (r) { return r.id === requestId; })[0] || null;
    if (!target) return { error: "Không tìm thấy yêu cầu." };
    if (target.type !== "topup" && target.type !== "withdraw") {
      return { error: "Chỉ duyệt được yêu cầu nạp hoặc rút." };
    }
    if ((target.status || "pending") !== "pending") {
      return { error: "Yêu cầu " + target.id + " đã được xử lý trước đó." };
    }
    if (status !== "approved" && status !== "rejected") return { error: "Trạng thái không hợp lệ." };

    var reason = String((extra && extra.reason) || "").trim();
    if (status === "rejected" && reason.length < 3) {
      return { error: "Nhập lý do từ chối (ít nhất 3 ký tự)." };
    }

    var reviewer = currentUser();
    var amount = amountOf(target.amount);
    var patch = {
      status: status,
      reviewedAt: new Date().toISOString(),
      reviewedBy: reviewer ? reviewer.name : "Quản trị",
      reason: status === "rejected" ? reason : ""
    };
    var entry = null;

    if (status === "approved") {
      var before = balanceOf(userId).available;
      if (target.type === "withdraw" && before < amount) {
        return { error: "Số dư khả dụng không đủ: còn " + money(before) + ", cần " + money(amount) + "." };
      }
      var delta = target.type === "topup" ? amount : -amount;
      entry = addLedgerEntry(userId, {
        kind: target.type,
        refId: target.id,
        credit: target.type === "topup" ? amount : 0,
        debit: target.type === "withdraw" ? amount : 0,
        note: (target.type === "topup" ? "Nạp tiền" : "Rút tiền") +
          (target.bank || target.method ? " · " + (target.bank || target.method) : "") +
          " · " + target.id,
        balanceBefore: before,
        balanceAfter: before + delta
      });
      patch.ledgerId = entry.id;
      patch.creditedAmount = target.type === "topup" ? amount : 0;
    }

    all[userId] = list.map(function (r) {
      return r.id === requestId ? Object.assign({}, r, patch) : r;
    });
    write("requests", all);
    return { request: Object.assign({}, target, patch), ledger: entry, balance: balanceOf(userId) };
  }

  /* ---------------- thẻ rút tiền ---------------- */
  function cards() {
    var all = read("cards", {});
    return all[ownerKey()] || [];
  }

  function addCard(label, holder) {
    var all = read("cards", {});
    var list = all[ownerKey()] || [];
    var record = { id: uid("CD"), label: label, holder: holder, createdAt: new Date().toISOString() };
    list.unshift(record);
    all[ownerKey()] = list;
    write("cards", all);
    return record;
  }

  /* ---------------- hội thoại hỗ trợ ---------------- */
  function chat() {
    var all = read("chats", {});
    return all[ownerKey()] || [];
  }

  function saveChat(list) {
    var all = read("chats", {});
    all[ownerKey()] = list.slice(-200);
    write("chats", all);
  }

  /* ---------------- hộp thư CSKH (trang quản trị đọc & trả lời khách) ---------------- */
  function allChats() {
    var all = read("chats", {});
    if (!all || typeof all !== "object") return [];
    var byId = {};
    accounts().forEach(function (a) { byId[a.id] = a; });
    var seen = read("chatSeen", {});
    if (!seen || typeof seen !== "object") seen = {};

    return Object.keys(all).map(function (userId) {
      var list = Array.isArray(all[userId]) ? all[userId] : [];
      if (!list.length) return null;
      var acc = byId[userId] || null;
      var last = list[list.length - 1] || {};
      var seenAt = Number(seen[userId]) || 0;
      var unread = list.filter(function (m) {
        return m && m.from === "user" && Number(m.at) > seenAt;
      }).length;
      return {
        userId: userId,
        name: acc ? acc.name : "Khách đã xoá tài khoản",
        phone: acc ? acc.phone : "",
        messages: list,
        count: list.length,
        lastAt: Number(last.at) || 0,
        lastText: last.text || (last.image ? "[ảnh]" : ""),
        lastFrom: last.from || "",
        unread: unread
      };
    }).filter(function (c) { return !!c; }).sort(function (x, y) {
      return (y.lastAt || 0) - (x.lastAt || 0);
    });
  }

  function markChatSeen(userId) {
    if (!userId) return;
    var seen = read("chatSeen", {});
    if (!seen || typeof seen !== "object") seen = {};
    seen[userId] = Date.now();
    write("chatSeen", seen);
  }

  function unreadChatCount() {
    return allChats().filter(function (c) { return c.unread > 0; }).length;
  }

  /* admin trả lời khách: ghi vào đúng hội thoại của khách để trang Help hiện ra */
  function sendAgentMessage(userId, text) {
    var value = String(text == null ? "" : text).trim();
    if (!userId) return { error: "Chưa chọn hội thoại." };
    if (!value) return { error: "Nhập nội dung trả lời." };
    var all = read("chats", {});
    var list = Array.isArray(all[userId]) ? all[userId] : [];
    var me = currentUser();
    var msg = { from: "admin", text: value, at: Date.now(), by: me ? me.name : "CSKH" };
    list.push(msg);
    all[userId] = list.slice(-200);
    write("chats", all);
    markChatSeen(userId);
    return { message: msg };
  }

  function chatAudio() {
    return read("chatAudio", true) !== false;
  }

  function setChatAudio(on) {
    write("chatAudio", !!on);
  }

  window.F21 = {
    chat: chat,
    saveChat: saveChat,
    allChats: allChats,
    markChatSeen: markChatSeen,
    unreadChatCount: unreadChatCount,
    sendAgentMessage: sendAgentMessage,
    chatAudio: chatAudio,
    setChatAudio: setChatAudio,
    uid: uid,
    digits: digits,
    money: money,
    register: register,
    login: login,
    setPassword: setPassword,
    changePassword: changePassword,
    loginLog: loginLog,
    clearLoginLog: clearLoginLog,
    currentSession: currentSession,
    deviceInfo: deviceInfo,
    deviceNoticeSeen: deviceNoticeSeen,
    dismissDeviceNotice: dismissDeviceNotice,
    secondAdminId: secondAdminId,
    setSecondAdmin: setSecondAdmin,
    secondAdminRole: secondAdminRole,
    setSecondAdminRole: setSecondAdminRole,
    isAdminAccount: isAdminAccount,
    setFrozen: setFrozen,
    isFrozen: isFrozen,
    products: products,
    saveProducts: saveProducts,
    visibleProducts: visibleProducts,
    findAccount: findAccount,
    currentUser: currentUser,
    logout: logout,
    accounts: accounts,
    customers: customers,
    allOrders: allOrders,
    allRequests: allRequests,
    sales: saleList,
    findSale: findSale,
    grantSale: grantSale,
    updateSale: updateSale,
    setSaleCode: setSaleCode,
    ownerId: ownerId,
    claimOwner: claimOwner,
    ownerSeed: ownerSeed,
    isOwnerAccount: isOwnerAccount,
    nextSaleCode: nextSaleCode,
    createCustomer: createCustomer,
    addresses: addresses,
    addAddress: addAddress,
    updateAddress: updateAddress,
    removeAddress: removeAddress,
    setDefaultAddress: setDefaultAddress,
    requests: requests,
    addRequest: addRequest,
    reviewRequest: reviewRequest,
    balanceOf: balanceOf,
    ledger: ledger,
    addLedgerEntry: addLedgerEntry,
    amountOf: amountOf,
    cards: cards,
    addCard: addCard
  };
})();
