import { t, useLanguage } from '../lib/i18n';
import {restorePenalty,storageKey} from '../lib/requestPenaltyStorage';
import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {getCooldown,subscribeCooldown,clearCooldown,publishCooldown} from '../lib/requestCooldown';
import {useAuth} from './AuthBootstrap';
export default function RequestCooldown(){
  useLanguage();
 const {user}=useAuth();
 const state=useSyncExternalStore(subscribeCooldown,getCooldown);
 const [now,setNow]=useState(Date.now);
 const previousUser=useRef(user?.id);
 useEffect(()=>{if(previousUser.current!==user?.id){previousUser.current=user?.id;clearCooldown();}},[user?.id]);
 useEffect(()=>{
  if(!user)return;
  const restore=()=>{const until=restorePenalty(user.id);if(until>Date.now())publishCooldown(user.id,until);};
  restore();
  const listener=(event:StorageEvent)=>{if(event.key===storageKey(user.id))restore();};
  window.addEventListener('storage',listener);return()=>window.removeEventListener('storage',listener);
 },[user?.id]);
 useEffect(()=>{if(state.until<=Date.now())return;setNow(Date.now());const timer=setInterval(()=>{const next=Date.now();setNow(next);if(next>=state.until)clearInterval(timer);},1000);return()=>clearInterval(timer);},[state.until]);
 const seconds=Math.max(0,Math.ceil((state.until-now)/1000));
 if(!user||state.identity!==user.id||!seconds)return null;
 return <aside role="status" aria-label={t("İstek bekleme süresi", "Request cooldown")} className="fixed bottom-4 left-4 right-4 z-[9999] mx-auto max-w-lg rounded-xl border border-neonYellow bg-black p-4 text-center text-white shadow-xl"><strong>{t("Çok sık istek gönderdin", "Too many requests")}</strong><p>{t("Tekrar denemek için", "Before retrying, wait")} <span role="timer" aria-live="off">{seconds>=60?Math.floor(seconds/60)+t(" dk ", " min ")+seconds%60+t(" sn", " s"):seconds+t(" sn", " s")}</span> {t("bekle.", ".")}</p><p className="text-xs text-zinc-300">{t("Bekleme sırasında tekrar denemek süreyi uzatmaz.", "Retrying during the cooldown does not extend it.")}</p></aside>;
}
