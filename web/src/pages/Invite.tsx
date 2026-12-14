import { t, useLanguage } from '../lib/i18n';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../components/AuthBootstrap';
import NeonLayout, { neonButton, neonError } from '../components/NeonLayout';
import { ensureAnonymousSession, getDisplayName, authErrorMessage } from '../services/authService';
import TurnstileChallenge from '../components/TurnstileChallenge';
import { useTurnstile } from '../lib/turnstile';
import { joinRoom } from '../services/roomService';

export default function Invite() {
  useLanguage();
  const { code = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const captcha = useTurnstile();
  const valid = /^[A-Z0-9]{6}$/i.test(code);
  async function join() {
    if (!valid || lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try {
      const current = user ?? await ensureAnonymousSession(undefined, captcha.takeToken());
      const { room } = await joinRoom(code.toUpperCase(), { userId: current.id, displayName: getDisplayName(current), isRegistered: !current.is_anonymous });
      navigate(`/lobby/${room.id}`);
    } catch (err) { setError(authErrorMessage(err)); }
    finally { if (!user) captcha.reset(); lock.current = false; setBusy(false); }
  }
  return <NeonLayout><main className="flex-1 w-full max-w-xl mx-auto p-4 py-12"><section className="bg-cardPop border-4 border-black rounded-3xl p-6 md:p-8 space-y-6 shadow-[6px_6px_0_#000]">
    <p className="text-neonPink text-xs font-black tracking-widest">{t("ARKADAŞIN ARENADA SENİ BEKLİYOR", "YOUR FRIEND IS WAITING IN THE ARENA")}</p><h1 className="text-4xl font-black">{t("DAVETE KATIL.", "ACCEPT THE INVITATION.")}</h1>
    {valid ? <><p className="text-zinc-300">{t("Lobi kodun hazır. Katılınca boş bir koltuğa yerleşeceksin.", "Your lobby code is ready. Join to take an available seat.")}</p><p className="bg-black rounded-2xl p-6 text-center text-4xl tracking-widest font-black text-neonCyan">{code.toUpperCase()}</p><div>{!user && <TurnstileChallenge key={captcha.generation} onToken={captcha.onToken} action="guest" />}</div><button disabled={busy || (!user && !captcha.ready)} onClick={() => void join()} className={`${neonButton} w-full`}>{busy ? t("BAĞLANIYOR…", "CONNECTING…") : user && !user.is_anonymous ? t("LOBİYE KATIL", "JOIN LOBBY") : t("MİSAFİR OLARAK KATIL", "JOIN AS GUEST")}</button><p className="text-xs text-zinc-400">{t("Misafirler ücretsiz lobilerde oynayabilir. Büyük Rest ve kameralı yarışmacı koltukları üyelik gerektirir.", "Guests can play in free lobbies. Big Bet and camera contestant seats require membership.")}</p>{(!user || user.is_anonymous) && <Link to={`/auth?invite=${encodeURIComponent(code.toUpperCase())}`} className="block text-neonGreen font-black">{t("ÜYE GİRİŞİYLE KATIL →", "SIGN IN TO JOIN →")}</Link>}</> : <p className={neonError}>{t("Davet bağlantısı geçersiz. Arkadaşından yeni bir bağlantı iste.", "Invalid invitation link. Ask your friend for a new one.")}</p>}
    {error && <p role="alert" className={neonError}>{error}</p>}<Link to={user && !user.is_anonymous ? '/menu' : '/'} className="block text-neonCyan text-sm">{t("Ana sayfaya dön →", "Return home →")}</Link>
  </section></main></NeonLayout>;
}
