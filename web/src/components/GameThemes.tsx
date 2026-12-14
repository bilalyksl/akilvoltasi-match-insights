import { getLocale } from '../lib/i18n';
import { localizeCatalogText } from '../lib/catalogLocale';
import { t, useLanguage } from '../lib/i18n';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from './AuthBootstrap';
import { supabase } from '../lib/supabaseClient';
import { errorMessage } from '../services/progressionService';
import './game-themes.css';

type Theme = 'default' | 'aurora' | 'midnight' | 'paper' | 'atlas' | 'ember' | 'lagoon' | 'sakura' | 'circuit' | 'mosaic';
type Presentation = { theme: Theme; server_now: string; expires_at: string | null };
type Offer = { id: string; name: string; kind: 'plus' | 'theme'; description: string; gold_price: number | null; enabled: boolean; revision: number; owned?: boolean };
type Receipt = { id: string; request_id: string; offer: Offer; gold_paid: number; starts_at: string | null; ends_at: string | null; created_at: string; revoked_at: string | null; source: string };
type Catalog = { products: Offer[]; active_plus?: boolean; plus_until?: string; coins?: number; selected?: string; history?: Receipt[] };
const ThemeContext = createContext<Theme>('default');
const allowed = (theme: string): Theme => ['aurora', 'midnight', 'paper', 'atlas', 'ember', 'lagoon', 'sakura', 'circuit', 'mosaic'].includes(theme) ? theme as Theme : 'default';

export function GameThemeProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [state, setState] = useState<{ uid: string; presentation: Presentation; received: number } | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    let alive = true, generation = 0;
    setState(null);
    const load = async () => {
      const version = ++generation;
      if (!user || user.is_anonymous) return;
      const result = await supabase.rpc('game_theme_presentation');
      if (alive && version === generation) { setTimedOut(false); setState(result.error || !result.data || typeof result.data.theme !== 'string' ? null : { uid: user.id, presentation: result.data, received: Date.now() }); }
    };
    void load();
    const interval = setInterval(() => { if (!document.hidden) void load(); }, 30000);
    const change = () => void load();
    window.addEventListener('game-theme-change', change); window.addEventListener('focus', change);
    return () => { alive = false; clearInterval(interval); window.removeEventListener('game-theme-change', change); window.removeEventListener('focus', change); };
  }, [user?.id]);
  const current = state?.uid === user?.id ? state : null;
  const deadline = current?.presentation.expires_at ? current.received + Date.parse(current.presentation.expires_at) - Date.parse(current.presentation.server_now) : Infinity;
  const expired = timedOut || Date.now() >= deadline;
  useEffect(() => {
    if (!Number.isFinite(deadline)) return;
    const timer = setTimeout(() => { if (Date.now() >= deadline) setTimedOut(true); window.dispatchEvent(new Event('game-theme-change')); }, Math.min(2147483647, Math.max(0, deadline - Date.now())));
    return () => clearTimeout(timer);
  }, [deadline]);
  return <ThemeContext.Provider value={current && !expired ? allowed(current.presentation.theme) : 'default'}>{children}</ThemeContext.Provider>;
}

function Ornament({ theme }: { theme: Theme }) {
  return <svg className="game-theme-ornament" viewBox="0 0 1200 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    {theme === 'aurora' && <g fill="none" stroke="currentColor"><path d="M-90 280C210-70 420 350 710 100S1120 30 1310 180" strokeWidth="90" opacity=".09"/><path d="M-90 290C220-80 460 340 740 120S1100 70 1320 180" strokeWidth="2" opacity=".4"/><path d="M-70 770C300 430 370 1030 890 660S1240 790 1330 730" strokeWidth="65" opacity=".09"/></g>}
    {theme === 'midnight' && <g fill="currentColor" stroke="currentColor"><path d="M60 120L180 80L280 190L470 70M900 760L1010 630L1110 700L1170 520M80 700L240 780L380 660" fill="none" strokeWidth="1" opacity=".2"/>{[[60,120],[180,80],[280,190],[470,70],[900,760],[1010,630],[1110,700],[1170,520],[80,700],[240,780],[380,660],[830,170],[660,780],[1030,70]].map(([cx,cy]) => <circle key={`${cx}:${cy}`} cx={cx} cy={cy} r="3" opacity=".6"/>)}</g>}
    {theme === 'paper' && <g fill="none" stroke="currentColor" opacity=".23"><path d="M45 0V900M65 0V900M1135 0V900M1155 0V900"/><path d="M0 80H1200M0 820H1200" strokeDasharray="3 7"/><path d="M920 110q45-65 90 0q-45 65-90 0zM980 115v150m-55-20q45-55 55-65q50 10 75 40" strokeWidth="2"/><path d="M95 735h130m-130 12h95m-95 12h120"/></g>}
    {theme === 'atlas' && <g fill="none" stroke="currentColor" strokeWidth="2" opacity=".26">{[0,1,2,3,4,5].map(n => <path key={n} d={`M${-70+n*32} ${130+n*27}C${140+n*25} ${-60+n*30} ${340+n*28} ${370+n*30} ${540+n*25} ${160+n*32}S${920+n*20} ${70+n*30} ${1240+n*25} ${300+n*35}M${-120+n*35} ${650+n*28}Q${250+n*30} ${470+n*30} ${490+n*33} ${700+n*30}T${1230+n*30} ${780+n*30}`}/>)}<circle cx="930" cy="180" r="40"/><path d="M930 125v110m-55-55h110"/></g>}
    {theme === 'ember' && <g fill="none" stroke="currentColor">{[100,170,240,310].map(r => <circle key={r} cx="1120" cy="110" r={r} strokeWidth={r===170?18:2} opacity={r===170?.1:.3}/>)}<path d="M0 900L460 580M0 780L360 530M930 900L1200 670" strokeWidth="3" opacity=".25"/><path d="M135 750l12-45 12 45-12 45zM390 630l8-28 8 28-8 28z" fill="currentColor" stroke="none" opacity=".6"/></g>}
    {theme === 'lagoon' && <g fill="none" stroke="currentColor">{[0,1,2,3,4].map(n => <path key={n} d={`M-50 ${650+n*40}Q100 ${520+n*40} 250 ${650+n*40}T550 ${650+n*40}T850 ${650+n*40}T1250 ${650+n*40}`} strokeWidth={n===2?20:2} opacity={n===2?.1:.3}/>)}<circle cx="1050" cy="150" r="55" strokeWidth="2" opacity=".3"/><circle cx="1050" cy="150" r="38" strokeDasharray="2 9" opacity=".4"/></g>}
    {theme === 'sakura' && <g fill="none" stroke="currentColor" opacity=".35"><path d="M1200 0Q1040 140 1120 330m-32-185q-100-30-150 30m165 95q75-30 100-5M0 900Q160 720 90 540m35 200q80 15 130-65" strokeWidth="3"/>{[[1060,130],[951,178],[1130,285],[130,720],[245,680],[820,75]].map(([x,y]) => <g key={`${x}:${y}`} transform={`translate(${x} ${y})`}>{[0,72,144,216,288].map(a => <ellipse key={a} cy="-11" rx="7" ry="13" transform={`rotate(${a})`} fill="currentColor" stroke="none"/>)}<circle r="3" fill="#ffe6ac" stroke="none"/></g>)}</g>}
    {theme === 'circuit' && <g fill="none" stroke="currentColor" strokeWidth="2" opacity=".32"><path d="M0 140h180v100h160v-70h160M1200 660h-180V510H890v-75H760M0 730h200v-90h170v140h180M1200 110h-160v90H940v-70H830"/>{[[500,170],[760,435],[550,780],[830,130]].map(([cx,cy]) => <g key={`${cx}:${cy}`}><circle cx={cx} cy={cy} r="9"/><circle cx={cx} cy={cy} r="3" fill="currentColor"/></g>)}<path d="M100 100h40v40h-40zM980 770h55v55h-55z" strokeDasharray="4 5"/></g>}
    {theme === 'mosaic' && <g fill="none" stroke="currentColor" strokeWidth="2" opacity=".26">{[[60,70],[160,70],[60,170],[1060,660],[960,760],[1060,760]].map(([x,y],n) => <g key={`${x}:${y}`} transform={`translate(${x} ${y})`}><path d="M0 45L45 0l45 45-45 45z" fill={n%2?'currentColor':'none'} fillOpacity=".2"/><path d="M0 0h90v90H0zM0 45h90M45 0v90"/></g>)}<path d="M0 840h530M670 60h530" strokeDasharray="3 12"/></g>}
  </svg>;
}

export function GameThemeSurface({ children, className = '', context }: { children: React.ReactNode; className?: string; context: 'lobby' | 'question' }) {
  const theme = useContext(ThemeContext);
  return <div className={`game-theme-surface ${className}`} data-game-theme={theme} data-game-context={context}>{theme !== 'default' && <Ornament theme={theme}/>}<div className="game-theme-content">{children}</div></div>;
}

export function ThemeMiniature({ theme, context }: { theme: string; context: 'lobby' | 'question' }) {
  useLanguage();
  return <div className="theme-miniature" data-game-theme={allowed(theme)}><Ornament theme={allowed(theme)}/><div className="theme-miniature__content"><span>{context === 'lobby' ? t("OYUN ÖNCESİ · LOBİ", "PRE-GAME · LOBBY") : t("KLASİK · SORU 3 / 10", "CLASSIC · QUESTION 3 / 10")}</span>{context === 'lobby' ? <><strong>{t("Ekibin toplanıyor", "Your group is gathering")}</strong><div className="theme-mini-seats">{['AV','EK','Mİ'].map(s => <span key={s}>{s}<small>{t("HAZIR", "READY")}</small></span>)}</div><p>{t("Bir sonraki hamleni düşün.", "Plan your next move.")}</p></> : <><strong>{t("Güneş sisteminin en büyük gezegeni?", "The largest planet in the solar system?")}</strong><div className="theme-mini-answers"><span>{t("A · Jüpiter", "A · Jupiter")}</span><span>B · Mars</span></div><p>{t("Önizleme · Oyun kuralları aynı", "Preview · Same game rules")}</p></>}</div></div>;
}

export function GameThemeShop({ admin = false }: { admin?: boolean }) {
  useLanguage();
  const { user } = useAuth();
  const [data, setData] = useState<Catalog | null>(null), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false), [preview, setPreview] = useState<string | null>(null);
  const [pending, setPending] = useState<{ offer: Offer; request: string; attempted?: boolean } | null>(null);
  const lock = useRef(false), version = useRef(0), dialog = useRef<HTMLDialogElement>(null);
  async function load(clearError = true) {
    const generation = ++version.current;
    const result = await supabase.rpc(admin ? 'admin_game_theme_catalog' : 'game_theme_catalog');
    if (generation !== version.current) return;
    if (result.error) setError(errorMessage(result.error)); else { setData(result.data); if (clearError) setError(''); return result.data as Catalog; }
  }
  useEffect(() => { setData(null); setPending(null); void load(); const refresh = () => void load(); window.addEventListener('focus', refresh); const interval = setInterval(refresh, 15000); return () => { version.current++; window.removeEventListener('focus', refresh); clearInterval(interval); }; }, [admin, user?.id]);
  useEffect(() => { if (pending) { dialog.current?.showModal(); dialog.current?.querySelector<HTMLButtonElement>('[data-cancel]')?.focus(); } else dialog.current?.close(); }, [pending]);
  async function act(name: string, args: Record<string, unknown>, message: string) {
    if (lock.current) return; lock.current = true; setBusy(true); setError(''); setNotice('');
    try { if (name === 'purchase_game_cosmetic') setPending(current => current ? { ...current, attempted: true } : current); const result = await supabase.rpc(name, args); if (result.error) throw result.error; setNotice(message); setPending(null); window.dispatchEvent(new Event('game-theme-change')); await load(); }
    catch (e) { setError(errorMessage(e)); const latest = await load(false); if (name === 'purchase_game_cosmetic' && latest?.history?.some(r => r.request_id === args.p_request_id && r.offer.id === args.p_id)) { setError(''); setNotice(message); setPending(null); window.dispatchEvent(new Event('game-theme-change')); } }
    finally { lock.current = false; setBusy(false); }
  }
  const stale = pending && data?.products.find(p => p.id === pending.offer.id)?.revision !== pending.offer.revision;
  return <section className="game-theme-shop" aria-label={admin ? t("Altınla Plus ve oyun teması yönetimi", "Gold-based Plus and game theme management") : t("Oyun temaları ve Plus", "Game themes and Plus")}>
    <div className="theme-heading"><div><p>{t("EKRANINA KENDİ İMZANI BIRAK", "MAKE YOUR SCREEN YOUR OWN")}</p><h2>{admin ? t("Altınla Plus ve oyun temaları", "Plus and game themes for Gold") : t("Oyun temaları", "Game themes")}</h2></div>{!admin && data && <strong>{data.coins?.toLocaleString(getLocale())} {t("ALTIN", "GOLD")}</strong>}</div>
    <p>{t("Yalnızca senin lobi ve soru ekranını değiştirir. Klasik, Zamana Karşı, Ben Bilirim ve Risk Zinciri için geçerlidir. Herkes ücretsiz önizleyebilir; tema satın almak ve kullanmak için etkin Plus gerekir.", "Changes only your lobby and question screens. Available in Classic, Speedrun, Word Arena, and Risk Chain. Free previews for everyone; active Plus is required to buy and use themes.")}</p>
    {error && <p role="alert">{error} <button onClick={() => void load()}>{t("Yeniden yükle", "Reload")}</button></p>}{notice && <p role="status">{notice}</p>}{!data && !error && <p role="status">{t("Temalar yükleniyor…", "Loading themes…")}</p>}
    {!admin && data && <div className="theme-access"><strong>{data.active_plus ? t("Plus etkin", "Plus active") : t("Plus erişimin etkin değil", "Your Plus access is not active")}</strong>{data.plus_until && <span> {t("Erişim kuyruğu sonu:", "Access queue ends:")} {new Date(data.plus_until).toLocaleString(getLocale())}</span>}<p>{t("Plus sona erdiğinde standart görünüm kullanılır. Satın aldığın temalar envanterinde kalır.", "The default appearance returns when Plus expires. Purchased themes stay in your inventory.")}</p><button disabled={busy || data.selected === 'default'} onClick={() => void act('equip_game_theme', { p_id: 'default' }, t("Standart görünüm seçildi.", "Default appearance selected."))}>{t("Standart görünümü kullan", "Use default appearance")}</button></div>}
    <div className="theme-catalog">{data?.products.map(offer => <article key={offer.id} className={`theme-product ${offer.kind === 'plus' ? 'theme-product--plus' : ''}`}>
      {offer.kind === 'theme' ? <ThemeMiniature theme={offer.id} context="lobby"/> : <div className="theme-plus-mark" aria-hidden="true">AV<span>PLUS</span></div>}
      <div className="theme-product__body"><p className="theme-eyebrow">{offer.kind === 'plus' ? t("30 GÜN · OTOMATİK YENİLEME YOK", "30 DAYS · NO AUTO-RENEWAL") : t("LOBİ + SORU EKRANI", "LOBBY + QUESTION SCREEN")}</p><h3>{localizeCatalogText(offer.name)}</h3><p>{localizeCatalogText(offer.description)}</p><strong>{offer.gold_price === null ? t("Altın fiyatı henüz belirlenmedi", "Gold price not yet set") : t("{price} ALTIN", "{price} GOLD", {price: offer.gold_price.toLocaleString(getLocale())})}</strong>
      {offer.kind === 'theme' && <button onClick={() => setPreview(offer.id)}>{t("Ücretsiz önizle ·", "Free preview ·")} {localizeCatalogText(offer.name)}</button>}
      {admin ? <form onSubmit={event => { event.preventDefault(); const form = new FormData(event.currentTarget); void act('admin_save_game_offer', { p_id: offer.id, p_price: form.get('price') ? Number(form.get('price')) : null, p_enabled: form.get('enabled') === 'on' }, t("Altın satış ayarları kaydedildi.", "Gold sale settings saved.")); }}><label>{t("Altın fiyatı", "Gold price")}<input name="price" type="number" min="1" max="100000000" step="1" defaultValue={offer.gold_price ?? ''}/></label><label><input type="checkbox" name="enabled" defaultChecked={offer.enabled}/>{t("Altınla satışı aç", "Enable Gold purchases")}</label><button disabled={busy}>{t("Altın ayarlarını kaydet ·", "Save Gold settings ·")} {localizeCatalogText(offer.name)}</button></form> : <>
      {offer.kind === 'theme' && !data?.active_plus ? <p className="theme-lock">{offer.owned ? t("Envanterinde · Kullanmak için Plus gerekli", "Owned · Plus required to use") : t("Satın almak için Plus gerekli", "Plus required to purchase")} <Link to="/products">{t("Plus erişimini incele →", "View Plus access →")}</Link></p> : offer.owned ? <button disabled={busy || data?.selected === offer.id} onClick={() => void act('equip_game_theme', { p_id: offer.id }, t("{name} seçildi.", "{name} selected.", {name: localizeCatalogText(offer.name)}))}>{data?.selected === offer.id ? t("Kullanımda", "Equipped") : t("Temayı kullan", "Use theme")}</button> : offer.enabled && offer.gold_price !== null ? <button disabled={busy || (data?.coins ?? 0) < offer.gold_price} onClick={() => setPending({ offer: { ...offer }, request: crypto.randomUUID() })}>{(data?.coins ?? 0) < offer.gold_price ? t("Yeterli altının yok", "Not enough Gold") : t("Altınla satın alma özeti", "Gold purchase summary")}</button> : <p>{t("Hazırlanıyor · Altınla satış kapalı", "Preparing · Gold purchases disabled")}</p>}
      </> }</div></article>)}</div>
    {preview && <section className="theme-preview" aria-label={t("Tema önizlemesi", "Theme preview")}><h3>{localizeCatalogText(data?.products.find(p => p.id === preview)?.name)} {t("· Ücretsiz önizleme", "· Free preview")}</h3><div className="theme-preview__grid"><ThemeMiniature theme={preview} context="lobby"/><ThemeMiniature theme={preview} context="question"/></div><p>{t("Gösterim örneği. Önizleme, satın alma veya tema seçimi yapmaz.", "Display example. Previewing does not purchase or select a theme.")}</p><button onClick={() => setPreview(null)}>{t("Önizlemeyi kapat", "Close preview")}</button></section>}
    {!admin && !!data?.history?.length && <details className="theme-history"><summary>{t("Altın harcamalarım ve erişimlerim", "My Gold purchases and access")}</summary>{data.history.map(r => <p key={r.id}><strong>{localizeCatalogText(r.offer.name)}</strong> · {r.gold_paid} {t("altın ·", "Gold ·")} {new Date(r.created_at).toLocaleString(getLocale())}{r.ends_at && t(" · Erişim: {start} — {end}", " · Access: {start} — {end}", {start: new Date(r.starts_at!).toLocaleString(getLocale()), end: new Date(r.ends_at).toLocaleString(getLocale())})}{r.revoked_at && t(" · Erişim sonlandırıldı", " · Access ended")}</p>)}</details>}
    <dialog ref={dialog} className="theme-purchase-dialog" aria-labelledby="theme-purchase-heading" onCancel={event => { if (busy) event.preventDefault(); else setPending(null); }} onClose={() => { if (!busy) setPending(null); }}><h2 id="theme-purchase-heading">{t("Altınla satın alma özeti", "Gold purchase summary")}</h2>{pending && <><h3>{localizeCatalogText(pending.offer.name)}</h3><p>{pending.offer.gold_price} {t("altın · Bakiyen:", "Gold · Your balance:")} {data?.coins} {t("altın", "Gold")}</p><p>{pending.offer.kind === 'plus' ? t("30 gün Plus erişimi; varsa erişim kuyruğunun sonuna eklenir. Otomatik yenileme yok.", "30 days of Plus, appended to any existing access queue. No auto-renewal.") : t("Kalıcı tema sahipliği. Kullanmak için etkin Plus gerekir.", "Permanent theme ownership. Active Plus required to use it.")}</p><p>{t("Onayladığında altın bakiyenden düşülür.", "Gold is deducted from your balance when you confirm.")}</p>{stale && <p role="alert">{t("Ürün bilgileri değişti. Güncel üründen yeni özet aç.", "Product details changed. Open a new summary from the updated product.")}</p>}{error && <p role="alert">{error}</p>}<button disabled={busy || (!pending.attempted && (!!stale || (data?.coins ?? 0) < (pending.offer.gold_price ?? Infinity)))} onClick={() => void act('purchase_game_cosmetic', { p_id: pending.offer.id, p_request_id: pending.request, p_price: pending.offer.gold_price, p_revision: pending.offer.revision }, t("{name} teslim edildi.", "{name} delivered.", {name: localizeCatalogText(pending.offer.name)}))}>{busy ? t("İşleniyor…", "Processing…") : pending.attempted ? t("Aynı satın alma isteğini tekrar kontrol et", "Recheck this purchase request") : t("{price} altın öde ve satın al", "Pay {price} Gold and buy", {price: pending.offer.gold_price})}</button><button data-cancel disabled={busy} onClick={() => setPending(null)}>{t("Vazgeç", "Cancel")}</button></>}</dialog>
  </section>;
}
