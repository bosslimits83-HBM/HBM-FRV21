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

  /* ---------------- mật khẩu: băm PBKDF2-SHA256, KHÔNG lưu plaintext ----------------
     Băm đồng bộ ngay trong trang để giữ nguyên luồng đăng nhập hiện có (không cần Promise).
     Tài khoản chỉ lưu { passwordHash, passwordSalt, passwordIter }. */
  var PBKDF2_ITER = 8000;
  var SHA_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

  function utf8Bytes(str) {
    var out = [];
    var s = String(str == null ? "" : str);
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c >= 0xd800 && c <= 0xdbff) {
        var c2 = s.charCodeAt(++i) || 0;
        var cp = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
        out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
      } else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return new Uint8Array(out);
  }

  function sha256(bytes) {
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var len = bytes.length;
    var total = (((len + 9 + 63) >> 6) << 6);
    var msg = new Uint8Array(total);
    msg.set(bytes);
    msg[len] = 0x80;
    var bits = len * 8;
    var hi = Math.floor(bits / 4294967296);
    var lo = bits >>> 0;
    msg[total - 8] = (hi >>> 24) & 255; msg[total - 7] = (hi >>> 16) & 255;
    msg[total - 6] = (hi >>> 8) & 255; msg[total - 5] = hi & 255;
    msg[total - 4] = (lo >>> 24) & 255; msg[total - 3] = (lo >>> 16) & 255;
    msg[total - 2] = (lo >>> 8) & 255; msg[total - 1] = lo & 255;

    var w = new Int32Array(64);
    for (var off = 0; off < total; off += 64) {
      var i;
      for (i = 0; i < 16; i++) {
        w[i] = (msg[off + i * 4] << 24) | (msg[off + i * 4 + 1] << 16) |
          (msg[off + i * 4 + 2] << 8) | msg[off + i * 4 + 3];
      }
      for (i = 16; i < 64; i++) {
        var s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        var s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + SHA_K[i] + w[i]) | 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var mj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + mj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0;
        d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }

    var out = new Uint8Array(32);
    for (i = 0; i < 8; i++) {
      out[i * 4] = (H[i] >>> 24) & 255; out[i * 4 + 1] = (H[i] >>> 16) & 255;
      out[i * 4 + 2] = (H[i] >>> 8) & 255; out[i * 4 + 3] = H[i] & 255;
    }
    return out;
  }

  function hmacSha256(keyBytes, msgBytes) {
    var block = 64;
    var key = keyBytes.length > block ? sha256(keyBytes) : keyBytes;
    var ipad = new Uint8Array(block), opad = new Uint8Array(block);
    for (var i = 0; i < block; i++) {
      var b = i < key.length ? key[i] : 0;
      ipad[i] = b ^ 0x36; opad[i] = b ^ 0x5c;
    }
    var inner = new Uint8Array(block + msgBytes.length);
    inner.set(ipad); inner.set(msgBytes, block);
    var innerHash = sha256(inner);
    var outer = new Uint8Array(block + 32);
    outer.set(opad); outer.set(innerHash, block);
    return sha256(outer);
  }

  function bytesToHex(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i++) s += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
    return s;
  }

  function hexToBytes(hex) {
    var out = new Uint8Array(hex.length / 2);
    for (var i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
    return out;
  }

  /* PBKDF2-HMAC-SHA256, khoá dẫn xuất 32 byte → hex */
  function pbkdf2Hex(password, saltHex, iterations) {
    var pw = utf8Bytes(password);
    var salt = hexToBytes(String(saltHex || ""));
    var block = new Uint8Array(salt.length + 4);
    block.set(salt);
    block[salt.length + 3] = 1;  /* block index = 1 */
    var u = hmacSha256(pw, block);
    var out = u.slice();
    var iter = Number(iterations) || PBKDF2_ITER;
    for (var i = 1; i < iter; i++) {
      u = hmacSha256(pw, u);
      for (var j = 0; j < out.length; j++) out[j] ^= u[j];
    }
    return bytesToHex(out);
  }

  function randomSalt() {
    var bytes = new Uint8Array(16);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (var i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    return bytesToHex(bytes);
  }

  function makePasswordRecord(password) {
    var salt = randomSalt();
    return {
      passwordHash: pbkdf2Hex(String(password == null ? "" : password), salt, PBKDF2_ITER),
      passwordSalt: salt,
      passwordIter: PBKDF2_ITER,
      passwordChangedAt: new Date().toISOString()
    };
  }

  function verifyPassword(account, password) {
    if (!account) return false;
    var value = String(password == null ? "" : password);
    if (account.passwordHash && account.passwordSalt) {
      return pbkdf2Hex(value, account.passwordSalt, account.passwordIter) === account.passwordHash;
    }
    /* dữ liệu cũ lưu plaintext: chỉ dùng để nâng cấp một lần khi đăng nhập đúng */
    return String(account.password || "") === value;
  }

  /* ghi bản đã băm và xoá mật khẩu plaintext khỏi tài khoản */
  function upgradePasswordRecord(account, password) {
    if (!account || !account.password) return;
    write("accounts", accounts().map(function (a) {
      if (a.id !== account.id) return a;
      var copy = Object.assign({}, a, makePasswordRecord(password));
      delete copy.password;
      return copy;
    }));
  }

  /* ---------------- chống dò mật khẩu ---------------- */
  var ATTEMPT_KEY = "loginAttempts";
  var MAX_ATTEMPTS = 5;
  var ATTEMPT_WINDOW = 10 * 60 * 1000;  /* 5 lần sai trong 10 phút */
  var LOCK_TIME = 10 * 60 * 1000;       /* khoá 10 phút */

  function attemptMap() {
    var m = read(ATTEMPT_KEY, {});
    return m && typeof m === "object" ? m : {};
  }

  /* bị khoá chưa — trả về số phút còn lại */
  function loginLock(phone) {
    var rec = attemptMap()[digits(phone)];
    if (!rec || !rec.until) return 0;
    var left = rec.until - Date.now();
    return left > 0 ? Math.ceil(left / 60000) : 0;
  }

  function noteLoginFailure(phone) {
    var key = digits(phone);
    var map = attemptMap();
    var rec = map[key];
    if (!rec || Date.now() - Number(rec.firstAt || 0) > ATTEMPT_WINDOW) {
      rec = { count: 0, firstAt: Date.now(), until: 0 };
    }
    rec.count = (Number(rec.count) || 0) + 1;
    var lockedNow = rec.count >= MAX_ATTEMPTS;
    if (lockedNow) {
      rec.until = Date.now() + LOCK_TIME;
      rec.count = 0;
      rec.firstAt = Date.now();
    }
    map[key] = rec;
    write(ATTEMPT_KEY, map);
    return lockedNow ? 0 : Math.max(0, MAX_ATTEMPTS - rec.count);
  }

  function clearLoginFailures(phone) {
    var key = digits(phone);
    var map = attemptMap();
    if (!map[key]) return;
    delete map[key];
    write(ATTEMPT_KEY, map);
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
    var account = Object.assign({
      id: uid("U"),
      name: name.trim(),
      phone: p,
      role: "customer",
      refBy: referrer ? referrer.code : null,
      refByStaff: referrer ? referrer.name : "",
      refAt: referrer ? new Date().toISOString() : null,
      createdAt: new Date().toISOString()
    }, makePasswordRecord(password));
    list.push(account);
    write("accounts", list);
    write("session", { userId: account.id, at: Date.now() });
    recordLogin(account, "register");
    return { user: account };
  }

  function login(phone, password) {
    var p = digits(phone);
    var account = findAccount(p);
    var locked = loginLock(p);
    if (locked) {
      return { error: "Too many failed attempts. Try again in " + locked + " minutes.", locked: true };
    }
    if (!account) {
      noteLoginFailure(p);
      return { error: "No account found for this phone number." };
    }
    if (!verifyPassword(account, password)) {
      var left = noteLoginFailure(p);
      return {
        error: left > 0
          ? "Incorrect password. " + left + " attempt" + (left === 1 ? "" : "s") + " left."
          : "Too many failed attempts. Try again in 10 minutes.",
        locked: left === 0
      };
    }
    if (account.frozen) return { error: "This account is temporarily locked. Please contact support." };
    clearLoginFailures(p);
    upgradePasswordRecord(account, password);  /* dữ liệu cũ plaintext → băm một lần */
    write("session", { userId: account.id, at: Date.now() });
    recordLogin(findAccount(p) || account, "login");
    return { user: findAccount(p) || account };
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
    var locked = loginLock(user.phone);
    if (locked) return { error: "Quá nhiều lần nhập sai. Thử lại sau " + locked + " phút." };
    if (!verifyPassword(user, current)) {
      noteLoginFailure(user.phone);
      return { error: "Mật khẩu hiện tại không đúng." };
    }
    if (!next || String(next).length < 6) return { error: "Mật khẩu mới phải từ 6 ký tự." };
    if (String(next) === String(current)) return { error: "Mật khẩu mới phải khác mật khẩu hiện tại." };
    var record = makePasswordRecord(next);
    write("accounts", accounts().map(function (a) {
      if (a.id !== user.id) return a;
      var copy = Object.assign({}, a, record);
      delete copy.password;
      return copy;
    }));
    clearLoginFailures(user.phone);
    return { ok: true };
  }

  function setPassword(phone, password) {
    var account = findAccount(phone);
    if (!account) return { error: "No account found for this phone number." };
    if (!password || password.length < 6) return { error: "Password must be at least 6 characters." };
    var list = accounts().map(function (a) {
      if (a.id !== account.id) return a;
      var copy = Object.assign({}, a, makePasswordRecord(password));
      delete copy.password;
      return copy;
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
    /* dữ liệu cũ có thể đã lưu 1, 2… (mã ra "1", "2"); mã cấp mới luôn bắt đầu từ REF_START */
    if (!isFinite(n) || n < REF_START) n = REF_START;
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
    var account = Object.assign({
      id: uid("U"),
      name: name,
      phone: p,
      role: "sale",
      refCode: code,
      refBy: null,
      createdAt: createdAt
    }, makePasswordRecord(password));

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
     KHÔNG có cặp số điện thoại/mật khẩu mặc định nào trong mã nguồn công khai.
     Tài khoản admin tổng khai báo trong tệp cấu hình cục bộ `owner.config.js` (không đưa lên repo):
         window.F21_OWNER = { phone: "09xxxxxxxx" };
     Người giữ quyền đăng nhập đúng tài khoản có số điện thoại đó (mật khẩu của chính tài khoản,
     đã băm) rồi mở bảng quản trị một lần — trình duyệt đó ghi nhớ ownerId. */
  var OWNER_KEY = "ownerId";

  function ownerId() {
    return read(OWNER_KEY, null);
  }

  function ownerSeed() {
    var config = window.F21_OWNER && typeof window.F21_OWNER === "object" ? window.F21_OWNER : null;
    var phone = config ? digits(config.phone) : "";
    return { phone: phone, configured: !!phone };
  }

  /* tài khoản này có đúng là tài khoản admin tổng đã cấu hình không */
  function isOwnerAccount(account) {
    var seed = ownerSeed();
    return !!(account && seed.configured && account.phone === seed.phone);
  }

  /* nhận quyền admin tổng cho tài khoản đang đăng nhập, chỉ khi:
     · chưa ai giữ quyền (hoặc tài khoản giữ quyền đã bị xoá), và
     · tài khoản đang đăng nhập đúng số điện thoại đã cấu hình trong owner.config.js. */
  function claimOwner() {
    var current = ownerId();
    var holder = current ? accounts().filter(function (a) { return a.id === current; })[0] : null;
    if (holder) return { id: current, existed: true };

    if (!ownerSeed().configured) {
      return { error: "Chưa cấu hình admin tổng: tạo tệp owner.config.js với window.F21_OWNER = { phone: \"09…\" }." };
    }

    var user = currentUser();
    if (!user) return { error: "Chưa đăng nhập." };
    if (!isOwnerAccount(user)) return { error: "Tài khoản này không phải admin tổng đã cấu hình." };

    write(OWNER_KEY, user.id);
    write("accounts", accounts().map(function (a) {
      return a.id === user.id ? Object.assign({}, a, { role: "owner" }) : a;
    }));
    return { id: user.id, user: user, claimed: true };
  }

  /* ---------------- tài khoản admin cấu hình (owner.config.js) ----------------
     Ngoài số điện thoại admin tổng, tệp cấu hình cục bộ có thể khai báo một tài khoản
     đăng nhập quản trị riêng, không dùng số điện thoại khách:
         window.F21_OWNER = { phone: "09…", admin: { user: "admin8386", salt: "…", iter: 8000, key: "…" } };
     Trang chỉ giữ KHOÁ BĂM PBKDF2-SHA256 của mật khẩu, không giữ mật khẩu gốc.
     Đăng nhập đúng thì tài khoản quản trị giữ ghế admin tổng (thay ghế tạm của một
     tài khoản khách, nếu có) — vẫn đúng luật chỉ 2 tài khoản vào được bảng quản trị. */
  function adminSeed() {
    var config = window.F21_OWNER && typeof window.F21_OWNER === "object" ? window.F21_OWNER : null;
    var admin = config && config.admin && typeof config.admin === "object" ? config.admin : null;
    var user = admin ? String(admin.user || "").trim() : "";
    var key = admin ? String(admin.key || "").trim() : "";
    var salt = admin ? String(admin.salt || "").trim() : "";
    return {
      user: user, key: key, salt: salt,
      iter: admin ? Number(admin.iter) || PBKDF2_ITER : PBKDF2_ITER,
      configured: !!(user && key && salt)
    };
  }

  /* cấu hình cho trang đăng nhập quản trị: chỉ đưa tên tài khoản, không đưa khoá băm ra UI */
  function adminConfig() {
    var seed = adminSeed();
    return { configured: seed.configured, user: seed.user };
  }

  function adminAccount() {
    return accounts().filter(function (a) { return a.admin === true; })[0] || null;
  }

  function adminLogin(user, password) {
    var seed = adminSeed();
    if (!seed.configured) {
      return { error: "Chưa cấu hình tài khoản admin: thêm admin { user, salt, key } vào owner.config.js." };
    }
    if (String(user || "").trim() !== seed.user) {
      return { error: "Sai tài khoản hoặc mật khẩu quản trị." };
    }
    var locked = loginLock(seed.user);
    if (locked) {
      return { error: "Too many failed attempts. Try again in " + locked + " minutes.", locked: true };
    }
    if (pbkdf2Hex(String(password == null ? "" : password), seed.salt, seed.iter) !== seed.key) {
      var left = noteLoginFailure(seed.user);
      return {
        error: left > 0
          ? "Sai tài khoản hoặc mật khẩu quản trị. Còn " + left + " lần thử."
          : "Sai quá nhiều lần. Thử lại sau 10 phút.",
        locked: left === 0
      };
    }
    clearLoginFailures(seed.user);

    var list = accounts();
    var account = adminAccount();
    if (!account) {
      account = {
        id: uid("A"),
        name: "Admin",
        phone: seed.user,
        role: "owner",
        admin: true,
        createdAt: new Date().toISOString()
      };
      list.push(account);
    }
    /* tài khoản khách đang tạm giữ ghế admin tổng thì trả về role khách */
    list = list.map(function (a) {
      if (a.id === account.id) return Object.assign({}, a, { role: "owner" });
      if (a.role === "owner") return Object.assign({}, a, { role: "customer" });
      return a;
    });
    write("accounts", list);
    write(OWNER_KEY, account.id);
    write("session", { userId: account.id, at: Date.now() });
    recordLogin(adminAccount() || account, "admin");
    return { user: account };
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
    { id: "SP-020", name: "Rimowa Original Cabin Aluminium", brand: "Rimowa", cat: "Vali", price: 2350.0, comm: 4.23, img: "assets/img/f21/products/p12.jpg", status: "active" },
    { id: "SP-021", name: "Tag Heuer Carrera Chronograph Steel", brand: "Tag Heuer", cat: "Đồng hồ", price: 5450.0, comm: 9.81, img: "assets/img/f21/products/p13.jpg", status: "active" },
    { id: "SP-022", name: "Saint Laurent Sac de Jour Calfskin Black", brand: "Saint Laurent", cat: "Túi xách", price: 2890.0, comm: 5.2, img: "assets/img/f21/products/p14.jpg", status: "active" },
    { id: "SP-023", name: "Tiffany & Co. Soleste Diamond Ring", brand: "Tiffany & Co.", cat: "Trang sức", price: 4750.0, comm: 8.55, img: "assets/img/f21/products/p15.jpg", status: "active" },
    { id: "SP-024", name: "Balmain Leather Biker Jacket Black", brand: "Balmain", cat: "Áo", price: 3690.0, comm: 6.64, img: "assets/img/f21/products/p16.jpg", status: "active" },
    { id: "SP-025", name: "Christian Louboutin So Kate Pumps Nude", brand: "Christian Louboutin", cat: "Giày", price: 1290.0, comm: 2.32, img: "assets/img/f21/products/p17.jpg", status: "active" },
    { id: "SP-026", name: "Vacheron Constantin Patrimony Steel", brand: "Vacheron Constantin", cat: "Đồng hồ", price: 9950.0, comm: 17.91, img: "assets/img/f21/products/p18.jpg", status: "active" }
  ];

  /* Ghi nhớ những mã hàng trong bộ mặc định đã từng được đưa vào danh sách.
     Nhờ vậy món admin đã xoá không bị thêm lại ở lần tải sau.
     SEED_GEN là "thế hệ" của bộ mặc định hiện tại: món mới thêm vào DEFAULT_PRODUCTS
     phải mang gen lớn hơn (gen: 2, 3...) thì mới được phát cho máy đã có dữ liệu.
     Máy cũ chưa có sổ đánh dấu: chỉ ghi sổ, KHÔNG thêm gì — món nào đã bị xoá trước đó
     thì coi như đã xoá, không hồi sinh. */
  var DELIVERED_KEY = "products.deliveredIds";
  var SEED_GEN_KEY = "products.seedGen";
  var SEED_GEN = 1;

  function deliveredIds() {
    var list = read(DELIVERED_KEY, null);
    return Array.isArray(list) ? list : null;
  }

  function seedGen() {
    var gen = read(SEED_GEN_KEY, null);
    return typeof gen === "number" ? gen : 0;
  }

  function products() {
    var saved = read(PRODUCT_KEY, null);
    var delivered = deliveredIds();
    var seen = {};
    (delivered || []).forEach(function (id) { seen[id] = true; });
    var gen = seedGen();
    /* máy cũ chưa có sổ đánh dấu: coi như đã phát tới thế hệ hiện tại, chỉ ghi sổ chứ không thêm lại món nào */
    if (delivered === null) gen = SEED_GEN;

    if (Array.isArray(saved)) {
      /* danh sách đã lưu trước đó: chỉ bổ sung món thuộc thế hệ mới hơn mốc đã phát */
      var have = {};
      saved.forEach(function (p) { have[p.id] = true; });
      var added = 0;
      var changed = false;
      DEFAULT_PRODUCTS.forEach(function (p) {
        if (have[p.id]) {
          if (!seen[p.id]) { seen[p.id] = true; changed = true; }
          return;
        }
        if (seen[p.id]) return;               /* đã phát rồi mà nay không còn: admin đã xoá */
        if ((p.gen || 1) <= gen) {
          /* món có từ trước mốc này mà không còn trong danh sách: admin đã xoá — ghi sổ để không bao giờ thêm lại */
          if (!seen[p.id]) { seen[p.id] = true; changed = true; }
          return;
        }
        saved.push(Object.assign({}, p));
        seen[p.id] = true;
        added++;
        changed = true;
      });
      if (added) write(PRODUCT_KEY, saved);
      if (changed) write(DELIVERED_KEY, Object.keys(seen));
      if (gen < SEED_GEN) write(SEED_GEN_KEY, SEED_GEN);
      return saved;
    }

    /* nhập danh sách admin đã lưu trước đây (khoá cũ) để không mất chỉnh sửa */
    var legacy = null;
    try { legacy = JSON.parse(localStorage.getItem("f21admin.v1.products")); } catch (err) { legacy = null; }
    var seed = Array.isArray(legacy) && legacy.length
      ? legacy
      : DEFAULT_PRODUCTS.map(function (p) { return Object.assign({}, p); });
    write(PRODUCT_KEY, seed);
    /* toàn bộ mã mặc định nay đã có mặt: đánh dấu để xoá sau này không bị thêm lại */
    DEFAULT_PRODUCTS.forEach(function (p) { seen[p.id] = true; });
    write(DELIVERED_KEY, Object.keys(seen));
    write(SEED_GEN_KEY, SEED_GEN);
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

    var account = Object.assign({
      id: uid("U"),
      name: name,
      phone: p,
      role: "customer",
      refBy: referrer ? referrer.code : null,
      refByStaff: referrer ? referrer.name : "",
      refAt: referrer ? new Date().toISOString() : null,
      createdAt: new Date().toISOString()
    }, makePasswordRecord(password || "123456"));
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
    /* mã yêu cầu phải duy nhất: hai yêu cầu tạo cùng một giây không được trùng mã,
       vì sổ cái chống ghi trùng theo mã yêu cầu (refId). */
    var prefix = type === "topup" ? "NP-" : type === "withdraw" ? "RT-" : "OD-";
    var taken = {};
    list.forEach(function (r) { taken[r.id] = true; });
    var base = String(Date.now()).slice(-5);
    var newId = prefix + base;
    while (taken[newId]) newId = prefix + base + Math.floor(Math.random() * 90 + 10);
    var record = Object.assign({
      id: newId,
      type: type,
      status: "pending",
      version: 0,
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
    /* chốt chặn cuối: một yêu cầu chỉ được sinh ĐÚNG MỘT dòng sổ cái.
       Nếu đã có dòng cùng refId (do tab khác vừa ghi) thì trả lại dòng cũ, không cộng lần hai. */
    if (entry && entry.refId) {
      var existing = list.filter(function (e) { return e && e.refId === entry.refId; })[0];
      if (existing) return existing;
    }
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
      return {
        error: "Yêu cầu " + target.id + " đã " + (target.status === "approved" ? "được duyệt" : "bị từ chối") +
          (target.reviewedBy ? " bởi " + target.reviewedBy : "") +
          (target.reviewedAt ? " lúc " + new Date(target.reviewedAt).toLocaleString("vi-VN") : "") +
          " — không ghi thêm sổ cái.",
        stale: true
      };
    }
    if (status !== "approved" && status !== "rejected") return { error: "Trạng thái không hợp lệ." };

    /* kiểm tra phiên bản: admin khác vừa đổi yêu cầu này trong lúc hộp xác nhận đang mở */
    var expected = extra && extra.expectedVersion;
    var currentVersion = Number(target.version) || 0;
    if (expected != null && Number(expected) !== currentVersion) {
      return {
        error: "Yêu cầu " + target.id + " vừa thay đổi (bản " + currentVersion + ") — chưa ghi gì, hãy tải lại rồi duyệt lại.",
        stale: true
      };
    }

    var reason = String((extra && extra.reason) || "").trim();
    if (status === "rejected" && reason.length < 3) {
      return { error: "Nhập lý do từ chối (ít nhất 3 ký tự)." };
    }

    var reviewer = currentUser();
    var amount = amountOf(target.amount);
    var patch = {
      status: status,
      version: currentVersion + 1,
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
        lastText: last.text || (last.kind === "file" ? "[tài liệu] " + (last.name || "")
          : (last.image || last.kind === "image") ? "[ảnh]" : ""),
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

  /* admin trả lời khách: ghi vào đúng hội thoại của khách để trang Help hiện ra.
     Gửi kèm tệp: attachment = { kind: "image" | "file", name, size, type, data (dataURL) } */
  var ATTACH_MAX = 900 * 1024;

  function sendAgentMessage(userId, text, attachment) {
    var value = String(text == null ? "" : text).trim();
    if (!userId) return { error: "Chưa chọn hội thoại." };
    var att = attachment && attachment.data ? attachment : null;
    if (att && Number(att.size) > ATTACH_MAX) return { error: "Tệp vượt quá 900 KB." };
    if (!value && !att) return { error: "Nhập nội dung trả lời hoặc chọn tệp." };
    var all = read("chats", {});
    var list = Array.isArray(all[userId]) ? all[userId] : [];
    var me = currentUser();
    var msg = { from: "admin", at: Date.now(), by: me ? me.name : "CSKH" };
    if (value) msg.text = value;
    if (att) {
      msg.kind = att.kind === "image" ? "image" : "file";
      msg.name = String(att.name || "tệp đính kèm");
      msg.size = Number(att.size) || 0;
      msg.type = String(att.type || "");
      msg.data = att.data;
    }
    list.push(msg);
    all[userId] = list.slice(-200);
    if (!write("chats", all)) {
      return { error: "Không lưu được tệp — bộ nhớ trình duyệt đã đầy. Chọn tệp nhỏ hơn hoặc dọn dữ liệu cũ." };
    }
    markChatSeen(userId);
    return { message: msg };
  }

  /* "Trả lời tự động" do admin đặt trong Cài đặt hệ thống (khoá f21admin.v1) */
  var AUTO_REPLY_FALLBACK = "Hello! 👋 Welcome to Forever 21 Support. How can we help you today?";
  function autoReply() {
    var on = true, text = "";
    try {
      var raw = localStorage.getItem("f21admin.v1");
      var settings = raw ? (JSON.parse(raw) || {}).settings || {} : {};
      on = settings["Bật trả lời tự động"] !== false;
      text = String(settings["Nội dung trả lời tự động"] || "").trim();
    } catch (err) {}
    return { on: on, text: text || AUTO_REPLY_FALLBACK };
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
    autoReply: autoReply,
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
    adminLogin: adminLogin,
    adminConfig: adminConfig,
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
