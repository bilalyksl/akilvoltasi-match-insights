import { t, useLanguage } from '../lib/i18n';
import { useEffect, useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import './install-app.css';
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
let pendingPrompt: InstallPrompt | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault(); pendingPrompt = event as InstallPrompt;
    window.dispatchEvent(new Event('akilvoltasi-install-ready'));
  });
  window.addEventListener('appinstalled', () => { pendingPrompt = null; });
}
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
export default function InstallApp() {
  useLanguage();
  const [available, setAvailable] = useState(Boolean(pendingPrompt));
  const [installed, setInstalled] = useState(isStandalone);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  useEffect(() => {
    const ready = () => setAvailable(Boolean(pendingPrompt));
    const done = () => { setInstalled(true); setAvailable(false); };
    const mode = window.matchMedia('(display-mode: standalone)');
    const changed = () => setInstalled(isStandalone());
    window.addEventListener('akilvoltasi-install-ready', ready);
    window.addEventListener('appinstalled', done);
    mode.addEventListener('change', changed);
    return () => { window.removeEventListener('akilvoltasi-install-ready', ready); window.removeEventListener('appinstalled', done); mode.removeEventListener('change', changed); };
  }, []);
  async function install() {
    if (!pendingPrompt || busy) return;
    const prompt = pendingPrompt;
    pendingPrompt = null; setAvailable(false); setBusy(true); setMessage('');
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      setMessage(choice.outcome === 'accepted' ? t("Kurulum isteği alındı. Cihazındaki adımları tamamla.", "Installation requested. Complete the steps on your device.") : t("İstediğin zaman tarayıcı menüsünden ekleyebilirsin.", "You can add it from your browser menu anytime."));
    } catch { setMessage(t("Kurulum açılamadı. Tarayıcı menüsündeki uygulama yükleme seçeneğini deneyebilirsin.", "Could not open installation. Try the install app option in your browser menu.")); }
    finally { setBusy(false); }
  }
  if (installed) return null;
  return <section className="install-app" aria-label={t("Cihazına ekle", "Add to your device")}>
    <Smartphone size={28} aria-hidden="true" />
    <div className="install-app__copy"><h2>{t("Bir sonraki maç bir dokunuş uzakta.", "Your next match is one tap away.")}</h2><p>{t("AkılVoltası’nı ana ekranına ekle. Canlı oyun ve mağaza için internet gerekir.", "Add AkılVoltası to your home screen. Live games and the store require internet access.")}</p>
      {available ? <button type="button" onClick={install} disabled={busy}><Download size={17} aria-hidden="true" />{t("Cihazına ekle", "Add to your device")}</button> : <details><summary>{isIOS ? t("iPhone / iPad’e nasıl eklerim?", "How do I add it on iPhone / iPad?") : t("Ana ekrana nasıl eklerim?", "How do I add it to my home screen?")}</summary><p>{isIOS ? t("Safari’de bu siteyi aç. Paylaş menüsünden “Ana Ekrana Ekle”yi seç; görünüyorsa “Web Uygulaması Olarak Aç”ı etkinleştir ve “Ekle”ye dokun.", "Open this site in Safari. Choose “Add to Home Screen” from the Share menu; enable “Open as Web App” if shown, then tap “Add”.") : t("Tarayıcının menüsünde “Uygulamayı yükle” veya “Ana ekrana ekle” seçeneğini ara. Destekleyen tarayıcılarda adres çubuğunda da yükleme simgesi görünür. Bu seçenek yoksa web üzerinden oynamaya devam edebilirsin.", "Find “Install app” or “Add to Home Screen” in your browser menu. Supported browsers may also show an install icon in the address bar. If unavailable, keep playing on the web.")}</p></details>}
      <span role="status" className="install-app__status">{message || (busy ? t("Kurulum penceresi bekleniyor…", "Waiting for the installation prompt…") : '')}</span>
    </div>
  </section>;
}
