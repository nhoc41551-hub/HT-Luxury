/* Liên hệ trực tiếp; không gửi nội dung tới email hoặc API bên ngoài. */
'use strict';
function contactPhoneNumber(){
  const candidates=[typeof getShopSettings==='function'?getShopSettings().phone:'',storeConfig.phone];
  for(const value of candidates){const phone=String(value||'').replace(/[\s().-]/g,'');if(/^\+?\d{9,15}$/.test(phone))return phone;}
  throw new Error('Số điện thoại cửa hàng chưa hợp lệ.');
}
function contactZaloUrl(){return 'https://zalo.me/'+contactPhoneNumber().replace(/^\+/,'');}
function contactDraftText(data={}){
  const topics={product:'Tư vấn sản phẩm',order:'Hỗ trợ đơn hàng',returns:'Đổi trả',other:'Lời nhắn khác'};
  const single=value=>String(value||'').replace(/[\r\n]+/g,' ').trim();
  return ['Xin chào '+storeConfig.name+'!',data.name?'Tên: '+single(data.name):'',data.phone?'SĐT liên hệ: '+single(data.phone):'','Chủ đề: '+(topics[data.topic]||topics.product),String(data.message||'').trim()||'Tôi muốn được shop tư vấn thêm.'].filter(Boolean).join('\n');
}
function contactSmsUrl(message='',device=globalThis.navigator){
  const phone=contactPhoneNumber();
  const ios=/iPhone|iPad|iPod/i.test(device?.userAgent||'')||(device?.platform==='MacIntel'&&device?.maxTouchPoints>1);
  // iOS dùng liên kết SMS chỉ chứa số nhận; luôn có nút sao chép để dán nội dung.
  return 'sms:'+phone+(message&&!ios?'?body='+encodeURIComponent(message):'');
}
