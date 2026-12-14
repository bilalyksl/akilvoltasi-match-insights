import { getLocale } from '../lib/i18n';
import { localizeCatalogText } from '../lib/catalogLocale';
import { t, useLanguage } from '../lib/i18n';
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import NeonLayout, { neonButton, neonError, neonInput } from '../components/NeonLayout';
import UserAvatar from '../components/UserAvatar';
import AchievementGrid from '../components/progression/AchievementGrid';
import MatchHistory from '../components/MatchHistory';
import LevelProgress from '../components/progression/LevelProgress';
import { useProfileSummary } from '../hooks/useProfileSummary';
import { claimReward, errorMessage, rewardLabel } from '../services/progressionService';
import { updateUsername, uploadAvatar } from '../services/profileService';
import { signOut } from '../services/authService';
import { supabase } from '../lib/supabaseClient';
import './profile.css';

export default function Profile() {
  useLanguage();
  const { data, loading, error, refresh, levelUp } = useProfileSummary();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [pendingLabel, setPendingLabel] = useState('');
  const navigate = useNavigate();
  const { hash } = useLocation();
  const ready = Boolean(data);
  useEffect(() => {
    if (ready && ['#profile-card', '#rewards', '#achievements', '#profile-inventory', '#profile-history'].includes(hash)) {
      document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
    }
  }, [ready, hash]);
  async function action(work: () => Promise<unknown>, success: string, refreshAfter = true, pending = t("İşlem sürüyor…", "Processing…")) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setPendingLabel(pending); setActionError(''); setMessage('');
    try {
      await work();
      if (refreshAfter) {
        const refreshed = await refresh();
        if (refreshed === false) {
          setMessage(success + t(" Güncel görünüm yüklenemedi; tekrar yüklemeyi deneyebilirsin.", " Could not load the latest view; try reloading."));
          return false;
        }
        // A realtime refresh superseded ours. Keep the draft until it completes.
        if (refreshed === undefined) { setMessage(success); return false; }
      }
      setMessage(success); return true;
    }
    catch (err) { setActionError(errorMessage(err)); return false; }
    finally { lock.current = false; setBusy(false); setPendingLabel(''); }
  }
  function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const username = String(new FormData(event.currentTarget).get('username') ?? '');
    void action(() => updateUsername(username), t("Kullanıcı adı güncellendi.", "Username updated."), true, t("Kullanıcı adı kaydediliyor…", "Saving username…")).then(saved => { if (saved) setNameDraft(null); });
  }
  function avatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void action(() => uploadAvatar(file), t("Avatar güncellendi.", "Avatar updated."), true, t("Avatar yükleniyor…", "Uploading avatar…"));
  }
  async function equip(id: string, equipped: boolean) {
    if (!data) return;
    const { error: err } = await supabase.rpc(equipped ? 'unequip_item' : 'equip_item', { p_user_id: data.profile.id, p_item_id: id });
    if (err) throw err;
  }
  const availableRewards = data?.rewards.filter(item => !item.claimed && item.reward.is_active).length ?? 0;
  const unlockedCount = data?.achievements.filter(item => item.unlocked_at).length ?? 0;
  const editedName = nameDraft ?? data?.profile.username ?? '';
  const nameChanged = editedName.trim() !== data?.profile.username;
  const validName = /^[a-zA-Z0-9_]{2,24}$/.test(editedName);
  return <NeonLayout><main className="profile-page flex-1 w-full max-w-5xl mx-auto p-4 md:p-8 space-y-6">
    <div className="flex gap-4"><Link to="/menu" className="text-neonCyan text-sm">{t("← Ana menü", "← Main menu")}</Link><Link to="/account-security" className="text-neonCyan text-sm">{t("Oturumlar ve hesap güvenliği", "Sessions and account security")}</Link></div>
    <header className="profile-heading"><div><p className="profile-eyebrow">{t("OYUNCU KARTIN", "YOUR PLAYER CARD")}</p><h1 className="text-4xl font-black">{t("PROFİLİM", "MY PROFILE")}</h1><p className="text-sm text-zinc-400 mt-2">{t("Gelişimini takip et, ödüllerini topla ve tarzını göster.", "Track your progress, collect rewards, and show your style.")}</p></div><div className="flex flex-wrap gap-3"><Link to="/ecosystem/room" className="profile-quick-link">{t("Kişisel odam ↗", "My room ↗")}</Link><Link to="/menu#achievement-showcase" className="profile-quick-link">{t("Başarı vitrinim ↗", "My achievements ↗")}</Link></div></header>
    {(error || actionError) && <p role="alert" className={neonError}>{actionError || error} {error && <button onClick={() => void refresh()}>{t("Tekrar dene", "Try again")}</button>}</p>}
    {message && <p role="status" className="text-neonGreen">{message}</p>}
    {busy && <p role="status" className="profile-feedback">{pendingLabel}</p>}
    {levelUp && <p role="status" className="text-neonYellow font-black">{t("Tebrikler! Seviye", "Congratulations! You reached level")} {levelUp} {t("oldun.", ".")}</p>}
    {loading && <p role="status">{t("Profil yükleniyor…", "Loading profile…")}</p>}
    {data && <><nav aria-label={t("Profil bölümleri", "Profile sections")} className="profile-nav"><a href="#profile-card">{t("Oyuncu kartı", "Player card")}</a><a href="#rewards">{t("Ödüller", "Rewards")}{availableRewards > 0 && <span>{availableRewards}</span>}</a><a href="#achievements">{t("Başarımlar", "Achievements")}</a><a href="#profile-inventory">{t("Envanter", "Inventory")}</a><a href="#profile-history">{t("Geçmiş", "History")}</a></nav>
    <section id="profile-card" aria-label={t("Oyuncu kartı", "Player card")} className="profile-card bg-cardPop rounded-3xl p-6 border-4 border-black shadow-[6px_6px_0_#000] space-y-5">
      <div className="flex flex-wrap items-center gap-5"><UserAvatar username={data.profile.username} avatarUrl={data.profile.avatar_url} equippedFrame={data.profile.equipped_frame} equippedTitle={localizeCatalogText(data.profile.equipped_title)} size="xl" showTitle={false} /><div><h2 className="text-2xl font-black">{data.profile.username}</h2><p className="text-neonPink font-bold">{localizeCatalogText(data.profile.equipped_title)}</p><p className="text-neonCyan">Level {data.profile.level} · {localizeCatalogText(data.level_info.level_name)}</p></div></div>
      <LevelProgress xp={data.profile.xp} floor={data.level_info.xp_required} next={data.next_level?.xp_required ?? null} />
      <div className="profile-stats"><div><strong>{data.profile.total_games.toLocaleString(getLocale())}</strong><span>{t("Oynanan oyun", "Games played")}</span></div><div><strong>{data.profile.total_wins.toLocaleString(getLocale())}</strong><span>{t("Galibiyet", "Wins")}</span></div><div><strong>{data.profile.total_games ? `%${Math.round(data.profile.total_wins / data.profile.total_games * 100)}` : '—'}</strong><span>{t("Kazanma oranı", "Win rate")}</span></div><div><strong>{unlockedCount}/{data.achievements.length}</strong><span>{t("Açılan başarım", "Achievements unlocked")}</span></div></div>
      <div className="profile-wallet"><span className="text-neonYellow">{data.profile.coins} COIN</span><span className="text-neonCyan">{data.profile.gems} GEM</span><Link to="/store">{t("Mağazaya git →", "Go to store →")}</Link></div>
      {data.profile.premium_until && <p className="text-xs text-neonYellow">{t("Premium bitişi:", "Premium expires:")} {new Date(data.profile.premium_until).toLocaleDateString(getLocale())}</p>}
      <div className="profile-edit"><div><h3 className="font-black">{t("Profilini kişiselleştir", "Personalize your profile")}</h3><p className="text-sm text-zinc-400 mt-1">{t("Oyunda görünecek adını ve avatarını düzenle.", "Edit the name and avatar shown in the game.")}</p></div>
      <form onSubmit={saveName} className="space-y-3"><label className="block text-sm font-bold">{t("Kullanıcı adı", "Username")}<input className={`${neonInput} mt-2`} name="username" value={editedName} onChange={event => setNameDraft(event.target.value)} disabled={busy} aria-describedby="username-help" aria-invalid={nameChanged && !validName} autoComplete="username" pattern="[a-zA-Z0-9_]{2,24}" minLength={2} maxLength={24} required /></label><p id="username-help" className="text-xs text-zinc-400">{t("2–24 karakter. İngilizce harf, rakam ve alt çizgi (_) kullanabilirsin.", "2–24 characters. Use English letters, numbers, and underscores (_).")}</p><div className="flex flex-wrap items-center gap-3"><button className={neonButton} disabled={busy || !nameChanged || !validName}>{t("KAYDET", "SAVE")}</button>{nameChanged && <button type="button" disabled={busy} onClick={() => setNameDraft(null)} className="profile-quiet-button">{t("Vazgeç", "Cancel")}</button>}<span className="text-xs text-zinc-400">{nameChanged ? t("Henüz kaydedilmedi", "Not saved yet") : t("Kullanıcı adın güncel", "Your username is up to date")}</span></div></form>
      <label className="block text-sm text-neonCyan">{t("Avatar değiştir", "Change avatar")}<input onChange={avatar} disabled={busy} type="file" accept="image/jpeg,image/png,image/webp,image/gif" aria-describedby="avatar-help" className="block mt-2 max-w-full text-xs text-zinc-300" /></label><p id="avatar-help" className="text-xs text-zinc-400">{t("JPEG, PNG, WebP veya GIF · En fazla 2 MB, 8192 piksel kenar ve 16 milyon piksel. Seçtiğin görsel otomatik yüklenir.", "JPEG, PNG, WebP or GIF · Up to 2 MB, 8192 pixels per side and 16 million pixels. Your image uploads automatically.")}</p></div>
    </section>
    <section id="rewards" className="space-y-4"><div className="profile-section-heading"><div><h2 className="text-xl font-black">{t("SEVİYE ÖDÜLLERİ", "LEVEL REWARDS")}</h2><p className="text-sm text-zinc-400 mt-1">{availableRewards ? t("{count} ödülün alınmaya hazır.", "{count} rewards ready to claim.", {count: availableRewards}) : t("Seviye yolculuğunda kazandığın ödüller burada.", "Your level rewards appear here.")}</p></div></div><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">{data.rewards.map(item => {
      const type = item.receipt?.type ?? item.reward.reward_type;
      const value = item.receipt?.value ?? item.reward.reward_value;
      return <article key={item.reward_id} className="bg-cardPop rounded-2xl border-2 border-black p-5 space-y-3"><span className="text-xs font-black text-neonCyan">LEVEL {item.reward.level_number} · {type.toLocaleUpperCase(getLocale())}</span><h3 className="font-black text-lg">{rewardLabel(type, value)}</h3><p className="text-xs text-zinc-300">{localizeCatalogText(item.receipt?.description ?? item.reward.description)}</p><button onClick={() => void action(() => claimReward(item.reward_id), t("Ödül hesabına eklendi.", "Reward added to your account."))} disabled={busy || item.claimed || !item.reward.is_active} className="w-full rounded-xl py-2 bg-neonGreen text-black text-xs font-black disabled:bg-black disabled:text-zinc-400">{item.claimed ? t("ALINDI ✓", "CLAIMED ✓") : item.reward.is_active ? t("ÖDÜLÜ AL", "CLAIM REWARD") : t("ŞU AN KAPALI", "LOCKED")}</button></article>;
    })}</div>{!data.rewards.length && <div className="profile-empty"><h3>{t("İlk ödülüne doğru", "Towards your first reward")}</h3><p>{t("Oyun oynayıp seviye atladıkça kazanabileceğin ödüller burada görünecek.", "Rewards you can earn by playing and leveling up will appear here.")}</p><Link to="/menu">{t("Oyunlara dön →", "Back to games →")}</Link></div>}</section>
    <section id="achievements" className="space-y-4"><div className="profile-section-heading"><h2 className="text-xl font-black">{t("ROZETLER VE BAŞARIMLAR", "BADGES AND ACHIEVEMENTS")}</h2><Link to="/menu#achievement-showcase">{t("Vitrini aç →", "Open showcase →")}</Link></div><div className="flex flex-wrap gap-3">{data.rewards.filter(r => r.claimed && ['badge','title'].includes(r.receipt?.type ?? '')).map(r => <span key={r.reward_id} title={localizeCatalogText(r.receipt?.description)} className="bg-neonPink/10 text-neonPink border border-neonPink rounded-xl px-4 py-3 text-sm font-black">{r.receipt && rewardLabel(r.receipt.type, r.receipt.value)}</span>)}</div><AchievementGrid achievements={data.achievements} stats={data.profile} /></section>
    <section id="profile-inventory" className="space-y-4"><div className="profile-section-heading"><div><h2 className="text-xl font-black">{t("ENVANTER", "INVENTORY")}</h2><p className="text-sm text-zinc-400 mt-1">{t("Çerçeve ve unvanlarınla oyuncu kartını kişiselleştir.", "Personalize your player card with frames and titles.")}</p></div><Link to="/store">{t("Mağaza →", "Store →")}</Link></div><div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{data.inventory.map(item => <article key={item.item_id} className={`profile-inventory-item ${item.is_equipped ? 'is-equipped' : ''}`}><div><p className="font-black">{localizeCatalogText(item.store_items.name)}</p><p className="text-xs text-zinc-400">{item.store_items.type === 'frame' ? t("Çerçeve", "Frame") : t("Unvan", "Title")}{item.is_equipped ? t(" · Kullanımda", " · Equipped") : ''}</p></div><button disabled={busy} aria-label={`${localizeCatalogText(item.store_items.name)} ${item.is_equipped ? t("çıkar", "remove") : t("tak", "equip")}`} onClick={() => void action(() => equip(item.item_id, item.is_equipped), item.is_equipped ? t("Eşya çıkarıldı.", "Item unequipped.") : t("Eşya takıldı.", "Item equipped."))} className="text-neonCyan text-sm font-black disabled:opacity-50">{item.is_equipped ? t("ÇIKAR", "UNEQUIP") : t("TAK", "EQUIP")}</button></article>)}</div>{!data.inventory.length && <div className="profile-empty"><h3>{t("Tarzını oluşturmaya başla", "Start creating your style")}</h3><p>{t("Henüz bir çerçeve veya unvanın yok. Sahip olduğun eşyaları buradan takıp çıkarabilirsin.", "You do not have any frames or titles yet. Equip and remove your items here.")}</p><Link to="/store">{t("Mağazayı keşfet →", "Explore store →")}</Link></div>}</section>
    {!!data.tournament_awards?.length&&<section className="rounded-3xl border border-neonYellow bg-cardPop p-5 space-y-4"><h2 className="text-xl font-black text-neonYellow">{t("TURNUVA KUPALARIM", "MY TOURNAMENT TROPHIES")}</h2><div className="flex flex-wrap gap-3">{data.tournament_awards.map(award=><Link key={award.tournament_id} to={'/tournaments/'+award.tournament_id} className="rounded-xl bg-black p-4 text-neonCyan">🏆 #{award.rank} · {award.title||t("Turnuva derecesi", "Tournament placement")}</Link>)}</div></section>}
    <section id="profile-history" className="space-y-4"><Link className="block text-neonCyan font-black" to="/arena?tab=growth">{t("30 günlük kategori gelişimim →", "My 30-day category progress →")}</Link><MatchHistory matches={data.history ?? []} /></section>
    </>}
    <button disabled={busy} onClick={() => void action(async () => { await signOut(); navigate('/', { replace: true }); }, '', false)} className="rounded-xl border-2 border-neonPink px-6 py-3 text-neonPink font-black">{t("ÇIKIŞ YAP", "SIGN OUT")}</button>
  </main></NeonLayout>;
}
