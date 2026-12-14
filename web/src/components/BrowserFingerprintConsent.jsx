import { t, useLanguage } from '../lib/i18n';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { prepareBrowserSession } from '../lib/browserSession';
import { claimFingerprintSession, collectBrowserFingerprint, readFingerprintChoice, setFingerprintChoice, subscribeFingerprintChoice } from '../lib/browserFingerprint';

function useChoice() {
  const [choice, setChoice] = useState(() => readFingerprintChoice());
  useEffect(() => {
    const unsubscribe = subscribeFingerprintChoice(setChoice);
    const timer = setInterval(() => setChoice(readFingerprintChoice()), 60000);
    return () => { unsubscribe(); clearInterval(timer); };
  }, []);
  return choice;
}
export function FingerprintChoiceSettings({ authenticated }) {
  useLanguage();
  const choice = useChoice();
  return <section className="border border-neonCyan/30 rounded-xl p-4 space-y-3" aria-label={t("Parmak izi tercihi", "Fingerprint preference")}><h2 className="text-xl font-bold">{t("İsteğe bağlı güvenlik parmak izi", "Optional security fingerprint")}</h2><p>{t("Tercihin:", "Your choice:")} {choice === 'allow' ? t("İzin verildi", "Allowed") : choice === 'decline' ? t("Reddedildi", "Declined") : t("Henüz seçilmedi", "Not selected yet")}{t(". Tercih bu tarayıcıda 30 gün saklanır.", ". Your choice is stored in this browser for 30 days.")}</p><p>{t("İzin verirsen canvas çizimi, sınırlı font ölçümleri, cihazda üretilen kısa sessiz ses ve kaba donanım/ekran/WebGL özelliklerinin ortak özeti güvenlik incelemesine eklenir. Mikrofon veya hoparlör kullanılmaz. Mobilde tarayıcının desteklediği aynı özellikler alınır.", "If you consent, a combined digest of canvas rendering, limited font measurements, short silent audio generated on your device, and coarse hardware/display/WebGL properties is added to security reviews. Neither microphone nor speakers are used. The same supported properties are collected on mobile browsers.")}</p><p>{t("Ham ölçümler gönderilmez veya saklanmaz. Özet takma adlıdır; anonim değildir ve hesaplarla ilişkilendirilir. Yönetici ortak kullanım ve yanlış eşleşme riskini değerlendirerek en fazla 30 günlük engel uygulayabilir. İzni geri almak sonraki ölçümleri durdurur; mevcut güvenlik kanıtı 30 günlük saklama süresine, mevcut engel kendi bitişine kadar korunur.", "Raw measurements are not sent or stored. The digest is pseudonymous, not anonymous, and is linked to accounts. An administrator may apply a block of up to 30 days after reviewing shared-use and false-match risks. Withdrawing consent stops future measurements; existing evidence remains for its 30-day retention period and existing blocks until they expire.")}</p><div className="flex flex-wrap gap-3"><button disabled={!authenticated} className="rounded-xl bg-neonCyan text-black p-3 disabled:opacity-50" onClick={() => setFingerprintChoice('allow')}>{t("Parmak izi toplamaya izin ver", "Allow fingerprint collection")}</button><button className="rounded-xl border border-white/30 p-3" onClick={() => setFingerprintChoice('decline')}>{choice === 'allow' ? t("İzni geri al", "Withdraw consent") : t("Parmak izi toplamayı reddet", "Decline fingerprint collection")}</button></div>{!authenticated && <p>{t("İzin vermek için doğrulanmış hesabınla giriş yap.", "Sign in with your verified account to consent.")}</p>}</section>;
}
export default function BrowserFingerprintConsent({ sessionKey, onBlocked, showPrompt = true }) {
  useLanguage();
  const choice = useChoice();
  useEffect(() => {
    if (choice !== 'allow') return;
    const controller = new AbortController();
    void (async () => {
      try {
        // StrictMode's trial effect is cancelled before it reserves a session
        // or touches any browser capability.
        await Promise.resolve();
        if (controller.signal.aborted || readFingerprintChoice() !== 'allow' || !claimFingerprintSession(sessionKey)) return;
        const fingerprint = await collectBrowserFingerprint(choice, { signal: controller.signal });
        if (!fingerprint || controller.signal.aborted) return;
        const { data, error } = await supabase.auth.getSession();
        if (error || !data.session || controller.signal.aborted) return;
        const result = await prepareBrowserSession(data.session.access_token, fetch, fingerprint);
        if (!controller.signal.aborted && result.status === 'blocked') onBlocked();
      } catch { /* Optional collection never interrupts the verified cookie flow. */ }
    })();
    return () => controller.abort();
  }, [choice, sessionKey, onBlocked]);
  if (choice || !showPrompt) return null;
  return <aside className="fixed bottom-3 left-3 right-3 z-50 mx-auto max-w-xl rounded-xl border border-neonCyan/40 bg-zinc-950 p-4 shadow-xl space-y-3" aria-label={t("İsteğe bağlı güvenlik parmak izi", "Optional security fingerprint")}><h2 className="font-bold">{t("Güvenlik incelemesine parmak izi ekleyelim mi?", "Add a fingerprint to security reviews?")}</h2><p className="text-sm">{t("Canvas, sınırlı font, sessiz ses ve donanım/ekran/WebGL ölçümlerinin yalnız ortak özeti hesabınla ilişkilendirilir ve 30 gün tutulur. Özet anonim değildir. Benzer tarayıcıları kullanan başka hesaplar da etkilenebileceği için yönetici incelemesiyle en fazla 30 günlük engelde kullanılabilir.", "Only the combined digest of canvas, limited fonts, silent audio, and hardware/display/WebGL measurements is linked to your account and retained for 30 days. It is not anonymous. Administrator review may use it for blocks of up to 30 days; other accounts with similar browsers may also be affected.")}</p><p className="text-sm">{t("Reddederek oyuna devam edebilirsin. Tercihini güvenlik bildiriminden değiştirebilirsin; izin geri alındığında mevcut kanıt 30 günlük saklama süresine, engel bitişine kadar korunur.", "You can decline and continue playing. Change your choice from the security notice. If consent is withdrawn, existing evidence remains for its 30-day retention period and blocks until expiration.")}</p><div className="flex flex-wrap gap-3"><button className="rounded-xl bg-neonCyan text-black px-4 py-2" onClick={() => setFingerprintChoice('allow')}>{t("İzin ver", "Allow")}</button><button className="rounded-xl border border-white/30 px-4 py-2" onClick={() => setFingerprintChoice('decline')}>{t("Reddet ve devam et", "Decline and continue")}</button><Link className="text-neonCyan underline p-2" to="/browser-security">{t("Ayrıntılar ve tercihim", "Details and my choice")}</Link></div></aside>;
}
