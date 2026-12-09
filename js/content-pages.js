/* Trang ưu đãi, cẩm nang và minh họa đơn hàng. */
'use strict';
const parentGuides=[
  {id:'chon-bim',key:'diaper',category:'CHỌN BỈM CHO BÉ',title:'Chọn bỉm vừa vặn, cho bé thoải mái cả ngày',summary:'Đối chiếu cân nặng trên bao bì, quan sát phần eo và đùi để tìm chiếc bỉm phù hợp.',image:'diaper-green.png',theme:'sage',reading:'3 phút đọc'},
  {id:'chon-khan-giay',key:'tissue',category:'GIẤY & KHĂN CHO BÉ',title:'Một tờ giấy mềm, một chút nâng niu',summary:'Những điều cần lưu ý về chất giấy, thông tin nguồn gốc và cách bảo quản hằng ngày.',image:'tissue.png',theme:'peach',reading:'2 phút đọc'},
  {id:'tui-do-di-choi',key:'bag',category:'ĐI CHƠI CÙNG BÉ',title:'Túi đồ nhỏ, chuyến đi vui',summary:'Chuẩn bị bỉm, khăn giấy và những món đồ cần thiết để chuyến đi cùng bé nhẹ nhàng hơn.',image:'wipes.png',theme:'lilac',reading:'3 phút đọc'}
];
const guideUrl=guide=>'bai-viet.html?bai='+encodeURIComponent(guide.id);
function guideCard(guide){
  return `<article class="guide-card"><a class="guide-card-image content-theme-${guide.theme}" href="${guideUrl(guide)}" aria-label="Đọc ${escapeHtml(guide.title)}"><img src="images/${guide.image}" alt="${escapeHtml(guide.title)}" loading="lazy" width="400" height="340"><span class="guide-image-label">${guide.category}</span></a><div class="guide-card-copy"><span class="content-reading">CẨM NANG TH LUXSURY · ${guide.reading}</span><h2 class="heading-3 guide-card-title"><a href="${guideUrl(guide)}">${escapeHtml(guide.title)}</a></h2><span class="text-block">${escapeHtml(guide.summary)}</span><a class="text-link" href="${guideUrl(guide)}">Đọc bài viết ↗</a></div></article>`;
}
function renderParentsPage(){
  $('#breadcrumb-current').textContent='Góc của ba mẹ';
  document.title='Góc của ba mẹ | '+getShopSettings().name;
  $('#parents-page').innerHTML=`<div class="content-hero content-theme-peach"><div class="content-hero-copy"><span class="eyebrow">NHỮNG ĐIỀU NHỎ, ĐỒNG HÀNH CÙNG BA MẸ</span><h1 class="heading-1 content-page-title" id="parents-title">Chăm bé nhẹ nhàng.<br>Yêu thương mỗi ngày.</h1><span class="text-block content-lead">Một góc nhỏ để ba mẹ tham khảo cách chọn bỉm, dùng giấy mềm và chuẩn bị những chuyến đi cùng bé.</span><a class="button button-outline" href="#parent-guides" data-content-anchor>Khám phá các bài viết ↓</a></div><div class="content-hero-visual content-hero-photo"><img src="images/hero-baby.png" alt="Em bé vui vẻ bên những sản phẩm chăm sóc mềm mại" width="900" height="700" fetchpriority="high"><span class="content-photo-note">Thêm một chút hiểu, thêm nhiều yêu thương ♡</span></div></div><div class="content-section-heading" id="parent-guides"><div><span class="eyebrow">CẨM NANG CỦA SHOP</span><h2 class="heading-2">Đọc chậm một chút, hiểu thêm một điều.</h2></div><span class="content-reading">${parentGuides.length} bài viết có ảnh minh họa</span></div><div class="guide-grid">${parentGuides.map(guideCard).join('')}</div><div class="content-help-card"><div><span class="eyebrow">SHOP Ở ĐÂY ĐỂ LẮNG NGHE</span><h2 class="heading-2">Vẫn còn băn khoăn khi chọn sản phẩm?</h2><span class="text-block">Ba mẹ có thể xem danh mục hoặc nhắn trực tiếp cho TH luxsury.</span></div><div class="content-help-actions"><a class="button button-primary" href="bo-suu-tap.html">Xem các bộ sưu tập ↗</a><a class="button button-outline" href="https://zalo.me/${encodeURIComponent(getShopSettings().phone)}" target="_blank" rel="noopener noreferrer">Nhắn Zalo cho shop ↗</a></div></div>`;
}
function renderGuidePage(id){
  const guide=parentGuides.find(item=>item.id===id);
  if(!guide){
    $('#breadcrumb-current').textContent='Không tìm thấy bài viết';
    document.title='Không tìm thấy bài viết | '+getShopSettings().name;
    $('#guide-page').innerHTML='<div class="content-not-found"><img src="images/wipes.png" alt="Khăn ướt minh họa" width="240" height="240"><h1 class="heading-1" id="guide-title">Bài viết chưa có trong góc nhỏ này.</h1><a class="button button-primary" href="goc-ba-me.html">Xem các bài viết khác →</a></div>';
    return;
  }
  $('#breadcrumb-current').innerHTML=`<a href="goc-ba-me.html">Góc của ba mẹ</a><span class="breadcrumb-separator">›</span><span>${escapeHtml(guide.title)}</span>`;
  document.title=guide.title+' | '+getShopSettings().name;
  const related=parentGuides.filter(item=>item.id!==guide.id);
  const category=guide.key==='diaper'?'bim-ta.html':'giay-khan-uot.html';
  $('#guide-page').innerHTML=`<a class="text-link content-back-link" href="goc-ba-me.html">← Trở về Góc của ba mẹ</a><div class="content-hero guide-hero content-theme-${guide.theme}"><div class="content-hero-copy"><span class="eyebrow">${guide.category}</span><h1 class="heading-1 content-page-title" id="guide-title">${escapeHtml(guide.title)}</h1><span class="text-block content-lead">${escapeHtml(guide.summary)}</span><span class="content-reading">TH LUXSURY · ${guide.reading}</span></div><div class="content-hero-visual"><img src="images/${guide.image}" alt="${escapeHtml(guide.title)}" width="500" height="500" fetchpriority="high"></div></div><div class="guide-reading-layout"><article class="guide-reading-content">${articles[guide.key].content}<div class="guide-reading-footer"><span>TH luxsury ♡</span><a class="text-link" href="${category}">Xem sản phẩm liên quan ↗</a></div></article><aside class="guide-sidebar"><span class="eyebrow">MỘT CHÚT GỢI Ý CHO BÉ</span><img src="images/${guide.image}" alt="Sản phẩm minh họa cho bài viết" width="300" height="300" loading="lazy"><h2 class="heading-3">Chọn món phù hợp với bé yêu.</h2><span class="text-block">Xem ảnh, quy cách, giá và tình trạng từng sản phẩm trước khi chọn mua.</span><a class="button button-primary" href="${category}">Khám phá sản phẩm →</a></aside></div><div class="content-section-heading"><div><span class="eyebrow">ĐỌC THÊM CÙNG SHOP</span><h2 class="heading-2">Thêm một điều nhỏ cho ba mẹ.</h2></div></div><div class="guide-grid guide-grid-related">${related.map(guideCard).join('')}</div>`;
}
function renderOffersPage(){
  const s=getShopSettings();
  const selection=products.filter(product=>product.quantity>1||discount(product)>0);
  $('#breadcrumb-current').textContent='Ưu đãi hôm nay';
  document.title='Ưu đãi hôm nay | '+s.name;
  $('#offers-page').innerHTML=`<div class="content-hero content-theme-rose"><div class="content-hero-copy"><span class="eyebrow">GÓI GHÉM YÊU THƯƠNG, THÊM NHIỀU TIỆN LỢI</span><h1 class="heading-1 content-page-title" id="offers-title">Chọn đủ cho bé.<br>Nhẹ ví cho ba mẹ.</h1><span class="text-block content-lead">Khám phá các combo và mã ưu đãi của shop. Giá, quy cách và tình trạng mở bán hiển thị trên từng sản phẩm.</span><a class="button button-primary" href="#offer-products" data-content-anchor>Xem ${selection.length} lựa chọn ↓</a></div><div class="content-hero-visual offer-hero-visual"><img src="images/diaper-pink.png" alt="Bỉm tã quần minh họa cho combo chăm bé" width="400" height="400" fetchpriority="high"><img src="images/tissue.png" alt="Khăn giấy mềm minh họa cho bộ sản phẩm" width="300" height="300"></div></div><div class="offer-benefit-grid"><div class="offer-benefit-card"><span class="offer-benefit-label">MÃ ƯU ĐÃI CỦA SHOP</span><strong>Giảm ${money(s.promoDiscount)}</strong><span>Cho tiền hàng từ ${money(s.promoMinimum)}.</span><button class="button button-outline" type="button" data-copy="${escapeHtml(s.promoCode)}">${escapeHtml(s.promoCode)} · Lưu mã ↗</button></div><div class="offer-benefit-card"><span class="offer-benefit-label">GIAO HÀNG TIÊU CHUẨN</span><strong>Miễn phí giao hàng</strong><span>Cho tiền hàng từ ${money(s.freeShippingFrom)}, trước giảm giá.</span><a class="text-link" href="bo-suu-tap.html">Chọn thêm món bé cần ↗</a></div><div class="offer-benefit-card offer-benefit-illustrated"><img src="images/wipes.png" alt="Khăn ướt chăm bé" loading="lazy" width="180" height="180"><div><span class="offer-benefit-label">MUA NHIỀU, DÙNG CHỦ ĐỘNG</span><strong>Combo 2–3 gói</strong><span>Đối chiếu giá và quy cách trên từng lựa chọn.</span></div></div></div>${!canPlaceOrders()?'<span class="content-availability-note">Shop đang xác nhận giá và tồn kho trước khi mở nhận đơn. Ba mẹ vẫn xem được đầy đủ ảnh và quy cách của các combo bên dưới.</span>':''}<div class="content-section-heading" id="offer-products"><div><span class="eyebrow">NHỮNG BỘ SẢN PHẨM CHO BÉ</span><h2 class="heading-2">Thêm lựa chọn, thêm tiện lợi.</h2></div><span class="content-reading">${selection.length} sản phẩm & combo</span></div><div class="offers-product-grid">${selection.map(product=>productCard(product)).join('')}</div><a class="button button-outline content-all-products" href="bo-suu-tap.html">Xem toàn bộ ${products.length} lựa chọn của shop →</a>`;
}
function renderOrdersIllustration(){
  return '<div class="orders-illustration" aria-label="Ảnh minh họa bỉm và khăn giấy"><span class="orders-illustration-orbit"></span><img src="images/diaper-pink.png" alt="Bỉm mềm cho bé yêu" width="220" height="220"><img src="images/tissue.png" alt="Khăn giấy mềm cho gia đình" width="180" height="180"><span class="orders-illustration-heart">♡</span></div>';
}
function renderOrderItemImages(order){
  const images=order.items.map(item=>{
    const image=products.find(product=>product.id===item.id)?.image||item.image||'';
    if(!/^[a-zA-Z0-9][a-zA-Z0-9/_-]*\.(?:png|webp|jpe?g|svg)$/.test(image))return '';
    return `<img src="images/${image}" alt="${escapeHtml(item.name)}" width="76" height="76" loading="lazy">`;
  }).join('');
  return images?`<div class="order-preview-images">${images}</div>`:'';
}
document.addEventListener('click',event=>{
  const link=event.target.closest('[data-content-anchor]');
  if(link){event.preventDefault();const target=document.getElementById(link.getAttribute('href').split('#')[1]);target?.scrollIntoView({behavior:'smooth',block:'start'});}
});
