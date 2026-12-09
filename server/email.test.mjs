import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { sendGmail, smtpMessage } from './gmail-smtp.mjs';
import { openDatabase } from './database.mjs';
import { loadShop } from './orders.mjs';
import { createNotifications } from './mailer.mjs';
import { createContacts } from './contacts.mjs';
const seed=await loadShop(resolve(import.meta.dirname,'..'));
const input=()=>({requestId:'11111111-2222-4333-8444-555555555555',name:'Khách thử',email:'Customer@Example.test',phone:'0901234567',topic:'product',message:'Tôi muốn hỏi thêm về size bỉm cho bé.',consent:true,website:''});
class FakeSmtp extends EventEmitter{
  constructor(deny=false){super();this.commands=[];this.deny=deny;queueMicrotask(()=>this.emit('data','220 smtp.gmail.com ready\r\n'));}
  setEncoding(){} setTimeout(){} end(){} destroy(){if(!this.closed){this.closed=true;this.emit('close');}}
  write(line){this.commands.push(line);const response=line.startsWith('EHLO')?'250-smtp.gmail.com\r\n250-AUTH PLAIN\r\n250 SIZE 35000000\r\n':line.startsWith('AUTH')?(this.deny?'535 Invalid credentials\r\n':'235 Authenticated\r\n'):line==='DATA\r\n'?'354 Send message\r\n':line==='QUIT\r\n'?'221 Bye\r\n':'250 Accepted\r\n';queueMicrotask(()=>this.emit('data',response));}
}
test('Gmail dùng TLS 465, xác thực rồi mới gửi, không mở kết nối thật trong kiểm thử',async()=>{
  let socket,options;const result=await sendGmail({user:'owner@gmail.com',password:'abcdefghijklmnop',to:'owner@gmail.com',replyTo:'customer@example.test',name:'TH luxsury',subject:'Lời nhắn mới',text:'Nội dung kiểm thử',id:'test-message'},{connect(value){options=value;return socket=new FakeSmtp();}});
  assert.equal(options.host,'smtp.gmail.com');assert.equal(options.port,465);assert.equal(options.rejectUnauthorized,true);assert.equal(result.id,'gmail:test-message');
  assert.ok(socket.commands[1].startsWith('AUTH PLAIN '));assert.ok(socket.commands.some(line=>line.includes('Reply-To: <customer@example.test>')));assert.ok(socket.closed);
});
test('Sai xác thực không gửi nội dung, tiêu đề/địa chỉ không thể chèn lệnh email',async()=>{
  let socket;await assert.rejects(()=>sendGmail({user:'owner@gmail.com',password:'fake-password',to:'owner@gmail.com',subject:'test',text:'private-test-content',id:'x'},{connect(){return socket=new FakeSmtp(true);}}),/SMTP_REJECTED_535/);
  assert.ok(!socket.commands.some(line=>line.includes('private-test-content')));
  assert.throws(()=>smtpMessage({from:'owner@gmail.com\r\nBcc: other@test.com',to:'owner@gmail.com',name:'test',subject:'test',text:'test',id:'x'}),/INVALID_EMAIL/);
  const content='Xin chào\r\n.\r\nBcc: hidden@example.test';
  const wire=smtpMessage({from:'owner@gmail.com',to:'owner@gmail.com',name:'TH luxsury',subject:'Xin chào\r\nBcc: nope@example.test',text:content,id:'x'});
  assert.ok(!wire.includes('\r\nBcc:'));
  assert.equal(Buffer.from(wire.split('\r\n\r\n')[1].replace(/\r\n\.\r\n$/,''),'base64').toString('utf8'),content);
});
test('Lời nhắn lưu một lần, chỉ gửi Gmail chủ shop và dùng email khách làm Reply-To',async()=>{
  const store=openDatabase(':memory:',seed),env={},sent=[];
  const notifications=createNotifications(store,{env,smtpImpl:async message=>{sent.push(message);return{id:'mock-gmail-id'};}}),contacts=createContacts(store,notifications);
  try{
    const first=contacts.submit({...input(),to:'attacker@example.test'});assert.equal(contacts.submit(input()).id,first.id);assert.equal(contacts.unread(),1);assert.equal(contacts.list().length,1);
    await notifications.processQueue();assert.equal(sent.length,0);assert.equal(store.db.prepare('SELECT status FROM outbox').get().status,'pending');
    env.GMAIL_USER='owner@gmail.com';env.GMAIL_APP_PASSWORD='fake-app-password';assert.equal(notifications.emailEnabled,true);
    await notifications.processQueue();assert.equal(sent.length,1);assert.equal(sent[0].to,seed.config.email);assert.equal(sent[0].replyTo,'customer@example.test');assert.equal(contacts.list()[0].notificationStatus,'submitted');
    contacts.markRead(first.id,{id:'admin'});assert.equal(contacts.unread(),0);
    assert.throws(()=>contacts.submit({...input(),message:'Nội dung đã thay đổi'}),error=>error.status===409);
  }finally{await notifications.stop();store.close();}
});
test('Tin rác, thiếu đồng ý hoặc địa chỉ email chèn dòng không được lưu/gửi',()=>{
  const store=openDatabase(':memory:',seed),contacts=createContacts(store,createNotifications(store));
  try{for(const change of [{consent:false},{website:'spam.example'},{email:'a@example.test\nBcc: b@example.test'},{message:'a'},{topic:'constructor'}])assert.throws(()=>contacts.submit({...input(),...change}));assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM contacts').get().n,0);assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM outbox').get().n,0);}finally{store.close();}
});
