import { t, useLanguage } from '../lib/i18n';
import { useRef, useState } from 'react';
import './growth.css';
export default function InviteLink({ code }: { code: string }) {
  useLanguage();
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const url = code ? window.location.origin + '/invite/' + encodeURIComponent(code) : '';
  async function invite(share: boolean) {
    if (!code || pending.current) return;
    pending.current = true;
    setBusy(true);
    setNotice('');
    try {
      if (share && typeof navigator.share === 'function') {
        await navigator.share({ title: t("AkılVoltası · Yarışmaya davetlisin", "AkılVoltası · You're invited to play"), text: t("Bilgini konuştur, planları boz! Lobimize katıl. Lobi kodu: ", "Show your knowledge and disrupt their plans! Join our lobby. Lobby code: ") + code, url });
        setNotice(t("Davet paylaşım ekranına iletildi.", "Invite sent to the sharing screen."));
      } else {
        await navigator.clipboard.writeText(url);
        setNotice(t("Davet bağlantısı kopyalandı. Arkadaşına gönderebilirsin.", "Invite link copied. Send it to your friend."));
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') setNotice(t("Paylaşım iptal edildi. Hazır olduğunda tekrar deneyebilirsin.", "Sharing cancelled. Try again when you are ready."));
      else setNotice(t("Paylaşım tamamlanamadı. Bağlantıyı aşağıdaki alandan seçip kopyalayabilirsin.", "Could not complete sharing. Select and copy the link below."));
    } finally { pending.current = false; setBusy(false); }
  }
  return <div className="growth-invite mt-4 rounded-2xl border-2 border-neonCyan bg-black p-4 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-black text-neonCyan">{t("BİRLİKTE DAHA GÜZEL", "BETTER TOGETHER")}</p><p className="growth-invite-code">{t("Lobi kodu:", "Lobby code:")} <strong>{code || t("Hazırlanıyor…", "Preparing…")}</strong></p></div><div className="growth-invite-actions">
      {typeof navigator.share === 'function' && <button type="button" disabled={!code || busy} onClick={() => void invite(true)}>{t("ARKADAŞINI DAVET ET", "INVITE A FRIEND")}</button>}
      <button type="button" disabled={!code || busy} onClick={() => void invite(false)}>{t("DAVET BAĞLANTISINI KOPYALA", "COPY INVITE LINK")}</button>
    </div></div>
    <p className="text-xs text-zinc-300">{t("Bağlantıyı gönder; odanın kuralları uygunsa arkadaşın misafir olarak da katılabilir.", "Send the link; your friend can also join as a guest if the room rules allow it.")}</p>
    <input aria-label={t("Davet bağlantısı", "Invite link")} readOnly value={url} onFocus={event => event.currentTarget.select()} className="w-full min-w-0 rounded-lg bg-cardPop text-xs p-3 text-zinc-300" />
    <p role="status" aria-live="polite" className="text-xs text-neonGreen">{notice}</p>
  </div>;
}
