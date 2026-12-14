import { t, useLanguage, getLocale } from '../lib/i18n';
import AdminLayout,{AdminFeedback} from '../components/admin/AdminLayout';
import {useArenaRpc} from '../hooks/useArenaRpc';
type Event={day:string;kind:string;actor_id:string;operation:string;count:number;last_at:string};
type Data={events:Event[];auth_events:{action:string;count:number;last_at:string}[];auth_sample_limit:number};
export default function AdminSecurityEvents(){
  useLanguage();
 const {data,error,ready,load}=useArenaRpc<Data>('admin_security_events',{},[],30000);
 return <AdminLayout title={t("Güvenlik olayları", "Security events")} description={t("Olaylar günlük olarak birleştirilir. Bu ekran sürekli sorgulama yapmaz.", "Events are aggregated daily. This screen does not continuously poll.")}><div className="space-y-5">
 <button onClick={()=>void load()} className="rounded-xl bg-neonCyan text-black px-4 py-3">{t("Yenile", "Refresh")}</button>
 <AdminFeedback ready={ready} error={error} loading={t("Güvenlik kayıtları yükleniyor…", "Loading security records…")} retry={load}/>
 {data&&<><section className="space-y-3"><h2 className="font-bold text-xl">{t("Son 30 gün · İstek cezaları ve yönetici işlemleri", "Last 30 days · Request penalties and administrator actions")}</h2><p className="text-sm text-zinc-400">{t("En son 100 özet. Yönetici işlemleri yalnız başarıyla tamamlanan istekleri gösterir.", "Latest 100 summaries. Administrator actions show only successfully completed requests.")}</p>
 {!data.events.length&&<p>{t("Henüz kayıt yok.", "No records yet.")}</p>}{data.events.map(e=><article className="rounded-xl bg-cardPop p-4 break-words" key={[e.day,e.kind,e.actor_id,e.operation].join(':')}><strong>{e.kind==='rate_penalty'?t("İstek bekleme cezası", "Request cooldown penalty"):t("Yönetici işlemi", "Administrator action")} · {e.count} {t("kez", "times")}</strong><p>{e.operation}</p><p className="text-xs text-zinc-400">{t("Hesap:", "Account:")} {e.actor_id}</p><time>{new Date(e.last_at).toLocaleString(getLocale())}</time></article>)}</section>
 <section className="space-y-3"><h2 className="font-bold text-xl">{t("Kimlik doğrulama olayları", "Authentication events")}</h2><p className="text-sm text-zinc-400">{t("Son 24 saatteki en yeni", "Most recent")} {data.auth_sample_limit} {t("Auth kaydının özeti. Sağlayıcının kaydetmediği giriş denemeleri burada görünmez.", "authentication records from the last 24 hours. Sign-in attempts not recorded by the provider do not appear here.")}</p>
 {!data.auth_events.length&&<p>{t("Listelenecek kimlik doğrulama olayı yok.", "No authentication events to list.")}</p>}{data.auth_events.map(e=><article key={e.action??'unknown'} className="rounded-xl bg-cardPop p-4"><strong>{e.action??t("Diğer olay", "Other event")} · {e.count}</strong><p>{new Date(e.last_at).toLocaleString(getLocale())}</p></article>)}</section></>}
 </div></AdminLayout>;
}
