import { localizeCatalogText } from '../lib/catalogLocale';
import { t, useLanguage, getLocale } from '../lib/i18n';
import { GameThemeShop } from '../components/GameThemes';
import { useProductVisit } from '../hooks/useProductVisit';
import CurrencyPackages from '../components/CurrencyPackages';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../components/AuthBootstrap';
import { getDisplayName } from '../services/authService';
import './PlayerExperience.css';
import './store-conversion.css';
import { SabotageShop } from '../components/Sabotage';
import NeonLayout from '../components/NeonLayout';
import UserAvatar from '../components/UserAvatar';
import { supabase } from '../lib/supabaseClient';
import { errorMessage } from '../services/progressionService';
import type { StoreSummary, StoreItem } from '../types/engagement';

function sameOffer(snapshot: StoreItem, current: StoreItem | undefined) {
  return Boolean(current && snapshot.price === current.price && snapshot.currency === current.currency && snapshot.min_level === current.min_level && snapshot.name === current.name && snapshot.type === current.type && snapshot.asset_value === current.asset_value);
}

export default function Store() {
  useLanguage();
  useProductVisit('shop');
  const { user } = useAuth();
  const [previewFrame, setPreviewFrame] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState<string | null>(null);
  const [goalId, setGoalId] = useState<string | null>(null);
  const [pending, setPending] = useState<StoreItem | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<StoreSummary | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const tab = ['title', 'frame', 'sabotage', 'currency', 'themes'].includes(requestedTab ?? '') ? requestedTab : 'title';
  const setTab = (value: string) => setSearchParams({ tab: value });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [purchaseNotice, setPurchaseNotice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [availability, setAvailability] = useState('all');
  const [currency, setCurrency] = useState('all');
  const lock = useRef(false);
  const pendingBalance = pending && data ? (pending.currency === 'coin' ? data.coins : data.gems) : 0;
  const offerChanged = Boolean(pending && data && !sameOffer(pending, data.items.find(item => item.id === pending.id)));
  const purchaseBlocked = !pending || !data ? '' : offerChanged ? t("Ürün bilgileri değişti veya ürün kaldırıldı. Bu özeti kapatıp güncel üründen yeniden satın alma özeti aç.", "The product changed or was removed. Close this summary and open a new one from the current product.") : data.owned.includes(pending.id) ? t("Bu ürün zaten envanterinde.", "You already own this product.") : data.level < pending.min_level ? t("Bu ürün için seviyen henüz yeterli değil.", "Your level is not high enough for this product yet.") : pendingBalance < pending.price ? t("Bakiyen değişti. Bu ürün için yeterli bakiyen bulunmuyor.", "Your balance changed. You do not have enough for this product.") : '';
  const categoryDescription = tab === 'themes' ? t("Lobi ve soru ekranları için kişisel temalar. Ücretsiz önizle; etkin Plus ile altınla satın al ve kullan.", "Personal themes for lobby and question screens. Preview for free; buy and use with gold while Plus is active.") : tab === 'sabotage' ? t("Rakibine beklenmedik bir an yaşat. Etkileri ücretsiz önizle; satın aldığın sabotajları maçta kullan.", "Surprise your opponents. Preview effects for free; use purchased sabotage items in matches.") : tab === 'currency' ? t("Altın ve Gem, mağazadaki ürünlerde kullanılan oyun içi bakiyendir. Buradaki paketler gerçek para ile satın alınır.", "Gold and Gems are in-game currencies used in the store. These packages are purchased with real money.") : tab === 'frame' ? t("Profil fotoğrafını kendi imzanla tamamla. Bir kez al, profilinden istediğin zaman tak.", "Add your signature to your profile picture. Buy once and equip anytime from your profile.") : t("Arenaya bir isimden fazlasıyla gir. Unvanını ücretsiz dene; beğendiğini kalıcı envanterine ekle.", "Enter the arena with more than a name. Preview titles for free and add your favorite to your permanent inventory.");
  const generation = useRef(0);
  const load = useCallback(async () => {
    const version = ++generation.current;
    try { const result = await supabase.rpc('get_store'); if (result.error) throw result.error; if (!result.data) throw new Error(t("Mağaza için üye girişi gerekli.", "Sign in as a member to use the store.")); if (version === generation.current) { setData(result.data as StoreSummary); setError(''); } }
    catch (err) { if (version === generation.current) setError(errorMessage(err)); }
  }, []);
  useEffect(() => { void load(); const focus = () => void load(); window.addEventListener('focus', focus); window.addEventListener('game-theme-change', focus); return () => { generation.current++; window.removeEventListener('focus', focus); window.removeEventListener('game-theme-change', focus); }; }, [load]);
  useEffect(() => {
    if (!data?.user_id) return;
    try { setGoalId(localStorage.getItem('arena:style-goal:v1:' + data.user_id)); } catch { setGoalId(null); }
  }, [data?.user_id]);
  useEffect(() => {
    if (pending && !dialog.current?.open) dialog.current?.showModal();
    if (!pending && dialog.current?.open) dialog.current.close();
  }, [pending]);
  function preview(item: StoreItem) {
    if (item.type === 'frame') setPreviewFrame(item.id); else setPreviewTitle(item.id);
    setTab(item.type);
    requestAnimationFrame(() => document.getElementById('style-studio')?.scrollIntoView({ block: 'center' }));
  }
  function saveGoal(id: string | null) {
    setGoalId(id); setPurchaseNotice(false);
    try {
      if (id) localStorage.setItem('arena:style-goal:v1:' + data?.user_id, id);
      else localStorage.removeItem('arena:style-goal:v1:' + data?.user_id);
      setNotice(id ? t("Tarz hedefin bu tarayıcıya kaydedildi.", "Your style goal was saved in this browser.") : t("Tarz hedefin kaldırıldı.", "Your style goal was removed."));
    } catch { setNotice(t("Hedef bu oturum için seçildi; tarayıcı kalıcı kayda izin vermiyor.", "Goal selected for this session; the browser does not allow persistent storage.")); }
  }
  async function purchase(item: StoreItem) {
    if (!data || lock.current || !sameOffer(item, data.items.find(current => current.id === item.id)) || data.owned.includes(item.id) || data.level < item.min_level || (item.currency === 'coin' ? data.coins : data.gems) < item.price) return;
    lock.current = true; setBusy(true); setError(''); setNotice('');
    try { const result = await supabase.rpc('purchase_item', { p_user_id: data.user_id, p_item_id: item.id }); if (result.error) throw result.error; setNotice(t("{name} envanterine eklendi.", "{name} was added to your inventory.", {name:localizeCatalogText(item.name)})); setPurchaseNotice(true); setPending(null); await load(); }
    catch (err) { setError(errorMessage(err)); }
    finally { lock.current = false; setBusy(false); }
  }
  const goal = data?.items.find(item => item.id === goalId);
  const frame = data?.items.find(item => item.id === previewFrame && item.type === 'frame');
  const title = data?.items.find(item => item.id === previewTitle && item.type === 'title');
  const categoryItems = data?.items.filter(item => item.type === tab) ?? [];
  const searchTerm = query.trim().toLocaleLowerCase(getLocale());
  const filtersActive = Boolean(query || availability !== 'all' || currency !== 'all');
  const items = categoryItems.filter(item => {
    const owned = data?.owned.includes(item.id);
    const affordable = data && !owned && data.level >= item.min_level && (item.currency === 'coin' ? data.coins : data.gems) >= item.price;
    const searchableName = `${localizeCatalogText(item.name)} ${item.type === 'title' ? localizeCatalogText(item.asset_value) : ''}`.toLocaleLowerCase(getLocale());
    return (!searchTerm || searchableName.includes(searchTerm))
      && (currency === 'all' || item.currency === currency)
      && (availability === 'all' || (availability === 'owned' && owned) || (availability === 'unowned' && !owned) || (availability === 'affordable' && affordable));
  });
  function resetFilters() {
    setQuery('');
    setAvailability('all');
    setCurrency('all');
  }
  return <NeonLayout><main className="store-experience flex-1 w-full max-w-5xl mx-auto p-4 md:p-8 space-y-6"><Link to="/menu" className="text-neonCyan text-sm">{t("← Ana menü", "← Main menu")}</Link><Link to="/arena?tab=collections" className="block text-neonPink font-black">{t("Koleksiyonlarım ve eksik parçalar →", "My collections and missing pieces →")}</Link>
    <div className="flex flex-wrap justify-between gap-4"><div><p className="text-xs font-black text-neonPink">{t("KENDİ OYUN TARZINI KUR", "CREATE YOUR OWN PLAY STYLE")}</p><Link to="/products" className="text-neonCyan underline">{t("Kozmetik setleri, Plus ve oda araçları →", "Cosmetic sets, Plus and room tools →")}</Link><h1 className="text-4xl font-black mt-2">{t("MAĞAZA", "STORE")}</h1></div>{data && <div className="rounded-2xl bg-black border-2 border-neonYellow p-4 font-black"><span className="text-neonYellow">{data.coins} {t("ALTIN", "GOLD")}</span> · <span className="text-neonCyan">{data.gems} {t("GEM", "GEMS")}</span><p className="text-xs text-zinc-400 mt-1">{t("Seviye", "Level")} {data.level}</p></div>}</div>
    <p className="text-sm text-zinc-300">{t("Sabotajla şaşırt, tarzınla hatırlan. Kozmetikler oyun gücünü değiştirmez. Günlük görev ve seviye ödülleriyle de bakiye kazanabilirsin.", "Surprise with sabotage and stand out with style. Cosmetics do not change game power. Earn currency through daily quests and level rewards too.")}</p>
    {data && goal && <section aria-label={t('Tarz hedefim','My style goal')} className="store-goal">
      <div className="store-goal__heading"><div><p className="text-neonCyan text-xs font-black">{t("SIRADAKİ TARZ HEDEFİN", "YOUR NEXT STYLE GOAL")}</p><h2 className="font-black mt-1">{localizeCatalogText(goal.name)}</h2></div><button onClick={() => saveGoal(null)} className="text-xs text-zinc-400">{t("Hedefi kaldır", "Remove goal")}</button></div>
      {data.owned.includes(goal.id) ? <p className="text-neonGreen">{t("Hedef tamam!", "Goal complete!")} <Link to="/profile" className="underline">{t("Profilinde tak →", "Equip on your profile →")}</Link></p> : <>
        <p className="text-sm">{t("Bedel:", "Cost:")} {goal.price} {goal.currency === 'coin' ? t("Altın", "Gold") : t("Gem", "Gems")} {t("· Bakiyen:", "· Your balance:")} {goal.currency === 'coin' ? data.coins : data.gems} {goal.currency === 'coin' ? t("Altın", "Gold") : t("Gem", "Gems")}</p>
        <progress aria-label={t('Tarz hedefi bakiyesi','Style goal balance')} className="w-full accent-neonCyan" value={Math.min(goal.price, goal.currency === 'coin' ? data.coins : data.gems)} max={Math.max(1, goal.price)} />
        <p className="text-sm">{Math.max(0, goal.price - (goal.currency === 'coin' ? data.coins : data.gems)) > 0 ? Math.max(0, goal.price - (goal.currency === 'coin' ? data.coins : data.gems)) + ' ' + (goal.currency === 'coin' ? t("Altın", "Gold") : t("Gem", "Gems")) + t(' daha gerekli',' more needed') : t("Bakiyen hazır.", "You have enough currency.")}{data.level < goal.min_level ? t(' · Seviye {level} gerekli',' · Level {level} required',{level:goal.min_level}) : ''}</p>
      </>}
      <div className="store-goal__actions"><button onClick={() => preview(goal)}>{t("Hedefimi üzerimde dene", "Try on my goal")}</button>{!data.owned.includes(goal.id) && <><button disabled={busy || data.level < goal.min_level || (goal.currency === 'coin' ? data.coins : data.gems) < goal.price} onClick={() => { setError(''); setPending(goal); }}>{t("Hedefin satın alma özetini aç", "Open goal purchase summary")}</button><Link to="/menu#daily-arena">{t("Günlük ödüllerime git →", "Go to daily rewards →")}</Link></>}</div>
    </section>}
    {data && goalId && !goal && <section aria-label={t('Tarz hedefim','My style goal')} className="store-goal"><p>{t("Kaydettiğin ürün artık mağazada bulunmuyor. Yeni bir tarz hedefi seçebilirsin.", "Your saved product is no longer in the store. Choose a new style goal.")}</p><button onClick={() => saveGoal(null)}>{t("Hedefi kaldır", "Remove goal")}</button></section>}
    <nav aria-label={t("Mağaza kategorileri", "Store categories")} className="store-paths">{([
      { id: 'sabotage', name: t('Sabotaj','Sabotage'), purpose: t("Oyunun gidişatını değiştir", "Change the course of the game"), icon: '↯' },
      { id: 'themes', name: t("Oyun temaları", "Game themes"), purpose: t("Lobi ve soru ekranını kişiselleştir", "Customize lobby and question screens"), icon: '✦' },
      { id: 'frame', name: t("Çerçeveler", "Frames"), purpose: t("Görünümünü tamamla", "Complete your look"), icon: '◈' },
      { id: 'title', name: t('Unvanlar','Titles'), purpose: t("İmzanı bırak", "Leave your signature"), icon: 'Aa' },
      { id: 'currency', name: t("Altın ve Gem", "Gold and Gems"), purpose: t('Bakiye paketlerini incele','Browse currency packages'), icon: '+' },
    ]).map(category => <button key={category.id} aria-label={category.name} aria-pressed={tab === category.id} onClick={() => setTab(category.id)}><span className="store-paths__icon" aria-hidden="true">{category.icon}</span><span><strong>{category.name}</strong><small>{category.purpose}</small></span></button>)}</nav>
    <p className="store-category-context" aria-live="polite">{categoryDescription}</p>
    {data && (tab === 'title' || tab === 'frame') && <section id="style-studio" aria-label={t("Tarz stüdyosu", "Style studio")} className="grid grid-cols-2 rounded-3xl overflow-hidden border-2 border-neonPink bg-cardPop">
      <div className="outfit-stage min-h-48 md:min-h-64 flex flex-col items-center justify-center gap-4 p-4 md:p-8 min-w-0">
        <span className="hidden md:block text-[10px] font-black tracking-[.25em] text-neonCyan">{t("CANLI ÖNİZLEME · SATIN ALMADAN DENE", "LIVE PREVIEW · TRY BEFORE YOU BUY")}</span>
        <UserAvatar username={getDisplayName(user)} avatarUrl={null} equippedFrame={frame?.asset_value ?? null} equippedTitle={title?.asset_value ?? null} size="xl" showTitle={true} />
        <p className="font-black text-xl">{getDisplayName(user)}</p>
        <span className="text-xs text-zinc-400">{localizeCatalogText(frame?.name) ?? t("Çerçeve seç", "Choose frame")} · {localizeCatalogText(title?.name) ?? t("Unvan seç", "Choose title")}</span>
      </div>
      <div className="p-4 md:p-8 flex flex-col justify-center gap-3 min-w-0"><span className="text-neonPink text-xs tracking-widest font-black">{t("İMZANI BIRAK", "LEAVE YOUR SIGNATURE")}</span><h2 className="font-black text-xl md:text-3xl">{t("Arenada seni", "In the arena,")}<br/>{t("tarzından tanısınlar.", "let your style speak.")}</h2><p className="md:hidden text-xs text-zinc-300">{t("Bir çerçeve ve unvan seç. Birlikte, ücretsiz dene.", "Choose a frame and title. Try them together for free.")}</p><p className="hidden md:block text-sm text-zinc-300">{t("Ürünlerde “Üzerimde dene”ye bas. Çerçeve ve unvanı birlikte gör; satın aldıktan sonra profilinden tak.", "Press “Try on” on a product. View the frame and title together, then equip them from your profile after purchasing.")}</p><p className="hidden md:block text-xs text-zinc-400">{t("Kozmetikler kalıcı envanterine eklenir. Önizleme ücretsizdir ve kuşandığın görünümü değiştirmez.", "Cosmetics enter your permanent inventory. Previewing is free and does not change your equipped look.")}</p>{(frame || title) && <button onClick={() => { setPreviewFrame(null); setPreviewTitle(null); }} className="text-neonCyan text-sm text-left">{t("Önizlemeyi sıfırla", "Reset preview")}</button>}</div>
    </section>}


    {error && <p role="alert" className="text-neonPink">{error} <button onClick={() => void load()}>{t("Tekrar dene", "Try again")}</button></p>}{notice && <p role="status" className="text-neonGreen">{notice} {purchaseNotice && <Link to="/profile" className="underline">{t("Şimdi tak →", "Equip now →")}</Link>}</p>}
    {!data && !error && <p role="status">{t("Mağaza yükleniyor…", "Loading store…")}</p>}
    {tab === 'sabotage' && <SabotageShop />}
    {tab === 'currency' && <CurrencyPackages />}
    {tab === 'themes' && <GameThemeShop />}
    {(tab === 'title' || tab === 'frame') && data && <section aria-label={t("Kozmetik ara ve filtrele", "Search and filter cosmetics")} className="rounded-2xl border border-white/15 bg-cardPop p-4 space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="block min-w-0 text-sm font-bold sm:col-span-2 lg:col-span-1">{t("Kozmetik ara", "Search cosmetics")} <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t("Ürün adı veya unvan…", "Product name or title…")} aria-controls="store-products" className="mt-2 block w-full min-h-11 rounded-xl border border-white/25 bg-black px-3 py-2 text-white placeholder:text-zinc-500 focus-visible:outline-2 focus-visible:outline-neonCyan" />
        </label>
        <label className="block min-w-0 text-sm font-bold">{t("Ürün durumu", "Product status")} <select value={availability} onChange={event => setAvailability(event.target.value)} aria-controls="store-products" className="mt-2 block w-full min-h-11 rounded-xl border border-white/25 bg-black px-3 py-2 text-white focus-visible:outline-2 focus-visible:outline-neonCyan">
            <option value="all">{t("Tüm ürünler", "All products")}</option><option value="affordable">{t("Şimdi alabileceklerim", "Affordable now")}</option><option value="unowned">{t("Henüz almadıklarım", "Not yet owned")}</option><option value="owned">{t("Envanterimdekiler", "In my inventory")}</option>
          </select>
        </label>
        <label className="block min-w-0 text-sm font-bold">{t("Para birimi", "Currency")} <select value={currency} onChange={event => setCurrency(event.target.value)} aria-controls="store-products" className="mt-2 block w-full min-h-11 rounded-xl border border-white/25 bg-black px-3 py-2 text-white focus-visible:outline-2 focus-visible:outline-neonCyan">
            <option value="all">{t("Altın ve Gem", "Gold and Gems")}</option><option value="coin">{t("Altın", "Gold")}</option><option value={t("gem", "gems")}>{t("Gem", "Gems")}</option>
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2"><p role="status" aria-atomic="true" className="text-sm text-zinc-300">{tab === 'title' ? t("Unvanlar", "Titles") : t("Çerçeveler", "Frames")}: {categoryItems.length} {t("üründen", "products, with")} {items.length} {t("tanesi gösteriliyor.", "shown.")}</p>{filtersActive && <button onClick={resetFilters} className="min-h-11 rounded-lg px-2 text-sm font-bold text-neonCyan focus-visible:outline-2 focus-visible:outline-neonCyan">{t("Filtreleri sıfırla", "Reset filters")}</button>}</div>
      {availability === 'affordable' && <p className="text-xs text-zinc-400">{t("Seviyene ve bakiyene uygun, henüz envanterinde olmayan ürünler.", "Products matching your level and balance that you do not own yet.")}</p>}
    </section>}
    {(tab === 'title' || tab === 'frame') && data && <div id="store-products" className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">{items.map(item => {
      const owned = data.owned.includes(item.id), locked = data.level < item.min_level, insufficient = (item.currency === 'coin' ? data.coins : data.gems) < item.price;
      return <article key={item.id} className="bg-cardPop border-4 border-black rounded-3xl p-5 space-y-4 shadow-[5px_5px_0_#000]"><div className="min-h-28 flex items-center justify-center bg-black rounded-2xl p-4">{item.type === 'frame' ? <UserAvatar username={t("Sen", "You")} avatarUrl={null} equippedFrame={item.asset_value} equippedTitle={null} size="lg" showTitle={false} /> : <span className="font-black text-neonPink text-center break-words">{localizeCatalogText(item.asset_value)}</span>}</div><h2 className="font-black">{localizeCatalogText(item.name)}</h2><button onClick={() => preview(item)} className="text-neonCyan text-xs font-black">{t("ÜZERİMDE DENE", "TRY ON")}</button><p className="text-sm text-neonYellow">{item.price} {item.currency === 'coin' ? t("Altın", "Gold") : t("Gem", "Gems")} <span className="text-zinc-400">{t("· Seviye", "· Level")} {item.min_level}</span></p><button disabled={busy || owned || locked || insufficient} onClick={() => { setError(''); setPending(item); }} className="w-full bg-neonCyan text-black font-black rounded-xl p-3 text-sm disabled:bg-black disabled:text-zinc-400">{owned ? t("ENVANTERİNDE ✓", "OWNED ✓") : locked ? t("SEVİYE {v0} GEREKLİ", "LEVEL {v0} REQUIRED", {v0: item.min_level}) : insufficient ? t("YETERSİZ BAKİYE", "INSUFFICIENT BALANCE") : t("SATIN AL", "BUY")}</button>{!owned && <button aria-pressed={goalId === item.id} onClick={() => saveGoal(item.id)} className="w-full text-xs text-neonYellow font-black">{goalId === item.id ? t("HEDEFİN OLARAK KAYDEDİLDİ ✓", "SAVED AS YOUR GOAL ✓") : t("HEDEFİM YAP", "SET AS MY GOAL")}</button>}{insufficient && !owned && <Link to="/menu#daily-arena" className="block text-center text-xs text-zinc-300 underline">{t("Görevlerle bakiye kazan →", "Earn currency through quests →")}</Link>}</article>;
    })}</div>}
    {(tab === 'title' || tab === 'frame') && data && !items.length && <div className="rounded-2xl border border-dashed border-white/25 p-6 text-center space-y-3"><h2 className="font-black">{categoryItems.length ? t("Aramana uygun ürün bulunamadı", "No products match your search") : t("Bu kategoride şu an ürün yok", "No products in this category right now")}</h2><p className="text-sm text-zinc-400">{categoryItems.length ? t("Arama kelimeni veya filtrelerini değiştirerek diğer kozmetikleri keşfet.", "Change your search or filters to discover other cosmetics.") : t("Yeni koleksiyonlar için tekrar uğra.", "Check back for new collections.")}</p>{categoryItems.length > 0 && filtersActive && <button onClick={resetFilters} className="min-h-11 rounded-xl bg-neonCyan px-5 py-3 text-sm font-black text-black">{t("Bu kategorideki tüm ürünleri göster", "Show all products in this category")}</button>}</div>}
    <Link to="/profile" className="block text-neonCyan font-black">{t("Envanterime git →", "Go to my inventory →")}</Link>
    <dialog ref={dialog} className="purchase-dialog" aria-labelledby="purchase-title" onCancel={event => { if (busy) event.preventDefault(); else setPending(null); }} onClose={() => setPending(null)}>
      {pending && data && <div className="space-y-5"><p className="text-xs text-neonCyan font-black">{t("ALIŞVERİŞ ÖZETİ", "PURCHASE SUMMARY")}</p><h2 id="purchase-title" className="font-black text-2xl">{localizeCatalogText(pending.name)}</h2><p className="text-zinc-300 text-sm">{t("Bu", "This")} {pending.type === 'frame' ? t("çerçeve", "frame") : 'unvan'} {t("kalıcı envanterine eklenecek. Profilinden istediğin zaman takabilirsin.", "will be added to your permanent inventory. Equip it anytime from your profile.")}</p><div className="rounded-xl bg-black p-4 space-y-2"><p>{t("Bedel:", "Cost:")} <strong className="text-neonYellow">{pending.price} {pending.currency === 'coin' ? t("Altın", "Gold") : t("Gem", "Gems")}</strong></p><p className="text-sm text-zinc-300">{purchaseBlocked ? t("Mevcut bakiye:", "Current balance:") : t("Alışveriş sonrası bakiye:", "Balance after purchase:")} {purchaseBlocked ? pendingBalance : pendingBalance - pending.price} {pending.currency === 'coin' ? t("Altın", "Gold") : t("Gem", "Gems")}</p></div><p className="text-xs text-zinc-400">{t("Oyun içi bakiyen kullanılır. Bu işlem gerçek para ödemesi değildir.", "Uses your in-game balance. This is not a real-money payment.")}</p>{purchaseBlocked && <p role="status" className="text-neonYellow text-sm">{purchaseBlocked}</p>}{error && <p role="alert" className="text-neonPink text-sm">{error}</p>}<div className="flex gap-3"><button autoFocus disabled={busy} className="rounded-xl border border-white/30 p-3 flex-1" onClick={() => setPending(null)}>{t("Vazgeç", "Cancel")}</button><button disabled={busy || Boolean(purchaseBlocked)} className="rounded-xl bg-neonGreen text-black font-black p-3 flex-1 disabled:opacity-50" onClick={() => void purchase(pending)}>{busy ? t("İşleniyor…", "Processing…") : t("Satın almayı onayla", "Confirm purchase")}</button></div></div>}
    </dialog>
  </main></NeonLayout>;
}
