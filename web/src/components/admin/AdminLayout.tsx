import { t, useLanguage } from '../../lib/i18n';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ChevronRight, Menu, Swords, X } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import NeonLayout from '../NeonLayout';
import { adminGroups, adminOverview } from './adminNavigation';
import './admin.css';

export default function AdminLayout({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  useLanguage();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => { setMenuOpen(false); }, [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setMenuOpen(false); toggle.current?.focus(); } };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [menuOpen]);
  const activeGroup = adminGroups.find(group => group.items.some(item => pathname === item.path || pathname.startsWith(item.path + '/')));
  const home = pathname === '/admin';
  return <div className="admin-shell">
    <a href="#admin-content" className="admin-skip">{t("İçeriğe geç", "Skip to content")}</a>
    <header className="admin-topbar">
      <Link to="/admin" className="admin-brand" aria-label={t("AkılVoltası yönetim merkezi", "AkılVoltası administration")}><span className="admin-brand-mark"><Swords size={22} /></span><span>AkılVoltası<small>{t("YÖNETİM ALANI", "ADMINISTRATION")}</small></span></Link>
      <Link to="/menu" className="admin-menu-return"><ArrowLeft size={16} />{t("Ana menü", "Main menu")}</Link>
    </header>
    <div className="admin-workspace">
      <aside className="admin-sidebar">
        <button ref={toggle} type="button" className="admin-nav-toggle" aria-expanded={menuOpen} aria-controls="admin-navigation" onClick={() => setMenuOpen(value => !value)}>{menuOpen ? <X size={19} /> : <Menu size={19} />}<span>{menuOpen ? t("Bölümleri kapat", "Close sections") : t("Yönetim bölümleri", "Administration sections")}</span></button>
        <nav id="admin-navigation" className="admin-navigation" data-open={menuOpen} aria-label={t("Yönetim bölümleri", "Administration sections")}>
          <NavLink end to={adminOverview.path} className="admin-nav-link" onClick={() => setMenuOpen(false)}><adminOverview.icon size={18} /><span>{adminOverview.label}</span></NavLink>
          {adminGroups.map(group => <div className="admin-nav-group" key={group.label}><p>{group.label}</p>{group.items.map(item => <NavLink to={item.path} key={item.path} className="admin-nav-link" onClick={() => setMenuOpen(false)}><item.icon size={17} /><span>{item.label}</span>{item.path === '/tournaments' && <ChevronRight size={14} />}</NavLink>)}</div>)}
        </nav>
      </aside>
      <main id="admin-content" tabIndex={-1} className="admin-main">
        <header className="admin-page-heading">
          <nav aria-label={t("Sayfa yolu", "Breadcrumb")} className="admin-breadcrumb">{home ? <span>{t("Yönetim alanı", "Administration area")}</span> : <><Link to="/admin">{t("Yönetim merkezi", "Administration center")}</Link><ChevronRight size={13} /><span>{activeGroup?.label ?? t("Yönetim", "Administration")}</span></>}</nav>
          <h1>{title}</h1>{description && <p>{description}</p>}
        </header>
        <div className="admin-page-body">{children}</div>
      </main>
    </div>
  </div>;
}

// The shared player pages keep their original layout when admin is false.
export function AdminPageLayout({ admin, title, className, children }: { admin: boolean; title: string; className: string; children: ReactNode }) {
  return admin ? <AdminLayout title={title}><div className={className}>{children}</div></AdminLayout> : <NeonLayout><main className={className}>{children}</main></NeonLayout>;
}

export function AdminFeedback({ ready, error, loading, retry }: { ready: boolean; error: string; loading: string; retry: () => unknown }) {
  useLanguage();
  if (error) return <div role="alert" className="admin-feedback admin-feedback-error"><p>{error}</p><button type="button" onClick={() => void retry()}>{t("Yeniden dene", "Retry")}</button></div>;
  return !ready ? <p role="status" className="admin-feedback">{loading}</p> : null;
}
