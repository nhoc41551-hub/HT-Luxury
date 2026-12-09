/* VietQR Quick Link: https://www.vietqr.io/qr-dong
 * Mã QR điền thông tin chuyển khoản; không xác nhận đã nhận tiền.
 * Dùng SVG theo tài liệu hiện hành, không gọi API /v2/generate đã ngừng hỗ trợ.
 */
'use strict';

function createBankTransfer(order) {
  const bank = getShopSettings().bank;
  const transfer = {
    bankBin: bank.bankBin,
    bankName: bank.bankName,
    accountNumber: bank.accountNumber,
    accountName: bank.accountName,
    amount: order.total,
    content: 'TH' + order.id.replace(/[^A-Z0-9]/g, '')
  };
  if (!validBankTransfer(transfer, order.total)) throw new Error('Thông tin chuyển khoản không hợp lệ.');
  return transfer;
}

function validBankTransfer(transfer, total) {
  return Boolean(transfer && /^\d{6}$/.test(transfer.bankBin)
    && typeof transfer.accountNumber === 'string' && /^\d{6,19}$/.test(transfer.accountNumber)
    && typeof transfer.bankName === 'string' && transfer.bankName.length <= 80
    && typeof transfer.accountName === 'string' && transfer.accountName.length <= 100
    && Number.isSafeInteger(total) && total > 0 && total <= 9999999999999
    && transfer.amount === total && /^[A-Z0-9 ]{1,25}$/.test(transfer.content));
}

function bankQrUrl(transfer) {
  if (!validBankTransfer(transfer, transfer?.amount)) return '';
  const url = new URL('https://img.vietqr.io/image/' + transfer.bankBin + '-' + transfer.accountNumber + '-qr_only.svg');
  url.searchParams.set('amount', String(transfer.amount));
  url.searchParams.set('addInfo', transfer.content);
  // Không gửi thông tin người mua cho dịch vụ tạo QR.
  return url.href;
}

function orderTransfer(order) {
  if(order.requiresConfirmation)return null;
  if(order.shopDelivery?.status==='unknown')return null;
  if(['paid','refunded'].includes(order.paymentStatus)||['cancelled','returned'].includes(order.fulfilment))return null;
  if (order.payment !== 'transfer' || order.status !== 'awaiting-transfer') return null;
  return validBankTransfer(order.bankTransfer, order.total) ? order.bankTransfer : null;
}

function orderPaymentStatus(order) {
  if(order.paymentStatus==='refunded')return 'Shop đã xác nhận hoàn tiền';
  if(order.paymentStatus==='paid')return 'Shop đã xác nhận nhận tiền';
  if(['cancelled','returned'].includes(order.fulfilment))return 'Đơn đã hủy / nhận trả';
  if(order.requiresConfirmation)return 'Chờ shop xác nhận · Chưa cần thanh toán';
  if (order.status === 'demo-unpaid') return 'Đơn mẫu · Chưa thanh toán';
  return order.payment === 'transfer' ? 'Chờ shop xác nhận chuyển khoản' : 'Thanh toán khi nhận hàng';
}

function renderBankTransfer(order) {
  const transfer = orderTransfer(order);
  if (!transfer) return '';
  const safe = escapeHtml;
  const url = bankQrUrl(transfer);
  const copyRow = (label, value, key) => `<div class="bank-transfer-row"><span class="bank-detail-label">${label}</span><span class="bank-detail-value" data-bank-value="${key}">${safe(String(value))}</span><button class="bank-copy-button" type="button" data-copy-bank="${key}" aria-label="Sao chép ${label.toLowerCase()}">Sao chép</button></div>`;
  return `<section class="bank-transfer-card" aria-labelledby="bank-transfer-title" data-bank-order="${safe(order.id)}">
    <div class="bank-transfer-heading"><span class="bank-wordmark">MB<span>★</span></span><span><span class="bank-transfer-eyebrow">CHUYỂN KHOẢN VIETQR</span><h2 class="heading-2 bank-transfer-title" id="bank-transfer-title">Quét mã, thanh toán đơn hàng</h2></span></div>
    <div class="bank-transfer-layout"><div class="bank-qr-column"><div class="bank-qr-frame" data-qr-state="loading"><img class="bank-qr-image" data-bank-qr width="280" height="280" referrerpolicy="no-referrer" src="${safe(url)}" alt="Mã VietQR chuyển ${safe(money(transfer.amount))} vào MB Bank ${safe(transfer.accountNumber)}"><span class="bank-qr-fallback" hidden>Mã QR chưa tải được.<br>Ba mẹ có thể chuyển khoản theo thông tin bên cạnh.</span></div><span class="bank-qr-status" data-qr-status role="status">Đang tải mã QR…</span><div class="bank-qr-actions"><button type="button" data-download-bank-qr>Tải ảnh QR (PNG)</button><a href="${safe(url)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Mở ảnh ↗</a><button type="button" data-retry-bank-qr hidden>Thử tải lại</button></div></div>
    <div class="bank-transfer-details"><span class="bank-amount-label">SỐ TIỀN CẦN CHUYỂN</span><span class="bank-amount">${money(transfer.amount)}</span><span class="bank-amount-note">Đã gồm phí giao hàng và giảm giá của đơn này.</span>
      <div class="bank-transfer-row"><span class="bank-detail-label">Ngân hàng</span><span class="bank-detail-value">${safe(transfer.bankName)} · Ngân hàng Quân đội</span></div>
      ${copyRow('Số tài khoản', transfer.accountNumber, 'account')}
      ${transfer.accountName ? `<div class="bank-transfer-row"><span class="bank-detail-label">Chủ tài khoản</span><span class="bank-detail-value">${safe(transfer.accountName)}</span></div>` : ''}
      ${copyRow('Số tiền (VND)', transfer.amount, 'amount')}
      ${copyRow('Nội dung chuyển khoản', transfer.content, 'content')}
      <span class="bank-recipient-note">Kiểm tra tên chủ tài khoản do ứng dụng ngân hàng hiển thị trước khi xác nhận chuyển tiền.</span>
    </div></div>
    <div class="bank-transfer-steps"><span><span class="bank-step-number">1</span>Mở ứng dụng ngân hàng, quét hoặc chọn ảnh QR.</span><span><span class="bank-step-number">2</span>Kiểm tra người nhận, số tiền và nội dung; xác nhận trong ứng dụng.</span><span><span class="bank-step-number">3</span>Gửi mã đơn ${safe(order.id)} cho shop qua Zalo để xác nhận và nhận hàng.</span></div>
    <div class="bank-confirmation-note"><span>Chờ shop xác nhận tiền vào tài khoản. Website chưa tự kiểm tra giao dịch; nếu đã chuyển, ba mẹ vui lòng liên hệ shop trước khi chuyển thêm.</span><a class="text-link" href="${safe(storeConfig.zaloUrl)}" target="_blank" rel="noopener noreferrer">Liên hệ shop qua Zalo ↗</a></div>
    <span class="bank-privacy-note">Ảnh QR được tạo bởi VietQR.io bằng số tài khoản, số tiền và mã chuyển khoản của đơn.</span>
  </section>`;
}

function attachBankQr(root) {
  const img = root.querySelector('[data-bank-qr]');
  if (!img) return;
  const frame = img.closest('.bank-qr-frame');
  const card = img.closest('.bank-transfer-card');
  const status = card.querySelector('[data-qr-status]');
  let timer;
  const update = loaded => {
    clearTimeout(timer);
    frame.dataset.qrState = loaded ? 'ready' : 'error';
    img.hidden = !loaded;
    frame.querySelector('.bank-qr-fallback').hidden = loaded;
    card.querySelector('[data-retry-bank-qr]').hidden = loaded;
    status.textContent = loaded ? 'Quét mã bằng ứng dụng ngân hàng' : 'Chưa tải được ảnh QR. Vui lòng thử lại hoặc chuyển khoản thủ công.';
  };
  const load = () => update(img.naturalWidth > 0);
  img.addEventListener('load', load);
  img.addEventListener('error', () => update(false));
  timer = setTimeout(() => update(false), 12000);
  if (img.complete) update(img.naturalWidth > 0);
}

async function copyBankValue(button) {
  const card = button.closest('[data-bank-order]');
  const key = button.dataset.copyBank;
  if (!['account','amount','content'].includes(key)) return;
  const value = card.querySelector('[data-bank-value="' + key + '"]').textContent;
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(value);
    toast('Đã sao chép ' + (key === 'account' ? 'số tài khoản' : key === 'amount' ? 'số tiền' : 'nội dung chuyển khoản'));
  } catch {
    const selection = getSelection();
    const range = document.createRange();
    range.selectNodeContents(card.querySelector('[data-bank-value="' + key + '"]'));
    selection.removeAllRanges();
    selection.addRange(range);
    toast('Thông tin đã được chọn. Ba mẹ nhấn giữ hoặc Ctrl+C để sao chép.');
  }
}

async function downloadBankQr(button) {
  const card = button.closest('[data-bank-order]');
  const order = readOrders().find(order => order.id === card.dataset.bankOrder);
  const transfer = orderTransfer(order || {});
  if (!transfer || button.disabled) return;
  button.disabled = true;
  button.textContent = 'Đang tạo ảnh…';
  let sourceUrl;
  try {
    const response = await fetch(bankQrUrl(transfer), {credentials:'omit', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(15000)});
    if (!response.ok) throw new Error('QR download failed');
    sourceUrl = URL.createObjectURL(await response.blob());
    const picture = new Image();
    picture.src = sourceUrl;
    await picture.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 980;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!png) throw new Error('PNG export failed');
    const downloadUrl = URL.createObjectURL(png);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = 'TH-luxsury-QR-' + order.id + '.png';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    toast('Đã tạo ảnh PNG. Ba mẹ có thể chọn ảnh này trong ứng dụng ngân hàng.');
  } catch {
    toast('Chưa tải được ảnh QR. Ba mẹ thử lại hoặc dùng nút Mở ảnh.');
  } finally {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    button.disabled = false;
    button.textContent = 'Tải ảnh QR (PNG)';
  }
}

document.addEventListener('click', event => {
  const copyButton = event.target.closest('[data-copy-bank]');
  if (copyButton) copyBankValue(copyButton);
  const download = event.target.closest('[data-download-bank-qr]');
  if (download) downloadBankQr(download);
  const retry = event.target.closest('[data-retry-bank-qr]');
  if (retry) {
    const card = retry.closest('[data-bank-order]');
    const order = readOrders().find(order => order.id === card.dataset.bankOrder);
    if (!orderTransfer(order || {})) return;
    const holder = document.createElement('div');
    holder.innerHTML = renderBankTransfer(order);
    const replacement = holder.firstElementChild;
    card.replaceWith(replacement);
    attachBankQr(replacement);
  }
});
