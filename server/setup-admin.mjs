import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { loadShop } from './orders.mjs';
import { openDatabase } from './database.mjs';
import { createAccounts } from './accounts.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const shop=await loadShop(root),database=resolve(root,process.env.DATABASE_PATH||'server-data/shop.sqlite');
const store=openDatabase(database,shop);
try{
  if(store.db.prepare("SELECT id FROM users WHERE role='admin'").get())console.log('Đã có quản trị viên. Mật khẩu hiện tại được giữ nguyên.');
  else{
    const password=randomBytes(18).toString('base64url'),email=process.env.ADMIN_EMAIL||shop.config.email;
    const id=await createAccounts(store).bootstrap(email,'Chủ shop TH luxsury',password);
    const file=resolve(dirname(database),'admin-first-login.txt');
    try{await writeFile(file,`TH LUXSURY · THÔNG TIN ĐĂNG NHẬP BAN ĐẦU\nEmail: ${email}\nMật khẩu: ${password}\nMở /admin trên website đang chạy. Bạn phải đổi mật khẩu ở lần đăng nhập đầu.\nSau khi đổi mật khẩu, xóa file này. Không đưa file hoặc mật khẩu lên nơi công khai.\n`,{mode:0o600,flag:'wx'});}catch(error){store.db.prepare('DELETE FROM users WHERE id=?').run(id);throw error;}
    console.log('Đã tạo tài khoản quản trị. Thông tin đăng nhập nằm riêng tại: '+file);
  }
}finally{store.close();}
