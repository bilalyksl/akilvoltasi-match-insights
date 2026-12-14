import { localizeCatalogText } from '../lib/catalogLocale';
import { t, useLanguage } from '../lib/i18n';
import { useState } from 'react';
import type { CSSProperties } from 'react';
import './sabotage-effects.css';

export type SabotageKind = 'splatter' | 'tint' | 'ink' | 'freeze' | 'blur' | 'score_drain' | 'gift_package';
interface Effect { name: string; effect_type: SabotageKind; duration_ms: number; color: string; score_loss?: number }
const labels: Record<SabotageKind,string> = { get splatter() { return t("TAM İSABET", "DIRECT HIT"); }, get tint() { return t("SARI ALARM", "YELLOW ALERT"); }, get ink() { return t("MÜREKKEP BASKINI", "INK ATTACK"); }, get freeze() { return t("BUZ KİLİDİ", "ICE LOCK"); }, get blur() { return t("SİS PERDESİ", "FOG SCREEN"); }, get score_drain() { return t("PUAN DARBESİ", "SCORE STRIKE"); }, get gift_package() { return t("SABOTAJ PAKETİ", "SABOTAGE PACKAGE"); } };
export function SabotageGlyph({kind}:{kind:SabotageKind}) {
  if(kind==='gift_package') return <svg viewBox="0 0 100 100" fill="none" aria-hidden="true" className="sabotage-glyph"><path d="M19 44H81V90H19Z" fill="#7c3aed" stroke="#c4b5fd" strokeWidth="3"/><path d="M12 32H88V49H12Z" fill="#a78bfa" stroke="#ddd6fe" strokeWidth="3"/><path d="M44 32H56V90H44Z" fill="#fbbf24"/><path d="M50 31C20 32 23 5 36 11C45 14 50 31 50 31ZM50 31C80 32 77 5 64 11C55 14 50 31 50 31Z" fill="#fbbf24" stroke="#fef3c7" strokeWidth="3"/></svg>;
  return <svg viewBox="0 0 100 100" fill="none" aria-hidden="true" className="sabotage-glyph">
    {kind==='score_drain'?<><path d="M59 5L19 55H43L35 95L83 39H56Z" fill="#fb923c" stroke="#ffedd5" strokeWidth="4"/><path d="M12 80H30M73 17H92" stroke="#fed7aa" strokeWidth="5"/></>:kind==='splatter'?<><path d="M48 27C12 12 5 58 29 79C45 94 77 88 88 65C98 39 76 17 55 28" fill="#f43f5e" stroke="#881337" strokeWidth="5"/><path d="M50 30L28 15L45 20L52 6L59 22L78 18L62 34Z" fill="#a3e635"/><path d="M26 45Q20 57 31 67" stroke="#fda4af" strokeWidth="7" strokeLinecap="round"/></>:kind==='tint'?<><path d="M51 9C38 9 14 45 15 64C17 97 86 98 87 64C88 44 65 9 51 9Z" fill="#fff7d6" stroke="#e3c88d" strokeWidth="4"/><circle cx="52" cy="63" r="22" fill="#fbbf24"/><path d="M40 56Q45 46 58 51" stroke="#fffbeb" strokeWidth="5" strokeLinecap="round"/></>:kind==='ink'?<><path d="M50 7C45 25 18 47 18 66A32 32 0 0 0 82 66C82 47 56 23 50 7Z" fill="#6d28d9" stroke="#c084fc" strokeWidth="4"/><path d="M32 60Q25 77 44 82" stroke="#e9d5ff" strokeWidth="5" strokeLinecap="round"/><circle cx="84" cy="24" r="7" fill="#c084fc"/></>:kind==='freeze'?<g stroke="#a5f3fc" strokeWidth="5" strokeLinecap="round">{[0,60,120].map(angle=><g key={angle} transform={`rotate(${angle} 50 50)`}><path d="M50 9V91M36 18L50 30L64 18M36 82L50 70L64 82"/></g>)}<path d="M50 32L66 41V59L50 68L34 59V41Z" fill="#22d3ee"/></g>:<g stroke="#c4b5fd" strokeWidth="8" strokeLinecap="round"><path d="M16 30H65Q89 30 78 14M8 50H84M21 70H63Q86 70 76 88"/><path d="M33 89H47" opacity=".5"/></g>}
  </svg>;
}
export default function SabotageEffect({effect,expiresAt,serverOffset,index=0}:{effect:Effect;expiresAt:string;serverOffset:number;index?:number}) {
  useLanguage();
  // Capture once: Realtime reconciliation must not restart impact or remaining-time animations.
  const [timing]=useState(()=>({remaining:Math.max(1,Date.parse(expiresAt)-Date.now()-serverOffset),duration:Math.max(1,effect.duration_ms)}));
  const style={'--sabotage-color':effect.color,'--effect-life':`${timing.remaining}ms`,'--effect-fraction':Math.min(1,timing.remaining/timing.duration),'--badge-index':index} as CSSProperties;
  const kind=effect.effect_type;
  return <div className={`sabotage-fx sabotage-fx--${kind}`} style={style} data-sabotage-effect={kind}>
    <div className="sabotage-fx__scene" aria-hidden="true">
      <div className="sabotage-fx__vignette"/>{kind==='score_drain'&&<div className="sabotage-fx__score"><div className="sabotage-fx__shockring"/><SabotageGlyph kind={kind}/><strong>−{effect.score_loss ?? 0}</strong><span>{t("PUAN KAYBI", "POINT LOSS")}</span></div>}
      {(kind==='splatter'||kind==='tint')&&<><div className="sabotage-fx__projectile"><SabotageGlyph kind={kind}/></div><div className="sabotage-fx__splash"><div className="sabotage-fx__puddle"/>{Array.from({length:10},(_,i)=><i key={i} className="sabotage-fx__drop" style={{'--angle':`${i*36}deg`,'--distance':`${80+(i%3)*35}px`,'--size':`${12+(i%4)*9}px`} as CSSProperties}/>)}{kind==='tint'&&<div className="sabotage-fx__yolk"/>}{[0,1,2].map(i=><i key={i} className="sabotage-fx__drip" style={{left:`${25+i*23}%`,animationDelay:`${240+i*90}ms`}}/>)}</div></>}
      {kind==='ink'&&<div className="sabotage-fx__ink">{[0,1,2,3,4].map(i=><i key={i} style={{left:`${8+i*19}%`,top:`${15+(i%3)*23}%`,'--rotation':`${i*41}deg`,animationDelay:`${i*45}ms`} as CSSProperties}/>)}</div>}
      {kind==='freeze'&&<><div className="sabotage-fx__frost"/><svg className="sabotage-fx__cracks" viewBox="0 0 1000 1000" preserveAspectRatio="none"><g fill="none" stroke="currentColor" strokeWidth="2"><path d="M0 0L140 160L90 310M140 160L290 210L330 340M1000 0L810 180L850 320M810 180L680 210M0 1000L180 790L140 660M180 790L310 760M1000 1000L860 840L920 680M860 840L720 790"/></g></svg>{[0,1,2,3,4,5].map(i=><span key={i} className="sabotage-fx__crystal" style={{left:`${5+i*17}%`,top:`${i%2?76:12}%`,animationDelay:`${i*60}ms`}}><SabotageGlyph kind="freeze"/></span>)}</>}
      {kind==='blur'&&<div className="sabotage-fx__fog"><i/><i/><i/><div className="sabotage-fx__reticle"/></div>}
    </div>
    <div className="sabotage-fx__badge" role="status"><SabotageGlyph kind={kind}/><div><small>{t("SABOTAJ ETKİSİ", "SABOTAGE EFFECT")}</small><strong>{labels[kind]}</strong><span>{localizeCatalogText(effect.name)}{kind==='freeze'?t(" · Donduruldun!", " · You’re frozen!"):''}</span><div className="sabotage-fx__meter"><i/></div></div></div>
  </div>;
}
