import { t } from '../../lib/i18n';
import { ShieldCheck, Activity, MessageSquare, Bell, BookOpen, ChartNoAxesCombined, FileCheck, Flag, Gem, LayoutDashboard, ShoppingBag, Trophy, Users, type LucideIcon } from 'lucide-react';

export type AdminDestination = { path: string; label: string; description: string; icon: LucideIcon };
// Resolve labels during render so the sidebar, cards and search follow language changes.
export const adminOverview: AdminDestination = { path: '/admin', get label() { return t("Yönetim merkezi", "Administration center"); }, get description() { return t("Bütün yönetim araçları tek yerde.", "All administration tools in one place."); }, icon: LayoutDashboard };
export const adminGroups: { label: string; description: string; items: AdminDestination[] }[] = [
  { get label() { return t("Operasyon", "Operations"); }, get description() { return t("Maçları takip et, oyuncularla iletişim kur.", "Monitor matches and contact players."); }, items: [
    { path: '/admin/presence', get label() { return t("Çevrimiçi oyuncular", "Online players"); }, get description() { return t("Anlık kişiler ve günlük oturum geçmişi.", "See who is online and review daily session history."); }, icon: Users },
    { path: '/admin/matches', get label() { return t("Canlı maçlar", "Live matches"); }, get description() { return t("Aktif odaları izle ve maç işlemlerini yönet.", "Watch active rooms and manage matches."); }, icon: Activity },
    { path: '/tournaments', get label() { return t("Turnuvalar", "Tournaments"); }, get description() { return t("Turnuva hazırlığı, davetler ve canlı yayın yönetimi.", "Set up tournaments, send invitations and manage live streams."); }, icon: Trophy },
    { path: '/admin/players', get label() { return t("Oyuncular", "Players"); }, get description() { return t("Hesaplar, engeller ve liderlik görünürlüğü.", "Manage accounts, blocks and leaderboard visibility."); }, icon: Users },
    { path: '/admin/chat', get label() { return t("Genel sohbet", "General chat"); }, get description() { return t("Sohbeti açıp kapat ve tüm mesajları temizle.", "Enable or disable chat and clear all messages."); }, icon: MessageSquare },
    { path: '/admin/notifications', get label() { return t("Bildirimler ve hediyeler", "Notifications and gifts"); }, get description() { return t("Üyelere duyuru gönder, gönderim geçmişini incele.", "Send announcements to members and review past deliveries."); }, icon: Bell },
  ] },
  { get label() { return t("İçerik", "Content"); }, get description() { return t("Bildirimleri incele, soru kalitesini takip et.", "Review reports and monitor question quality."); }, items: [
    { path: '/admin/questions', get label() { return t("Soru bildirimleri", "Question reports"); }, get description() { return t("Oyuncuların bildirdiği soruları düzelt veya kapat.", "Correct questions reported by players or close reports."); }, icon: Flag },
    { path: '/admin/content', get label() { return t("İçerik kalite kuyruğu", "Content review queue"); }, get description() { return t("İşaretli soruların kaynaklarını ve doğruluk kanıtlarını incele.", "Check sources and evidence for flagged questions."); }, icon: BookOpen },
  ] },
  { get label() { return t("Mağaza", "Store"); }, get description() { return t("Ürün ayarları, paketler ve teslimatlar.", "Manage products, packages and deliveries."); }, items: [
    { path: '/admin/products', get label() { return t("Ürünler ve temalar", "Products and themes"); }, get description() { return t("Plus, oyun temaları ve ürün erişim ayarları.", "Manage Plus, game themes and product access."); }, icon: ShoppingBag },
    { path: '/admin/packages', get label() { return t("Altın / Gem paketleri", "Gold and gem packages"); }, get description() { return t("Paket bilgileri ve Shopier satış eşleşmeleri.", "Edit package details and link Shopier listings."); }, icon: Gem },
    { path: '/admin/shopier', get label() { return t("Shopier siparişleri", "Shopier orders"); }, get description() { return t("Ödemeler, teslimatlar ve eşleştirme bekleyen siparişler.", "Review payments, deliveries and orders awaiting a match."); }, icon: ShoppingBag },
  ] },
  { get label() { return t("Kontrol", "Controls"); }, get description() { return t("Görünürlük, ölçümler ve yasal kayıtlar.", "Manage visibility, metrics and legal records."); }, items: [
    { path: '/admin/security', get label() { return t("Güvenlik olayları", "Security events"); }, get description() { return t("İstek cezaları, giriş olayları ve yönetici işlemleri.", "Review request penalties, sign-in events and administrative actions."); }, icon: ShieldCheck },
    { path: '/admin/mfa', get label() { return t("İki aşamalı doğrulama", "Two-step verification"); }, get description() { return t("Yönetici doğrulayıcısını kur veya doğrula.", "Set up or verify your administrator authenticator."); }, icon: ShieldCheck },
    { path: '/admin/leaderboards', get label() { return t("Liderlik ayarları", "Leaderboard settings"); }, get description() { return t("Liderlik alanlarının görünürlüğünü ayrı ayrı yönet.", "Manage visibility for each leaderboard section."); }, icon: Trophy },
    { path: '/admin/metrics', get label() { return t("Oyuncu deneyimi ölçümleri", "Player experience metrics"); }, get description() { return t("Ziyaret, rövanş ve oyuncu deneyimi sonuçlarını incele.", "Review visits, rematches and player experience data."); }, icon: ChartNoAxesCombined },
    { path: '/admin/legal', get label() { return t("Yasal kayıtlar ve başvurular", "Legal records and requests"); }, get description() { return t("Sözleşme kayıtları ve üye başvurularını incele.", "Review agreements and member requests."); }, icon: FileCheck },
  ] },
];

export function normalizeAdminSearch(value: string) {
  return value.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').trim();
}
