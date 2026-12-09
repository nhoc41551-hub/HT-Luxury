import { sendGmail } from './gmail-smtp.mjs';
export function createNotifications(store,{env={},fetchImpl=fetch,smtpImpl=sendGmail}={}){
  const gmailEnabled=()=>Boolean(env.GMAIL_USER&&env.GMAIL_APP_PASSWORD);
  const emailEnabled=()=>gmailEnabled()||Boolean(env.RESEND_API_KEY&&env.EMAIL_FROM);
  const zaloEnabled=Boolean(env.ZALO_BOT_TOKEN&&env.ZALO_OWNER_CHAT_ID);
  let working=null,stopped=false;
  function queueMail(to,subject,text,key,replyTo){if(to)store.queue('email',to,{subject,text,...(replyTo?{replyTo}:{})},key);}
  function queueZalo(text,key){if(zaloEnabled)store.queue('zalo',env.ZALO_OWNER_CHAT_ID,{text:text.slice(0,2000)},key);}
  async function processQueue(){
    if(stopped||working)return working;
    working=(async()=>{
      const kinds=[...(emailEnabled()?['email']:[]),...(zaloEnabled?['zalo']:[])];if(!kinds.length)return;
      const rows=store.db.prepare("SELECT * FROM outbox WHERE status IN ('pending','retrying') AND next_at<=? AND kind IN ("+kinds.map(()=>'?').join(',')+") ORDER BY created_at LIMIT 20").all(Date.now(),...kinds);
      for(const row of rows){
        if(stopped)break;
        const payload=JSON.parse(row.payload);
        if(payload.sensitive){
          const token=payload.text.match(/reset-password\/([a-f0-9]{64})/);
          if(token){const {digest}=await import('./accounts.mjs');if(!store.db.prepare('SELECT hash FROM password_tokens WHERE hash=? AND expires>?').get(digest(token[1]),Date.now())){store.db.prepare("UPDATE outbox SET status='expired',payload='{}' WHERE id=?").run(row.id);continue;}}
        }
        try{
          let response;
          if(row.kind==='email'&&gmailEnabled()){
            const accepted=await smtpImpl({user:env.GMAIL_USER,password:env.GMAIL_APP_PASSWORD,to:row.recipient,replyTo:payload.replyTo||store.readSetting('shop').email,name:store.readSetting('shop').name,subject:payload.subject,text:payload.text,id:row.id});
            if(!accepted?.id)throw new Error('SMTP_REJECTED');
            store.db.prepare("UPDATE outbox SET status='submitted',attempts=attempts+1,provider_id=?,payload=CASE WHEN ? THEN '{}' ELSE payload END,last_error=NULL WHERE id=?").run(String(accepted.id),payload.sensitive?1:0,row.id);
            continue;
          }
          if(row.kind==='email'){
            if(!emailEnabled())continue;
            response=await fetchImpl('https://api.resend.com/emails',{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.RESEND_API_KEY,'Idempotency-Key':'th-'+row.id},body:JSON.stringify({from:env.EMAIL_FROM,to:[row.recipient],reply_to:payload.replyTo||store.readSetting('shop').email,subject:payload.subject,text:payload.text})});
          }else{
            if(!zaloEnabled)continue;
            response=await fetchImpl('https://bot-api.zaloplatforms.com/bot'+encodeURIComponent(env.ZALO_BOT_TOKEN).replace(/%3A/gi,':')+'/sendMessage',{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:row.recipient,text:payload.text})});
          }
          const result=await response.json();const id=row.kind==='email'?result.id:result.ok===true?result.result?.message_id:null;
          if(!response.ok||!id)throw new Error('PROVIDER_REJECTED');
          store.db.prepare("UPDATE outbox SET status='submitted',attempts=attempts+1,provider_id=?,payload=CASE WHEN ? THEN '{}' ELSE payload END,last_error=NULL WHERE id=?").run(String(id),payload.sensitive?1:0,row.id);
        }catch{
          const attempts=row.attempts+1;store.db.prepare("UPDATE outbox SET status='retrying',attempts=?,next_at=?,last_error='DELIVERY_FAILED' WHERE id=?").run(attempts,Date.now()+Math.min(3600000,60000*2**Math.min(attempts-1,6)),row.id);
        }
      }
    })();
    try{await working;}finally{working=null;}
  }
  return {get emailEnabled(){return emailEnabled();},get emailProvider(){return gmailEnabled()?'Gmail':emailEnabled()?'Resend':null;},zaloEnabled,queueMail,queueZalo,processQueue,async stop(){stopped=true;if(working)await working;}};
}
