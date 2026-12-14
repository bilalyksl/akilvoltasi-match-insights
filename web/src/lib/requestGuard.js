import { t } from './i18n.js';
import {browserStorage,readPenalty,writePenalty} from './requestPenaltyStorage.js';
import {publishCooldown} from './requestCooldown.js';
let storageRevision=0;
if(typeof window!=='undefined')window.addEventListener('storage',e=>{if(e.key?.startsWith('av:request-wait:v1:'))storageRevision++;});
// Local backoff saves network/DB work; authoritative penalties remain on server.
export function createRequestGuard(fetcher=(...args)=>globalThis.fetch(...args),now=Date.now,storage=browserStorage()){
 const buckets=new Map(),cooldowns=new Map(),strikes=new Map(),accountCooldowns=new Map();
 const loaded=new Map();
 const revision=()=>storageRevision;
 function hydrate(identity){
  if(loaded.get(identity)===revision())return;
  loaded.set(identity,revision());
  const data=readPenalty(identity,storage,now());if(!data)return;
  if(data.accountUntil)accountCooldowns.set(identity,Math.max(accountCooldowns.get(identity)??0,data.accountUntil));
  for(const e of data.endpoints){
   const key=identity+':'+e.key;
   if(e.until)cooldowns.set(key,Math.max(cooldowns.get(key)??0,e.until));
   const prior=strikes.get(key);
   if(e.at&&(!prior||e.at>prior.at))strikes.set(key,{level:e.level,at:e.at});
  }
 }
 function persist(identity){
  // Store only a user ID and deadlines, never access/refresh tokens.
  if(!/^[0-9a-f-]{36}$/i.test(identity))return;
  const start=identity+':',endpoints=[];
  const keys=new Set([...cooldowns.keys(),...strikes.keys()]);
  for(const key of keys)if(key.startsWith(start)){
   const strike=strikes.get(key);
   endpoints.push({key:key.slice(start.length),until:cooldowns.get(key)??0,level:strike?.level??-1,at:strike?.at??0});
  }
  writePenalty(identity,{accountUntil:accountCooldowns.get(identity)??0,endpoints},storage);
 }
 const exemptions=new Set(['presence_leave','get_game_access','get_legal_status','accept_membership','submit_legal_request','get_account_security','revoke_other_sessions','mark_security_events_read']);
 const durations=[10000,30000,120000,600000,3600000];
 function blocked(identity,until){
  publishCooldown(identity,until);
  const seconds=Math.max(1,Math.ceil((until-now())/1000));
  return new Response(JSON.stringify({code:'RATE_LIMITED',message:t("Çok sık istek gönderdin. Ekrandaki bekleme süresi dolunca tekrar dene.","Too many requests. Try again when the on-screen wait time ends."),details:null,hint:t("Beklerken tekrar denemek süreyi uzatmaz.","Retrying while waiting does not extend the wait.")}),{status:429,headers:{'Content-Type':'application/json','Retry-After':String(seconds)}});
 }
 return async(input,init)=>{
  const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
  if(!url.pathname.startsWith('/rest/v1/'))return fetcher(input,init);
  const headers=new Headers(init?.headers??(input instanceof Request?input.headers:undefined));
  const token=headers.get('authorization')??'';
  let identity=token;
  try{const payload=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(payload.sub)identity=payload.sub;}catch{}
  hydrate(identity);
  const method=(init?.method??(input instanceof Request?input.method:'GET')).toUpperCase();
  const read=method==='GET'||method==='HEAD',exempt=exemptions.has(url.pathname.split('/').at(-1));
  const key=identity+':'+method+':'+url.pathname,time=now();
  for(const[k,v]of buckets)if(v.until<=time)buckets.delete(k);
  for(const[k,v]of cooldowns)if(v<=time)cooldowns.delete(k);
  for(const[k,v]of accountCooldowns)if(v<=time)accountCooldowns.delete(k);
  for(const[k,v]of strikes)if(time-v.at>=86400000)strikes.delete(k);
  const until=Math.max(cooldowns.get(key)??0,!read&&!exempt?(accountCooldowns.get(identity)??0):0);
  if(until>time)return blocked(identity,until);
  const bucket=buckets.get(key)??{count:0,until:time+3000};
  if(bucket.count>=(read?30:12)){
   const previous=strikes.get(key),level=Math.min((previous?.level??-1)+1,4),end=time+durations[level];
   strikes.set(key,{level,at:time});cooldowns.set(key,end);persist(identity);
   return blocked(identity,end);
  }
  bucket.count++;buckets.set(key,bucket);
  const response=await fetcher(input,init);
  if(response.status===429){
   const retry=response.headers.get('Retry-After'),seconds=retry===null?NaN:Number(retry);
   const date=retry&&!Number.isFinite(seconds)?Date.parse(retry):NaN;
   const delay=Number.isFinite(seconds)?seconds*1000:Number.isFinite(date)?date-now():10000;
   const end=now()+Math.max(1000,Math.min(delay,3600000));cooldowns.set(key,end);
   let body;try{body=await response.clone().json();}catch{}
   if(body?.code==='REQUEST_RATE_LIMITED')accountCooldowns.set(identity,Math.max(accountCooldowns.get(identity)??0,end));
   persist(identity);
   publishCooldown(identity,end);
   // Existing error panels must not retain a stale numeric countdown.
   // Action limits only populate this endpoint's deadline, never the account penalty.
   if(body?.code==='REQUEST_RATE_LIMITED'||body?.code==='RATE_LIMITED'||body?.code==='ACTION_RATE_LIMITED')return blocked(identity,end);
  }
  return response;
 };
}
