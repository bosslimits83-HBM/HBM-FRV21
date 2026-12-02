/* ============================================================
   Lớp tiếng Việt cho giao diện khách hàng.
   Chỉ đổi chữ hiển thị; nút vẫn giữ nguyên nhãn gốc trong data-en
   để các đoạn điều hướng cũ (app.js/data.js) vẫn nhận ra đúng nút.
   Ngôn ngữ lưu ở localStorage: f21.v1.lang = "en" | "vi"
   ============================================================ */
(function () {
  "use strict";

  var KEY = "f21.v1.lang";
  var DICT = {
    /* điều hướng dưới đáy trang */
    "Home": "Trang chủ",
    "Record": "Lịch sử",
    "Orders": "Đơn hàng",
    "Help": "Hỗ trợ",
    "My": "Tôi",

    /* trang chủ */
    "MEMBERSHIP LEVEL": "CẤP BẬC THÀNH VIÊN",
    "Our Partners": "Đối tác của chúng tôi",
    "OUR PARTNERS": "ĐỐI TÁC CỦA CHÚNG TÔI",
    "Royal member": "Thành viên Hoàng gia",
    "Super member": "Thành viên Siêu cấp",
    "Sapphire member": "Thành viên Sapphire",
    "Emerald member": "Thành viên Ngọc lục bảo",
    "Ruby member": "Thành viên Hồng ngọc",
    "Diamond member": "Thành viên Kim cương",
    "Gold member": "Thành viên Vàng",
    "Silver member": "Thành viên Bạc",
    "New member": "Thành viên mới",
    "Amount Required:": "Số tiền cần:",
    "Commission per order:": "Hoa hồng mỗi đơn:",
    "Number of orders:": "Số đơn hàng:",

    /* đăng nhập */
    "Login": "Đăng nhập",
    "Phone Number": "Số điện thoại",
    "Password": "Mật khẩu",
    "Forgot password?": "Quên mật khẩu?",
    "Login Now": "Đăng nhập ngay",
    "Don't have an account?": "Chưa có tài khoản?",
    "Register": "Đăng ký",
    "Fashion & Digital Retail": "Thời trang & Bán lẻ số",
    "E-Commerce Business Model": "Mô hình kinh doanh thương mại điện tử",
    "Explore now at": "Khám phá ngay tại",
    "Create account": "Tạo tài khoản",
    "Full Name": "Họ và tên",
    "Referral code": "Mã giới thiệu",
    "(optional)": "(không bắt buộc)",
    "Cancel": "Huỷ",

    /* trang tôi */
    "My Profile": "Hồ sơ của tôi",
    "Manage your account": "Quản lý tài khoản của bạn",
    "Available Balance": "Số dư khả dụng",
    "Freeze Balance": "Số dư phong toả",
    "Shipping Address": "Địa chỉ giao hàng",
    "Top up": "Nạp tiền",
    "Withdrawal": "Rút tiền",
    "Deposit and Withdrawal Records": "Lịch sử nạp / rút",
    "Withdrawal Methods": "Phương thức rút tiền",
    "Security Center": "Trung tâm bảo mật",
    "Customer Support": "Chăm sóc khách hàng",
    "Logout": "Đăng xuất",
    "Guest": "Khách",
    "Not signed in": "Chưa đăng nhập",

    /* nạp tiền */
    "Top Up": "Nạp tiền",
    "Current Balance": "Số dư hiện tại",
    "Enter Amount": "Nhập số tiền",
    "Quick Select": "Chọn nhanh",
    "Select Bank": "Chọn ngân hàng",
    "Choose your bank": "Chọn ngân hàng của bạn",
    "The bank account you use for the top-up transfer.": "Tài khoản ngân hàng bạn dùng để chuyển tiền nạp.",
    "No bank found": "Không tìm thấy ngân hàng",
    "Submit Request": "Gửi yêu cầu",

    /* rút tiền */
    "USDT Wallet": "Ví USDT",
    "Bank Card": "Thẻ ngân hàng",
    "Withdrawal Amount": "Số tiền rút",
    "All": "Tất cả",
    "Payment Password": "Mật khẩu thanh toán",
    "Submit Withdrawal": "Gửi lệnh rút",
    "No USDT wallet found. Please add one first.": "Chưa có ví USDT. Vui lòng thêm ví trước.",
    "→ Go to Withdrawal Methods": "→ Đi tới Phương thức rút tiền",
    "Bank Cards": "Thẻ ngân hàng",
    "USDT Wallets": "Ví USDT",
    "Add New Card": "Thêm thẻ mới",
    "No bank card yet": "Chưa có thẻ ngân hàng",
    "Add your bank card for withdrawal": "Thêm thẻ ngân hàng để rút tiền",
    "Add New Address": "Thêm địa chỉ mới",
    "Address": "Địa chỉ",
    "Save": "Lưu",
    "No address yet": "Chưa có địa chỉ",
    "Add your shipping address": "Thêm địa chỉ giao hàng",

    /* đơn hàng / lịch sử */
    "Purchase Order": "Mua đơn",
    "Select a product, then tap Purchase Order": "Chọn sản phẩm rồi bấm Mua đơn",
    "Commission Earned": "Hoa hồng nhận được",
    "Today's Tasks": "Nhiệm vụ hôm nay",
    "Completed Today": "Đã hoàn thành hôm nay",
    "Orders Received": "Đơn đã nhận",
    "Available Products": "Sản phẩm có sẵn",
    "Load More": "Xem thêm",
    "Clear": "Xoá",
    "Order History": "Lịch sử đơn hàng",
    "Pending": "Chờ xử lý",
    "Processing": "Đang xử lý",
    "Shipped": "Đang giao",
    "Delivered": "Đã giao",
    "Cancelled": "Đã huỷ",
    "No orders yet": "Chưa có đơn hàng",
    "Complete orders to see your history here": "Hoàn thành đơn hàng để xem lịch sử tại đây",
    "Transaction History": "Lịch sử giao dịch",
    "Deposit": "Nạp tiền",
    "Total Deposits": "Tổng nạp",
    "Total Withdrawals": "Tổng rút",
    "No transactions found": "Không có giao dịch nào",
    "Try changing the filter": "Thử đổi bộ lọc",

    /* bảo mật */
    "Keep your account secure": "Giữ an toàn cho tài khoản",
    "Use a strong password with letters, numbers and symbols": "Dùng mật khẩu mạnh gồm chữ, số và ký tự đặc biệt",
    "Don't share your password with anyone": "Không chia sẻ mật khẩu với bất kỳ ai",
    "Change your password regularly": "Đổi mật khẩu định kỳ",
    "Change Password": "Đổi mật khẩu",
    "Current Password": "Mật khẩu hiện tại",
    "New Password": "Mật khẩu mới",
    "Confirm New Password": "Nhập lại mật khẩu mới",

    /* chăm sóc khách hàng */
    "Forever 21 Support": "Hỗ trợ Forever 21",
    "Online • Reply in ~1 min": "Trực tuyến • Phản hồi trong ~1 phút",
    "📦 Track my order": "📦 Theo dõi đơn hàng",
    "💳 Payment issue": "💳 Vấn đề thanh toán",

    /* nhãn lẻ còn sót */
    "Frozen Balance": "Số dư đóng băng",
    "ID:": "Mã:",
    "Delete this address?": "Xoá địa chỉ này?",
    "Please complete all tasks for today (0/100 orders) before withdrawing.": "Hãy hoàn thành nhiệm vụ hôm nay (0/100 đơn) trước khi rút tiền.",

    /* thông báo (toast) */
    "Address deleted.": "Đã xoá địa chỉ.",
    "Address saved.": "Đã lưu địa chỉ.",
    "Address updated.": "Đã cập nhật địa chỉ.",
    "Card added.": "Đã thêm thẻ.",
    "Default address updated.": "Đã đổi địa chỉ mặc định.",
    "Enter a valid amount.": "Nhập số tiền hợp lệ.",
    "New password must be at least 6 characters.": "Mật khẩu mới phải từ 6 ký tự.",
    "New passwords do not match.": "Mật khẩu nhập lại không khớp.",
    "Password changed.": "Đã đổi mật khẩu.",
    "Password updated — sign in with the new password.": "Đã cập nhật mật khẩu — hãy đăng nhập bằng mật khẩu mới.",
    "Please choose an image under 900 KB.": "Vui lòng chọn ảnh dưới 900 KB.",
    "Please select a bank first.": "Vui lòng chọn ngân hàng trước.",
    "Select a product first.": "Vui lòng chọn sản phẩm trước.",
    "Sign in to change your password.": "Đăng nhập để đổi mật khẩu.",
    "No new notifications.": "Không có thông báo mới.",
    "Notification sound on.": "Đã bật âm thanh thông báo.",
    "Notification sound off.": "Đã tắt âm thanh thông báo.",

    /* lỗi đăng nhập / đăng ký */
    "No account found for this phone number.": "Không tìm thấy tài khoản với số điện thoại này.",
    "This account is temporarily locked. Please contact support.": "Tài khoản đang tạm khoá. Vui lòng liên hệ hỗ trợ.",
    "Password must be at least 6 characters.": "Mật khẩu phải từ 6 ký tự.",
    "Phone number must have at least 8 digits.": "Số điện thoại phải có ít nhất 8 số.",
    "Please enter your full name.": "Vui lòng nhập họ và tên.",
    "Referral code not found.": "Không tìm thấy mã giới thiệu.",
    "This phone number is already registered.": "Số điện thoại này đã có tài khoản.",
    "This referral code is no longer active.": "Mã giới thiệu không còn hiệu lực.",

    /* trả lời tự động của bot CSKH */
    "I can help with that. Your latest order is OD-88214 and it is being prepared. Share the order ID if you need a specific update.": "Mình hỗ trợ được. Đơn mới nhất của bạn là OD-88214 đang được chuẩn bị. Gửi mã đơn nếu bạn cần cập nhật cụ thể.",
    "Top-up requests are reviewed within 30 minutes. Once approved the amount appears in your balance and in Records.": "Yêu cầu nạp được duyệt trong 30 phút. Sau khi duyệt, số tiền hiện trong số dư và mục Lịch sử.",
    "Returns are accepted within 7 days of delivery. Tell me the order ID and I will open a return request for you.": "Hàng được đổi trả trong 7 ngày kể từ khi giao. Gửi mã đơn để mình tạo yêu cầu đổi trả.",
    "I am connecting you to a human agent. Average wait is about 1 minute — keep this chat open.": "Mình đang kết nối bạn với nhân viên. Thời gian chờ trung bình khoảng 1 phút — vui lòng giữ khung chat này.",
    "Your VIP tier depends on total top-ups: VIP 1 starts at $5,000 and ROYAL VIP at $320,000. Members see the current tier on the My screen.": "Cấp VIP dựa trên tổng tiền đã nạp: VIP 1 từ $5,000 và ROYAL VIP từ $320,000. Xem cấp hiện tại ở trang Tôi.",
    "Withdrawals go to your saved USDT wallet or bank card. Add one in Withdrawal Methods, then submit the amount and payment password.": "Tiền rút về ví USDT hoặc thẻ ngân hàng đã lưu. Thêm ở Phương thức rút tiền, rồi nhập số tiền và mật khẩu thanh toán.",
    "Happy to help! Ask me about orders, payments, returns or your VIP tier.": "Rất vui được hỗ trợ! Bạn có thể hỏi về đơn hàng, thanh toán, đổi trả hoặc cấp VIP.",
    "Thanks for the details — I have logged this. A support agent will follow up here shortly.": "Cảm ơn thông tin — mình đã ghi nhận. Nhân viên hỗ trợ sẽ phản hồi tại đây ngay.",

    /* trang giới thiệu */
    "Hello!": "Xin chào!",
    "Support": "Hỗ trợ",
    "Hello! 👋 Welcome to Forever 21 Support. How can we help you today?": "Xin chào! 👋 Chào mừng bạn đến với Hỗ trợ Forever 21. Chúng tôi có thể giúp gì cho bạn?",
    "Diverse": "Đa dạng",
    "Trends": "xu hướng",
    "Fast": "Kết nối",
    "Connection": "nhanh chóng",
    "It is a pleasure to introduce you to Forever 21 and the e-commerce business model within the fashion industry. Originating from the United States, Forever 21 is a fashion brand renowned for its youthful, modern, and dynamic style, offering a diverse product range that caters to a wide variety of fashion trends.": "Rất vui được giới thiệu đến bạn Forever 21 và mô hình kinh doanh thương mại điện tử trong ngành thời trang. Xuất phát từ Hoa Kỳ, Forever 21 là thương hiệu thời trang nổi tiếng với phong cách trẻ trung, hiện đại và năng động, mang đến danh mục sản phẩm đa dạng đáp ứng nhiều xu hướng khác nhau.",
    "In today's rapidly evolving digital era, e-commerce has emerged as a vital business channel, enabling faster and more convenient connections between brands and their customers. The e-commerce business model focuses on showcasing products via online platforms, managing product information, processing orders, and providing comprehensive customer support throughout the shopping journey.": "Trong kỷ nguyên số đang phát triển nhanh, thương mại điện tử trở thành kênh kinh doanh thiết yếu, giúp thương hiệu kết nối với khách hàng nhanh và thuận tiện hơn. Mô hình này tập trung vào việc giới thiệu sản phẩm trên nền tảng trực tuyến, quản lý thông tin sản phẩm, xử lý đơn hàng và chăm sóc khách hàng toàn diện trong suốt hành trình mua sắm.",
    "The primary objective of this model is to streamline business operations, enhance service quality, and deliver a shopping experience that is convenient, transparent, and professional. We believe that a sustainable business model is built not only on the products themselves but also on credibility, service excellence, and the trust of our customers.": "Mục tiêu chính của mô hình là tinh gọn vận hành, nâng cao chất lượng dịch vụ và mang lại trải nghiệm mua sắm thuận tiện, minh bạch, chuyên nghiệp. Chúng tôi tin rằng một mô hình bền vững không chỉ dựa vào sản phẩm mà còn ở uy tín, chất lượng dịch vụ và sự tin cậy của khách hàng.",
    "Forever 21 aims to integrate fashion value with modern e-commerce trends, fostering a superior shopping experience and building long-lasting relationships with our customers. We look forward to the opportunity to accompany you and provide you with a positive experience!": "Forever 21 mong muốn kết hợp giá trị thời trang với xu hướng thương mại điện tử hiện đại, tạo trải nghiệm mua sắm vượt trội và xây dựng quan hệ lâu dài với khách hàng. Rất mong được đồng hành và mang đến cho bạn trải nghiệm tích cực!"
  };

  /* tiêu đề tab trình duyệt */
  var TITLES = {
    "My Profile | Forever 21": "Hồ sơ của tôi | Forever 21",
    "Orders | Forever 21": "Đơn hàng | Forever 21",
    "Order History | Forever 21": "Lịch sử đơn hàng | Forever 21",
    "Transaction History | Forever 21": "Lịch sử giao dịch | Forever 21",
    "Security Center | Forever 21": "Trung tâm bảo mật | Forever 21",
    "Shipping Address | Forever 21": "Địa chỉ giao hàng | Forever 21",
    "Top Up | Forever 21": "Nạp tiền | Forever 21",
    "Withdrawal | Forever 21": "Rút tiền | Forever 21",
    "Withdrawal Methods | Forever 21": "Phương thức rút tiền | Forever 21",
    "Support | Forever 21": "Hỗ trợ | Forever 21",
    "Login | Forever 21": "Đăng nhập | Forever 21",
    "About | Forever 21": "Giới thiệu | Forever 21",
    "Forever 21 | Women's & Men's Fashion": "Forever 21 | Thời trang nam & nữ"
  };

  /* chuỗi có số liệu / tên riêng: dịch theo mẫu */
  var PATTERNS = [
    [/^Order submitted — (.+?) \((.+?)\)\. We will contact you to confirm\.$/, "Đã gửi đơn — $1 ($2). Chúng tôi sẽ liên hệ để xác nhận."],
    [/^Top-up request (.+?) via (.+?) submitted\.$/, "Đã gửi yêu cầu nạp $1 qua $2."],
    [/^Withdrawal request (.+?) submitted\.$/, "Đã gửi yêu cầu rút $1."],
    [/^Please complete all tasks for today \((\d+)\/(\d+) orders?\) before withdrawing\.$/, "Hãy hoàn thành nhiệm vụ hôm nay ($1/$2 đơn) trước khi rút tiền."],
    [/^Too many failed attempts\. Try again in (\d+) minutes?\.$/, "Sai quá nhiều lần. Thử lại sau $1 phút."],
    [/^Too many failed attempts\. Try again in (\d+) seconds?\.$/, "Sai quá nhiều lần. Thử lại sau $1 giây."],
    [/^Incorrect password\. (\d+) attempts? left\.$/, "Sai mật khẩu. Còn $1 lần thử."],
    [/^Available balance is not enough: (\S+) left\.$/, "Số dư khả dụng không đủ: còn $1."]
  ];

  var PLACEHOLDERS = {
    "Enter your phone number": "Nhập số điện thoại của bạn",
    "Enter your password": "Nhập mật khẩu của bạn",
    "Full Name": "Họ và tên",
    "Phone Number": "Số điện thoại",
    "At least 6 characters": "Ít nhất 6 ký tự",
    "Code from your branch": "Mã từ chi nhánh của bạn",
    "Type your message...": "Nhập tin nhắn...",
    "Enter Amount": "Nhập số tiền",
    "Payment Password": "Mật khẩu thanh toán",
    "Search bank": "Tìm ngân hàng"
  };

  function onHome() {
    try {
      return (document.body && document.body.getAttribute("data-screen") === "home") ||
        location.pathname === "/" || /\/index\.html?$/.test(location.pathname);
    } catch (err) { return false; }
  }

  /* bấm nút VI ngay trên trang chủ: app.js mở lại index.html?lang=vi cho đúng lượt xem này */
  function queryLang() {
    var m = /[?&]lang=(vi|en)(?:&|$)/.exec(location.search || "");
    return m ? m[1] : "";
  }

  /* Trang chủ luôn mặc định tiếng Anh, không theo lựa chọn VI đã lưu: trang tiếng Anh mà một số
     trình duyệt tự bật dịch sẽ bị dội lại lần nữa khi site tự chuyển sang VI (xung đột).
     Các trang khác vẫn theo lựa chọn đã lưu. */
  var VIEW_LANG = queryLang() === "vi" ? "vi" : onHome() ? "en" : storedLang();

  function storedLang() {
    try { return localStorage.getItem(KEY) === "vi" ? "vi" : "en"; }
    catch (err) { return "en"; }
  }

  function lang() { return VIEW_LANG; }

  /* Chrome Translate gắn class translated-ltr / translated-rtl vào <html> và viết lại chính
     các text node của trang (bọc trong <font>). Nếu lớp tiếng Việt cũng viết lại đúng chỗ đó
     thì hai bên ghi qua ghi lại không dừng → trang đơ. Khi Chrome đang dịch thì nhường Chrome;
     khi người dùng tắt dịch, lớp này vẽ lại tiếng Việt. */
  function chromeTranslating() {
    var cls = document.documentElement.classList;
    return cls.contains("translated-ltr") || cls.contains("translated-rtl");
  }

  /* Khai báo đúng ngôn ngữ đang hiển thị: trang tiếng Việt mà ghi lang="en" thì Chrome coi là
     tiếng Anh và tự dịch chồng lên bản tiếng Việt của site. */
  document.documentElement.lang = VIEW_LANG;

  /* bỏ ?lang=... khỏi URL sau khi đã đọc: tải lại trang chủ là về tiếng Anh */
  if (queryLang()) {
    try {
      var clean = new URL(location.href);
      clean.searchParams.delete("lang");
      history.replaceState(null, "", clean.pathname + (clean.search || "") + (clean.hash || ""));
    } catch (err) {}
  }

  /* nhãn EN/VI ở góc trang hồ sơ */
  function paintTrigger() {
    var isVi = lang() === "vi";
    Array.prototype.forEach.call(document.querySelectorAll("button, span"), function (el) {
      if (el.children.length) return;
      var t = (el.textContent || "").trim();
      if (t === "EN" && isVi) el.textContent = "VI";
      else if (t === "VI" && !isVi) el.textContent = "EN";
    });
  }

  if (lang() !== "vi") { paintTrigger(); return; }

  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1 };

  function mapText(str) {
    var key = String(str || "").replace(/\s+/g, " ").trim();
    return DICT[key] || null;
  }

  function mapPattern(str) {
    for (var i = 0; i < PATTERNS.length; i++) {
      if (PATTERNS[i][0].test(str)) return str.replace(PATTERNS[i][0], PATTERNS[i][1]);
    }
    return null;
  }

  function translateNode(node) {
    var parent = node.parentElement;
    if (!parent || SKIP[parent.tagName]) return;
    if (parent.closest("[data-i18n-skip]")) return;
    var raw = node.nodeValue;
    var key = raw.replace(/\s+/g, " ").trim();
    var value = DICT[key] || mapPattern(key);
    if (!value) return;
    /* giữ nhãn gốc cho logic điều hướng cũ */
    var host = parent.closest("button, a");
    if (host && !host.getAttribute("data-en")) host.setAttribute("data-en", key);
    node.nodeValue = raw.replace(key, value);
  }

  function translateTree(root) {
    if (!root) return;
    if (root.nodeType === 3) { translateNode(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var batch = [];
    while (walker.nextNode()) batch.push(walker.currentNode);
    batch.forEach(translateNode);
    Array.prototype.forEach.call(root.querySelectorAll ? root.querySelectorAll("[placeholder],[aria-label],[title]") : [], function (el) {
      ["placeholder", "aria-label", "title"].forEach(function (attr) {
        var v = el.getAttribute(attr);
        if (!v) return;
        var vi = PLACEHOLDERS[v.trim()] || DICT[v.trim()];
        if (vi) el.setAttribute(attr, vi);
      });
    });
  }

  function start() {
    if (TITLES[document.title]) document.title = TITLES[document.title];
    translateTree(document.body);
    paintTrigger();
    /* nội dung do data.js vẽ lại sau đó vẫn được dịch */
    var queued = [];
    var timer = null;
    var obs = new MutationObserver(function (muts) {
      /* Chrome đang dịch trang: bỏ qua, không dịch chồng lên (nếu không sẽ thành vòng lặp) */
      if (chromeTranslating()) { queued = []; return; }
      muts.forEach(function (m) {
        Array.prototype.forEach.call(m.addedNodes, function (n) {
          if (n.nodeType === 1) queued.push(n);
          else if (n.nodeType === 3) queued.push(n);
        });
      });
      if (!queued.length || timer) return;
      timer = setTimeout(function () {
        timer = null;
        var list = queued; queued = [];
        list.forEach(function (n) { try { translateTree(n); } catch (err) {} });
        paintTrigger();
      }, 120);
    });
    obs.observe(document.body, { childList: true, subtree: true });

    /* Chrome bật/tắt dịch đổi class trên <html>: tắt dịch xong thì trả trang về tiếng Việt */
    new MutationObserver(function () {
      if (chromeTranslating()) return;
      translateTree(document.body);
      paintTrigger();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
