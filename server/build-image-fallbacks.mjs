import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { loadCatalog } from './catalog-data.mjs';

// Không sửa ảnh gốc: đóng gói đúng byte ảnh để chỉ nạp khi đường dẫn ảnh bị lỗi.
export async function buildImageFallbacks(root){
  const shop=await loadCatalog(root);
  const paths=[...new Set([...shop.products.map(product=>product.image),'hero-baby.png'])];
  const imageRoot=resolve(root,'images'),output=resolve(root,'js','image-data');
  await mkdir(output,{recursive:true});
  for(const path of paths){
    const file=resolve(imageRoot,path);
    if(!file.startsWith(imageRoot+sep))throw new Error('Invalid image path');
    const type=/\.webp$/i.test(path)?'image/webp':/\.jpe?g$/i.test(path)?'image/jpeg':/\.svg$/i.test(path)?'image/svg+xml':'image/png';
    const data='data:'+type+';base64,'+(await readFile(file)).toString('base64');
    const name=path.replace(/\.[a-z0-9]+$/i,'').replaceAll('/','--')+'.js';
    await writeFile(resolve(output,name),'window.__thImageData ??= Object.create(null);\nwindow.__thImageData['+JSON.stringify(path)+']='+JSON.stringify(data)+';\n','utf8');
  }
  return paths.length;
}
