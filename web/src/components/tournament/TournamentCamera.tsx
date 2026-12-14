import {useEffect,useRef} from 'react';
import {t,useLanguage} from '../../lib/i18n';
import type {ILocalVideoTrack,IRemoteVideoTrack} from 'agora-rtc-sdk-ng';
export default function TournamentCamera({track,label,crop='contain',featured=false}:{track?:ILocalVideoTrack|IRemoteVideoTrack;label:string;crop?:'contain'|'cover';featured?:boolean}) {
 useLanguage();
 const ref=useRef<HTMLDivElement>(null);useEffect(()=>{if(track&&ref.current)track.play(ref.current,{fit:crop,mirror:false});return()=>track?.stop();},[track,crop]);
 return <div className={'relative overflow-hidden rounded-3xl bg-black border-2 '+(featured?'border-neonCyan shadow-[0_0_35px_#00ffff22]':'border-white/10')}><div className="aspect-video w-full relative"><div ref={ref} className="absolute inset-0"/>{!track&&<div className="absolute inset-0 flex flex-col items-center justify-center text-zinc-500"><span className="text-4xl">◉</span><p className="mt-3 text-sm">{t('Kamera bekleniyor','Waiting for camera')}</p></div>}</div><div className="absolute bottom-0 inset-x-0 px-4 py-3 bg-gradient-to-t from-black to-transparent"><span className="font-black text-white">{label}</span></div></div>;
}
