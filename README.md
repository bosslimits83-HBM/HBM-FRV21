# Overstock (overstock1.com) — replica offline

Replica tĩnh của **https://overstock1.com** (app mobile-width, khung 430px), dựng từ chính
markup + CSS đã render của site tham chiếu, nên khung/giao diện khớp 1:1 với bản thật.

## Chạy

```bash
cd D:\overstone\overstock1-replica
python -m http.server 8792
# mở http://127.0.0.1:8792/index.html
```

Không cần Internet, không build, không dependency. CSS là bản Tailwind v4 đã compile của site.

## Bản đồ nút → màn hình (đo từ site thật)

| Nút trên giao diện | Route thật | File replica |
|---|---|---|
| Bottom nav **Home** | `/home` | `index.html` |
| Bottom nav **Record** | `/record` — Order History | `record.html` |
| Bottom nav **Orders** | `/orders` | `orders.html` |
| Bottom nav **Help** | `/help` — Overstock Support chat | `help.html` |
| Bottom nav **My** | `/my` — My Profile | `my.html` |
| My → **Shipping Address** | `/my/address` | `address.html` |
| My → **Top up** | `/my/topup` | `topup.html` |
| My → **Withdrawal** | `/my/withdrawal` | `withdrawal.html` |
| My → **Deposit and Withdrawal Records** | `/my/history` — Transaction History | `history.html` |
| My → **Withdrawal Methods** | `/my/withdrawal-methods` | `withdrawal-methods.html` |
| My → **Security Center** | `/my/security` | `security.html` |
| My → **EN** | dropdown English / Tiếng Việt | dropdown (chỉ English) |
| My → **Logout** | về màn Login | `login.html` |
| Login → **Login Now** | vào app | `index.html` |
| Login → **Register / Forgot password?** | form riêng | toast demo |
| Orders → **Purchase Order** | gọi API đặt đơn | trạng thái `Processing...` rồi toast demo |
| Withdrawal → **→ Go to Withdrawal Methods** | `/my/withdrawal-methods` | `withdrawal-methods.html` |
| Record → chip **Pending/Processing/Shipped/Delivered/Cancelled** | lọc danh sách | toggle tại chỗ |
| Withdrawal → tab **USDT Wallet / Bank Card** | đổi phương thức | toggle tại chỗ |
| Withdrawal Methods → tab **Bank Cards / USDT Wallets** | đổi nhóm | toggle tại chỗ |
| History → tab **All / Deposit / Withdrawal** | lọc giao dịch | toggle tại chỗ |
| Top up → **$50 … $2000** | chọn nhanh số tiền | chọn + điền ô amount |
| Top up → **Select Bank** | (bổ sung theo yêu cầu) | mở danh sách 70 ngân hàng, có ô tìm kiếm |
| Mũi tên **←** trên các trang con | router back | `history.back()` |
| Help → chip **📦 Track my order …** | gửi tin nhắn nhanh | điền vào ô soạn tin |
| Help → nút **gửi** | gửi tin | thêm bubble của người dùng |

## Khác biệt có chủ đích

- **Dữ liệu tài khoản**: số điện thoại, tên và ID thật trên site đã được thay bằng `Demo User /
  0900 000 000 / DEMO000…`; app không có backend nên mọi số dư là `$0.00`.
- **Hành động cần server** (đặt hàng, nạp/rút, đổi mật khẩu, thêm địa chỉ/phương thức, đăng ký,
  quên mật khẩu, Load More) hiển thị toast "Demo only — …", không gửi request nào.
- **Đổi ngôn ngữ**: menu giống hệt bản thật nhưng chỉ English hoạt động (không có bộ dịch).
- **Banner home**: bản thật tự xoay giữa nhiều ảnh; bản replica giữ đúng trạng thái đã chụp.
- Không có chat trả lời tự động: chat chỉ ghi lại tin người dùng gửi.
- Các thẻ VIP và icon khoá **không bấm được** — đúng như site thật (chỉ hiển thị).

## Bổ sung: chọn ngân hàng khi nạp tiền

Màn `Top up` có thêm mục **Select Bank** (site thật không có bước này): danh sách **70** ngân hàng
(Uganda / Indonesia / Việt Nam / Mỹ), có ô tìm kiếm, chọn một dòng thì tên hiện lên nút và được dùng
cho thông báo khi bấm `Submit Request`. Danh sách nằm trong `tools/banks.json`; chạy lại
`python tools/add_banks.py` để render vào `topup.html` (script idempotent).

## Cấu trúc

```
overstock1-replica/
  index.html … security.html   # 12 màn hình, mỗi file là 1 route
  styles.css                   # Tailwind build của site
  app.js                       # routing + tương tác trong màn hình
  assets/img/                  # ảnh/video/audio đã tải về (không còn URL ngoài)
  reference/                   # DOM gốc chụp từ site (ground truth)
  tools/build_replica.py       # tái tạo các trang từ reference/
  tools/verify_replica.py      # kiểm tra routing, console, nút chưa gán
```
