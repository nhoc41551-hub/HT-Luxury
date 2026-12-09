/* Thông tin liên hệ tập trung để dễ chỉnh sửa sau này. */
'use strict';

const storeConfig = Object.freeze({
  name: 'TH luxsury',
  phone: '0367730151',
  phoneDisplay: '0367 730 151',
  phoneUrl: 'tel:0367730151',
  zaloUrl: 'https://zalo.me/0367730151',
  email: 'nhoc41551@gmail.com',
  emailUrl: 'mailto:nhoc41551@gmail.com',
  gmailUrl: 'https://mail.google.com/mail/?view=cm&fs=1&to=nhoc41551%40gmail.com',
  smsUrl: 'sms:0367730151',
  showroomName: 'LOTTE Mall Tây Hồ',
  showroomAddress: 'LOTTE Mall Tây Hồ, 272 Võ Chí Công, Tây Hồ, Hà Nội',
  showroomAddressConfirmed: true,
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=LOTTE+Mall+West+Lake+Hanoi+272+Vo+Chi+Cong+Tay+Ho+Ha+Noi',
  mapsEmbedUrl: 'https://maps.google.com/maps?q=LOTTE+Mall+West+Lake+Hanoi+272+Vo+Chi+Cong+Tay+Ho+Ha+Noi&output=embed',
  addressSource: 'https://lottemallwestlakehanoi.vn/visit',
  factoryAddress: '',
  factoryIsIllustrative: false,
  // Số tài khoản MB do chủ shop cung cấp. Giữ dạng chuỗi để không mất số 0 đầu.
  bankTransfer: Object.freeze({
    bankBin: '970422',
    bankName: 'MB Bank',
    accountNumber: '0367730151',
    // Chỉ điền tên chủ tài khoản đúng theo ngân hàng; không dùng tên shop thay thế.
    accountName: ''
  }),
  // Để dùng mô hình AI thật: kết nối máy chủ cùng tên miền, nhận POST JSON
  // {message, history, context} và trả JSON {reply}. Không đặt khóa API trong HTML/JS.
  // Để trống: trợ lý tự động chỉ trả lời theo danh mục và thông tin cửa hàng.
  chatEndpoint: '',
  // URL gốc HTTPS của backend Node, không phải URL GitHub Pages.
  // Dùng Ket-noi-website.cmd để kiểm tra API/CORS trước khi ghi URL.
  apiBaseUrl: ''
});
