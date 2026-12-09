/* Máy chủ xem trước bản web tĩnh, không lưu đơn hoặc xử lý thanh toán. */
import http from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { staticFiles } from './build-static.mjs';

export async function createPreviewServer(root=resolve(import.meta.dirname,'..')){
  root=await realpath(root);
  const allowed=new Set(await staticFiles(root));
  const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.jpg':'image/jpeg'};
  return http.createServer(async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cache-Control','no-cache');
    try{
      const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
      const name=path==='/'?'index.html':path.slice(1);
      if(!['GET','HEAD'].includes(req.method)||!allowed.has(name)||!types[extname(name)]){res.writeHead(404);res.end('Không tìm thấy trang.');return;}
      const file=await realpath(resolve(root,name));
      if(!file.startsWith(root+sep)){res.writeHead(404);res.end();return;}
      const content=await readFile(file);
      res.writeHead(200,{'Content-Type':types[extname(name)],'Content-Length':content.length});
      res.end(req.method==='HEAD'?undefined:content);
    }catch{res.writeHead(404);res.end('Không tìm thấy trang.');}
  });
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const server=await createPreviewServer();
  server.on('error',error=>{console.error('Không mở được bản xem trước: '+error.message);process.exitCode=1;});
  server.listen(3000,'127.0.0.1',()=>console.log('TH luxsury: http://localhost:3000 · Đặt hàng qua Zalo / SMS 0367730151'));
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close());
}
