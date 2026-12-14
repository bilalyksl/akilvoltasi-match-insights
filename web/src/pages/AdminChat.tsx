import { t, useLanguage } from '../lib/i18n';
import {useState} from 'react';
import AdminLayout from '../components/admin/AdminLayout';
import {useArenaRpc} from '../hooks/useArenaRpc';
interface Settings {enabled:boolean;clear_version:number}
type Preview={token:string;message_count:number;expires_at:string};
export default function AdminChat(){
  useLanguage();
 const {data,error,ready,busy,act,load}=useArenaRpc<Settings>('get_admin_chat_settings',{},['chat_settings']);
 const [preview,setPreview]=useState<Preview|null>(null),[notice,setNotice]=useState('');
 async function toggle(){if(!data)return;setNotice('');const r=await act('set_global_chat_enabled',{p_enabled:!data.enabled});if(r!==undefined)setNotice(t("Sohbet ayarı kaydedildi.", "Chat setting saved."));}
 async function prepare(){setNotice('');const r=await act('admin_chat_clear_preview',{}) as Preview|undefined;if(r)setPreview(r);}
 async function clear(){if(!preview)return;const r=await act('admin_confirm_chat_clear',{p_token:preview.token}) as {deleted_count:number}|undefined;if(r){setPreview(null);setNotice(t("{count} mesaj silindi.", r.deleted_count === 1 ? "{count} message deleted." : "{count} messages deleted.", { count: r.deleted_count }));}}
 return <AdminLayout title={t("GENEL SOHBET YÖNETİMİ", "PUBLIC CHAT MANAGEMENT")}><div className="w-full max-w-3xl space-y-6">
 {!ready&&<p role="status">{t("Sohbet ayarları yükleniyor…", "Loading chat settings…")}</p>}
 {error&&<div role="alert" className="text-neonPink">{error} <button disabled={busy} onClick={()=>void load()}>{t("Tekrar dene", "Try again")}</button></div>}
 {notice&&<p role="status" className="text-neonGreen">{notice}</p>}
 {data&&<><section className="rounded-2xl bg-cardPop p-5 space-y-4"><h2 className="font-black">{t("Genel sohbet", "Public chat")}</h2><p>{t("Kapatıldığında yeni mesaj gönderilemez. Mevcut mesajlar korunur.", "When disabled, no new messages can be sent. Existing messages are preserved.")}</p><button role="switch" aria-label={t("Genel sohbet", "Public chat")} aria-checked={data.enabled} disabled={busy||!!preview} onClick={()=>void toggle()} className="rounded-xl bg-neonCyan text-black px-5 py-3 font-black disabled:opacity-50">{data.enabled?t("Açık · Kapat", "Enabled · Disable"):t("Kapalı · Aç", "Disabled · Enable")}</button></section>
 <section className="rounded-2xl border border-neonPink p-5 space-y-4"><h2 className="font-black">{t("Sohbeti temizle", "Clear chat")}</h2><p>{t("Önizlemedeki mesajlar kalıcı olarak silinir. Sonradan gönderilen yeni mesajlar korunur.", "Previewed messages are permanently deleted. Messages sent afterward are preserved.")}</p>
 {!preview?<button disabled={busy} onClick={()=>void prepare()} className="rounded-xl bg-neonPink px-5 py-3 font-black">{t("Temizleme önizlemesi", "Clear-chat preview")}</button>:<div role="group" aria-label={t("Sohbet temizleme onayı", "Confirm clearing chat")} className="space-y-4"><p className="text-neonYellow">{preview.message_count} {t("mesaj silinecek. Bu işlem geri alınamaz.", "messages will be deleted. This action cannot be undone.")}</p><p>{t("Önizleme 5 dakika geçerlidir. Sohbetin açık/kapalı ayarı değişmez.", "The preview is valid for 5 minutes. Chat's enabled/disabled setting is unchanged.")}</p><div className="flex flex-wrap gap-4"><button autoFocus disabled={busy} onClick={()=>setPreview(null)} className="rounded-xl border px-5 py-3">{t("Vazgeç", "Cancel")}</button><button disabled={busy||!preview.message_count} onClick={()=>void clear()} className="rounded-xl bg-neonPink px-5 py-3 font-black">{t("Onayla, önizlemedeki mesajları sil", "Confirm and delete previewed messages")}</button><button disabled={busy} onClick={()=>void prepare()}>{t("Önizlemeyi yenile", "Refresh preview")}</button></div></div>}</section></>}
 </div></AdminLayout>;
}
