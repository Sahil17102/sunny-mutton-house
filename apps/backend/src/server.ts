import 'dotenv/config';
import express, {NextFunction, Request, Response} from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import {rateLimit} from 'express-rate-limit';
import {Pool} from 'pg';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {createHash} from 'node:crypto';
import {dishes, categoryTiles, photos} from './catalog-seed.js';

const initialOffers=[{id:'family-table',title:'The Family Table',text:'A generous spread of Punjabi favourites for the people you love.',code:'FAMILY FEAST',img:photos.biryani,available:true},{id:'tandoor-edit',title:'The Tandoor Edit',text:'Kebabs, naan and a little fire-kissed goodness for your evening.',code:'WEEKEND SPECIAL',img:photos.kebab,available:true}];

const app=express();
const port=Number(process.env.PORT||5000);
const databaseUrl=process.env.DATABASE_URL||process.env.REVIEW_DATABASE_URL;
if(!databaseUrl) throw new Error('DATABASE_URL is required');
const pool=new Pool({connectionString:databaseUrl,ssl:process.env.NODE_ENV==='production'?{rejectUnauthorized:false}:undefined});
// Use the database credential as a per-install signing fallback so the API can
// still serve orders before the owner configures an explicit JWT secret.
const jwtSecret=process.env.JWT_SECRET||createHash('sha256').update(`sunny-mutton-house-admin:${databaseUrl}`).digest('hex');
app.disable('x-powered-by');
app.use(helmet());
const allowedOrigins=[...(process.env.CLIENT_URL||'http://localhost:5173').split(',').map(x=>x.trim()),'https://sunny-mutton-houses.onrender.com'];
app.use(cors({origin:allowedOrigins,credentials:true}));
app.use(express.json({limit:'1mb'}));
app.use(cookieParser());
app.use('/api',rateLimit({windowMs:60_000,limit:120,standardHeaders:true,legacyHeaders:false}));
const ok=(res:Response,data:unknown,status=200)=>res.status(status).json({success:true,data});
const fail=(res:Response,message:string,status=400)=>res.status(status).json({success:false,error:{message}});
const statuses=['placed','confirmed','preparing','ready','out_for_delivery','completed','cancelled'] as const;
type AdminRequest=Request&{admin?:{username:string}};
function requireAdmin(req:AdminRequest,res:Response,next:NextFunction){
  const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
  try { const payload=jwt.verify(token,jwtSecret) as {sub?:string;role?:string}; if(payload.role!=='admin'||!payload.sub) return fail(res,'Admin sign-in required',401); req.admin={username:payload.sub}; next(); }
  catch { return fail(res,'Admin sign-in required',401); }
}

app.get('/health',async(_req,res,next)=>{try{await pool.query('SELECT 1');ok(res,{status:'ok',database:'connected'})}catch(e){next(e)}});
app.get('/api/reviews',async(_req,res,next)=>{try{const result=await pool.query('SELECT id,name,rating,message,created_at AS "createdAt" FROM customer_reviews ORDER BY created_at DESC LIMIT 60');ok(res,{items:result.rows})}catch(e){next(e)}});
app.post('/api/reviews',rateLimit({windowMs:15*60_000,limit:5,standardHeaders:true,legacyHeaders:false}),async(req,res,next)=>{try{const name=String(req.body?.name||'').trim().slice(0,80);const message=String(req.body?.message||'').trim().slice(0,1000);const rating=Number(req.body?.rating);if(name.length<2||message.length<12||!Number.isInteger(rating)||rating<1||rating>5)return fail(res,'Add your name, a 1–5 star rating and a review of at least 12 characters.');const result=await pool.query('INSERT INTO customer_reviews (name,rating,message) VALUES ($1,$2,$3) RETURNING id,name,rating,message,created_at AS "createdAt"',[name,rating,message]);ok(res,{item:result.rows[0]},201)}catch(e){next(e)}});
app.get('/api/catalog',async(_req,res,next)=>{try{const result=await pool.query('SELECT data,version FROM restaurant_catalog WHERE id=1');ok(res,{...result.rows[0].data,version:result.rows[0].version})}catch(e){next(e)}});
app.put('/api/admin/catalog',requireAdmin,async(req,res,next)=>{try{
  const {categories:cats,items,offers,version}=req.body||{};
  if(!Number.isSafeInteger(version)||!Array.isArray(cats)||!Array.isArray(items)||!Array.isArray(offers)||cats.length>200||items.length>2000||offers.length>200)return fail(res,'Invalid catalogue.');
  const names=new Set<string>(),ids=new Set<string>();
  for(const c of cats){if(!c||typeof c.name!=='string'||!c.name.trim()||c.name!==c.name.trim()||c.name.length>100||typeof c.available!=='boolean'||names.has(c.name))return fail(res,'Category names must be unique and valid.');names.add(c.name)}
  for(const i of items){if(!i||typeof i.id!=='string'||!i.id||i.id.length>100||ids.has(i.id)||typeof i.name!=='string'||!i.name.trim()||i.name.length>120||!names.has(i.category)||typeof i.price!=='number'||!Number.isFinite(i.price)||i.price<0||i.price>100000||typeof i.available!=='boolean'||['description','image','tag','heat','serves'].some(k=>typeof i[k]!=='string'||i[k].length>1000))return fail(res,'One or more menu items are invalid.');ids.add(i.id)}
  const offerIds=new Set<string>();for(const o of offers){if(!o||typeof o.id!=='string'||!o.id||o.id.length>100||offerIds.has(o.id)||typeof o.available!=='boolean'||['title','text','code','img'].some(k=>typeof o[k]!=='string'||o[k].length>1000)||!o.title.trim())return fail(res,'One or more offers are invalid.');offerIds.add(o.id)}
  const result=await pool.query('UPDATE restaurant_catalog SET data=$1,version=version+1 WHERE id=1 AND version=$2 RETURNING data,version',[JSON.stringify({categories:cats,items,offers}),version]);if(!result.rowCount)return fail(res,'The menu changed elsewhere. Reload before saving.',409);ok(res,{...result.rows[0].data,version:result.rows[0].version});
}catch(e){next(e)}});
app.get('/api/categories',(_req,res)=>ok(res,{items:[]}));
app.get('/api/products',(req,res)=>ok(res,{items:[],page:Math.max(1,Number(req.query.page)||1),limit:Math.min(50,Math.max(1,Number(req.query.limit)||20)),total:0}));

app.post('/api/admin/login',rateLimit({windowMs:15*60_000,limit:10,standardHeaders:true,legacyHeaders:false}),async(req,res,next)=>{try{const username=String(req.body?.username||'').trim();const password=String(req.body?.password||'');const result=await pool.query('SELECT username,password_hash FROM admin_accounts WHERE username=$1 AND is_active=true',[username]);const admin=result.rows[0];if(!admin){const configured=await pool.query('SELECT EXISTS (SELECT 1 FROM admin_accounts WHERE is_active=true) AS ready');if(!configured.rows[0]?.ready)return fail(res,'Admin access has not been configured yet.',503);return fail(res,'Username or password is incorrect',401)}if(!await bcrypt.compare(password,admin.password_hash))return fail(res,'Username or password is incorrect',401);const token=jwt.sign({role:'admin'},jwtSecret,{subject:admin.username,expiresIn:'12h'});ok(res,{token,username:admin.username})}catch(e){next(e)}});
app.post('/api/admin/password',requireAdmin,async(req:AdminRequest,res,next)=>{try{const oldPassword=String(req.body?.oldPassword||'');const newPassword=String(req.body?.newPassword||'');if(newPassword.length<10)return fail(res,'Choose a password with at least 10 characters.');const result=await pool.query('SELECT password_hash FROM admin_accounts WHERE username=$1',[req.admin!.username]);if(!result.rows[0]||!await bcrypt.compare(oldPassword,result.rows[0].password_hash))return fail(res,'Current password is incorrect.',401);const hash=await bcrypt.hash(newPassword,12);await pool.query('UPDATE admin_accounts SET password_hash=$1,updated_at=NOW() WHERE username=$2',[hash,req.admin!.username]);ok(res,{message:'Admin password updated.'})}catch(e){next(e)}});

app.post('/api/orders',rateLimit({windowMs:10*60_000,limit:12,standardHeaders:true,legacyHeaders:false}),async(req,res,next)=>{try{
  const b=req.body||{};const email=String(b.email||'').trim().toLowerCase();const customerName=String(b.customerName||'').trim();const phone=String(b.phone||'').trim();const fulfilment=b.fulfilment;
  if(!email||!/^\S+@\S+\.\S+$/.test(email)||customerName.length<2||phone.replace(/\D/g,'').length<8||!['delivery','pickup'].includes(fulfilment)||!Array.isArray(b.items)||!b.items.length)return fail(res,'Enter your email, name, mobile number and order details.');
  const catalog=(await pool.query('SELECT data FROM restaurant_catalog WHERE id=1')).rows[0].data;const enabled=new Set(catalog.categories.filter((c:any)=>c.available).map((c:any)=>c.name));
  const items=b.items.map((item:any)=>{const dish=catalog.items.find((i:any)=>i.id===String(item.id||''));const quantity=Number(item.quantity);if(!dish||!dish.available||!enabled.has(dish.category)||!Number.isInteger(quantity)||quantity<1||quantity>20||Number(item.price)!==dish.price)return null;return {id:dish.id,name:dish.name,price:dish.price,quantity,note:String(item.note||'').slice(0,250)}});
  if(items.some((x:any)=>!x))return fail(res,'Some items are unavailable or their prices changed. Remove them from your cart and add available items again.');
  const totalPaise=items.reduce((sum:number,item:any)=>sum+Math.round(item.price*100)*item.quantity,0);const orderNumber=`SMH-${Date.now().toString().slice(-8)}${Math.floor(Math.random()*90+10)}`;
  const result=await pool.query('INSERT INTO customer_orders (order_number,email,customer_name,phone,fulfilment,address,items,total_paise,note,status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING order_number AS "orderNumber",status,created_at AS "createdAt"',[orderNumber,email,customerName,phone,fulfilment,JSON.stringify(b.address||{}),JSON.stringify(items),totalPaise,String(b.note||'').slice(0,1000),'placed']);ok(res,result.rows[0],201);
}catch(e){next(e)}});
app.get('/api/orders',async(req,res,next)=>{try{const email=String(req.query.email||'').trim().toLowerCase();const phone=String(req.query.phone||'').replace(/\D/g,'');if(!email||phone.length<8)return fail(res,'Email and mobile number are required.',400);const result=await pool.query('SELECT order_number AS "orderNumber",email,customer_name AS "customerName",phone,fulfilment,address,items,total_paise AS "totalPaise",note,status,created_at AS "createdAt",updated_at AS "updatedAt" FROM customer_orders WHERE lower(email)=$1 AND regexp_replace(phone,\'[^0-9]\',\'\',\'g\')=$2 ORDER BY created_at DESC LIMIT 50',[email,phone]);ok(res,{items:result.rows})}catch(e){next(e)}});
app.get('/api/orders/:orderNumber',async(req,res,next)=>{try{const phone=String(req.query.phone||'').replace(/\D/g,'');if(phone.length<8)return fail(res,'Enter the mobile number used for this order.',400);const result=await pool.query('SELECT order_number AS "orderNumber",customer_name AS "customerName",phone,fulfilment,items,total_paise AS "totalPaise",status,created_at AS "createdAt",updated_at AS "updatedAt" FROM customer_orders WHERE order_number=$1 AND regexp_replace(phone,\'[^0-9]\',\'\',\'g\')=$2',[req.params.orderNumber,phone]);if(!result.rows[0])return fail(res,'Order not found. Check the order number and mobile number.',404);ok(res,result.rows[0])}catch(e){next(e)}});
app.get('/api/admin/orders',requireAdmin,async(req,res,next)=>{try{const parsedLimit=Number(req.query.limit),parsedOffset=Number(req.query.offset);const limit=Number.isInteger(parsedLimit)&&parsedLimit>0?Math.min(parsedLimit,300):300;const offset=Number.isSafeInteger(parsedOffset)&&parsedOffset>=0?parsedOffset:0;const result=await pool.query('SELECT order_number AS "orderNumber",email,customer_name AS "customerName",phone,fulfilment,address,items,total_paise AS "totalPaise",note,status,created_at AS "createdAt",updated_at AS "updatedAt" FROM customer_orders ORDER BY created_at DESC,id DESC LIMIT $1 OFFSET $2',[limit+1,offset]);ok(res,{items:result.rows.slice(0,limit),hasMore:result.rows.length>limit})}catch(e){next(e)}});
app.patch('/api/admin/orders/:orderNumber',requireAdmin,async(req,res,next)=>{try{if(!statuses.includes(req.body?.status))return fail(res,'Choose a valid order status.');const result=await pool.query('UPDATE customer_orders SET status=$1,updated_at=NOW() WHERE order_number=$2 RETURNING order_number AS "orderNumber",status,updated_at AS "updatedAt"',[req.body.status,req.params.orderNumber]);if(!result.rows[0])return fail(res,'Order not found.',404);ok(res,result.rows[0])}catch(e){next(e)}});

app.use((_req,res)=>fail(res,'Route not found',404));
app.use((error:Error,_req:Request,res:Response,_next:NextFunction)=>{console.error(error.message);res.status(500).json({success:false,error:{message:process.env.NODE_ENV==='production'?'Internal server error':error.message}})});
async function start(){
  await pool.query(`CREATE TABLE IF NOT EXISTS customer_reviews (id BIGSERIAL PRIMARY KEY,name VARCHAR(80) NOT NULL,rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),message VARCHAR(1000) NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  await pool.query(`CREATE TABLE IF NOT EXISTS customer_orders (id BIGSERIAL PRIMARY KEY,order_number VARCHAR(32) UNIQUE NOT NULL,email VARCHAR(254) NOT NULL,customer_name VARCHAR(120) NOT NULL,phone VARCHAR(32) NOT NULL,fulfilment VARCHAR(16) NOT NULL CHECK (fulfilment IN ('delivery','pickup')),address JSONB NOT NULL DEFAULT '{}'::jsonb,items JSONB NOT NULL,total_paise BIGINT NOT NULL,note TEXT NOT NULL DEFAULT '',status VARCHAR(24) NOT NULL DEFAULT 'placed',created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  await pool.query(`CREATE TABLE IF NOT EXISTS admin_accounts (username VARCHAR(80) PRIMARY KEY,password_hash TEXT NOT NULL,is_active BOOLEAN NOT NULL DEFAULT true,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  await pool.query(`CREATE TABLE IF NOT EXISTS restaurant_catalog (id SMALLINT PRIMARY KEY CHECK (id=1),data JSONB NOT NULL,version INTEGER NOT NULL DEFAULT 1)`);
  await pool.query('INSERT INTO restaurant_catalog (id,data) VALUES (1,$1) ON CONFLICT (id) DO NOTHING',[JSON.stringify({categories:categoryTiles.map(c=>({name:c.name,available:true})),items:dishes.map(d=>({...d,available:true})),offers:initialOffers})]);
  await pool.query("UPDATE restaurant_catalog SET data=jsonb_set(data,'{offers}',$1::jsonb),version=version+1 WHERE id=1 AND NOT (data ? 'offers')",[JSON.stringify(initialOffers)]);
  const username=process.env.ADMIN_USERNAME?.trim(),password=process.env.ADMIN_PASSWORD;
  if(username&&password){const exists=await pool.query('SELECT 1 FROM admin_accounts WHERE username=$1',[username]);if(!exists.rowCount)await pool.query('INSERT INTO admin_accounts (username,password_hash) VALUES ($1,$2)',[username,await bcrypt.hash(password,12)]);}
  app.listen(port,()=>console.log(`Sunny Mutton API listening on ${port}`));
}
start().catch(e=>{console.error('Server failed to start',e);process.exit(1)});
process.on('SIGTERM',async()=>{await pool.end();process.exit(0)});process.on('SIGINT',async()=>{await pool.end();process.exit(0)});
