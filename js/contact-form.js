'use strict';
(() => {
  const form=document.querySelector('#contact-message-form');if(!form)return;
  const feedback=document.querySelector('#contact-message-feedback'),preview=document.querySelector('#contact-message-preview'),details=document.querySelector('#contact-draft-preview'),copyButton=document.querySelector('#contact-copy-message');
  function show(message){feedback.textContent=message;feedback.hidden=false;}
  function draft(){const value=name=>form.querySelector('[name='+name+']').value;return contactDraftText({name:value('name'),phone:value('phone'),topic:value('topic'),message:value('message')});}
  function updateLinks(){
    const text=draft();preview.value=text;
    document.querySelectorAll('[data-contact-zalo]').forEach(link=>{link.href=contactZaloUrl();});
    document.querySelectorAll('[data-contact-sms]').forEach(link=>{link.href=contactSmsUrl(text);});
    document.querySelectorAll('[data-contact-number]').forEach(el=>{el.textContent=contactPhoneNumber();});
  }
  form.addEventListener('submit',event=>event.preventDefault());
  form.addEventListener('input',updateLinks);form.addEventListener('change',updateLinks);
  document.addEventListener('shop:ready',updateLinks);updateLinks();
  copyButton.addEventListener('click',async()=>{
    updateLinks();copyButton.disabled=true;
    try{
      if(!navigator.clipboard?.writeText)throw new Error('CLIPBOARD_UNAVAILABLE');
      await navigator.clipboard.writeText(preview.value);
      show('Đã sao chép lời nhắn. Mở Zalo hoặc SMS, dán nội dung và nhấn Gửi trong ứng dụng.');
    }catch{
      details.open=true;preview.focus();preview.select();preview.setSelectionRange(0,preview.value.length);
      show('Hãy sao chép nội dung đang được chọn bên dưới, sau đó dán vào Zalo hoặc SMS để gửi.');
    }finally{copyButton.disabled=false;}
  });
  document.querySelectorAll('[data-contact-zalo]').forEach(link=>link.addEventListener('click',()=>{
    show('Trong Zalo, mở cuộc trò chuyện với '+contactPhoneNumber()+', dán lời nhắn rồi nhấn Gửi. Nội dung trên website vẫn được giữ nguyên.');
  }));
  document.querySelectorAll('[data-contact-sms]').forEach(link=>link.addEventListener('click',()=>{
    show('Nhấn Gửi trong ứng dụng tin nhắn để gửi SMS tới '+contactPhoneNumber()+'. Nếu nội dung chưa tự điền, hãy dùng nút Sao chép lời nhắn rồi dán vào SMS.');
  }));
})();
