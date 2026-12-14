import { t, useLanguage } from '../lib/i18n';
import { useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { LockKeyhole } from 'lucide-react';
import { useAuth } from '../components/AuthBootstrap';
import NeonLayout, { neonButton, neonError, neonInput } from '../components/NeonLayout';
import { authErrorMessage, signInWithEmail, signUpWithEmail } from '../services/authService';
import { useAuthWait } from '../lib/useAuthWait';
import TurnstileChallenge from '../components/TurnstileChallenge';
import { useTurnstile } from '../lib/turnstile';

export default function Auth() {
  useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const register = params.get('tab') === 'register';
  const invite = /^[A-Z0-9]{6}$/i.test(params.get('invite') ?? '') ? params.get('invite').toUpperCase() : '';
  const tournamentInvite = /^[0-9a-f-]{36}$/i.test(params.get('tournament') ?? '') ? params.get('tournament') : '';
  const destination = tournamentInvite ? `/tournament-invite/${tournamentInvite}` : invite ? `/invite/${invite}` : '/menu';
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const wait = useAuthWait('login');
  const captcha = useTurnstile();
  if (user && !user.is_anonymous) return <Navigate to={destination} replace />;
  async function submit(event) {
    event.preventDefault();
    if (lock.current) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    lock.current = true; setBusy(true); setError(''); setMessage('');
    try {
      fields.captchaToken = captcha.takeToken();
      if (register) {
        const result = await signUpWithEmail(fields);
        if (result.needsEmailConfirmation) {
          setMessage(t("E-postandaki onay bağlantısına tıkla, ardından giriş yap.", "Click the confirmation link in your email, then sign in."));
          return;
        }
      } else await signInWithEmail(fields);
      navigate(destination, { replace: true });
    } catch (err) { setError(authErrorMessage(err)); }
    finally { captcha.reset(); lock.current = false; setBusy(false); }
  }
  function switchTab(tab) { captcha.reset(); setError(''); setMessage(''); setParams(tournamentInvite ? {tab,tournament:tournamentInvite} : invite ? { tab, invite } : { tab }); }
  return <NeonLayout><main className="flex-1 w-full max-w-lg mx-auto px-4 py-10 md:py-16">
    <section className="bg-cardPop border-4 border-black rounded-3xl p-6 md:p-8 space-y-6 shadow-[6px_6px_0_#000]">
      <LockKeyhole className="w-12 h-12 text-neonCyan glow-cyan p-2 rounded-xl bg-black" />
      <div><p className="text-xs font-black text-neonPink tracking-widest mb-3">{t("TAM DENEYİMİN KAPISINI AÇ", "UNLOCK THE FULL EXPERIENCE")}</p><h1 className="text-3xl font-black">{register ? t("ARENADA YERİNİ AL.", "TAKE YOUR PLACE IN THE ARENA.") : t("TEKRAR HOŞ GELDİN!", "WELCOME BACK!")}</h1><p className="mt-3 text-sm text-zinc-300">{t("Lobini kur, mağazayı keşfet, Büyük Rest ile yarış.", "Create a lobby, explore the store, and compete with High Stakes.")}</p></div>
      <div className="grid grid-cols-2 gap-3" aria-label={t("Hesap işlemi", "Account action")}>
        {[['login', t("GİRİŞ YAP", "SIGN IN")], ['register', t("ÜYE OL", "SIGN UP")]].map(([tab, label]) => <button key={tab} type="button" disabled={busy} aria-pressed={register === (tab === 'register')} onClick={() => switchTab(tab)} className={`rounded-xl border-2 border-black px-3 py-3 text-sm font-black shadow-[3px_3px_0_#000] ${register === (tab === 'register') ? 'bg-neonCyan text-black' : 'bg-black text-zinc-300'}`}>{label}</button>)}
      </div>
      {error && <p role="alert" className={neonError}>{error}</p>}
      {message && <p role="status" className="bg-black border-2 border-neonGreen text-neonGreen rounded-xl p-4 text-sm">{message}</p>}
      <form key={register ? 'register' : 'login'} onSubmit={submit} className="space-y-4">
        <fieldset disabled={busy} className="space-y-4">
          {register && <label className="block text-sm font-bold">{t("Kullanıcı adı", "Username")}<input name="username" autoComplete="username" required minLength={2} maxLength={24} pattern="[a-zA-Z0-9_]{2,24}" title={t("2–24 karakter; harf, rakam ve alt çizgi", "2–24 characters; letters, numbers, and underscores")} placeholder={t("akilvoltasi_oyuncusu", "akilvoltasi_player")} className={`${neonInput} mt-2`} /></label>}
          <label className="block text-sm font-bold">{t("E-posta", "Email")}<input name="email" type="email" autoComplete="email" required placeholder="player@example.invalid" className={`${neonInput} mt-2`} /></label>
          <label className="block text-sm font-bold">{t("Şifre", "Password")}<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 6 : undefined} placeholder={register ? t("En az 6 karakter", "At least 6 characters") : t("Şifreni gir", "Enter your password")} className={`${neonInput} mt-2`} /></label>
          <div className="text-xs text-zinc-300 space-y-2"><p>{t("Hesap bilgilerini göndermeden önce", "Before submitting your account information, review the")} <Link className="text-neonCyan underline" to="/yasal/kvkk" target="_blank">{t("KVKK Aydınlatma Metnini", "Personal Data Notice")}</Link>, <Link className="text-neonCyan underline" to="/yasal/gizlilik" target="_blank">{t("Gizlilik Politikasını", "Privacy Policy")}</Link> {t("ve", "and")} <Link className="text-neonCyan underline" to="/yasal/cerezler" target="_blank">{t("Çerez Bildirimini", "Cookie Notice")}</Link> {t("inceleyebilirsin.", "for details.")}</p>{register && <p>{t("Hesap doğrulamasından sonra, oyuna devam etmeden önce", "After verifying your account, before continuing to play, you will also need to accept the")} <Link className="text-neonCyan underline" to="/yasal/kullanim-kosullari" target="_blank">{t("Üyelik Sözleşmesini", "Membership Agreement")}</Link> {t("ayrıca kabul etmen istenecek. Hesap oluşturmak pazarlama veya satış onayı değildir.", ". Creating an account does not constitute consent to marketing or a purchase.")}</p>}</div>
          <TurnstileChallenge key={`${register ? 'register' : 'login'}-${captcha.generation}`} onToken={captcha.onToken} action={register ? 'register' : 'login'} />
          <button disabled={!captcha.ready || busy || Boolean(message) || (!register && wait > 0)} className={`${neonButton} w-full mt-6`}>{busy ? t("İŞLEM YAPILIYOR…", "PROCESSING…") : register ? t("HESAP OLUŞTUR", "CREATE ACCOUNT") : wait > 0 ? t("{wait} SANİYE SONRA TEKRAR DENE", "TRY AGAIN IN {wait} SECONDS", {wait}) : t("GİRİŞ YAP", "SIGN IN")}</button>
        </fieldset>
      </form>
      {!register && <Link to="/forgot-password" className="block text-center text-neonCyan text-sm font-bold">{t("Şifremi unuttum", "Forgot password")}</Link>}
    </section>
  </main></NeonLayout>;
}
