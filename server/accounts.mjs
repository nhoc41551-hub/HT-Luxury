import { randomBytes, randomUUID, pbkdf2, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { OrderError } from './orders.mjs';

const derive=promisify(pbkdf2);
export const digest=value=>createHash('sha256').update(String(value)).digest('hex');
export function emailAddress(value){
  if(typeof value!=='string'||value.length>120||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value.trim())||/[\r\n]/.test(value))throw new OrderError('Địa chỉ email chưa hợp lệ.');
  return value.trim().toLowerCase();
}
export function checkPassword(value){if(typeof value!=='string'||value.length<12||value.length>128)throw new OrderError('Mật khẩu cần từ 12 đến 128 ký tự.');return value;}
export async function passwordHash(value){checkPassword(value);const salt=randomBytes(16).toString('hex');const hash=await derive(value,salt,600000,32,'sha256');return `pbkdf2-sha256$600000$${salt}$${hash.toString('hex')}`;}
export async function passwordMatches(value,encoded){
  if(typeof value!=='string'||value.length>128)return false;
  const [,iterations,salt,hex]=encoded.split('$');
  const result=await derive(value,salt,Number(iterations),32,'sha256');
  const expected=Buffer.from(hex,'hex');return expected.length===result.length&&timingSafeEqual(expected,result);
}
const publicUser=user=>({id:user.id,email:user.email,name:user.name,role:user.role,mustChangePassword:Boolean(user.must_change)});

export function createAccounts(store,{emailEnabled=false,origin='http://localhost:3000'}={}){
  const {db,queue}=store;
  let dummyHash;
  async function login(email,password,remember=false){
    const address=emailAddress(email);const user=db.prepare('SELECT * FROM users WHERE email=?').get(address);
    dummyHash ||= await passwordHash('timing-check-password-1234');
    const valid=await passwordMatches(password,user?.password||dummyHash);
    if(!user||!valid)throw new OrderError('Email hoặc mật khẩu chưa đúng.',401,'BAD_LOGIN');
    const token=randomBytes(32).toString('hex');const seconds=remember?7*86400:12*3600;
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token),user.id,Date.now()+seconds*1000);
    return {user:publicUser(user),token,seconds};
  }
  return {
    login,
    async register(input){
      const email=emailAddress(input.email);const name=String(input.name||'').trim();
      if(name.length<2||name.length>60)throw new OrderError('Họ tên cần từ 2 đến 60 ký tự.');
      const password=await passwordHash(input.password);
      const id=randomUUID();
      try{db.prepare('INSERT INTO users(id,email,name,password,created_at) VALUES(?,?,?,?,?)').run(id,email,name,password,new Date().toISOString());}
      catch(error){if(String(error.code).includes('CONSTRAINT')||String(error.message).includes('UNIQUE'))throw new OrderError('Chưa thể tạo tài khoản với email này. Nếu đã đăng ký, ba mẹ dùng mục quên mật khẩu.',409);throw error;}
      return login(email,input.password,false);
    },
    session(token){
      if(!token)return null;
      const user=db.prepare('SELECT users.* FROM sessions JOIN users ON users.id=sessions.user_id WHERE sessions.hash=? AND sessions.expires>?').get(digest(token),Date.now());
      return user?publicUser(user):null;
    },
    logout(token){if(token)db.prepare('DELETE FROM sessions WHERE hash=?').run(digest(token));},
    async changePassword(user,input){
      const row=db.prepare('SELECT * FROM users WHERE id=?').get(user.id);
      if(!await passwordMatches(input.currentPassword,row.password))throw new OrderError('Mật khẩu hiện tại chưa đúng.',401);
      const hash=await passwordHash(input.newPassword);
      store.transaction(()=>{db.prepare('UPDATE users SET password=?,must_change=0 WHERE id=?').run(hash,user.id);db.prepare('DELETE FROM sessions WHERE user_id=?').run(user.id);store.audit(user.id,'password.changed',user.id);});
    },
    async forgot(email){
      const address=emailAddress(email);
      if(!(typeof emailEnabled==='function'?emailEnabled():emailEnabled))throw new OrderError('Shop chưa bật email khôi phục mật khẩu. Ba mẹ liên hệ shop để được hỗ trợ.',503,'EMAIL_UNAVAILABLE');
      const user=db.prepare('SELECT id FROM users WHERE email=?').get(address);
      if(user){
        const token=randomBytes(32).toString('hex');
        store.transaction(()=>{
          db.prepare('DELETE FROM password_tokens WHERE user_id=?').run(user.id);
          db.prepare('INSERT INTO password_tokens VALUES(?,?,?)').run(digest(token),user.id,Date.now()+15*60000);
          queue('email',address,{subject:'TH luxsury · Đặt lại mật khẩu',text:`Bạn vừa yêu cầu đặt lại mật khẩu. Liên kết dùng một lần, có hiệu lực 15 phút:\n${origin}/#reset-password/${token}\nNếu không yêu cầu, bạn có thể bỏ qua thư này.`,sensitive:true},'reset:'+digest(token));
        });
      }
      return {message:'Nếu email đã đăng ký, hướng dẫn đặt lại mật khẩu sẽ được gửi đến hộp thư.'};
    },
    async reset(input){
      if(!/^[a-f0-9]{64}$/.test(input.token||''))throw new OrderError('Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.');
      const hash=await passwordHash(input.password);
      store.transaction(()=>{
        const row=db.prepare('SELECT * FROM password_tokens WHERE hash=? AND expires>?').get(digest(input.token),Date.now());
        if(!row)throw new OrderError('Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.');
        db.prepare('UPDATE users SET password=?,must_change=0 WHERE id=?').run(hash,row.user_id);
        db.prepare('DELETE FROM password_tokens WHERE user_id=?').run(row.user_id);
        db.prepare('DELETE FROM sessions WHERE user_id=?').run(row.user_id);
        store.audit(row.user_id,'password.reset',row.user_id);
      });
    },
    async bootstrap(email,name,password){
      if(db.prepare("SELECT id FROM users WHERE role='admin'").get())throw new OrderError('Đã có quản trị viên. Không tạo lại hoặc ghi đè mật khẩu.',409);
      const hash=await passwordHash(password);const id=randomUUID();
      db.prepare("INSERT INTO users(id,email,name,password,role,must_change,created_at) VALUES(?,?,?,?, 'admin',1,?)").run(id,emailAddress(email),name,hash,new Date().toISOString());
      return id;
    }
  };
}
