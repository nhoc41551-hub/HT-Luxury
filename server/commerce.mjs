import { createHmac, randomUUID } from 'node:crypto';
import { OrderError, validateOrder, notificationText } from './orders.mjs';
import { digest, emailAddress } from './accounts.mjs';

const steps={new:['confirmed','cancelled'],confirmed:['packing','cancelled'],packing:['shipped','cancelled'],shipped:['delivered'],delivered:['returned'],cancelled:[],returned:[]};
export const fulfilmentLabels={new:'Mới đặt',confirmed:'Đã xác nhận',packing:'Đang chuẩn bị',shipped:'Đang giao',delivered:'Đã giao',cancelled:'Đã hủy',returned:'Đã nhận hàng trả'};
function text(value,max=300){if(typeof value!=='string'||value.length>max)throw new OrderError('Thông tin chưa hợp lệ.');return value.replace(/[\u0000-\u001f\u007f]/g,' ').trim();}
function integer(value,max=1000000000){if(!Number.isSafeInteger(value)||value<0||value>max)throw new OrderError('Giá trị số chưa hợp lệ.');return value;}
function requestFingerprint(input){
  const clean=value=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f]/g,' ').trim():'';
  const customer=Object.fromEntries(['name','phone','email','province','ward','address'].map(key=>[key,clean(input.customer?.[key])]));
  customer.phone=customer.phone.replace(/[\s().-]/g,'');customer.email=customer.email.toLowerCase();
  return digest(JSON.stringify({customer,note:clean(input.note),payment:input.payment,delivery:input.delivery,items:Array.isArray(input.items)?input.items.map(({id,qty})=>({id,qty})):[],promoCode:input.promoCode||null,total:input.total}));
}

export function createCommerce(store,notifications,{origin}){
  const {db}=store;
  const tokenFor=row=>createHmac('sha256',store.readSetting('secret')).update(row.id+':'+row.fingerprint).digest('hex');
  const find=id=>db.prepare('SELECT * FROM orders WHERE id=?').get(id);
  function view(row,includeToken=false){
    const data=JSON.parse(row.data);
    const result={...data,accountId:row.user_id,fulfilment:row.fulfilment,paymentStatus:row.payment_status,refundStatus:row.refund_status,tracking:row.tracking,courier:row.courier,cancelReason:row.cancel_reason,version:row.version,shopDelivery:{status:'received'},status:data.payment==='transfer'?'awaiting-transfer':'awaiting-cod'};
    if(data.requiresConfirmation){result.status='awaiting-shop-confirmation';result.bankTransfer=null;}
    delete result.reservations;
    if(includeToken)result.receiptToken=tokenFor(row);
    return result;
  }
  function canRead(row,user,token){return Boolean(row&&(user?.role==='admin'||(row.user_id&&row.user_id===user?.id)||(typeof token==='string'&&/^[a-f0-9]{64}$/.test(token)&&digest(token)===digest(tokenFor(row)))));}
  function queueOrder(row,event='created'){
    const order=view(row);const settings=store.readSetting('shop');
    const receipt=`${origin}/#receipt/${order.id}?access=${tokenFor(row)}`;
    const state=`Trạng thái: ${fulfilmentLabels[row.fulfilment]}. Thanh toán: ${row.payment_status==='paid'?'Shop đã xác nhận nhận tiền':row.payment_status==='refunded'?'Shop đã xác nhận hoàn tiền':'Chưa xác nhận nhận tiền'}.`;
    const body=notificationText(order,settings.name)+'\n'+state+(order.requiresConfirmation?'\nĐÂY LÀ YÊU CẦU ĐẶT HÀNG: chờ shop xác nhận hàng, giá và phí giao; chưa chuyển tiền.':'')+'\nXem biên lai và trạng thái: '+receipt+'\nLiên hệ: '+settings.email+' · '+settings.phone;
    notifications.queueMail(order.customer.email,settings.name+' · '+(event==='created'?'Đã nhận đơn ':'Cập nhật đơn ')+order.id,body,`${event}:customer:${row.id}:${row.version}`);
    if(event==='created'){
      notifications.queueMail(settings.email,settings.name+' · Đơn hàng mới '+order.id,body,`created:owner:${row.id}`);
      notifications.queueZalo(notificationText(order,settings.name),`created:zalo:${row.id}`);
    }
  }
  function publicCatalog(){const settings=store.readSetting('shop');return {settings,products:store.catalog().map(p=>({...p,canPurchase:Boolean(settings.checkoutEnabled&&p.active&&p.stock>0),canRequest:Boolean(!settings.checkoutEnabled&&settings.acceptOrderRequests)})),emailEnabled:notifications.emailEnabled};}
  function reserveNeeds(items,catalog){
    const needs=new Map();for(const item of items){const product=catalog.find(p=>p.id===item.id);const units=item.qty*(product.baseProductId?product.quantity:1);needs.set(product.stockSource,(needs.get(product.stockSource)||0)+units);}return [...needs].map(([id,qty])=>({id,qty}));
  }
  return {
    publicCatalog,
    submit(input,user){
      if(!input||!/^[a-f0-9]{64}$/.test(input.requestToken||''))throw new OrderError('Mã bảo vệ yêu cầu đặt hàng chưa hợp lệ.');
      return store.transaction(()=>{
        const existing=find(input.id);
        if(existing){
          if(existing.request_hash!==digest(input.requestToken))throw new OrderError('Mã đơn đã được sử dụng.',409,'ID_CONFLICT');
          if(existing.fingerprint!==requestFingerprint(input))throw new OrderError('Nội dung đơn đã thay đổi. Vui lòng tạo mã đơn mới.',409,'ID_CONFLICT');
          return {received:true,orderId:existing.id,order:view(existing,true),notification:{status:'stored'}};
        }
        const settings=store.readSetting('shop');
        if(!settings.checkoutEnabled&&!settings.acceptOrderRequests)throw new OrderError('Shop đang tạm ngừng nhận đơn. Ba mẹ vui lòng liên hệ shop.',503,'SHOP_CLOSED');
        const catalog=store.catalog();
        const {order}=validateOrder(input,{products:catalog,config:{bankTransfer:settings.bank}},settings);
        const fingerprint=requestFingerprint(input);
        if(order.customer.email)order.customer.email=emailAddress(order.customer.email);
        order.requiresConfirmation=Boolean(!settings.checkoutEnabled&&settings.acceptOrderRequests);
        if(order.requiresConfirmation)order.bankTransfer=null;
        else for(const item of order.items){const product=catalog.find(p=>p.id===item.id);if(!product.active)throw new OrderError('Một sản phẩm chưa mở bán. Ba mẹ cập nhật lại giỏ hàng.',409,'UNAVAILABLE');}
        const reservations=order.requiresConfirmation?[]:reserveNeeds(order.items,catalog);
        for(const item of reservations){
          const changed=db.prepare('UPDATE products SET stock=stock-?,version=version+1 WHERE id=? AND stock>=?').run(item.qty,item.id,item.qty);
          if(changed.changes!==1)throw new OrderError('Số lượng còn lại không đủ cho giỏ hàng. Vui lòng cập nhật số lượng.',409,'OUT_OF_STOCK');
          db.prepare('INSERT INTO stock_events VALUES(?,?,?,?,?,?,?)').run(randomUUID(),item.id,-item.qty,'order-reserved',order.id,user?.id||'guest',new Date().toISOString());
        }
        order.reservations=reservations;
        db.prepare('INSERT INTO orders(id,user_id,request_hash,fingerprint,data,created_at) VALUES(?,?,?,?,?,?)').run(order.id,user?.id||null,digest(input.requestToken),fingerprint,JSON.stringify(order),order.createdAt);
        const row=find(order.id);queueOrder(row);
        return {received:true,orderId:order.id,order:view(row,true),notification:{status:'stored'}};
      });
    },
    // Khởi tạo bên dưới để phép tính dùng chính sách đã chốt của shop.
    create(input,user){
      return this.submit(input,user);
    },
    get(id,user,token){const row=find(id);if(!canRead(row,user,token))throw new OrderError('Không tìm thấy đơn hoặc bạn chưa có quyền xem.',404,'NOT_FOUND');return view(row,true);},
    accountOrders(user){return db.prepare('SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC LIMIT 100').all(user.id).map(row=>view(row,true));},
    adminOrders({page=1,status='',search=''}={}){
      const rows=db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all().filter(row=>(!status||row.fulfilment===status)&&(!search||[row.id,JSON.parse(row.data).customer.name,JSON.parse(row.data).customer.phone].join(' ').toLowerCase().includes(search.toLowerCase())));
      return {orders:rows.slice((page-1)*30,page*30).map(row=>view(row,true)),total:rows.length,page};
    },
    requestCancel(id,user,token,reason){
      const row=find(id);if(!canRead(row,user,token))throw new OrderError('Không tìm thấy đơn.',404);
      if(!['new','confirmed','packing'].includes(row.fulfilment))throw new OrderError('Đơn đã chuyển sang giao hàng. Vui lòng liên hệ shop.',409);
      const data=JSON.parse(row.data);data.cancelRequest=text(reason,300);if(data.cancelRequest.length<5)throw new OrderError('Vui lòng ghi lý do từ 5 ký tự.');
      db.prepare('UPDATE orders SET data=?,version=version+1 WHERE id=?').run(JSON.stringify(data),id);
      store.audit(user?.id||'guest','order.cancel-request',id);
      return view(find(id),true);
    },
    updateOrder(id,input,admin){
      return store.transaction(()=>{
        const row=find(id);if(!row)throw new OrderError('Không tìm thấy đơn.',404);
        if(input.version!==row.version)throw new OrderError('Đơn vừa được cập nhật. Tải lại trước khi lưu.',409,'STALE_VERSION');
        const data=JSON.parse(row.data);let fulfilment=row.fulfilment,payment=row.payment_status,refund=row.refund_status,restocked=row.restocked;
        let reason=row.cancel_reason,tracking=row.tracking,courier=row.courier;
        if(input.action==='status'){
          if(!steps[fulfilment]?.includes(input.fulfilment))throw new OrderError('Không thể chuyển sang trạng thái này.',409);
          fulfilment=input.fulfilment;
          if(fulfilment==='confirmed'&&data.requiresConfirmation){
            if(input.confirmRequest!==true)throw new OrderError('Cần xác nhận đã chốt hàng, giá và phí với khách.',400,'REQUEST_CONFIRMATION_REQUIRED');
            const settings=store.readSetting('shop'),catalog=store.catalog();
            const validated=validateOrder(data,{products:catalog,config:{bankTransfer:settings.bank}},settings).order;
            for(const item of data.items){const product=catalog.find(p=>p.id===item.id);if(!product?.active)throw new OrderError('Cần chốt giá và nguồn hàng của các sản phẩm trước khi xác nhận.',409,'UNAVAILABLE');}
            const reservations=reserveNeeds(data.items,catalog);
            for(const item of reservations){
              const changed=db.prepare('UPDATE products SET stock=stock-?,version=version+1 WHERE id=? AND stock>=?').run(item.qty,item.id,item.qty);
              if(changed.changes!==1)throw new OrderError('Chưa đủ tồn kho để xác nhận. Cập nhật hàng thực tế trước.',409,'OUT_OF_STOCK');
              db.prepare('INSERT INTO stock_events VALUES(?,?,?,?,?,?,?)').run(randomUUID(),item.id,-item.qty,'request-confirmed',id,admin.id,new Date().toISOString());
            }
            data.requiresConfirmation=false;data.reservations=reservations;data.bankTransfer=validated.bankTransfer||null;data.confirmedAt=new Date().toISOString();
          }
          if(fulfilment==='shipped'){tracking=text(input.tracking||'',100);courier=text(input.courier||'',80);if(!tracking||!courier)throw new OrderError('Cần đơn vị giao hàng và mã vận đơn.');}
          if(['cancelled','returned'].includes(fulfilment)){
            reason=text(input.reason||'',300);if(reason.length<5)throw new OrderError('Cần lý do hủy/nhận trả từ 5 ký tự.');
            if(fulfilment==='returned'&&input.goodsReceived!==true)throw new OrderError('Phải xác nhận đã nhận lại hàng.');
            if(!restocked){for(const item of data.reservations||[]){db.prepare('UPDATE products SET stock=stock+?,version=version+1 WHERE id=?').run(item.qty,item.id);db.prepare('INSERT INTO stock_events VALUES(?,?,?,?,?,?,?)').run(randomUUID(),item.id,item.qty,fulfilment,id,admin.id,new Date().toISOString());}restocked=1;}
            if(payment==='paid')refund='pending';
          }
        }else if(input.action==='payment'){
          if(data.requiresConfirmation)throw new OrderError('Đơn yêu cầu chưa được shop xác nhận, chưa thể ghi nhận thanh toán.',409,'ORDER_NOT_CONFIRMED');
          if(input.confirmed!==true||input.amount!==data.total||text(input.reference||'',120).length<3)throw new OrderError('Cần xác nhận đã kiểm tra giao dịch, đúng số tiền và mã đối chiếu.');
          if(input.paymentStatus==='paid'){
            if(payment!=='unpaid'||['cancelled','returned'].includes(fulfilment))throw new OrderError('Không thể xác nhận tiền cho trạng thái đơn này.',409);
            payment='paid';
          }else if(input.paymentStatus==='refunded'){
            if(payment!=='paid'||refund!=='pending')throw new OrderError('Đơn chưa có yêu cầu hoàn tiền phù hợp.',409);
            payment='refunded';refund='completed';
          }else throw new OrderError('Trạng thái thanh toán không hợp lệ.');
          store.audit(admin.id,'payment.manual-confirmation',id,{status:payment,amount:input.amount,reference:input.reference});
        }else throw new OrderError('Thao tác không hợp lệ.');
        db.prepare('UPDATE orders SET data=?,fulfilment=?,payment_status=?,refund_status=?,restocked=?,cancel_reason=?,tracking=?,courier=?,version=version+1 WHERE id=?').run(JSON.stringify(data),fulfilment,payment,refund,restocked,reason,tracking,courier,id);
        store.audit(admin.id,'order.updated',id,{fulfilment,payment,reason});queueOrder(find(id),'updated');
        return view(find(id),true);
      });
    },
    updateProduct(id,input,admin){
      return store.transaction(()=>{
        const row=db.prepare('SELECT * FROM products WHERE id=?').get(id);if(!row)throw new OrderError('Không tìm thấy sản phẩm.',404);
        if(input.version!==row.version)throw new OrderError('Tồn kho/giá vừa thay đổi. Vui lòng tải lại.',409,'STALE_VERSION');
        const product=JSON.parse(row.data);const price=integer(input.price);if(price<1000)throw new OrderError('Giá bán tối thiểu 1.000đ.');
        const stock=product.baseProductId?row.stock:integer(input.stock,1000000);
        if(typeof input.active!=='boolean')throw new OrderError('Trạng thái mở bán chưa hợp lệ.');
        db.prepare('UPDATE products SET price=?,stock=?,active=?,version=version+1 WHERE id=?').run(price,stock,input.active?1:0,id);
        if(stock!==row.stock)db.prepare('INSERT INTO stock_events VALUES(?,?,?,?,?,?,?)').run(randomUUID(),id,stock-row.stock,'admin-adjustment',null,admin.id,new Date().toISOString());
        store.audit(admin.id,'product.updated',id,{price,stock,active:input.active});
        return store.catalog().find(p=>p.id===id);
      });
    },
    updateSettings(input,admin){
      const old=store.readSetting('shop');const next={...old};
      for(const key of ['name','address','factoryAddress','deliveryText','returnsText'])if(key in input)next[key]=text(input[key],key.endsWith('Text')?3000:250);
      if('email'in input)next.email=emailAddress(input.email);
      if('phone'in input){next.phone=text(input.phone,20);if(!/^0\d{9}$/.test(next.phone))throw new OrderError('Số điện thoại shop chưa hợp lệ.');}
      for(const key of ['shippingFee','freeShippingFrom','expressExtra','promoMinimum','promoDiscount'])if(key in input)next[key]=integer(input[key]);
      for(const key of ['checkoutEnabled','acceptOrderRequests','addressConfirmed','policiesConfirmed'])if(key in input){if(typeof input[key]!=='boolean')throw new OrderError('Cấu hình chưa hợp lệ.');next[key]=input[key];}
      if('bankAccountName'in input)next.bank={...old.bank,accountName:text(input.bankAccountName,100)};
      if(!next.name)throw new OrderError('Cần tên cửa hàng.');
      if(next.checkoutEnabled&&(!next.addressConfirmed||next.address.length<5||!next.policiesConfirmed))throw new OrderError('Cần địa chỉ thực tế và xác nhận chính sách trước khi mở bán.');
      if(next.checkoutEnabled&&(next.deliveryText.length<10||next.returnsText.length<20))throw new OrderError('Cần nội dung giao hàng và đổi trả đầy đủ trước khi mở bán.');
      store.transaction(()=>{store.putSetting('shop',next);store.audit(admin.id,'settings.updated','shop');});return next;
    },
    stats(){return {orders:db.prepare('SELECT COUNT(*) AS n FROM orders').get().n,newOrders:db.prepare("SELECT COUNT(*) AS n FROM orders WHERE fulfilment='new'").get().n,paidRevenue:db.prepare("SELECT COALESCE(SUM(json_extract(data,'$.total')),0) AS n FROM orders WHERE payment_status='paid'").get().n,customers:db.prepare("SELECT COUNT(*) AS n FROM users WHERE role='customer'").get().n,pendingMessages:db.prepare("SELECT COUNT(*) AS n FROM outbox WHERE status IN ('pending','retrying')").get().n};},
    tokenFor,view,queueOrder
  };
}
