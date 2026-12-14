import { t, useLanguage } from '../lib/i18n';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/** Keep active match/lobby sessions mounted while another player's room opens. */
export default function PlayerRoomLink({ userId, username, newTab = false, children, className = '' }: { userId?: string | null; username?: string | null; newTab?: boolean; children: ReactNode; className?: string }) {
  useLanguage();
  if (!userId) return <>{children}</>;
  return <Link to={'/ecosystem/room/' + encodeURIComponent(userId)} target={newTab ? '_blank' : undefined} rel={newTab ? 'noopener noreferrer' : undefined} className={`player-room-link ${className}`} aria-label={t('{player} kişisel odası', '{player} personal room', {player:username || t('Oyuncu','Player')}) + (newTab ? t(' · yeni sekmede açılır',' · opens in a new tab') : '')} title={newTab ? t("Kişisel odası · yeni sekmede açılır", "Personal room · opens in a new tab") : t("Kişisel odası", "Personal room")}>{children}</Link>;
}
