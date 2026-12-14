import AdminSecurityGate from './components/admin/AdminSecurityGate';
import LanguageSwitcher from './components/LanguageSwitcher';
import { t, useLanguage } from './lib/i18n';
import RecentMfa from './components/admin/RecentMfa';
import RequestCooldown from './components/RequestCooldown';
import PresenceTracker from './components/PresenceTracker';
import { GameThemeSurface } from './components/GameThemes';
import { lazy, Suspense } from 'react';
const AccountSecurity = lazy(() => import('./pages/AccountSecurity'));
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import LegalGate from './components/LegalGate';
import RouteScroll from './components/RouteScroll';
import GrowthPresentation from './components/GrowthPresentation';
const LegalAccount = lazy(() => import('./pages/LegalAccount'));
import AuthBootstrap, { useAuth } from './components/AuthBootstrap';
import Auth from './pages/Auth';
import Guest from './pages/Guest';
import RoomStatusBridge from './components/RoomStatusBridge';
const MatchReview = lazy(() => import('./pages/MatchReview'));
const QuestionModeration = lazy(() => import('./pages/QuestionModeration'));
const SoloPractice = lazy(() => import('./pages/SoloPractice'));
const Learning = lazy(() => import('./pages/Learning'));
const Competition = lazy(() => import('./pages/Competition'));
const GrowthProducts = lazy(() => import('./pages/GrowthProducts'));
const GrowthContent = lazy(() => import('./pages/GrowthContent'));
const WorldLibrary = lazy(() => import('./pages/WorldLibrary'));
const WorldPlay = lazy(() => import('./pages/WorldPlay'));
const WorldEscape = lazy(() => import('./pages/WorldEscape'));
const WorldRoutes = lazy(() => import('./pages/WorldRoutes'));
const WorldJournal = lazy(() => import('./pages/WorldJournal'));
const Ecosystem = lazy(() => import('./pages/Ecosystem'));
const EcosystemClubs = lazy(() => import('./pages/EcosystemClubs'));
const EcosystemMap = lazy(() => import('./pages/EcosystemMap'));
const EcosystemRoom = lazy(() => import('./pages/EcosystemRoom'));
const EcosystemPacks = lazy(() => import('./pages/EcosystemPacks'));
const EcosystemEvents = lazy(() => import('./pages/EcosystemEvents'));
const PlayerArena = lazy(() => import('./pages/PlayerArena'));
const ProductMetrics = lazy(() => import('./pages/ProductMetrics'));
const Game = lazy(() => import('./pages/GameRouter.tsx'));
import Landing from './pages/Landing';
const Lobby = lazy(() => import('./pages/Lobby'));
const Profile = lazy(() => import('./pages/Profile.tsx'));
import MainMenu from './components/MainMenu.tsx';
const Leaderboard = lazy(() => import('./pages/Leaderboard.tsx'));
const Stats = lazy(() => import('./pages/Stats'));
const Store = lazy(() => import('./pages/Store.tsx'));
const Legal = lazy(() => import('./pages/Legal.tsx'));
const Groups = lazy(() => import('./pages/GroupHub.tsx'));
const Invite = lazy(() => import('./pages/Invite.tsx'));
const Tournaments = lazy(() => import('./pages/Tournaments.tsx'));
const TournamentInvite = lazy(() => import('./pages/Tournaments.tsx').then(m=>({default:m.TournamentInvite})));
const TournamentStage = lazy(() => import('./pages/Tournaments.tsx').then(m=>({default:m.TournamentStage})));
const AdminPresence = lazy(() => import('./pages/AdminPresence.tsx'));
const AdminChat = lazy(() => import('./pages/AdminChat.tsx'));
const AdminMfa = lazy(() => import('./pages/AdminMfa.tsx'));
const AdminSecurityEvents = lazy(() => import('./pages/AdminSecurityEvents.tsx'));
const AdminHome = lazy(() => import('./pages/AdminHome.tsx'));
const BrowserSecurity = lazy(() => import('./pages/BrowserSecurity.tsx'));
const AdminNotifications = lazy(() => import('./pages/AdminNotifications.tsx'));
const AdminMatches = lazy(() => import('./pages/AdminMatches.tsx'));
const AdminLeaderboards = lazy(() => import('./pages/AdminLeaderboards.tsx'));
const AdminPlayers = lazy(() => import("./pages/AdminPlayers.tsx"));
const AdminPackages = lazy(() => import("./pages/AdminPackages.tsx"));
const CurrencyCheckout = lazy(() => import("./pages/CurrencyCheckout.tsx"));
const AdminShopier = lazy(() => import('./pages/AdminShopier.tsx'));
const ResetPassword = lazy(() => import('./pages/PasswordRecovery.tsx'));
const ForgotPassword = lazy(() => import('./pages/PasswordRecovery.tsx').then(module => ({ default: module.ForgotPassword })));

function TournamentSession({children}) { const {user}=useAuth(); const {token}=useParams(); return !user || user.is_anonymous ? <Navigate to={'/auth?tournament='+encodeURIComponent(token??'')} replace/> : children; }

function RedirectWithTab({ tab }) {
  return <Navigate to={`/auth?tab=${tab}`} replace />;
}

function RequireSession({ children, member = false }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/auth" replace />;
  if (member && user.is_anonymous) return <Navigate to="/guest" replace />;
  return children;
}

export default function App() {
  useLanguage();
  return (
    <BrowserRouter>
      <LanguageSwitcher />
      <RouteScroll />
      <AuthBootstrap>
        <PresenceTracker />
        <RequestCooldown />
        <GrowthPresentation>
        <LegalGate>
        <RoomStatusBridge />
        <Suspense fallback={<p className="p-8 text-center">{t('Yükleniyor…', 'Loading…')}</p>}>
        <AdminSecurityGate><Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/browser-security" element={<BrowserSecurity />} />
          <Route path="/legal-account" element={<RequireSession member><LegalAccount /></RequireSession>} />
          <Route path="/admin/legal" element={<RequireSession member><LegalAccount admin /></RequireSession>} />
          <Route path="/yasal/:slug" element={<Legal />} />
          <Route path="/home" element={<Navigate to="/" replace />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/update-password" element={<Navigate to="/reset-password" replace />} />
          <Route path="/guest" element={<Guest />} />
          <Route path="/invite/:code" element={<Invite />} />
          <Route path="/login" element={<RedirectWithTab tab="login" />} />
          <Route path="/register" element={<RedirectWithTab tab="register" />} />
          <Route path="/menu" element={<RequireSession member><MainMenu /></RequireSession>} />
          <Route path="/tournaments" element={<RequireSession member><Tournaments /></RequireSession>} />
          <Route path="/tournaments/:id" element={<RequireSession member><Tournaments /></RequireSession>} />
          <Route path="/tournament-invite/:token" element={<TournamentSession><TournamentInvite /></TournamentSession>} />
          <Route path="/tournament-stage/:key" element={<TournamentStage />} />
          <Route path="/admin/presence" element={<RequireSession member><AdminPresence /></RequireSession>} />
          <Route path="/admin/chat" element={<RequireSession member><AdminChat /></RequireSession>} />
          <Route path="/account-security" element={<RequireSession member><AccountSecurity /></RequireSession>} />
          <Route path="/admin/mfa" element={<RequireSession member><AdminMfa /></RequireSession>} />
          <Route path="/admin/security" element={<RequireSession member><AdminSecurityEvents /></RequireSession>} />
          <Route path="/admin" element={<RequireSession member><AdminHome /></RequireSession>} />
          <Route path="/admin/notifications" element={<RequireSession member><AdminNotifications /></RequireSession>} />
          <Route path="/admin/matches" element={<RequireSession member><AdminMatches /></RequireSession>} />
          <Route path="/admin/leaderboards" element={<RequireSession member><AdminLeaderboards /></RequireSession>} />
          <Route path="/admin/players" element={<RequireSession member><AdminPlayers /></RequireSession>} />
<Route path="/admin/packages" element={<RequireSession member><AdminPackages /></RequireSession>} />
<Route path="/purchase" element={<RequireSession member><CurrencyCheckout /></RequireSession>} />
<Route path="/purchases" element={<RequireSession member><CurrencyCheckout /></RequireSession>} />
<Route path="/admin/shopier" element={<RequireSession member><AdminShopier /></RequireSession>} />
          <Route path="/admin/matches/:roomId" element={<RequireSession member><AdminMatches /></RequireSession>} />
          <Route path="/leaderboard" element={<RequireSession member><Leaderboard /></RequireSession>} />
          <Route path="/match-review/:roomId" element={<RequireSession member><MatchReview /></RequireSession>} />
          <Route path="/admin/questions" element={<RequireSession member><QuestionModeration /></RequireSession>} />
          <Route path="/solo" element={<RequireSession><GameThemeSurface context="question"><SoloPractice /></GameThemeSurface></RequireSession>} />
          <Route path="/learn" element={<RequireSession><Learning /></RequireSession>} />
          <Route path="/competition" element={<RequireSession member><Competition /></RequireSession>} />
          <Route path="/products" element={<RequireSession member><GrowthProducts /></RequireSession>} />
          <Route path="/admin/products" element={<RequireSession member><GrowthProducts admin /></RequireSession>} />
          <Route path="/admin/content" element={<RequireSession member><GrowthContent /></RequireSession>} />
          <Route path="/arena" element={<RequireSession member><PlayerArena /></RequireSession>} />
          <Route path="/ecosystem/library" element={<RequireSession member><WorldLibrary /></RequireSession>} />
          <Route path="/ecosystem/play/:contentId" element={<RequireSession member><WorldPlay /></RequireSession>} />
          <Route path="/ecosystem/escape" element={<RequireSession member><WorldEscape /></RequireSession>} />
          <Route path="/ecosystem/escape/:roomId" element={<RequireSession member><WorldEscape /></RequireSession>} />
          <Route path="/ecosystem/routes" element={<RequireSession member><WorldRoutes /></RequireSession>} />
          <Route path="/ecosystem/routes/:routeId" element={<RequireSession member><WorldRoutes /></RequireSession>} />
          <Route path="/ecosystem/journal" element={<RequireSession member><WorldJournal /></RequireSession>} />
          <Route path="/ecosystem/journal/:articleId" element={<RequireSession member><WorldJournal /></RequireSession>} />
          <Route path="/ecosystem" element={<RequireSession member><Ecosystem /></RequireSession>} />
          <Route path="/ecosystem/clubs" element={<RequireSession member><EcosystemClubs /></RequireSession>} />
          <Route path="/ecosystem/map" element={<RequireSession member><EcosystemMap /></RequireSession>} />
          <Route path="/ecosystem/room" element={<RequireSession member><EcosystemRoom /></RequireSession>} />
          <Route path="/ecosystem/room/:userId" element={<RequireSession member><EcosystemRoom /></RequireSession>} />
          <Route path="/ecosystem/packs" element={<RequireSession member><EcosystemPacks /></RequireSession>} />
          <Route path="/ecosystem/packs/:packId" element={<RequireSession member><EcosystemPacks /></RequireSession>} />
          <Route path="/ecosystem/pack-invite/:token" element={<RequireSession member><EcosystemPacks /></RequireSession>} />
          <Route path="/ecosystem/moderation" element={<RequireSession member><EcosystemPacks moderation /></RequireSession>} />
          <Route path="/ecosystem/events" element={<RequireSession member><EcosystemEvents /></RequireSession>} />
          <Route path="/ecosystem/events/:eventId" element={<RequireSession member><EcosystemEvents /></RequireSession>} />
          <Route path="/ecosystem/event-invite/:token" element={<RequireSession member><EcosystemEvents /></RequireSession>} />
          <Route path="/world" element={<Navigate to="/ecosystem" replace />} />
          <Route path="/adventure" element={<Navigate to="/ecosystem/map" replace />} />
          <Route path="/my-room" element={<Navigate to="/ecosystem/room" replace />} />
          <Route path="/creators" element={<Navigate to="/ecosystem/packs" replace />} />
          <Route path="/events" element={<Navigate to="/ecosystem/events" replace />} />
          <Route path="/admin/metrics" element={<RequireSession member><ProductMetrics /></RequireSession>} />
          <Route path="/stats" element={<RequireSession member><Stats /></RequireSession>} />
          <Route path="/groups" element={<RequireSession member><Groups /></RequireSession>} />
          <Route path="/groups/:groupId" element={<RequireSession member><Groups /></RequireSession>} />
          <Route path="/shop" element={<RequireSession member><Store /></RequireSession>} />
          <Route path="/store" element={<RequireSession member><Store /></RequireSession>} />
          <Route path="/profile" element={<RequireSession member><Profile /></RequireSession>} />
          <Route path="/lobby/:roomId" element={<RequireSession><Lobby /></RequireSession>} />
          <Route path="/game/:roomId" element={<RequireSession><Game /></RequireSession>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes></AdminSecurityGate><RecentMfa />
        </Suspense>
      </LegalGate>
        </GrowthPresentation>
      </AuthBootstrap>
    </BrowserRouter>
  );
}
