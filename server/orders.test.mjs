import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { access, readFile } from 'node:fs/promises';
import { loadShop,validateOrder,notificationText } from './orders.mjs';
import { sitePages } from './site-pages.mjs';
const shop=await loadShop(resolve(import.meta.dirname,'..'));
const input=()=>({id:'MB-20261209-0123456789AB',customer:{name:'Khách kiểm tra',phone:'0901234567',email:'',province:'Hà Nội',ward:'Phường kiểm tra',address:'Địa chỉ kiểm tra 123'},items:[{id:1,qty:2}],note:'',payment:'transfer',delivery:'express',promoCode:'CHAO30',total:488000});
test('Danh mục giữ đủ 68 ID duy nhất',()=>{assert.equal(shop.products.length,68);assert.equal(new Set(shop.products.map(p=>p.id)).size,68);});

test('Mọi ảnh sản phẩm và trang HTML điều hướng đều có sẵn trên máy',async()=>{
  const root=resolve(import.meta.dirname,'..');
  for(const image of new Set(shop.products.map(product=>product.image)))await access(resolve(root,'images',image));
  for(const page of sitePages){
    const html=await readFile(resolve(root,page.file),'utf8');
    assert.ok(html.includes('data-page-route="'+page.route+'"'),page.file);
    assert.ok(html.includes('js/content-pages.js'),page.file);
    const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]);
    assert.equal(ids.length,new Set(ids).size,'ID trùng trong '+page.file);
  }
});
test('Kiểm tra giá, phí, giảm và QR theo snapshot',()=>{const {order}=validateOrder(input(),shop);assert.equal(order.total,488000);assert.equal(order.shipping,20000);assert.equal(order.bankTransfer.accountNumber,'0367730151');assert.ok(order.bankTransfer.content.length<=25);});
test('Không chấp nhận giá, số lượng, điện thoại sai',()=>{assert.throws(()=>validateOrder({...input(),total:1},shop),error=>error.code==='PRICE_CHANGED');for(const items of [[{id:1,qty:100}],[{id:99999,qty:1}],[{id:1,qty:1},{id:1,qty:1}]])assert.throws(()=>validateOrder({...input(),items},shop));const bad=input();bad.customer.phone='123';assert.throws(()=>validateOrder(bad,shop));});
test('Thông báo không tự nhận đã trả tiền; độ dài phù hợp Zalo',()=>{const {order}=validateOrder(input(),shop);const text=notificationText(order,shop.config.name);assert.ok(text.length<=2000);assert.ok(text.includes('CHƯA XÁC NHẬN TIỀN VỀ'));assert.ok(text.includes(order.id));});
