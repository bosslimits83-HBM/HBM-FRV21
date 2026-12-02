# Forever 21 replica (overstock1-replica)

Site tĩnh đa ngôn ngữ (khách EN/VI, admin tiếng Việt), toàn bộ dữ liệu nằm trong `localStorage` của trình duyệt. Không backend, không bước build frontend.

## Cập nhật trang live — một bước

```bash
bash deploy/publish.sh
```

Script dựng gói: đồng bộ sprite logo đối tác (`tools/build_partner_sprite.py`) → dựng lại `deploy/site` (chỉ copy file mà HTML/CSS/JS thật sự tham chiếu, `tools/build_deploy_site.py`) → kiểm tra gói upload → in manifest. Nếu một asset được tham chiếu nhưng thiếu, script thoát với mã lỗi và **không** cho deploy: sửa file đó rồi chạy lại. Chạy được từ bất kỳ thư mục nào; đường dẫn tính từ vị trí script.

Sau khi script in "San sang", deploy đè lên Freebuff Sites bằng tool `sites_deploy`:

| tham số | giá trị |
| --- | --- |
| `siteId` | `019850b4-a33c-4335-a9dd-19c1b7d2dbff` (site tên `f21`) |
| `manifestPath` | `<thư mục chứa repo>/deploy/sites.json` (script in ra đường dẫn tương đối workspace) |
| `environment` | `production` → https://f21-cx7xzg.freebuff.site (preview: `preview`) |
| `requestId` | chuỗi mới mỗi lần, ví dụ `f21-prod-fix-header-20261202-1015` |

Site đang `published: true`; deploy bản mới không tự bỏ publish. Deploy xong thì kiểm tra `sites_inspect` (production) thấy `published: true` và mở trang live xem có lỗi console/404 không.

## Kiểm tra bản live — một bước

```bash
bash deploy/check_live.sh
```

So cả production lẫn preview với bundle trong `deploy/site`: version `i18n/data/store/app/styles/luxury`, sprite 34 ô `.partner-sprite` + không còn `<img>` SVG lẻ, video hero tải được, URL rác trả 404, và môi trường còn published. Khớp hết → exit 0; lệch mục nào → in `FAIL` đúng mục đó và exit 1. Script suy ra published từ HTTP (root 404 = đã unpublish); cờ chính thức vẫn xem bằng tool `sites_inspect`.

## Quy ước

- `deploy/site` là thư mục duy nhất được upload; luôn dựng bằng `deploy/publish.sh`, không sửa tay, không commit (đã ignore). File không được tham chiếu sẽ không lên sóng (nên xoá asset chết cũng không ảnh hưởng bản live).
- `deploy/worker.js` + `deploy/sites.json`: Worker tĩnh tối giản, mọi request do asset layer trả lời; URL không tồn tại trả 404 thật (không fallback `/index.html`).
- Không phải sửa `?v=` bằng tay: `publish.sh` gắn `?v=<hash nội dung>` cho mọi `.js`/`.css` (kể cả `owner.config.js`) **và mọi URL ảnh/video/âm thanh** trong HTML, CSS, JS của bản copy ở `deploy/site` — nên deploy xong máy khác chỉ cần **F5** là thấy bản mới, kể cả ảnh/video đã thay. `deploy/worker.js` trả HTML với `cache-control: no-cache` và mọi URL có `?v=` cache 1 năm (`immutable`); file không có `?v=` (chỉ còn khi truy cập thẳng) cache 1 giờ.
- Logo đối tác: 17 SVG gốc ở `assets/img/` được gộp thành `assets/img/partners-sprite.svg` bởi `tools/build_partner_sprite.py` (danh sách ở biến `ITEMS`); khung marquee dùng `<span class="partner-sprite pl-<tên>">`, CSS nằm cuối `styles.css`. Thêm/đổi logo: sửa `ITEMS`, chạy `publish.sh`.
- `owner.config.js` không nằm trong repo (mỗi máy một bản). Bản clone mới: copy `owner.config.example.js` → `owner.config.js` rồi điền số điện thoại admin tổng, nếu không `publish.sh` sẽ báo thiếu file này. Tệp còn có mục `admin: { user, salt, iter, key }` để đăng nhập quản trị bằng tài khoản riêng trên `admin.html` (chỉ khoá băm PBKDF2, cách tạo ghi trong `owner.config.example.js`).
- Dữ liệu là localStorage theo từng trình duyệt: deploy lại không mang dữ liệu sang máy khác. Tài khoản tổng đăng ký bằng số điện thoại trong `owner.config.js`.
- Chỉ commit/push khi được yêu cầu (remote `HBM-FRV21`, nhánh `main`).
