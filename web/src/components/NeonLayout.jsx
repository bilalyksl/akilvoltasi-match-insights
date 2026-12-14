import { t, useLanguage } from '../lib/i18n';
import { Link } from 'react-router-dom';
import { Swords, ArrowLeft } from 'lucide-react';
import LegalLinks from './LegalLinks';
import './studio.css';
export const neonButton = 'studio-primary disabled:opacity-50 disabled:cursor-wait';
export const neonInput = 'w-full bg-[#141d2d] border border-white/20 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-[#e4f58b]';
export const neonError = 'rounded-lg border border-rose-300/40 bg-rose-950/40 p-4 text-sm text-rose-200';
export default function NeonLayout({ children, back = true }) {
  useLanguage();
  return <div className="volt-studio studio-public min-h-screen flex flex-col font-sans antialiased">
    <header className="studio-header studio-public-header">
      <Link to="/" aria-label={t("AkılVoltası ana sayfa", "AkılVoltası home")} className="studio-brand">
        <span className="studio-brand-mark"><Swords size={22} /></span>
        <span>Akıl<span>Voltası</span><small>{t("BİLGİ. HAMLE. SÜRPRİZ.", "KNOWLEDGE. STRATEGY. SURPRISE.")}</small></span>
      </Link>
      {back ? <Link to="/" aria-label={t("Ana sayfa", "Home")} className="studio-back"><ArrowLeft size={16} /><span>{t("ANA SAYFA", "HOME")}</span></Link> : <span className="studio-public-tag">{t("BİLGİ / STRATEJİ / SABOTAJ", "KNOWLEDGE / STRATEGY / SABOTAGE")}</span>}
    </header>
    {children}
    <footer className="studio-footer studio-public-footer"><span>{t("Arkadaşlarını topla.", "Gather your friends.")} <span>{t("Oyunun yönünü değiştir.", "Change the course of the game.")}</span></span><LegalLinks /></footer>
  </div>;
}
