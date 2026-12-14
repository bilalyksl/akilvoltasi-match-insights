import { t, useLanguage } from '../lib/i18n';
import { Link } from 'react-router-dom';
import { homePath } from '../lib/appPaths';

export default function AuthFormLayout({ title, subtitle, children, footer }) {
  useLanguage();
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-12">
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        aria-hidden
        style={{
          background:
            'radial-gradient(ellipse 80% 50% at 50% -20%, #6366f1 0%, transparent 50%), radial-gradient(ellipse 60% 40% at 100% 100%, #22c55e33 0%, transparent 45%)',
        }}
      />

      <main className="relative z-10 w-full max-w-md">
        <header className="mb-8 text-center">
          <p className="mb-2 text-sm font-medium tracking-widest text-indigo-400 uppercase"> {t("Soru Yarışması", "Trivia Game")} </p>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-slate-400">{subtitle}</p>}
        </header>

        <div className="rounded-2xl border border-slate-700/60 bg-surface-elevated/90 p-6 shadow-2xl shadow-black/40 backdrop-blur-sm">
          {children}
        </div>

        {footer && <div className="mt-6 text-center text-sm text-slate-400">{footer}</div>}

        <p className="mt-8 text-center">
          <Link
            to={homePath()}
            className="text-sm text-indigo-400 transition hover:text-indigo-300"
          > {t("← Giriş sayfasına dön", "← Back to sign in")} </Link>
        </p>
      </main>
    </div>
  );
}
