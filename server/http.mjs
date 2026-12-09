import http from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { dirname, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadShop, OrderError } from './orders.mjs';
import { openDatabase } from './database.mjs';
import { createAccounts } from './accounts.mjs';
import { createCommerce } from './commerce.mjs';
import { createNotifications } from './mailer.mjs';
import { sitePages, findSitePage, renderSitePage } from './site-pages.mjs';
import { createContacts } from './contacts.mjs';
import { randomUUID } from 'node:crypto';

const defaultRoot=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export async function createShopServer({env=process.env,root=defaultRoot,fetchImpl,filename}={}){
  root=await realpath(resolve(root));
  const port=Number(env.PORT||3000),origin=new URL(env.PUBLIC_ORIGIN||env.RENDER_EXTERNAL_URL||'http://localhost:'+port).origin;
  const secure=origin.startsWith('https:'),cookieName=secure?'__Host-th_session':'th_session';
  const seed=await loadShop(root);
  const store=openDatabase(filename||resolve(root,env.DATABASE_PATH||'server-data/shop.sqlite'),seed,{acceptOrderRequests:env.INITIAL_ACCEPT_ORDER_REQUESTS==='true'});
  const notifications=createNotifications(store,{env,fetchImpl});
  const accounts=createAccounts(store,{emailEnabled:()=>notifications.emailEnabled,origin});
  if(env.ADMIN_INITIAL_PASSWORD&&!store.db.prepare("SELECT id FROM users WHERE role='admin'").get()){
    try{await accounts.bootstrap(env.ADMIN_EMAIL||seed.config.email,'Chủ shop TH luxsury',env.ADMIN_INITIAL_PASSWORD);}
    catch(error){store.close();throw error;}
  }
  const contacts=createContacts(store,notifications);
  const commerce=createCommerce(store,notifications,{origin});
  const limits=new Map();
  const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.ico':'image/x-icon'};
  const json=(res,status,body,extraHeaders={})=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...extraHeaders});res.end(JSON.stringify(body));};
  const allowedOrigins=new Set([origin,...String(env.ALLOWED_ORIGINS||'').split(',').map(value=>value.trim()).filter(Boolean)]);
  const corsHeaders=req=>{
    const requestOrigin=String(req.headers.origin||'');
    if(!allowedOrigins.has(requestOrigin))return {};
    return {'Access-Control-Allow-Origin':requestOrigin,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Methods':'GET, POST, PATCH, OPTIONS','Access-Control-Allow-Headers':'Content-Type, X-Order-Token','Vary':'Origin'};
  };
  const inferWebchuCategory=name=>{const s=String(name||'').toLowerCase();if(s.includes('bỉm')||s.includes('tã'))return 'Bỉm';if(s.includes('sữa'))return 'Sữa';if(s.includes('giấy')||s.includes('khăn'))return 'Giấy & Khăn ướt';if(s.includes('combo'))return 'Combo';return 'Khác';};
  const webchuOrderPayload=(order,eventType='order',extra={})=>({
    eventType,
    orderId:order.id,
    customerName:order.customer?.name||'Khách đặt hàng',
    phone:order.customer?.phone||'',
    email:order.customer?.email||'',
    address:[order.customer?.address,order.customer?.ward,order.customer?.province].filter(Boolean).join(', '),
    delivery:order.delivery||'standard',
    deliveryType:order.delivery==='express'?'Giao hàng ưu tiên (Ship nhanh)':'Giao hàng tiêu chuẩn (Ship)',
    isShippingOrder:true,
    payment:order.payment||'cod',
    total:order.total||0,
    note:order.note||'',
    fulfilment:order.fulfilment||'new',
    courier:order.courier||'',
    tracking:order.tracking||'',
    items:(order.items||[]).map(item=>({category:inferWebchuCategory(item.name),name:item.name,quantity:item.qty,unitPrice:item.price})),
    ...extra
  });
  const sameSite=secure&&allowedOrigins.size>1?'None':'Lax';
  const cookie=(res,token,seconds)=>res.setHeader('Set-Cookie',`${cookieName}=${token}; Path=/; HttpOnly; SameSite=${sameSite}; Max-Age=${seconds}${secure?'; Secure':''}`);
  const identity=req=>{const pair=String(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='));return pair?.slice(cookieName.length+1)||'';};
  const requireUser=req=>{const user=accounts.session(identity(req));if(!user)throw new OrderError('Vui lòng đăng nhập.',401,'LOGIN_REQUIRED');return user;};
  function requireAdmin(req){const user=requireUser(req);if(user.role!=='admin')throw new OrderError('Bạn chưa có quyền quản trị.',403,'FORBIDDEN');if(user.mustChangePassword)throw new OrderError('Cần đổi mật khẩu quản trị ban đầu.',403,'PASSWORD_CHANGE_REQUIRED');return user;}
  async function readJSON(req){
    if(!allowedOrigins.has(String(req.headers.origin||''))||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw new OrderError('Yêu cầu không hợp lệ.',403,'ORIGIN_NOT_ALLOWED');
    let length=0;const chunks=[];for await(const chunk of req){length+=chunk.length;if(length>65536)throw new OrderError('Dữ liệu quá lớn.',413);chunks.push(chunk);}
    try{const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!body||Array.isArray(body)||typeof body!=='object')throw new Error();return body;}catch{throw new OrderError('Dữ liệu JSON chưa hợp lệ.');}
  }
  function rate(req,path){
    const ip=env.TRUST_PROXY==='true'?String(req.headers['x-forwarded-for']||req.socket.remoteAddress).split(',')[0].trim():req.socket.remoteAddress;
    const auth=/^\/api\/auth\/(login|register|forgot|reset)$/.test(path),order=path==='/api/orders';
    const contact=path==='/api/contact';
    const key=ip+':'+(auth?'auth':order?'orders':contact?'contacts':'api'),now=Date.now(),max=auth?20:order?10:contact?5:240;
    if(limits.size>10000)for(const [key,value]of limits)if(value.until<now)limits.delete(key);
    const record=limits.get(key);if(record&&record.until>now&&record.count>=max)throw new OrderError('Bạn thao tác quá nhanh. Vui lòng đợi một phút.',429,'RATE_LIMIT');
    limits.set(key,record&&record.until>now?{...record,count:record.count+1}:{count:1,until:now+60000});
  }
  async function serveIndex(res,path){
    const settings=store.readSetting('shop');const match=path.match(/^\/products\/(\d+)$/);const product=match?store.catalog().find(p=>p.id===Number(match[1])):null;
    if(match&&!product)throw new OrderError('Không tìm thấy sản phẩm.',404,'NOT_FOUND');
    const page=findSitePage(path);
    const privatePage=page?.private||/^\/(?:checkout|orders)/.test(path),robots=privatePage||!settings.checkoutEnabled?'noindex,nofollow':'index,follow';
    let html=renderSitePage(await readFile(resolve(root,'index.html'),'utf8'),path,settings.name).replace(/<meta\s+name="robots"[^>]*>/g,'');
    const canonical=origin+path;const title=product?product.name+' | '+settings.name:page?page.title+' | '+settings.name:settings.name+' · Giấy & bỉm cho bé';
    html=html.replace(/<title>[\s\S]*?<\/title>/,`<title>${escape(title)}</title>`).replace('<head>',`<head><base href="/"><link rel="canonical" href="${escape(canonical)}"><meta name="robots" content="${robots}">`);
    if(product){
      const data={'@context':'https://schema.org','@type':'Product',name:product.name,image:origin+'/images/'+product.image,description:product.description,sku:String(product.id),brand:{'@type':'Brand',name:product.brand||'Mây Bé'}};
      if(product.active&&settings.checkoutEnabled)data.offers={'@type':'Offer',priceCurrency:'VND',price:product.price,availability:product.stock>0?'https://schema.org/InStock':'https://schema.org/OutOfStock',url:canonical};
      html=html.replace('</head>',`<script type="application/ld+json">${JSON.stringify(data).replace(/</g,'\\u003c')}</script></head>`);
    }
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'});res.end(html);
  }
  const server=http.createServer(async(req,res)=>{
    Object.entries(corsHeaders(req)).forEach(([key,value])=>res.setHeader(key,value));
    res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('X-Frame-Options','DENY');
    if(secure)res.setHeader('Strict-Transport-Security','max-age=31536000');
    try{
      const url=new URL(req.url,origin);let path;try{path=decodeURIComponent(url.pathname);}catch{throw new OrderError('Đường dẫn không hợp lệ.');}
      const method=req.method;
      if(path.startsWith('/api/')){
        if(method==='OPTIONS'){
          if(!allowedOrigins.has(String(req.headers.origin||'')))throw new OrderError('Tên miền chưa được phép kết nối.',403,'ORIGIN_NOT_ALLOWED');
          res.writeHead(204,corsHeaders(req));return res.end();
        }
        rate(req,path);
        if(path==='/api/webchu/events'&&method==='GET'){requireAdmin(req);const shop=store.readSetting('shop');return json(res,200,{online:true,shopName:shop.name,events:store.listWebchuEvents(100)});}
        if(path==='/api/catalog'&&method==='GET')return json(res,200,commerce.publicCatalog());
        if(path==='/api/contact'&&method==='POST'){const result=contacts.submit(await readJSON(req));void notifications.processQueue();return json(res,202,result);}
        if(path==='/api/shop/status'&&method==='GET')return json(res,200,{online:true,checkoutEnabled:store.readSetting('shop').checkoutEnabled,emailEnabled:notifications.emailEnabled,orderNotifications:notifications.zaloEnabled});
        if(path==='/api/auth/session'&&method==='GET')return json(res,200,{user:accounts.session(identity(req)),emailEnabled:notifications.emailEnabled});
        if(['/api/auth/login','/api/auth/register'].includes(path)&&method==='POST'){
          const input=await readJSON(req),isLogin=path.endsWith('/login'),result=isLogin?await accounts.login(input.email,input.password,input.remember===true):await accounts.register(input);
          const authType=isLogin?'login':'register';
          store.recordWebchuEvent('AUTH-'+randomUUID(),authType,{eventType:authType,customerName:result.user.name,email:result.user.email,role:result.user.role});
          cookie(res,result.token,result.seconds);return json(res,200,{user:result.user});
        }
        if(path==='/api/auth/logout'&&method==='POST'){await readJSON(req);accounts.logout(identity(req));cookie(res,'',0);return json(res,200,{ok:true});}
        if(path==='/api/auth/forgot'&&method==='POST'){const result=await accounts.forgot((await readJSON(req)).email);void notifications.processQueue();return json(res,202,result);}
        if(path==='/api/auth/reset'&&method==='POST'){await accounts.reset(await readJSON(req));cookie(res,'',0);return json(res,200,{ok:true});}
        if(path==='/api/auth/password'&&method==='POST'){const user=requireUser(req);await accounts.changePassword(user,await readJSON(req));cookie(res,'',0);return json(res,200,{ok:true});}
        if(path==='/api/account/orders'&&method==='GET')return json(res,200,{orders:commerce.accountOrders(requireUser(req))});
        if(path==='/api/orders'&&method==='POST'){
          const result=commerce.submit(await readJSON(req),accounts.session(identity(req)));
          store.recordWebchuEvent(result.order.id,'order',webchuOrderPayload(result.order,'order'),result.order.createdAt);
          void notifications.processQueue();return json(res,201,result);
        }
        const orderRoute=path.match(/^\/api\/orders\/(MB-[A-Z0-9-]+)(\/cancel-request)?$/);
        if(orderRoute){
          const user=accounts.session(identity(req)),token=req.headers['x-order-token'];
          if(method==='GET'&&!orderRoute[2])return json(res,200,{order:commerce.get(orderRoute[1],user,token)});
          if(method==='POST'&&orderRoute[2]){const input=await readJSON(req);return json(res,200,{order:commerce.requestCancel(orderRoute[1],user,token,input.reason)});}
        }
        if(path.startsWith('/api/admin/')){
          const admin=requireAdmin(req);
          if(path==='/api/admin/contacts'&&method==='GET')return json(res,200,{messages:contacts.list(),unread:contacts.unread(),emailEnabled:notifications.emailEnabled,emailProvider:notifications.emailProvider});
          if(path==='/api/admin/contacts/unread'&&method==='GET')return json(res,200,{unread:contacts.unread()});
          const readContact=path.match(/^\/api\/admin\/contacts\/([a-f0-9-]+)\/read$/i);
          if(readContact&&method==='POST'){await readJSON(req);return json(res,200,contacts.markRead(readContact[1],admin));}
          if(path==='/api/admin/email/test'&&method==='POST'){await readJSON(req);if(!notifications.emailEnabled)throw new OrderError('Chưa kết nối Gmail hoặc dịch vụ gửi email.',503,'EMAIL_UNAVAILABLE');const shop=store.readSetting('shop');notifications.queueMail(shop.email,shop.name+' · Kiểm tra thông báo','Đây là thư kiểm tra chức năng thông báo của cửa hàng. Không có giao dịch hoặc thanh toán nào được thực hiện.','test:'+randomUUID());void notifications.processQueue();return json(res,202,{queued:true});}
          if(path==='/api/admin/dashboard'&&method==='GET')return json(res,200,{...commerce.stats(),emailEnabled:notifications.emailEnabled,zaloEnabled:notifications.zaloEnabled,settings:store.readSetting('shop')});
          if(path==='/api/admin/orders'&&method==='GET')return json(res,200,commerce.adminOrders({page:Math.max(1,Math.min(10000,parseInt(url.searchParams.get('page')||'1',10)||1)),status:String(url.searchParams.get('status')||'').slice(0,30),search:String(url.searchParams.get('search')||'').slice(0,80)}));
          if(path==='/api/admin/products'&&method==='GET')return json(res,200,{products:store.catalog()});
          if(path==='/api/admin/settings'&&method==='GET')return json(res,200,{settings:store.readSetting('shop')});
          if(path==='/api/admin/settings'&&method==='PATCH')return json(res,200,{settings:commerce.updateSettings(await readJSON(req),admin)});
          if(path==='/api/admin/customers'&&method==='GET')return json(res,200,{customers:store.db.prepare("SELECT id,name,email,created_at AS createdAt,(SELECT COUNT(*) FROM orders WHERE user_id=users.id) AS orderCount FROM users WHERE role='customer' ORDER BY created_at DESC LIMIT 200").all()});
          if(path==='/api/admin/outbox'&&method==='GET')return json(res,200,{messages:store.db.prepare('SELECT id,kind,recipient,status,attempts,created_at AS createdAt,last_error AS error FROM outbox ORDER BY created_at DESC LIMIT 100').all()});
          if(path==='/api/admin/audit'&&method==='GET')return json(res,200,{events:store.db.prepare('SELECT actor,event,target,created_at AS createdAt FROM audit ORDER BY created_at DESC LIMIT 100').all()});
          const product=path.match(/^\/api\/admin\/products\/(\d+)$/);
          if(product&&method==='PATCH')return json(res,200,{product:commerce.updateProduct(Number(product[1]),await readJSON(req),admin)});
          const order=path.match(/^\/api\/admin\/orders\/(MB-[A-Z0-9-]+)$/);
          if(order&&method==='PATCH'){
            const result=commerce.updateOrder(order[1],await readJSON(req),admin);
            const shipType=result.fulfilment==='shipped'?'shipping':'order_status';
            store.recordWebchuEvent('SHIP-'+result.id+'-v'+result.version,shipType,webchuOrderPayload(result,shipType));
            void notifications.processQueue();return json(res,200,{order:result});
          }
          const retry=path.match(/^\/api\/admin\/outbox\/([a-f0-9-]+)\/retry$/);
          if(retry&&method==='POST'){await readJSON(req);const row=store.db.prepare('SELECT status FROM outbox WHERE id=?').get(retry[1]);if(!row||!['pending','retrying'].includes(row.status))throw new OrderError('Thông báo không ở trạng thái chờ.');store.db.prepare('UPDATE outbox SET next_at=0 WHERE id=?').run(retry[1]);void notifications.processQueue();return json(res,200,{ok:true});}
        }
        throw new OrderError('Không tìm thấy chức năng.',404,'NOT_FOUND');
      }
      if(!['GET','HEAD'].includes(method))throw new OrderError('Phương thức không hợp lệ.',405);
      if(path==='/robots.txt'){res.writeHead(200,{'Content-Type':'text/plain'});return res.end(store.readSetting('shop').checkoutEnabled?`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /orders/\nDisallow: /checkout\nSitemap: ${origin}/sitemap.xml`:'User-agent: *\nDisallow: /');}
      if(path==='/sitemap.xml'){
        const paths=['/',...sitePages.filter(page=>!page.private).map(page=>'/'+page.file),...store.catalog().map(p=>'/products/'+p.id)];res.writeHead(200,{'Content-Type':'application/xml'});return res.end('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+paths.map(path=>'<url><loc>'+escape(origin+path)+'</loc></url>').join('')+'</urlset>');
      }
      if(path==='/healthz'){res.writeHead(200,{'Content-Type':'text/plain'});return res.end('ok');}
      if(path==='/'||path==='/index.html'||findSitePage(path)||/^\/(?:products\/\d+|categories\/[a-z]+|collections(?:\/[a-z0-9-]+)?|checkout|orders(?:\/MB-[A-Z0-9-]+)?|policies\/[a-z]+)$/.test(path))return serveIndex(res,path);
      const allowed=path==='/admin'||path==='/admin.html'||/^\/(?:css|js|images)\/[a-zA-Z0-9/_\-.]+$/.test(path);
      if(!allowed||path.split('/').some(part=>part==='..'||part.startsWith('.')))throw new OrderError('Không tìm thấy trang.',404,'NOT_FOUND');
      const file=await realpath(resolve(root,path==='/admin'?'admin.html':path.slice(1)));
      if(!file.startsWith(root+sep)||!mime[extname(file)])throw new OrderError('Không tìm thấy trang.',404);
      const content=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)],'Cache-Control':'no-cache','Content-Length':content.length});res.end(method==='HEAD'?undefined:content);
    }catch(error){
      if(res.headersSent)return res.end();
      if(error instanceof OrderError)return json(res,error.status,{error:error.code,message:error.message});
      if(error.code==='ENOENT')return json(res,404,{error:'NOT_FOUND'});
      json(res,500,{error:'SERVER_ERROR',message:'Chưa xử lý được yêu cầu. Bạn thử lại hoặc liên hệ shop.'});
    }
  });
  server.requestTimeout=20000;server.headersTimeout=15000;
  let timer;server.on('listening',()=>{timer=setInterval(()=>void notifications.processQueue(),30000);timer.unref();void notifications.processQueue();});server.on('close',()=>clearInterval(timer));
  let closed=false;
  return {server,store,commerce,accounts,notifications,origin,port,host:env.HOST||'127.0.0.1',async close(){if(closed)return;closed=true;clearInterval(timer);if(server.listening)await new Promise(resolve=>server.close(resolve));await notifications.stop();store.close();}};
}
