/* Mẫu cấu hình admin tổng. Sao chép thành owner.config.js rồi sửa:
       cp owner.config.example.js owner.config.js
   owner.config.js nằm trong .gitignore nên không bị đẩy lên repo (nhưng vẫn được đưa vào
   gói deploy để trang quản trị tự xác thực trên mọi máy).

   phone: quyền admin tổng chỉ trao cho tài khoản có đúng số điện thoại này (người đó phải
   đăng nhập bằng mật khẩu của chính tài khoản — mật khẩu được băm, không lưu gốc).

   admin (không bắt buộc): tài khoản đăng nhập quản trị riêng, không dùng số điện thoại khách.
   Trang chỉ giữ KHOÁ BĂM PBKDF2-SHA256 của mật khẩu (salt + iter + key), không giữ mật khẩu
   gốc. Tạo khoá bằng Node (đúng thuật toán PBKDF2-HMAC-SHA256, 32 byte):
       node -e 'const c=require("crypto");const salt=c.randomBytes(16).toString("hex");
         const iter=8000;const pass=process.argv[1];
         console.log(JSON.stringify({salt,iter,key:c.pbkdf2Sync(pass,Buffer.from(salt,"hex"),iter,32,"sha256").toString("hex")}))' 'mật-khẩu-admin'
   Dán salt/iter/key vào mục admin dưới đây rồi chạy deploy/publish.sh.
   Lưu ý: gói deploy là công khai — khoá băm cũng nằm trong đó, nên đừng dùng mật khẩu yếu. */
window.F21_OWNER = {
  phone: "09xxxxxxxx",
  admin: { user: "admin8386", salt: "…", iter: 8000, key: "…" }
};
