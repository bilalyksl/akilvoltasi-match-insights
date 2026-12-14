import { t, useLanguage } from '../lib/i18n';
import { useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, LockKeyhole } from 'lucide-react';
import { useAuth } from '../components/AuthBootstrap';
import NeonLayout, { neonError } from '../components/NeonLayout';
import { authErrorMessage, ensureAnonymousSession, getDisplayName } from '../services/authService';
import TurnstileChallenge from '../components/TurnstileChallenge';
import { useTurnstile } from '../lib/turnstile';
import { joinRoom } from '../services/roomService';

export default function Guest() {
  useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const captcha = useTurnstile();
  async function openGuest() {
    if (lock.current || user) return;
    lock.current = true; setBusy(true); setError('');
    try { await ensureAnonymousSession(undefined, captcha.takeToken()); }
    catch (failure) { setError(authErrorMessage(failure)); }
    finally { captcha.reset(); lock.current = false; setBusy(false); }
  }
  if (user && params.get("play") === "solo") return <Navigate to="/solo" replace />;
  if (user && !user.is_anonymous) return <Navigate to="/menu" replace />;
  async function join(event) {
    event.preventDefault();
    if (!user || lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try {
      const { room } = await joinRoom(code, { userId: user.id, displayName: getDisplayName(user) });
      navigate(`/lobby/${room.id}`);
    } catch (err) { setError(authErrorMessage(err)); }
    finally { lock.current = false; setBusy(false); }
  }
  return <NeonLayout><main className="flex-1 w-full max-w-3xl mx-auto p-4 md:p-8 space-y-8">
    <section className="bg-cardPop border-4 border-black rounded-3xl p-6 md:p-8 space-y-5 shadow-[6px_6px_0_#000]">
      <p className="text-xs text-neonGreen font-black tracking-widest">{user ? t("MİSAFİR BİLETİN HAZIR", "YOUR GUEST PASS IS READY") : t("MİSAFİR OLARAK DEVAM ET", "CONTINUE AS GUEST")}</p>
      <h1 className="text-3xl md:text-5xl font-black">{t("KODU GİR.", "ENTER THE CODE.")}<br /><span className="text-neonCyan">{t("OYUNA KATIL.", "JOIN THE GAME.")}</span></h1>
      <p role="status" className="text-zinc-300">{user ? <>{t("Arenadaki adın:", "Your arena name:")} <strong className="text-neonGreen">{getDisplayName(user)}</strong></> : t("Misafir oturumunu açmak için aşağıdaki güvenlik doğrulamasını tamamla.", "Complete the security check below to start a guest session.")}</p>
      <p className="text-sm text-zinc-400">{t("Misafir oturumuna bu tarayıcıdan devam edebilirsin. Çıkış yaparsan veya tarayıcı verilerini silersen oturumunu geri alamazsın.", "You can continue your guest session in this browser. Signing out or clearing browser data makes this session unrecoverable.")}</p>
    </section>
    {!user && <section className="bg-cardPop border-2 border-black rounded-2xl p-4 space-y-4"><TurnstileChallenge key={captcha.generation} onToken={captcha.onToken} action="guest" /><button disabled={busy || !captcha.ready} onClick={() => void openGuest()} className="w-full bg-neonCyan text-black rounded-xl p-3 font-black disabled:opacity-50">{busy ? t("OTURUM AÇILIYOR…", "SIGNING IN…") : t("MİSAFİR OTURUMU AÇ", "START GUEST SESSION")}</button></section>}
    {error && <div role="alert" className={neonError}>{error}</div>}
    <form onSubmit={join} className="bg-black border-2 border-neonCyan rounded-2xl p-4 shadow-[5px_5px_0_#00f0ff] flex flex-col sm:flex-row items-center justify-between gap-4">
      <label htmlFor="guest-code" className="flex items-center gap-3 font-black text-sm"><KeyRound className="w-5 h-5 text-neonCyan" /> {t("LOBİ KODUN", "YOUR LOBBY CODE")}</label>
      <div className="flex gap-2 w-full sm:w-auto">
        <input id="guest-code" value={code} onChange={e => setCode(e.target.value.toUpperCase())} required maxLength={6} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder={t("6 HANELİ KOD", "6-CHARACTER CODE")} className="min-w-0 w-full sm:w-56 bg-cardPop border-2 border-black rounded-xl px-4 py-2.5 text-xs text-center font-black tracking-widest text-neonCyan focus:outline-none focus:border-neonPink uppercase" />
        <button disabled={!user || busy || !code.trim()} className="bg-neonCyan text-black font-black px-5 py-2.5 rounded-xl text-xs border-2 border-black shadow-[3px_3px_0_#000] hover:bg-cyan-400 transition-all disabled:opacity-50">{busy ? t("BAĞLANIYOR…", "CONNECTING…") : t("BAĞLAN", "CONNECT")}</button>
      </div>
    </form>
    {user && <Link to="/solo" className="block rounded-2xl border border-neonGreen p-5 text-neonGreen font-black text-center">{t("TEK BAŞINA OYNA", "PLAY SOLO")} <span className="block text-sm font-normal mt-2">{t("Lobi kodu gerekmez · Dört oyun modu · Ücretsiz oyun", "No lobby code needed · Four modes · Free to play")}</span></Link>}
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">{[t("LOBİ KUR", "CREATE LOBBY"), t("MAĞAZA", "STORE"), t("BÜYÜK REST", "HIGH STAKES")].map(label => <button key={label} onClick={() => setError(t("Bu özellik için üye olmalısın.", "Create an account to use this feature."))} className="bg-cardPop border-2 border-black rounded-2xl p-5 text-sm font-black flex items-center justify-center gap-2 shadow-[3px_3px_0_#000]"><LockKeyhole className="w-4 h-4 text-neonPink" />{label}</button>)}</div>
    <Link to="/auth?tab=register" className="block text-center text-neonGreen font-black">{t("TÜM ÖZELLİKLER İÇİN ÜYE OL →", "SIGN UP FOR ALL FEATURES →")}</Link>
  </main></NeonLayout>;
}
