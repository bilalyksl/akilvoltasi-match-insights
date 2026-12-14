import { useLanguage, setLanguage, t } from '../lib/i18n';
import { useLocation } from 'react-router-dom';
import './language-switcher.css';

export default function LanguageSwitcher() {
  const language = useLanguage();
  const { pathname } = useLocation();
  // The OBS stage must remain an exact viewport-sized broadcast canvas.
  if (pathname.startsWith('/tournament-stage/')) return null;
  return <div className="av-language-switcher">
    <label htmlFor="av-language">{t('Dil', 'Language')}</label>
    <select id="av-language" value={language} onChange={event => setLanguage(event.target.value)} aria-label={t('Görüntüleme dili', 'Display language')}>
      <option value="tr" lang="tr">Türkçe</option>
      <option value="en" lang="en">English</option>
    </select>
  </div>;
}
