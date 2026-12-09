import { readFile, readdir, mkdir, copyFile, writeFile } from 'node:fs/promises';
import { resolve, dirname, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { sitePages } from './site-pages.mjs';

// Chỉ xuất các tài nguyên công khai; không sao chép toàn bộ thư mục dự án.
export async function staticFiles(root){
  const html=await readFile(resolve(root,'index.html'),'utf8');
  const files=new Set(['index.html',...sitePages.map(page=>page.file),'.nojekyll']);
  for(const match of html.matchAll(/\b(?:src|href)="((?:js|css)\/[^"?]+\.(?:js|css))(?:\?[^\"]*)?"/g)){
    if(match[1].includes('..'))throw new Error('Đường dẫn tài nguyên không hợp lệ.');
    files.add(match[1]);
  }
  async function scan(folder,pattern){
    for(const entry of await readdir(resolve(root,folder),{withFileTypes:true})){
      const path=folder+'/'+entry.name;
      if(entry.isSymbolicLink())throw new Error('Không xuất liên kết tệp: '+path);
      if(entry.isDirectory())await scan(path,pattern);else if(pattern.test(entry.name))files.add(path);
    }
  }
  await scan('images',/\.(?:png|jpe?g|webp|gif|svg|avif)$/i);
  await scan('js/image-data',/\.js$/);
  return [...files].sort();
}

export async function exportStatic(root){
  root=resolve(root);const output=resolve(root,'public-site'),files=await staticFiles(root),allowed=new Set(files);
  if(relative(root,output)!=='public-site'||!output.startsWith(root+sep))throw new Error('Thư mục xuất không hợp lệ.');
  // Không xóa thư mục sẵn có. Dừng nếu có tệp lạ để không xuất nhầm dữ liệu riêng.
  async function inspect(folder){
    let entries;try{entries=await readdir(folder,{withFileTypes:true});}catch(error){if(error.code==='ENOENT')return;throw error;}
    for(const entry of entries){
      const path=resolve(folder,entry.name),name=relative(output,path).split(sep).join('/');
      if(entry.isSymbolicLink())throw new Error('Không xuất liên kết tệp: '+name);
      if(entry.isDirectory())await inspect(path);else if(!allowed.has(name))throw new Error('Có tệp ngoài danh sách công khai trong public-site: '+name);
    }
  }
  await inspect(output);
  for(const name of files){
    const destination=resolve(output,name);await mkdir(dirname(destination),{recursive:true});
    if(name==='.nojekyll')await writeFile(destination,'');else await copyFile(resolve(root,name),destination);
  }
  return {output,files};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  await import('./build-pages.mjs');
  const result=await exportStatic(resolve(import.meta.dirname,'..'));
  console.log('Đã xuất '+result.files.length+' tệp công khai vào '+result.output+'. Không bao gồm dữ liệu hoặc cấu hình máy chủ.');
}
