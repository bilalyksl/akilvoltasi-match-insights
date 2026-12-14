import { t, useLanguage, getLocale } from '../lib/i18n';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout, { AdminFeedback } from '../components/admin/AdminLayout';
import { useArenaRpc } from '../hooks/useArenaRpc';
import { supabase } from '../lib/supabaseClient';
import { errorMessage } from '../services/progressionService';

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const oldestDay = () => { const date = new Date(today() + 'T00:00:00Z'); date.setUTCDate(date.getUTCDate() - 29); return date.toISOString().slice(0, 10); };
const stamp = (value: string | null) => value ? new Date(value).toLocaleString(getLocale(), { timeZone: 'Europe/Istanbul' }) : '—';
const areas: Record<string, string> = { get home() { return t("Ana sayfa", "Home"); }, get lobby() { return t("Lobi", "Lobby"); }, get game() { return t("Oyun", "Game"); }, get world() { return t("Dünya", "World"); }, get store() { return t("Mağaza", "Store"); }, get profile() { return t("Profil", "Profile"); }, get admin() { return t("Yönetim", "Management"); }, get other() { return t("Diğer", "Other"); } };
interface Row { id?: string; user_id: string; username: string; is_guest: boolean; area: string; room_id: string | null; last_seen_at: string; session_count?: number; started_at?: string; ended_at: string | null; status?: string }
interface Presence { server_now: string; day: string; ttl_seconds: number; retention_days: number; summary: { online_users: number; online_members: number; online_guests: number; online_bots?: number; day_users: number; day_sessions: number }; online: Row[]; history: Row[]; has_more: boolean; total: number }

export default function AdminPresence() {
  useLanguage();
  const access = useArenaRpc<boolean>('is_site_admin');
  return <AdminLayout title={t("Çevrimiçi oyuncular", "Online players")} description={t("Gerçek hesap ve misafir oturumlarını takip et. Zamanlar Türkiye saatidir; kayıtlar yalnız yöneticilere açıktır.", "Track member and guest sessions. Times are shown in Istanbul time. Only administrators can view these records.")}>
    <AdminFeedback ready={access.ready} error={access.error} loading={t("Yönetici yetkisi kontrol ediliyor…", "Checking administrator access…")} retry={access.load} />
    {access.ready && !access.error && access.data !== true && <p role="alert">{t("Yönetici yetkisi gerekli. Bu hesapla oturum kayıtlarına erişilemiyor.", "Administrator access required. This account cannot access session records.")}</p>}
    {access.data === true && !access.error && <PresenceReport />}
  </AdminLayout>;
}

function PresenceReport() {
  useLanguage();
  const [day, setDay] = useState(today), [search, setSearch] = useState(''), [query, setQuery] = useState(''), [offset, setOffset] = useState(0);
  // Locks and responses belong to one filter scope.
  const scope = useMemo(() => ({ active: false, busy: false, version: 0, controller: null as AbortController | null }), [day, query, offset]);
  const [state, setState] = useState({ scope, data: null as Presence | null, error: '', ready: false, busy: false });
  const load = useCallback(async () => {
    if (!scope.active || scope.busy) return;
    scope.busy = true;
    const version = scope.version;
    const controller = new AbortController();
    scope.controller = controller;
    const timer = setTimeout(() => controller.abort(), 10000);
    setState(previous => previous.scope === scope ? { ...previous, busy: true } : previous);
    try {
      const result = await supabase.rpc('admin_presence', { p_day: day, p_search: query, p_offset: offset }).abortSignal(controller.signal);
      if (result.error) throw result.error;
      if (scope.active && scope.version === version) setState({ scope, data: result.data as Presence, error: '', ready: true, busy: false });
    } catch (error) {
      if (scope.active && scope.version === version) setState({ scope, data: null, error: errorMessage(error), ready: true, busy: false });
    } finally { clearTimeout(timer); if (scope.version === version) scope.busy = false; if (scope.controller === controller) scope.controller = null; }
  }, [scope, day, query, offset]);
  useEffect(() => {
    scope.active = true;
    setState({ scope, data: null, error: '', ready: false, busy: false });
    const refresh = () => { if (!document.hidden) void load(); };
    refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { scope.active = false; scope.version++; scope.busy = false; scope.controller?.abort(); clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [load, scope]);
  const { data, error, ready, busy } = state.scope === scope ? state : { data: null, error: '', ready: false, busy: false };
  return <>
    <form className="flex flex-wrap gap-3 items-end" onSubmit={event => { event.preventDefault(); setOffset(0); setQuery(search.trim()); }}>
      <label>{t("Tarih", "Date")}<input aria-label={t("Ziyaret tarihi", "Visit date")} required type="date" value={day} min={oldestDay()} max={today()} onChange={event => { if (event.target.value) setDay(event.target.value); setOffset(0); }} className="block bg-black p-3 rounded-xl" /></label>
      <label className="flex-1 min-w-0">{t("Oyuncu", "Player")}<input aria-label={t("Ziyaretçi ara", "Search visitors")} value={search} maxLength={100} onChange={event => setSearch(event.target.value)} placeholder={t("Kullanıcı adı veya ID", "Username or ID")} className="block w-full bg-black p-3 rounded-xl" /></label>
      <button className="bg-neonCyan text-black p-3 rounded-xl">{t("Ara", "Search")}</button><button type="button" disabled={busy} onClick={() => void load()} className="p-3 text-neonCyan disabled:opacity-40">{t("Yenile", "Refresh")}</button>
    </form>
    <AdminFeedback ready={ready} error={error} loading={t("Oturumlar yükleniyor…", "Loading sessions…")} retry={load} />
    {data && !error && <>
      <p className="text-sm text-zinc-300">{t("Son güncelleme:", "Last updated:")} {stamp(data.server_now)} {t("· Görünürken 30 saniyede yenilenir. Çevrimiçi: son", "· Refreshes every 30 seconds while visible. Online: unique users with a signal in the last")} {data.ttl_seconds} {t("saniyede sinyal alınan benzersiz kullanıcı.", "seconds.")}</p>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">{[[t("Çevrimiçi kişi", "Online people"), data.summary.online_users], [t("Üye", "Member"), data.summary.online_members], [t("Misafir", "Guest"), data.summary.online_guests], [t("Bot (ayrı)", "Bots (separate)"), data.summary.online_bots ?? t("Veri yok", "No data")], [t("Günün kişileri", "Today's people"), data.summary.day_users], [t("Günün oturumları", "Today's sessions"), data.summary.day_sessions]].map(([label, value]) => <article className="bg-black p-4 rounded-xl" key={label}><h2 className="text-sm">{label}</h2><strong className="text-2xl text-neonCyan">{value}</strong></article>)}</div>
      <section className="space-y-3" aria-label={t("Çevrimiçi listesi", "Online list")}><h2 className="text-xl font-bold">{t("Şu an çevrimiçi", "Online now")}</h2>
        {!data.online.length && <p role="status">{t("Bu aramayla eşleşen çevrimiçi oyuncu yok.", "No online players match this search.")}</p>}
        {data.online.map(row => <article key={row.user_id} className="bg-black rounded-xl p-4 break-words"><Link className="text-neonCyan font-bold" to={'/admin/players?player=' + encodeURIComponent(row.user_id)}>{row.username || t("İsimsiz", "Unnamed")}</Link><p>{row.is_guest ? t("Misafir", "Guest") : t("Üye", "Member")} · {areas[row.area] ?? t("Diğer", "Other")} · {row.session_count ?? 1} {t("oturum", "sessions")}</p><p className="text-sm text-zinc-400">{t("Son sinyal", "Last signal")} {stamp(row.last_seen_at)}</p></article>)}
        {data.online.length === 100 && <p>{t("İlk 100 kişi gösteriliyor. Aramayla daraltabilirsin.", "Showing the first 100 people. Narrow the list with search.")}</p>}
      </section>
      <section className="space-y-3" aria-label={t("Oturum geçmişi", "Session history")}><h2 className="text-xl font-bold">{t("Günlük oturum geçmişi", "Daily session history")}</h2>
        <p className="text-sm text-zinc-300">{t("Sekmenin kapanışı anında bilinemez. Sinyal kesilmesi veya oturum iptalinde ayrılış zamanı yaklaşık hesaplanır. Aynı kişi farklı oturumlarda tekrar görünebilir; günlük kişi sayısı tekrarları çıkarır. Geçmiş", "Tab closure cannot be detected instantly. Departure after signal loss or session revocation is estimated. The same person may appear in several sessions; daily people counts remove duplicates. History is retained for")} {data.retention_days} {t("gün saklanır.", "days.")}</p>
        {!data.history.length && <p role="status">{t("Seçilen gün için oturum bulunamadı.", "No sessions for the selected day.")}</p>}
        {data.history.map(row => <article key={row.id} className="border border-white/15 rounded-xl p-4 break-words"><strong>{row.username || t("İsimsiz", "Unnamed")} · {row.is_guest ? t("Misafir", "Guest") : t("Üye", "Member")}</strong><p>{areas[row.area] ?? t("Diğer", "Other")} · {row.status === 'online' ? t("Çevrimiçi", "Online") : row.status === 'explicit_logout' ? t("Çıkış yapıldı", "Signed out") : row.status === 'revoked' ? t("Oturum kapatıldı — yaklaşık ayrılış", "Session closed — estimated departure") : t("Zaman aşımı — yaklaşık ayrılış", "Timed out — estimated departure")}</p><p className="text-sm">{t("Giriş:", "Signed in:")} {stamp(row.started_at ?? null)}<br />{t("Son sinyal:", "Last signal:")} {stamp(row.last_seen_at)}<br />{['timeout', 'revoked'].includes(row.status ?? '') ? t("Yaklaşık ayrılış", "Estimated departure") : t("Ayrılış", "Departure")}: {stamp(row.ended_at)}</p></article>)}
        <div className="flex gap-4 items-center"><button disabled={!offset || busy} onClick={() => setOffset(value => Math.max(0, value - 50))} className="p-3 text-neonCyan disabled:opacity-40">{t("Önceki", "Previous")}</button><span>{t("Sayfa", "Page")} {offset / 50 + 1} · {data.total} {t("kayıt", "records")}</span><button disabled={!data.has_more || busy} onClick={() => setOffset(value => value + 50)} className="p-3 text-neonCyan disabled:opacity-40">{t("Sonraki", "Next")}</button></div>
      </section>
    </>}
  </>;
}
