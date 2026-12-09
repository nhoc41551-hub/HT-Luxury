import { DatabaseSync, backup } from 'node:sqlite';
import { resolve,dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const filename=resolve(root,process.env.DATABASE_PATH||'server-data/shop.sqlite');
const targetDir=resolve(dirname(filename),'backups');await mkdir(targetDir,{recursive:true});
const target=resolve(targetDir,'shop-'+new Date().toISOString().replace(/[:.]/g,'-')+'.sqlite');
const db=new DatabaseSync(filename,{readOnly:true});
try{await backup(db,target);console.log('Đã sao lưu cơ sở dữ liệu tại: '+target);}finally{db.close();}
