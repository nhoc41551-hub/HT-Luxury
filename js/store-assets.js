/* Ảnh theo thư mục ứng dụng, có bản nhúng dự phòng cho chế độ xem trước. */
'use strict';
const storeAssetNode=document.currentScript||Array.from(document.scripts).find(script=>/\/store-assets\.js(?:\?|$)/.test(script.src));
const storeAssetScript=new URL(storeAssetNode?.src||'js/store-assets.js',document.baseURI);
const storeAssetRoot=new URL('../',storeAssetScript);
const storeImagesRoot=new URL('images/',storeAssetRoot);
const storeImageRequests=new Map();
const storeTrackedImages=new WeakMap();

function safeStoreImagePath(value){
  if(typeof value!=='string')return null;
  const path=value.replace(/^\/?images\//,'');
  return /^[a-zA-Z0-9][a-zA-Z0-9/_-]*\.(?:png|webp|jpe?g|svg)$/i.test(path)?path:null;
}
function storeImageUrl(path){
  const safe=safeStoreImagePath(path);
  return safe?new URL(safe,storeImagesRoot).href:'';
}
function storeImagePath(img){
  // Mã thanh toán là dữ liệu giao dịch, tuyệt đối không thay bằng ảnh minh họa.
  if(img.hasAttribute('data-bank-qr'))return null;
  if(img.dataset.storeImage)return safeStoreImagePath(img.dataset.storeImage);
  const src=img.getAttribute('src')||'';
  if(/^\/?images\//.test(src))return safeStoreImagePath(src);
  try{
    const url=new URL(src,document.baseURI);
    if(url.origin!==storeImagesRoot.origin)return null;
    const index=url.pathname.lastIndexOf('/images/');
    return index>=0?safeStoreImagePath(decodeURIComponent(url.pathname.slice(index+8))):null;
  }catch{return null;}
}
function embeddedStoreImage(path){
  if(window.__thImageData?.[path])return Promise.resolve(window.__thImageData[path]);
  if(storeImageRequests.has(path))return storeImageRequests.get(path);
  const request=new Promise((resolve,reject)=>{
    const file=path.replace(/\.[a-z0-9]+$/i,'').replaceAll('/','--')+'.js';
    const script=document.createElement('script');
    script.async=true;script.src=new URL('image-data/'+file,storeAssetScript).href;
    script.onload=()=>{const data=window.__thImageData?.[path];script.remove();if(data)resolve(data);else reject(new Error('IMAGE_DATA_UNAVAILABLE'));};
    script.onerror=()=>{script.remove();reject(new Error('IMAGE_DATA_UNAVAILABLE'));};
    document.head.append(script);
  });
  storeImageRequests.set(path,request);
  return request;
}
async function recoverStoreImage(img){
  const path=storeImagePath(img);if(!path)return;
  let state=storeTrackedImages.get(img);
  if(!state){state={path,mode:'normal'};storeTrackedImages.set(img,state);img.dataset.storeImage=path;}
  if(state.mode!=='normal')return;
  const absolute=storeImageUrl(path);
  if(img.getAttribute('src')!==absolute&&!state.retriedPath){state.retriedPath=true;img.src=absolute;return;}
  state.mode='loading-embedded';
  try{
    const data=await embeddedStoreImage(path);
    if(!img.isConnected)return;
    state.mode='embedded';img.dataset.imageMode='embedded';img.loading='eager';img.src=data;
  }catch{state.mode='unavailable';img.dataset.imageMode='unavailable';}
}
function prepareStoreImage(img){
  const path=storeImagePath(img);if(!path||storeTrackedImages.has(img))return;
  storeTrackedImages.set(img,{path,mode:'normal'});
  img.dataset.storeImage=path;img.decoding='async';
  const absolute=storeImageUrl(path);
  if(img.getAttribute('src')!==absolute)img.src=absolute;
  if(img.complete&&!img.naturalWidth)void recoverStoreImage(img);
}
function prepareStoreImages(root=document){
  if(root instanceof HTMLImageElement)prepareStoreImage(root);
  root.querySelectorAll?.('img').forEach(prepareStoreImage);
}
document.addEventListener('error',event=>{if(event.target instanceof HTMLImageElement)void recoverStoreImage(event.target);},true);
prepareStoreImages();
new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)prepareStoreImages(node);}).observe(document.documentElement,{childList:true,subtree:true});
