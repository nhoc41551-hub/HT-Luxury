import tls from 'node:tls';

function address(value){
  const email=String(value||'').trim();
  if(email.length>254||!/^[^\s<>@,;:"\\]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email))throw new Error('INVALID_EMAIL');
  return email;
}
const encodedHeader=value=>Array.from(String(value||'').replace(/[\r\n]/g,' ')).join('').match(/[\s\S]{1,10}/gu)?.map(part=>'=?UTF-8?B?'+Buffer.from(part).toString('base64')+'?=').join('\r\n ')||'';
export function smtpMessage({from,to,replyTo,name,subject,text,id}){
  from=address(from);to=address(to);replyTo=address(replyTo||from);
  const messageId=String(id).replace(/[^a-z0-9._-]/gi,'')+'@'+from.split('@')[1];
  const body=Buffer.from(String(text),'utf8').toString('base64').match(/.{1,76}/g)?.join('\r\n')||'';
  return ['Date: '+new Date().toUTCString(),'Message-ID: <'+messageId+'>','From: '+encodedHeader(name)+' <'+from+'>','To: <'+to+'>','Reply-To: <'+replyTo+'>','Subject: '+encodedHeader(subject),'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',''+body].join('\r\n')+'\r\n.\r\n';
}
export async function sendGmail({user,password,to,replyTo,name,subject,text,id},{connect=tls.connect}={}){
  address(user);address(to);if(replyTo)address(replyTo);
  const socket=connect({host:'smtp.gmail.com',port:465,servername:'smtp.gmail.com',rejectUnauthorized:true,minVersion:'TLSv1.2'});
  socket.setEncoding('utf8');socket.setTimeout(15000,()=>socket.destroy(new Error('SMTP_TIMEOUT')));
  let buffer='',lines=[],failure;const replies=[],readers=[];
  const fail=error=>{failure=error;while(readers.length)readers.shift().reject(error);};
  socket.on('error',fail);socket.on('close',()=>fail(new Error('SMTP_CLOSED')));
  socket.on('data',chunk=>{
    buffer+=chunk;if(buffer.length>65536){socket.destroy(new Error('SMTP_RESPONSE_TOO_LARGE'));return;}
    let end;while((end=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,end).replace(/\r$/,'');buffer=buffer.slice(end+1);lines.push(line);if(/^\d{3} /.test(line)){const reply={code:Number(line.slice(0,3)),lines};lines=[];if(readers.length)readers.shift().resolve(reply);else replies.push(reply);}}
  });
  const read=()=>{if(replies.length)return Promise.resolve(replies.shift());if(failure)return Promise.reject(failure);return new Promise((resolve,reject)=>readers.push({resolve,reject}));};
  const expect=async codes=>{const reply=await read();if(!codes.includes(reply.code))throw new Error('SMTP_REJECTED_'+reply.code);return reply;};
  const command=async(line,codes)=>{socket.write(line+'\r\n');return expect(codes);};
  try{
    await expect([220]);await command('EHLO th-luxsury.local',[250]);
    const auth=Buffer.from('\0'+user+'\0'+String(password).replace(/\s+/g,''),'utf8').toString('base64');
    await command('AUTH PLAIN '+auth,[235]);
    await command('MAIL FROM:<'+user+'>',[250]);await command('RCPT TO:<'+address(to)+'>',[250,251]);await command('DATA',[354]);
    socket.write(smtpMessage({from:user,to,replyTo,name,subject,text,id}));const accepted=await expect([250]);
    try{await command('QUIT',[221]);}catch{/* DATA đã được máy chủ chấp nhận, không gửi lặp vì lỗi QUIT. */}
    return {id:'gmail:'+String(id),response:accepted.code};
  }finally{socket.end();socket.destroy();}
}
