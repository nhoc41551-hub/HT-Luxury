/* Tài khoản demo cục bộ. Xác thực thực tế cần máy chủ và phiên đăng nhập an toàn. */
'use strict';

const accountKey = 'maybe-demo-accounts-v1';
const sessionKey = 'maybe-demo-session-v1';
const authDialog = $('#auth-dialog');
let authBusy = false;

function getAccounts() {
  const accounts = readStorage(accountKey, []);
  return Array.isArray(accounts) ? accounts.filter(account => account && typeof account.id === 'string' && typeof account.name === 'string' && typeof account.email === 'string' && typeof account.verifier === 'string' && typeof account.salt === 'string') : [];
}

function getAccountSession() {
  let session;
  try {
    session = JSON.parse(sessionStorage.getItem(sessionKey) || localStorage.getItem(sessionKey) || 'null');
  } catch { return null; }
  if (!session || typeof session.id !== 'string' || !Number.isFinite(session.expires) || session.expires < Date.now()) return null;
  return getAccounts().find(account => account.id === session.id) || null;
}

function saveAccountSession(account, remember = false) {
  const session = JSON.stringify({id: account.id, expires: Date.now() + (remember ? 7 : 1) * 86400000});
  localStorage.removeItem(sessionKey);
  sessionStorage.removeItem(sessionKey);
  (remember ? localStorage : sessionStorage).setItem(sessionKey, session);
  updateAccountHeader();
}

function updateAccountHeader() {
  const account = getAccountSession();
  $('#account-greeting').textContent = account ? 'Chào ' + account.name + '!' : 'Chào ba mẹ!';
  $('#account-label').textContent = account ? 'Tài khoản của tôi' : 'Đăng nhập / Đăng ký';
  $('#open-account').setAttribute('aria-label', account ? 'Mở tài khoản của ' + account.name : 'Đăng nhập hoặc đăng ký');
  $('#open-account').classList.toggle('is-signed-in', !!account);
}

function clearAuthFeedback() {
  document.querySelectorAll('.form-feedback').forEach(feedback => {
    feedback.hidden = true;
    feedback.textContent = '';
  });
}

function selectAuthTab(tab, focus = false) {
  if (authBusy) return;
  const isRegister = tab === 'register';
  $('#login-form').hidden = isRegister;
  $('#register-form').hidden = !isRegister;
  $('#auth-title').textContent = isRegister ? 'Chào ba mẹ đến với TH luxsury!' : 'Mừng ba mẹ trở lại!';
  $('#auth-subtitle').textContent = isRegister ? 'Tạo một góc nhỏ dành riêng cho ba mẹ và bé.' : 'Đăng nhập để tiếp tục khám phá TH luxsury.';
  document.querySelectorAll('.auth-tabs .auth-tab').forEach(button => {
    const selected = button.dataset.authTab === tab;
    button.classList.toggle('is-active', selected);
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
  });
  clearAuthFeedback();
  if (focus) $(isRegister ? '#register-name' : '#login-email').focus();
}

function openAuth(tab = 'login') {
  document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
  selectAuthTab(tab);
  authDialog.showModal();
  $(tab === 'register' ? '#register-name' : '#login-email').focus();
}

function authFeedback(form, message) {
  const feedback = $('#' + form + '-feedback');
  feedback.textContent = message;
  feedback.hidden = false;
}

function setAuthBusy(busy) {
  authBusy = busy;
  authDialog.setAttribute('aria-busy', String(busy));
  authDialog.querySelectorAll('button,input').forEach(control => control.disabled = busy);
  authDialog.querySelectorAll('.auth-submit').forEach(button => {
    if (busy) {
      button.dataset.originalLabel = button.innerHTML;
      button.textContent = 'Đang xử lý…';
    } else if (button.dataset.originalLabel) button.innerHTML = button.dataset.originalLabel;
  });
}

function bytesToBase64(bytes) {
  return btoa(String.fromCharCode(...bytes));
}

function base64ToBytes(value) {
  return Uint8Array.from(atob(value), character => character.charCodeAt(0));
}

// Chỉ lưu muối ngẫu nhiên và bộ kiểm tra PBKDF2, không lưu mật khẩu gốc.
async function createPasswordVerifier(password, salt) {
  if (!globalThis.crypto?.subtle) throw new Error('crypto-unavailable');
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name:'PBKDF2', salt:base64ToBytes(salt), iterations:210000, hash:'SHA-256'}, material, 256);
  return bytesToBase64(new Uint8Array(bits));
}

function authErrorMessage(error) {
  return error.message === 'crypto-unavailable'
    ? 'Trình duyệt chưa hỗ trợ mã hóa ở chế độ này. Ba mẹ mở bằng Chrome/Edge hoặc Live Server nhé.'
    : 'Không thể truy cập bộ nhớ trình duyệt. Ba mẹ kiểm tra quyền lưu dữ liệu rồi thử lại nhé.';
}

$('#register-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (authBusy || !event.currentTarget.reportValidity()) return;
  clearAuthFeedback();
  const name = $('#register-name').value.trim();
  const email = $('#register-email').value.trim().toLowerCase();
  const password = $('#register-password').value;
  if (name.length < 2) { authFeedback('register', 'Ba mẹ nhập tên từ 2 ký tự nhé.'); return; }
  if (password !== $('#register-confirm').value) {
    authFeedback('register', 'Mật khẩu nhập lại chưa khớp. Ba mẹ kiểm tra nhé.');
    $('#register-confirm').focus();
    return;
  }
  if (getAccounts().some(account => account.email === email)) {
    authFeedback('register', 'Email này đã được đăng ký trên trình duyệt. Ba mẹ đăng nhập hoặc dùng email khác nhé.');
    return;
  }
  setAuthBusy(true);
  try {
    if (!globalThis.crypto?.subtle) throw new Error('crypto-unavailable');
    const salt = bytesToBase64(crypto.getRandomValues(new Uint8Array(16)));
    const verifier = await createPasswordVerifier(password, salt);
    const accounts = getAccounts();
    if (accounts.some(account => account.email === email)) {
      authFeedback('register', 'Email này vừa được đăng ký. Ba mẹ chuyển sang đăng nhập nhé.');
      return;
    }
    const account = {id:crypto.randomUUID(), name, email, salt, verifier, createdAt:new Date().toISOString()};
    localStorage.setItem(accountKey, JSON.stringify([...accounts, account]));
    $('#register-form').reset();
    $('#login-email').value = email;
    authDialog.close();
    toast('Tạo tài khoản thành công! Ba mẹ đăng nhập để bắt đầu ♡');
    setAuthBusy(false);
    openAuth('login');
    $('#login-password').focus();
  } catch (error) {
    authFeedback('register', authErrorMessage(error));
  } finally { setAuthBusy(false); }
});

$('#login-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (authBusy || !event.currentTarget.reportValidity()) return;
  clearAuthFeedback();
  const email = $('#login-email').value.trim().toLowerCase();
  const password = $('#login-password').value;
  const account = getAccounts().find(account => account.email === email);
  setAuthBusy(true);
  try {
    const verifier = account ? await createPasswordVerifier(password, account.salt) : null;
    if (!account || account.verifier !== verifier) {
      authFeedback('login', 'Email hoặc mật khẩu chưa đúng. Ba mẹ thử lại nhé.');
      return;
    }
    saveAccountSession(account, $('#remember-login').checked);
    $('#login-password').value = '';
    authDialog.close();
    toast('Chào ' + account.name + ', TH luxsury rất vui được gặp lại ♡');
  } catch (error) {
    authFeedback('login', authErrorMessage(error));
  } finally { setAuthBusy(false); }
});

function renderProfile() {
  const account = getAccountSession();
  if (!account) return;
  $('#profile-content').innerHTML = `
    <div class="profile-welcome"><span class="profile-avatar">${escapeHtml(account.name.charAt(0).toUpperCase())}</span><div><span class="profile-name">${escapeHtml(account.name)}</span><span class="profile-email">${escapeHtml(account.email)}</span></div><span class="profile-badge">Thành viên TH luxsury</span></div>
    <div class="profile-links"><a class="profile-link" href="#favorites" data-profile-link><svg class="icon"><use href="#i-heart"/></svg><span>Sản phẩm yêu thích</span><span class="profile-link-count">${favorites.size}</span><span>→</span></a><button class="profile-link" data-profile-cart><svg class="icon"><use href="#i-bag"/></svg><span>Giỏ hàng của ba mẹ</span><span class="profile-link-count">${cart.reduce((sum,item) => sum + item.qty,0)}</span><span>→</span></button><a class="profile-link" href="#orders" data-profile-link><svg class="icon"><use href="#i-return"/></svg><span>Đơn hàng &amp; biên lai</span><span class="profile-link-count">${readOrders().length}</span><span>→</span></a><a class="profile-link" href="#category/all" data-profile-link><svg class="icon"><use href="#i-search"/></svg><span>Tiếp tục mua sắm</span><span>→</span></a></div>
    <span class="text-block profile-note">Tài khoản và danh sách yêu thích là dữ liệu demo trên trình duyệt này. Dữ liệu chưa được đồng bộ giữa các thiết bị.</span><button class="button button-outline logout-button" id="logout-account">Đăng xuất</button>`;
}

$('#open-account').addEventListener('click', () => {
  if (getAccountSession()) {
    renderProfile();
    $('#profile-dialog').showModal();
  } else openAuth();
});

$('#forgot-password').addEventListener('click', () => {
  authFeedback('login', 'Tài khoản demo chưa gửi email đặt lại mật khẩu. Ba mẹ có thể đăng ký một email thử nghiệm khác trên trình duyệt này.');
});

document.addEventListener('click', event => {
  const button = event.target.closest('button,a');
  if (!button) return;
  if (button.dataset.openAuth) openAuth(button.dataset.openAuth);
  if (button.dataset.authTab) selectAuthTab(button.dataset.authTab);
  if (button.dataset.togglePassword) {
    const input = document.getElementById(button.dataset.togglePassword);
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    button.textContent = visible ? 'Ẩn' : 'Hiện';
    button.setAttribute('aria-pressed', String(visible));
    button.setAttribute('aria-label', visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
  }
  if (button.id === 'logout-account') {
    sessionStorage.removeItem(sessionKey);
    localStorage.removeItem(sessionKey);
    $('#profile-dialog').close();
    updateAccountHeader();
    toast('Đã đăng xuất. Hẹn gặp lại ba mẹ ♡');
  }
  if (button.hasAttribute('data-profile-link')) $('#profile-dialog').close();
  if (button.hasAttribute('data-profile-cart')) {
    $('#profile-dialog').close();
    $('#cart-dialog').showModal();
  }
});

$('.auth-tabs').addEventListener('keydown', event => {
  if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
  event.preventDefault();
  const tab = event.key === 'Home' ? 'login' : event.key === 'End' ? 'register' : event.target.dataset.authTab === 'login' ? 'register' : 'login';
  selectAuthTab(tab);
  $('#' + tab + '-tab').focus();
});

authDialog.addEventListener('close', () => {
  $('#login-password').value = '';
  $('#register-password').value = '';
  $('#register-confirm').value = '';
  authDialog.querySelectorAll('[data-toggle-password]').forEach(button => {
    document.getElementById(button.dataset.togglePassword).type = 'password';
    button.textContent = 'Hiện';
    button.setAttribute('aria-pressed','false');
    button.setAttribute('aria-label','Hiện mật khẩu');
  });
});
window.addEventListener('storage', event => {
  if ([sessionKey,accountKey].includes(event.key)) {
    updateAccountHeader();
    if (!getAccountSession() && $('#profile-dialog').open) $('#profile-dialog').close();
  }
});
updateAccountHeader();
if (location.hash === '#checkout' && typeof renderCheckout === 'function') renderCheckout();
