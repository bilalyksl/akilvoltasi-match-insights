import { getLocale } from '../../lib/i18n';
import { t, useLanguage } from '../../lib/i18n';
import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ArrowUpRight, BookOpen, CalendarDays, Compass, Home, Users } from 'lucide-react';
import NeonLayout from '../NeonLayout';
import './ecosystem.css';

const sections = [
  { to: '/ecosystem', get label() { return t("Dünya", "World"); }, icon: Compass, end: true },
  { to: '/ecosystem/clubs', get label() { return t("Kulüp salonu", "Club lounge"); }, icon: Users },
  { to: '/ecosystem/library', get label() { return t("Keşif kütüphanesi", "Discovery library"); }, icon: BookOpen },
  { to: '/ecosystem/escape', get label() { return t("Birlikte kaçış", "Cooperative escape"); }, icon: Users },
  { to: '/ecosystem/routes', get label() { return t("Oyuncu rotaları", "Player routes"); }, icon: Compass },
  { to: '/ecosystem/journal', get label() { return t("Dergi", "Journal"); }, icon: BookOpen },
  { to: '/ecosystem/map', get label() { return t("Bilgi haritası", "Knowledge map"); }, icon: BookOpen },
  { to: '/ecosystem/room', get label() { return t("Odam", "My room"); }, icon: Home },
  { to: '/ecosystem/packs', get label() { return t("Üretici atölyesi", "Creator workshop"); }, icon: BookOpen },
  { to: '/ecosystem/events', get label() { return t("Etkinlikler", "Events"); }, icon: CalendarDays },
];

export default function EcosystemLayout({ title, eyebrow = t("AKILVOLTASI DÜNYASI", "AKILVOLTASI WORLD"), description, children }: { title: string; eyebrow?: string; description: string; children: ReactNode }) {
  useLanguage();
  return <NeonLayout><main className="ecosystem-page">
    <Link to="/menu" className="eco-back">{t("← Ana menü", "← Main menu")}</Link>
    <header className="eco-heading"><p className="eco-eyebrow">{eyebrow}</p><h1>{title}</h1><p>{description}</p></header>
    <nav className="eco-nav" aria-label={t("Dünya bölümleri", "World sections")}>{sections.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => isActive ? 'active' : ''}><Icon size={16} aria-hidden="true" />{label}</NavLink>)}</nav>
    {children}
  </main></NeonLayout>;
}

export function EcosystemFeedback({ error, ready = true, busy, notice, retry }: { error?: string; ready?: boolean; busy?: boolean; notice?: string; retry?: () => void }) {
  useLanguage();
  return <div className="eco-feedback">
    {error && <p role="alert" className="eco-error">{error}{retry && <button type="button" onClick={retry}>{t("Tekrar dene", "Try again")}</button>}</p>}
    {!ready && !error && <p role="status">{t("Yükleniyor…", "Loading…")}</p>}
    <p className={busy || notice ? 'eco-notice' : 'sr-only'} role="status" aria-live="polite">{busy ? t("İşlemin kaydediliyor…", "Saving your action…") : notice || ''}</p>
  </div>;
}

export function EmptyState({ title, children, to, action }: { title: string; children: ReactNode; to?: string; action?: string }) {
  return <div className="eco-empty"><h3>{title}</h3><p>{children}</p>{to && <Link to={to}>{action || t("Devam et", "Continue")} <ArrowUpRight size={16} /></Link>}</div>;
}

export function SourceLink({ url }: { url: string | null | undefined }) {
  useLanguage();
  return url && /^https?:\/\//i.test(url) ? <a className="eco-source" href={url} target="_blank" rel="noopener noreferrer">{t("Bilginin kaynağı ↗", "Information source ↗")}</a> : null;
}

export function localTime(value: string) { return new Date(value).toLocaleString(getLocale(), { timeZone: 'Europe/Istanbul', dateStyle: 'medium', timeStyle: 'short' }); }
