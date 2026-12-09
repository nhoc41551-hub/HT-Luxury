import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import vm from 'node:vm';
const root=resolve(import.meta.dirname,'..');
const platform=await readFile(resolve(root,'js/platform.js'),'utf8');
const helpers=platform.slice(0,platform.indexOf('function routeHash()'));
const shop=await readFile(resolve(root,'js/shop.js'),'utf8');
const addQuantity=shop.slice(shop.indexOf('function addProductQuantity('),shop.indexOf('// Menu danh mục'));
function setup(href='http://shop.test/#checkout'){
  const products=[{id:1,stock:0,canPurchase:false,canRequest:true},{id:3,stock:0,canPurchase:false,canRequest:true}];
  const calls={persist:0,messages:[]};
  const location={href,protocol:new URL(href).protocol};
  const context=vm.createContext({URL,location,storeConfig:{},products,cart:[],persist(){calls.persist++;},renderCart(){},toast(message){calls.messages.push(message);},history:{replaceState(a,b,url){location.href=new URL(url,location.href).href;}}});
  vm.runInContext(helpers+addQuantity+"\nshopPlatform.online=true;shopPlatform.settings={checkoutEnabled:false,acceptOrderRequests:true};globalThis.purchase={canPlaceOrders,canBuyProduct,maxCartQuantity,localCheckoutUrl,restoreTransferredCart,addProductQuantity};",context);
  return {context,calls,...context.purchase};
}
test('Mua ngay cho đơn chờ xác nhận không bị chặn bởi tồn kho bằng 0',()=>{
  const s=setup();assert.equal(s.canPlaceOrders(),true);assert.equal(s.canBuyProduct(s.context.products[0]),true);assert.equal(s.maxCartQuantity(s.context.products[0]),99);
  assert.equal(s.addProductQuantity(1,2),true);assert.equal(s.context.cart[0].qty,2);
  assert.equal(s.addProductQuantity(1,99),false);assert.equal(s.context.cart[0].qty,2);
});
test('Chuyển giỏ từ tệp HTML chỉ mang mã sản phẩm/số lượng, không mang thông tin cá nhân',()=>{
  const s=setup('file:///D:/baitapweb/index.html#checkout');
  s.context.cart=[{id:1,qty:2,email:'private@example.test',phone:'0901234567'}];
  const url=new URL(s.localCheckoutUrl());assert.equal(url.origin,'http://localhost:3000');assert.equal(url.hash,'#checkout');
  assert.deepEqual(JSON.parse(url.searchParams.get('cart')),[{id:1,qty:2}]);assert.ok(!url.href.includes('private'));assert.ok(!url.href.includes('0901234567'));
});
test('Khôi phục giỏ giữ hàng đã có, không thêm trùng và xóa tham số sau khi nhận',()=>{
  const url=new URL('http://shop.test/?source=preview#checkout');url.searchParams.set('cart',JSON.stringify([{id:1,qty:2},{id:1,qty:1}]));
  const s=setup(url.href);s.context.cart=[{id:3,qty:1}];s.restoreTransferredCart();
  assert.deepEqual(JSON.parse(JSON.stringify(s.context.cart)),[{id:3,qty:1},{id:1,qty:2}]);assert.equal(s.calls.persist,1);
  assert.ok(!new URL(s.context.location.href).searchParams.has('cart'));assert.equal(new URL(s.context.location.href).searchParams.get('source'),'preview');
  s.restoreTransferredCart();assert.equal(s.calls.persist,1);
});
test('Giỏ bị sửa mã hoặc vượt số lượng không ghi đè giỏ đang dùng',()=>{
  for(const invalid of [[{id:999,qty:1}],[{id:1,qty:100}],[]]){
    const url=new URL('http://shop.test/#checkout');url.searchParams.set('cart',JSON.stringify(invalid));
    const s=setup(url.href);s.context.cart=[{id:3,qty:1}];s.restoreTransferredCart();
    assert.equal(s.calls.persist,0);assert.equal(s.context.cart[0].id,3);assert.equal(s.context.cart.length,1);assert.equal(s.calls.messages.length,1);
  }
});
