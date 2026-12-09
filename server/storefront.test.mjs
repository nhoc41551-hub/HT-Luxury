import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import vm from 'node:vm';
import { createPreviewServer } from './server.mjs';
import { staticFiles } from './build-static.mjs';

const root=resolve(import.meta.dirname,'..');
const read=path=>readFile(resolve(root,path),'utf8');

test('Giỏ hàng tạo tin nhắn đúng sản phẩm/số lượng, không gọi API hay tự gửi tin',async()=>{
  const context=vm.createContext({storeConfig:{name:'TH luxsury',phone:'0367730151'},cart:[{id:1,qty:2},{id:2,qty:3}],products:[{id:1,name:'Bỉm size M'},{id:2,name:'Khăn giấy'}]});
  vm.runInContext(await read('js/contact-delivery.js'),context);
  const text=context.cartInquiryText();
  assert.ok(text.includes('2 × Bỉm size M'));
  assert.ok(text.includes('3 × Khăn giấy'));
  assert.match(text,/xác nhận giá, phí giao hàng/);
  assert.equal(new URL(context.contactSmsUrl(text)).searchParams.get('body'),text);
  assert.equal(context.contactZaloUrl(),'https://zalo.me/0367730151');
});

test('Giao diện không còn biểu mẫu thanh toán, biên lai, tài khoản và phụ thuộc backend',async()=>{
  const html=await read('index.html');
  assert.match(html,/Đặt hàng \/ Thanh toán/);
  assert.match(html,/Để đặt hàng hoặc thanh toán, vui lòng nhắn/);
  assert.doesNotMatch(html,/id="(?:checkout-page|receipt-page|orders-page|auth-dialog|open-account)"|VietQR|MB Bank|biên lai|hóa đơn/i);
  const files=await staticFiles(root);
  for(const match of html.matchAll(/\b(?:src|href)="([^"]+)"/g)){
    const path=match[1].split(/[?#]/)[0];
    if(/^(?:js|css|images)\//.test(path)||/^[^/:]+\.html$/.test(path))assert.ok(files.includes(path),'Tài nguyên/liên kết bị thiếu: '+path);
  }
  for(const file of files){
    assert.doesNotMatch(file,/checkout|payment|receipt|customer-orders|order-notifications|account\.js|webchu|don-hang\.html/);
    if(file.startsWith('js/')&&!file.startsWith('js/image-data/')){
      assert.doesNotMatch(await read(file),/shopApi\(|shopPlatform|apiBaseUrl|fetch\(|XMLHttpRequest|window\.print|createBankTransfer/);
    }
  }
});

test('Trang liên hệ và sản phẩm hoạt động ở thư mục GitHub Pages, không cần API',async()=>{
  const context=vm.createContext({URLSearchParams,location:new URL('https://owner.github.io/HT-Luxury/bim-ta.html'),document:{addEventListener(){}}});
  vm.runInContext(await read('js/platform.js'),context);
  assert.equal(context.routeHash(),'#category/diaper');
  assert.equal(context.routeUrl('#contact'),'#contact');
  assert.equal(new URL(context.routeUrl('#contact'),context.location).href,'https://owner.github.io/HT-Luxury/bim-ta.html#contact');
});

test('Xem trước chỉ phục vụ web tĩnh và từ chối dữ liệu riêng/API cũ',async()=>{
  const server=await createPreviewServer(root);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port;
  try{
    for(const path of ['/','/bim-ta.html','/js/contact-delivery.js','/css/contact-order.css','/images/diaper-pink.png'])assert.equal((await fetch(url+path)).status,200,path);
    for(const path of ['/.env','/server-data/shop.sqlite','/server/server.mjs','/api/orders','/admin','/don-hang.html'])assert.equal((await fetch(url+path)).status,404,path);
  }finally{await new Promise(resolve=>server.close(resolve));}
});
