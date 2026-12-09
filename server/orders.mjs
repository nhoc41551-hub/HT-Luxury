import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

export async function loadShop(root) {
  const sources = await Promise.all(['store-config.js','catalog.js','collections.js','products.js'].map(name=>readFile(join(root,'js',name),'utf8')));
  const context = vm.createContext({});
  vm.runInContext(sources.join('\n') + '\nglobalThis.shopData = {products, config:storeConfig};', context, {timeout:3000});
  return JSON.parse(JSON.stringify(context.shopData));
}

export class OrderError extends Error {
  constructor(message, status=400, code='INVALID_ORDER') { super(message); this.status=status; this.code=code; }
}

function field(value, name, max, min=0) {
  if (typeof value !== 'string') throw new OrderError('Thiếu hoặc sai thông tin ' + name + '.');
  const text = value.replace(/[\u0000-\u001f\u007f]/g,' ').trim();
  if (text.length < min || text.length > max) throw new OrderError('Thông tin ' + name + ' chưa hợp lệ.');
  return text;
}

export function validateOrder(input, shop, pricing={}) {
  if (!input || !/^MB-\d{8}-[A-F0-9]{8,12}$/.test(input.id)) throw new OrderError('Mã đơn không hợp lệ.');
  if (!['cod','transfer'].includes(input.payment) || !['standard','express'].includes(input.delivery)) throw new OrderError('Phương thức thanh toán hoặc giao hàng chưa hợp lệ.');
  if (!Array.isArray(input.items) || !input.items.length || input.items.length>100) throw new OrderError('Giỏ hàng chưa hợp lệ.');
  const seen = new Set();
  const items = input.items.map(item=>{
    const product = shop.products.find(p=>p.id===item?.id);
    if (!product || seen.has(item.id) || !Number.isInteger(item.qty) || item.qty<1 || item.qty>99) throw new OrderError('Sản phẩm hoặc số lượng không hợp lệ.');
    seen.add(item.id);
    return {id:product.id,name:product.name,image:product.image,brand:product.brand||'Mây Bé',unit:product.unit,price:product.price,qty:item.qty};
  });
  const subtotal = items.reduce((sum,item)=>sum+item.price*item.qty,0);
  const promoName=pricing.promoCode||'CHAO30';
  const promoCode = input.promoCode === promoName && subtotal>=(pricing.promoMinimum??299000) ? promoName : null;
  const discount = promoCode ? Math.min(subtotal,pricing.promoDiscount??30000) : 0;
  const shipping = (subtotal>=(pricing.freeShippingFrom??399000) ? 0 : (pricing.shippingFee??25000)) + (input.delivery==='express' ? (pricing.expressExtra??20000) : 0);
  const total = subtotal-discount+shipping;
  if (!Number.isSafeInteger(input.total) || input.total!==total) throw new OrderError('Giá hoặc ưu đãi đã thay đổi. Ba mẹ tải lại trang để kiểm tra tổng tiền trước khi đặt hàng.',409,'PRICE_CHANGED');
  const customerInput = input.customer || {};
  const phone = field(customerInput.phone,'số điện thoại',20,10).replace(/[\s().-]/g,'');
  if (!/^(?:0|\+84)[0-9]{9}$/.test(phone)) throw new OrderError('Số điện thoại chưa hợp lệ.');
  const customer = {
    name:field(customerInput.name,'họ tên',60,2), phone,
    email:field(customerInput.email||'','email',120),
    province:field(customerInput.province,'tỉnh/thành phố',80,1),
    ward:field(customerInput.ward,'phường/xã',80,1),
    address:field(customerInput.address,'địa chỉ',200,5)
  };
  const order = {id:input.id,customer,note:field(input.note||'','ghi chú',300),payment:input.payment,delivery:input.delivery,items,subtotal,discount,shipping,total,promoCode};
  const fingerprint = createHash('sha256').update(JSON.stringify(order)).digest('hex');
  order.createdAt = new Date().toISOString();
  order.status = input.payment==='transfer' ? 'awaiting-transfer' : 'awaiting-cod';
  if (input.payment==='transfer') order.bankTransfer = {...shop.config.bankTransfer,amount:total,content:'TH'+order.id.replace(/[^A-Z0-9]/g,'')};
  return {order,fingerprint};
}

export function notificationText(order, shopName) {
  const money = amount => new Intl.NumberFormat('vi-VN').format(amount)+'đ';
  const lines = [shopName+' · ĐƠN HÀNG MỚI', 'Mã đơn: '+order.id,
    'Khách: '+order.customer.name, 'SĐT: '+order.customer.phone,
    'Địa chỉ: '+[order.customer.address,order.customer.ward,order.customer.province].join(', '),
    ...order.items.slice(0,7).map(item=>`${item.qty} × ${item.name} — ${money(item.price*item.qty)}`),
    ...(order.items.length>7 ? [`Còn ${order.items.length-7} dòng sản phẩm khác trong đơn lưu trên máy chủ.`] : []),
    'Tiền hàng: '+money(order.subtotal), 'Phí giao hàng: '+money(order.shipping),
    'Giảm giá: '+money(order.discount), 'TỔNG: '+money(order.total),
    order.payment==='transfer' ? 'Chuyển khoản MB · CHƯA XÁC NHẬN TIỀN VỀ' : 'COD · Thu tiền khi giao hàng',
    ...(order.bankTransfer ? ['Nội dung CK: '+order.bankTransfer.content] : []),
    order.delivery==='express' ? 'Giao hàng ưu tiên' : 'Giao hàng tiêu chuẩn',
    ...(order.note ? ['Ghi chú: '+order.note] : [])];
  return lines.join('\n').slice(0,2000);
}

