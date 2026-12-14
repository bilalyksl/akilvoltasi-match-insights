import { t, useLanguage } from '../../lib/i18n';
import {useEffect,useState,type ReactNode} from 'react';
import {Navigate,useLocation} from 'react-router-dom';
import {useAuth} from '../AuthBootstrap';
import {supabase} from '../../lib/supabaseClient';
export default function AdminSecurityGate({children}:{children:ReactNode}){
  useLanguage();
 const {user}=useAuth();const {pathname}=useLocation();
 const required=pathname.startsWith('/admin')&&pathname!=='/admin/mfa';
 const [state,setState]=useState<{user:string;verified:boolean;admin:boolean;error:string}|null>(null),[retry,setRetry]=useState(0);
 useEffect(()=>{if(!required||!user)return;let active=true;setState(null);
 void supabase.rpc('admin_mfa_status').then(({data,error})=>{if(active)setState({user:user.id,verified:data?.verified===true,admin:data?.is_admin===true,error:error?.message??''});});
 return()=>{active=false;};},[required,user?.id,retry]);
 if(!required||!user)return children;
 if(!state||state.user!==user.id)return <p role="status" className="p-8">{t("Yönetici güvenliği kontrol ediliyor…", "Checking administrator security…")}</p>;
 if(state.error)return <div className="p-8"><p role="alert">{state.error}</p><button onClick={()=>setRetry(n=>n+1)}>{t("Tekrar dene", "Try again")}</button></div>;
 if(!state.admin)return <p role="alert" className="p-8">{t("Yönetici yetkisi gerekli.", "Administrator access required.")}</p>;
 if(!state.verified)return <Navigate to="/admin/mfa" replace/>;
 return children;
}
