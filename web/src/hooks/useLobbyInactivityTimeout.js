import { useCallback, useEffect, useRef } from 'react';
import { LOBBY_INACTIVITY_TIMEOUT_MS } from '../constants/lobbyInactivity';
/** Local warning timer; only trusted UI interactions should call reset. */
export function useLobbyInactivityTimeout({ enabled, onTimeout, onReset }) {
 const timer=useRef(null),lastTouch=useRef(0),handlers=useRef({onTimeout,onReset});
 useEffect(()=>{handlers.current={onTimeout,onReset};},[onTimeout,onReset]);
 const clearInactivityTimer=useCallback(()=>{clearTimeout(timer.current);},[]);
 const schedule=useCallback(()=>{clearTimeout(timer.current);if(enabled)timer.current=setTimeout(()=>{Promise.resolve(handlers.current.onTimeout?.()).catch(()=>{});},LOBBY_INACTIVITY_TIMEOUT_MS);},[enabled]);
 const resetInactivityTimer=useCallback(()=>{schedule();if(enabled && Date.now()-lastTouch.current>=30000){lastTouch.current=Date.now();handlers.current.onReset?.();}},[schedule,enabled]);
 useEffect(()=>{schedule();return clearInactivityTimer;},[schedule,clearInactivityTimer]);
 return {resetInactivityTimer,clearInactivityTimer,restartInactivityTimer:schedule};
}
