import {useEffect,useRef} from 'react';
import {useLocation} from 'react-router-dom';
import {useAuth} from './AuthBootstrap';
import {presenceArea,pulsePresence} from '../lib/presence';
export default function PresenceTracker(){
 const {user,sessionKey}=useAuth();const {pathname}=useLocation();const area=useRef(presenceArea(pathname));area.current=presenceArea(pathname);
 const excluded=pathname.startsWith('/yasal/')||['/auth','/guest','/legal-account','/purchases','/browser-security','/reset-password','/forgot-password'].includes(pathname);
 useEffect(()=>{
  if(!user||!sessionKey||excluded)return;
  const pulse=()=>{if(!document.hidden)void pulsePresence(user.id+':'+sessionKey,area.current);};
  pulse();const timer=setInterval(pulse,30000);window.addEventListener('focus',pulse);document.addEventListener('visibilitychange',pulse);
  // Unmount, navigation and tab closure are not explicit logout. Server TTL expires them.
  return()=>{clearInterval(timer);window.removeEventListener('focus',pulse);document.removeEventListener('visibilitychange',pulse);};
 },[user?.id,sessionKey,excluded]);
 return null;
}
