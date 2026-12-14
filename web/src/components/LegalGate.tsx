import { localizeLegalRelease } from '../lib/legalLocale';
import { t, useLanguage } from '../lib/i18n';
import { signOut } from '../services/authService';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from './AuthBootstrap';
import { release, meta, downloadLegal } from '../services/legalService';
import { errorMessage } from '../services/progressionService';

export default function LegalGate({children}:{children:ReactNode}) {
  const language = useLanguage();
  const displayRelease = localizeLegalRelease(release, language);
 const {user}=useAuth();const location=useLocation();
 const [status,setStatus]=useState<{userId:string;accepted:boolean;version:string;sha256:string}|null>(null);
 const [error,setError]=useState('');const [retry,setRetry]=useState(0);const [checked,setChecked]=useState(false);const [busy,setBusy]=useState(false);
 const request=useRef(crypto.randomUUID());const lock=useRef(false);
 const exempt=location.pathname.startsWith('/yasal/') || ['/legal-account','/browser-security','/auth','/reset-password','/forgot-password','/'].includes(location.pathname);
 useEffect(()=>{
  let active=true;setStatus(null);setChecked(false);setError('');request.current=crypto.randomUUID();
  if(!user||user.is_anonymous||exempt)return;
  async function load(){try{const r=await supabase.rpc('get_legal_status');if(r.error)throw r.error;if(!r.data||typeof r.data.accepted!=='boolean')throw Error(t("Onay durumu doğrulanamadı.", "Could not verify consent status."));if(active){setStatus({...r.data,userId:user!.id});setError('');}}catch(e){if(active){setStatus(null);setError(errorMessage(e));}}}
  const refresh=()=>{void load();};
  void load();window.addEventListener('focus',refresh);return()=>{active=false;window.removeEventListener('focus',refresh);};
 },[user?.id,user?.is_anonymous,retry,exempt]);
 if(!user||user.is_anonymous||exempt)return children;
 if(status?.userId!==user.id)return <main className="min-h-screen bg-bgPop text-white flex items-center justify-center p-4"><section className="max-w-md text-center space-y-4">
  {error?<><p role="alert" className="text-neonPink">{error}</p><button onClick={()=>setRetry(x=>x+1)} className="text-neonCyan underline">{t("Tekrar kontrol et", "Check again")}</button><Link to="/legal-account" className="block text-sm text-neonCyan underline">{t("Onay kayıtlarım ve başvurularım", "My consent records and requests")}</Link><button onClick={()=>void signOut()} className="block mx-auto underline">{t("Çıkış yap", "Sign out")}</button></>:<p role="status" aria-label={t("Onay durumu kontrol ediliyor", "Checking consent status")}>{t("Yükleniyor…", "Loading…")}</p>}
 </section></main>;
 if(status?.userId===user.id&&status.accepted)return children;
 const matched=status?.version===meta.version&&status?.sha256===meta.sha256;
 async function accept(){
  if(lock.current||!checked||!matched)return;lock.current=true;setBusy(true);setError('');
  try {const r=await supabase.rpc('accept_membership',{p_version:meta.version,p_sha256:meta.sha256,p_accept:true,p_request_id:request.current});if(r.error)throw r.error;if(!r.data)throw Error(t("Onay kaydı doğrulanamadı.", "Could not verify consent record."));setStatus(previous=>previous&&previous.userId===user?.id?{...previous,accepted:true}:previous);}
  catch(e){setError(errorMessage(e));}finally{lock.current=false;setBusy(false);}
 }
 return <main className="min-h-screen bg-bgPop text-white flex justify-center p-4 md:p-10"><section className="max-w-2xl w-full bg-cardPop rounded-3xl border-2 border-neonCyan p-6 space-y-5 self-start">
  <h1 className="text-2xl font-black">{t("Üyelik koşulları", "Membership terms")}</h1>
  <p>{t("Oyuna devam etmeden önce üyelik sözleşmesini inceleyip kabul et. Bu işlem satış veya ödeme onayı değildir; satın alma onayları her işlemde ayrıca alınır.", "Review and accept the membership agreement before continuing. This is not approval of a sale or payment; each purchase requires separate confirmation.")}</p>
  <p className="text-sm text-zinc-300">{t("Sürüm:", "Version:")} {release.version}{t(". Üyelik sözleşmesi kabulü sunucu zamanı ve metin sürümüyle hesabına kaydedilir.", ". Acceptance is recorded on your account with the server time and document version.")}</p>
  <a href={'/yasal/kullanim-kosullari?version='+release.version} target="_blank" rel="noopener noreferrer" className="block text-neonCyan underline">{t("Üyelik Sözleşmesini aç — yeni sekme", "Open Membership Agreement — new tab")}</a>
  <div className="bg-black rounded-xl p-4 space-y-3"><h2 className="font-bold">{t("Kişisel veriler hakkında bilgilendirme", "Personal data information")}</h2><div className="flex flex-wrap gap-3">{[['kvkk',t("KVKK Aydınlatma Metni", "Personal Data Notice")],['gizlilik',t("Gizlilik Politikası", "Privacy Policy")],['cerezler',t("Çerez Bildirimi", "Cookie Notice")]].map(([slug,label])=><a key={slug} href={'/yasal/'+slug+'?version='+release.version} target="_blank" rel="noopener noreferrer" className="text-neonCyan underline text-sm">{label}</a>)}</div><p className="text-xs text-zinc-300">{t("Bu bağlantıların sunulması kaydedilir; okuduğun veya kişisel veri işlemelerine açık rıza verdiğin varsayılmaz. Pazarlama izni alınmaz.", "Presentation of these links is recorded; this does not imply you read them or consented to personal data processing. Marketing consent is not requested.")}</p></div>
  <button className="text-neonCyan underline text-sm" onClick={()=>downloadLegal(release)}>{t("Metinlerin kopyasını indir", "Download a copy of the documents")}</button>
  {status&&!matched&&<p role="alert">{t("Metin sürümü güncellendi. Güncel metni görmek için sayfayı yenile.", "Document version updated. Refresh to see the latest text.")}</p>}
  {matched&&<label className="flex gap-3 items-start"><input type="checkbox" checked={checked} disabled={busy} onChange={e=>setChecked(e.target.checked)} className="mt-1 w-5 h-5 shrink-0"/><span>{displayRelease.membership_statement}</span></label>}
  {error&&<p role="alert" className="text-neonPink">{error}</p>}
  <div className="flex flex-wrap gap-3"><button disabled={!matched||!checked||busy} onClick={()=>void accept()} className="bg-neonGreen text-black rounded-xl p-3 font-bold disabled:opacity-40">{busy?t("Kaydediliyor…", "Saving…"):t("Kabul et ve devam et", "Accept and continue")}</button>{error&&<button onClick={()=>setRetry(x=>x+1)} className="underline">{t("Tekrar kontrol et", "Check again")}</button>}<button disabled={busy} onClick={()=>void signOut()} className="underline">{t("Kabul etmiyorum, çıkış yap", "Decline and sign out")}</button></div>
  <Link to="/legal-account" className="block text-sm text-neonCyan underline">{t("Onay kayıtlarım, veri talepleri ve hesap kapatma", "My consents, data requests, and account closure")}</Link>
 </section></main>;
}
