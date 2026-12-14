import { t, useLanguage } from '../lib/i18n';
import { Link } from 'react-router-dom';

export const legalPages = [
  ['gizlilik', 'Gizlilik Politikası'],
  ['cerezler', 'Çerez Bildirimi'],
  ['on-bilgilendirme', 'Satış Öncesi Bilgilendirme'],
  ['kvkk', 'KVKK Aydınlatma Metni'],
  ['kullanim-kosullari', 'Üyelik Sözleşmesi'],
  ['mesafeli-satis', 'Mesafeli Satış ve Ön Bilgilendirme'],
  ['iptal-iade', 'İptal ve İade'],
  ['iletisim', 'İletişim'],
] as const;

const englishTitles: Record<string, string> = { gizlilik: "Privacy Policy", cerezler: "Cookie Notice", "on-bilgilendirme": "Pre-purchase Information", kvkk: "Personal Data Notice", "kullanim-kosullari": "Membership Agreement", "mesafeli-satis": "Distance Sales and Pre-contract Information", "iptal-iade": "Cancellation and Refunds", iletisim: "Contact" };
export default function LegalLinks() {
  useLanguage();
  return <nav aria-label={t("Yasal bilgiler", "Legal information")} className="flex flex-wrap justify-center gap-x-5 gap-y-3 text-xs text-zinc-400">
    {legalPages.map(([slug, title]) => <Link key={slug} to={'/yasal/' + slug} className="hover:text-neonCyan underline underline-offset-4">{t(title, englishTitles[slug])}</Link>)}
  <Link to="/legal-account" className="hover:text-neonCyan underline">{t("Onaylarım ve başvurularım", "My consents and requests")}</Link>
  <Link to="/browser-security" className="hover:text-neonCyan underline">{t("Tarayıcı güvenliği", "Browser security")}</Link>
  </nav>;
}
