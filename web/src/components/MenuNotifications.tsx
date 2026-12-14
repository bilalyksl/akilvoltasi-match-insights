import { localizeCatalogText } from '../lib/catalogLocale';
import { getLocale } from '../lib/i18n';
import { t, useLanguage } from '../lib/i18n';
import { useEffect, useState } from 'react';
import { Bell, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from './AuthBootstrap';
import { useArenaRpc } from '../hooks/useArenaRpc';
import AccountSecurityNotice from './AccountSecurityNotice';
interface Notification { action_path?: string|null; id: string; title: string; message: string; created_at: string; read_at: string|null; claimed_at: string|null; gift: {name: string; amount: number}|null }
interface GroupInvite { id: string; group_id: string; name: string; description: string; is_public: boolean }
interface Notifications { invites?: GroupInvite[]; is_admin?: boolean; unread?: number; has_more?: boolean; notifications?: Notification[] }
export default function MenuNotifications({onGiftClaimed}:{onGiftClaimed?:()=>void}) {
  useLanguage();
  const { user } = useAuth(); const [offset,setOffset]=useState(0);
  const { data, error, ready, busy, act } = useArenaRpc<Notifications>('get_notifications', {p_offset:String(offset)}, ['admin_notifications', 'notification_receipts|user_id=eq.'+(user?.id ?? ''), 'group_invites|invited_user_id=eq.'+(user?.id ?? '')],1000);
  const [adminStatus,setAdminStatus]=useState<{userId:string;is_admin:boolean;verified:boolean}|null>(null);
  const [adminError,setAdminError]=useState(false),[adminRetry,setAdminRetry]=useState(0);
  useEffect(()=>{const {data:{subscription}}=supabase.auth.onAuthStateChange(event=>{if(event==='MFA_CHALLENGE_VERIFIED')setAdminRetry(n=>n+1);});return()=>subscription.unsubscribe();},[]);
  useEffect(()=>{let active=true;setAdminStatus(null);setAdminError(false);if(!user?.id)return;
    void supabase.rpc('admin_mfa_status').then(({data:status,error:failure})=>{if(!active)return;if(failure){setAdminError(true);return;}setAdminStatus({userId:user.id,is_admin:!!status?.is_admin,verified:!!status?.verified});},()=>{if(active)setAdminError(true);});
    return()=>{active=false;};
  },[user?.id,adminRetry]);
  const admin=adminStatus?.userId===user?.id&&adminStatus?.is_admin;
  const notifications = data?.notifications ?? [];
  const invites = data?.invites ?? [];
  const count = (data?.unread ?? 0) + invites.length;
  return <div className="flex items-center gap-2">
    {adminError&&<button className="text-xs text-neonCyan" onClick={()=>setAdminRetry(n=>n+1)}>{t("Yönetici bağlantısını yeniden dene", "Retry administrator connection")}</button>}
    {admin && <Link to={adminStatus?.verified?"/admin":"/admin/mfa"} aria-label={adminStatus?.verified?t("Yönetim merkezi", "Administration center"):t("Yönetici doğrulaması", "Administrator verification")} title={adminStatus?.verified?t("Yönetim merkezi", "Administration center"):t("Yönetici doğrulaması", "Administrator verification")} className="text-neonCyan p-2"><Shield size={22}/></Link>}
    <details className="relative">
      <summary aria-label={t("Bildirimler: ", "Notifications: ")+count} title={t("Bildirimler", "Notifications")} className="relative cursor-pointer list-none rounded-xl border-2 border-neonCyan p-2 text-neonCyan"><Bell size={22}/>{count>0&&<span className="absolute -top-2 -right-2 rounded-full bg-neonPink text-white px-1.5 text-xs font-black">{count>99?'99+':count}</span>}</summary>
      <section aria-label={t("Bildirimler", "Notifications")} className="fixed left-4 right-4 top-40 sm:absolute sm:left-auto sm:right-0 sm:top-12 z-[90] sm:w-[min(80vw,360px)] max-h-[min(55vh,420px)] overflow-y-auto rounded-2xl border border-neonCyan bg-black p-4 shadow-xl space-y-3">
        <button type="button" className="float-right text-xs text-neonCyan underline" onClick={event=>event.currentTarget.closest('details')?.removeAttribute('open')}>{t("Kapat", "Close")}</button>
        <h2 className="font-black text-neonCyan">{t("Bildirimler", "Notifications")}</h2>
        {user&&!user.is_anonymous&&<AccountSecurityNotice/>}
        {error&&<p role="alert" className="text-neonPink text-sm">{error}</p>}
        {!ready&&<p role="status">{t("Bildirimler yükleniyor…", "Loading notifications…")}</p>}
        {ready&&!notifications.length&&!invites.length&&!error&&<p className="text-zinc-400 text-sm">{t("Henüz bildirimin yok.", "No notifications yet.")}</p>}
        {invites.length>0&&<div className="space-y-2"><h3 className="text-xs font-black text-neonYellow">{t("GRUP DAVETLERİ", "GROUP INVITATIONS")}</h3>{invites.map(invite=><Link key={invite.id} to={'/groups/'+invite.group_id} className="block rounded-xl bg-cardPop p-3 border border-neonCyan/20 hover:border-neonCyan break-words"><strong className="text-neonCyan">{invite.name}</strong><p className="text-xs text-zinc-300 line-clamp-2 mt-1">{invite.description}</p><span className="text-xs text-neonYellow">{invite.is_public?t("Herkese açık grup", "Public group"):t("Özel grup", "Private group")} {t("· Daveti incele →", "· View invitation →")}</span></Link>)}</div>}
        {notifications.map(notification=><article key={notification.id} className="rounded-xl bg-cardPop p-3 space-y-2 break-words"><strong className={notification.read_at?'text-zinc-300':'text-neonCyan'}>{notification.title}</strong><p className="text-sm whitespace-pre-wrap">{notification.message}</p><time className="block text-xs text-zinc-400" dateTime={notification.created_at}>{new Date(notification.created_at).toLocaleString(getLocale())}</time>
        {notification.action_path&&/^\/tournament-invite\/[0-9a-f-]{36}$/i.test(notification.action_path)&&<Link to={notification.action_path} onClick={()=>{if(!notification.read_at)void act('read_notification',{p_id:notification.id});}} className="block rounded-xl border border-neonCyan px-3 py-2 text-sm font-black text-neonCyan">{t("Turnuva davetini aç ve kaydol →", "Open tournament invitation and register →")}</Link>}{notification.gift&&<div className="border border-neonYellow/40 rounded-xl p-3"><p className="text-neonYellow text-sm font-black">🎁 {notification.gift.amount} {localizeCatalogText(notification.gift.name)}</p><button disabled={busy||!!notification.claimed_at} className="mt-2 text-sm text-neonGreen disabled:text-zinc-400" onClick={async()=>{const result=await act('claim_notification_gift',{p_id:notification.id});if(result!==undefined)onGiftClaimed?.();}}>{notification.claimed_at?t("Hediye alındı ✓", "Gift claimed ✓"):t("Hediyeyi al", "Claim gift")}</button></div>}
        {!notification.read_at&&<button disabled={busy} onClick={()=>void act('read_notification',{p_id:notification.id})} className="text-xs text-zinc-300">{t("Okundu işaretle", "Mark as read")}</button>}</article>)}
        <div className="flex justify-between gap-3 text-xs text-neonCyan">{offset>0&&<button onClick={()=>setOffset(Math.max(0,offset-20))}>{t("← Daha yeni", "← Newer")}</button>}{data?.has_more&&<button onClick={()=>setOffset(offset+20)}>{t("Daha eski →", "Older →")}</button>}</div>
        <Link to="/groups?tab=invites" className="block text-sm text-neonYellow">{t("Grup davetlerine git →", "Go to group invitations →")}</Link>
      </section>
    </details>
  </div>;
}
