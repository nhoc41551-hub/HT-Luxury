/* Điều hướng web tĩnh: danh mục, sản phẩm và liên hệ. */
'use strict';
function getShopSettings(){return {...storeConfig,address:storeConfig.showroomAddress,addressConfirmed:storeConfig.showroomAddressConfirmed};}
function routeHash(){
  if(location.hash)return location.hash==='#flash-sale'?'#offers':location.hash;
  const name=location.pathname.split('/').pop();
  if(name==='bai-viet.html'){const article=new URLSearchParams(location.search).get('bai');if(article&&/^[a-z0-9-]+$/.test(article))return '#article/'+article;}
  return {'bo-suu-tap.html':'#collections','bim-ta.html':'#category/diaper','giay-khan-uot.html':'#category/tissue','uu-dai.html':'#offers','goc-ba-me.html':'#journal','bai-viet.html':'#journal'}[name]||'';
}
function routeUrl(hash){return hash;}
document.addEventListener('click',event=>{
  if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button>0)return;
  const link=event.target.closest('a');
  if(!link||link.target==='_blank'||link.hasAttribute('download')||link.hasAttribute('data-content-anchor'))return;
  const hash=link.getAttribute('href');
  if(hash?.startsWith('#')){event.preventDefault();navigateShop(hash);}
});
