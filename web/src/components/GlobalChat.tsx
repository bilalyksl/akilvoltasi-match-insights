import { getLocale } from '../lib/i18n';
import { t, useLanguage } from '../lib/i18n';
import PlayerRoomLink from './PlayerRoomLink';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabaseClient';
import { errorMessage } from '../services/progressionService';
import { chatDayStart } from '../lib/chatDay';
import type { ChatMessage } from '../types/progression';

export default function GlobalChat() {
  useLanguage();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [connected, setConnected] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(0);
  const lock = useRef(false);
  const deadline = useRef(0);
  const clearedAt = useRef(0);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true; let version = 0; let initialized = false; let day=chatDayStart();
    let midnight: ReturnType<typeof setTimeout>;
    const rollover=()=>{const next=chatDayStart();if(next!==day){day=next;version++;initialized=false;setMessages([]);setHistory([]);}return day;};
    const load = async () => {
      const start=rollover();
      const request = ++version;
      try {
        const [settings, rows] = await Promise.all([
          supabase.from('chat_settings').select('is_global_chat_enabled,cleared_at').eq('id', 1).single(),
          supabase.from('global_chat_messages').select('id,user_id,username,level,message,created_at').gte('created_at',new Date(start).toISOString()).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(3),
        ]);
        if (settings.error) throw settings.error;
        if (rows.error) throw rows.error;
        if (!active || request !== version) return;
        if(chatDayStart()!==start){rollover();void load();return;}
        const cutoff=Date.parse(settings.data.cleared_at ?? '') || 0;
        if(cutoff>clearedAt.current){clearedAt.current=cutoff;initialized=false;}
        const snapshot = ((rows.data ?? []) as ChatMessage[]).filter(row=>Date.parse(row.created_at)>=Math.max(start,clearedAt.current)).reverse();
        if (!initialized) { setHistory(snapshot.map(row => row.id)); initialized = true; }
        setEnabled(settings.data.is_global_chat_enabled);
        setMessages(current => [...new Map([...snapshot, ...current].filter(row=>Date.parse(row.created_at)>=clearedAt.current).map(row => [row.id, row])).values()].sort((a,b) => a.created_at.localeCompare(b.created_at)).slice(-100));
        setError(''); setReady(true);
      } catch (err) { if (active && request === version) setError(errorMessage(err)); }
    };
    const channel = supabase.channel(`global-chat:${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'global_chat_messages' }, payload => {
        if (!active) return;
        if (payload.eventType === 'INSERT') {
          const row = payload.new as ChatMessage;
          if(Date.parse(row.created_at)<Math.max(rollover(),clearedAt.current))return;
          setMessages(current => [...current.filter(message => message.id !== row.id), row].sort((a,b) => a.created_at.localeCompare(b.created_at)).slice(-100));
        } else if (payload.eventType === 'DELETE' && payload.old.id) setMessages(current => current.filter(row => row.id !== payload.old.id));
        else void load();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_settings' }, () => void load())
      .subscribe(status => { if (!active) return; setConnected(status === 'SUBSCRIBED'); if (status === 'SUBSCRIBED') void load(); });
    void load();
    const scheduleMidnight=()=>{midnight=setTimeout(()=>{rollover();void load();scheduleMidnight();},Math.max(50,day+86400000-Date.now()+20));};
    scheduleMidnight();
    const refreshTimer=setInterval(()=>{if(!document.hidden)void load();},15000);
    const onFocus = () => {if(!document.hidden)void load();};
    document.addEventListener('visibilitychange',onFocus);
    window.addEventListener('focus', onFocus);
    return () => { active = false; version++; clearTimeout(midnight);clearInterval(refreshTimer);document.removeEventListener('visibilitychange',onFocus); window.removeEventListener('focus', onFocus); void supabase.removeChannel(channel); };
  }, []);
  useEffect(() => { const timer = setInterval(() => setSeconds(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000))), 250); return () => clearInterval(timer); }, []);
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [messages]);
  async function send(event: FormEvent) {
    event.preventDefault();
    if (lock.current || !enabled || !text.trim() || Date.now() < deadline.current) return;
    lock.current = true; setBusy(true); setError('');
    try {
      const { data, error: err } = await supabase.rpc('send_global_message', { p_message: text.trim() });
      if (err) throw err;
      const message = data as ChatMessage;
      setMessages(rows => [...rows.filter(row => row.id !== message.id), message].filter(row=>Date.parse(row.created_at)>=Math.max(chatDayStart(),clearedAt.current)).sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(-50));
      setText(''); deadline.current = Date.now() + 5000; setSeconds(5);
    } catch (err) { setError(errorMessage(err)); }
    finally { lock.current = false; setBusy(false); }
  }
  return <section className="bg-black border-2 border-neonPink rounded-3xl p-5 space-y-4 shadow-[5px_5px_0_#ff007f]" aria-label={t("Genel Sohbet", "Global Chat")}>
    <div className="flex items-center justify-between"><h2 className="text-sm font-black text-neonPink">{t("GENEL SOHBET", "GLOBAL CHAT")}</h2><span className="text-[10px] text-zinc-400">{connected ? t("CANLI", "LIVE") : t("BAĞLANIYOR", "CONNECTING")}</span></div>
    <p className="text-[10px] text-zinc-400">{t("Bugünün sohbeti · Türkiye saatiyle 00.00’da yenilenir", "Today's chat · Resets at midnight Türkiye time")}</p>
    <div ref={log} role="log" aria-label={t("Sohbet mesajları", "Chat messages")} aria-live="polite" className="h-64 overflow-y-auto space-y-3 pr-1">{messages.map(message => <div key={message.id} className="rounded-xl bg-cardPop p-3 text-xs"><div className="flex justify-between gap-2 text-neonCyan"><strong className="truncate"><PlayerRoomLink userId={message.user_id} username={message.username}>{message.username}</PlayerRoomLink></strong><span className="shrink-0">Lv. {message.level}</span></div><p className="mt-2 whitespace-pre-wrap break-words text-zinc-100">{message.message}</p><time className="block mt-2 text-[10px] text-zinc-400" dateTime={message.created_at}>{new Date(message.created_at).toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' })}</time></div>)}{!messages.length && <p className="text-xs text-zinc-400">{ready ? t("İlk mesajı sen yaz.", "Be the first to send a message.") : t("Sohbet yükleniyor…", "Loading chat…")}</p>}</div>
    {history.length > 0 && <p className="text-[10px] text-zinc-400">{t("Önceki 3 mesaj · Ardından canlı mesajlar", "Previous 3 messages · Then live messages")}</p>}
    {error && <p role="alert" className="text-xs text-pink-200">{error}</p>}
    {ready && !enabled && <p role="status" className="text-neonYellow text-xs">{t("Genel sohbet şu an kapalı", "Global chat is currently closed")}</p>}
    <form onSubmit={send} className="space-y-2"><label htmlFor="global-message" className="text-xs text-zinc-400">{t("Mesajın", "Your message")} <span className="float-right">{text.length}/300</span></label><input id="global-message" value={text} onChange={event => setText(event.target.value)} maxLength={300} disabled={!ready || !enabled || busy} placeholder={ready && !enabled ? t("Genel sohbet şu an kapalı", "Global chat is currently closed") : t("Arenaya bir şey söyle…", "Say something to the arena…")} className="w-full rounded-xl border-2 border-cardPop focus:border-neonCyan outline-none bg-cardPop p-3 text-xs disabled:opacity-50" /><button disabled={!ready || !enabled || busy || seconds > 0 || !text.trim()} className="w-full bg-neonCyan text-black rounded-xl py-3 text-xs font-black disabled:opacity-40">{busy ? t("GÖNDERİLİYOR…", "SENDING…") : seconds ? t("{seconds} SANİYE BEKLE", "WAIT {seconds} SECONDS", {seconds}) : t("GÖNDER", "SEND")}</button></form>
  </section>;
}
