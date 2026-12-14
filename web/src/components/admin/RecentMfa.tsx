import { t, useLanguage } from '../../lib/i18n';
import {useEffect,useRef,useState} from 'react';
import {supabase} from '../../lib/supabaseClient';
import {registerMfaReauth} from '../../lib/mfaReauth';
export default function RecentMfa(){
  useLanguage();
 const [open,setOpen]=useState(false),[code,setCode]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [factors,setFactors]=useState<{id:string;friendly_name?:string}[]>([]),[factor,setFactor]=useState('');
 const pending=useRef<((token:string|null)=>void)|null>(null),lock=useRef(false),previousFocus=useRef<HTMLElement|null>(null);
 function finish(token:string|null){pending.current?.(token);pending.current=null;setOpen(false);setCode('');lock.current=false;setBusy(false);previousFocus.current?.focus();}
 useEffect(()=>registerMfaReauth((signal?:AbortSignal)=>new Promise<string|null>(resolve=>{
  if(pending.current||signal?.aborted){resolve(null);return;}
  previousFocus.current=document.activeElement as HTMLElement;
  const abort=()=>finish(null);
  pending.current=token=>{signal?.removeEventListener('abort',abort);resolve(token);};
  const request=pending.current;
  signal?.addEventListener('abort',abort,{once:true});
  setOpen(true);setError('');setCode('');setFactors([]);setFactor('');
  void supabase.auth.mfa.listFactors().then(({data,error})=>{
   if(pending.current!==request)return;
   if(error){setError(t("Doğrulayıcılar alınamadı. İptal edip tekrar deneyin.", "Could not load authenticators. Cancel and retry."));return;}
   const available=data.totp.filter(f=>f.status==='verified');setFactors(available);setFactor(available[0]?.id??'');
   if(!available.length)setError(t("Önce yönetici MFA kurulumunu tamamlayın.", "Complete administrator MFA setup first."));
  }).catch(()=>{if(pending.current===request)setError(t("Doğrulayıcılar alınamadı.", "Could not load authenticators."));});
 })),[]);
 useEffect(()=>()=>{pending.current?.(null);pending.current=null;},[]);
 if(!open)return null;
 return <div className="fixed inset-0 z-[200] bg-black/90 flex items-center justify-center p-4" onKeyDown={e=>{
  if(e.key==='Escape'){e.preventDefault();finish(null);}
  if(e.key==='Tab'){const nodes=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href]'));const first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
 }}><form role="dialog" aria-modal="true" aria-labelledby="recent-mfa-title" className="bg-cardPop border border-neonCyan rounded-2xl p-6 max-w-md w-full space-y-4" onSubmit={async e=>{
  e.preventDefault();if(lock.current||!factor||code.length!==6)return;lock.current=true;setBusy(true);setError('');
  const request=pending.current;
  try{const result=await supabase.auth.mfa.challengeAndVerify({factorId:factor,code});if(result.error)throw result.error;if(pending.current===request)finish(result.data.access_token);}
  catch{if(pending.current===request){setError(t("Kod doğrulanamadı. Yeni kodla tekrar deneyin.", "Code verification failed. Try a new code."));setCode('');}}
  finally{if(pending.current===request){lock.current=false;setBusy(false);}}
 }}>
 <h2 id="recent-mfa-title" className="text-xl font-black">{t("İşlem için yeniden doğrula", "Reauthenticate for this action")}</h2>
 <p>{t("Bu hassas işlemi uygulamak için doğrulayıcı uygulamandaki kodu gir. Doğrulama 5 dakika geçerlidir.", "Enter your authenticator app code to perform this sensitive action. Verification lasts 5 minutes.")}</p>
 {factors.length>1&&<label>{t("Doğrulayıcı", "Authenticator")}<select value={factor} onChange={e=>setFactor(e.target.value)}>{factors.map(f=><option key={f.id} value={f.id}>{f.friendly_name||t("Doğrulayıcı", "Authenticator")}</option>)}</select></label>}
 <label className="block">{t("Doğrulama kodu", "Verification code")}<input autoFocus aria-label={t("İşlem doğrulama kodu", "Action verification code")} autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))} className="block bg-black p-3 rounded-xl w-full" disabled={busy}/></label>
 {error&&<p role="alert">{error}</p>}
 <div className="flex gap-4"><button disabled={busy||code.length!==6||!factor} className="bg-neonCyan text-black p-3 rounded-xl">{busy?t("Doğrulanıyor…", "Verifying…"):t("Doğrula ve işlemi uygula", "Verify and apply")}</button><button type="button" onClick={()=>finish(null)}>{t("İptal", "Cancel")}</button></div>
 </form></div>;
}
