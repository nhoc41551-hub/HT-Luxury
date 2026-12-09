/* Kết nối cửa hàng với máy chủ. Bản file:// vẫn giữ toàn bộ danh mục để xem. */
'use strict';
const shopPlatform={online:false,loaded:false,settings:null,emailEnabled:false};
async function shopApi(path,{method='GET',body,token}={}){
  if(!/^https?:$/.test(location.protocol))throw Object.assign(new Error('Mở website qua địa chỉ máy chủ để sử dụng tính năng này.'),{code:'OFFLINE'});
  const apiBase=String(storeConfig.apiBaseUrl||'').trim().replace(/\/$/,'');
  const requestUrl=apiBase?new URL(path,apiBase+'/').href:path;
  const headers={};if(body)headers['Content-Type']='application/json';if(token)headers['X-Order-Token']=token;
  const response=await fetch(requestUrl,{method,credentials:apiBase?'include':'same-origin',headers,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(18000)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw Object.assign(new Error(data.message||'Chưa kết nối được cửa hàng. Bạn thử lại nhé.'),{code:data.error||'REQUEST_FAILED',status:response.status});
  return data;
}
function getShopSettings(){return shopPlatform.settings||{name:storeConfig.name,phone:storeConfig.phone,email:storeConfig.email,address:storeConfig.showroomAddressConfirmed?storeConfig.showroomAddress:'',factoryAddress:'',addressConfirmed:storeConfig.showroomAddressConfirmed===true,checkoutEnabled:false,shippingFee:25000,freeShippingFrom:399000,expressExtra:20000,promoCode:'CHAO30',promoMinimum:299000,promoDiscount:30000,deliveryText:'Shop đang cập nhật thông tin giao hàng.',returnsText:'Liên hệ shop để xác nhận chính sách trước khi mua.',bank:storeConfig.bankTransfer};}
function isOrderRequestMode(){const s=getShopSettings();return Boolean(s.acceptOrderRequests&&!s.checkoutEnabled);}
function canPlaceOrders(){return shopPlatform.online&&Boolean(getShopSettings().checkoutEnabled||getShopSettings().acceptOrderRequests);}
function canBuyProduct(product){return !shopPlatform.online||Boolean(product?.canPurchase||product?.canRequest);}
function maxCartQuantity(product){return !shopPlatform.online||product?.canRequest?99:Math.min(99,product?.stock||0);}
function localCheckoutUrl(){const url=new URL('http://localhost:3000/');url.hash='#checkout';url.searchParams.set('cart',JSON.stringify(cart.map(({id,qty})=>({id,qty}))));return url.href;}
function restoreTransferredCart(){
  if(!/^https?:$/.test(location.protocol))return;
  const url=new URL(location.href);if(!url.searchParams.has('cart'))return;
  try{const incoming=JSON.parse(url.searchParams.get('cart'));if(!Array.isArray(incoming)||incoming.length>100||!incoming.length||!incoming.every(item=>Number.isInteger(item?.id)&&products.some(p=>p.id===item.id)&&Number.isInteger(item.qty)&&item.qty>=1&&item.qty<=99))throw new Error();
    for(const item of incoming){const old=cart.find(row=>row.id===item.id);if(old)old.qty=Math.max(old.qty,item.qty);else cart.push({id:item.id,qty:item.qty});}persist();
  }catch{toast('Giỏ được chuyển sang chưa hợp lệ. Ba mẹ vui lòng kiểm tra lại.');}
  url.searchParams.delete('cart');history.replaceState(null,'',url.pathname+url.search+url.hash);
}
function routeHash(){
  if(location.hash)return location.hash==='#flash-sale'?'#offers':location.hash;
  const path=location.pathname;
  if(path.endsWith('/bai-viet.html')){const article=new URLSearchParams(location.search).get('bai');if(article&&/^[a-z0-9-]+$/.test(article))return '#article/'+article;}
  const namedPages={'bo-suu-tap.html':'#collections','bim-ta.html':'#category/diaper','giay-khan-uot.html':'#category/tissue','uu-dai.html':'#offers','goc-ba-me.html':'#journal','don-hang.html':'#orders','bai-viet.html':'#journal'};
  if(namedPages[path.split('/').pop()])return namedPages[path.split('/').pop()];
  if(/^\/products\/\d+$/.test(path))return '#product/'+path.split('/')[2];
  if(/^\/categories\/[a-z]+$/.test(path))return '#category/'+path.split('/')[2];
  if(path==='/collections')return '#collections';
  if(/^\/collections\/[a-z0-9-]+$/.test(path))return '#collection/'+path.split('/')[2];
  if(path==='/checkout')return '#checkout';if(path==='/orders')return '#orders';
  return document.body.dataset.pageRoute||'';
}
function routeUrl(hash){
  if(!/^https?:$/.test(location.protocol)||!shopPlatform.online||new URL(storeConfig.apiBaseUrl||location.origin).origin!==location.origin)return hash;
  if(/^#product\/\d+$/.test(hash))return '/products/'+hash.split('/')[1];
  if(hash==='#category/diaper')return '/bim-ta.html';
  if(hash==='#category/tissue')return '/giay-khan-uot.html';
  if(/^#category\/[a-z]+$/.test(hash))return '/categories/'+hash.split('/')[1];
  if(hash==='#collections')return '/bo-suu-tap.html';
  if(hash==='#orders')return '/don-hang.html';
  if(/^#collection\/[a-z0-9-]+$/.test(hash))return '/collections/'+hash.split('/')[1];
  if(hash==='#offers'||hash==='#flash-sale')return '/uu-dai.html';
  if(hash==='#journal')return '/goc-ba-me.html';
  if(/^#article\/[a-z0-9-]+$/.test(hash))return '/bai-viet.html?bai='+encodeURIComponent(hash.split('/')[1]);
  return '/'+hash;
}
function applyStoreContacts(){
  const s=getShopSettings();
  const emailUrl='mailto:'+s.email,phoneUrl='tel:'+s.phone;
  document.querySelectorAll('a[href^="mailto:"]').forEach(a=>{if(a.href.includes(storeConfig.email)){a.href=emailUrl;if(a.classList.contains('footer-email')||a.classList.contains('store-email-address'))a.textContent=s.email;}});
  document.querySelectorAll('a[href^="tel:"]').forEach(a=>{a.href=phoneUrl;if(a.classList.contains('footer-phone')||a.classList.contains('store-phone-large'))a.textContent=s.phone;});
  document.querySelectorAll('a[href^="https://zalo.me/"]').forEach(a=>{a.href='https://zalo.me/'+s.phone;});
  document.querySelectorAll('a[href^="https://mail.google.com/mail/"]').forEach(a=>{const url=new URL(a.href);url.searchParams.set('to',s.email);a.href=url.href;});
  const verified=Boolean(s.addressConfirmed&&s.address);
  const map=document.querySelector('.store-map-card');if(map)map.hidden=!verified;
  const grid=document.querySelector('.store-contact-grid');if(grid)grid.classList.toggle('without-map',!verified);
  if(verified){
    const maps='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(s.address);
    document.querySelectorAll('.store-location-name').forEach(el=>el.textContent=s.name);
    document.querySelectorAll('.store-location-address').forEach(el=>el.textContent=s.address);
    const iframe=document.querySelector('.store-map-frame');if(iframe){iframe.src='https://maps.google.com/maps?q='+encodeURIComponent(s.address)+'&output=embed';iframe.title='Bản đồ '+s.name;}
    document.querySelectorAll('.footer-maps-link,.store-map-caption a').forEach(a=>{a.href=maps;if(a.classList.contains('footer-maps-link'))a.textContent=s.address+' · Bản đồ ↗';});
  }else document.querySelectorAll('.footer-maps-link').forEach(a=>{a.href='#contact';a.textContent='Địa chỉ đang cập nhật · Vui lòng liên hệ trước';});
  const factory=document.querySelector('.factory-info');if(factory){factory.hidden=!s.factoryAddress;if(s.factoryAddress)factory.querySelector('.factory-address').textContent=s.factoryAddress;}
  document.querySelectorAll('.benefits .text-small').forEach(el=>{if(/Freeship/.test(el.textContent))el.textContent='Freeship từ '+money(s.freeShippingFrom);});
  const banner=document.querySelector('#store-status-banner');if(banner){banner.hidden=canPlaceOrders()&&!isOrderRequestMode();banner.textContent=isOrderRequestMode()?'Shop nhận đơn chờ xác nhận hàng và giá. Ba mẹ có thể thêm giỏ và gửi đơn; chưa cần thanh toán trước khi shop xác nhận.':shopPlatform.online?'Cửa hàng đang tạm ngừng nhận đơn. Ba mẹ vẫn có thể xem sản phẩm và liên hệ shop.':'Bạn đang xem bản trên thiết bị. Mở cửa hàng trực tuyến ở bước thanh toán để gửi đơn.';}
  policies.shipping.content=`<span class="text-block">${escapeHtml(s.deliveryText)}</span><span class="text-block">Phí tiêu chuẩn ${money(s.shippingFee)}; miễn phí từ ${money(s.freeShippingFrom)} trước giảm giá. Giao ưu tiên cộng ${money(s.expressExtra)}.</span><span class="text-block">${escapeHtml(s.promoCode)} giảm ${money(s.promoDiscount)} cho tiền hàng từ ${money(s.promoMinimum)}. Xem tổng tiền chính xác trước khi xác nhận đơn.</span>`;
  policies.returns.content=`<span class="text-block policy-preserve-lines">${escapeHtml(s.returnsText)}</span>`;
  policies.privacy.content='<span class="text-block">Giỏ hàng và sản phẩm yêu thích lưu trên thiết bị. Tài khoản, mật khẩu đã băm và phiên đăng nhập được quản lý trên máy chủ. Đơn hàng được lưu để tiếp nhận, giao hàng, hỗ trợ đổi trả và đối chiếu thanh toán.</span><span class="text-block">Khi email hoặc Zalo được cấu hình, thông tin cần thiết của đơn được gửi tới người mua và chủ shop qua dịch vụ tương ứng. Không gửi mật khẩu hoặc cookie đăng nhập cho các dịch vụ này. Liên hệ email cửa hàng để được hỗ trợ về thông tin cá nhân.</span><span class="text-block">Ảnh QR do VietQR.io tạo từ ngân hàng, tài khoản nhận tiền, số tiền và mã đơn. Google Maps chỉ tải khi shop đã xác nhận địa chỉ. Website không tự xác minh giao dịch ngân hàng.</span>';
  policies.privacy.content+='<span class="text-block">Phần Liên hệ giúp soạn lời nhắn ngay trên thiết bị, không gửi nội dung qua Gmail hoặc dịch vụ biểu mẫu. Khi ba mẹ mở Zalo hoặc SMS, thông tin chỉ được gửi khi ba mẹ nhấn Gửi trong ứng dụng tương ứng. Shop dùng thông tin nhận được để tư vấn và hỗ trợ yêu cầu.</span>';
  const announce=document.querySelector('.announcement .container > span:last-child');if(announce)announce.innerHTML=`Freeship từ <span class="text-strong">${money(s.freeShippingFrom)}</span><span class="announcement-extra"> · Mã ${escapeHtml(s.promoCode)} giảm ${money(s.promoDiscount)} cho tiền hàng từ ${money(s.promoMinimum)}</span>`;
  document.querySelectorAll('[data-copy]').forEach(button=>{button.dataset.copy=s.promoCode;if(!button.textContent.includes('Đã lưu'))button.innerHTML=escapeHtml(s.promoCode)+' <span>Sao chép ↗</span>';});
  const promoCopy=document.querySelector('.coupon:first-child .text-block');if(promoCopy)promoCopy.textContent='Giảm '+money(s.promoDiscount)+' cho tiền hàng từ '+money(s.promoMinimum);
  const promoLabel=document.querySelector('.coupon:first-child .text-small .text-strong');if(promoLabel)promoLabel.textContent=s.promoCode;
  const shippingCopy=document.querySelector('.coupon:nth-child(2) .text-block');if(shippingCopy)shippingCopy.textContent='Tiền hàng từ '+money(s.freeShippingFrom)+' · Giao tiêu chuẩn';
  const saleCopy=document.querySelector('.sale-caption');if(saleCopy)saleCopy.textContent=canPlaceOrders()?'Giá bán và ưu đãi áp dụng theo từng sản phẩm đang mở bán.':'Giá đang được shop xác nhận · Sản phẩm và bộ sưu tập vẫn luôn xem được.';
  policies.shopping.content='<span class="text-block">Chọn danh mục hoặc bộ sưu tập, xem chi tiết và thêm sản phẩm vào giỏ. Sản phẩm cần được shop chốt giá, mở bán và còn tồn kho để đặt mua.</span><span class="text-block">Nhập địa chỉ nhận hàng, kiểm tra tổng tiền rồi xác nhận đặt hàng. Đơn thành công được lưu trên máy chủ, không phụ thuộc việc gửi email hoặc Zalo. Khách có tài khoản xem lịch sử trong “Đơn hàng”; khách vãng lai giữ đường dẫn biên lai riêng trên thiết bị.</span><span class="text-block">Với chuyển khoản MB, quét QR rồi kiểm tra người nhận, số tiền và xác nhận trong ứng dụng ngân hàng. Tạo QR chưa đồng nghĩa đã thanh toán; shop đối chiếu tiền và cập nhật trạng thái. Có thể in biên lai hoặc lưu PDF; đây không phải hóa đơn thuế.</span>';
}
async function refreshShopCatalog(){
  try{
    const data=await shopApi('/api/catalog');shopPlatform.online=true;shopPlatform.settings=data.settings;shopPlatform.emailEnabled=data.emailEnabled;
    for(const product of products){const updated=data.products.find(item=>item.id===product.id);if(updated)Object.assign(product,updated);}
  }catch{shopPlatform.online=false;}
  shopPlatform.loaded=true;restoreTransferredCart();applyStoreContacts();
  if(typeof renderCart==='function')renderCart();
  if(typeof renderProducts==='function')renderProducts();if(typeof renderFlash==='function')renderFlash();if(typeof renderCollections==='function')renderCollections();
  if(typeof applyShopRoute==='function')applyShopRoute();
  document.dispatchEvent(new Event('shop:ready'));
}
document.addEventListener('click',event=>{
  if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button>0)return;
  const link=event.target.closest('a');if(!link||link.target==='_blank'||link.hasAttribute('download')||link.hasAttribute('data-content-anchor'))return;
  const hash=link.dataset.shopRoute||(link.getAttribute('href')?.startsWith('#')?link.getAttribute('href'):null);
  if(hash&&typeof navigateShop==='function'){event.preventDefault();navigateShop(hash);}
});
function decorateShopLinks(){
  if(!/^https?:$/.test(location.protocol))return;
  document.querySelectorAll('a[href^="#"]:not([data-content-anchor])').forEach(a=>{const hash=a.getAttribute('href');a.dataset.shopRoute=hash;a.href=routeUrl(hash);});
  document.querySelectorAll('svg use').forEach(use=>{
    const fragment=use.dataset.icon||(use.getAttribute('href')||'').match(/#i-[a-z-]+$/)?.[0];
    if(!fragment)return;use.dataset.icon=fragment;
    const href=location.pathname+location.search+fragment;
    if(use.getAttribute('href')!==href)use.setAttribute('href',href);
  });
}
function updateShopMetadata(){
  if(!/^https?:$/.test(location.protocol))return;
  const hash=routeHash(),s=getShopSettings(),product=hash.startsWith('#product/')?products.find(p=>p.id===Number(hash.split('/')[1])):null;
  const privatePage=/^#(?:checkout|receipt|orders|favorites|reset-password)/.test(hash);
  let canonical=document.querySelector('link[rel="canonical"]');if(!canonical){canonical=document.createElement('link');canonical.rel='canonical';document.head.append(canonical);}canonical.href=location.origin+location.pathname;
  if(hash.startsWith('#article/'))canonical.href=new URL('bai-viet.html?bai='+encodeURIComponent(hash.split('/')[1]),document.querySelector('script[src*="js/platform.js"]').src.replace(/js\/platform\.js.*$/,'')).href;
  let robots=document.querySelector('meta[name="robots"]');if(!robots){robots=document.createElement('meta');robots.name='robots';document.head.append(robots);}robots.content=privatePage||!s.checkoutEnabled?'noindex,nofollow':'index,follow';
  let schema=document.querySelector('script[type="application/ld+json"]');
  if(!product){schema?.remove();return;}
  if(!schema){schema=document.createElement('script');schema.type='application/ld+json';document.head.append(schema);}
  const data={'@context':'https://schema.org','@type':'Product',name:product.name,image:storeImageUrl(product.image),description:product.description,sku:String(product.id),brand:{'@type':'Brand',name:product.brand||'Mây Bé'}};
  if(product.active&&s.checkoutEnabled)data.offers={'@type':'Offer',priceCurrency:'VND',price:product.price,availability:product.stock>0?'https://schema.org/InStock':'https://schema.org/OutOfStock',url:canonical.href};
  schema.textContent=JSON.stringify(data);
}
window.addEventListener('DOMContentLoaded',()=>{
  decorateShopLinks();new MutationObserver(decorateShopLinks).observe(document.body,{childList:true,subtree:true});
  void refreshShopCatalog();
});
