/* Danh mục cố định trong dự án, không có thời gian hết hạn.
 * Combo bổ sung dùng sản phẩm, ảnh và quy cách từ danh mục hiện có.
 * Giá combo là giá minh họa, không phải báo giá của nhà sản xuất.
 */
'use strict';

const collectionBundles = additionalProducts.flatMap(product => [2, 3].map(quantity => {
  const pack = product.unit.replace(/^1\s+/, '');
  return {
    ...product,
    id: 1000 + product.id * 10 + quantity,
    baseProductId: product.id,
    name: `Combo ${quantity} ${pack} · ${product.name}`,
    price: Math.max(1000, Math.round(product.price * quantity * (quantity === 2 ? .95 : .92) / 1000) * 1000),
    oldPrice: product.price * quantity,
    unit: `combo ${quantity} ${pack}`,
    tags: [...product.tags, `${quantity} ${pack} / combo`],
    quantity,
    popularity: product.popularity - quantity,
    description: `Combo do TH luxsury phối gồm ${quantity} ${pack} cùng loại: ${product.name}. Quy cách ghi trên ảnh và tên sản phẩm áp dụng cho một ${pack}; ảnh minh họa một đơn vị trong combo. Giá combo là giá minh họa của cửa hàng. Ba mẹ kiểm tra bao bì và số lượng khi nhận hàng.`
  };
}));

const catalogCollections = [
  {id:'all', name:'Toàn bộ sản phẩm', note:'Khám phá đầy đủ giấy, bỉm và các combo.', image:'diaper-pink.png', theme:'rose', matches:()=>true},
  {id:'diapers', name:'Bỉm & tã mỗi ngày', note:'Tã quần, tã dán và các lựa chọn mua nhiều.', image:'diaper-green.png', theme:'sage', matches:p=>['pants','tape'].includes(p.category)},
  {id:'pants', name:'Bỉm tã quần', note:'Chọn dòng sản phẩm và kích cỡ của bé.', image:'catalog/bobby-4.png', theme:'lilac', matches:p=>p.category==='pants'},
  {id:'tape', name:'Bỉm tã dán', note:'Đai dán tiện điều chỉnh khi thay tã.', image:'catalog/bobby-8.png', theme:'sage', matches:p=>p.category==='tape'},
  {id:'newborn', name:'Đồ dùng bé sơ sinh', note:'Các sản phẩm có quy cách NB / Newborn.', image:'catalog/bobby-1.png', theme:'peach', matches:p=>p.tags.some(tag=>/^NB\b/i.test(tag))||/newborn/i.test(p.name)},
  {id:'size-s', name:'Bỉm size S', note:'Đối chiếu cân nặng trên từng bao bì.', image:'diaper-green.png', theme:'sage', matches:p=>['pants','tape'].includes(p.category)&&p.tags.some(tag=>/^S\b/.test(tag))},
  {id:'size-m', name:'Bỉm size M', note:'Nhiều dòng tã quần và tã dán để lựa chọn.', image:'catalog/bobby-2.png', theme:'rose', matches:p=>['pants','tape'].includes(p.category)&&p.tags.some(tag=>/^M\b/.test(tag))},
  {id:'size-l', name:'Bỉm size L', note:'Chọn quy cách phù hợp theo từng nhãn hàng.', image:'catalog/bobby-7.png', theme:'lilac', matches:p=>['pants','tape'].includes(p.category)&&p.tags.some(tag=>/^L\b/.test(tag))},
  {id:'paper', name:'Giấy mềm gia đình', note:'Giấy hộp, giấy ăn và giấy đa năng.', image:'tissue.png', theme:'peach', matches:p=>p.category==='paper'},
  {id:'wipes', name:'Khăn ướt cho bé', note:'Gói lẻ và combo dùng hằng ngày.', image:'wipes.png', theme:'lilac', matches:p=>p.category==='wipes'},
  {id:'pocket', name:'Giấy bỏ túi & đi chơi', note:'Giấy lụa bỏ túi và khăn ướt tiện mang theo.', image:'catalog/pulppy-1.png', theme:'sage', matches:p=>p.category==='wipes'||p.line==='Lụa bỏ túi'},
  {id:'bobby', name:'Góc sản phẩm Bobby', note:'Tã quần, tã dán và khăn ướt Bobby.', image:'catalog/bobby-3.png', theme:'peach', matches:p=>p.brand==='Bobby'},
  {id:'pulppy', name:'Góc giấy Pulppy', note:'Những lựa chọn giấy cho cả gia đình.', image:'catalog/pulppy-2.png', theme:'rose', matches:p=>p.brand==='Pulppy'},
  {id:'may-be', name:'Bộ Mây Bé mềm êm', note:'Air Soft, Natural, Cotton Soft và Pure Water.', image:'diaper-pink.png', theme:'rose', matches:p=>!p.brand||p.brand==='Mây Bé'},
  {id:'under-100k', name:'Lựa chọn dưới 100K', note:'Dễ mua thêm cho nhu cầu mỗi ngày.', image:'catalog/pulppy-5.png', theme:'peach', matches:p=>p.price<100000},
  {id:'from-100-to-300k', name:'Mua sắm từ 100–300K', note:'Thêm lựa chọn theo ngân sách của ba mẹ.', image:'catalog/bobby-13.png', theme:'lilac', matches:p=>p.price>=100000&&p.price<=300000},
  {id:'combo-two', name:'Combo 2 tiện lợi', note:'Hai đơn vị cùng loại trong mỗi combo.', image:'catalog/bobby-5.png', theme:'sage', matches:p=>p.quantity===2},
  {id:'combo-three', name:'Combo 3 cho gia đình', note:'Chuẩn bị nhiều hơn cho nhu cầu sử dụng.', image:'catalog/pulppy-3.png', theme:'peach', matches:p=>p.quantity===3}
];

function getCatalogCollection(id) {
  return catalogCollections.find(collection => collection.id === id) || null;
}

function renderCollections() {
  const grid = document.querySelector('#collections-grid');
  if (!grid) return;
  grid.innerHTML = catalogCollections.map(collection => {
    const count = products.filter(collection.matches).length;
    return `<a class="collection-card collection-theme-${collection.theme}" href="#collection/${collection.id}"><span class="collection-card-visual"><span class="collection-card-count">${count} lựa chọn</span><img class="collection-card-image" src="images/${collection.image}" alt="" loading="lazy" width="260" height="200"></span><div class="collection-card-body"><h3 class="heading-3 collection-card-title">${collection.name}</h3><span class="collection-card-note">${collection.note}</span><span class="collection-card-action">Xem bộ sưu tập <span>↗</span></span></div></a>`;
  }).join('');
  document.querySelector('#collections-stats').innerHTML = `<span><span class="collections-stat-number">${catalogCollections.length}</span> bộ sưu tập</span><span><span class="collections-stat-number">${products.length}</span> sản phẩm & combo</span><a href="#category/all">Xem toàn bộ danh mục →</a>`;
  document.querySelector('.collections-all-link').textContent = 'Xem tất cả ' + products.length + ' lựa chọn →';
}
