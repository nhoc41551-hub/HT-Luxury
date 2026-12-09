import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import vm from 'node:vm';
import { loadShop } from './orders.mjs';

const root=resolve(import.meta.dirname,'..');
const source=await readFile(resolve(root,'js/store-assets.js'),'utf8');
function assets(scriptUrl,baseURI){
  const window={},loaded=[];
  const document={currentScript:{src:scriptUrl},baseURI,scripts:[],documentElement:{},addEventListener(){},querySelectorAll(){return[];},createElement(){return {remove(){}};},head:{append(script){loaded.push(script.src);queueMicrotask(()=>{window.__thImageData={'catalog/bobby-1.png':'data:image/png;base64,TEST'};script.onload();});}}};
  const context=vm.createContext({document,window,URL,HTMLImageElement:class{},MutationObserver:class{observe(){}},console});
  vm.runInContext(source+'\nglobalThis.testAssets={storeImageUrl,storeImagePath,safeStoreImagePath,embeddedStoreImage};',context,{timeout:1000});
  return {...context.testAssets,loaded};
}
test('Ảnh lấy theo vị trí tập lệnh, không theo đường dẫn trang xem trước',()=>{
  const web=assets('https://shop.test/js/store-assets.js','https://shop.test/collections/size-m');
  assert.equal(web.storeImageUrl('catalog/bobby-1.png'),'https://shop.test/images/catalog/bobby-1.png');
  const file=assets('file:///D:/baitapweb/js/store-assets.js','file:///D:/preview/wrapper.html');
  assert.equal(file.storeImageUrl('diaper-pink.png'),'file:///D:/baitapweb/images/diaper-pink.png');
  assert.equal(file.safeStoreImagePath('../server-data/secret.png'),null);
  assert.equal(file.safeStoreImagePath('https://other.test/image.png'),null);
});
test('Ảnh mã thanh toán QR không bị thay bằng ảnh dự phòng sản phẩm',()=>{
  const helper=assets('https://shop.test/js/store-assets.js','https://shop.test/');
  const qr={hasAttribute:key=>key==='data-bank-qr',dataset:{storeImage:'diaper-pink.png'},getAttribute:()=>'/images/missing.png'};
  assert.equal(helper.storeImagePath(qr),null);
});
test('Nhiều ô cùng ảnh chỉ tải một bản nhúng, đường dẫn JS dự phòng vẫn đúng',async()=>{
  const helper=assets('https://shop.test/js/store-assets.js','https://shop.test/wrong/base/');
  const first=helper.embeddedStoreImage('catalog/bobby-1.png');
  const second=helper.embeddedStoreImage('catalog/bobby-1.png');
  assert.equal(first,second);assert.equal(await first,'data:image/png;base64,TEST');
  assert.deepEqual(helper.loaded,['https://shop.test/js/image-data/catalog--bobby-1.js']);
});
test('Các bản nhúng giữ nguyên đúng byte ảnh gốc, không trộn ảnh sản phẩm',async()=>{
  const shop=await loadShop(root);
  const images=[...new Set([...shop.products.map(product=>product.image),'hero-baby.png'])];
  for(const image of images){
    const file=image.replace(/\.[a-z0-9]+$/i,'').replaceAll('/','--')+'.js';
    const packed=await readFile(resolve(root,'js/image-data',file),'utf8');
    const marker='window.__thImageData['+JSON.stringify(image)+']=';
    assert.ok(packed.includes(marker),image);
    const data=JSON.parse(packed.slice(packed.indexOf(marker)+marker.length).trim().replace(/;$/,''));
    assert.deepEqual(Buffer.from(data.split(',')[1],'base64'),await readFile(resolve(root,'images',image)),image);
  }
});
