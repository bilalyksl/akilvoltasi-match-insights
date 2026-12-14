import { t, useLanguage } from '../lib/i18n';
import { useEffect, useRef, useState } from 'react';
import { loadTurnstile, TURNSTILE_SITE_KEY } from '../lib/turnstile';

export default function TurnstileChallenge({ onToken, action }) {
  const language = useLanguage();
  const host = useRef(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState(t("Güvenlik doğrulaması hazırlanıyor…", "Preparing security verification…"));
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let disposed = false, widget, api, expiry;
    onToken(''); setError(''); setStatus(t("Güvenlik doğrulaması hazırlanıyor…", "Preparing security verification…"));
    const invalidate = message => {
      if (disposed) return;
      clearTimeout(expiry); onToken(''); setStatus(message);
      if (message) setError(message);
    };
    void loadTurnstile().then(provider => {
      if (disposed || !host.current) return;
      api = provider;
      setStatus(t("Devam etmek için güvenlik doğrulamasını tamamla.", "Complete security verification to continue."));
      widget = api.render(host.current, {
        sitekey: TURNSTILE_SITE_KEY, theme: 'dark', size: 'compact', language, action,
        callback: token => {
          if (disposed) return;
          clearTimeout(expiry); setError(''); setStatus(t("Güvenlik doğrulaması tamamlandı.", "Security verification complete.")); onToken(token);
          // Provider expiry callbacks plus a local upper bound cover hidden tabs.
          expiry = setTimeout(() => invalidate(t("Doğrulamanın süresi doldu. Yeniden doğrula.", "Verification expired. Verify again.")), 295000);
        },
        'expired-callback': () => invalidate(t("Doğrulamanın süresi doldu. Yeniden doğrula.", "Verification expired. Verify again.")),
        'timeout-callback': () => { invalidate(t("Doğrulama zaman aşımına uğradı.", "Verification timed out.")); setError(t("Güvenlik doğrulamasını tekrar dene.", "Retry security verification.")); },
        'error-callback': () => {
          invalidate(''); setError(t("Güvenlik doğrulaması tamamlanamadı. Bağlantını veya tarayıcı eklentilerini kontrol edip tekrar dene.", "Security verification failed. Check your connection or browser extensions and retry."));
          return true;
        },
      });
    }).catch(failure => { if (!disposed) { onToken(''); setStatus(''); setError(failure.message); } });
    return () => { disposed = true; clearTimeout(expiry); onToken(''); if (widget !== undefined) api?.remove(widget); };
  }, [action, language, onToken, retry]);
  return <div className="rounded-xl bg-black/60 p-3 space-y-2" aria-label={t("Güvenlik doğrulaması", "Security verification")}>
    <div ref={host} className="flex justify-center" />
    {status && <p role="status" className="text-xs text-zinc-300">{status}</p>}
    {error && <><p role="alert" className="text-xs text-neonPink">{error}</p><button type="button" className="text-neonCyan text-sm font-bold underline" onClick={() => setRetry(n => n + 1)}>{t("DOĞRULAMAYI TEKRAR DENE", "RETRY VERIFICATION")}</button></>}
    <p className="text-[11px] text-zinc-400">{t("Otomatik girişleri önlemek için Cloudflare Turnstile kullanılır.", "Cloudflare Turnstile is used to prevent automated sign-ins.")} <a className="underline" href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer">{t("Gizlilik", "Privacy")}</a></p>
  </div>;
}
