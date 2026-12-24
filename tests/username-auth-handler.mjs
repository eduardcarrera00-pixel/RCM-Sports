/* node tests/username-auth-handler.mjs
   La función username-auth con las claves nuevas: entrar, registrarse y recuperar siguen
   igual, con o sin la clave antigua en la petición. Base de datos y Auth simuladas. */
import assert from 'node:assert/strict';
import {makeHandler} from '../supabase/functions/username-auth/handler.mjs';
import {readKeys} from '../supabase/functions/username-auth/keys.mjs';

const PUB='sb_publishable_prueba',SEC='sb_secret_prueba',OLD='eyJhbGciOiJIUzI1NiJ9.antigua.firma',SITE='https://camsports.github.io';
const NEW_ENV={SUPABASE_PUBLISHABLE_KEYS:JSON.stringify({default:PUB}),SUPABASE_SECRET_KEYS:JSON.stringify({default:SEC})};

/* --- lectura de claves --- */
assert.deepEqual(readKeys(k=>NEW_ENV[k]),{serviceKey:SEC,anonKey:PUB,publicKeys:[PUB]},'solo claves nuevas');
assert.deepEqual(readKeys(k=>({...NEW_ENV,SUPABASE_ANON_KEY:OLD,SUPABASE_SERVICE_ROLE_KEY:'vieja'})[k]),{serviceKey:SEC,anonKey:PUB,publicKeys:[PUB,OLD]},'ganan las nuevas');
assert.deepEqual(readKeys(k=>({SUPABASE_ANON_KEY:OLD,SUPABASE_SERVICE_ROLE_KEY:'vieja'})[k]),{serviceKey:'vieja',anonKey:OLD,publicKeys:[OLD]},'reserva');
assert.equal(readKeys(k=>({...NEW_ENV,SUPABASE_SECRET_KEYS:'{mal',SUPABASE_SERVICE_ROLE_KEY:'vieja'})[k]).serviceKey,'vieja','JSON roto no rompe');

/* --- Supabase simulado --- */
const users=new Map(),rows=[],usedKeys=new Set();let taken=0,limitOk=true;
function table(){
 let op='select',patch,tests=[];
 const run=()=>{
  if(op==='insert'){if(rows.some(r=>r.username===patch.username))return {data:null,error:{code:'23505'}};
   rows.push({recovery_token:null,recovery_questions:null,user_id:null,created_at:new Date().toISOString(),...patch});return {data:null,error:null};}
  const hit=rows.filter(r=>tests.every(t=>t(r)));
  if(op==='update')hit.forEach(r=>Object.assign(r,patch));
  if(op==='delete')hit.forEach(r=>rows.splice(rows.indexOf(r),1));
  return {data:hit,error:null};};
 const one=async()=>{const r=run();return {data:r.data?.[0]?{...r.data[0]}:null,error:r.error};};
 const q={select:()=>q,insert:v=>(op='insert',patch=v,q),update:v=>(op='update',patch=v,q),delete:()=>(op='delete',q),
  eq:(c,v)=>(tests.push(r=>c==='recovery_questions->>salt'?r.recovery_questions?.salt===v:r[c]===v),q),is:(c,v)=>(tests.push(r=>(r[c]??null)===v),q),
  lt:(c,v)=>(tests.push(r=>r[c]<v),q),maybeSingle:one,single:one,then:(ok,no)=>Promise.resolve(run()).then(ok,no)};
 return q;
}
const createClient=(url,key)=>{assert.equal(url,'https://prueba.invalid');usedKeys.add(key);return {
 rpc:async()=>(taken++,{data:limitOk,error:null}),from:table,
 auth:{signInWithPassword:async({email,password})=>{assert.equal(key,PUB,'el acceso usa la clave pública nueva');
   const u=[...users.values()].find(x=>x.email===email&&x.password===password);
   return u?{data:{session:{access_token:'sesion-'+u.id,refresh_token:'r'},user:{id:u.id}},error:null}:{data:{session:null,user:null},error:{}};},
  signOut:async()=>({}),getUser:async t=>{const u=users.get(String(t).replace('sesion-',''));return u?{data:{user:{id:u.id}},error:null}:{data:{user:null},error:{}};},
  admin:{createUser:async({email,password})=>{assert.equal(key,SEC,'crear cuentas usa la clave secreta nueva');const id='u'+(users.size+1);users.set(id,{id,email,password});return {data:{user:{id}},error:null};},
   deleteUser:async id=>{users.delete(id);return {};},updateUserById:async(id,{password})=>{users.get(id).password=password;return {error:null};},signOut:async()=>({error:null})}}};};
const handle=makeHandler({url:'https://prueba.invalid',...readKeys(k=>NEW_ENV[k]),createClient});
const call=async(body,headers={},method='POST')=>{
 const res=await handle(new Request('https://prueba.invalid/functions/v1/username-auth',{method,headers:{'Content-Type':'application/json',origin:SITE,apikey:PUB,Authorization:'Bearer '+OLD,...headers},body:method==='POST'?JSON.stringify(body):undefined}));
 return {status:res.status,cors:res.headers.get('Access-Control-Allow-Origin'),...(res.status===204?{}:await res.json())};};

/* --- la web de hoy (manda la clave antigua en Authorization) --- */
let r=await call({action:'register',username:'ana_prueba',password:'clave-larga-1'});
assert.equal(r.status,200);assert.ok(r.session&&r.created);assert.match(r.recovery_code,/^[0-9a-f]{64}$/);
const code=r.recovery_code,session=r.session.access_token;
r=await call({action:'login',username:'Ana_Prueba',password:'clave-larga-1'});assert.equal(r.status,200);assert.ok(r.session);assert.equal(r.cors,SITE);
/* --- la web futura (sin clave antigua) --- */
r=await call({action:'login',username:'ana_prueba',password:'clave-larga-1'},{Authorization:'Bearer '+PUB});assert.equal(r.status,200);
/* --- contraseña mala, nombre repetido --- */
r=await call({action:'login',username:'ana_prueba',password:'otra-cosa-9'});assert.equal(r.status,400);assert.ok(!r.session);
r=await call({action:'login',username:'nadie_aqui',password:'otra-cosa-9'});assert.equal(r.status,400);
r=await call({action:'register',username:'ana_prueba',password:'clave-larga-2'});assert.equal(r.status,400);assert.equal(users.size,1);
/* --- preguntas (con la sesión en Authorization) y recuperar --- */
const pair={questions:['city','team'],answers:['Toronto','Bears']};
r=await call({action:'enroll',username:'ana_prueba',...pair});assert.equal(r.status,403,'la clave pública no vale como sesión');
r=await call({action:'enroll',username:'ana_prueba',...pair},{Authorization:'Bearer '+session});assert.equal(r.status,200);assert.ok(r.questions_saved);
r=await call({action:'challenge',username:'ana_prueba',recovery_code:code});assert.deepEqual(r.questions,['city','team']);
r=await call({action:'recover',username:'ana_prueba',recovery_code:code,password:'clave-nueva-3',answers:['toronto','mal']});assert.equal(r.status,400);
r=await call({action:'recover',username:'ana_prueba',recovery_code:code,password:'clave-nueva-3',answers:['toronto','bears']});assert.equal(r.status,200);assert.ok(r.recovered);
r=await call({action:'login',username:'ana_prueba',password:'clave-larga-1'});assert.equal(r.status,400);
r=await call({action:'login',username:'ana_prueba',password:'clave-nueva-3'});assert.equal(r.status,200);
/* --- la puerta: sin la clave pública del proyecto no se llega a la base --- */
const before=taken;
for(const apikey of ['','sb_publishable_ajena',SEC,OLD]){r=await call({action:'login',username:'ana_prueba',password:'clave-nueva-3'},{apikey});assert.equal(r.status,401);assert.equal(r.cors,SITE);assert.ok(!r.session);}
assert.equal(taken,before,'ni siquiera cuenta como intento');
/* --- lo demás no cambia --- */
r=await call({action:'login',username:'ana_prueba',password:'clave-nueva-3'},{origin:'https://otra.web'});assert.equal(r.status,403);
r=await call(null,{apikey:''},'OPTIONS');assert.equal(r.status,204,'la consulta previa del navegador no lleva clave');
limitOk=false;r=await call({action:'login',username:'ana_prueba',password:'clave-nueva-3'});assert.equal(r.status,429);
assert.deepEqual([...usedKeys].sort(),[PUB,SEC]);
console.log('username-auth: entrar, registrarse, preguntas, recuperar y puerta: bien');
