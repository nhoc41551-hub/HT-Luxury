import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { watchFile, unwatchFile } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { createShopServer } from './http.mjs';
export { createShopServer } from './http.mjs';

if(typeof process!=='undefined' && process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const app=await createShopServer();
  const envFile=resolve(import.meta.dirname,'../.env'),mailKeys=['GMAIL_USER','GMAIL_APP_PASSWORD','RESEND_API_KEY','EMAIL_FROM'];let fileKeys=new Set();
  const reloadMail=async(send=false)=>{
    try{const values=parseEnv(await readFile(envFile,'utf8'));for(const key of mailKeys){if(Object.hasOwn(values,key))process.env[key]=values[key];else if(fileKeys.has(key))process.env[key]='';}fileKeys=new Set(mailKeys.filter(key=>Object.hasOwn(values,key)));if(send)void app.notifications.processQueue();}
    catch(error){if(error.code!=='ENOENT')console.error('Chưa đọc được cấu hình email. Kiểm tra tệp .env trên máy chủ.');}
  };
  await reloadMail();watchFile(envFile,{interval:1500,persistent:false},()=>void reloadMail(true));app.server.once('close',()=>unwatchFile(envFile));
  app.server.once('error',async error=>{console.error(error.code==='EADDRINUSE'?'Cửa hàng đã có máy chủ ở cổng này. Mở '+app.origin:'Chưa khởi động được máy chủ: '+error.message);await app.close();process.exitCode=error.code==='EADDRINUSE'?0:1;});
  app.server.listen(app.port,app.host,()=>console.log('TH luxsury: '+app.origin+' · Quản trị: '+app.origin+'/admin'));
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,async()=>{await app.close();process.exit(0);});
}
