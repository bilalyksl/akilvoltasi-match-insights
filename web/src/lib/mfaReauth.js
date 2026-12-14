import { t } from './i18n.js';
let handler;
export function registerMfaReauth(next) { handler=next; return ()=>{if(handler===next)handler=undefined;}; }
export function createMfaFetch(fetcher=(...args)=>fetch(...args)) {
 return async (input,init)=>{
  const retryInput=input instanceof Request?input.clone():input;
  const response=await fetcher(input,init);
  const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
  if(response.status!==403||!url.pathname.startsWith('/rest/v1/rpc/')||!handler)return response;
  let error;try{error=await response.clone().json();}catch{return response;}
  if(error.message!=='MFA_REAUTH_REQUIRED')return response;
  const signal=init?.signal??(input instanceof Request?input.signal:undefined);
  const token=await handler(signal);
  if(!token||signal?.aborted)return new Response(JSON.stringify({code:'MFA_CANCELLED',message:t("Doğrulama iptal edildi. İşlem uygulanmadı.","Verification cancelled. No action was taken.")}),{status:403,headers:{'Content-Type':'application/json'}});
  const headers=new Headers(init?.headers??(input instanceof Request?input.headers:undefined));
  // Session continuity is a client UX guard; authorization remains server-side.
  const identity=value=>{try{const c=JSON.parse(atob(value.replace(/^Bearer /,'').split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));return c.sub+':'+c.session_id;}catch{return null;}};
  const original=identity(headers.get('authorization')??'');
  if(!original||original!==identity(token))return new Response(JSON.stringify({code:'MFA_CANCELLED',message:t("Oturum değişti. İşlemi yeniden başlat.","Your session changed. Start the action again.")}),{status:403,headers:{'Content-Type':'application/json'}});
  headers.set('authorization','Bearer '+token);
  return fetcher(retryInput,{...init,headers});
 };
}
