import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { loadShop } from './orders.mjs';
import { openDatabase } from './database.mjs';
import { createCommerce } from './commerce.mjs';
import { createNotifications } from './mailer.mjs';
import { createAccounts } from './accounts.mjs';
const shop=await loadShop(resolve(import.meta.dirname,'..'));
function fixture(){
  const store=openDatabase(':memory:',shop);const notifications=createNotifications(store,{env:{}}),commerce=createCommerce(store,notifications,{origin:'http://localhost:3000'});
  store.putSetting('shop',{...store.readSetting('shop'),checkoutEnabled:true,addressConfirmed:true,policiesConfirmed:true,address:'Địa chỉ kiểm thử 123'});
  store.db.prepare('UPDATE products SET active=1,stock=20 WHERE id IN (1,2,3,4,5,6,7,8)').run();
  return {store,notifications,commerce};
}
const request=(id='0123456789AB')=>({id:'MB-20261209-'+id,requestToken:'a'.repeat(64),customer:{name:'Khách kiểm tra',phone:'0901234567',email:'Buyer@Example.com',province:'Hà Nội',ward:'Phường kiểm tra',address:'Địa chỉ kiểm tra 123'},items:[{id:1,qty:2}],note:'',delivery:'express',payment:'transfer',promoCode:'CHAO30',total:488000});

await test('Đơn hàng được nhận khi chưa cấu hình Zalo/email; tồn kho và tổng tiền chính xác',()=>{
  const {store,commerce}=fixture();try{const result=commerce.submit(request(),null);assert.equal(result.received,true);assert.equal(result.order.total,488000);assert.equal(result.order.shopDelivery.status,'received');assert.equal(store.db.prepare('SELECT stock FROM products WHERE id=1').get().stock,18);assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM outbox').get().n,2);}finally{store.close();}
});
await test('Cùng mã/yêu cầu chỉ giữ tồn kho một lần; token khác không thể chiếm đơn',()=>{
  const {store,commerce}=fixture();try{const first=commerce.submit(request());const second=commerce.submit(request());assert.equal(first.order.receiptToken,second.order.receiptToken);assert.equal(store.catalog().find(p=>p.id===1).stock,18);assert.throws(()=>commerce.submit({...request(),requestToken:'b'.repeat(64)}),error=>error.code==='ID_CONFLICT');assert.throws(()=>commerce.get(first.orderId,null,'bad'),error=>error.status===404);assert.equal(commerce.get(first.orderId,null,first.order.receiptToken).id,first.orderId);}finally{store.close();}
});
await test('Combo và gói lẻ cùng dùng tồn kho gốc, không thể bán vượt tồn',()=>{
  const {store,commerce}=fixture();try{store.db.prepare('UPDATE products SET stock=3 WHERE id=1').run();const input=request();input.items=[{id:1,qty:2},{id:5,qty:1}];input.total=967000;assert.throws(()=>commerce.submit(input),error=>error.code==='OUT_OF_STOCK');assert.equal(store.catalog().find(p=>p.id===1).stock,3);assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM orders').get().n,0);}finally{store.close();}
});
await test('Hủy đơn hoàn lại tồn đúng một lần; không tự đánh dấu đã nhận/hoàn tiền',()=>{
  const {store,commerce}=fixture();try{const first=commerce.submit(request()).order;const admin={id:'owner',role:'admin'};assert.throws(()=>commerce.updateOrder(first.id,{version:first.version,action:'payment',paymentStatus:'paid',amount:first.total,reference:'ref'},admin));const paid=commerce.updateOrder(first.id,{version:first.version,action:'payment',paymentStatus:'paid',amount:first.total,reference:'BANK-123',confirmed:true},admin);const cancelled=commerce.updateOrder(first.id,{version:paid.version,action:'status',fulfilment:'cancelled',reason:'Khách yêu cầu hủy đơn'},admin);assert.equal(cancelled.refundStatus,'pending');assert.equal(cancelled.paymentStatus,'paid');assert.equal(store.catalog().find(p=>p.id===1).stock,20);assert.throws(()=>commerce.updateOrder(first.id,{version:cancelled.version,action:'status',fulfilment:'cancelled',reason:'hủy lần hai'},admin));const refunded=commerce.updateOrder(first.id,{version:cancelled.version,action:'payment',paymentStatus:'refunded',confirmed:true,amount:first.total,reference:'REFUND-123'},admin);assert.equal(refunded.paymentStatus,'refunded');assert.equal(store.catalog().find(p=>p.id===1).stock,20);}finally{store.close();}
});
await test('Chưa mở bán/không có tồn kho thì không nhận đơn hoặc giữ tiền',()=>{
  const {store,commerce}=fixture();try{store.putSetting('shop',{...store.readSetting('shop'),checkoutEnabled:false});assert.throws(()=>commerce.submit(request()),error=>error.code==='SHOP_CLOSED');store.putSetting('shop',{...store.readSetting('shop'),checkoutEnabled:true});store.db.prepare('UPDATE products SET active=0 WHERE id=1').run();assert.throws(()=>commerce.submit(request()),error=>error.code==='UNAVAILABLE');}finally{store.close();}
});
await test('Chế độ chờ xác nhận nhận đơn khi chưa có tồn, không tạo QR hoặc tự ghi nhận tiền',()=>{
  const {store,commerce}=fixture();
  try{
    store.putSetting('shop',{...store.readSetting('shop'),checkoutEnabled:false,acceptOrderRequests:true});
    store.db.prepare('UPDATE products SET stock=0,active=0').run();
    const product=commerce.publicCatalog().products[0];assert.equal(product.canRequest,true);assert.equal(product.canPurchase,false);
    const order=commerce.submit(request()).order;assert.equal(order.requiresConfirmation,true);assert.equal(order.bankTransfer,null);assert.equal(order.status,'awaiting-shop-confirmation');assert.equal(order.paymentStatus,'unpaid');
    assert.equal(commerce.submit(request()).order.id,order.id);
    assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM stock_events').get().n,0);
    assert.equal(store.catalog()[0].stock,0);
    assert.throws(()=>commerce.updateOrder(order.id,{action:'payment',version:order.version,paymentStatus:'paid',amount:order.total,reference:'TEST-001',confirmed:true},{id:'owner',role:'admin'}),error=>error.code==='ORDER_NOT_CONFIRMED');
  }finally{store.close();}
});
await test('Shop phải xác nhận và có hàng thực tế trước khi đơn yêu cầu được tạo QR; chỉ trừ tồn một lần',()=>{
  const {store,commerce}=fixture();const admin={id:'owner',role:'admin'};
  try{
    store.putSetting('shop',{...store.readSetting('shop'),checkoutEnabled:false,acceptOrderRequests:true});
    store.db.prepare('UPDATE products SET stock=0,active=0').run();
    let order=commerce.submit(request()).order;
    const confirm=extra=>commerce.updateOrder(order.id,{action:'status',fulfilment:'confirmed',version:order.version,...extra},admin);
    assert.throws(()=>confirm({}),error=>error.code==='REQUEST_CONFIRMATION_REQUIRED');
    assert.throws(()=>confirm({confirmRequest:true}),error=>error.code==='UNAVAILABLE');
    store.db.prepare('UPDATE products SET stock=3,active=1 WHERE id=1').run();
    order=confirm({confirmRequest:true});assert.equal(order.requiresConfirmation,false);assert.equal(order.bankTransfer.amount,488000);assert.equal(order.fulfilment,'confirmed');assert.equal(store.catalog()[0].stock,1);
    assert.equal(commerce.submit(request()).order.requiresConfirmation,false);assert.equal(store.catalog()[0].stock,1);
    assert.throws(()=>confirm({confirmRequest:true}));assert.equal(store.catalog()[0].stock,1);
  }finally{store.close();}
});
await test('Không tự thay tổng tiền yêu cầu khi giá thay đổi, không cho khách tự bỏ kiểm tra tồn kho',()=>{
  const {store,commerce}=fixture();const admin={id:'owner',role:'admin'};
  try{
    store.putSetting('shop',{...store.readSetting('shop'),checkoutEnabled:false,acceptOrderRequests:true});
    const order=commerce.submit(request()).order;
    store.db.prepare('UPDATE products SET price=250000,stock=3,active=1 WHERE id=1').run();
    assert.throws(()=>commerce.updateOrder(order.id,{action:'status',fulfilment:'confirmed',version:order.version,confirmRequest:true},admin),error=>error.code==='PRICE_CHANGED');
    assert.equal(store.catalog()[0].stock,3);assert.equal(commerce.get(order.id,null,order.receiptToken).requiresConfirmation,true);
    store.putSetting('shop',{...store.readSetting('shop'),checkoutEnabled:true,acceptOrderRequests:false});
    store.db.prepare('UPDATE products SET price=249000,stock=0 WHERE id=1').run();
    assert.throws(()=>commerce.submit({...request('AABBCCDDEEFF'),requiresConfirmation:true}),error=>error.code==='OUT_OF_STOCK');
  }finally{store.close();}
});
await test('Đăng ký, đăng nhập, phiên máy chủ và đổi mật khẩu không dùng localStorage',async()=>{
  const {store}=fixture();try{const accounts=createAccounts(store);const registered=await accounts.register({email:'person@example.com',name:'Người kiểm tra',password:'long-password-12345'});assert.equal(accounts.session(registered.token).email,'person@example.com');assert.notEqual(store.db.prepare('SELECT password FROM users WHERE id=?').get(registered.user.id).password,'long-password-12345');await assert.rejects(()=>accounts.login('person@example.com','wrong-password-123'),error=>error.status===401);await accounts.changePassword(registered.user,{currentPassword:'long-password-12345',newPassword:'new-password-12345'});assert.equal(accounts.session(registered.token),null);assert.equal((await accounts.login('person@example.com','new-password-12345')).user.id,registered.user.id);}finally{store.close();}
});
