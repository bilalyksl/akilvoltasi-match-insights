import { t, useLanguage } from '../lib/i18n';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { errorMessage } from '../services/progressionService';
import './postmatch.css';

interface RematchState { eligible: boolean; fee: number; room_id: string | null; reason?: string }

/** The finished room stays available until each player chooses what to do next. */
export default function PostmatchActions({ roomId, member, canRematch }: {
  roomId: string; member: boolean; canRematch: boolean;
}) {
  useLanguage();
  const navigate = useNavigate();
  const [state, setState] = useState<RematchState | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  const locked = useRef(false);
  const departed = useRef(false);
  const cleanupTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pending = useRef<Promise<void> | null>(null);
  const readVersion = useRef(0);

  const load = useCallback(async () => {
    if (!member || !canRematch || !roomId || locked.current) return;
    const version = ++readVersion.current;
    try {
      const result = await supabase.rpc('get_rematch_state', { p_source_id: roomId });
      if (result.error) throw result.error;
      if (!result.data || typeof result.data.eligible !== 'boolean' || !Number.isInteger(result.data.fee) || result.data.fee < 0) throw new Error(t("Rövanş bilgisi alınamadı.", "Could not load rematch information."));
      if (active.current && version === readVersion.current) { setState(result.data); setError(''); }
    } catch (err) {
      if (active.current && version === readVersion.current) setError(errorMessage(err));
    }
  }, [roomId, member, canRematch]);

  useEffect(() => {
    active.current = true;
    clearTimeout(cleanupTimer.current);
    void load();
    const refresh = () => { if (!document.hidden) void load(); };
    const timer = window.setInterval(refresh, 10000);
    window.addEventListener('focus', refresh);
    return () => {
      active.current = false;
      readVersion.current++;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      // React StrictMode replays effects. Only a real route departure records a leave.
      // Reloads keep membership; explicit actions below await the server before routing.
      cleanupTimer.current = setTimeout(() => {
        void (async () => {
          await pending.current;
          if (roomId && !departed.current) {
            await supabase.rpc('leave_finished_match', { p_source_id: roomId });
          }
        })().catch(() => {});
      }, 0);
    };
  }, [load, roomId]);

  function run(action: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    readVersion.current++;
    setBusy(true); setError('');
    pending.current = (async () => {
      try { await action(); }
      catch (err) { if (active.current) setError(errorMessage(err)); }
      finally { locked.current = false; if (active.current) setBusy(false); }
    })();
  }

  function rematch() {
    if (!state?.eligible) return;
    run(async () => {
      const result = await supabase.rpc('accept_rematch', { p_source_id: roomId });
      if (result.error) throw result.error;
      if (typeof result.data !== 'string' || !result.data) throw new Error(t("Rövanş lobisi açılamadı. Tekrar dene.", "Could not open rematch lobby. Try again."));
      departed.current = true;
      if (active.current) navigate('/lobby/' + result.data, { replace: true });
    });
  }

  function leave(path: string) {
    run(async () => {
      if (roomId) {
        const result = await supabase.rpc('leave_finished_match', { p_source_id: roomId });
        if (result.error) throw result.error;
      }
      departed.current = true;
      if (active.current) navigate(path, { replace: true });
    });
  }

  return <section className="postmatch__actions" aria-label={t("Maç sonrası seçenekler", "Post-match options")} aria-busy={busy}>
    {member && canRematch && roomId && <>
      <button type="button" className="postmatch__primary" disabled={busy || !state?.eligible || (!state && !!error)} onClick={rematch}>
        {busy ? t("İşlem yapılıyor…", "Processing…") : state ? (state.fee > 0 ? t('Rövanş · {fee} altın','Rematch · {fee} gold',{fee:state.fee}) : t("Rövanş", "Rematch")) : t("Rövanş yükleniyor…", "Loading rematch…")}
      </button>
      <p>{state && !state.eligible ? state.reason || t("Bu maçın rövanşına artık katılamazsın.", "You can no longer join this rematch.") : t("İlk basan lobiyi kurar; diğer basanlar aynı lobiye katılır. Oyun lobiden başlatılır.", "The first player creates the lobby; others join the same lobby. Start the game there.")}</p>
      {state?.eligible && <p>{t("Mod, süre ve giriş bedeli korunur. Sorular normal havuzdan gelir; yeniden AI ücreti alınmaz.", "Mode, time, and entry fee are preserved. Questions come from the regular pool; no new AI fee is charged.")}</p>}
    </>}
    {error && <div role="alert" className="postmatch__error"><p>{error}</p>{!state && canRematch && <button type="button" disabled={busy} onClick={() => void load()}>{t("Tekrar dene", "Try again")}</button>}</div>}
    {member && roomId && <>
      <button type="button" disabled={busy} onClick={() => leave('/match-review/' + encodeURIComponent(roomId))}>{t("Paylaşım kartım ve soru açıklamaları →", "My share card and question explanations →")}</button>
      <p>{t("Profilim → Maç geçmişi üzerinden de inceleyebilirsin. Bu ekrandan ayrılırsan hızlı rövanşa katılamazsın.", "You can also review these under Profile → Match history. Leaving this screen prevents joining the quick rematch.")}</p>
    </>}
    {!member && <>
      <button type="button" disabled={busy} className="postmatch__primary" onClick={() => leave('/auth')}>{t("Hesap oluştur · Yarışmaya devam et", "Create account · Keep competing")}</button>
      <p>{t("Maç geçmişi ve rövanş üyelere açık. Misafir olarak oynadığın maçın kaydedileceği garanti edilmez.", "Match history and rematches are available to members. Guest matches are not guaranteed to be saved.")}</p>
    </>}
    <button type="button" disabled={busy} className="postmatch__home" onClick={() => leave(member ? '/menu' : '/')}>{t("Ana sayfaya dön", "Back to home")}</button>
  </section>;
}
