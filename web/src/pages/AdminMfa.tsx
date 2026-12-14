import { t, useLanguage } from '../lib/i18n';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import NeonLayout, { neonButton, neonInput, neonError } from '../components/NeonLayout';
import { supabase } from '../lib/supabaseClient';

type Factor = { id: string; friendly_name?: string };
export default function AdminMfa() {
  useLanguage();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const reauth = params.get('reauth') === '1';
  const requested = params.get('returnTo') ?? '/admin';
  const returnTo = /^\/admin(?:\/[^\\?#]*)?$/.test(requested) && requested !== '/admin/mfa' ? requested : '/admin';
  const [ready, setReady] = useState(false), [allowed, setAllowed] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [factors, setFactors] = useState<Factor[]>([]);
  const [factorId, setFactorId] = useState(''), [qr, setQr] = useState(''), [secret, setSecret] = useState('');
  const [code, setCode] = useState('');
  const locked = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    let cancelled = false;
    void (async () => {
      try {
        const status = await supabase.rpc('admin_mfa_status');
        if (status.error) throw status.error;
        if (!status.data?.is_admin) throw new Error(t("Bu ekran yalnız yöneticiler içindir.", "This screen is for administrators only."));
        if (cancelled) return;
        if (status.data.verified && !reauth) { navigate(returnTo, { replace: true }); return; }
        const result = await supabase.auth.mfa.listFactors();
        if (result.error) throw result.error;
        if (cancelled) return;
        const available = result.data.totp.filter(f => f.status === 'verified');
        setAllowed(true);
        setFactors(available);
        setFactorId(available[0]?.id ?? '');
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : t("Güvenlik ayarları alınamadı. Sayfayı yenileyip tekrar deneyin.", "Could not load security settings. Refresh the page and try again."));
      } finally { if (!cancelled) setReady(true); }
    })();
    return () => { cancelled = true; mounted.current = false; };
  }, [navigate, reauth, returnTo]);
  async function enroll() {
    if (locked.current || !allowed) return;
    locked.current = true; setBusy(true); setError('');
    try {
      const result = await supabase.auth.mfa.enroll({ factorType: 'totp', issuer: 'AkılVoltası' });
      if (result.error) throw result.error;
      if (!mounted.current) return;
      setFactorId(result.data.id);
      const image = result.data.totp.qr_code;
      setQr(image.startsWith('data:image/') ? image : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(image));
      setSecret(result.data.totp.secret);
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : t("Kurulum başlatılamadı. Tekrar deneyin.", "Could not start setup. Try again."));
    } finally { locked.current = false; if (mounted.current) setBusy(false); }
  }
  async function verify(event: React.FormEvent) {
    event.preventDefault();
    if (locked.current || !allowed || !factorId || !/^\d{6}$/.test(code)) return;
    locked.current = true; setBusy(true); setError('');
    try {
      const result = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
      if (result.error) throw result.error;
      if (!mounted.current) return;
      setCode(''); setQr(''); setSecret('');
      navigate(returnTo, { replace: true });
    } catch (cause) {
      if (mounted.current) { setCode(''); setError(cause instanceof Error ? cause.message : t("Kod doğrulanamadı. Yeni kodla tekrar deneyin.", "Could not verify code. Try a new code.")); }
    } finally { locked.current = false; if (mounted.current) setBusy(false); }
  }
  return <NeonLayout><main className="mx-auto w-full max-w-xl px-4 py-10 space-y-6">
    <h1 className="text-2xl font-black">{t("Yönetici iki aşamalı doğrulama", "Administrator two-factor authentication")}</h1>
    <p>{t("Yönetim işlemlerine devam etmek için doğrulayıcı uygulamanızdaki 6 haneli kodu kullanın.", "Use the 6-digit code in your authenticator app to continue administrative actions.")}</p>
    {!ready && <p role="status">{t("Güvenlik ayarları yükleniyor…", "Loading security settings…")}</p>}
    {error && <p role="alert" className={neonError}>{error}</p>}
    {ready && allowed && <>
      {!factorId && <section className="space-y-4">
        <p>{t("Google Authenticator, Microsoft Authenticator veya benzeri bir uygulamayla kurulum yapın.", "Set up with Google Authenticator, Microsoft Authenticator or a similar app.")}</p>
        <button className={neonButton} disabled={busy} onClick={() => void enroll()}>{t("Doğrulayıcı kurulumunu başlat", "Start authenticator setup")}</button>
      </section>}
      {qr && <section className="space-y-4">
        <p>{t("QR kodunu doğrulayıcı uygulamanızla tarayın. Kurulumu tamamlamak için üretilen kodu aşağıya girin.", "Scan the QR code with your authenticator app. Enter the generated code below to finish setup.")}</p>
        <img src={qr} alt={t("Doğrulayıcı kurulum QR kodu", "Authenticator setup QR code")} width={240} height={240} className="bg-white p-3 rounded-lg" />
        <details><summary>{t("QR kodunu tarayamıyorum", "I cannot scan the QR code")}</summary><p className="mt-2">{t("Uygulamaya bu kurulum anahtarını elle girin. Anahtarı kimseyle paylaşmayın.", "Enter this setup key manually in the app. Do not share it with anyone.")}</p><code className="block break-all select-all mt-2">{secret}</code></details>
      </section>}
      {factorId && <form onSubmit={verify} className="space-y-4">
        {factors.length > 1 && <label className="block">{t("Doğrulayıcı", "Authenticator")}<select className={neonInput} disabled={busy} value={factorId} onChange={event => { setFactorId(event.target.value); setCode(''); }}>{factors.map((factor, index) => <option key={factor.id} value={factor.id}>{factor.friendly_name || t("Doğrulayıcı ", "Authenticator ") + (index + 1)}</option>)}</select></label>}
        <label className="block">{t("Doğrulama kodu", "Verification code")}<input className={neonInput} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} disabled={busy} onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} required /></label>
        <button className={neonButton} disabled={busy || code.length !== 6} type="submit">{busy ? t("Doğrulanıyor…", "Verifying…") : t("Doğrula ve yönetime geç", "Verify and continue to administration")}</button>
      </form>}
      <p className="text-sm text-white/60">{t("Doğrulayıcınıza erişemiyorsanız hesap kurtarma için site sorumlusuyla iletişime geçin.", "If you cannot access your authenticator, contact the site administrator for account recovery.")}</p>
    </>}
  </main></NeonLayout>;
}
