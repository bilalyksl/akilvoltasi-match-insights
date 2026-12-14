import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import LanguageSwitcher from './components/LanguageSwitcher'
import Landing from './pages/Landing'
import Legal from './pages/Legal'
import AuthBootstrap from './components/AuthBootstrap'
import { t, useLanguage } from './lib/i18n'

export default function Demo() {
  useLanguage()
  return <BrowserRouter>
    <LanguageSwitcher />
    <AuthBootstrap>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/yasal/:slug" element={<Legal />} />
        <Route path="*" element={<main className="min-h-screen grid place-content-center p-8 text-white">
          <h1 className="text-3xl font-bold">{t('Yerel deneme', 'Local demo')}</h1>
          <p className="max-w-md my-4">{t('Bu özellik sunucu gerektirir. Üç soruluk denemeyi çevrimdışı oynayabilirsin.', 'This feature requires the game server. Try the three-question quiz locally.')}</p>
          <Link className="underline text-neonGreen" to="/#dene">{t('Denemeye dön', 'Back to the quiz')}</Link>
        </main>} />
      </Routes>
    </AuthBootstrap>
  </BrowserRouter>
}
