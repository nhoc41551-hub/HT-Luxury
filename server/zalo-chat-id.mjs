// Chạy một lần cho Bot mới: npm run zalo:chat-id. Không gửi tin thử tới tài khoản.
const token=process.env.ZALO_BOT_TOKEN;
if (!token) { console.error('Điền ZALO_BOT_TOKEN trong .env trên máy chủ trước.'); process.exitCode=1; }
else {
  async function api(method,body) {
    const response=await fetch('https://bot-api.zaloplatforms.com/bot'+encodeURIComponent(token).replace(/%3A/gi,':')+'/'+method,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(40000),redirect:'error'});
    const result=await response.json();
    if(!response.ok||result.ok!==true)throw new Error('ZALO_REQUEST_FAILED');
    return result.result;
  }
  try {
    const webhook=await api('getWebhookInfo',{});
    if(webhook?.url) {
      console.error('Bot đã dùng webhook. Giữ nguyên cấu hình đang chạy và lấy message.chat.id từ webhook; công cụ này không xóa webhook.');
      process.exitCode=1;
    } else {
      console.log('Dùng tài khoản Zalo 0367730151 nhắn riêng một tin mới cho Bot ngay bây giờ. Đang chờ tối đa 30 giây…');
      const update=await api('getUpdates',{timeout:'30'});
      const message=update?.message;
      if(message?.chat?.id && message.chat.chat_type==='PRIVATE' && !message.from?.is_bot) {
        console.log('Tên hiển thị: '+String(message.from?.display_name||'(không có)'));
        console.log('ZALO_OWNER_CHAT_ID='+message.chat.id);
        console.log('Chỉ dùng ID này nếu tin nhắn vừa rồi đúng là do tài khoản chủ shop gửi. API không tự xác minh số điện thoại từ chat_id.');
      } else console.log('Chưa có tin nhắn riêng phù hợp. Nhắn lại cho Bot rồi chạy lại công cụ.');
    }
  } catch {
    console.error('Chưa lấy được chat_id. Kiểm tra token, kết nối mạng và cấu hình webhook theo tài liệu Zalo Bot. Token không được in ra log.');
    process.exitCode=1;
  }
}
