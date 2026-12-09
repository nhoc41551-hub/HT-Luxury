import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile, writeFile, mkdtemp, mkdir, rm } from 'node:fs/promises';
import { resolve, join, sep } from 'node:path';
import { backendOrigin, configureConnection } from './configure-connection.mjs';
import { createShopServer } from './http.mjs';

const root=resolve(import.meta.dirname,'..');
await mkdir(join(root,'tmp'),{recursive:true});
test('Lệnh kết nối từ chối GitHub Pages, URL kèm bí mật và backend không có API/CORS mà không ghi config',async()=>{
  for(const url of ['https://nhoc41551-hub.github.io/maychu-HT-luxury/','https://nhoc41551-hub.github.io','http://example.com','https://user:password@example.com','https://example.com/?key=secret'])assert.throws(()=>backendOrigin(url));
  const dir=await mkdtemp(join(root,'tmp','connection-test-'));
  try{
    await mkdir(join(dir,'js'));
    const original="const storeConfig={apiBaseUrl: ''};\n";
    const path=join(dir,'js/store-config.js');await writeFile(path,original);
    await assert.rejects(configureConnection(dir,'https://api.test','https://frontend.test',async()=>new Response('<html>static</html>')));
    assert.equal(await readFile(path,'utf8'),original);
    await assert.rejects(configureConnection(dir,'https://api.test','https://frontend.test',async()=>Response.json({products:[{id:1}],settings:{acceptOrderRequests:true}})),/CORS/);
    assert.equal(await readFile(path,'utf8'),original);
  }finally{assert.ok(resolve(dir).startsWith(resolve(root,'tmp')+sep));await rm(dir,{recursive:true,force:true});}
});

test('Kết nối backend thật: ghi URL sau khi kiểm tra API/CORS; lần khởi động lại giữ thiết lập và admin',async()=>{
  const dir=await mkdtemp(join(root,'tmp','connection-test-'));
  const env={PUBLIC_ORIGIN:'http://localhost:3000',ALLOWED_ORIGINS:'https://nhoc41551-hub.github.io',ADMIN_EMAIL:'owner@example.test',ADMIN_INITIAL_PASSWORD:'Test-initial-password-123',INITIAL_ACCEPT_ORDER_REQUESTS:'true'};
  let app;
  try{
    await mkdir(join(dir,'js'));await writeFile(join(dir,'js/store-config.js'),"const storeConfig={apiBaseUrl: ''};\n");
    const filename=join(dir,'shop.sqlite');
    app=await createShopServer({root,filename,env});
    assert.equal(app.store.readSetting('shop').acceptOrderRequests,true);
    await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
    const api='http://127.0.0.1:'+app.server.address().port;
    const configured=await configureConnection(dir,api,'https://nhoc41551-hub.github.io');
    assert.equal(configured.requestsOnly,true);
    assert.ok((await readFile(join(dir,'js/store-config.js'),'utf8')).includes(JSON.stringify(api)));
    // A second run can update the same config, regardless of its quote style.
    await configureConnection(dir,api,'https://nhoc41551-hub.github.io');
    app.store.putSetting('shop',{...app.store.readSetting('shop'),acceptOrderRequests:false});
    const saved=app.store.db.prepare("SELECT id,password FROM users WHERE role='admin'").get();
    await app.close();app=null;
    app=await createShopServer({root,filename,env:{...env,ADMIN_INITIAL_PASSWORD:'A-different-password-456'}});
    assert.equal(app.store.readSetting('shop').acceptOrderRequests,false);
    assert.deepEqual(app.store.db.prepare("SELECT id,password FROM users WHERE role='admin'").get(),saved);
  }finally{if(app)await app.close();assert.ok(resolve(dir).startsWith(resolve(root,'tmp')+sep));await rm(dir,{recursive:true,force:true});}
});

test('Điều hướng checkout/biên lai trên GitHub Pages không thoát khỏi thư mục dự án khi API online',async()=>{
  const source=await readFile(join(root,'js/platform.js'),'utf8');
  const context=vm.createContext({URL,location:{protocol:'https:',origin:'https://nhoc41551-hub.github.io',pathname:'/HT-Luxury/'},storeConfig:{apiBaseUrl:'https://api.shop.test'},document:{addEventListener(){}},window:{addEventListener(){}}});
  vm.runInContext(source+'\nshopPlatform.online=true;',context);
  for(const hash of ['#checkout','#receipt/MB-20261209-12345678?access=test','#orders','#product/1'])assert.equal(context.routeUrl(hash),hash);
  context.location.origin='https://api.shop.test';
  assert.equal(context.routeUrl('#product/1'),'/products/1');
});
