import { signOut } from '../services/authService';
import AccountLanguageSync from './AccountLanguageSync';
import { t, useLanguage } from '../lib/i18n';
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import BrowserFingerprintConsent from './BrowserFingerprintConsent';
import { supabase } from '../lib/supabaseClient';
import { Navigate, useLocation } from 'react-router-dom';
import { prepareBrowserSession } from '../lib/browserSession';
const AuthContext = createContext(null);
/** @returns {{ ready: boolean, user: import('@supabase/supabase-js').User | null }} */
export const useAuth = () => useContext(AuthContext);
export default function AuthBootstrap({ children }) {
  useLanguage();
  const [auth, setAuth] = useState({ ready: false, user: null, recovery: false, sessionKey:'' });
  const location=useLocation();
  const [blocked, setBlocked] = useState(false);
  const [browser,setBrowser]=useState({userId:null,sessionKey:'',ready:false,error:''});
  const [retry,setRetry]=useState(0);
  const fingerprintBlocked=useCallback(()=>setBlocked(true),[]);
  useEffect(()=>{
    let active=true;
    if(!auth.user){setBrowser({userId:null,sessionKey:'',ready:true,error:''});return;}
    // Renew a valid binding in the background: unmounting an active match would
    // trigger its departure effects. A different Auth session still gates render.
    setBrowser(previous=>previous.userId===auth.user.id&&previous.sessionKey===auth.sessionKey&&previous.ready&&!previous.error?previous:{userId:auth.user.id,sessionKey:auth.sessionKey,ready:false,error:''});
    // Outside the Auth callback: getSession may acquire the Auth storage lock.
    void (async()=>{try{
      const {data,error}=await supabase.auth.getSession();if(error||!data.session)throw Error(t('Oturum doğrulanamadı. Yeniden giriş yap.', 'Session could not be verified. Please sign in again.'));
      const result=await prepareBrowserSession(data.session.access_token);
      if(active){setBlocked(result.status==='blocked');setBrowser({userId:auth.user.id,sessionKey:auth.sessionKey,ready:true,error:''});}
    }catch(error){if(active)setBrowser({userId:auth.user.id,sessionKey:auth.sessionKey,ready:true,error:error.message});}})();
    return()=>{active=false;};
  },[auth.user?.id,auth.sessionKey,retry]);
  useEffect(() => {
    let active=true;
    if(!auth.user)setBlocked(false);
    if(!auth.user||browser.userId!==auth.user.id||browser.sessionKey!==auth.sessionKey||!browser.ready||browser.error) return;
    const check=async()=>{if(document.hidden)return;const result=await supabase.rpc('get_game_access');if(active&&typeof result.data==='boolean')setBlocked(!result.data);};
    void check();
    window.addEventListener('focus',check);
    const timer=setInterval(check,30000);
    return()=>{active=false;clearInterval(timer);window.removeEventListener('focus',check);};
  },[auth.user?.id,auth.sessionKey,browser.userId,browser.sessionKey,browser.ready,browser.error]);
  useEffect(()=>{
    if(!auth.user)return;
    let renewedAt=Date.now();
    const renew=()=>{if(!document.hidden&&Date.now()-renewedAt>=86400000){renewedAt=Date.now();setRetry(n=>n+1);}};
    const timer=setInterval(renew,3600000);
    window.addEventListener('focus',renew);
    return()=>{clearInterval(timer);window.removeEventListener('focus',renew);};
  },[auth.user?.id,auth.sessionKey]);
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      let sessionKey='';try{sessionKey=JSON.parse(atob(session?.access_token?.split('.')[1]?.replaceAll('-','+').replaceAll('_','/')??'')).session_id??session?.access_token??'';}catch{sessionKey=session?.access_token??'';}
      setAuth(previous => ({ ready: true, user: session?.user ?? null, sessionKey,recovery:event==='PASSWORD_RECOVERY'||(previous.recovery&&!['SIGNED_OUT','USER_UPDATED'].includes(event)) }));
    });
    return () => subscription.unsubscribe();
  }, []);
  if (!auth.ready) return <div className="min-h-screen bg-bgPop flex items-center justify-center text-neonCyan" role="status">{t('Bağlantı hazırlanıyor…', 'Preparing connection…')}</div>;
  if(auth.recovery && !['/reset-password','/forgot-password'].includes(location.pathname)) return <Navigate to="/reset-password" replace />;
  const support=location.pathname.startsWith('/yasal/')||['/account-security','/legal-account','/purchases','/browser-security','/reset-password','/forgot-password'].includes(location.pathname);
  if(auth.user&&!support&&(browser.userId!==auth.user.id||browser.sessionKey!==auth.sessionKey||!browser.ready))return <AuthContext.Provider value={auth}><main className="min-h-screen bg-bgPop text-white grid place-content-center gap-4 p-6"><p role="status">{t("Tarayıcı güvenlik oturumu hazırlanıyor…","Preparing your secure browser session…")}</p><a href="/browser-security">{t("Nasıl çalışır?","How does it work?")}</a></main></AuthContext.Provider>;
  if(auth.user&&!support&&browser.error)return <AuthContext.Provider value={auth}><main className="min-h-screen bg-bgPop text-white grid place-content-center gap-4 p-6"><h1>{t("Tarayıcı oturumu doğrulanamadı","Could not verify browser session")}</h1><p role="alert">{browser.error}</p><button onClick={()=>setRetry(x=>x+1)}>{t("Tekrar dene","Try again")}</button><a href="/legal-account">{t("Başvuru ve itiraz","Requests and appeals")}</a><a href="/browser-security">{t("Güvenlik bildirimi","Security notice")}</a><button onClick={()=>void signOut()}>{t("Çıkış yap","Sign out")}</button></main></AuthContext.Provider>;
  if (blocked&&!support) return <AuthContext.Provider value={auth}><main className="min-h-screen bg-bgPop text-white grid place-content-center p-6 gap-5"><h1 className="text-2xl text-neonPink font-black">{t("Oyuna erişimin engellendi","Your game access has been blocked")}</h1><p>{t("Hesabın, bağlantın, tarayıcı anahtarın veya izinli parmak izi özeti için yönetim tarafından erişim engeli uygulanmış. Paylaşılan cihazlar ve benzer özelliklere sahip cihazlar başka hesapları da etkileyebilir.","An administrator has blocked access for your account, connection, browser key or consented fingerprint. Shared devices and devices with similar characteristics may affect other accounts too.")}</p><a href="/legal-account" className="text-neonCyan">{t("Başvuru ve itiraz","Requests and appeals")}</a><a href="/browser-security" className="text-neonCyan">{t("Tarayıcı güvenliği ve sınırları","Browser security and limitations")}</a><a href="/purchases" className="text-neonCyan">{t("Satın alma kayıtlarım","My purchase records")}</a><button className="text-neonCyan" onClick={()=>void signOut()}>{t("Çıkış yap","Sign out")}</button></main></AuthContext.Provider>;
  return <AuthContext.Provider value={auth}><AccountLanguageSync user={auth.user} />{children}{auth.user&&!support&&!['/auth','/login','/register'].includes(location.pathname)&&browser.ready&&!browser.error&&<BrowserFingerprintConsent sessionKey={auth.sessionKey} onBlocked={fingerprintBlocked} showPrompt={['/','/menu','/profile','/guest'].includes(location.pathname)||location.pathname.startsWith('/invite/')}/>}</AuthContext.Provider>;
}
