/* Tạo đơn cục bộ, giữ nguyên giá và thông tin VietQR của từng biên lai. */
'use strict';

const ordersStorageKey = 'maybe-demo-orders-v1';
let checkoutDraft = {name:'', phone:'', email:'', province:'', ward:'', address:'', note:'', delivery:'standard', payment:'transfer', autoPrint:true};
let checkoutSubmitting = false;
let automaticPrintOrderId = null;

function readOrders() {
  const saved = readStorage(ordersStorageKey, []);
  if (!Array.isArray(saved)) return [];
  return saved.filter(order => {
    if (!order || !/^MB-[A-Z0-9-]+$/.test(order.id) || !Number.isFinite(Date.parse(order.createdAt)) || !order.customer || !order.items?.length || !Array.isArray(order.items)) return false;
    if (!['name','phone','province','ward','address'].every(key => typeof order.customer[key] === 'string')) return false;
    if (!order.items.every(item => typeof item.name === 'string' && Number.isSafeInteger(item.price) && item.price >= 0 && Number.isInteger(item.qty) && item.qty > 0 && item.qty <= 99)) return false;
    const sum = order.items.reduce((total, item) => total + item.price * item.qty, 0);
    return order.subtotal === sum && Number.isSafeInteger(order.shipping) && order.shipping >= 0 && Number.isSafeInteger(order.discount) && order.discount >= 0 && order.discount <= sum && order.total === sum + order.shipping - order.discount;
  });
}

function checkoutTotals() {
  const base = cartTotals();
  const shipping = base.shipping + (checkoutDraft.delivery === 'express' && cart.length ? getShopSettings().expressExtra : 0);
  return {subtotal:base.subtotal, discount:base.promo, shipping, total:base.subtotal - base.promo + shipping};
}

function checkoutHeading(title, crumb = title) {
  $('#breadcrumb-current').textContent = crumb;
  document.title = title + ' | TH luxsury';
}

function checkoutEmptyState() {
  return `<div class="checkout-empty"><span class="checkout-empty-icon"><svg class="icon"><use href="#i-bag"/></svg></span><h1 class="heading-1 checkout-empty-title" id="checkout-title">Giỏ hàng chưa có sản phẩm</h1><span class="text-block">Ba mẹ chọn sản phẩm cho bé trước khi thanh toán nhé.</span><div class="checkout-empty-actions"><a class="button button-primary" href="#category/all">Khám phá ${products.length} sản phẩm →</a><a class="button button-outline" href="#orders">Đơn hàng & biên lai đã lưu</a></div></div>`;
}

function renderCheckout() {
  checkoutHeading('Thanh toán');
  if (!cart.length) { $('#checkout-page').innerHTML = checkoutEmptyState(); return; }
  if(!/^https?:$/.test(location.protocol)){
    $('#checkout-page').innerHTML=`<div class="checkout-empty"><h1 class="heading-1 checkout-empty-title" id="checkout-title">Tiếp tục đặt hàng cùng shop.</h1><span class="text-block">Giỏ hàng có ${cart.reduce((sum,item)=>sum+item.qty,0)} sản phẩm. Mở cửa hàng trực tuyến để gửi đơn và theo dõi trạng thái; giỏ hàng sẽ được mang theo.</span><a class="button button-primary" href="${escapeHtml(localCheckoutUrl())}">Tiếp tục đặt hàng →</a><a class="text-link" href="#category/all">← Xem thêm sản phẩm</a></div>`;
    return;
  }
  const account = typeof getAccountSession === 'function' ? getAccountSession() : null;
  if (account) {
    checkoutDraft.name ||= account.name;
    checkoutDraft.email ||= account.email;
  }
  $('#checkout-page').innerHTML = `
    <div class="checkout-top"><div><span class="eyebrow">CHỈ MỘT CHÚT NỮA THÔI, BA MẸ ƠI</span><h1 class="heading-1 checkout-page-title" id="checkout-title">Gửi yêu thương đến nhà mình.</h1><span class="checkout-subtitle">Kiểm tra giỏ hàng và hoàn tất thông tin nhận hàng.</span></div><a class="text-link" href="#category/all">← Tiếp tục mua sắm</a></div>
    <div class="checkout-steps"><span class="checkout-step is-done"><span class="step-number">✓</span> Giỏ hàng</span><span class="step-divider"></span><span class="checkout-step is-current"><span class="step-number">2</span> Thanh toán</span><span class="step-divider"></span><span class="checkout-step"><span class="step-number">3</span> Biên lai</span></div>
    ${!canPlaceOrders()?'<div class="checkout-unavailable">Shop chưa mở nhận đơn trực tuyến hoặc bạn đang dùng bản file trên thiết bị. Danh mục và giỏ hàng vẫn xem được; chưa có khoản tiền nào cần thanh toán.</div>':''}
    <div class="checkout-demo-banner"><svg class="icon"><use href="#i-shield"/></svg><span>${isOrderRequestMode()?'Ba mẹ có thể gửi đơn ngay. Shop sẽ kiểm tra nguồn hàng, chốt giá và phí giao với ba mẹ trước khi xác nhận. Chưa cần chuyển tiền.':'Sau khi tạo đơn, ba mẹ kiểm tra trạng thái gửi cho shop trên biên lai. Chọn MB Bank để tạo QR chuyển tiền; shop xác nhận tiền nhận trong tài khoản.'}</span></div>
    <form class="checkout-form" id="checkout-form">
      <div class="checkout-main-column">
        <section class="checkout-panel"><div class="checkout-panel-heading"><span class="panel-number">01</span><h2 class="heading-2 checkout-panel-title">Thông tin nhận hàng</h2></div>
          <div class="checkout-field-grid">
            <label class="form-field" for="checkout-name"><span class="field-label">Họ và tên <span class="field-required">*</span></span><input class="field-input" id="checkout-name" name="name" autocomplete="name" placeholder="Tên người nhận hàng" minlength="2" maxlength="60" required value="${escapeHtml(checkoutDraft.name)}"></label>
            <label class="form-field" for="checkout-phone"><span class="field-label">Số điện thoại <span class="field-required">*</span></span><input class="field-input" id="checkout-phone" name="phone" type="tel" autocomplete="tel" placeholder="Ví dụ: 0901234567" maxlength="20" required value="${escapeHtml(checkoutDraft.phone)}"></label>
            <label class="form-field checkout-full-field" for="checkout-email"><span class="field-label">Email <span class="field-optional">(không bắt buộc)</span></span><input class="field-input" id="checkout-email" name="email" type="email" autocomplete="email" placeholder="Email của ba mẹ" maxlength="120" value="${escapeHtml(checkoutDraft.email)}"></label>
            <label class="form-field" for="checkout-province"><span class="field-label">Tỉnh / thành phố <span class="field-required">*</span></span><input class="field-input" id="checkout-province" name="province" autocomplete="address-level1" placeholder="Ví dụ: TP. Hồ Chí Minh" maxlength="80" required value="${escapeHtml(checkoutDraft.province)}"></label>
            <label class="form-field" for="checkout-ward"><span class="field-label">Phường / xã <span class="field-required">*</span></span><input class="field-input" id="checkout-ward" name="ward" autocomplete="address-level2" placeholder="Phường / xã nhận hàng" maxlength="80" required value="${escapeHtml(checkoutDraft.ward)}"></label>
            <label class="form-field checkout-full-field" for="checkout-address"><span class="field-label">Địa chỉ cụ thể <span class="field-required">*</span></span><input class="field-input" id="checkout-address" name="address" autocomplete="street-address" placeholder="Số nhà, tên đường, tòa nhà…" minlength="5" maxlength="200" required value="${escapeHtml(checkoutDraft.address)}"></label>
            <label class="form-field checkout-full-field" for="checkout-note"><span class="field-label">Ghi chú cho đơn hàng <span class="field-optional">(tùy chọn)</span></span><textarea class="field-input checkout-note-input" id="checkout-note" name="note" placeholder="Lời nhắn của ba mẹ…" maxlength="300" rows="3">${escapeHtml(checkoutDraft.note)}</textarea></label>
          </div>
        </section>
        <section class="checkout-panel"><div class="checkout-panel-heading"><span class="panel-number">02</span><h2 class="heading-2 checkout-panel-title">Phương thức giao hàng</h2></div><div class="checkout-options">
          <label class="checkout-option"><input type="radio" name="delivery" value="standard" ${checkoutDraft.delivery === 'standard' ? 'checked' : ''}><span class="checkout-option-icon"><svg class="icon"><use href="#i-truck"/></svg></span><span class="checkout-option-copy"><span class="checkout-option-title">Giao hàng tiêu chuẩn</span><span class="checkout-option-note">Phí cơ bản ${money(getShopSettings().shippingFee)} · Miễn phí từ ${money(getShopSettings().freeShippingFrom)}</span></span><span class="checkout-option-price">Tiêu chuẩn</span></label>
          <label class="checkout-option"><input type="radio" name="delivery" value="express" ${checkoutDraft.delivery === 'express' ? 'checked' : ''}><span class="checkout-option-icon">ϟ</span><span class="checkout-option-copy"><span class="checkout-option-title">Giao hàng ưu tiên</span><span class="checkout-option-note">Cộng ${money(getShopSettings().expressExtra)} vào phí giao tiêu chuẩn</span></span><span class="checkout-option-price">+${money(getShopSettings().expressExtra)}</span></label>
        </div></section>
        <section class="checkout-panel"><div class="checkout-panel-heading"><span class="panel-number">03</span><h2 class="heading-2 checkout-panel-title">Phương thức thanh toán</h2></div><div class="checkout-options">
          <label class="checkout-option"><input type="radio" name="payment" value="transfer" ${checkoutDraft.payment === 'transfer' ? 'checked' : ''}><span class="payment-initial payment-initial-mb">MB</span><span class="checkout-option-copy"><span class="checkout-option-title">Chuyển khoản MB Bank · VietQR</span><span class="checkout-option-note">QR tự điền đúng tổng tiền và nội dung đơn hàng</span></span></label>
          <label class="checkout-option"><input type="radio" name="payment" value="cod" ${checkoutDraft.payment === 'cod' ? 'checked' : ''}><span class="payment-initial">COD</span><span class="checkout-option-copy"><span class="checkout-option-title">Thanh toán khi nhận hàng</span><span class="checkout-option-note">Liên hệ shop để xác nhận đơn và giao hàng</span></span></label>
        </div><div class="checkout-transfer-preview" id="checkout-transfer-preview" ${checkoutDraft.payment === 'transfer' ? '' : 'hidden'}></div></section>
      </div>
      <aside class="checkout-summary-column"><div class="checkout-panel checkout-summary-panel"><div class="checkout-summary-heading"><h2 class="heading-2 checkout-panel-title">Đơn hàng của ba mẹ</h2><button class="checkout-edit-cart" type="button" data-edit-checkout-cart>Sửa giỏ hàng</button></div><div id="checkout-summary-content"></div>
          <label class="auto-print-option"><input type="checkbox" id="checkout-auto-print" ${checkoutDraft.autoPrint ? 'checked' : ''}><span><span class="auto-print-title">Tự động mở hộp thoại in biên lai</span><span class="auto-print-note">Sau khi xác nhận, chọn máy in hoặc “Lưu dưới dạng PDF”.</span></span></label>
          <span class="form-feedback" id="checkout-feedback" role="alert" hidden></span><button class="button button-primary checkout-submit" type="submit">Tạo đơn & lấy mã QR <span>→</span></button><span class="checkout-storage-note">Thông tin đơn được lưu trên thiết bị và gửi cho shop khi cửa hàng đã bật tiếp nhận trực tuyến. Biên lai hiển thị kết quả gửi và cách liên hệ Zalo. Tạo QR chưa thực hiện chuyển tiền.</span>
        </div><a class="checkout-history-link" href="#orders">Đơn hàng & biên lai đã lưu →</a></aside>
    </form>`;
  renderCheckoutSummary();
}

function renderCheckoutSummary() {
  const summary = $('#checkout-summary-content');
  if (!summary) return;
  const totals = checkoutTotals();
  const settings=getShopSettings();
  summary.innerHTML = `
    <div class="checkout-items">${cart.map(item => {
      const product = products.find(product => product.id === item.id);
      return `<div class="checkout-item"><span class="checkout-item-image"><img src="images/${product.image}" alt="${escapeHtml(product.name)}"><span class="checkout-item-count">${item.qty}</span></span><span class="checkout-item-copy"><span class="checkout-item-name">${product.name}</span><span class="checkout-item-unit">${money(product.price)} / ${product.unit}</span></span><span class="checkout-item-total">${money(product.price * item.qty)}</span></div>`;
    }).join('')}</div>
    <div class="checkout-promo"><label class="sr-only" for="checkout-promo-code">Mã giảm giá</label><input class="field-input" id="checkout-promo-code" placeholder="Nhập mã ưu đãi, ví dụ CHAO30" maxlength="30"><button type="button" data-apply-checkout-promo>Áp dụng</button></div>
    ${totals.discount ? '<div class="applied-promo"><span>✓ ' + escapeHtml(settings.promoCode) + ' · Giảm ' + money(totals.discount) + '</span><button type="button" data-remove-checkout-promo aria-label="Bỏ mã giảm giá">×</button></div>' : '<span class="checkout-promo-hint">' + escapeHtml(settings.promoCode) + ': giảm ' + money(settings.promoDiscount) + ' cho tiền hàng từ ' + money(settings.promoMinimum) + '.</span>'}
    <div class="checkout-totals"><div><span>Tạm tính</span><span>${money(totals.subtotal)}</span></div><div><span>Phí giao hàng</span><span>${totals.shipping ? money(totals.shipping) : 'Miễn phí'}</span></div><div><span>Giảm giá</span><span>${totals.discount ? '−' + money(totals.discount) : '0đ'}</span></div><div class="checkout-grand-total"><span>Tổng thanh toán</span><span>${money(totals.total)}</span></div></div>`;
  const preview = $('#checkout-transfer-preview');
  if (preview) {
    preview.hidden = checkoutDraft.payment !== 'transfer'||isOrderRequestMode();
    preview.innerHTML = `<span class="bank-preview-heading">Chuyển khoản trực tiếp vào MB Bank</span><span class="bank-preview-account">${escapeHtml(storeConfig.bankTransfer.accountNumber)}</span><span class="bank-preview-total">Số tiền trên QR: <span>${money(totals.total)}</span></span><span class="bank-preview-note">Nhấn “Tạo đơn & lấy mã QR” để nhận mã chuyển khoản riêng cho đơn này. Kiểm tra tên chủ tài khoản trong ứng dụng ngân hàng trước khi chuyển.</span>`;
  }
  const submit = $('.checkout-submit');
  if (submit && !checkoutSubmitting) {submit.disabled=!canPlaceOrders();submit.innerHTML=canPlaceOrders()?(isOrderRequestMode()?'Gửi đơn chờ shop xác nhận <span>→</span>':checkoutDraft.payment==='transfer'?'Đặt hàng & lấy mã QR <span>→</span>':'Xác nhận đặt hàng <span>→</span>'):'Chưa kết nối được cửa hàng';}
  if(isOrderRequestMode()){const label=summary.querySelector('.checkout-grand-total>span');if(label)label.textContent='Tổng dự kiến';}
}

function syncCheckoutDraft() {
  const form = $('#checkout-form');
  if (!form) return;
  ['name','phone','email','province','ward','address','note'].forEach(key => checkoutDraft[key] = form.elements.namedItem(key).value);
  checkoutDraft.delivery = form.elements.namedItem('delivery').value;
  checkoutDraft.payment = form.elements.namedItem('payment').value;
  checkoutDraft.autoPrint = $('#checkout-auto-print').checked;
}

function checkoutFeedback(message) {
  const feedback = $('#checkout-feedback');
  if (!feedback) return;
  feedback.textContent = message;
  feedback.hidden = false;
}

function formatOrderDate(value) {
  return new Intl.DateTimeFormat('vi-VN', {dateStyle:'short', timeStyle:'short'}).format(new Date(value));
}

async function submitCheckout(form) {
  if(!canPlaceOrders()){checkoutFeedback('Cửa hàng chưa mở nhận đơn trực tuyến. Ba mẹ vui lòng liên hệ shop.');return;}
  if (checkoutSubmitting || !form.reportValidity()) return;
  syncCheckoutDraft();
  const phone = checkoutDraft.phone.replace(/[\s().-]/g, '');
  if (!/^(?:0|\+84)[0-9]{9}$/.test(phone)) {
    checkoutFeedback('Ba mẹ nhập số điện thoại Việt Nam hợp lệ, ví dụ 0901234567 hoặc +84901234567.');
    $('#checkout-phone').focus();
    return;
  }
  if (checkoutDraft.name.trim().length < 2 || checkoutDraft.address.trim().length < 5 || !checkoutDraft.province.trim() || !checkoutDraft.ward.trim()) {
    checkoutFeedback('Ba mẹ kiểm tra họ tên và điền đầy đủ địa chỉ nhận hàng nhé.');
    return;
  }
  if (!cart.length) { renderCheckout(); return; }
  checkoutSubmitting = true;
  const submitButton = form.querySelector('.checkout-submit');
  submitButton.disabled = true;
  submitButton.textContent = 'Đang tạo biên lai…';
  const now = new Date();
  const totals = checkoutTotals();
  const account = typeof getAccountSession === 'function' ? getAccountSession() : null;
  const randomPart = crypto.randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase();
  const order = {
    id:'MB-' + now.toISOString().slice(0,10).replace(/-/g,'') + '-' + randomPart,
    createdAt:now.toISOString(), accountId:account?.id || null, status:checkoutDraft.payment === 'transfer' ? 'awaiting-transfer' : 'awaiting-cod',
    customer:{name:checkoutDraft.name.trim(), phone, email:checkoutDraft.email.trim(), province:checkoutDraft.province.trim(), ward:checkoutDraft.ward.trim(), address:checkoutDraft.address.trim()},
    note:checkoutDraft.note.trim(), payment:checkoutDraft.payment, delivery:checkoutDraft.delivery,
    items:cart.map(item => { const product = products.find(product => product.id === item.id); return {id:product.id, name:product.name, image:product.image, brand:product.brand || 'Mây Bé', unit:product.unit, price:product.price, qty:item.qty}; }),
    ...totals, promoCode:totals.discount ? getShopSettings().promoCode : null,
    requestToken:crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-',''),requiresConfirmation:isOrderRequestMode()
  };
  try {
    // Lưu riêng tài khoản, tổng tiền, nội dung; mở lại biên lai vẫn giữ đúng QR ban đầu.
    if (order.payment === 'transfer'&&!order.requiresConfirmation) order.bankTransfer = createBankTransfer(order);
    order.shopDelivery={status:'unknown'};
    localStorage.setItem(ordersStorageKey, JSON.stringify([order, ...readOrders()].slice(0,100)));
    submitButton.textContent='Đang gửi đơn cho shop…';
    try { order.shopDelivery=await deliverOrderToShop(order); }
    catch(error) {
      if(error.orderRejected) {
        localStorage.setItem(ordersStorageKey,JSON.stringify(readOrders().filter(item=>item.id!==order.id)));
        throw error;
      }
      throw error;
    }
    if(order.shopDelivery.status==='received')receiptLoaded.add(order.id);
    window.webchuBridge?.notifyOrder(order);
    // Đơn gốc đã lưu trước khi gửi. Lỗi lưu trạng thái không làm mất đơn đã tiếp nhận.
    try { localStorage.setItem(ordersStorageKey,JSON.stringify(readOrders().map(item=>item.id===order.id?order:item))); } catch {}
    if (checkoutDraft.autoPrint) automaticPrintOrderId = order.id;
    cart = [];
    persist();
    renderCart();
    checkoutDraft = {...checkoutDraft, note:''};
    navigateShop('#receipt/' + order.id);
    toast(order.shopDelivery.status!=='received'?'Đơn đã lưu trên thiết bị, nhưng chưa xác nhận shop đã nhận. Ba mẹ kiểm tra hoặc gửi lại trên biên lai.':order.requiresConfirmation?'Đã gửi đơn cho shop. Ba mẹ chờ shop xác nhận trước khi thanh toán.':order.payment==='transfer'?'Shop đã nhận đơn. Ba mẹ kiểm tra thông tin QR trước khi chuyển khoản.':'Shop đã nhận đơn hàng và tạo biên lai ♡');
    if(order.shopDelivery.status==='received')void refreshShopCatalog();
  } catch(error) {
    checkoutFeedback(error.orderRejected?error.message:'Không thể lưu đơn hàng. Ba mẹ kiểm tra dung lượng và quyền lưu trữ của trình duyệt rồi thử lại. Giỏ hàng vẫn được giữ nguyên.');
    submitButton.disabled = false;
    submitButton.innerHTML = checkoutDraft.payment === 'transfer' ? 'Tạo đơn & lấy mã QR <span>→</span>' : 'Xác nhận đơn hàng <span>→</span>';
  } finally { checkoutSubmitting = false; }
}

function renderReceipt(orderId) {
  if(/^https?:$/.test(location.protocol)&&!receiptLoaded.has(orderId)){
    receiptLoaded.add(orderId);$('#receipt-page').innerHTML='<span class="server-order-loading">Đang tải biên lai từ cửa hàng…</span>';
    void fetchServerReceipt(orderId).then(()=>{if(routeHash().startsWith('#receipt/'+orderId))renderReceipt(orderId);}).catch(error=>{receiptErrors.set(orderId,error.message);if(routeHash().startsWith('#receipt/'+orderId))renderReceipt(orderId);});return;
  }
  const order = savedOrder(orderId);
  checkoutHeading('Biên lai đơn hàng');
  if (!order) {
    $('#receipt-page').innerHTML = '<div class="checkout-empty"><h1 class="heading-1 checkout-empty-title" id="receipt-title">Không tìm thấy biên lai</h1><span class="text-block">Biên lai có thể thuộc một trình duyệt khác hoặc đã bị xóa.</span><a class="button button-primary" href="#orders">Xem đơn hàng đã lưu</a></div>';
    return;
  }
  const safe = escapeHtml;
  const transfer = receiptErrors.has(orderId)?null:orderTransfer(order);
  const paymentStatus = orderPaymentStatus(order);
  const received = !receiptErrors.has(orderId)&&['submitted','pending','received'].includes(order.shopDelivery?.status);
  const receiptNote = received
    ? order.requiresConfirmation?'Shop đã nhận yêu cầu đặt hàng. Shop sẽ liên hệ để chốt hàng, giá và phí giao. Ba mẹ chưa cần chuyển tiền.':'Shop đã tiếp nhận đơn. ' + (transfer?'Ba mẹ có thể dùng mã QR để thanh toán; shop kiểm tra tiền trong tài khoản.':'Shop sẽ kiểm tra thông tin và liên hệ ba mẹ.')
    : 'Đơn đã lưu trên thiết bị. Ba mẹ xem trạng thái gửi và mục gửi đơn qua Zalo bên dưới để shop nhận được thông tin.';
  $('#receipt-page').innerHTML = `
    <div class="receipt-success"><span class="receipt-success-icon">✓</span><div><span class="eyebrow">TH LUXSURY CẢM ƠN BA MẸ</span><h1 class="heading-1 receipt-page-title" id="receipt-title">${order.requiresConfirmation?'Đã gửi yêu cầu đặt hàng!':transfer ? 'Mã thanh toán đã sẵn sàng!' : 'Biên lai đã sẵn sàng!'}</h1><span class="receipt-success-note">${safe(receiptNote)}</span></div></div>
    <div class="receipt-toolbar"><a class="text-link" href="#orders">← Đơn hàng đã lưu</a><div><a class="button button-outline" href="#category/all">Tiếp tục mua sắm</a><button class="button button-primary" type="button" data-print-receipt>In biên lai / Lưu PDF</button></div></div>
    ${renderOrderProgress(order)}
    ${renderOrderNotification(order)}
    <article class="receipt-paper"><div class="receipt-paper-header"><div><span class="receipt-brand">TH luxsury <span>♡</span></span><span class="receipt-brand-note">GIẤY MỀM · BỈM ÊM · ĐẦY YÊU THƯƠNG</span></div><div class="receipt-status"><span class="receipt-status-label">${order.status === 'demo-unpaid' ? 'ĐƠN HÀNG MẪU' : 'BIÊN LAI ĐƠN HÀNG'}</span><span>${safe(paymentStatus)}</span></div></div>
      <div class="receipt-shop-contact"><span>Hotline / Zalo: ${safe(getShopSettings().phone)}</span><span>Địa chỉ liên hệ: ${safe(getShopSettings().address||storeConfig.showroomAddress)}</span><a class="receipt-email-link" href="mailto:${safe(getShopSettings().email)}">Email: ${safe(getShopSettings().email)}</a></div><div class="receipt-document-heading"><h2 class="heading-2 receipt-document-title">${order.requiresConfirmation?'PHIẾU YÊU CẦU ĐẶT HÀNG':'BIÊN LAI ĐƠN HÀNG'}</h2><span class="receipt-order-id">${safe(order.id)}</span><span class="receipt-created">Ngày tạo: ${safe(formatOrderDate(order.createdAt))}</span></div>
      <div class="receipt-customer-grid"><div><span class="receipt-section-label">THÔNG TIN NGƯỜI NHẬN</span><span class="receipt-customer-name">${safe(order.customer.name)}</span><span class="receipt-detail-line">${safe(order.customer.phone)}</span>${order.customer.email ? `<span class="receipt-detail-line">${safe(order.customer.email)}</span>` : ''}<span class="receipt-detail-line">${safe([order.customer.address,order.customer.ward,order.customer.province].join(', '))}</span></div><div><span class="receipt-section-label">THÔNG TIN ĐƠN HÀNG</span><span class="receipt-detail-line">${order.payment === 'transfer' ? (order.bankTransfer ? 'Chuyển khoản MB Bank · VietQR' : 'Chuyển khoản ngân hàng') : 'Thanh toán khi nhận hàng (COD)'}</span><span class="receipt-detail-line">${order.delivery === 'express' ? 'Giao hàng ưu tiên' : 'Giao hàng tiêu chuẩn'}</span><span class="receipt-detail-line">Trạng thái: ${safe(paymentStatus)}</span></div></div>
      <div class="receipt-table-wrap"><table class="receipt-table"><thead><tr><th scope="col">Sản phẩm</th><th scope="col">Đơn giá</th><th scope="col">SL</th><th scope="col">Thành tiền</th></tr></thead><tbody>${order.items.map(item => `<tr><td><span class="receipt-item-name">${safe(item.name)}</span><span class="receipt-item-unit">${safe(item.unit)}</span></td><td>${money(item.price)}</td><td>${item.qty}</td><td>${money(item.price * item.qty)}</td></tr>`).join('')}</tbody></table></div>
      <div class="receipt-bottom-grid"><div class="receipt-notes"><span class="receipt-section-label">GHI CHÚ</span><span class="text-block">${order.note ? safe(order.note) : 'Cảm ơn ba mẹ đã ghé thăm TH luxsury.'}</span><span class="receipt-demo-text">Biên lai ghi nhận thông tin đơn, không phải hóa đơn thuế hoặc bằng chứng đã thanh toán. Trạng thái shop tiếp nhận đơn hiển thị trên trang biên lai; shop kiểm tra giao dịch ngân hàng trước khi xác nhận thanh toán.</span></div><div class="receipt-totals"><div><span>Tạm tính</span><span>${money(order.subtotal)}</span></div><div><span>Phí giao hàng</span><span>${money(order.shipping)}</span></div><div><span>Giảm giá${order.promoCode ? ' · ' + safe(order.promoCode) : ''}</span><span>−${money(order.discount)}</span></div><div class="receipt-grand-total"><span>TỔNG CỘNG</span><span>${money(order.total)}</span></div><span class="receipt-due-note">${safe(paymentStatus)}</span></div></div>
      ${order.requiresConfirmation?'<div class="checkout-unavailable">Shop đang kiểm tra hàng, giá và phí giao. Ba mẹ chưa cần chuyển tiền cho yêu cầu này.</div>':receiptErrors.has(orderId)?'<div class="receipt-cancelled-note">Chưa cập nhật được trạng thái mới nhất. Đây là bản lưu trên thiết bị; vui lòng cập nhật hoặc liên hệ shop trước khi chuyển tiền.</div>':['cancelled','returned'].includes(order.fulfilment)?'<div class="receipt-cancelled-note">Đơn đã hủy hoặc đã nhận trả. Không chuyển tiền cho đơn này.</div>':renderBankTransfer(order)}
      <div class="receipt-thanks">Những điều bé nhỏ, yêu thương thật lớn. ♡</div>
    </article><span class="receipt-print-help">Nếu hộp thoại in chưa mở, ba mẹ nhấn “In biên lai / Lưu PDF”. Để tải PDF, chọn “Lưu dưới dạng PDF” trong danh sách máy in.</span>`;
  attachBankQr($('#receipt-page'));
  if (automaticPrintOrderId === order.id) {
    automaticPrintOrderId = null;
    (document.fonts?.ready || Promise.resolve()).then(() => requestAnimationFrame(() => {
      if (routeHash().split('?')[0] === '#receipt/' + order.id) printReceipt();
    }));
  }
}

async function printReceipt() {
  if (document.body.dataset.view !== 'receipt' || !$('.receipt-paper')) return;
  const paper = $('.receipt-paper');
  const qr = paper.querySelector('[data-bank-qr]');
  // Cho QR tải xong trước khi in. Nếu mất mạng vẫn in thông tin chuyển khoản thủ công.
  if (qr && !qr.complete) await new Promise(resolve => {
    const done = () => { clearTimeout(timer); qr.removeEventListener('load', done); qr.removeEventListener('error', done); resolve(); };
    const timer = setTimeout(done, 12500);
    qr.addEventListener('load', done);
    qr.addEventListener('error', done);
  });
  if (paper === $('.receipt-paper') && document.body.dataset.view === 'receipt') window.print();
}

async function renderOrders() {
  checkoutHeading('Đơn hàng & biên lai');
  if(await renderServerOrders())return;
  const orders = readOrders();
  $('#orders-page').innerHTML = `<div class="checkout-top"><div><span class="eyebrow">GÓC ĐƠN HÀNG CỦA BA MẸ</span><h1 class="heading-1 checkout-page-title" id="orders-title">Đơn hàng & biên lai</h1><span class="checkout-subtitle">${orders.length} đơn được lưu trên trình duyệt này.</span></div><a class="text-link" href="#category/all">Tiếp tục mua sắm →</a></div>${orders.length ? `<div class="order-history-list">${orders.map(order => `<article class="order-history-card"><div class="order-history-heading"><span class="order-history-id">${escapeHtml(order.id)}</span><span class="order-history-status">${escapeHtml(orderPaymentStatus(order))}</span></div><span class="order-history-date">${escapeHtml(formatOrderDate(order.createdAt))} · ${order.items.reduce((sum,item)=>sum+item.qty,0)} sản phẩm</span>${renderOrderItemImages(order)}<span class="order-history-products">${order.items.map(item=>escapeHtml(item.name)+' × '+item.qty).join(' · ')}</span><div class="order-history-bottom"><span class="order-history-total">${money(order.total)}</span><a class="button button-outline" href="#receipt/${order.id}">Xem & in biên lai →</a></div></article>`).join('')}</div>` : '<div class="checkout-empty">'+renderOrdersIllustration()+'<h2 class="heading-2 checkout-empty-title">Chưa có đơn hàng được lưu</h2><span class="text-block">Biên lai sẽ xuất hiện ở đây sau khi ba mẹ tạo đơn hàng.</span><a class="button button-primary" href="#category/all">Chọn sản phẩm cho bé →</a></div>'}`;
}

document.addEventListener('submit', event => {
  if (event.target.id !== 'checkout-form') return;
  event.preventDefault();
  submitCheckout(event.target);
});
document.addEventListener('input', event => {
  if (event.target.closest('#checkout-form')) syncCheckoutDraft();
});
document.addEventListener('change', event => {
  if (!event.target.closest('#checkout-form')) return;
  syncCheckoutDraft();
  if (['delivery','payment'].includes(event.target.name)) {
    renderCheckoutSummary();
  }
});
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-print-receipt')) printReceipt();
  if (button.hasAttribute('data-edit-checkout-cart')) $('#cart-dialog').showModal();
  if (button.hasAttribute('data-apply-checkout-promo')) {
    const code = $('#checkout-promo-code').value.trim().toUpperCase();
    if (code !== getShopSettings().promoCode) { toast('Mã chưa hợp lệ. Ba mẹ thử mã CHAO30 nhé.'); return; }
    if (cartTotals().subtotal < getShopSettings().promoMinimum) { toast('Mã áp dụng cho tiền hàng từ '+money(getShopSettings().promoMinimum)); return; }
    try { localStorage.setItem('maybe-promo',JSON.stringify(code)); } catch { checkoutFeedback('Không thể lưu mã ưu đãi trong trình duyệt.'); return; }
    renderCart();
    renderCheckoutSummary();
    toast('Đã áp dụng ưu đãi · Giảm '+money(getShopSettings().promoDiscount));
  }
  if (button.hasAttribute('data-remove-checkout-promo')) {
    try { localStorage.removeItem('maybe-promo'); } catch { return; }
    renderCart();
    renderCheckoutSummary();
  }
});
document.addEventListener('maybe:cart-updated', () => {
  if (document.body.dataset.view !== 'checkout' || checkoutSubmitting) return;
  syncCheckoutDraft();
  if (cart.length && $('#checkout-form')) renderCheckoutSummary();
  else renderCheckout();
});
document.addEventListener('keydown', event => {
  if (event.target.id === 'checkout-promo-code' && event.key === 'Enter') {
    event.preventDefault();
    $('[data-apply-checkout-promo]').click();
  }
});

policies.privacy.content += '<span class="text-block">Khi tạo đơn, thông tin nhận hàng, giỏ hàng, biên lai và thông tin chuyển khoản được lưu trên trình duyệt. Khi cửa hàng bật tiếp nhận trực tuyến, thông tin đơn được gửi đến máy chủ shop để xử lý và thông báo qua Zalo Bot cho chủ shop. Chủ shop nhận thông tin liên hệ, địa chỉ, sản phẩm và tổng tiền. Trạng thái tiếp nhận hiển thị trên biên lai; nếu chưa có kết nối tự động, ba mẹ có thể sao chép và gửi qua Zalo. Có thể xóa bản lưu trên trình duyệt trong cài đặt dữ liệu website; liên hệ shop để yêu cầu xử lý bản lưu tại shop.</span><span class="text-block">Ảnh QR do VietQR.io cung cấp, chỉ nhận mã ngân hàng, số tài khoản thụ hưởng, số tiền và nội dung chuyển khoản; không nhận tên, số điện thoại hay địa chỉ người mua từ website.</span>';
