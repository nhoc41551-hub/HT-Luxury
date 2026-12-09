import { randomUUID } from 'node:crypto';
import { digest, emailAddress } from './accounts.mjs';
import { OrderError } from './orders.mjs';

const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const topics={product:'Tư vấn sản phẩm',order:'Hỗ trợ đơn hàng',returns:'Đổi trả',other:'Lời nhắn khác'};
function clean(value,max,min=0){if(typeof value!=='string'||value.length>max)throw new OrderError('Nội dung chưa hợp lệ.');const result=value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').replace(/\r\n?/g,'\n').trim();if(result.length<min)throw new OrderError('Vui lòng điền đủ thông tin lời nhắn.');return result;}
export function createContacts(store,notifications){
  return {
    submit(input){
      if(!uuid.test(input.requestId||'')||input.consent!==true||input.website)throw new OrderError('Vui lòng kiểm tra thông tin gửi.');
      const name=clean(input.name,80,2).replace(/\n/g,' '),email=emailAddress(input.email),message=clean(input.message,3000,5),phone=clean(input.phone||'',20).replace(/[\s().-]/g,'');
      if(phone&&!/^(?:0|\+84)\d{9}$/.test(phone))throw new OrderError('Số điện thoại chưa hợp lệ.');
      if(!Object.hasOwn(topics,input.topic))throw new OrderError('Chủ đề chưa hợp lệ.');
      const data={name,email,phone,topic:input.topic,message};const fingerprint=digest(JSON.stringify(data));
      return store.transaction(()=>{
        const existing=store.db.prepare('SELECT id,fingerprint FROM contacts WHERE request_id=?').get(input.requestId);
        if(existing){if(existing.fingerprint!==fingerprint)throw new OrderError('Nội dung lời nhắn đã thay đổi. Vui lòng gửi lại.',409);return {received:true,id:existing.id};}
        const id=randomUUID(),now=new Date().toISOString();
        store.db.prepare('INSERT INTO contacts(id,request_id,fingerprint,data,created_at) VALUES(?,?,?,?,?)').run(id,input.requestId,fingerprint,JSON.stringify(data),now);
        const shop=store.readSetting('shop');
        const body=[shop.name+' · LỜI NHẮN MỚI','Mã: '+id,'Họ tên: '+name,'Email: '+email,'Điện thoại: '+(phone||'Không cung cấp'),'Chủ đề: '+topics[input.topic],'','NỘI DUNG:',message,'','Nhấn Trả lời trong Gmail để phản hồi khách. Lời nhắn cũng được lưu trong trang quản trị.'].join('\n');
        notifications.queueMail(shop.email,shop.name+' · '+topics[input.topic]+' từ '+name,body,'contact:'+id,email);
        return {received:true,id};
      });
    },
    list(){return store.db.prepare("SELECT c.*,o.status AS notification_status FROM contacts c LEFT JOIN outbox o ON o.dedupe='contact:'||c.id ORDER BY c.created_at DESC LIMIT 100").all().map(row=>({id:row.id,...JSON.parse(row.data),status:row.status,createdAt:row.created_at,notificationStatus:row.notification_status||'pending'}));},
    unread(){return store.db.prepare("SELECT COUNT(*) AS n FROM contacts WHERE status='new'").get().n;},
    markRead(id,admin){if(!uuid.test(id))throw new OrderError('Không tìm thấy lời nhắn.',404);const result=store.db.prepare("UPDATE contacts SET status='read' WHERE id=?").run(id);if(!result.changes)throw new OrderError('Không tìm thấy lời nhắn.',404);store.audit(admin.id,'contact.read',id);return {ok:true};}
  };
}
