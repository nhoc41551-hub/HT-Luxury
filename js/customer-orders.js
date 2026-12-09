'use strict';
const serverOrderCache=new Map();
const receiptLoaded=new Set();
const receiptErrors=new Map();
let cancellingOrderId=null;
function rememberServerOrder(order){
  serverOrderCache.set(order.id,order);
  try{const existing=readOrders();localStorage.setItem(ordersStorageKey,JSON.stringify([order,...existing.filter(item=>item.id!==order.id)].slice(0,100)));}catch{}
}
function savedOrder(id){return serverOrderCache.get(id)||readOrders().find(order=>order.id===id);}
function receiptAccess(id){
  const fromLink=new URLSearchParams(routeHash().split('?')[1]||'').get('access');
  return fromLink||savedOrder(id)?.receiptToken||'';
}
async function fetchServerReceipt(id){
  const {order}=await shopApi('/api/orders/'+encodeURIComponent(id),{token:receiptAccess(id)});rememberServerOrder(order);receiptLoaded.add(id);receiptErrors.delete(id);return order;
}
const fulfilmentText={new:'Shop đã nhận đơn',confirmed:'Đã xác nhận',packing:'Đang chuẩn bị hàng',shipped:'Đang giao hàng',delivered:'Đã giao hàng',cancelled:'Đã hủy đơn',returned:'Đã nhận hàng trả'};
function renderOrderProgress(order){
  if(!order.fulfilment)return '';
  return `<section class="order-live-panel"><h2 class="heading-2 order-live-panel-title">Theo dõi đơn hàng</h2><div class="order-live-grid"><div><span class="order-live-label">Xử lý đơn</span><span class="order-live-value">${escapeHtml(fulfilmentText[order.fulfilment]||order.fulfilment)}</span></div><div><span class="order-live-label">Thanh toán</span><span class="order-live-value">${escapeHtml(orderPaymentStatus(order))}</span></div><div><span class="order-live-label">Vận chuyển</span><span class="order-live-value">${escapeHtml([order.courier,order.tracking].filter(Boolean).join(' · ')||'Chưa có mã vận đơn')}</span></div></div>${order.cancelRequest?`<span class="order-live-note">Yêu cầu hủy đã gửi: ${escapeHtml(order.cancelRequest)}. Shop sẽ xác nhận kết quả.</span>`:''}${order.refundStatus==='pending'?'<span class="order-live-note">Đơn đang chờ shop xử lý hoàn tiền. Liên hệ shop để đối chiếu giao dịch.</span>':''}${receiptErrors.has(order.id)?'<span class="order-live-note">Chưa cập nhật được trạng thái mới nhất. Đây là bản lưu trên thiết bị; bạn có thể thử lại.</span>':''}<div class="order-live-actions"><button class="button button-outline" type="button" data-refresh-receipt="${order.id}">Cập nhật trạng thái ↻</button>${['new','confirmed','packing'].includes(order.fulfilment)&&!order.cancelRequest?`<button class="button button-outline" type="button" data-request-cancel="${order.id}">Yêu cầu hủy đơn</button>`:''}</div></section>`;
}
async function renderServerOrders(){
  if(!shopPlatform.online||!getAccountSession())return false;
  $('#orders-page').innerHTML='<span class="server-order-loading">Đang tải đơn hàng của tài khoản…</span>';
  try{
    const {orders}=await shopApi('/api/account/orders');orders.forEach(rememberServerOrder);
    if(routeHash()!=='#orders')return true;
    $('#orders-page').innerHTML=`<div class="checkout-top"><div><span class="eyebrow">ĐƠN HÀNG ĐƯỢC ĐỒNG BỘ</span><h1 class="heading-1 checkout-page-title" id="orders-title">Đơn hàng của ba mẹ</h1><span class="checkout-subtitle">${orders.length} đơn gắn với tài khoản đang đăng nhập.</span></div><a class="text-link" href="#category/all">Tiếp tục mua sắm →</a></div>${orders.length?`<div class="order-history-list">${orders.map(order=>`<article class="order-history-card"><div class="order-history-heading"><span class="order-history-id">${escapeHtml(order.id)}</span><span class="order-history-status">${escapeHtml(fulfilmentText[order.fulfilment])}</span></div><span class="order-history-date">${escapeHtml(formatOrderDate(order.createdAt))}</span>${renderOrderItemImages(order)}<span class="order-history-products">${order.items.map(item=>escapeHtml(item.name)+' × '+item.qty).join(' · ')}</span><div class="order-history-bottom"><span class="order-history-total">${money(order.total)}</span><a class="button button-outline" href="#receipt/${order.id}">Xem trạng thái & biên lai →</a></div></article>`).join('')}</div>`:'<div class="checkout-empty">'+renderOrdersIllustration()+'<h2 class="heading-2">Tài khoản chưa có đơn hàng</h2><a class="button button-primary" href="#category/all">Chọn sản phẩm →</a></div>'}`;
  }catch(error){$('#orders-page').innerHTML=`<div class="checkout-empty"><span class="text-block">${escapeHtml(error.message)}</span><a class="button button-outline" href="#orders">Thử lại</a></div>`;}
  return true;
}
document.addEventListener('click',async event=>{
  const refresh=event.target.closest('[data-refresh-receipt]');
  if(refresh){refresh.disabled=true;try{await fetchServerReceipt(refresh.dataset.refreshReceipt);renderReceipt(refresh.dataset.refreshReceipt);}catch(error){toast(error.message);}finally{refresh.disabled=false;}}
  const cancel=event.target.closest('[data-request-cancel]');
  if(cancel){
    cancellingOrderId=cancel.dataset.requestCancel;$('#cancel-order-form').reset();$('#cancel-order-feedback').hidden=true;$('#cancel-order-dialog').showModal();$('#cancel-order-form [name="reason"]').focus();
  }
});
$('#cancel-order-form').addEventListener('submit',async event=>{
  event.preventDefault();const form=event.target,button=form.querySelector('button[type="submit"]'),id=cancellingOrderId;if(!id||button.disabled)return;
  button.disabled=true;$('#cancel-order-feedback').hidden=true;
  try{
    const {order}=await shopApi('/api/orders/'+id+'/cancel-request',{method:'POST',token:receiptAccess(id),body:{reason:form.reason.value}});
    rememberServerOrder(order);$('#cancel-order-dialog').close();if(routeHash().startsWith('#receipt/'+id))renderReceipt(id);toast('Đã gửi yêu cầu hủy. Shop sẽ kiểm tra và xác nhận.');
  }catch(error){$('#cancel-order-feedback').textContent=error.message;$('#cancel-order-feedback').hidden=false;}finally{button.disabled=false;}
});
$('#cancel-order-dialog').addEventListener('close',()=>{cancellingOrderId=null;});
