/* Tài khoản máy chủ: cookie phiên HttpOnly, không lưu mật khẩu vào localStorage. */
'use strict';
const authDialog=$('#auth-dialog');
let currentAccount=null,authBusy=false;
const sessionChannel=typeof BroadcastChannel==='function'?new BroadcastChannel('th-luxsury-session'):null;
function getAccountSession(){return currentAccount;}
function updateAccountHeader(){
  $('#account-greeting').textContent=currentAccount?'Chào '+currentAccount.name+'!':'Chào ba mẹ!';
  $('#account-label').textContent=currentAccount?'Tài khoản của tôi':'Đăng nhập / Đăng ký';
  $('#open-account').setAttribute('aria-label',currentAccount?'Mở tài khoản của '+currentAccount.name:'Đăng nhập hoặc đăng ký');
  $('#open-account').classList.toggle('is-signed-in',Boolean(currentAccount));
}
function clearAuthFeedback(){authDialog.querySelectorAll('[role="alert"]').forEach(el=>{el.hidden=true;el.textContent='';});}
function authFeedback(panel,message){const el=$('#'+panel+'-feedback');el.textContent=message;el.hidden=false;}
function selectAuthTab(panel,focus=false){
  if(authBusy)return;clearAuthFeedback();
  ['login','register','forgot','reset'].forEach(key=>$('#'+key+'-form').hidden=key!==panel);
  $('.auth-tabs').hidden=!['login','register'].includes(panel);
  const titles={login:'Mừng ba mẹ trở lại!',register:'Chào ba mẹ đến với TH luxsury!',forgot:'Lấy lại mật khẩu',reset:'Tạo mật khẩu mới'};
  const notes={login:'Đăng nhập để theo dõi đơn trên các thiết bị.',register:'Tạo tài khoản và lưu đơn hàng cùng TH luxsury.',forgot:'Nhập email đã đăng ký để nhận liên kết dùng một lần.',reset:'Chọn mật khẩu từ 12 ký tự để bảo vệ tài khoản.'};
  $('#auth-title').textContent=titles[panel];$('#auth-subtitle').textContent=notes[panel];
  authDialog.querySelectorAll('.auth-tab').forEach(tab=>{const selected=tab.dataset.authTab===panel;tab.classList.toggle('is-active',selected);tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;});
  if(focus)$('#'+panel+'-form input')?.focus();
}
function openAuth(panel='login'){
  document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());selectAuthTab(panel);authDialog.showModal();$('#'+panel+'-form input')?.focus();
  if(!/^https?:$/.test(location.protocol))authFeedback(panel,'Mở địa chỉ website đang chạy để đăng nhập hoặc đăng ký. Bản file trên máy chỉ dùng xem danh mục.');
}
function setAuthBusy(value){authBusy=value;authDialog.setAttribute('aria-busy',String(value));authDialog.querySelectorAll('button,input').forEach(el=>el.disabled=value);}
async function refreshAccount(){
  try{const data=await shopApi('/api/auth/session');currentAccount=data.user;shopPlatform.emailEnabled=data.emailEnabled;}catch{currentAccount=null;}
  updateAccountHeader();if(routeHash()==='#checkout'&&typeof renderCheckout==='function')renderCheckout();if(routeHash()==='#orders'&&typeof renderOrders==='function')void renderOrders();
}
function renderProfile(){
  if(!currentAccount)return;const user=currentAccount;
  $('#profile-content').innerHTML=`<div class="profile-welcome"><span class="profile-avatar">${escapeHtml(user.name[0].toUpperCase())}</span><div><span class="profile-name">${escapeHtml(user.name)}</span><span class="profile-email">${escapeHtml(user.email)}</span></div><span class="profile-badge">${user.role==='admin'?'Quản trị viên':'Thành viên TH luxsury'}</span></div><div class="profile-links"><a class="profile-link" href="#orders" data-profile-link><span>Đơn hàng & trạng thái giao hàng</span><span>→</span></a><a class="profile-link" href="#favorites" data-profile-link><span>Sản phẩm yêu thích trên thiết bị</span><span>→</span></a>${user.role==='admin'?'<a class="profile-link" href="/admin"><span>Trang quản trị cửa hàng</span><span>↗</span></a>':''}</div><details><summary class="auth-text-button">Đổi mật khẩu</summary><form class="profile-password-form" id="profile-password-form"><label class="form-field"><span class="field-label">Mật khẩu hiện tại</span><input class="field-input" name="currentPassword" type="password" autocomplete="current-password" required maxlength="128"></label><label class="form-field"><span class="field-label">Mật khẩu mới (12–128 ký tự)</span><input class="field-input" name="newPassword" type="password" autocomplete="new-password" minlength="12" maxlength="128" required></label><span class="form-feedback" id="profile-password-feedback" role="alert" hidden></span><button class="button button-primary">Đổi mật khẩu & đăng nhập lại</button></form></details><span class="server-account-message">Tài khoản và đơn hàng lưu trên hệ thống cửa hàng. Sản phẩm yêu thích vẫn lưu trên thiết bị này.</span><button class="button button-outline logout-button" id="logout-account">Đăng xuất</button>`;
}
function clearAccountCache(id){
  for(const [key,order]of serverOrderCache)if(order.accountId===id)serverOrderCache.delete(key);
  try{localStorage.setItem(ordersStorageKey,JSON.stringify(readOrders().filter(order=>!(order.accountId===id&&order.receiptToken))));}catch{}
}
$('#open-account').addEventListener('click',()=>{if(currentAccount){renderProfile();$('#profile-dialog').showModal();}else openAuth();});
$('#forgot-password').addEventListener('click',()=>selectAuthTab('forgot',true));
document.addEventListener('click',async event=>{
  const target=event.target.closest('button,a');if(!target)return;
  if(target.dataset.openAuth)openAuth(target.dataset.openAuth);
  if(target.dataset.authTab)selectAuthTab(target.dataset.authTab,true);
  if(target.dataset.togglePassword){const input=document.getElementById(target.dataset.togglePassword),visible=input.type==='password';input.type=visible?'text':'password';target.textContent=visible?'Ẩn':'Hiện';target.setAttribute('aria-pressed',String(visible));}
  if(target.hasAttribute('data-profile-link'))$('#profile-dialog').close();
  if(target.id==='logout-account'){
    target.disabled=true;try{await shopApi('/api/auth/logout',{method:'POST',body:{}});clearAccountCache(currentAccount?.id);currentAccount=null;$('#profile-dialog').close();updateAccountHeader();sessionChannel?.postMessage('changed');toast('Đã đăng xuất.');if(routeHash()==='#orders')void renderOrders();}catch(error){toast(error.message);}finally{target.disabled=false;}
  }
});
document.addEventListener('submit',async event=>{
  const form=event.target;if(!['login-form','register-form','forgot-form','reset-form','profile-password-form'].includes(form.id))return;
  event.preventDefault();if(authBusy)return;const panel=form.id.replace('-form','');
  if(panel==='register'&&form.elements.namedItem('password').value!==form.elements.namedItem('confirm').value){authFeedback('register','Mật khẩu nhập lại chưa khớp.');return;}
  if(panel==='reset'&&form.password.value!==form.confirm.value){authFeedback('reset','Mật khẩu nhập lại chưa khớp.');return;}
  setAuthBusy(true);
  try{
    if(panel==='login'||panel==='register'){
      const body={email:form.email.value,password:form.password.value};if(panel==='register')body.name=$('#register-name').value;else body.remember=$('#remember-login').checked;
      const data=await shopApi('/api/auth/'+panel,{method:'POST',body});currentAccount=data.user;window.webchuBridge?.notifyLogin(currentAccount,panel==='register');authDialog.close();updateAccountHeader();sessionChannel?.postMessage('changed');toast('Chào '+currentAccount.name+'!');
      if(routeHash()==='#checkout')renderCheckout();if(routeHash()==='#orders')void renderOrders();
    }else if(panel==='forgot'){
      const result=await shopApi('/api/auth/forgot',{method:'POST',body:{email:form.email.value}});authFeedback('forgot',result.message);
    }else if(panel==='reset'){
      const token=location.hash.split('/')[1];await shopApi('/api/auth/reset',{method:'POST',body:{token,password:form.password.value}});currentAccount=null;updateAccountHeader();authDialog.close();navigateShop('#category/all');toast('Đã đặt lại mật khẩu. Ba mẹ đăng nhập bằng mật khẩu mới nhé.');
    }else{
      await shopApi('/api/auth/password',{method:'POST',body:{currentPassword:form.currentPassword.value,newPassword:form.newPassword.value}});clearAccountCache(currentAccount?.id);currentAccount=null;updateAccountHeader();$('#profile-dialog').close();sessionChannel?.postMessage('changed');toast('Đã đổi mật khẩu. Vui lòng đăng nhập lại.');
    }
  }catch(error){authFeedback(panel,error.message);}finally{setAuthBusy(false);}
});
authDialog.addEventListener('close',()=>{authDialog.querySelectorAll('input[type="password"]').forEach(input=>input.value='');});
$('.auth-tabs').addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();selectAuthTab(event.key==='Home'?'login':event.key==='End'?'register':event.target.dataset.authTab==='login'?'register':'login',true);});
sessionChannel?.addEventListener('message',()=>void refreshAccount());
window.addEventListener('focus',()=>{if(/^https?:$/.test(location.protocol))void refreshAccount();});
window.addEventListener('DOMContentLoaded',()=>{void refreshAccount();if(location.hash.startsWith('#reset-password/'))openAuth('reset');});
updateAccountHeader();
