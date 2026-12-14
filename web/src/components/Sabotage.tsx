import { localizeCatalogText } from '../lib/catalogLocale';
import { t, useLanguage } from '../lib/i18n';
import './sabotage-dock.css';
import { useCallback, useEffect, useState, useRef } from 'react';
import type { ReactNode } from 'react';
import GiftPackage from './GiftPackage';
import type { GiftPackageResult } from './GiftPackage';
import { useAuth } from './AuthBootstrap';
import SabotageEffect, { SabotageGlyph } from './SabotageEffect';
import { useArenaRpc } from '../hooks/useArenaRpc';
import { useSabotageReconciliation } from '../hooks/useLeaderboardRefresh';

interface Item { id: string; name: string; description: string; price_gold: number; quantity: number; icon_url: string | null; effect_type: 'splatter' | 'tint' | 'ink' | 'freeze' | 'blur' | 'score_drain' | 'gift_package'; score_loss?: number; package_score_amount?: number; opened_at?: string; actual_score_delta?: number; rolled_score_delta?: number; opened_score?: number; duration_ms: number; color: string }
interface Usage { id: string; attacker_id: string; victim_id: string; expires_at: string; effect: Item }
interface Match { server_time: string; items: Item[]; players: { user_id: string; name: string }[]; usage: Usage[] }
const button = 'bg-neonPink text-white rounded-xl px-4 py-2 font-black disabled:opacity-40';
export function SabotageShop() {
  useLanguage();
  const { user } = useAuth();
  const { data, error, busy, act } = useArenaRpc<{ coins: number; items: Item[] }>('get_sabotage_shop', {}, [`user_sabotage_inventory|user_id=eq.${user?.id ?? ''}`,`profiles|id=eq.${user?.id ?? ''}`]);
  const [preview,setPreview]=useState<Item|null>(null);
  const [quantities, setQuantities] = useState<Record<string,number>>({}), [notice, setNotice] = useState('');
  return <section className="space-y-5" aria-label={t("Sabotaj mağazası", "Sabotage store")}>{preview&&<SabotagePreview item={preview} onClose={()=>setPreview(null)}/>}<p className="text-neonYellow">{data?.coins ?? '…'} {t("altın · Her rakibe maç başına en fazla 2 sabotaj.", "Gold · Up to 2 sabotages per opponent per match.")}</p>{error && <p role="alert" className="text-neonPink">{error}</p>}{notice && <p role="status">{notice}</p>}{!data && !error && <p>{t("Ürünler yükleniyor…", "Loading products…")}</p>}<div className="grid md:grid-cols-3 gap-4">{data?.items.map(item => <article key={item.id} className="bg-cardPop border-2 border-neonPink rounded-3xl p-5 space-y-4"><div className="h-16 w-16 rounded-2xl bg-black/40 p-2">{item.icon_url ? <img src={item.icon_url} alt="" className="h-full w-full object-contain" /> : <SabotageGlyph kind={item.effect_type}/>}</div><h2 className="font-black text-xl" style={{color:item.color}}>{localizeCatalogText(item.name)}</h2><p>{localizeCatalogText(item.description)}</p><p className="text-xs text-zinc-400">{t("Etki:", "Effect:")} {item.duration_ms/1000} {t("saniye · Envanter:", "seconds · Inventory:")} {item.quantity}</p><label>{t("Adet", "Quantity")}<input type="number" min={1} max={100} value={quantities[item.id] ?? 1} onChange={event => setQuantities(values => ({...values,[item.id]:Math.max(1,Math.min(100,Number(event.target.value)||1))}))} className="block bg-black rounded-xl p-3 w-full" /></label><button className="text-neonCyan font-black" onClick={()=>setPreview(item)}>{t("Efekti ücretsiz dene", "Try effect for free")}</button><button className={button} disabled={busy || data.coins<item.price_gold*(quantities[item.id]??1)} onClick={async () => { const result=await act('buy_sabotage',{p_item_id:item.id,p_quantity:quantities[item.id]??1,p_request_id:crypto.randomUUID()}); if(result!==undefined) setNotice(t("{name} envanterine eklendi.", "{name} was added to your inventory.", {name:localizeCatalogText(item.name)})); }}>{item.price_gold*(quantities[item.id]??1)} {t("altın · Satın al", "Gold · Buy")}</button></article>)}</div>{data && !data.items.length && <p>{t("Şu an satışta sabotaj yok.", "No sabotages for sale right now.")}</p>}</section>;
}
export function SabotageArena({ roomId, children }: { roomId: string; children: ReactNode }) {
  useLanguage();
  const { user } = useAuth();
  const { data, error, busy, ready, act, load, connected } = useArenaRpc<Match>('get_match_sabotage',{p_match_id:roomId},[`match_sabotage_usage|match_id=eq.${roomId}`,`user_sabotage_inventory|user_id=eq.${user?.id ?? ''}`]);
  useSabotageReconciliation(load, connected);
  const [retrying, setRetrying] = useState(false);
  const retryingRef = useRef(false);
  const retry = async () => {
    if (retryingRef.current) return;
    retryingRef.current = true;
    setRetrying(true);
    try { await load(); }
    finally { retryingRef.current = false; setRetrying(false); }
  };
  const [now,setNow] = useState(Date.now()), [offset,setOffset] = useState(0), [victim,setVictim] = useState('');
  useEffect(() => { if(data) setOffset(Date.parse(data.server_time)-Date.now()); },[data]);
  useEffect(() => {
    setNow(Date.now());
    const expiries = data?.usage.filter(usage => usage.victim_id === user?.id)
      .map(usage => Date.parse(usage.expires_at) - offset).filter(expiry => expiry > Date.now()) ?? [];
    const timers = expiries.map(expiry => setTimeout(() => setNow(Date.now()), expiry - Date.now() + 20));
    return () => timers.forEach(clearTimeout);
  }, [data, offset, user?.id]);
  const effects = data?.usage.filter(usage => usage.victim_id===user?.id && Date.parse(usage.expires_at)>now+offset) ?? [];
  const [packageUsage,setPackageUsage]=useState<Usage|null>(null);
  const [dismissed,setDismissed]=useState<string[]>([]);
  const packageQueue=effects.filter(usage=>usage.effect.effect_type==='gift_package' && !usage.effect.opened_at && !dismissed.includes(usage.id));
  useEffect(()=>{if(!packageUsage && packageQueue.length) setPackageUsage(packageQueue[0]);},[packageQueue,packageUsage]);
  const dismissPackage=useCallback(()=>{if(packageUsage) setDismissed(ids=>[...ids,packageUsage.id]);setPackageUsage(null);},[packageUsage]);
  const currentPackage=data?.usage.find(usage=>usage.id===packageUsage?.id);
  const packageEffect=currentPackage?.effect;
  const packageReceipt: GiftPackageResult | undefined=currentPackage && packageEffect?.opened_at && typeof packageEffect.actual_score_delta==="number" && typeof packageEffect.rolled_score_delta==="number" && typeof packageEffect.opened_score==="number" ? {usage_id:currentPackage.id,opened_at:packageEffect.opened_at,actual_score_delta:packageEffect.actual_score_delta,rolled_score_delta:packageEffect.rolled_score_delta,score:packageEffect.opened_score}:undefined;
  const frozen=effects.some(usage => usage.effect.effect_type==='freeze');
  const ink=effects.some(usage => usage.effect.effect_type==='ink'), blur=effects.some(usage => usage.effect.effect_type==='blur');
  const targets=data?.players.filter(player => player.user_id!==user?.id) ?? [];
  const target=targets.some(player => player.user_id===victim) ? victim : targets[0]?.user_id ?? '';
  const spent=data?.usage.filter(usage => usage.attacker_id===user?.id && usage.victim_id===target).length ?? 0;
  const seated=data?.players.some(player => player.user_id===user?.id);
  return <><div className="gift-package-rail">{!packageUsage&&<p className="gift-package-idle"><SabotageGlyph kind="gift_package"/><span><strong>{t("Sürprizlere hazır ol", "Expect surprises")}</strong>{t("Gelen paket burada belirir. Açıp açmamak sana kalmış.", "Received packages appear here. You decide whether to open them.")}</span></p>}{packageUsage&&<GiftPackage key={packageUsage.id} usageId={packageUsage.id} expiresAt={packageUsage.expires_at} serverOffset={offset} amount={packageUsage.effect.package_score_amount??100} attackerName={data?.players.find(player=>player.user_id===packageUsage.attacker_id)?.name} pendingCount={packageQueue.filter(usage=>usage.id!==packageUsage.id).length} disabled={frozen} serverReceipt={packageReceipt} onDone={dismissPackage} onOpen={async()=>await act('open_sabotage_package',{p_usage_id:packageUsage.id}) as GiftPackageResult|undefined}/>}</div><div className={`${ink ? 'sabotage-ink' : ''} ${blur ? 'sabotage-blur' : ''}`}><fieldset disabled={frozen} className="border-0 m-0 p-0 min-w-0">{children}</fieldset></div>
  {effects.filter(usage=>usage.effect.effect_type!=='gift_package').map((usage,index) => <SabotageEffect key={usage.id} effect={usage.effect} expiresAt={usage.expires_at} serverOffset={offset} index={index}/>)}
  <div className="sabotage-dock fixed bottom-3 right-3 z-[60] max-w-[calc(100vw-1.5rem)] max-h-[calc(100dvh-1.5rem)] overflow-y-auto space-y-2">
    {(!ready || retrying || error) && <section aria-label={t("Sabotaj durumu", "Sabotage status")} className="rounded-2xl bg-black border border-neonPink p-3 space-y-2 text-sm shadow-lg">
      {(!ready || retrying) && <p role="status">{t("Sabotaj yükleniyor…", "Loading sabotage…")}</p>}
      {error && <><p role="alert" className="text-neonPink break-words">{error}</p><button type="button" aria-label={t("Sabotajı tekrar yükle", "Reload sabotage")} disabled={retrying} onClick={() => void retry()} className={button}>{retrying ? t("Yükleniyor…", "Loading…") : t("Tekrar dene", "Try again")}</button></>}
    </section>}
    {seated && !user?.is_anonymous && <details className="rounded-2xl bg-black border-2 border-neonPink p-3 shadow-lg"><summary className="cursor-pointer font-black text-neonPink">{t("SABOTAJ ·", "SABOTAGE ·")} {spent}/2</summary><div className="space-y-3 pt-3"><label>{t("Hedef", "Target")}<select aria-label={t("Sabotaj hedefi", "Sabotage target")} className="block bg-cardPop p-2 w-full rounded-xl" value={target} onChange={event => setVictim(event.target.value)}>{targets.map(player => <option key={player.user_id} value={player.user_id}>{player.name}</option>)}</select></label>{data?.items.map(item => <button key={item.id} className={`${button} block w-full`} disabled={busy || !target || spent>=2 || frozen} onClick={() => void act('use_sabotage',{p_match_id:roomId,p_victim_id:target,p_item_id:item.id,p_request_id:crypto.randomUUID()})}><span className="inline-block w-7 h-7 align-middle mr-2"><SabotageGlyph kind={item.effect_type}/></span>{localizeCatalogText(item.name)} ×{item.quantity}</button>)}{!data?.items.length && <p className="text-xs">{t("Envanterin boş. Mağazadan sabotaj alabilirsin.", "Your inventory is empty. Buy sabotage in the store.")}</p>}{spent>=2 && <p className="text-neonYellow text-xs">{t("Bu rakip için maç limitine ulaştın.", "You reached the match limit for this opponent.")}</p>}</div></details>}
  </div></>;
}

function SabotagePreview({item,onClose}:{item:Item;onClose:()=>void}){
  useLanguage();
 const dialog=useRef<HTMLDialogElement>(null);const [play,setPlay]=useState(0),[active,setActive]=useState(false);
 useEffect(()=>{dialog.current?.showModal();},[]);
 useEffect(()=>{if(!active)return;const t=setTimeout(()=>setActive(false),item.duration_ms);return()=>clearTimeout(t);},[active,play,item.duration_ms]);
 return <dialog ref={dialog} onCancel={onClose} aria-label={t("Sabotaj önizlemesi", "Sabotage preview")} className="sabotage-preview bg-bgPop text-white rounded-3xl border border-neonCyan p-5 max-w-2xl w-[92vw] backdrop:bg-black/80"><div className="flex justify-between gap-4"><h2 className="font-black text-xl">{localizeCatalogText(item.name)} {t("· Ücretsiz deneme", "· Free trial")}</h2><button autoFocus onClick={onClose}>{t("Kapat", "Close")}</button></div><p className="text-sm text-zinc-300 my-4">{t("Örnek ekran. Altın harcanmaz, envanter azalmaz. Puanlar yalnızca örnektir. Paket denemesi sırayla kazanç ve kayıp gösterir; gerçek maçta olasılıklar %50’dir.", "Sample screen. No Gold is spent or inventory consumed. Scores are examples only. Package practice alternates gain and loss; actual match probabilities are 50% each.")}</p><div className="relative isolate overflow-hidden rounded-2xl border border-white/20 bg-black h-72" style={{transform:'translateZ(0)'}}><div className={active&&item.effect_type==='ink'?'sabotage-ink':active&&item.effect_type==='blur'?'sabotage-blur':''}><fieldset disabled={active&&item.effect_type==='freeze'} className="p-5"><p className="sabotage-question text-xl mb-4">{t("Örnek soru: Bir yılda kaç ay vardır?", "Sample question: How many months are in a year?")}</p><input aria-label={t("Örnek cevap", "Sample answer")} placeholder={t("Cevabını dene…", "Try your answer…")} className="bg-cardPop rounded-xl p-3 w-full"/></fieldset></div>{active&&item.effect_type==='gift_package'&&<GiftPackage key={play} usageId="preview" expiresAt={new Date(Date.now()+item.duration_ms).toISOString()} serverOffset={0} amount={item.package_score_amount??100} attackerName={t("Örnek rakip", "Sample opponent")} onOpen={async()=>({usage_id:'preview',opened_at:new Date().toISOString(),actual_score_delta:(play%2?1:-1)*(item.package_score_amount??100),rolled_score_delta:(play%2?1:-1)*(item.package_score_amount??100),score:500+(play%2?1:-1)*(item.package_score_amount??100)})}/>} {active&&item.effect_type!=='gift_package'&&<SabotageEffect key={play} effect={{...item,score_loss:item.effect_type==='score_drain'?300:undefined}} expiresAt={new Date(Date.now()+item.duration_ms).toISOString()} serverOffset={0}/>}</div><button className="mt-4 rounded-xl bg-neonPink p-3 font-black" onClick={()=>{setPlay(n=>n+1);setActive(true);}}>{t("Animasyonu oynat", "Play animation")}</button></dialog>;
}
