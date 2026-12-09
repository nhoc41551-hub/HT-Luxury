/* Giao diện và giỏ hàng. Danh mục dùng chung tại products.js. */
'use strict';

const $ = selector => document.querySelector(selector);
const money = value => new Intl.NumberFormat('vi-VN').format(value) + 'đ';
const discount = product => {const base=product.baseProductId&&products.find(p=>p.id===product.baseProductId);return product.priceConfirmed&&base?.priceConfirmed?Math.max(0,Math.round((1-product.price/(base.price*product.quantity))*100)):0;};
const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase();
const escapeHtml = text => String(text).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
function readStorage(key,fallback){try{return JSON.parse(localStorage.getItem(key)) ?? fallback;}catch{return fallback;}}
const storedCart = readStorage('maybe-cart',[]);
let cart = Array.isArray(storedCart) ? storedCart.filter(item=>products.some(p=>p.id===item.id)&&Number.isInteger(item.qty)&&item.qty>0&&item.qty<=99).map(({id,qty})=>({id,qty})) : [];
const storedFavorites=readStorage('maybe-favorites',[]);
let favorites=new Set(Array.isArray(storedFavorites)?storedFavorites.filter(id=>products.some(p=>p.id===id)):[]);
let state={category:'all',collection:null,price:'all',lines:[],search:'',sort:'popular',onlyFavorites:false};
let toastTimer;

function persist(){try{localStorage.setItem('maybe-cart',JSON.stringify(cart));localStorage.setItem('maybe-favorites',JSON.stringify([...favorites]));}catch{/* Chế độ riêng tư vẫn dùng được giỏ hàng trong phiên. */}}
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3000);}

function productCard(product,flash=false){
  const live=shopPlatform.online,available=canBuyProduct(product);
  const status=product.canRequest?'Đặt hàng chờ shop xác nhận':!product.priceConfirmed?'Chờ chốt giá & mở bán':product.stock>0?'Còn hàng':'Hết hàng';
  return `<article class="product-card"><button class="favorite-button" data-favorite="${product.id}" aria-label="Yêu thích ${escapeHtml(product.name)}" aria-pressed="${favorites.has(product.id)}"><svg class="icon"><use href="#i-heart"/></svg></button><button class="product-visual" data-detail="${product.id}" aria-label="Xem ${escapeHtml(product.name)}">${discount(product)?`<span class="product-discount">Combo tiết kiệm ${discount(product)}%</span>`:''}<img src="${typeof storeImageUrl==='function'?storeImageUrl(product.image):'images/'+product.image}" data-store-image="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" loading="lazy" width="300" height="300">${product.quantity>1?`<span class="product-combo">COMBO ×${product.quantity}</span>`:''}</button><div class="product-body"><span class="product-line">${escapeHtml(product.brand||'Mây Bé')} · ${escapeHtml(product.line)}</span><h3 class="heading-3"><button class="product-title" data-detail="${product.id}">${escapeHtml(product.name)}</button></h3><div class="product-meta">${product.tags.map(tag=>`<span>${escapeHtml(tag)}</span>`).join('')}</div><span class="product-availability ${product.canPurchase?'is-in-stock':''}">${status}</span><div class="price-row"><span class="price text-strong">${money(product.price)}</span></div>${!product.priceConfirmed?'<span class="product-availability">Giá tham khảo · Shop đang cập nhật</span>':''}<button class="add-to-cart" data-add="${product.id}" ${live&&!available?'disabled':''}><svg class="icon"><use href="#i-bag"/></svg> ${live?(available?'Thêm vào giỏ':product.active?'Hết hàng':'Chờ mở bán'):'Thêm vào giỏ'}</button></div></article>`;
}

function getFilteredProducts(){return products.filter(product=>{
  const categoryMatch=state.category==='all'||product.category===state.category||(state.category==='combo'&&product.quantity>1)||(state.category==='diaper'&&['pants','tape'].includes(product.category))||(state.category==='tissue'&&['paper','wipes'].includes(product.category));
  const priceMatch=state.price==='all'||(state.price==='low'&&product.price<100000)||(state.price==='mid'&&product.price>=100000&&product.price<=300000)||(state.price==='high'&&product.price>300000);
  const collectionMatch = !state.collection || getCatalogCollection(state.collection)?.matches(product);
  return collectionMatch&&(!state.onlyFavorites||favorites.has(product.id))&&categoryMatch&&priceMatch&&(!state.brands?.length||state.brands.includes(product.brand||'Mây Bé'))&&(!state.lines.length||state.lines.includes(product.line))&&normalize(product.name+' '+product.line+' '+product.tags.join(' ')).includes(normalize(state.search));
}).sort((a,b)=>state.sort==='price-asc'?a.price-b.price:state.sort==='price-desc'?b.price-a.price:state.sort==='discount'?discount(b)-discount(a):b.popularity-a.popularity);}

function renderProducts() {
  const filtered = getFilteredProducts();
  const noFavorites = state.onlyFavorites && !favorites.size;
  $('#product-grid').innerHTML = filtered.map(product => productCard(product)).join('');
  $('#result-count').textContent = filtered.length;
  $('#catalog-loading').hidden = true;
  $('#total-count').textContent = `(${filtered.length} sản phẩm)`;
  $('#empty-state').hidden = !!filtered.length;
  $('#empty-state .heading-3').textContent = noFavorites ? 'Góc yêu thích đang chờ ba mẹ' : 'Chưa tìm thấy sản phẩm phù hợp';
  $('#empty-state .text-block').textContent = noFavorites ? 'Nhấn biểu tượng trái tim để lưu những món bé thích nhé.' : 'Ba mẹ thử từ khóa hoặc bộ lọc khác nhé.';
  $('#empty-reset').textContent = state.onlyFavorites ? 'Khám phá tất cả sản phẩm' : 'Xem tất cả sản phẩm';
  $('.catalog-end').hidden = !filtered.length;
  $('.catalog-end').innerHTML = `<span>${filtered.length} lựa chọn trong danh sách này</span><a class="text-link" href="#collections">Khám phá ${catalogCollections.length} bộ sưu tập →</a><a class="text-link" href="#category/all">Xem tất cả ${products.length} sản phẩm & combo →</a>`;
  $('#active-search').hidden = !state.search;
  $('#active-search').innerHTML = state.search ? `Kết quả tìm kiếm: “${escapeHtml(state.search)}” <button data-clear-search>Xóa tìm kiếm ×</button>` : '';
}
function renderFlash(){$('#flash-grid').innerHTML=products.slice(0,4).map(product=>productCard(product,true)).join('');}
function setCategory(category){navigateCategory(category);}
function resetFilters(){state={category:getRouteCategory(),collection:getRouteCollection(),price:'all',lines:[],search:'',sort:'popular',onlyFavorites:location.hash==='#favorites'};$('#search-input').value='';$('#sort-select').value='popular';document.querySelectorAll('#filters input').forEach(input=>input.checked=input.name==='category'?input.value===state.category:input.value==='all');renderProducts();}

function addToCart(id){const product=products.find(p=>p.id===id);if(!product||!canBuyProduct(product)){toast('Sản phẩm chưa mở bán hoặc đã hết hàng.');return;}const existing=cart.find(item=>item.id===id);if(existing){if(existing.qty>=maxCartQuantity(product)){toast('Số lượng vượt tồn kho hiện tại.');return;}existing.qty++;}else cart.push({id,qty:1});persist();renderCart();toast('Đã thêm vào giỏ. TH luxsury cảm ơn ba mẹ ♡');}
function cartTotals(){const s=getShopSettings();const subtotal=cart.reduce((sum,item)=>sum+products.find(product=>product.id===item.id).price*item.qty,0);const promo=readStorage('maybe-promo','')===s.promoCode&&subtotal>=s.promoMinimum?Math.min(subtotal,s.promoDiscount):0;const shipping=subtotal===0||subtotal>=s.freeShippingFrom?0:s.shippingFee;return {subtotal,promo,shipping,total:subtotal-promo+shipping};}
function renderCart(){document.dispatchEvent(new Event('maybe:cart-updated'));const count=cart.reduce((sum,item)=>sum+item.qty,0);$('#cart-count').textContent=count;$('#open-cart').setAttribute('aria-label',`Mở giỏ hàng, ${count} sản phẩm`);$('#cart-summary').hidden=!cart.length;if(!cart.length){$('#cart-items').innerHTML='<div class="cart-empty"><svg class="icon"><use href="#i-bag"/></svg><h3 class="heading-3">Giỏ hàng đang chờ yêu thương</h3><span class="text-block">Ba mẹ chọn vài món xinh cho bé nhé.</span><button class="button button-primary" data-cart-shop>Khám phá sản phẩm →</button></div>';return;}
  $('#cart-items').innerHTML=cart.map(item=>{const product=products.find(product=>product.id===item.id);return `<div class="cart-item"><img src="images/${product.image}" alt="${product.name}"><div><h3 class="heading-3">${product.name}</h3><span class="text-strong">${money(product.price)}</span><br><div class="quantity-control"><button data-qty="${item.id}" data-delta="-1" aria-label="Giảm số lượng ${product.name}">−</button><span aria-label="Số lượng">${item.qty}</span><button data-qty="${item.id}" data-delta="1" aria-label="Tăng số lượng ${product.name}" ${item.qty>=99?'disabled':''}>+</button></div></div><button class="remove-item" data-remove="${item.id}" aria-label="Xóa ${product.name}">×</button></div>`;}).join('');
  const {subtotal,promo,shipping,total}=cartTotals(),settings=getShopSettings();$('#cart-summary').innerHTML=`<div><span>Tạm tính</span><span class="text-strong">${money(subtotal)}</span></div><div><span>Phí giao hàng dự kiến</span><span>${shipping?money(shipping):'Miễn phí'}</span></div>${promo?`<div><span>Mã ${escapeHtml(settings.promoCode)}</span><span>−${money(promo)}</span></div>`:''}<div class="cart-total"><span>Tổng cộng</span><span class="text-strong">${money(total)}</span></div><span class="text-block">${subtotal>=settings.freeShippingFrom?'♡ Ba mẹ được miễn phí giao hàng tiêu chuẩn!':`Mua thêm ${money(settings.freeShippingFrom-subtotal)} để được miễn phí giao hàng tiêu chuẩn.`}</span><button class="button button-primary" data-checkout>Thanh toán <svg class="icon"><use href="#i-arrow"/></svg></button><span class="text-small">Tạo QR chuyển khoản MB Bank · In biên lai / Lưu PDF</span>`;}

function showDetail(id){navigateProduct(id);}
function showInfo(title,content){$('#info-title').textContent=title;$('#info-content').innerHTML=content;$('#info-dialog').showModal();}

const articles={
  diaper:{title:'Chọn bỉm vừa vặn cho bé',content:'<span class="text-block">Mỗi bé có vóc dáng và nhịp sinh hoạt riêng. Ba mẹ có thể bắt đầu từ khoảng cân nặng được in trên bao bì sản phẩm.</span><h3 class="heading-3">Quan sát độ vừa vặn</h3><span class="text-block">Đai eo ôm nhẹ, phần chun đùi không bị cuộn vào trong. Nếu xuất hiện vết hằn rõ, ba mẹ nên kiểm tra lại cách mặc và kích thước bỉm.</span><h3 class="heading-3">Chọn theo nhu cầu</h3><span class="text-block">Tã dán giúp điều chỉnh đai thuận tiện, trong khi tã quần dễ thay khi bé vận động. Theo dõi trải nghiệm thực tế để chọn sản phẩm phù hợp và đọc hướng dẫn sử dụng của nhà sản xuất.</span>'},
  tissue:{title:'Một tờ giấy mềm, một chút nâng niu',content:'<span class="text-block">Khi lựa chọn khăn giấy, ba mẹ nên kiểm tra thông tin trên bao bì, thành phần, nguồn gốc và hướng dẫn sử dụng.</span><h3 class="heading-3">Chăm chút từ cách bảo quản</h3><span class="text-block">Đặt khăn giấy ở nơi khô ráo, tránh nguồn nước và bụi. Lấy giấy bằng tay sạch, giữ hộp nguyên vẹn và kiểm tra trước khi dùng.</span><h3 class="heading-3">Chọn theo mục đích</h3><span class="text-block">Khăn giấy khô và khăn ướt đáp ứng những nhu cầu khác nhau. Dùng theo chỉ dẫn trên từng loại sản phẩm và tránh chà xát mạnh.</span>'},
  bag:{title:'Túi đồ nhỏ, chuyến đi vui',content:'<span class="text-block">Một chiếc túi đồ được chuẩn bị gọn gàng giúp chuyến đi cùng bé dễ chịu hơn. Ba mẹ điều chỉnh số lượng theo thời gian ra ngoài và nhu cầu của bé.</span><h3 class="heading-3">Những món dễ chuẩn bị</h3><ul><li>Bỉm phù hợp và túi riêng để đựng đồ đã dùng.</li><li>Khăn giấy, khăn ướt và khăn vải sạch.</li><li>Một bộ quần áo dự phòng.</li><li>Đồ ăn, thức uống và đồ dùng theo nhu cầu của bé.</li><li>Một món đồ chơi quen thuộc, nhỏ gọn.</li></ul><span class="text-block">Kiểm tra đồ trước khi ra ngoài và bổ sung sau mỗi chuyến đi để luôn sẵn sàng.</span>'}
};
const policies={
  shopping:{title:'Hướng dẫn mua hàng',content:'<span class="text-block">Chọn danh mục hoặc nhập từ khóa để tìm sản phẩm. Nhấn vào ảnh để xem chi tiết và dùng nút “Thêm vào giỏ” để chọn món.</span><span class="text-block">Trong giỏ hàng, ba mẹ có thể tăng, giảm số lượng hoặc xóa sản phẩm. Giỏ hàng được lưu trên trình duyệt đang sử dụng.</span><span class="text-block">Sang trang Thanh toán, nhập thông tin và chọn MB Bank để tạo QR đúng tổng tiền. Sau khi kiểm tra người nhận và xác nhận trong ứng dụng ngân hàng, ba mẹ gửi mã đơn cho shop qua Zalo. Kiểm tra trạng thái shop tiếp nhận trên biên lai; nếu chưa gửi tự động, ba mẹ sao chép đơn và gửi qua Zalo.</span>'},
  shipping:{title:'Giao hàng & thanh toán',content:'<span class="text-block">Xem phí và điều kiện giao hàng trong trang Thanh toán. Tạo QR chưa có nghĩa đã chuyển tiền; shop đối chiếu giao dịch trước khi xác nhận.</span>'},
  returns:{title:'Đổi trả sản phẩm',content:'<span class="text-block">Shop đang cập nhật điều kiện đổi trả và hoàn tiền. Vui lòng liên hệ trước khi mua.</span>'},
  privacy:{title:'Thông tin & quyền riêng tư',content:'<span class="text-block">Giỏ hàng, yêu thích và biên lai gần đây lưu trên thiết bị. Tài khoản và đơn hàng được lưu trên máy chủ khi sử dụng địa chỉ website đang chạy. Liên hệ shop để được hỗ trợ về thông tin cá nhân.</span>'}
};

document.addEventListener('click',event=>{
  const target=event.target.closest('button,a');if(!target)return;
  if(target.dataset.category){event.preventDefault();setCategory(target.dataset.category);}
  if(target.dataset.add)addToCart(Number(target.dataset.add));
  if(target.dataset.detail)showDetail(Number(target.dataset.detail));
  if(target.dataset.favorite){const id=Number(target.dataset.favorite);favorites.has(id)?favorites.delete(id):favorites.add(id);persist();document.querySelectorAll(`[data-favorite="${id}"]`).forEach(button=>button.setAttribute('aria-pressed',String(favorites.has(id))));if(state.onlyFavorites)renderProducts();toast(favorites.has(id)?'Đã lưu sản phẩm yêu thích ♡':'Đã bỏ khỏi sản phẩm yêu thích.');}
  if(target.dataset.close)document.getElementById(target.dataset.close).close();
  if(target.hasAttribute('data-cart-shop')){$('#cart-dialog').close();$('#products').scrollIntoView({behavior:'smooth'});}
  if(target.dataset.qty){const id=Number(target.dataset.qty),item=cart.find(item=>item.id===id),product=products.find(p=>p.id===id);if(item){const delta=Number(target.dataset.delta);if(delta>0&&shopPlatform.online&&(!canBuyProduct(product)||item.qty>=maxCartQuantity(product))){toast('Không thể tăng thêm: sản phẩm chưa mở bán hoặc vượt tồn kho.');return;}item.qty=Math.min(99,item.qty+delta);cart=cart.filter(item=>item.qty>0);persist();renderCart();}}
  if(target.dataset.remove){cart=cart.filter(item=>item.id!==Number(target.dataset.remove));persist();renderCart();}
  if(target.dataset.copy){const s=getShopSettings();try{localStorage.setItem('maybe-promo',JSON.stringify(s.promoCode));}catch{}navigator.clipboard?.writeText(s.promoCode).catch(()=>{});target.textContent='Đã lưu ✓';renderCart();toast('Đã lưu '+s.promoCode+' · Giảm '+money(s.promoDiscount)+' cho đơn từ '+money(s.promoMinimum)+'.');}
  if(target.hasAttribute('data-clear-search')){state.search='';$('#search-input').value='';renderProducts();}
  if(target.dataset.article){const article=articles[target.dataset.article];showInfo(article.title,article.content);}
  if(target.dataset.policy){const policy=policies[target.dataset.policy];showInfo(policy.title,policy.content);}
  if(target.hasAttribute('data-checkout')){event.preventDefault();navigateShop('#checkout');}
});

$('#search-form').addEventListener('submit',event=>{event.preventDefault();navigateSearch($('#search-input').value.trim());});
$('#search-input').addEventListener('input',event=>{state.search=event.target.value.trim();renderProducts();});
$('#filters').addEventListener('change',event=>{if(event.target.name==='category'){setCategory(event.target.value);return;}if(event.target.name==='price')state.price=event.target.value;if(event.target.name==='brand')state.brands=[...document.querySelectorAll('input[name="brand"]:checked')].map(input=>input.value);if(event.target.name==='line')state.lines=[...document.querySelectorAll('input[name="line"]:checked')].map(input=>input.value);renderProducts();});
$('#sort-select').addEventListener('change',event=>{state.sort=event.target.value;renderProducts();});
$('#reset-filters').addEventListener('click',resetFilters);
$('#empty-reset').addEventListener('click',()=>{if(state.onlyFavorites)navigateCategory('all');else resetFilters();});
$('#filter-toggle').addEventListener('click',()=>{const open=$('#filters').classList.toggle('is-open');$('#filter-toggle').setAttribute('aria-expanded',String(open));});
$('#open-cart').addEventListener('click',()=>{$('#cart-dialog').showModal();});
document.querySelectorAll('dialog').forEach(dialog=>dialog.addEventListener('click',event=>{if(event.target===dialog){const bounds=dialog.getBoundingClientRect();if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)dialog.close();}}));
$('#back-top').addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));
window.addEventListener('scroll',()=>$('#back-top').classList.toggle('visible',window.scrollY>650),{passive:true});
$('#year').textContent=new Date().getFullYear();
window.addEventListener('DOMContentLoaded',()=>{renderFlash();renderProducts();renderCart();});
