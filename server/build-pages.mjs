import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { sitePages, renderSitePage } from './site-pages.mjs';
import { buildImageFallbacks } from './build-image-fallbacks.mjs';
import { createHash } from 'node:crypto';

const root=resolve(import.meta.dirname,'..');
const images=await buildImageFallbacks(root);
async function versionAssets(html){
  const pattern=/\b(src|href)="((?:js|css)\/[^"?]+\.(?:js|css))(?:\?v=[^"]*)?"/g;
  const paths=[...new Set([...html.matchAll(pattern)].map(match=>match[2]))];
  const hashes=new Map(await Promise.all(paths.map(async path=>[path,createHash('sha256').update(await readFile(resolve(root,path))).digest('hex').slice(0,12)])));
  return html.replace(pattern,(all,attribute,path)=>attribute+'="'+path+'?v='+hashes.get(path)+'"');
}
const source=await versionAssets(await readFile(resolve(root,'index.html'),'utf8'));
await writeFile(resolve(root,'index.html'),source,'utf8');
await writeFile(resolve(root,'admin.html'),await versionAssets(await readFile(resolve(root,'admin.html'),'utf8')),'utf8');
for(const page of sitePages){
  await writeFile(resolve(root,page.file),renderSitePage(source,'/'+page.file),'utf8');
}
console.log('Đã tạo '+sitePages.length+' trang HTML riêng, dùng chung CSS, JavaScript và ảnh cục bộ.');
console.log('Đã đóng gói '+images+' ảnh dự phòng; ảnh gốc và giá/tồn kho không thay đổi.');
