/* Điều hướng danh mục và trang sản phẩm trong cùng website HTML. */
'use strict';

const catalogCategories = {
  all: {name: 'Tất cả sản phẩm', note: 'Những điều bé cần, TH luxsury có.', image: 'diaper-pink.png', theme: 'rose'},
  diaper: {name: 'Bỉm & tã cho bé', note: 'Một chiếc bỉm vừa vặn, thêm nhiều giờ vui chơi.', image: 'diaper-green.png', theme: 'sage'},
  pants: {name: 'Bỉm tã quần', note: 'Thoải mái theo từng bước chân bé nhỏ.', image: 'diaper-pink.png', theme: 'rose'},
  tape: {name: 'Bỉm tã dán', note: 'Chăm chút cho những ngày đầu đời của bé.', image: 'diaper-green.png', theme: 'sage'},
  tissue: {name: 'Giấy & khăn ướt', note: 'Sạch dịu, mềm êm trong những chạm hằng ngày.', image: 'tissue.png', theme: 'peach'},
  paper: {name: 'Khăn giấy mềm', note: 'Nâng niu từ những điều giản dị nhất.', image: 'tissue.png', theme: 'peach'},
  wipes: {name: 'Khăn ướt cho bé', note: 'Một gói nhỏ, sẵn sàng cho những chuyến đi.', image: 'wipes.png', theme: 'lilac'},
  combo: {name: 'Combo tiết kiệm', note: 'Chuẩn bị đầy đủ cho bé, tiết kiệm hơn cho ba mẹ.', image: 'diaper-pink.png', theme: 'rose'}
};

const homepageSections = [...document.querySelectorAll('.home-section,.hero-layout,.benefits,.categories,.flash-section,.coupon-grid,.care-banner,.journal')];
homepageSections.forEach(section => section.classList.add('home-section'));
const catalogHeading = $('#products-title');
catalogHeading.firstChild.textContent = 'Giấy & bỉm cho bé yêu ';
const originalHeading = 'Giấy & bỉm cho bé yêu ';
let pendingSearch = null;

function navigateSearch(value) {
  pendingSearch = value;
  navigateShop('#category/all');
}

function navigateShop(hash) {
  document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
  if(/^https?:$/.test(location.protocol)){history.pushState(null,'',routeUrl(hash));applyShopRoute();}
  else if (location.hash === hash) applyShopRoute();
  else location.hash = hash;
}

function navigateCategory(category) {
  if (!catalogCategories[category]) category = 'all';
  navigateShop('#category/' + category);
}

function navigateProduct(id) {
  if (!products.some(product => product.id === id)) return;
  navigateShop('#product/' + id);
}

function getRouteCategory() {
  const category = routeHash().split('/')[1];
  return routeHash().startsWith('#category/') && catalogCategories[category] ? category : 'all';
}

function getRouteCollection() {
  const match = routeHash().match(/^#collection\/([a-z0-9-]+)$/);
  return match && getCatalogCollection(match[1]) ? match[1] : null;
}

function renderCollectionIntro(collection) {
  const count = products.filter(collection.matches).length;
  $('#category-intro').innerHTML = `<div class="category-intro-copy"><a class="text-link collection-back-link" href="#collections">← Tất cả bộ sưu tập</a><span class="eyebrow">BỘ SƯU TẬP TH LUXSURY · ${count} LỰA CHỌN</span><h1 class="heading-1 category-page-title">${collection.name}</h1><span class="text-block category-page-note">${collection.note}</span><div class="category-quick-links"><a class="category-chip" href="#collections">Xem các bộ sưu tập</a><a class="category-chip" href="#category/all">Toàn bộ ${products.length} sản phẩm & combo</a></div></div><img class="category-intro-image" src="images/${collection.image}" alt="${collection.name}">`;
  $('#category-intro').className = 'category-intro category-theme-' + collection.theme;
  $('#breadcrumb-current').innerHTML = `<a class="breadcrumb-category" href="#collections">Bộ sưu tập</a><span class="breadcrumb-separator">›</span><span>${collection.name}</span>`;
  updateCatalogHeading(collection.name);
  document.title = collection.name + ' | TH luxsury';
}

function updateCatalogHeading(title) {
  catalogHeading.firstChild.textContent = title + ' ';
}

function renderCategoryIntro(category, saved = false) {
  const info = saved ? {name: 'Sản phẩm yêu thích', note: 'Những món ba mẹ đã lưu lại cho bé yêu.', theme: 'rose', image: 'diaper-pink.png'} : catalogCategories[category];
  $('#category-intro').innerHTML = `
    <div class="category-intro-copy">
      <span class="eyebrow">GÓC MUA SẮM CỦA BA MẸ</span>
      <h1 class="heading-1 category-page-title">${info.name}</h1>
      <span class="text-block category-page-note">${info.note}</span>
      <div class="category-quick-links">${['all','pants','tape','paper','wipes','combo'].map(key => `<a class="category-chip ${!saved && category === key ? 'is-selected' : ''}" href="#category/${key}" data-category="${key}" ${!saved && category === key ? 'aria-current="page"' : ''}>${catalogCategories[key].name}</a>`).join('')}</div>
    </div>
    <img class="category-intro-image" src="images/${info.image}" alt="${info.name}">`;
  $('#category-intro').className = 'category-intro category-theme-' + info.theme;
  $('#breadcrumb-current').textContent = info.name;
  updateCatalogHeading(info.name);
  document.title = info.name + ' | TH luxsury';
}

function setShopView(view) {
  document.body.dataset.view = view;
  $('#product-page').hidden = view !== 'product';
  $('#category-intro').hidden = view !== 'catalog';
  $('#products').hidden = !['home', 'catalog'].includes(view);
  $('#checkout-page').hidden = view !== 'checkout';
  $('#receipt-page').hidden = view !== 'receipt';
  $('#orders-page').hidden = view !== 'orders';
  $('#collections').hidden = !['home', 'collections'].includes(view);
  $('#offers-page').hidden = view !== 'offers';
  $('#parents-page').hidden = view !== 'parents';
  $('#guide-page').hidden = view !== 'guide';
  homepageSections.forEach(section => section.hidden = view !== 'home');
  $('#category-menu').hidden = true;
  $('#category-menu-toggle').setAttribute('aria-expanded', 'false');
}

function updateShopNavigation(category = state.category) {
  const view=document.body.dataset.view;
  const section=view==='home'?'home':view==='offers'?'offers':['parents','guide'].includes(view)?'journal':view==='orders'?'orders':view==='collections'||getRouteCollection()?'collections':['catalog','product'].includes(view)?(['diaper','pants','tape'].includes(category)?'diaper':['tissue','paper','wipes'].includes(category)?'tissue':'collections'):'';
  document.querySelectorAll('.nav-inner > a').forEach(link => {
    const active=Boolean(section&&link.dataset.navSection===section);
    link.classList.toggle('active',active);
    if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
  });
  if(typeof updateShopMetadata==='function')updateShopMetadata();
  if(typeof decorateShopLinks==='function')decorateShopLinks();
}

function applyShopRoute() {
  const hash = routeHash();
  if(hash==='#offers'||hash==='#journal'||hash.startsWith('#article/')){
    if(hash==='#offers'){setShopView('offers');renderOffersPage();}
    else if(hash==='#journal'){setShopView('parents');renderParentsPage();}
    else{setShopView('guide');renderGuidePage(hash.split('/')[1]);}
    updateShopNavigation();window.scrollTo({top:0,behavior:'instant'});return;
  }
  if (hash === '#collections') {
    setShopView('collections');
    renderCollections();
    $('#breadcrumb-current').textContent = 'Bộ sưu tập';
    document.title = 'Bộ sưu tập | TH luxsury';
    updateShopNavigation();
    window.scrollTo({top:0, behavior:'instant'});
    return;
  }
  if (hash === '#checkout' || hash === '#orders' || hash.startsWith('#receipt/')) {
    document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
    if (hash === '#checkout') { setShopView('checkout'); renderCheckout(); }
    else if (hash === '#orders') { setShopView('orders'); renderOrders(); }
    else { setShopView('receipt'); renderReceipt(hash.slice(9).split('?')[0]); }
    updateShopNavigation();
    window.scrollTo({top: 0, behavior: 'instant'});
    return;
  }
  const categoryRoute = hash.match(/^#category\/([a-z]+)$/);
  const productRoute = hash.match(/^#product\/(\d+)$/);
  if (productRoute) {
    const product = products.find(item => item.id === Number(productRoute[1]));
    if (product) {
      setShopView('product');
      renderProductPage(product);
      updateShopNavigation(product.category);
      window.scrollTo({top: 0, behavior: 'instant'});
      return;
    }
  }
  const category = categoryRoute && catalogCategories[categoryRoute[1]] ? categoryRoute[1] : null;
  const collection = getCatalogCollection(getRouteCollection());
  if (category || hash === '#favorites' || collection) {
    setShopView('catalog');
    resetFilters();
    state.onlyFavorites = hash === '#favorites';
    state.category = category || 'all';
    document.querySelectorAll('input[name="category"]').forEach(input => input.checked = input.value === state.category);
    if (collection) renderCollectionIntro(collection);
    else renderCategoryIntro(state.category, state.onlyFavorites);
    if (pendingSearch !== null) {
      state.search = pendingSearch;
      $('#search-input').value = pendingSearch;
      pendingSearch = null;
    }
    renderProducts();
    window.scrollTo({top: 0, behavior: 'instant'});
  } else {
    setShopView('home');
    state.onlyFavorites = false;
    resetFilters();
    updateCatalogHeading(originalHeading.trim());
    $('#breadcrumb-current').textContent = 'Giấy & bỉm cho bé';
    document.title = 'TH luxsury — Mềm như mây, yêu thương mỗi ngày';
    const anchor = hash.slice(1);
    const target = anchor && document.getElementById(anchor);
    if (target) requestAnimationFrame(() => target.scrollIntoView({behavior: 'smooth'}));
  }
  updateShopNavigation();
}

function renderProductPage(product) {
  const related = products.filter(item => item.id !== product.id && (item.category === product.category || item.quantity === product.quantity)).slice(0, 4);
  $('#breadcrumb-current').innerHTML = `<a class="breadcrumb-category" href="#category/${product.category}">${catalogCategories[product.category].name}</a><span class="breadcrumb-separator">›</span><span class="breadcrumb-product">${product.name}</span>`;
  document.title = product.name + ' | TH luxsury';
  $('#product-page').innerHTML = `
    <a class="product-back text-link" href="#category/${product.category}">← Xem ${catalogCategories[product.category].name.toLowerCase()}</a>
    <div class="product-detail-grid">
      <div class="product-gallery"><span class="detail-discount">${product.quantity>1?"Combo mua nhiều":"Quy cách sản phẩm"}</span><img class="product-main-image" src="images/${product.image}" alt="${product.name}"><span class="gallery-caption">${product.source ? 'Ảnh tham khảo từ website chính thức của ' + product.brand : 'Ảnh sản phẩm được thiết kế riêng cho TH luxsury'}</span></div>
      <div class="product-detail-copy">
        <span class="eyebrow">${(product.brand || 'Mây Bé').toUpperCase()} · ${product.line.toUpperCase()}</span>
        <h1 class="heading-1 product-page-heading" id="product-page-title">${product.name}</h1>
        <div class="detail-rating"><span class="detail-stock">${product.priceConfirmed?(product.stock>0?'Còn hàng':'Hết hàng'):'Shop đang chốt giá và tồn kho'}</span></div>
        <div class="detail-price-panel"><div class="price-row"><span class="price detail-price">${money(product.price)}</span></div><span class="detail-saving">${product.priceConfirmed?'Giá bán cho mỗi '+escapeHtml(product.unit):'Giá tham khảo · Sản phẩm chưa mở bán'}</span></div>
        <span class="text-block detail-description">${product.description}</span>
        <span class="detail-option-label">Quy cách sản phẩm</span><div class="detail-options">${product.tags.map(tag => `<span class="detail-option">${tag}</span>`).join('')}<span class="detail-option">${product.unit}</span></div>
        <label class="detail-option-label" for="detail-quantity">Số lượng</label><div class="detail-quantity"><button type="button" data-detail-qty="-1" aria-label="Giảm số lượng">−</button><input class="quantity-input" id="detail-quantity" type="number" value="1" min="1" max="99" inputmode="numeric" aria-label="Số lượng mua"><button type="button" data-detail-qty="1" aria-label="Tăng số lượng">+</button></div>
        <div class="detail-actions"><button class="button button-primary" data-detail-add="${product.id}" ${shopPlatform.online&&!canBuyProduct(product)?"disabled":""}><svg class="icon"><use href="#i-bag"/></svg> Thêm vào giỏ</button><button class="button button-outline" data-buy-now="${product.id}" ${shopPlatform.online&&!canBuyProduct(product)?"disabled":""}>Mua ngay →</button><button class="favorite-button detail-favorite" data-favorite="${product.id}" aria-label="Yêu thích sản phẩm" aria-pressed="${favorites.has(product.id)}"><svg class="icon"><use href="#i-heart"/></svg></button></div>
        <div class="detail-perks"><span><svg class="icon"><use href="#i-truck"/></svg> Freeship từ ${money(getShopSettings().freeShippingFrom)}</span><span><svg class="icon"><use href="#i-return"/></svg> Đổi trả theo chính sách</span></div>
        <span class="text-block detail-demo-note">${product.priceConfirmed?"Giá do cửa hàng cập nhật.":"Giá tham khảo, chưa mở bán."} ${product.source ? `<a class="manufacturer-source" href="${product.source}" target="_blank" rel="noopener noreferrer">Thông tin từ ${product.brand} ↗</a>` : 'Vui lòng đối chiếu thông tin nhãn hàng và nguồn gốc với shop trước khi mua.'}</span>
      </div>
    </div>
    <div class="product-information"><div class="product-info-tabs" role="tablist" aria-label="Thông tin sản phẩm"><button class="product-info-tab is-active" id="description-tab" role="tab" aria-selected="true" aria-controls="product-description-panel" data-product-tab="description">Mô tả sản phẩm</button><button class="product-info-tab" id="specs-tab" role="tab" aria-selected="false" aria-controls="product-specs-panel" data-product-tab="specs" tabindex="-1">Thông tin chi tiết</button><button class="product-info-tab" id="shipping-tab" role="tab" aria-selected="false" aria-controls="product-shipping-panel" data-product-tab="shipping" tabindex="-1">Giao hàng & đổi trả</button></div>
      <div class="product-info-panel" id="product-description-panel" role="tabpanel" aria-labelledby="description-tab"><h2 class="heading-2 product-info-title">Lựa chọn cho nhu cầu hằng ngày</h2><span class="text-block">${product.description}</span><span class="text-block">Dòng ${product.line} của ${product.brand || 'Mây Bé'}. Giữ sản phẩm ở nơi khô thoáng và xem kỹ hướng dẫn trên bao bì trước khi dùng.</span></div>
      <div class="product-info-panel" id="product-specs-panel" role="tabpanel" aria-labelledby="specs-tab" hidden><dl class="spec-list"><div><dt>Thương hiệu</dt><dd>${product.brand || 'Mây Bé · Cần đối chiếu với shop'}</dd></div><div><dt>Dòng sản phẩm</dt><dd>${product.line}</dd></div><div><dt>Nơi sản xuất</dt><dd>Đối chiếu nhãn xuất xứ trên bao bì từng sản phẩm; liên hệ shop để xem thông tin nguồn hàng.</dd></div><div><dt>Danh mục</dt><dd>${catalogCategories[product.category].name}</dd></div><div><dt>Quy cách</dt><dd>${product.tags.join(' · ')} · ${product.unit}</dd></div><div><dt>Mã sản phẩm</dt><dd>MB-${String(product.id).padStart(4,'0')}</dd></div></dl></div>
      <div class="product-info-panel" id="product-shipping-panel" role="tabpanel" aria-labelledby="shipping-tab" hidden>${policies.shipping.content}${policies.returns.content}</div>
    </div>
    <section class="section related-products"><div class="section-heading"><div><span class="eyebrow">BA MẸ CÓ THỂ SẼ THÍCH</span><h2 class="heading-2">Thêm lựa chọn cho bé yêu</h2></div><a class="text-link" href="#category/all">Xem tất cả →</a></div><div class="flash-grid">${related.map(item => productCard(item)).join('')}</div></section>`;
}

function detailQuantity() {
  const input = $('#detail-quantity');
  const quantity = Number(input.value);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
    input.setCustomValidity('Ba mẹ chọn số lượng từ 1 đến 99 nhé.');
    input.reportValidity();
    return null;
  }
  input.setCustomValidity('');
  return quantity;
}

function addProductQuantity(id, quantity) {
  const product=products.find(p=>p.id===id);
  if(!canBuyProduct(product)){toast('Sản phẩm chưa mở bán hoặc đã hết hàng.');return false;}
  const item = cart.find(item => item.id === id);
  if ((item?.qty || 0) + quantity > maxCartQuantity(product)) {
    toast('Số lượng vượt giới hạn hoặc tồn kho hiện tại.');
    return false;
  }
  if (item) item.qty += quantity;
  else cart.push({id, qty: quantity});
  persist();
  renderCart();
  return true;
}

// Menu danh mục dùng các liên kết có thể mở trực tiếp hoặc mở bằng tab mới.
const categoryToggle = $('.nav-category');
categoryToggle.id = 'category-menu-toggle';
categoryToggle.setAttribute('aria-expanded', 'false');
categoryToggle.setAttribute('aria-controls', 'category-menu');
const categoryMenu = document.createElement('div');
categoryMenu.className = 'category-menu';
categoryMenu.id = 'category-menu';
categoryMenu.hidden = true;
categoryMenu.innerHTML = '<a class="category-menu-link" href="#collections"><svg class="icon"><use href="#i-bag"/></svg><span class="category-menu-name">Tất cả bộ sưu tập</span><span class="category-menu-arrow">→</span></a>' + Object.entries(catalogCategories).filter(([key]) => !['diaper','tissue'].includes(key)).map(([key, info]) => `<a class="category-menu-link" href="#category/${key}" data-category="${key}"><img class="category-menu-image" src="images/${info.image}" alt=""><span class="category-menu-name">${info.name}</span><span class="category-menu-arrow">→</span></a>`).join('') + '<a class="category-menu-link" href="#favorites"><svg class="icon"><use href="#i-heart"/></svg><span class="category-menu-name">Sản phẩm yêu thích</span><span class="category-menu-arrow">→</span></a>';
$('.navigation').append(categoryMenu);
categoryToggle.addEventListener('click', event => {
  event.preventDefault();
  categoryMenu.hidden = !categoryMenu.hidden;
  categoryToggle.setAttribute('aria-expanded', String(!categoryMenu.hidden));
});
document.querySelectorAll('[data-category]').forEach(link => {
  if (link.tagName === 'A') link.href = '#category/' + link.dataset.category;
});
document.addEventListener('click', event => {
  if (!event.target.closest('.category-menu,#category-menu-toggle')) {
    categoryMenu.hidden = true;
    categoryToggle.setAttribute('aria-expanded', 'false');
  }
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.detailQty) {
    const input = $('#detail-quantity');
    input.value = Math.min(99, Math.max(1, (Number(input.value) || 1) + Number(button.dataset.detailQty)));
    input.setCustomValidity('');
  }
  if (button.dataset.detailAdd || button.dataset.buyNow) {
    const quantity = detailQuantity();
    if (quantity && addProductQuantity(Number(button.dataset.detailAdd || button.dataset.buyNow), quantity)) {
      if (button.dataset.buyNow) navigateShop('#checkout');
      else toast('Đã thêm ' + quantity + ' sản phẩm vào giỏ ♡');
    }
  }
  if (button.dataset.productTab) {
    document.querySelectorAll('.product-info-tab').forEach(tab => {
      const selected = tab === button;
      tab.classList.toggle('is-active', selected);
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    document.querySelectorAll('.product-info-panel').forEach(panel => panel.hidden = panel.id !== 'product-' + button.dataset.productTab + '-panel');
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    if (!categoryMenu.hidden) categoryToggle.focus();
    categoryMenu.hidden = true;
    categoryToggle.setAttribute('aria-expanded', 'false');
  }
  if (event.target.matches('.product-info-tab') && ['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) {
    event.preventDefault();
    const tabs = [...document.querySelectorAll('.product-info-tab')];
    const current = tabs.indexOf(event.target);
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    tabs[index].click();
    tabs[index].focus();
  }
});
window.addEventListener('hashchange', applyShopRoute);
window.addEventListener('popstate', applyShopRoute);
const brandFilters = document.createElement('fieldset');
brandFilters.className = 'brand-filters';
brandFilters.innerHTML = '<legend>Thương hiệu</legend>' + [...new Set(products.map(product => product.brand || 'Mây Bé'))].map(brand => `<label class="brand-filter-label"><input type="checkbox" name="brand" value="${brand}"><span>${brand}</span></label>`).join('');
$('#filters').insertBefore(brandFilters, $('.filter-help'));
renderCollections();
applyShopRoute();
