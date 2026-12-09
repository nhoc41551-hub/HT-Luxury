/* Liên hệ trực tiếp; không gửi nội dung tới email hoặc API bên ngoài. */
'use strict';
function contactPhoneNumber(){
  const candidates=[typeof getShopSettings==='function'?getShopSettings().phone:'',storeConfig.phone];
  for(const value of candidates){const phone=String(value||'').replace(/[\s().-]/g,'');if(/^\+?\d{9,15}$/.test(phone))return phone;}
  throw new Error('Số điện thoại cửa hàng chưa hợp lệ.');
}
function contactZaloUrl(){return 'https://zalo.me/'+contactPhoneNumber().replace(/^\+/,'');}
function contactDraftText(data={}){
  const topics={product:'Tư vấn sản phẩm',order:'Đặt hàng / Thanh toán',returns:'Đổi trả',other:'Lời nhắn khác'};
  const single=value=>String(value||'').replace(/[\r\n]+/g,' ').trim();
  return ['Xin chào '+storeConfig.name+'!',data.name?'Tên: '+single(data.name):'',data.phone?'SĐT liên hệ: '+single(data.phone):'','Chủ đề: '+(topics[data.topic]||topics.product),String(data.message||'').trim()||'Tôi muốn được shop tư vấn thêm.'].filter(Boolean).join('\n');
}
function contactSmsUrl(message='',device=globalThis.navigator){
  const phone=contactPhoneNumber();
  const ios=/iPhone|iPad|iPod/i.test(device?.userAgent||'')||(device?.platform==='MacIntel'&&device?.maxTouchPoints>1);
  // iOS dùng liên kết SMS chỉ chứa số nhận; luôn có nút sao chép để dán nội dung.
  return 'sms:'+phone+(message&&!ios?'?body='+encodeURIComponent(message):'');
}

function cartInquiryText(){
  const lines=cart.map(({id,qty})=>{const product=products.find(item=>item.id===id);return product?`${qty} × ${product.name}`:'';}).filter(Boolean);
  return ['Xin chào '+storeConfig.name+'! Tôi muốn đặt hàng:',...lines,'Shop vui lòng xác nhận giá, phí giao hàng và hướng dẫn thanh toán.'].join('\n');
}
async function copyCartInquiry(){
  const text=cartInquiryText();
  try{
    if(!navigator.clipboard?.writeText)throw new Error('CLIPBOARD_UNAVAILABLE');
    await navigator.clipboard.writeText(text);
    toast('Đã sao chép giỏ hàng. Ba mẹ dán vào Zalo hoặc SMS và nhấn Gửi nhé.');
  }catch{
    showInfo('Sao chép giỏ hàng','<p>Chọn và sao chép danh sách bên dưới, sau đó dán vào Zalo hoặc SMS để gửi cho shop.</p><textarea class="field-input" id="cart-inquiry-preview" rows="8" readonly>'+escapeHtml(text)+'</textarea>');
    const preview=document.querySelector('#cart-inquiry-preview');preview.focus();preview.select();
  }
}
