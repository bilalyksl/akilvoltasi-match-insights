import { t, useLanguage } from '../lib/i18n';
import { useState } from 'react';
import { ArrowUpRight, Search, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import AdminLayout, { AdminFeedback } from '../components/admin/AdminLayout';
import { adminGroups, normalizeAdminSearch } from '../components/admin/adminNavigation';
import { useArenaRpc } from '../hooks/useArenaRpc';

export default function AdminHome() {
  useLanguage();
  const access = useArenaRpc<boolean>('is_site_admin');
  const [search, setSearch] = useState('');
  const query = normalizeAdminSearch(search);
  const groups = adminGroups.map(group => ({ ...group, items: group.items.filter(item => normalizeAdminSearch(`${group.label} ${item.label} ${item.description}`).includes(query)) })).filter(group => group.items.length);
  const count = groups.reduce((total, group) => total + group.items.length, 0);
  return <AdminLayout title={t("Yönetim merkezi", "Administration center")} description={t("Yapmak istediğin işlemi seç. Her bölümde ilgili kayıtları ve yönetim araçlarını bulabilirsin.", "Choose an action. Each section contains relevant records and management tools.")}>
    <AdminFeedback ready={access.ready} error={access.error} loading={t("Yönetici yetkisi kontrol ediliyor…", "Checking administrator access…")} retry={access.load} />
    {access.ready && !access.error && access.data !== true && <div role="alert" className="admin-feedback admin-feedback-error"><ShieldCheck size={22} /><p>{t("Yönetici yetkisi gerekli. Bu hesapla yönetim araçlarına erişilemiyor.", "Administrator access required. This account cannot access management tools.")}</p><Link to="/menu">{t("Ana menüye dön", "Return to main menu")}</Link></div>}
    {access.data === true && !access.error && <>
      <div className="admin-home-search"><label htmlFor="admin-search">{t("Yönetim aracı ara", "Search administration tools")}</label><div><Search size={19} aria-hidden="true" /><input id="admin-search" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={t("Örn. oyuncu, tema, sipariş", "For example: player, theme, order")} autoComplete="off" />{search && <button type="button" onClick={() => setSearch('')}>{t("Temizle", "Clear")}</button>}</div></div>
      {query && <p role="status" className="admin-search-result">{count} {t("yönetim aracı bulundu.", "administration tools found.")}</p>}
      {!count && <div className="admin-empty"><h2>{t("Aradığın araç bulunamadı", "No matching tool found")}</h2><p>“{search}{t("” için başka bir kelime dene veya aramayı temizle.", "”: try another term or clear the search.")}</p><button type="button" onClick={() => setSearch('')}>{t("Bütün araçları göster", "Show all tools")}</button></div>}
      {groups.map(group => <section key={group.label} className="admin-home-group" aria-labelledby={`admin-group-${adminGroups.findIndex(value => value.label === group.label)}`}><div className="admin-section-heading"><h2 id={`admin-group-${adminGroups.findIndex(value => value.label === group.label)}`}>{group.label}</h2><p>{group.description}</p></div><div className="admin-task-grid">{group.items.map(item => <Link key={item.path} to={item.path} className="admin-task-card"><span className="admin-task-icon"><item.icon size={20} /></span><div><h3>{item.label}</h3><p>{item.description}</p></div><ArrowUpRight size={19} className="admin-task-arrow" /></Link>)}</div></section>)}
    </>}
  </AdminLayout>;
}
