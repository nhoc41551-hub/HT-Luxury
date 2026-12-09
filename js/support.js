/* Trợ lý tư vấn dựa trên dữ liệu cửa hàng. Mô hình AI thật dùng endpoint máy chủ tùy chọn. */
'use strict';

const chatPanel = $('#support-chat');
const chatLog = $('#chat-messages');
const chatInput = $('#chat-input');
const chatHistory = [];
let chatSending = false;
let chatInitialized = false;
let lastChatProducts = [];
const chatNormalize = value => normalize(String(value).toLowerCase());
const contactLinks = () => [
  {label:'Nhắn Zalo cho shop ↗', url:'https://zalo.me/'+getShopSettings().phone},
  {label:'Gọi ' + getShopSettings().phone, url:'tel:'+getShopSettings().phone},
  {label:'Email ' + getShopSettings().email, url:'mailto:'+getShopSettings().email}
];

function scrollChatToEnd() {
  requestAnimationFrame(() => { chatLog.scrollTop = chatLog.scrollHeight; });
}

function appendChatMessage(role, text, details = {}) {
  const row = document.createElement('div');
  row.className = 'chat-message chat-message-' + role;
  const bubble = document.createElement('div');
  bubble.className = 'chat-bubble';
  const copy = document.createElement('span');
  copy.className = 'chat-message-text';
  copy.textContent = text;
  bubble.append(copy);
  if (details.products?.length) {
    const cards = document.createElement('div');
    cards.className = 'chat-product-list';
    details.products.forEach(product => {
      const card = document.createElement('div');
      card.className = 'chat-product-card';
      card.innerHTML = `<a class="chat-product-image" href="#product/${product.id}" data-chat-route="#product/${product.id}" aria-label="Xem ${escapeHtml(product.name)}"><img src="images/${product.image}" alt="${escapeHtml(product.name)}" loading="lazy"></a><div class="chat-product-copy"><a class="chat-product-name" href="#product/${product.id}" data-chat-route="#product/${product.id}">${escapeHtml(product.name)}</a><span class="chat-product-price">${money(product.price)} <span>· giá theo danh mục</span></span><div class="chat-product-actions"><a href="#product/${product.id}" data-chat-route="#product/${product.id}">Xem chi tiết</a><button type="button" data-add="${product.id}" aria-label="Thêm ${escapeHtml(product.name)} vào giỏ">+ Giỏ hàng</button></div></div>`;
      cards.append(card);
    });
    bubble.append(cards);
    lastChatProducts = details.products.map(product => product.id);
  }
  if (details.links?.length) {
    const links = document.createElement('div');
    links.className = 'chat-reply-links';
    details.links.forEach(item => {
      const link = document.createElement('a');
      link.textContent = item.label;
      link.href = item.url;
      if (item.url.startsWith('#')) link.dataset.chatRoute = item.url;
      if (/^https:\/\//.test(item.url)) { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
      links.append(link);
    });
    bubble.append(links);
  }
  row.append(bubble);
  chatLog.append(row);
  while (chatLog.children.length > 40) chatLog.firstElementChild.remove();
  chatHistory.push({role:role === 'user' ? 'user' : 'assistant', content:text});
  while (chatHistory.length > 12) chatHistory.shift();
  scrollChatToEnd();
}

function openSupportChat() {
  chatPanel.hidden = false;
  document.body.classList.add('support-chat-open');
  $('#chat-launcher').setAttribute('aria-expanded', 'true');
  if (!chatInitialized) {
    appendChatMessage('assistant', 'Chào ba mẹ! Mình là TH Assistant của TH luxsury. Mình có thể gợi ý bỉm, giấy, khăn ướt theo mức giá và hướng dẫn thanh toán, địa chỉ, nơi sản xuất hoặc liên hệ shop.\nBa mẹ đang tìm gì cho bé hôm nay?', {links:[{label:'Xem ' + products.length + ' sản phẩm', url:'#category/all'}, ...contactLinks().slice(0,1)]});
    chatInitialized = true;
  }
  chatInput.focus();
  scrollChatToEnd();
}

function closeSupportChat(restoreFocus = true) {
  chatPanel.hidden = true;
  document.body.classList.remove('support-chat-open');
  $('#chat-launcher').setAttribute('aria-expanded', 'false');
  if (restoreFocus) $('#chat-launcher').focus();
}

function parseChatBudget(query) {
  const match = query.match(/(\d[\d.,]*)\s*(trieu|tr|nghin|ngan|k|vnd|dong|d)\b/);
  if (match) {
    const amount = ['trieu','tr','k','nghin','ngan'].includes(match[2])
      ? Number(match[1].replace(',', '.'))
      : Number(match[1].replace(/[.,]/g, ''));
    const scale = ['trieu','tr'].includes(match[2]) ? 1000000 : ['k','nghin','ngan'].includes(match[2]) ? 1000 : 1;
    if (Number.isFinite(amount) && amount > 0) return {value:amount * scale, minimum:/\b(tren|tu)\b/.test(query)};
  }
  const plain = query.match(/(?:duoi|toi da|khong qua|tren)\s+(\d[\d.,]*)/);
  if (plain) {
    const amount = Number(plain[1].replace(/[.,]/g,''));
    if (amount >= 1000) return {value:amount, minimum:/\btren\b/.test(query)};
  }
  return null;
}

function sourceAnswer(query) {
  const brand = query.includes('bobby') ? 'Bobby' : query.includes('pulppy') ? 'Pulppy' : null;
  if (brand) {
    const product = products.find(product => product.brand === brand);
    return {text:brand + ' có thông tin và ảnh tham khảo từ website hãng. Ba mẹ kiểm tra xuất xứ, nhà sản xuất và quy cách ghi trên bao bì từng sản phẩm hoặc hỏi shop trước khi mua.', links:[{label:'Xem thông tin ' + brand + ' ↗',url:product.source}, ...contactLinks().slice(0,1)]};
  }
  return {text:getShopSettings().factoryAddress?'Thông tin cơ sở do shop cung cấp: '+getShopSettings().factoryAddress+'. Xuất xứ từng nhãn hàng vẫn cần đối chiếu trên bao bì.':'Shop chưa công bố địa chỉ xưởng đã xác nhận. Ba mẹ xem nguồn gốc trên bao bì từng sản phẩm hoặc liên hệ shop; mình không tự gán một địa chỉ xưởng cho các nhãn hàng.', links:contactLinks()};
}

function recommendChatProducts(query) {
  let categories = null;
  if (/khan uot|giay uot/.test(query)) categories = ['wipes'];
  else if (/ta dan/.test(query)) categories = ['tape'];
  else if (/ta quan|bim quan/.test(query)) categories = ['pants'];
  else if (/bim|\bta\b/.test(query)) categories = ['pants','tape'];
  else if (/giay|khan an|khan lua/.test(query)) categories = ['paper'];
  const brand = query.includes('bobby') ? 'Bobby' : query.includes('pulppy') ? 'Pulppy' : query.includes('may be') ? 'Mây Bé' : null;
  const combo = /combo|mua nhieu|tiet kiem/.test(query);
  const budget = parseChatBudget(query);
  const size = query.match(/\bsize\s*(xxxl|xxl|xl|nb|s|m|l)\b/)?.[1];
  const weight = Number(query.match(/(\d+(?:[.,]\d+)?)\s*kg/)?.[1]?.replace(',','.')) || null;
  const stopWords = new Set('cho be toi minh muon tim san pham gioi thieu voi cac gia can mua goi y duoi tren dung nao co la mot it loai shop hay giup va tu den xin cua bo me'.split(' '));
  const tokens = query.split(/[^a-z0-9]+/).filter(token => token.length > 1 && !stopWords.has(token) && !/^\d/.test(token));
  let matches = products.filter(product => {
    if (categories && !categories.includes(product.category)) return false;
    if (brand && (product.brand || 'Mây Bé') !== brand) return false;
    if (combo && product.quantity <= 1) return false;
    if (budget && (budget.minimum ? product.price < budget.value : product.price > budget.value)) return false;
    if (size && !product.tags.some(tag => chatNormalize(tag).split(/[^a-z0-9]+/).includes(size))) return false;
    if (weight) {
      const range = product.tags.join(' ').match(/(\d+)\s*[–-]\s*(\d+)\s*kg/i);
      if (!range || weight < Number(range[1]) || weight > Number(range[2])) return false;
    }
    if (!categories && !brand && !combo && !budget && tokens.length && !/tat ca|gioi thieu|goi y/.test(query)) {
      const haystack = chatNormalize(product.name + ' ' + product.line);
      return tokens.some(token => haystack.includes(token));
    }
    return true;
  });
  matches.sort((a,b) => {
    if (budget) return a.price - b.price;
    const score = product => tokens.filter(token => chatNormalize(product.name + ' ' + product.line).includes(token)).length;
    return score(b)-score(a) || b.popularity-a.popularity;
  });
  const seen = new Set();
  matches = matches.filter(product => {
    const key = [product.brand || 'Mây Bé',product.line,product.category].join('-');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const selected = matches.slice(0,3);
  if (!selected.length) return {text:'Mình chưa tìm thấy sản phẩm khớp điều kiện này trong danh mục. Ba mẹ thử mức giá khác hoặc nhắn Zalo để shop kiểm tra thêm nhé.',links:[{label:'Xem tất cả sản phẩm',url:'#category/all'},...contactLinks().slice(0,1)]};
  const scope = budget ? (budget.minimum ? ' từ ' : ' không quá ') + money(budget.value) : '';
  return {text:'Mình gợi ý ' + selected.length + ' lựa chọn' + scope + ' cho ba mẹ. Giá và tình trạng mở bán được hiển thị trên từng sản phẩm; shop chỉ nhận đơn khi mặt hàng đã chốt giá và còn tồn kho.' + (weight ? '\nMình lọc theo khoảng cân nặng có sẵn trong mô tả; ba mẹ vẫn cần đối chiếu size trên bao bì.' : ''),products:selected,links:[{label:'Xem danh mục đầy đủ',url:'#category/' + (categories?.length === 1 ? categories[0] : categories ? 'diaper' : combo ? 'combo' : 'all')}]};
}

function buildCatalogReply(message) {
  const query = chatNormalize(message);
  if(isOrderRequestMode()&&/dat hang|mua hang|thanh toan|chuyen khoan|\bqr\b/.test(query))return {text:'Ba mẹ có thể thêm sản phẩm vào giỏ và nhấn Thanh toán để gửi yêu cầu đặt hàng. Shop sẽ xác nhận nguồn hàng, giá và phí giao trước. Hiện chưa cần chuyển tiền; QR chỉ được mở sau khi shop xác nhận đơn.',links:[{label:'Đến giỏ hàng và gửi đơn',url:'#checkout'},...contactLinks().slice(0,1)]};
  if (/email|gmail|hop thu|thu dien tu/.test(query)) return {text:'Email liên hệ TH luxsury là ' + storeConfig.email + '. Ba mẹ có thể gửi câu hỏi hoặc mã đơn qua email. Các nút bên dưới mở cửa sổ soạn thư; ba mẹ kiểm tra nội dung rồi nhấn Gửi trong ứng dụng email.',links:[{label:'Gửi email cho shop ↗',url:storeConfig.emailUrl},{label:'Soạn thư bằng Gmail ↗',url:storeConfig.gmailUrl}]};
  if (/noi san xuat|san xuat o dau|xuat xu|nha may|soc son|nguon goc|xuong|san xuat/.test(query)) return sourceAnswer(query);
  if (/dia chi|ban do|google|\bmap\b|lotte|showroom|cua hang o dau|shop o dau|chi duong/.test(query)) return {text:getShopSettings().addressConfirmed?'Địa chỉ cửa hàng: '+getShopSettings().address+'. Vui lòng liên hệ trước khi ghé.':'Shop đang cập nhật địa chỉ thực tế. Ba mẹ liên hệ qua điện thoại hoặc email trước khi đến.',links:[{label:'Mở Google Maps ↗',url:getShopSettings().addressConfirmed?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(getShopSettings().address):'#contact'},...contactLinks()]};
  if (/zalo|lien he|so dien thoai|\bsdt\b|thac mac|nhan vien|tu van vien|hotline/.test(query)) return {text:'Ba mẹ liên hệ trực tiếp shop qua số ' + storeConfig.phoneDisplay + ' hoặc Zalo cùng số ' + storeConfig.phone + '. Mình để đường dẫn bên dưới để ba mẹ mở cuộc trò chuyện với shop nhé.',links:contactLinks()};
  if (/giao hang|phi ship|freeship|van chuyen|ship/.test(query)) {const s=getShopSettings();return {text:s.deliveryText+'\nPhí tiêu chuẩn '+money(s.shippingFee)+'; miễn phí từ '+money(s.freeShippingFrom)+' tiền hàng trước giảm giá. Giao ưu tiên cộng '+money(s.expressExtra)+'. Xem tổng phí trước khi xác nhận đơn. '+(canPlaceOrders()?'Shop cập nhật mã vận đơn khi bàn giao cho đơn vị vận chuyển.':'Cửa hàng hiện chưa mở nhận đơn.'),links:[{label:'Đến thanh toán',url:'#checkout'},...contactLinks().slice(0,1)]};}
  if (/ma giam|uu dai|chao30|khuyen mai/.test(query)) {const s=getShopSettings();return {text:'Mã '+s.promoCode+' giảm '+money(s.promoDiscount)+' cho tiền hàng từ '+money(s.promoMinimum)+'. Nhập mã tại trang Thanh toán và kiểm tra tổng tiền. '+(canPlaceOrders()?'Áp dụng theo cấu hình hiện tại của shop.':'Shop chưa mở nhận đơn; ưu đãi có thể thay đổi khi mở bán.'),links:[{label:'Áp dụng ở trang Thanh toán',url:'#checkout'},{label:'Xem combo tiết kiệm',url:'#category/combo'}]};}
  if (/thanh toan|bien lai|hoa don|dat hang|in lai|luu pdf|chuyen khoan|ngan hang|vietqr|\bqr\b|tai khoan mb/.test(query)) return {text:'Ba mẹ nhấn Thanh toán cạnh Giỏ hàng và chọn MB Bank · VietQR. Sau khi tạo đơn, QR tự điền số tài khoản MB 0367730151, tổng tiền sau giảm giá và phí giao hàng, cùng nội dung riêng của đơn.\nKiểm tra tên người nhận trong ứng dụng ngân hàng trước khi xác nhận chuyển tiền. Nếu đã chuyển, liên hệ Zalo shop để xác nhận; website chưa tự kiểm tra tiền về. Biên lai có QR được lưu trên trình duyệt và có thể in hoặc lưu PDF.',links:[{label:'Thanh toán',url:'#checkout'},{label:'Đơn hàng & biên lai',url:'#orders'},...contactLinks().slice(0,1)]};
  if (/^(xin chao|chao|hello|hi|alo)[! .]*$/.test(query) || /ban la ai|giup gi|gioi thieu shop|gioi thieu cua hang/.test(query)) return {text:'Chào ba mẹ! TH luxsury có ' + products.length + ' sản phẩm bỉm, tã, khăn giấy và khăn ướt trong danh mục. Mình là trợ lý tư vấn tự động, hỗ trợ chọn sản phẩm, xem mức giá, địa chỉ và cách liên hệ shop.\nBa mẹ thử hỏi “khăn giấy dưới 100k”, “bỉm size M” hoặc “nơi sản xuất” nhé.',links:[{label:'Khám phá sản phẩm',url:'#category/all'},...contactLinks().slice(0,1)]};
  if (/cam on|thank/.test(query)) return {text:'TH luxsury cảm ơn ba mẹ ♡ Cần thêm thông tin, ba mẹ cứ hỏi mình hoặc nhắn Zalo cho shop nhé.',links:contactLinks().slice(0,1)};
  if (/cai nay|san pham nay|loai nay/.test(query) && lastChatProducts.length) {
    const product = products.find(product => product.id === lastChatProducts[0]);
    return {text:product.description,products:[product]};
  }
  if (/bim|\bta\b|giay|khan|bobby|pulppy|may be|combo|san pham|gioi thieu|goi y|size|kg|air soft|natural|cotton|pure water/.test(query)) return recommendChatProducts(query);
  return {text:'Mình có thể hỗ trợ thông tin sản phẩm, giá tham khảo, nơi sản xuất, thanh toán và địa chỉ của TH luxsury. Ba mẹ cho mình biết đang cần bỉm, khăn giấy hay khăn ướt nhé.',links:[{label:'Xem danh mục sản phẩm',url:'#category/all'},...contactLinks().slice(0,1)]};
}

async function requestConfiguredAI(message) {
  if (!storeConfig.chatEndpoint || !/^https?:$/.test(location.protocol)) return null;
  const endpoint = new URL(storeConfig.chatEndpoint,location.href);
  if (endpoint.origin !== location.origin) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(),10000);
  try {
    const response = await fetch(endpoint.href, {
      method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,
      body:JSON.stringify({message,history:chatHistory.slice(-10),context:{store:storeConfig,pricesAreDemo:true,factoryAddressIsFictional:true,products:products.map(product=>({id:product.id,name:product.name,brand:product.brand||'Mây Bé',price:product.price,tags:product.tags,source:product.source||null}))}})
    });
    if (!response.ok) return null;
    const result = await response.json();
    return typeof result.reply === 'string' && result.reply.trim() ? {text:result.reply.trim().slice(0,4000)} : null;
  } catch { return null; }
  finally { clearTimeout(timer); }
}

async function sendSupportMessage(raw) {
  const message = raw.trim().slice(0,500);
  if (!message || chatSending) return;
  chatSending = true;
  $('#chat-send').disabled = true;
  chatInput.value = '';
  appendChatMessage('user',message);
  try {
    const reply = await requestConfiguredAI(message) || buildCatalogReply(message);
    appendChatMessage('assistant',reply.text,reply);
  } catch {
    appendChatMessage('assistant','Mình chưa xử lý được câu hỏi này. Ba mẹ nhắn Zalo để shop hỗ trợ trực tiếp nhé.',{links:contactLinks()});
  } finally {
    chatSending = false;
    $('#chat-send').disabled = false;
    if (!chatPanel.hidden) chatInput.focus();
  }
}

$('#chat-launcher').addEventListener('click',() => chatPanel.hidden ? openSupportChat() : closeSupportChat());
$('#chat-close').addEventListener('click',() => closeSupportChat());
$('#chat-form').addEventListener('submit',event => {event.preventDefault();sendSupportMessage(chatInput.value);});
document.addEventListener('click',event => {
  const prompt = event.target.closest('[data-chat-prompt]');
  if (prompt) { if (chatPanel.hidden) openSupportChat(); sendSupportMessage(prompt.dataset.chatPrompt); }
  const route = event.target.closest('[data-chat-route]');
  if (route) {event.preventDefault();closeSupportChat(false);navigateShop(route.dataset.chatRoute);}
});
document.addEventListener('keydown',event => {
  if (event.key === 'Escape' && !chatPanel.hidden && !document.querySelector('dialog[open]')) closeSupportChat();
});
if (storeConfig.chatEndpoint) $('#chat-mode-note').textContent = 'Trợ lý dùng dữ liệu cửa hàng · Giá hiển thị là giá minh họa.';
policies.privacy.content += '<span class="text-block">Hộp chat mặc định trả lời tự động từ danh mục tại trình duyệt, không gửi tin nhắn đến dịch vụ AI và không lưu lịch sử sau khi tải lại trang. Bản đồ Google nhúng và liên kết Zalo mở dịch vụ bên ngoài khi sử dụng.</span>';
