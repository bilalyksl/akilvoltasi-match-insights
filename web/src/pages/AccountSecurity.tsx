import { t, useLanguage, getLocale } from '../lib/i18n';
import {useState} from 'react';
import {Link} from 'react-router-dom';
import NeonLayout from '../components/NeonLayout';
import {useArenaRpc} from '../hooks/useArenaRpc';
type Security={sessions:{id:string;created_at:string;last_seen_at:string;user_agent:string;current:boolean}[];events:{id:string;kind:string;created_at:string;read_at:string|null;details:{user_agent?:string;count?:number}}[];unread_count:number};
const labels:Record<string,string>={get new_session() { return t("Yeni oturum açıldı", "New session started"); },get mfa_enabled() { return t("İki aşamalı doğrulama etkinleştirildi", "Two-factor authentication enabled"); },get mfa_removed() { return t("Doğrulayıcı kaldırıldı", "Authenticator removed"); },get sessions_revoked() { return t("Diğer oturumlar kapatıldı", "Other sessions signed out"); }};
export default function AccountSecurity(){
  useLanguage();
 const {data,error,ready,busy,act,load}=useArenaRpc<Security>('get_account_security',{},[],30000);
 const [confirm,setConfirm]=useState(false),[notice,setNotice]=useState('');
 const others=data?.sessions.filter(s=>!s.current).length??0;
 return <NeonLayout><main className="w-full max-w-3xl mx-auto p-4 md:p-8 space-y-6">
 <Link to="/profile" className="text-neonCyan">{t("← Profilim", "← My profile")}</Link><h1 className="text-3xl font-black">{t("Hesap güvenliği", "Account security")}</h1>
 {!ready&&<p role="status">{t("Oturumlar yükleniyor…", "Loading sessions…")}</p>}
 {error&&<p role="alert">{error} <button onClick={()=>void load()}>{t("Tekrar dene", "Try again")}</button></p>}
 {notice&&<p role="status">{notice}</p>}
 {data&&<>
 <section className="space-y-3"><h2 className="text-xl font-bold">{t("Açık oturumlar", "Active sessions")}</h2><p>{t("En fazla 100 oturum gösterilir. Cihaz bilgisi tarayıcı tarafından bildirilir; cihaz kimliği kanıtı değildir.", "Up to 100 sessions are shown. Device details are reported by the browser and do not prove device identity.")}</p>
 {data.sessions.map(s=><article key={s.id} className="bg-cardPop rounded-xl p-4 break-words"><strong>{s.current?t("Bu oturum", "This session"):t("Diğer oturum", "Other session")}</strong><p>{s.user_agent||t("Tarayıcı bilgisi yok", "No browser information")}</p><p>{t("Açılış:", "Started:")} {new Date(s.created_at).toLocaleString(getLocale())}</p><p>{t("Son oturum güncellemesi:", "Last session update:")} {new Date(s.last_seen_at).toLocaleString(getLocale())}</p></article>)}
 {!confirm?<button disabled={busy||!others} onClick={()=>setConfirm(true)} className="border border-neonPink p-3 rounded-xl">{t("Diğer oturumlardan çıkış yap", "Sign out other sessions")}</button>:<div role="group" aria-label={t("Oturum kapatma onayı", "Confirm sign-out")} className="border border-neonPink p-4 space-y-3"><p>{t("Bu oturum açık kalacak. Hesabındaki diğer tüm oturumlar kapatılacak. Listede", "This session will stay signed in. All other sessions on your account will be signed out. The list shows")} {others} {t("diğer oturum görünüyor.", "other sessions.")}</p><button disabled={busy} onClick={async()=>{const r=await act('revoke_other_sessions',{}) as {revoked:number}|undefined;if(r){setNotice(r.revoked+t(" oturum kapatıldı.", " sessions signed out."));setConfirm(false);}}} className="p-3 text-neonPink">{t("Onayla ve diğer oturumları kapat", "Confirm and sign out other sessions")}</button><button disabled={busy} onClick={()=>setConfirm(false)}>{t("Vazgeç", "Cancel")}</button></div>}
 <p className="text-sm text-zinc-400">{t("Kapatılan oturumların oyun API erişimi kesilir. Bazı sağlayıcı bağlantılarında mevcut erişim belirtecinin süresinin dolması gerekebilir.", "Signed-out sessions lose game API access. Some provider connections may remain active until their current access token expires.")}</p></section>
 <section className="space-y-3"><h2 className="text-xl font-bold">{t("Güvenlik bildirimleri", "Security notifications")}</h2><p>{t("Son 90 günden en fazla 50 olay gösterilir. Yeni kayıtlar sayfa açıldığında veya yenilendiğinde alınır.", "Up to 50 events from the last 90 days are shown. New records load when you open or refresh this page.")}</p>
 <button disabled={busy} onClick={()=>void load()} className="p-2 text-neonCyan">{t("Yenile", "Refresh")}</button>
 {!!data.events.some(e=>!e.read_at)&&<button disabled={busy} onClick={()=>void act('mark_security_events_read',{p_ids:data.events.filter(e=>!e.read_at).map(e=>e.id)})} className="p-2 text-neonCyan">{t("Görünenleri okundu işaretle", "Mark visible notifications as read")}</button>}
 {!data.events.length&&<p>{t("Henüz güvenlik bildirimi yok.", "No security notifications yet.")}</p>}
 {data.events.map(e=><article key={e.id} className="bg-cardPop p-4 rounded-xl break-words"><h3 className="font-bold">{labels[e.kind]??t("Güvenlik olayı", "Security event")}{!e.read_at?t(" · Yeni", " · New"):''}</h3><time dateTime={e.created_at}>{new Date(e.created_at).toLocaleString(getLocale())}</time>{e.details.user_agent&&<p>{e.details.user_agent}</p>}{typeof e.details.count==='number'&&<p>{e.details.count} {t("oturum", "sessions")}</p>}</article>)}</section></>}
 </main></NeonLayout>;
}
