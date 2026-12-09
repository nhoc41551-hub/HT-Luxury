import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';

export function openDatabase(filename, shop, {acceptOrderRequests=false}={}) {
  if(filename!==':memory:')mkdirSync(dirname(filename),{recursive:true});
  const db=new DatabaseSync(filename);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY,data TEXT NOT NULL,price INTEGER NOT NULL CHECK(price>0),stock INTEGER NOT NULL DEFAULT 0 CHECK(stock>=0),active INTEGER NOT NULL DEFAULT 0,version INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,name TEXT NOT NULL,password TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'customer',must_change INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS password_tokens(hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id),request_hash TEXT NOT NULL,fingerprint TEXT NOT NULL,data TEXT NOT NULL,fulfilment TEXT NOT NULL DEFAULT 'new',payment_status TEXT NOT NULL DEFAULT 'unpaid',refund_status TEXT NOT NULL DEFAULT 'none',tracking TEXT NOT NULL DEFAULT '',courier TEXT NOT NULL DEFAULT '',cancel_reason TEXT NOT NULL DEFAULT '',restocked INTEGER NOT NULL DEFAULT 0,version INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS orders_user ON orders(user_id,created_at);
    CREATE INDEX IF NOT EXISTS orders_created ON orders(created_at);
    CREATE TABLE IF NOT EXISTS stock_events(id TEXT PRIMARY KEY,product_id INTEGER NOT NULL,delta INTEGER NOT NULL,reason TEXT NOT NULL,order_id TEXT,actor TEXT,created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS outbox(id TEXT PRIMARY KEY,kind TEXT NOT NULL,recipient TEXT NOT NULL,payload TEXT NOT NULL,dedupe TEXT UNIQUE NOT NULL,status TEXT NOT NULL DEFAULT 'pending',attempts INTEGER NOT NULL DEFAULT 0,next_at INTEGER NOT NULL DEFAULT 0,provider_id TEXT,created_at TEXT NOT NULL,last_error TEXT);
    CREATE TABLE IF NOT EXISTS audit(id TEXT PRIMARY KEY,actor TEXT NOT NULL,event TEXT NOT NULL,target TEXT NOT NULL,detail TEXT NOT NULL,created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS contacts(id TEXT PRIMARY KEY,request_id TEXT NOT NULL UNIQUE,fingerprint TEXT NOT NULL,data TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'new',created_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS contacts_status ON contacts(status,created_at);
    CREATE TABLE IF NOT EXISTS webchu_events(id TEXT PRIMARY KEY,type TEXT NOT NULL,payload TEXT NOT NULL,created_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS webchu_events_created ON webchu_events(created_at);
    PRAGMA user_version=1;`);
  const readSetting=key=>{const row=db.prepare('SELECT value FROM settings WHERE key=?').get(key);return row?JSON.parse(row.value):null;};
  const putSetting=(key,value)=>db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key,JSON.stringify(value));
  const transaction=run=>{db.exec('BEGIN IMMEDIATE');try{const result=run();if(result?.then)throw new Error('Transaction must be synchronous');db.exec('COMMIT');return result;}catch(error){db.exec('ROLLBACK');throw error;}};
  transaction(()=>{
    if(!readSetting('secret'))putSetting('secret',randomBytes(32).toString('hex'));
    if(!readSetting('shop'))putSetting('shop',{
      name:shop.config.name,phone:shop.config.phone,email:shop.config.email||'nhoc41551@gmail.com',address:shop.config.showroomAddressConfirmed?shop.config.showroomAddress:'',factoryAddress:'',addressConfirmed:shop.config.showroomAddressConfirmed===true,
      checkoutEnabled:false,acceptOrderRequests:acceptOrderRequests===true,policiesConfirmed:false,shippingFee:25000,freeShippingFrom:399000,expressExtra:20000,
      promoCode:'CHAO30',promoMinimum:299000,promoDiscount:30000,
      deliveryText:'Thời gian và khu vực giao hàng được shop xác nhận khi tiếp nhận đơn.',
      returnsText:'Liên hệ shop qua điện thoại hoặc email để xác nhận điều kiện đổi trả trước khi gửi hàng. Shop cần công bố chính sách đã chốt trước khi mở bán.',
      bank:shop.config.bankTransfer
    });
    const insert=db.prepare('INSERT OR IGNORE INTO products(id,data,price,stock,active) VALUES(?,?,?,0,0)');
    for(const source of shop.products){
      const baseMap={5:1,6:2,7:3,8:4};
      const product={...source,baseProductId:source.baseProductId||baseMap[source.id]||null};
      insert.run(product.id,JSON.stringify(product),product.price);
    }
  });
  const audit=(actor,event,target,detail={})=>db.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?)').run(randomUUID(),actor,event,String(target),JSON.stringify(detail),new Date().toISOString());
  const queue=(kind,recipient,payload,dedupe)=>db.prepare('INSERT OR IGNORE INTO outbox(id,kind,recipient,payload,dedupe,created_at) VALUES(?,?,?,?,?,?)').run(randomUUID(),kind,recipient,JSON.stringify(payload),dedupe,new Date().toISOString());
  const recordWebchuEvent=(id,type,payload,createdAt=new Date().toISOString())=>db.prepare('INSERT OR IGNORE INTO webchu_events(id,type,payload,created_at) VALUES(?,?,?,?)').run(String(id),String(type),JSON.stringify(payload),String(createdAt));
  const listWebchuEvents=(limit=100)=>db.prepare('SELECT id,type,payload,created_at AS createdAt FROM webchu_events ORDER BY created_at DESC LIMIT ?').all(limit).map(row=>({id:row.id,type:row.type,createdAt:row.createdAt,...JSON.parse(row.payload)}));
  function catalog(){
    const rows=db.prepare('SELECT * FROM products ORDER BY id').all();
    const byId=new Map(rows.map(row=>[row.id,row]));
    return rows.map(row=>{
      const product=JSON.parse(row.data);const base=product.baseProductId?byId.get(product.baseProductId):row;
      const stock=base?Math.floor(base.stock/(product.baseProductId?product.quantity:1)):0;
      const description=row.active?product.description.replace(/Giá (?:hiển thị|combo|bán)[^.]*minh họa[^.]*\./g,'').trim():product.description;
      return {...product,description,price:row.price,active:Boolean(row.active&&base?.active),configuredActive:Boolean(row.active),stock,version:row.version,stockSource:base?.id||row.id,priceConfirmed:Boolean(row.active),rating:null,reviews:0,sold:0};
    });
  }
  return {db,transaction,readSetting,putSetting,audit,queue,recordWebchuEvent,listWebchuEvents,catalog,close:()=>db.close()};
}
