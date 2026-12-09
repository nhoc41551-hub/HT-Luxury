# Đưa TH luxsury lên GitHub Pages và liên hệ Zalo / SMS

## 1. Đăng website

Dự án đã có [quy trình GitHub Pages](.github/workflows/pages.yml). Đưa mã nguồn lên nhánh `main` hoặc `master` của kho GitHub bằng Git để áp dụng [.gitignore](.gitignore). Không kéo thả toàn bộ thư mục máy tính, vì cách đó có thể đưa cả tệp riêng lên kho.

1. Trong kho GitHub, mở **Settings → Pages → Build and deployment → Source → GitHub Actions**.
2. Trong **Actions**, chạy **Publish TH luxsury to GitHub Pages** nếu chưa tự chạy. Phần liên hệ Zalo / SMS không cần mật khẩu Gmail, khóa API hay dịch vụ biểu mẫu.
3. Đợi bước triển khai hoàn tất rồi mở đường dẫn được hiển thị trong **Settings → Pages**. Các lần đẩy mã nguồn tiếp theo sẽ tự dựng và cập nhật trang.

Quy trình chỉ công bố nội dung của thư mục `public-site`, không công bố `server-data`, `.env`, mã máy chủ hay trang quản trị. Giữ đủ các tệp HTML, CSS, JavaScript và ảnh; đường dẫn hoạt động cả ở dạng `https://ten.github.io/ten-kho/`.

Nếu không dùng quy trình tự động, chạy `npm run build:static` với Node 24 trở lên. Chỉ đưa **nội dung bên trong `public-site`** lên nhánh dùng để phục vụ Pages; chọn nguồn **Deploy from a branch** và thư mục tương ứng trong Settings → Pages.

## 2. Liên hệ trực tiếp qua Zalo hoặc SMS

Số nhận liên hệ là **0367730151**. Khách không cần nhập email, không phải kích hoạt FormSubmit và nội dung không gửi về Gmail.

- **Nhắn qua Zalo:** mở `https://zalo.me/0367730151`. Khách mở cuộc trò chuyện với shop và nhấn **Gửi** trong Zalo.
- **Gửi SMS:** mở ứng dụng tin nhắn tới số **0367730151** trên thiết bị có hỗ trợ. Nội dung được điền sẵn trên thiết bị tương thích; trên iPhone/iPad hoặc nếu nội dung chưa hiện, khách dùng nút **Sao chép lời nhắn** rồi dán vào SMS.
- Khách có thể nhập tên, số liên hệ, chủ đề và nội dung trước. Nút **Sao chép lời nhắn** lấy đầy đủ nội dung để dán vào Zalo hoặc SMS. Không bắt buộc điền các ô này để mở ứng dụng.
- Nếu trình duyệt không cho sao chép tự động, phần xem nội dung được mở và chọn sẵn để khách sao chép thủ công. Nội dung không bị xóa khi mở ứng dụng.
- Các nút hoạt động trên GitHub Pages và khi mở tệp HTML. Khách phải có Zalo hoặc ứng dụng SMS tương ứng; trên máy tính không có ứng dụng SMS, dùng Zalo hoặc gọi điện.

Liên kết Zalo cá nhân không tự điền và không tự gửi tin nhắn thay khách. Shop cần sử dụng tài khoản Zalo gắn với số điện thoại này và cho phép khách tìm/liên hệ. Website không tự xác nhận tin đã gửi hoặc đã được đọc.

Muốn điện thoại báo khi có tin, bật thông báo cho Zalo hoặc ứng dụng tin nhắn trong cài đặt thiết bị.

## 3. Phân biệt bản tĩnh và máy chủ cửa hàng

- **GitHub Pages:** xem sản phẩm, bộ sưu tập, tìm kiếm, giỏ trên thiết bị và mở liên hệ Zalo / SMS. Tin nhắn trao đổi trong ứng dụng, không lưu vào hộp thư quản trị của website.
- **Hosting Node:** hỗ trợ tài khoản, lưu đơn hàng, quản trị, xác nhận thanh toán và tồn kho. Email thông báo đơn / đặt lại mật khẩu vẫn có thể cấu hình riêng; không ảnh hưởng phần liên hệ Zalo / SMS. Xem [README](README.md) để triển khai đầy đủ.
- GitHub Pages chỉ phục vụ trang tĩnh, không chạy máy chủ Node hoặc SQLite. Đăng trang không tự khiến trang xuất hiện ngay trên kết quả Google.

Tham khảo: [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages), [Liên kết SMS trên iOS](https://developer.apple.com/library/archive/featuredarticles/iPhoneURLScheme_Reference/SMSLinks/SMSLinks.html), [Định dạng SMS URI](https://www.rfc-editor.org/rfc/rfc5724).