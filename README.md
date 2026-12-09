# TH luxsury

Website danh mục giấy, khăn ướt và bỉm trẻ em. Đặt hàng và thanh toán trực tiếp qua **Zalo / SMS: 0367 730 151**.

## Mua hàng

- Xem sản phẩm, bộ sưu tập, tìm kiếm và lưu yêu thích.
- Thêm sản phẩm vào giỏ, chọn **Sao chép giỏ hàng** rồi dán vào [Zalo của shop](https://zalo.me/0367730151), hoặc mở SMS.
- Khách nhấn **Gửi** trong ứng dụng để shop nhận tin. Shop xác nhận hàng, giá, phí giao, địa chỉ và cách thanh toán trong cuộc trò chuyện.
- Website không tự gửi tin, thu tiền, tạo QR, tài khoản, đơn hàng, biên lai hoặc hóa đơn. Giỏ hàng/yêu thích chỉ lưu trên trình duyệt.

## Xem và sửa website

Mở [index.html](index.html) trực tiếp, hoặc chạy [Mo-cua-hang.cmd](Mo-cua-hang.cmd) để xem tại http://localhost:3000. Lệnh dùng Node 24 hoặc runtime tích hợp của VS Code.

Với Node 24:

```sh
npm start
npm test
npm run build:static
```

- [js/store-config.js](js/store-config.js): thông tin liên hệ và ưu đãi.
- [js/products.js](js/products.js), [js/catalog.js](js/catalog.js), [js/collections.js](js/collections.js): sản phẩm và bộ sưu tập.
- [index.html](index.html): giao diện nguồn. Lệnh build tạo các trang HTML còn lại và cập nhật mã phiên bản CSS/JS.
- [server/](server/): chỉ còn công cụ build, kiểm thử và máy chủ xem trước tĩnh.

## Đăng lên GitHub Pages

Push lên nhánh `main`; [GitHub Actions](.github/workflows/pages.yml) tự build, kiểm thử và xuất `public-site`. Trong GitHub, chọn **Settings → Pages → Source → GitHub Actions**.

Không cần API, Render, cơ sở dữ liệu hay mật khẩu Gmail. Không upload thư mục dữ liệu riêng lên website. Dữ liệu cũ trong `server-data` và trình duyệt không bị dọn bởi bản cập nhật giao diện; các mã nguồn đã bỏ có thể khôi phục từ lịch sử Git.
