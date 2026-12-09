import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, mkdir, writeFile, readdir, rm } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import vm from 'node:vm';
import { staticFiles, exportStatic } from './build-static.mjs';
import { sitePages } from './site-pages.mjs';

const root=resolve(import.meta.dirname,'..'),source=await readFile(resolve(root,'js/contact-delivery.js'),'utf8');
function client({phone='0367730151',serverPhone,device={userAgent:'Android'}}={}){
  let networkCalls=0;
  const context=vm.createContext({URL,navigator:device,storeConfig:{name:'TH luxsury',phone},getShopSettings:()=>({phone:serverPhone}),fetch:()=>{networkCalls++;throw Error('Không được gửi mạng từ trình soạn tin.');}});
  vm.runInContext(source+'\nglobalThis.helpers={contactPhoneNumber,contactZaloUrl,contactDraftText,contactSmsUrl};',context);
  return {...context.helpers,networkCalls:()=>networkCalls};
}

test('Liên hệ đúng số shop, không lấy người nhận từ dữ liệu khách hoặc gửi qua email',()=>{
  const app=client(),text=app.contactDraftText({name:'Ba mẹ',phone:'0900000000',email:'private@example.test',message:'Tư vấn bỉm size M'});
  assert.equal(app.contactPhoneNumber(),'0367730151');assert.equal(app.contactZaloUrl(),'https://zalo.me/0367730151');
  assert.ok(text.includes('0900000000'));assert.ok(!text.includes('private@example.test'));
  assert.equal(app.networkCalls(),0);
  assert.equal(client({serverPhone:'0123456789'}).contactZaloUrl(),'https://zalo.me/0123456789');
  assert.equal(client({serverPhone:'javascript:alert(1)'}).contactPhoneNumber(),'0367730151');
  assert.throws(()=>client({phone:'invalid',serverPhone:'invalid'}).contactPhoneNumber(),/chưa hợp lệ/);
});
test('SMS mã hóa đầy đủ tiếng Việt và ký tự đặc biệt, không cho nội dung đổi người nhận',()=>{
  const app=client(),message='Xin chào! Bỉm M & khăn ướt + giấy #bé\n?to=0999999999';
  const url=new URL(app.contactSmsUrl(message));
  assert.equal(url.protocol,'sms:');assert.equal(url.pathname,'0367730151');
  assert.equal(url.searchParams.get('body'),message);assert.equal([...url.searchParams.keys()].join(','),'body');
  assert.equal(app.networkCalls(),0);
});
test('iPhone và iPad dùng liên kết SMS tương thích, luôn có số nhận cả khi chưa soạn tin',()=>{
  for(const device of [{userAgent:'iPhone'},{userAgent:'iPad'},{userAgent:'Safari',platform:'MacIntel',maxTouchPoints:5}]){
    assert.equal(client({device}).contactSmsUrl('Xin chào'),'sms:0367730151');
  }
  assert.equal(client().contactSmsUrl(),'sms:0367730151');
});
test('Lời nhắn tùy chọn không bị mất nội dung, không kèm token hoặc đường dẫn biên lai',()=>{
  const app=client(),text=app.contactDraftText({name:'Ba mẹ\r\nMinh',phone:'0900000000',topic:'returns',message:'Cần hỗ trợ đổi size\nMã đơn: TH123'});
  assert.ok(text.includes('Tên: Ba mẹ Minh'));assert.ok(text.includes('Chủ đề: Đổi trả'));assert.ok(text.endsWith('Cần hỗ trợ đổi size\nMã đơn: TH123'));
  assert.ok(!text.includes('http'));assert.match(app.contactDraftText(),/Tôi muốn được shop tư vấn thêm/);
});
test('Đường dẫn sản phẩm trên GitHub giữ nguyên thư mục dự án',async()=>{
  const context=vm.createContext({location:new URL('https://owner.github.io/baitapweb/bo-suu-tap.html'),window:{addEventListener(){}},document:{addEventListener(){}},URL,URLSearchParams});
  vm.runInContext(await readFile(resolve(root,'js/platform.js'),'utf8')+'\nglobalThis.routes={routeUrl,routeHash};',context);
  const hash=context.routes.routeUrl('#product/1');assert.equal(hash,'#product/1');
  assert.equal(new URL(hash,context.location).href,'https://owner.github.io/baitapweb/bo-suu-tap.html#product/1');
  assert.equal(context.routes.routeHash(),'#collections');
});
test('Gói web tĩnh gồm tất cả trang, ảnh và biểu mẫu, không có dữ liệu riêng',async()=>{
  const files=await staticFiles(root);
  for(const name of ['index.html',...sitePages.map(page=>page.file),'js/contact-delivery.js','js/contact-form.js','images/hero-baby.png','.nojekyll'])assert.ok(files.includes(name),name);
  for(const name of files)assert.ok(!/^(?:server(?:-data)?\/|admin\.html|\.env|tmp\/|js\/admin\.js)/.test(name),name);
  const html=await readFile(resolve(root,'index.html'),'utf8');
  assert.match(html,/href="https:\/\/zalo\.me\/0367730151" data-contact-zalo/);assert.match(html,/href="sms:0367730151" data-contact-sms/);assert.ok(!html.includes('formsubmit.co'));assert.ok(!html.includes('contact-native-submit'));
  assert.ok(html.indexOf('js/contact-delivery.js')<html.indexOf('js/contact-form.js'));
});
test('Xuất theo danh sách công khai và từ chối tệp riêng đặt nhầm vào thư mục xuất',async()=>{
  const temp=await mkdtemp(join(tmpdir(),'th-static-test-'));
  try{
    await mkdir(join(temp,'images'));await mkdir(join(temp,'js/image-data'),{recursive:true});
    for(const name of ['index.html',...sitePages.map(page=>page.file)])await writeFile(join(temp,name),'<html></html>');
    await writeFile(join(temp,'.env'),'PRIVATE_TEST_VALUE');
    await exportStatic(temp);assert.ok(!(await readdir(join(temp,'public-site'))).includes('.env'));
    await writeFile(join(temp,'public-site/.env'),'PRIVATE_TEST_VALUE');
    await assert.rejects(exportStatic(temp),/ngoài danh sách công khai/);
  }finally{await rm(temp,{recursive:true,force:true});}
});
