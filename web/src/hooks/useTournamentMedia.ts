import { t } from '../lib/i18n.js';
import {useEffect,useRef,useState} from 'react';
import type {IAgoraRTCClient,ICameraVideoTrack,ILocalAudioTrack,ILocalVideoTrack,IRemoteVideoTrack} from 'agora-rtc-sdk-ng';
import {supabase} from '../lib/supabaseClient';
import type {TournamentState} from '../types/tournament';
interface MediaAccess {appId:string;channel:string;uid:number;role:'host'|'audience';token:string}
export function useTournamentMedia(data:TournamentState|null,broadcastKey:string|undefined,enabled:boolean) {
 const [devices,setDevices]=useState<{deviceId:string;label:string}[]>([]);
 const [error,setError]=useState(''),[status,setStatus]=useState('idle'),[videos,setVideos]=useState<Map<number,ILocalVideoTrack|IRemoteVideoTrack>>(new Map());
 const clientRef=useRef<IAgoraRTCClient|null>(null),audioRef=useRef<ILocalAudioTrack|null>(null),videoRef=useRef<ICameraVideoTrack|null>(null),stateRef=useRef(data);
 const [mic,setMic]=useState(true),[camera,setCamera]=useState(true);stateRef.current=data;
 const id=data?.tournament.id;
 useEffect(()=>{
 if(!enabled||!id)return;
 let stopped=false;let client:IAgoraRTCClient|undefined;let audio:ILocalAudioTrack|undefined;let video:ICameraVideoTrack|undefined;
 const audienceUid=crypto.getRandomValues(new Uint32Array(1))[0]%1000000000+900000;
 async function access(){const result=await supabase.functions.invoke('tournament-media-token',{body:broadcastKey?{broadcast_key:broadcastKey,audience_uid:audienceUid}:{tournament_id:id,audience_uid:audienceUid}});if(result.error)throw Error(t('Stüdyo bağlantısı kurulamadı. Token servisi ve Agora ayarlarını kontrol et.', 'Could not connect to the studio. Check the token service and Agora settings.'));return result.data as MediaAccess;}
 async function connect(){setStatus('connecting');setError('');try{
 const token=await access();const AgoraRTC=(await import('agora-rtc-sdk-ng')).default;if(stopped)return;
 client=AgoraRTC.createClient({mode:'live',codec:'vp8'});clientRef.current=client;await client.setClientRole(token.role);
 client.on('user-published',async(user,type)=>{if(Number(user.uid)<1||Number(user.uid)>5||type==='datachannel')return;try{await client?.subscribe(user,type);if(stopped)return;if(type==='video'&&user.videoTrack)setVideos(prev=>new Map(prev).set(Number(user.uid),user.videoTrack!));if(type==='audio'&&user.audioTrack){const current=stateRef.current;const player=current?.players.find(p=>(p.seat??-2)+1===Number(user.uid));const allowed=Number(user.uid)===1||!!(player?.audio_allowed&&(current?.tournament.final_mode==='classic'||current?.tournament.status==='preparation'||current?.tournament.status==='tiebreak'||current?.actor_id===player.user_id));user.audioTrack.setVolume(allowed?100:0);user.audioTrack.play();}}catch{if(!stopped)setError(t('Bir yayın akışı alınamadı; yeniden bağlanabilirsin.', 'Could not receive a stream. Try reconnecting.'));}});
 const remove=(uid:number)=>setVideos(prev=>{const next=new Map(prev);next.delete(uid);return next;});client.on('user-unpublished',(user,type)=>{if(type==='video')remove(Number(user.uid));});client.on('user-left',user=>remove(Number(user.uid)));
 client.on('token-privilege-will-expire',()=>{void access().then(next=>client?.renewToken(next.token)).catch(()=>{if(!stopped)setError(t('Stüdyo yetkisi yenilenemedi. Yeniden bağlan.', 'Could not renew studio access. Reconnect to continue.'));});});
 client.on('connection-state-change',state=>{if(!stopped)setStatus(state.toLowerCase());});
 await client.join(token.appId,token.channel,token.token,token.uid);if(stopped){await client.leave();return;}
 if(token.role==='host'){
 [audio,video]=await AgoraRTC.createMicrophoneAndCameraTracks({encoderConfig:'speech_standard'},{encoderConfig:'720p_1'});
 if(stopped){audio.close();video.close();await client.leave();return;}audioRef.current=audio;videoRef.current=video;setDevices((await AgoraRTC.getCameras().catch(()=>[])).map(device=>({deviceId:device.deviceId,label:device.label})));
 const current=stateRef.current,host=token.uid===1;const active=current?.tournament.final_mode==='classic'||current?.tournament.status==='preparation'||current?.tournament.status==='tiebreak'||current?.actor_id===current?.me?.user_id;await audio.setMuted(!host&&(!current?.me?.audio_allowed||!active));await video.setMuted(!host&&!current?.me?.video_allowed);await client.publish([audio,video]);setVideos(prev=>new Map(prev).set(token.uid,video!));}
 if(!stopped)setStatus('connected');
 }catch(err){if(!stopped){setStatus('error');setError(err instanceof Error?err.message:t('Kamera bağlantısı başarısız', 'Camera connection failed'));}audio?.close();video?.close();await client?.leave().catch(()=>{});}}
 void connect();return()=>{stopped=true;clientRef.current=null;audioRef.current=null;videoRef.current=null;audio?.close();video?.close();client?.removeAllListeners();void client?.leave().catch(()=>{});setVideos(new Map());};
 },[id,broadcastKey,enabled]);
 useEffect(()=>{
 if(!data)return;const host=data.is_admin&&data.tournament.owner_id!==data.me?.user_id;
 const active=data.tournament.final_mode==='classic'||data.tournament.status==='preparation'||data.tournament.status==='tiebreak'||data.actor_id===data.me?.user_id;
 void audioRef.current?.setMuted(!mic||(!host&&(!data.me?.audio_allowed||!active))).catch(()=>{});
 void videoRef.current?.setMuted(!camera||(!host&&!data.me?.video_allowed)).catch(()=>{});
 for(const user of clientRef.current?.remoteUsers??[]){const player=data.players.find(p=>(p.seat??-2)+1===Number(user.uid));const allowed=Number(user.uid)===1||!!(player?.audio_allowed&&(data.tournament.final_mode==='classic'||data.tournament.status==='preparation'||data.tournament.status==='tiebreak'||data.actor_id===player.user_id));user.audioTrack?.setVolume(allowed?100:0);}
 },[data,mic,camera,status]);
 const selectCamera=async(deviceId:string)=>{try{await videoRef.current?.setDevice(deviceId);}catch{setError(t('Kamera değiştirilemedi. Cihazın kullanılabilir olduğundan emin ol.', 'Could not switch cameras. Check that the device is available.'));}};
 return {videos,error,status,mic,camera,setMic,setCamera,devices,selectCamera};
}
