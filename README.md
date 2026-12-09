# TH luxsury - cửa hàng giấy & bỉm

Website gồm giao diện khách mua, quản trị, cơ sở dữ liệu SQLite, tài khoản máy chủ, xử lý đơn và hàng đợi email. HTML/CSS/JavaScript vẫn tách riêng. Toàn bộ 68 lựa chọn và 18 bộ sưu tập được giữ trong dự án.

## Các trang trên thanh điều hướng

Các mục mở trang HTML riêng trong cùng tab; có thể dùng Ctrl+nhấp hoặc menu chuột phải để mở tab mới:

- `index.html`: Trang chủ.
- `bo-suu-tap.html`: 18 bộ sưu tập và ảnh minh họa.
- `bim-ta.html`: Bỉm và tã theo danh mục.
- `giay-khan-uot.html`: Giấy và khăn ướt theo danh mục.
- `uu-dai.html`: Mã ưu đãi và các combo có ảnh.
- `goc-ba-me.html`: Danh sách bài viết; `bai-viet.html?bai=...` mở nội dung đầy đủ.
- `don-hang.html`: Đơn đã lưu, ảnh sản phẩm và biên lai; không tạo đơn giả để minh họa.

`index.html` là giao diện nguồn. Sau khi sửa giao diện chung, chạy `npm run build` để đồng bộ các tệp HTML còn lại. Các trang dùng chung CSS, JavaScript và ảnh trong thư mục `images`, không cần mạng để tải ảnh minh họa. Máy chủ dựng các trang từ nguồn chung khi nhận yêu cầu nên không cần sao chép thủ công từng trang.

Ảnh được xác định từ vị trí tập lệnh ứng dụng, không phụ thuộc đường dẫn của trang đang xem. Lệnh build đồng thời tạo các bản nhúng trong `js/image-data/`: chỉ khi ảnh thông thường bị lỗi, trang mới tải bản dự phòng của đúng ảnh đó. Không sửa ảnh gốc, không thay ảnh thương hiệu bằng ảnh của nhãn hàng khác và không áp dụng dự phòng hình minh họa cho mã thanh toán QR. Khi sao chép website, giữ cả các thư mục `css`, `js` và `images` cùng các tệp HTML.

## Liên hệ Zalo / SMS khi đăng lên GitHub Pages

Phần liên hệ mở **Zalo hoặc SMS tới 0367730151**, không cần email, FormSubmit hoặc mật khẩu Gmail. Khách có thể soạn lời nhắn, bấm **Sao chép lời nhắn**, mở ứng dụng, dán và nhấn Gửi. Nội dung không bị xóa khi chuyển ứng dụng; website không tự gửi tin hoặc báo đã gửi thành công.

Chạy `npm run build:static` để tạo gói công khai; quy trình GitHub Actions đã được chuẩn bị. Xem [hướng dẫn GitHub và liên hệ Zalo / SMS](HUONG-DAN-GITHUB.md). Tin nhắn được trao đổi trong Zalo / SMS, không lưu vào hộp thư quản trị Node. Trên thiết bị không hỗ trợ SMS, khách dùng Zalo hoặc gọi điện.
## Chạy tại máy cá nhân

Trên Windows, nháy đúp **Mo-cua-hang.cmd**, giữ cửa sổ máy chủ mở và truy cập **http://localhost:3000**. Tệp mở máy chủ có thể dùng Node tích hợp của VS Code trên máy hiện tại. Nếu mở trực tiếp HTML, nút “Tiếp tục đặt hàng” chuyển sang máy chủ cùng các mã sản phẩm/số lượng trong giỏ; không gửi thông tin người nhận trong đường dẫn này.

Cài **Node.js 24 trở lên**. Không cần `npm install` vì ứng dụng chỉ dùng thư viện có sẵn trong Node.

```text
npm run admin:setup
npm start
```

- Cửa hàng: `http://localhost:3000`
- Quản trị: `http://localhost:3000/admin`
- Mật khẩu ban đầu nằm tại `server-data/admin-first-login.txt`, không hiển thị trong HTML hoặc log. Đăng nhập bằng `nhoc41551@gmail.com`, đổi mật khẩu ở lần đầu rồi xóa file thông tin ban đầu.
- Khi chạy trong VS Code trên máy hiện tại, có thể dùng tác vụ **TH luxsury - máy chủ cửa hàng**.

`index.html` mở trực tiếp bằng `file://` vẫn xem được danh mục, tìm kiếm, yêu thích và giỏ xem thử. Tài khoản và đặt hàng thật phải dùng địa chỉ máy chủ ở trên.

## Cần xác nhận trước khi mở nhận đơn

Lần đầu, shop **chưa mở nhận đơn** và mọi sản phẩm **chưa chốt giá/tồn kho**. Đây không phải dữ liệu hàng thực tế do chủ shop cung cấp.

1. Trong **Sản phẩm & tồn kho**, đối chiếu giá, nhập tồn kho thực tế rồi tích mở bán/chốt giá cho từng lựa chọn. Combo dùng kho gốc theo số lượng đơn vị; không nhập thêm tồn riêng cho combo. Không bật sản phẩm chưa có hàng/nguồn gốc thật.
2. Trong **Thiết lập cửa hàng**, điền địa chỉ thực tế, tên chủ tài khoản ngân hàng, chính sách giao hàng, hủy/đổi trả/hoàn tiền do shop đã chốt.
3. Xác nhận địa chỉ và chính sách, sau đó bật **Cho phép nhận đơn trực tuyến**. Sản phẩm chưa mở bán hoặc hết hàng vẫn xem được, nhưng không đặt được.
4. Thử một đơn COD, một đơn chuyển khoản, kiểm tra đơn trong quản trị, hủy đơn và kiểm tra tồn kho trả lại. Kiểm tra đúng tên chủ tài khoản MB trên ứng dụng ngân hàng trước khi chuyển thật.

Địa chỉ xưởng giả định đã được bỏ khỏi thông tin hiển thị. Google Maps chỉ tải khi shop xác nhận địa chỉ thực tế. Giá minh họa, đánh giá và số bán giả định không được dùng làm bằng chứng đã có khách mua.

Địa chỉ liên hệ đã cập nhật theo chủ shop: **LOTTE Mall Tây Hồ, 272 Võ Chí Công, Tây Hồ, Hà Nội**. Địa chỉ này hiển thị trong mục liên hệ, Google Maps, trợ lý và biên lai. Cập nhật địa chỉ không tự mở bán hoặc thay đổi giá/tồn kho. Khi cần đổi địa chỉ, sử dụng **Thiết lập cửa hàng** trên trang quản trị; cấu hình trong cơ sở dữ liệu được ưu tiên hơn thông tin mặc định.

## Vận hành đơn hàng

- **Nhận đơn chờ xác nhận**: khách thêm giỏ và gửi yêu cầu dù shop chưa chốt tồn kho/giá. Tổng tiền là dự kiến, không giữ/trừ tồn và chưa có QR thanh toán. Quản trị phải chốt hàng/giá, nhập tồn thực tế và xác nhận đã thống nhất với khách trước khi chuyển đơn sang “Đã xác nhận”. Khi đó mới giữ tồn và tạo QR (nếu chọn chuyển khoản). Giá/phí đã thay đổi thì không tự tăng tiền đơn cũ; cần liên hệ khách và đặt lại theo giá mới.
- Trong **Thiết lập cửa hàng**, có thể bật/tắt chế độ nhận yêu cầu. Bật **Cho phép nhận đơn trực tuyến** chuyển sang bán hàng theo tồn kho/giá đã chốt như bình thường. Muốn tạm ngừng hoàn toàn thì tắt cả hai lựa chọn.

- Đơn được lưu trong SQLite, độc lập với Zalo và email. Tạo lại cùng yêu cầu không trừ tồn hoặc tạo đơn hai lần.
- Giá, giảm giá, phí giao và tồn kho được kiểm tra trên máy chủ. Tồn kho gói lẻ và combo được trừ chung trong cùng giao dịch cơ sở dữ liệu.
- Quản trị chuyển trạng thái: mới đặt -> xác nhận -> chuẩn bị -> đang giao -> đã giao. Giao hàng cần đơn vị vận chuyển và mã vận đơn.
- Hủy đơn trả lại tồn kho một lần. Nhận hàng trả chỉ nhập lại kho khi quản trị xác nhận đã kiểm tra và đồng ý nhập lại. Chưa hỗ trợ hoàn/trả từng phần của một đơn.
- Nhận tiền/hoàn tiền là **xác nhận thủ công sau khi kiểm tra giao dịch**, có số tiền, mã đối chiếu và nhật ký. Nút quản trị không thực hiện chuyển khoản hoặc hoàn tiền qua ngân hàng.
- Khách đăng nhập xem đơn của chính tài khoản trên thiết bị khác. Khách mua không cần đăng nhập dùng liên kết biên lai riêng; không chia sẻ liên kết đó công khai.
- Biên lai có thể in/lưu PDF. Đây chưa phải hóa đơn điện tử có ký số hoặc hóa đơn thuế. Muốn xuất hóa đơn điện tử cần tích hợp nhà cung cấp phù hợp hoạt động kinh doanh của shop.

## Email tự động và quên mật khẩu

### Kết nối Gmail của chủ shop

1. Với `nhoc41551@gmail.com`, bật Xác minh 2 bước và tạo **mật khẩu ứng dụng** trong Tài khoản Google. Không dùng mật khẩu đăng nhập Gmail thông thường và không gửi mật khẩu vào chat.
2. Trên Windows, chạy **Ket-noi-Gmail.cmd** trong thư mục dự án. Nhập mật khẩu ứng dụng 16 ký tự vào ô nhập ẩn. Tệp này chỉ lưu cấu hình riêng trong `.env`, không đưa lên website hay Git.
3. Máy chủ đang chạy tự nạp thay đổi email. Vào **Quản trị > Email & thông báo > Gửi thư kiểm tra về Gmail** để kiểm tra thư đến. Nếu máy chủ chưa chạy, mở **Mo-cua-hang.cmd** trước.

Khi kết nối xong, thông báo đơn hàng và email đặt lại mật khẩu được gửi bằng Gmail qua kết nối TLS tới `smtp.gmail.com:465`; ứng dụng không đọc hộp thư Gmail của bạn. Thư gửi lỗi được chờ gửi lại trên máy chủ. Phần liên hệ trên giao diện hiện dùng Zalo / SMS, không gửi qua Gmail và không phụ thuộc cấu hình email này. Mục Lời nhắn quản trị chỉ chứa các tin đã tiếp nhận qua API cửa hàng, không đồng bộ các cuộc trò chuyện cá nhân từ Zalo / SMS.

Để điện thoại/máy tính báo âm thanh hoặc hiện thông báo khi thư đến, bật thông báo trong ứng dụng Gmail và cài đặt thiết bị. Website không tự thay đổi cài đặt thông báo của điện thoại.

Hướng dẫn Google: [Mật khẩu ứng dụng](https://support.google.com/accounts/answer/185833?hl=vi), [Thông báo Gmail](https://support.google.com/mail/answer/1075549?hl=vi).

### Hoặc dùng Resend

Sao chép `.env.example` thành `.env`, rồi cấu hình `RESEND_API_KEY` và `EMAIL_FROM` thuộc tên miền gửi đã được xác minh với Resend. Email nhận thông báo đơn hàng của shop là `nhoc41551@gmail.com`; địa chỉ này không tự cấp quyền gửi thư từ Gmail.

Khi cấu hình xong, hệ thống gửi xác nhận/cập nhật đơn cho người mua nếu đã nhập email và thông báo đơn mới cho chủ shop. Chưa có cấu hình thì đơn vẫn nhận bình thường; màn quản trị hiển thị email chưa bật. Mục quên mật khẩu chỉ gửi liên kết khi email đã bật.

Mật khẩu băm PBKDF2-SHA256 600.000 vòng với muối riêng; phiên đăng nhập dùng cookie HttpOnly, SameSite và Secure khi dùng HTTPS. Đặt lại mật khẩu dùng token một lần có hạn 15 phút và thu hồi các phiên cũ. Tài khoản demo cũ trên localStorage không được tự chuyển thành tài khoản thật; khách đăng ký tài khoản mới trên máy chủ.

Tài liệu dịch vụ: [Resend API](https://resend.com/docs/api-reference/emails/send-email). Zalo tùy chọn: cấu hình các biến Zalo trên máy chủ theo [tài liệu Zalo Bot](https://bot.zaloplatforms.com/docs/); có thể để trống.

## Đưa lên tên miền HTTPS

### Dùng frontend GitHub Pages với máy chủ riêng

GitHub Pages chỉ chạy HTML/CSS/JS, không chạy Node.js hoặc SQLite. Nếu frontend ở `nhoc41551-hub.github.io/HT-Luxury`, cần đặt máy chủ này trên một dịch vụ chạy Node (Render, Railway, VPS hoặc máy chủ riêng) và dùng URL HTTPS của máy chủ đó.

Trong [js/store-config.js](js/store-config.js), đặt `apiBaseUrl` thành URL backend, ví dụ `https://api.example.com`. Không sửa riêng bản `public-site` vì GitHub Actions sẽ tạo lại thư mục này từ mã nguồn. Trên backend đặt:

```env
PUBLIC_ORIGIN=https://api.example.com
ALLOWED_ORIGINS=https://nhoc41551-hub.github.io
```

Sau đó chạy `npm run build:static` rồi đẩy thư mục `public-site` lên GitHub Pages. Đơn hàng và địa chỉ sẽ được POST vào `/api/orders`, lưu trong SQLite và gửi thông báo theo cấu hình Gmail/Zalo trên máy chủ. URL GitHub Pages `maychu-HT-luxury` chỉ dùng làm `apiBaseUrl` nếu nó thực sự là backend có API; một GitHub Pages tĩnh sẽ không nhận được đơn.

Có thể nhấp đúp [Ket-noi-website.cmd](Ket-noi-website.cmd): lệnh tự dùng Node 24 hoặc Node tích hợp của VS Code, hỏi URL backend, kiểm tra `/api/catalog` và CORS trước khi ghi `apiBaseUrl` vào bản nguồn. Nhập nhầm GitHub Pages, máy chủ tĩnh, API đang tắt nhận đơn hay CORS sai đều không thay đổi cấu hình. Lệnh không mở localhost thay cho backend công khai, không đổi thiết lập trên hosting từ xa và không gửi đơn thử chứa thông tin cá nhân.

Sau khi lệnh thành công, commit và push thay đổi bằng Source Control trong VS Code. GitHub Actions tự build/deploy; không cần upload `public-site` thủ công. Nếu trình duyệt chặn cookie bên thứ ba, đặt hàng vãng lai vẫn dùng token biên lai; đăng nhập/quản trị trực tiếp trên tên miền backend.

### Triển khai máy chủ bằng nút Render

[Triển khai TH luxsury lên Render](https://render.com/deploy?repo=https://github.com/nhoc41551-hub/HT-Luxury)

Cấu hình [render.yaml](render.yaml) đã chuẩn bị Node 24, kiểm tra sức khỏe, whitelist tên miền GitHub Pages và ổ đĩa bền vững lưu đơn. **Gói Starter và ổ đĩa là dịch vụ trả phí.** Nút chỉ mở màn hình xem cấu hình; cần tự đăng nhập và duyệt chi phí trên Render trước khi tạo tài nguyên. Không có tài nguyên hosting nào được tự tạo chỉ bằng việc push mã này lên GitHub.

1. Mở nút trên, đăng nhập Render, chọn repo và xem lại chi phí. Nhập `ADMIN_INITIAL_PASSWORD` ít nhất 12 ký tự trực tiếp trong ô bí mật của Render, không commit mật khẩu vào GitHub.
2. Sau khi triển khai thành công, lấy URL `https://...onrender.com` thực tế trong Dashboard. Ứng dụng tự dùng `RENDER_EXTERNAL_URL`; không đoán URL theo tên dịch vụ.
3. Mở URL đó kèm `/admin`, đăng nhập bằng `nhoc41551@gmail.com` và mật khẩu vừa đặt, đổi mật khẩu khi được yêu cầu. Tài khoản/mật khẩu hiện có không bị ghi đè khi deploy lại.
4. Nhấp đúp [Ket-noi-website.cmd](Ket-noi-website.cmd), nhập URL thật, sau đó commit/push cấu hình frontend. Cửa hàng nhận yêu cầu đặt hàng kèm địa chỉ vào SQLite. Mặc định chưa chốt giá/tồn kho nên khách **chờ shop xác nhận, chưa chuyển tiền**. Muốn mở QR thanh toán: xác nhận chính sách, giá và tồn kho thực tế trong quản trị rồi bật nhận đơn trực tuyến. Không tự khai tăng tồn kho để mở nút thanh toán.
5. Để nhận thông báo khi không mở quản trị: thêm `RESEND_API_KEY` và `EMAIL_FROM` đã xác minh (hoặc cấu hình Gmail/Zalo theo phần trên) trong **Environment** của Render rồi deploy lại. Đơn vẫn lưu trong quản trị khi dịch vụ thông báo chưa cấu hình. Không nhập khóa vào JavaScript công khai.

Tham khảo chính thức: [Deploy to Render](https://render.com/docs/deploy-to-render), [biến môi trường Render](https://render.com/docs/environment-variables).

Chuẩn bị hosting hỗ trợ Node 24 và ổ đĩa bền vững, hoặc VPS có Docker Compose. Bạn cần tên miền thật; dự án không tự mua tên miền hoặc đăng ký hosting.

Với Docker: điền `DOMAIN` vào `.env`, trỏ DNS tên miền về VPS và mở cổng 80/443. Sau đó:

```text
docker compose up -d --build
docker compose exec shop node server/setup-admin.mjs
docker compose exec shop cat server-data/admin-first-login.txt
```

Caddy cấp HTTPS cho tên miền đã trỏ đúng. Cơ sở dữ liệu nằm trong volume `shop_data`; không xóa volume khi nâng cấp. Không dùng ổ đĩa tạm của hosting cho SQLite. Chạy một máy chủ ứng dụng với ổ đĩa dùng riêng; khi cần nhiều máy chủ, chuyển sang cơ sở dữ liệu dùng chung.

Thiết lập `PUBLIC_ORIGIN` trùng chính xác tên miền HTTPS nếu không dùng Compose. Chỉ bật `TRUST_PROXY` sau reverse proxy do bạn quản lý. Không công khai `.env`, `server-data`, bản sao lưu hoặc thông tin đăng nhập. Máy chủ chỉ phục vụ các tài nguyên công khai được cho phép.

Các trang sản phẩm có URL `/products/<id>`, canonical và dữ liệu Product/Offer khi đã mở bán. `/sitemap.xml` và `/robots.txt` hỗ trợ đăng ký Google Search Console; khi chưa mở bán, robots ngăn lập chỉ mục.

## Kiểm thử, sao lưu

```text
npm test
npm run backup
```

Sao lưu SQLite vào `server-data/backups`; lưu thêm bản sao ở nơi riêng, kiểm tra phục hồi định kỳ. Bảo quản cả file SQLite và thông tin cấu hình. Kiểm thử dùng dữ liệu và API email/Zalo giả lập, không gửi tin thật hoặc chuyển tiền.

Nhật ký quản trị và biến động kho lưu trong cơ sở dữ liệu. Chủ shop cần quản lý quyền truy cập, thời hạn lưu dữ liệu và yêu cầu hỗ trợ của khách phù hợp hoạt động thực tế.
