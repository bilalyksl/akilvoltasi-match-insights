import { t, useLanguage } from '../lib/i18n';
import { useEffect, useRef, useState } from 'react';
import { SabotageGlyph } from './SabotageEffect';
import './gift-package.css';

export interface GiftPackageResult { usage_id: string; opened_at: string; actual_score_delta: number; rolled_score_delta: number; score: number }
interface Props {
  usageId: string; expiresAt: string; serverOffset: number; amount: number;
  attackerName?: string; pendingCount?: number; disabled?: boolean; serverReceipt?: GiftPackageResult;
  onOpen: () => Promise<GiftPackageResult | undefined>; onDone?: () => void;
}

export default function GiftPackage({usageId,expiresAt,serverOffset,amount,attackerName,pendingCount=0,disabled=false,serverReceipt,onOpen,onDone}: Props) {
  useLanguage();
  const [now,setNow]=useState(Date.now());
  const [opening,setOpening]=useState(false),[failed,setFailed]=useState(false);
  const [result,setResult]=useState<GiftPackageResult|null>(null);
  const lock=useRef(false);
  useEffect(()=>{
    if(serverReceipt?.usage_id===usageId) setResult(current=>current??serverReceipt);
  },[serverReceipt,usageId]);
  const remaining=Math.max(0,Math.ceil((Date.parse(expiresAt)-now-serverOffset)/1000));
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),250);return()=>clearInterval(timer);},[]);
  const dismissalDelay=opening?null:result?5000:remaining===0?1800:null;
  const done=useRef(onDone);
  useEffect(()=>{done.current=onDone;},[onDone]);
  useEffect(()=>{
    if(dismissalDelay===null) return;
    const timer=setTimeout(()=>done.current?.(),dismissalDelay);
    return()=>clearTimeout(timer);
  },[dismissalDelay,result]);
  const open=async()=>{
    if(lock.current || result || remaining<=0 || disabled) return;
    lock.current=true;setOpening(true);setFailed(false);
    try { const receipt=await onOpen(); if(receipt) setResult(current=>current??receipt); else setFailed(true); }
    catch {setFailed(true);}
    finally {lock.current=false;setOpening(false);}
  };
  const delta=result?.actual_score_delta ?? 0;
  return <section className={`gift-package ${result?'gift-package--opened':''}`} aria-label={t("Gelen sabotaj paketi", "Received sabotage package")} data-package-id={usageId}>
    <button type="button" className="gift-package__box" aria-label={t("Sabotaj paketini aç", "Open sabotage package")} disabled={opening||!!result||remaining<=0||disabled} onClick={()=>void open()}><SabotageGlyph kind="gift_package"/></button>
    <div className="gift-package__copy">
      <div className="gift-package__eyebrow">{result?t("PAKET AÇILDI", "PACKAGE OPENED"):t('{player} bir paket gönderdi','{player} sent a package',{player:attackerName || t("Rakibin", "Your opponent")})}{pendingCount>0&&<span> +{pendingCount} {t("bekliyor", "waiting")}</span>}</div>
      {result ? <div role="status"><strong className={delta>0?'gift-package__gain':'gift-package__loss'}>{delta>0?t("+{points} maç puanı", "+{points} match points", {points: delta}):delta<0?t("−{points} maç puanı", "−{points} match points", {points: Math.abs(delta)}):result.rolled_score_delta<0?t("Puanın zaten 0 · kayıp yok", "Your score is already 0 · no loss"):t("Puan sınırına ulaştın", "Score limit reached")}</strong><small>{t("Maç puanın:", "Your match score:")} {result.score}</small></div> : <>
        <strong>{opening?t("Kutu açılıyor…", "Opening box…"):remaining===0?t("Paketin süresi doldu", "Package expired"):failed?t("Açılamadı · kutuya basıp tekrar dene", "Could not open · click the box to retry"):t("Hediye mi, tuzak mı?", "Gift or trap?")}</strong>
        <small>%50 +{amount} / %50 −{amount} {t("maç puanı · En az 0 puan", "match points · Minimum 0 points")}</small>
        <small>{disabled?t("Dondurma bitince açabilirsin.", "You can open it when the freeze ends."):remaining>0?t("Açmak için kutuya bas · {seconds} sn · Açmazsan etkisi yok.", "Click to open · {seconds}s · No effect if unopened.", {seconds: remaining}):t("Açılmayan kutunun etkisi olmaz.", "An unopened box has no effect.")}</small>
      </>}
    </div>
  </section>;
}
