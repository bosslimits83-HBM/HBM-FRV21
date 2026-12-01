/* Mẫu cấu hình admin tổng. Sao chép thành owner.config.js rồi sửa số điện thoại:
       cp owner.config.example.js owner.config.js
   owner.config.js nằm trong .gitignore nên không bị đẩy lên repo.
   Quyền admin tổng chỉ trao cho tài khoản có đúng số điện thoại này (người đó phải
   đăng nhập bằng mật khẩu của chính tài khoản — mật khẩu được băm, không lưu gốc). */
window.F21_OWNER = { phone: "09xxxxxxxx" };
