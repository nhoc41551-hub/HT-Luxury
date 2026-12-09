import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,rm } from 'node:fs/promises';
import { resolve,join,sep } from 'node:path';
import http from 'node:http';
import { createShopServer } from './http.mjs';
import { sitePages } from './site-pages.mjs';
const root=resolve(import.meta.dirname,'..');
const order=(suffix='0123456789AB')=>({id:'MB-20261209-'+suffix,requestToken:'c'.repeat(64),customer:{name:'Khách kiểm tra',phone:'0901234567',email:'buyer@example.com',province:'Hà Nội',ward:'Phường kiểm tra',address:'Địa chỉ kiểm tra 123'},items:[{id:1,qty:2}],note:'Đơn kiểm thử, không giao hàng',payment:'transfer',delivery:'express',promoCode:'CHAO30',total:488000});
async function fixture(run,{email=false,env={}}={}){
  const parent=join(root,'server-data');await mkdir(parent,{recursive:true});const dir=await mkdtemp(join(parent,'http-test-'));const sent=[];
  const app=await createShopServer({root,filename:join(dir,'test.sqlite'),env:{PUBLIC_ORIGIN:'http://shop.test',...env,...(email?{RESEND_API_KEY:'fake-key',EMAIL_FROM:'Shop <orders@example.com>'}:{})},fetchImpl:async(url,options)=>{sent.push({url,body:JSON.parse(options.body),headers:options.headers});return {ok:true,json:async()=>({id:'mock-mail-id'})};}});
  app.store.putSetting('shop',{...app.store.readSetting('shop'),checkoutEnabled:true,address:'Địa chỉ kiểm thử 123',addressConfirmed:true,policiesConfirmed:true});app.store.db.prepare('UPDATE products SET active=1,stock=20 WHERE id IN (1,2,3,4,5,6,7,8)').run();
  await new Promise((resolve,reject)=>{app.server.once('error',reject);app.server.listen(0,'127.0.0.1',resolve);});
  const port=app.server.address().port;
  function client(){let cookie='';return async(path,{method='GET',body,token,origin='http://shop.test'}={})=>new Promise((resolve,reject)=>{
    const headers={Origin:origin};if(cookie)headers.Cookie=cookie;if(body!==undefined)headers['Content-Type']='application/json';if(token)headers['X-Order-Token']=token;
    const request=http.request({hostname:'127.0.0.1',port,path,method,headers},response=>{const chunks=[];response.on('data',c=>chunks.push(c));response.on('end',()=>{if(response.headers['set-cookie'])cookie=response.headers['set-cookie'][0].split(';')[0];const text=Buffer.concat(chunks).toString('utf8');let data;try{data=JSON.parse(text);}catch{}resolve({status:response.statusCode,data,text,headers:response.headers,cookie});});});request.on('error',reject);request.setTimeout(10000,()=>request.destroy(new Error('HTTP test timeout')));if(body!==undefined)request.write(JSON.stringify(body));request.end();
  });}
  try{await run({app,sent,client});}finally{await app.close();const target=resolve(dir);if(!target.startsWith(resolve(parent)+sep)||!target.startsWith(join(parent,'http-test-')))throw new Error('Unsafe cleanup path');await rm(target,{recursive:true,force:true});}
}
await test('Các trang điều hướng mở trực tiếp được, có ảnh và không lộ trang đơn lên sitemap',()=>fixture(async({client})=>{
  const guest=client();
  for(const page of sitePages){const response=await guest('/'+page.file);assert.equal(response.status,200,page.file);assert.ok(response.text.includes('data-page-route="'+page.route+'"'),page.file);if(page.private)assert.ok(response.text.includes('content="noindex,nofollow"'));}
  for(const path of ['/css/content-pages.css','/js/content-pages.js','/images/hero-baby.png','/images/diaper-pink.png','/images/tissue.png'])assert.equal((await guest(path)).status,200,path);
  const sitemap=await guest('/sitemap.xml');assert.ok(sitemap.text.includes('/uu-dai.html'));assert.ok(sitemap.text.includes('/goc-ba-me.html'));assert.ok(!sitemap.text.includes('/don-hang.html'));
}));
await test('Lời nhắn gửi đúng hộp thư shop, chống gửi trùng/rác và chỉ quản trị được đọc',()=>fixture(async({app,sent,client})=>{
  const guest=client();const body={requestId:'11111111-2222-4333-8444-555555555555',name:'Khách kiểm tra',email:'visitor@example.test',phone:'',topic:'product',message:'Nội dung lời nhắn KIỂM THỬ, không phải khách thật.',consent:true,website:'',to:'not-owner@example.test'};
  const first=await guest('/api/contact',{method:'POST',body});assert.equal(first.status,202);assert.equal(first.data.received,true);
  const repeat=await guest('/api/contact',{method:'POST',body});assert.equal(repeat.data.id,first.data.id);
  await app.notifications.processQueue();assert.equal(sent.length,1);assert.deepEqual(sent[0].body.to,['nhoc41551@gmail.com']);assert.equal(sent[0].body.reply_to,body.email);
  assert.equal((await guest('/api/admin/contacts')).status,401);assert.ok(!(await guest('/')).text.includes(body.message));
  assert.equal((await guest('/api/contact',{method:'POST',body:{...body,requestId:'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'},origin:'https://other.test'})).status,403);
  assert.equal((await guest('/api/contact',{method:'POST',body:{...body,website:'bot.test'}})).status,400);
  assert.equal((await guest('/api/contact',{method:'POST',body:{...body,consent:false}})).status,400);
  assert.equal((await guest('/api/contact',{method:'POST',body})).status,429);
  const id=await app.accounts.bootstrap('owner@example.test','Chủ shop kiểm tra','Test-owner-password-123');app.store.db.prepare('UPDATE users SET must_change=0 WHERE id=?').run(id);
  const owner=client();assert.equal((await owner('/api/auth/login',{method:'POST',body:{email:'owner@example.test',password:'Test-owner-password-123'}})).status,200);
  const inbox=await owner('/api/admin/contacts');assert.equal(inbox.data.unread,1);assert.equal(inbox.data.messages.length,1);
  assert.equal((await owner('/api/admin/contacts/'+first.data.id+'/read',{method:'POST',body:{}})).status,200);assert.equal((await owner('/api/admin/contacts/unread')).data.unread,0);
},{email:true}));
await test('HTTP nhận đơn độc lập với Zalo, bảo vệ biên lai bằng token và chặn truy cập file riêng',()=>fixture(async({app,client})=>{
  const guest=client();assert.equal((await guest('/')).status,200);assert.equal((await guest('/products/1')).status,200);
  for(const path of ['/.env','/server-data/shop.sqlite','/server/orders.mjs','/package.json','/js/../../.env'])assert.equal((await guest(path)).status,404);
  assert.equal((await guest('/api/orders',{method:'POST',body:order(),origin:'https://bad.invalid'})).status,403);
  const first=await guest('/api/orders',{method:'POST',body:order()});assert.equal(first.status,201);assert.equal(first.data.order.total,488000);assert.equal(first.data.notification.status,'stored');
  assert.equal((await guest('/api/orders/'+order().id)).status,404);assert.equal((await guest('/api/orders/'+order().id,{token:first.data.order.receiptToken})).status,200);
  assert.equal((await guest('/api/orders',{method:'POST',body:order()})).status,201);assert.equal(app.store.catalog().find(p=>p.id===1).stock,18);
  assert.equal((await guest('/api/admin/orders')).status,401);assert.equal((await guest('/api/auth/login',{method:'POST',body:null})).status,400);
}));
await test('Tài khoản thật, cookie HttpOnly và quyền đơn hàng giữa các người dùng',()=>fixture(async({client})=>{
  const buyer=client(),other=client();
  const registered=await buyer('/api/auth/register',{method:'POST',body:{name:'Người mua',email:'buyer@example.com',password:'a-long-test-password-123',role:'admin'}});
  assert.equal(registered.status,200);assert.equal(registered.data.user.role,'customer');assert.match(registered.headers['set-cookie'][0],/HttpOnly/);assert.match(registered.headers['set-cookie'][0],/SameSite=Lax/);assert.ok(!JSON.stringify(registered.data).includes('password'));
  assert.equal((await buyer('/api/admin/products')).status,403);
  await buyer('/api/orders',{method:'POST',body:{...order(),accountId:'someone-else'}});
  await other('/api/auth/register',{method:'POST',body:{name:'Khách khác',email:'other@example.com',password:'another-long-password-123'}});
  assert.equal((await other('/api/orders/'+order().id)).status,404);assert.equal((await other('/api/account/orders')).data.orders.length,0);assert.equal((await buyer('/api/account/orders')).data.orders.length,1);
  await buyer('/api/auth/logout',{method:'POST',body:{}});assert.equal((await buyer('/api/auth/session')).data.user,null);
  assert.equal((await buyer('/api/auth/login',{method:'POST',body:{email:'buyer@example.com',password:'wrong-password-long'}})).status,401);
  assert.equal((await buyer('/api/auth/login',{method:'POST',body:{email:'buyer@example.com',password:'a-long-test-password-123'}})).status,200);assert.equal((await buyer('/api/account/orders')).data.orders.length,1);
}));
await test('Quản trị bắt buộc đổi mật khẩu đầu, xác nhận thanh toán có bằng chứng và cập nhật tồn có version',()=>fixture(async({app,client})=>{
  await app.accounts.bootstrap('owner@example.com','Chủ shop','initial-admin-password-123');const admin=client(),guest=client();
  await admin('/api/auth/login',{method:'POST',body:{email:'owner@example.com',password:'initial-admin-password-123'}});
  assert.equal((await admin('/api/admin/orders')).data.error,'PASSWORD_CHANGE_REQUIRED');
  assert.equal((await admin('/api/auth/password',{method:'POST',body:{currentPassword:'initial-admin-password-123',newPassword:'changed-admin-password-123'}})).status,200);
  await admin('/api/auth/login',{method:'POST',body:{email:'owner@example.com',password:'changed-admin-password-123'}});
  const before=(await admin('/api/admin/products')).data.products.find(p=>p.id===1);const placed=(await guest('/api/orders',{method:'POST',body:order()})).data.order;
  assert.equal((await admin('/api/admin/products/1',{method:'PATCH',body:{version:before.version,stock:20,price:249000,active:true}})).status,409);
  assert.equal((await admin('/api/admin/orders/'+placed.id,{method:'PATCH',body:{version:placed.version,action:'payment',paymentStatus:'paid',amount:placed.total,reference:'MB-123'}})).status,400);
  const paid=await admin('/api/admin/orders/'+placed.id,{method:'PATCH',body:{version:placed.version,action:'payment',paymentStatus:'paid',amount:placed.total,reference:'MB-123',confirmed:true}});assert.equal(paid.status,200);assert.equal(paid.data.order.paymentStatus,'paid');
  const cancelled=await admin('/api/admin/orders/'+placed.id,{method:'PATCH',body:{version:paid.data.order.version,action:'status',fulfilment:'cancelled',reason:'Khách yêu cầu hủy đơn'}});assert.equal(cancelled.status,200);assert.equal(cancelled.data.order.refundStatus,'pending');assert.equal(app.store.catalog().find(p=>p.id===1).stock,20);
}));
await test('Quên mật khẩu gửi qua hàng đợi, token một lần, thu hồi phiên và không liệt kê email',()=>fixture(async({app,sent,client})=>{
  const buyer=client();await buyer('/api/auth/register',{method:'POST',body:{name:'Người kiểm tra',email:'buyer@example.com',password:'original-password-123'}});
  const known=await buyer('/api/auth/forgot',{method:'POST',body:{email:'buyer@example.com'}});const unknown=await buyer('/api/auth/forgot',{method:'POST',body:{email:'nobody@example.com'}});assert.equal(known.status,202);assert.deepEqual(known.data,unknown.data);
  await app.notifications.processQueue();const reset=sent.find(item=>item.body.subject?.includes('Đặt lại mật khẩu'));assert.ok(reset);assert.equal(reset.body.to[0],'buyer@example.com');assert.ok(reset.headers['Idempotency-Key']);
  const token=reset.body.text.match(/reset-password\/([a-f0-9]{64})/)[1];const result=await buyer('/api/auth/reset',{method:'POST',body:{token,password:'replacement-password-123'}});assert.equal(result.status,200);assert.equal((await buyer('/api/auth/session')).data.user,null);
  assert.equal((await buyer('/api/auth/reset',{method:'POST',body:{token,password:'third-password-123'}})).status,400);
  assert.equal((await buyer('/api/auth/login',{method:'POST',body:{email:'buyer@example.com',password:'replacement-password-123'}})).status,200);
  const stored=app.store.db.prepare("SELECT payload FROM outbox WHERE dedupe LIKE 'reset:%'").get();assert.equal(stored.payload,'{}');
},{email:true}));
await test('Email xác nhận gửi đúng chủ shop/người mua, không tự gọi Zalo khi chưa cấu hình',()=>fixture(async({app,sent,client})=>{
  await client()('/api/orders',{method:'POST',body:order()});await app.notifications.processQueue();assert.equal(sent.length,2);assert.ok(sent.every(item=>item.url==='https://api.resend.com/emails'));assert.ok(sent.some(item=>item.body.to.includes('nhoc41551@gmail.com')));assert.ok(sent.some(item=>item.body.to.includes('buyer@example.com')));assert.ok(sent.every(item=>item.body.text.includes('488.000đ')));
},{email:true}));

await test('GitHub Pages gửi đơn/địa chỉ qua CORS, lấy biên lai bằng token; chỉ chủ shop xem được thông báo',()=>fixture(async({client})=>{
  const guest=client(),origin='https://nhoc41551-hub.github.io';
  const preflight=await guest('/api/orders',{method:'OPTIONS',origin});
  assert.equal(preflight.status,204);
  assert.equal(preflight.headers['access-control-allow-origin'],origin);
  assert.equal(preflight.headers['access-control-allow-credentials'],'true');
  assert.match(preflight.headers['access-control-allow-headers'],/X-Order-Token/);
  assert.equal((await guest('/api/orders',{method:'OPTIONS',origin:'https://bad.invalid'})).status,403);
  const placed=await guest('/api/orders',{method:'POST',origin,body:order()});
  assert.equal(placed.status,201);
  assert.equal(placed.headers['access-control-allow-origin'],origin);
  const receipt=await guest('/api/orders/'+order().id,{origin,token:placed.data.order.receiptToken});
  assert.equal(receipt.status,200);
  assert.equal(receipt.data.order.customer.address,order().customer.address);
  assert.equal((await guest('/api/webchu/events',{origin})).status,401);
  const owner=client();
  const login=await owner('/api/auth/login',{method:'POST',origin:'https://api.shop.test',body:{email:'owner@example.test',password:'Test-owner-password-123'}});
  assert.equal(login.status,200);
  assert.match(login.headers['set-cookie'][0],/SameSite=None/);
  assert.match(login.headers['set-cookie'][0],/Secure/);
  assert.equal((await owner('/api/webchu/events',{origin})).status,403);
  await owner('/api/auth/password',{method:'POST',origin:'https://api.shop.test',body:{currentPassword:'Test-owner-password-123',newPassword:'Changed-owner-password-456'}});
  await owner('/api/auth/login',{method:'POST',origin:'https://api.shop.test',body:{email:'owner@example.test',password:'Changed-owner-password-456'}});
  const events=await owner('/api/webchu/events',{origin:'https://api.shop.test'});
  assert.equal(events.status,200);
  assert.ok(events.data.events.some(event=>event.orderId===order().id&&event.address.includes(order().customer.address)));
},{env:{PUBLIC_ORIGIN:'https://api.shop.test',ALLOWED_ORIGINS:'https://nhoc41551-hub.github.io',ADMIN_EMAIL:'owner@example.test',ADMIN_INITIAL_PASSWORD:'Test-owner-password-123'}}));
