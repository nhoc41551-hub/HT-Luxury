import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import { resolve, relative, isAbsolute } from 'node:path';
import { loadShop } from './orders.mjs';
import { openDatabase } from './database.mjs';
import { createCommerce } from './commerce.mjs';
import { createNotifications } from './mailer.mjs';

const root=resolve(import.meta.dirname,'..'),testRoot=resolve(root,'tmp');
const seed=await loadShop(root);
const input=()=>({id:'MB-20261209-001122334455',requestToken:'c'.repeat(64),customer:{name:'Khách kiểm thử',phone:'0901234567',email:'buyer@example.test',province:'Hà Nội',ward:'Phường thử',address:'Địa chỉ kiểm thử 123'},items:[{id:1,qty:2}],note:'Không giao hàng thật',delivery:'express',payment:'transfer',promoCode:'CHAO30',total:488000});
const admin={id:'owner-test',role:'admin'};
function openForTest(filename){
  const store=openDatabase(filename,seed);
  store.putSetting('shop',{...store.readSetting('shop'),checkoutEnabled:true,addressConfirmed:true,policiesConfirmed:true,address:'Địa chỉ kiểm thử'});
  store.db.prepare('UPDATE products SET active=1,stock=20 WHERE id=1').run();
  return store;
}
async function tempDatabase(){
  await mkdir(testRoot,{recursive:true});
  const directory=await mkdtemp(resolve(testRoot,'th-test-'));
  return {filename:resolve(directory,'store.sqlite'),async cleanup(){const path=relative(testRoot,directory);assert.ok(path&&!path.startsWith('..')&&!isAbsolute(path));await rm(directory,{recursive:true,force:true});}};
}

await test('Khởi động lại giữ đơn, giá chốt, token biên lai và không giữ tồn lần hai',async()=>{
  const temp=await tempDatabase();let store;
  try{
    store=openForTest(temp.filename);
    let commerce=createCommerce(store,createNotifications(store),{origin:'http://localhost:3000'});
    const created=commerce.submit(input()).order;const token=created.receiptToken;
    store.close();store=openDatabase(temp.filename,seed);
    commerce=createCommerce(store,createNotifications(store),{origin:'http://localhost:3000'});
    assert.equal(commerce.get(created.id,null,token).total,488000);
    assert.equal(commerce.submit(input()).order.receiptToken,token);
    assert.equal(store.catalog().find(p=>p.id===1).stock,18);
    store.db.prepare('UPDATE products SET price=300000 WHERE id=1').run();
    assert.equal(commerce.get(created.id,null,token).items[0].price,249000);
  }finally{store?.close();await temp.cleanup();}
});

await test('Email lỗi được lưu chờ, gửi lại sau khởi động với cùng mã chống gửi trùng',async()=>{
  const temp=await tempDatabase();let store;
  const env={RESEND_API_KEY:'fake-test-key',EMAIL_FROM:'test@example.test'};
  let firstKey;
  try{
    store=openDatabase(temp.filename,seed);
    let worker=createNotifications(store,{env,fetchImpl:async(url,options)=>{firstKey=options.headers['Idempotency-Key'];return new Response('{}',{status:503});}});
    worker.queueMail('buyer@example.test','Thư kiểm thử','Không gửi email thật','dedupe-key');
    worker.queueMail('buyer@example.test','Thư kiểm thử','Không gửi email thật','dedupe-key');
    await worker.processQueue();await worker.stop();
    assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM outbox').get().n,1);
    assert.equal(store.db.prepare('SELECT status FROM outbox').get().status,'retrying');
    store.close();store=openDatabase(temp.filename,seed);
    store.db.prepare('UPDATE outbox SET next_at=0').run();
    worker=createNotifications(store,{env,fetchImpl:async(url,options)=>{assert.equal(options.headers['Idempotency-Key'],firstKey);return Response.json({id:'fake-message-id'});}});
    await worker.processQueue();await worker.stop();
    const row=store.db.prepare('SELECT * FROM outbox').get();
    assert.equal(row.status,'submitted');assert.equal(row.attempts,2);assert.equal(row.provider_id,'fake-message-id');
  }finally{store?.close();await temp.cleanup();}
});

await test('Yêu cầu hủy đúng quyền; vận đơn bắt buộc; nhận hàng trả cần xác nhận và hoàn kho một lần',()=>{
  const store=openForTest(':memory:');
  try{
    const commerce=createCommerce(store,createNotifications(store),{origin:'http://localhost:3000'});
    let order=commerce.submit(input()).order;
    assert.throws(()=>commerce.requestCancel(order.id,null,'invalid','Khách muốn hủy'),error=>error.status===404);
    order=commerce.requestCancel(order.id,null,order.receiptToken,'Khách muốn đổi địa chỉ');
    assert.equal(order.fulfilment,'new');assert.equal(order.cancelRequest,'Khách muốn đổi địa chỉ');
    const move=(status,extra={})=>commerce.updateOrder(order.id,{version:order.version,action:'status',fulfilment:status,...extra},admin);
    order=move('confirmed');order=move('packing');
    assert.throws(()=>move('shipped'),error=>error.status===400);
    order=move('shipped',{courier:'Giao thử',tracking:'TEST-001'});
    assert.throws(()=>commerce.requestCancel(order.id,null,order.receiptToken,'Xin hủy đơn hàng'),error=>error.status===409);
    order=move('delivered');
    assert.throws(()=>move('returned',{reason:'Đã nhận lại hàng'}),error=>error.status===400);
    order=move('returned',{reason:'Đã nhận lại hàng',goodsReceived:true});
    assert.equal(store.catalog().find(p=>p.id===1).stock,20);
    assert.throws(()=>move('returned',{reason:'Nhận lần hai',goodsReceived:true}));
    assert.equal(store.catalog().find(p=>p.id===1).stock,20);
  }finally{store.close();}
});
