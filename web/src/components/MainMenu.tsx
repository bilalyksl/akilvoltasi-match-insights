import { localizeCatalogText } from '../lib/catalogLocale';
import { getLocale } from '../lib/i18n';
import { t, useLanguage } from '../lib/i18n';
import {Compass} from 'lucide-react';
import InstallApp from './InstallApp';
import { WeeklyProgress } from '../pages/Learning';
import './studio.css';
import LegalLinks from './LegalLinks';
import FirstMatchGuide from './FirstMatchGuide';
import { useProductVisit } from '../hooks/useProductVisit';
import { useState, useEffect, useRef, useCallback } from "react";
import type { User } from '@supabase/supabase-js';
import type { ProfileRecord } from '../types/progression';
import { errorMessage } from '../services/progressionService';
import { Link, useNavigate } from 'react-router-dom';
import {
  Swords, Play, FolderOpen, Store, Terminal, Coins, Gem, KeyRound,
  Gamepad2, Zap, Timer, HelpCircle, Users, Gift, ArrowUpRight, Shield, Trophy
} from 'lucide-react';
import { findPublicRoom, GAME_MODE } from '../services/gameService';
import { getCurrentUser, getDisplayName, isRegisteredUser } from '../services/authService';
import MiniWinsLeaderboard from './progression/MiniWinsLeaderboard';
import AchievementShowcase from './progression/AchievementShowcase';
import GlobalChat from './GlobalChat';
import EngagementPanel from './EngagementPanel';
import ModeGuide from './ModeGuide';
import XPEventBanner from './XPEventBanner';
import type { GameEvent } from '../types/engagement';
import { supabase } from '../lib/supabaseClient';
import RoomSetupModal from './RoomSetupModal';
import { createRoom, joinRoom } from '../services/roomService';
import UserAvatar from './UserAvatar';
import MenuNotifications from './MenuNotifications';

interface RoomSettings { riskTurnBased?: boolean; game_mode: string; category: string; totalQuestions: number; totalLetters: number; questionTimeSeconds: number; difficulty: number; isPublic: boolean; entryFee: number; aiEnabled: boolean }
type MenuProfile = Pick<ProfileRecord, 'id' | 'username' | 'avatar_url' | 'coins' | 'gems' | 'equipped_title' | 'equipped_frame' | 'total_games' | 'total_wins'>;

const MainMenu = () => {
  useLanguage();
  useProductVisit('menu');
  const navigate = useNavigate();
  const [xpEvents, setXpEvents] = useState<GameEvent[]>([]);
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const actionLock = useRef(false);
  const requestId = useRef<string | null>(null);
  const [roomCode, setRoomCode] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<MenuProfile | null>(null);
  const [coins, setCoins] = useState(0);
  const [gems, setGems] = useState(0);
  const [equippedTitle, setEquippedTitle] = useState<string | null>(null);
  const [equippedFrame, setEquippedFrame] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showRoomSetup, setShowRoomSetup] = useState(false);
  const [selectedGameMode, setSelectedGameMode] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const currentUser = await getCurrentUser();
        if (!currentUser) { navigate('/'); return; }
        const profileResult = await supabase.from('profiles').select('id, username, avatar_url, coins, gems, equipped_title, equipped_frame, total_games, total_wins').eq('id', currentUser.id).maybeSingle();
        if (profileResult.error) throw profileResult.error;
        if (cancelled) return;
        setUser(currentUser); setProfile(profileResult.data as MenuProfile | null);
        setCoins(profileResult.data?.coins ?? 0);
        setGems(profileResult.data?.gems ?? 0);
        setEquippedTitle(profileResult.data?.equipped_title ?? null);
        setEquippedFrame(profileResult.data?.equipped_frame ?? null);
      } catch (error) { if (!cancelled) setActionError(errorMessage(error)); }
      finally { if (!cancelled) setLoading(false); }
    }
    load(); return () => { cancelled = true; };
  }, [navigate]);

  const runAction = useCallback(async (action: () => Promise<void>) => {
    if (actionLock.current) return;
    actionLock.current = true; setBusy(true); setActionError('');
    try {
      if (!user) throw new Error(t("Önce giriş yapmalısınız.", "Please sign in first."));
      await action();
    } catch (error) { setActionError(errorMessage(error)); }
    finally { actionLock.current = false; setBusy(false); }
  }, [user]);

  const join = async (code: string) => {
    if (!user) throw new Error(t("Önce giriş yapmalısın.", "Please sign in first."));
    const { room } = await joinRoom(code, {
      displayName: profile?.username || getDisplayName(user), userId: user.id,
      avatarUrl: profile?.avatar_url, isRegistered: isRegisteredUser(user),
    });
    navigate('/lobby/' + room.id);
  };
  const handleQuickPlay = () => runAction(async () => {
    const result = await findPublicRoom();
    if (!result) throw new Error(t("Uygun açık oda yok. Kendi odanızı kurabilirsiniz.", "No suitable public rooms found. You can create your own."));
    await join(result.lobbyCode);
  });
  const handleRoomJoin = () => runAction(() => join(roomCode.trim()));
  const handleCreateRoom = (roomData: RoomSettings) => runAction(async () => {
    if (!user) throw new Error(t("Önce giriş yapmalısın.", "Please sign in first."));
    requestId.current ??= crypto.randomUUID();
    const room = await createRoom({
      ...roomData, requestId: requestId.current,
      gameMode: roomData.game_mode,
      totalQuestions: roomData.game_mode === GAME_MODE.BEN_BILIRIM ? roomData.totalLetters : roomData.totalQuestions,
      totalGameSeconds: roomData.game_mode === GAME_MODE.SPEEDRUN ? Number(roomData.questionTimeSeconds) : null,
      questionTimeSeconds: roomData.game_mode === GAME_MODE.SPEEDRUN ? 15 : roomData.questionTimeSeconds,
      displayName: profile?.username || getDisplayName(user), hostUserId: user.id,
      avatarUrl: profile?.avatar_url,
    });
    setShowRoomSetup(false);
    navigate('/lobby/' + room.id);
  });

  const handleGameModeClick = (mode: string) => {
    if (busy) return;
    requestId.current = null;
    setSelectedGameMode(mode);
    setShowRoomSetup(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-bgPop text-white flex items-center justify-center">
        <p className="animate-pulse text-sm text-zinc-400">{t("Yükleniyor…", "Loading…")}</p>
      </div>
    );
  }

  const displayName = profile?.username || getDisplayName(user);



  const modes = [
    { mode: GAME_MODE.CLASSIC, name: t("Klasik Mod", "Classic Mode"), label: t("01 / BİLGİ", "01 / KNOWLEDGE"), icon: Gamepad2, text: t("Aynı soru, farklı hamleler. Doğru cevabı bul, masada öne geç.", "Same question, different moves. Find the right answer and take the lead."), motif: 'A B C D' },
    { mode: GAME_MODE.BEN_BILIRIM, name: t("Ben Bilirim Arenası", "Word Arena"), label: t("02 / KELİME", "02 / WORDS"), icon: HelpCircle, text: t("İpuçlarını takip et. Kelimeyi bulduğun an söz al.", "Follow the clues. Buzz in when you find the word."), motif: t('A K I L', 'M I N D') },
    { mode: GAME_MODE.SPEEDRUN, name: t("Speedrun Serisi", "Speedrun Series"), label: t("03 / ZAMANA KARŞI", "03 / AGAINST THE CLOCK"), icon: Timer, text: t("Kendi hızında ilerle. Süre dolmadan bildiklerini puana çevir.", "Go at your own pace. Turn knowledge into points before time runs out."), motif: '00:15' },
    { mode: GAME_MODE.RISK, name: t("Risk Zinciri", "Risk Chain"), label: t("04 / CESARET", "04 / COURAGE"), icon: Zap, text: t("Önce riskini seç. Sonra önerilen yanıtı doğru veya yanlış olarak değerlendir.", "Choose your risk, then decide whether the suggested answer is true or false."), motif: '× ? +' },
  ];
  return (
    <div className="volt-studio min-h-screen font-sans antialiased">
      <header className="studio-header">
        <Link to="/menu" className="studio-brand" aria-label={t("AkılVoltası ana menü", "AkılVoltası main menu")}><span className="studio-brand-mark"><Swords size={21}/></span><span>Akıl<span>Voltası</span><small>{t("BİLGİ. HAMLE. SÜRPRİZ.", "KNOWLEDGE. STRATEGY. SURPRISE.")}</small></span></Link>
        <nav className="studio-topnav" aria-label={t("Ana gezinme", "Main navigation")}><Link to="/ecosystem"><Users size={16}/> {t("Dünya", "World")}</Link><Link to="/leaderboard"><FolderOpen size={16}/> {t("Liderlik", "Leaderboards")}</Link><Link to="/store"><Store size={16}/> {t("Mağaza", "Store")}</Link><Link to="/profile"><Terminal size={16}/> {t("Profil", "Profile")}</Link></nav>
        <div className="studio-account">
          <MenuNotifications onGiftClaimed={() => { if (user) void supabase.from('profiles').select('coins,gems').eq('id',user.id).single().then(result => { if (result.data) { setCoins(result.data.coins ?? 0); setGems(result.data.gems ?? 0); } }); }} />
          <Link to="/store?tab=currency" className="studio-wallet" aria-label={coins.toLocaleString(getLocale())+t(" altın, ", " Gold, ")+gems.toLocaleString(getLocale())+t(" gem. Altın veya gem al", " Gems. Buy Gold or Gems")}><span><Coins size={15}/>{coins.toLocaleString(getLocale())}</span><span><Gem size={14}/>{gems.toLocaleString(getLocale())}</span></Link>
          <Link to="/profile" className="studio-profile" aria-label={displayName+t(", profilini aç", ", open profile")}><span className="studio-profile-name">{displayName}<small>{localizeCatalogText(equippedTitle) || t("OYUNCU", "PLAYER")}</small></span><UserAvatar username={displayName} avatarUrl={profile?.avatar_url} equippedFrame={equippedFrame} equippedTitle={equippedTitle} size="sm" showTitle={false}/></Link>
        </div>
      </header>
      <main className="studio-main">
        {actionError && <p role="alert" className="studio-error">{actionError}</p>}
        <XPEventBanner events={xpEvents}/>
        <section className="studio-stage" aria-labelledby="studio-title">
          <div className="studio-hero-copy">
            <p className="studio-eyebrow"><span/> {t("BİLGİ YARIŞMASININ OYUNBOZAN HALİ", "TRIVIA WITH A TWIST")}</p>
            <h1 id="studio-title">{t("Bilgini kullan.", "Use your knowledge.")}<br/><em>{t("Rakibinin", "Disrupt your")}<br className="studio-title-break"/> {t("planını boz.", "opponent's plans.")}</em></h1>
            <p className="studio-intro">{t("Soruyu bilmek başlangıç. Asıl eğlence, arkadaşlarının hiç beklemediği o hamlede. Masaya gel; oyunun gidişatını değiştir.", "Knowing the answer is only the beginning. The real fun is the move your friends never saw coming. Take a seat and change the game.")}</p>
            <div className="studio-actions"><Link to="/learn" className="studio-primary">{t("BUGÜNÜN 10 SORUSU", "TODAY'S 10 QUESTIONS")} <ArrowUpRight size={18}/></Link><Link to="/learn?tab=review" className="studio-secondary">{t("YANLIŞLARIMI ÇALIŞ", "REVIEW MY MISTAKES")}</Link><button disabled={busy || !user} onClick={handleQuickPlay} className="studio-secondary"><Zap size={18}/> {busy ? t("BEKLE…", "WAIT…") : t("RASTGELE MAÇ BUL", "FIND A MATCH")}</button><button disabled={busy || !user} onClick={() => handleGameModeClick(GAME_MODE.CLASSIC)} className="studio-secondary"><Play size={17}/> {t("ODA KUR", "CREATE ROOM")}</button><Link to="/solo" className="studio-secondary">{t("TEK BAŞINA OYNA", "PLAY SOLO")} <ArrowUpRight size={17}/></Link></div>
            <p className="studio-action-note">{t("Arkadaşlarınla yarış veya dört oyun modundan birini seçip tek başına oyna. Lobi kurman gerekmez.", "Compete with friends or play any of the four modes solo. No lobby required.")}</p>
          </div>
          <div className="studio-signature" aria-label={t("AkılVoltası: bilgi ve sabotaj", "AkılVoltası: knowledge and sabotage")}>
            <div className="studio-orbit studio-orbit-outer"/><div className="studio-orbit studio-orbit-inner"/>
            <span className="studio-orbit-letter studio-letter-a" aria-hidden="true">A</span><span className="studio-orbit-letter studio-letter-k" aria-hidden="true">K</span><span className="studio-orbit-letter studio-letter-v" aria-hidden="true">V</span>
            <div className="studio-signature-core"><Gift strokeWidth={1.3}/><span>{t("BEKLENMEDİK", "UNEXPECTED")}<br/><strong>{t("HAMLELER.", "MOVES.")}</strong></span></div>
            <Link to="/store?tab=sabotage" className="studio-signature-caption"><Shield size={14}/> {t("Sabotajları keşfet", "Explore sabotage")} <ArrowUpRight size={15}/></Link>
          </div>
          <form className="studio-join" onSubmit={e => { e.preventDefault(); if (!busy && user && roomCode.trim()) void handleRoomJoin(); }}>
            <div><KeyRound size={20}/><span><strong>{t("Davetin mi var?", "Got an invite?")}</strong><small>{t("Kodunu gir, doğrudan arkadaşlarının yanına geç.", "Enter your code and join your friends.")}</small></span></div>
            <div className="studio-join-fields"><input type="text" aria-label={t("Lobi kodu", "Lobby code")} maxLength={6} placeholder={t("LOBİ KODU", "LOBBY CODE")} autoComplete="off" spellCheck={false} value={roomCode} onChange={e=>setRoomCode(e.target.value.toUpperCase())}/><button disabled={busy || !user || !roomCode.trim()} type="submit">{t("BAĞLAN", "CONNECT")} <ArrowUpRight size={16}/></button></div>
          </form>
        </section>
        <section className="studio-next" aria-label={t("Yeni keşiflerin", "Your new discoveries")}><Link to="/ecosystem/library"><Compass/><span><small>{t("DÜNYAN GENİŞLİYOR", "YOUR WORLD IS GROWING")}</small><strong>{t("Hikâyeler, sesler ve yeni sorular", "Stories, sounds, and new questions")}</strong><p>{t("Tematik raflar, ortak kaçış ve oyuncu rotaları.", "Themed shelves, cooperative escape, and player routes.")}</p></span><ArrowUpRight/></Link><Link to="/stats"><span><strong>{t("Öğrendiklerinin izini gör", "Track what you have learned")}</strong><p>{t("İstatistiklerin ve sıradaki keşfin.", "Your statistics and your next discovery.")}</p></span><ArrowUpRight/></Link></section><WeeklyProgress/>
        <section className="studio-modes" aria-labelledby="studio-modes-title">
          <div className="studio-section-heading"><div><p className="studio-eyebrow">{t("AYNI MASA, DÖRT FARKLI HEYECAN", "ONE TABLE, FOUR WAYS TO PLAY")}</p><h2 id="studio-modes-title">{t("Bu tur senin oyunun.", "This round is yours.")}</h2></div><span>{t("Modunu seç, odanı ayarla.", "Choose your mode and set up your room.")}</span></div>
          <div className="studio-mode-grid">{modes.map(({mode,name,label,icon:Icon,text,motif})=><button disabled={busy || !user} key={mode} type="button" onClick={()=>handleGameModeClick(mode)} className="studio-mode"><span className="studio-mode-label">{label}<Icon size={18}/></span><span className="studio-mode-motif" aria-hidden="true">{motif}</span><h3>{name}</h3><p>{text}</p><span className="studio-mode-link">{t("Odayı ayarla", "Set up room")} <ArrowUpRight size={18}/></span></button>)}</div>
          <div className="studio-embedded studio-guide"><ModeGuide onChoose={handleGameModeClick} disabled={busy}/></div>
        </section>
        <div className="studio-community-grid">
          <div className="studio-community-main">
            <section className="studio-next" aria-label={t("Bir sonraki adımın", "Your next step")}><Link to="/arena"><Zap/><span><small>{t("BUGÜNÜN MEYDAN OKUMASI", "TODAY'S CHALLENGE")}</small><strong>{t("Günün yarışması ve rövanş", "Daily challenge and rematch")}</strong><p>{t("Ortak sorular, grup düelloları ve gelişimin.", "Shared questions, group duels, and your progress.")}</p></span><ArrowUpRight/></Link><Link to="/tournaments"><Trophy/><span><small>{t("REKABETİ BÜYÜT", "RAISE THE COMPETITION")}</small><strong>{t("Turnuva sahnesine çık", "Take the tournament stage")}</strong><p>{t("Özel davetli yarışmalar ve canlı finaller.", "Invitation-only competitions and live finals.")}</p></span><ArrowUpRight/></Link><Link to="/groups"><Users/><span><small>{t("ARKADAŞLARINLA DAHA GÜZEL", "BETTER WITH FRIENDS")}</small><strong>{t("Ekibini bul", "Find your group")}</strong><p>{t("Grubuna git veya kendi grubunu kur.", "Join your group or create your own.")}</p></span><ArrowUpRight/></Link></section>
            <section className="studio-embedded studio-daily" aria-label={t("Günlük ilerlemen", "Your daily progress")}>{user&&profile&&<FirstMatchGuide key={user.id} userId={user.id} games={profile.total_games??0} onCreate={()=>handleGameModeClick(GAME_MODE.CLASSIC)}/>}<EngagementPanel onEvents={setXpEvents}/></section>
            <div className="studio-embedded"><AchievementShowcase/></div>
          </div>
          <aside className="studio-social" aria-label={t("Oyuncu topluluğu", "Player community")}><p className="studio-eyebrow">{t("MASANIN DİĞER TARAFI", "THE OTHER SIDE OF THE TABLE")}</p><div className="studio-embedded"><MiniWinsLeaderboard/></div><details className="studio-chat studio-embedded"><summary>{t("Oyuncu sohbeti", "Player chat")} <span>{t("Konuşmaya katıl ↗", "Join the conversation ↗")}</span></summary><GlobalChat/></details><Link className="studio-store-note" to="/store"><Store size={20}/><span>{t("Hamlen kadar tarzın da konuşsun.", "Let your style speak as loudly as your moves.")}<small>{t("Mağazada çerçeve ve unvanları keşfet →", "Explore frames and titles in the store →")}</small></span></Link></aside>
        </div>
        <InstallApp />
      </main>
      <footer className="studio-footer"><span>AkılVoltası <span>•</span> {t("Bilgi. Hamle. Sürpriz.", "Knowledge. Strategy. Surprise.")}</span><LegalLinks/></footer>
      {showRoomSetup && <RoomSetupModal busy={busy} coins={coins} gameMode={selectedGameMode} onClose={()=>setShowRoomSetup(false)} onCreateRoom={handleCreateRoom}/>}
    </div>
  );
};
export default MainMenu;
