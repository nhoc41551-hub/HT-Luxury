/* Trình duyệt gửi đơn tới máy chủ của shop. Token Zalo chỉ nằm trên máy chủ. */
'use strict';

async function deliverOrderToShop(order) {
  if (!canPlaceOrders())throw Object.assign(new Error('Shop chưa mở nhận đơn trực tuyến. Ba mẹ vui lòng liên hệ shop.'),{orderRejected:true});
  try {
    order.requestToken ||= crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','');
    const result=await shopApi('/api/orders',{method:'POST',body:{id:order.id,requestToken:order.requestToken,customer:order.customer,note:order.note,payment:order.payment,delivery:order.delivery,items:order.items.map(({id,qty})=>({id,qty})),promoCode:order.promoCode,total:order.total}});
    if(result.received!==true||result.orderId!==order.id||!result.order?.receiptToken)throw new Error('ORDER_NOT_ACKNOWLEDGED');
    Object.assign(order,result.order);rememberServerOrder(order);
    return {status:'received',receivedAt:new Date().toISOString()};
  } catch(error) {
    if([400,409,413,503].includes(error.status))error.orderRejected=true;
    if (error.orderRejected) throw error;
    return {status:'unknown'};
  }
}

function orderMessageForZalo(order) {
  return [getShopSettings().name+' · ĐẶT HÀNG', 'Mã đơn: '+order.id,
    'Họ tên: '+order.customer.name, 'SĐT: '+order.customer.phone,
    'Địa chỉ: '+[order.customer.address,order.customer.ward,order.customer.province].join(', '),
    ...order.items.map(item=>`${item.qty} × ${item.name} — ${money(item.price*item.qty)}`),
    'Tiền hàng: '+money(order.subtotal),'Phí giao hàng: '+money(order.shipping),'Giảm giá: '+money(order.discount),
    'TỔNG CỘNG: '+money(order.total),
    order.payment==='transfer'?'Chuyển khoản MB · Shop vui lòng kiểm tra tiền vào tài khoản.':'Thanh toán khi nhận hàng (COD)',
    ...(order.bankTransfer?['Nội dung CK: '+order.bankTransfer.content]:[]),
    ...(order.note?['Ghi chú: '+order.note]:[])].join('\n');
}

function orderEmailDraftUrl(order) {
  const url = new URL(storeConfig.gmailUrl);
  url.searchParams.set('to',getShopSettings().email);
  url.searchParams.set('su',getShopSettings().name+' · Đặt hàng '+order.id);
  const message=orderMessageForZalo(order);
  const body=message.length<=1800 ? message : [storeConfig.name+' · ĐẶT HÀNG','Mã đơn: '+order.id,'Họ tên: '+order.customer.name,'SĐT: '+order.customer.phone,'Tổng tiền: '+money(order.total),'Đơn có nhiều sản phẩm. Ba mẹ nhấn “Sao chép nội dung đơn” trên website rồi dán thông tin đầy đủ vào thư này trước khi gửi.'].join('\n');
  url.searchParams.set('body',body);
  return url.href;
}

function renderOrderNotification(order) {
  const status = order.shopDelivery?.status || 'manual';
  const accepted = ['submitted','pending','received'].includes(status);
  const title = accepted ? 'Shop đã tiếp nhận đơn hàng' : status==='unknown' ? 'Chưa xác nhận shop đã nhận đơn' : 'Gửi đơn cho shop';
  const note = status==='received' ? 'Đơn hàng đã được lưu vào hệ thống cửa hàng. Shop tiếp nhận đơn độc lập với email hoặc Zalo và sẽ kiểm tra để xử lý.' : status==='submitted' ? 'Hệ thống Zalo đã chấp nhận thông báo đơn hàng gửi tới shop. Shop sẽ kiểm tra đơn và liên hệ ba mẹ.'
    : status==='pending' ? 'Đơn đã được lưu trên máy chủ shop. Thông báo Zalo đang chờ gửi; ba mẹ không cần tạo lại đơn.'
    : status==='unknown' ? 'Chưa xác nhận được kết quả gửi đơn. Ba mẹ có thể thử lại với cùng mã đơn hoặc gửi nội dung qua Zalo.'
    : 'Đơn đang lưu trên thiết bị này. Ba mẹ có thể gửi qua Zalo hoặc soạn email bên dưới; nhấn Gửi trong ứng dụng để shop nhận được đơn.';
  return `<section class="order-notification ${accepted?'is-received':''}" aria-labelledby="order-notification-title" data-notification-order="${escapeHtml(order.id)}"><div class="order-notification-header"><span class="order-zalo-mark">✓</span><div><h2 class="heading-2 order-notification-title" id="order-notification-title">${title}</h2><span class="order-notification-note" role="status">${note}</span></div></div><div class="order-notification-actions">${status==='unknown'||status==='pending'?'<button class="button button-outline" type="button" data-retry-order-notification>Kiểm tra / gửi lại đơn</button>':''}<button class="button button-outline" type="button" data-copy-order-message>Sao chép nội dung đơn</button><a class="button button-primary order-zalo-link" href="${escapeHtml('https://zalo.me/'+getShopSettings().phone)}" target="_blank" rel="noopener noreferrer">Mở Zalo ${escapeHtml(getShopSettings().phone)} ↗</a><a class="button button-outline order-email-link" href="${escapeHtml(orderEmailDraftUrl(order))}" target="_blank" rel="noopener noreferrer">Soạn email gửi đơn ↗</a></div><span class="order-email-note">Nút Gmail chỉ mở thư soạn sẵn. Ba mẹ kiểm tra nội dung rồi nhấn Gửi; thao tác mở thư chưa gửi email.</span><details class="order-message-details"><summary class="order-message-toggle">Xem nội dung gửi cho shop</summary><label class="sr-only" for="order-zalo-message">Nội dung đơn hàng gửi qua Zalo</label><textarea class="field-input order-zalo-message" id="order-zalo-message" rows="7" readonly>${escapeHtml(orderMessageForZalo(order))}</textarea></details><span class="order-notification-footnote">Thông báo đặt hàng chưa xác nhận đã thanh toán. Shop kiểm tra tiền nhận trong tài khoản ngân hàng.</span></section>`;
}

async function copyOrderMessage(button) {
  const textarea = button.closest('.order-notification').querySelector('.order-zalo-message');
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(textarea.value);
    toast('Đã sao chép đơn. Ba mẹ dán vào Zalo hoặc email và nhấn Gửi nhé.');
  } catch {
    textarea.closest('details').open=true;
    textarea.focus();textarea.select();
    toast('Nội dung đã được chọn. Ba mẹ nhấn Sao chép hoặc Ctrl+C rồi gửi qua Zalo.');
  }
}

async function retryOrderNotification(button) {
  const card = button.closest('[data-notification-order]');
  const order = readOrders().find(item=>item.id===card.dataset.notificationOrder);
  if (!order || button.disabled) return;
  button.disabled=true;button.textContent='Đang kiểm tra…';
  try {
    order.shopDelivery=await deliverOrderToShop(order);
    const orders=readOrders().map(item=>item.id===order.id?order:item);
    localStorage.setItem(ordersStorageKey,JSON.stringify(orders));
    const holder=document.createElement('div');holder.innerHTML=renderOrderNotification(order);
    card.replaceWith(holder.firstElementChild);
  } catch(error) {
    toast(error.orderRejected?error.message:'Chưa cập nhật được trạng thái. Ba mẹ thử lại hoặc gửi đơn qua Zalo.');
  } finally {
    button.disabled=false;button.textContent='Kiểm tra / gửi lại đơn';
  }
}

document.addEventListener('click',event=>{
  const copy=event.target.closest('[data-copy-order-message]');
  if(copy)void copyOrderMessage(copy);
  const retry=event.target.closest('[data-retry-order-notification]');
  if(retry)void retryOrderNotification(retry);
});
