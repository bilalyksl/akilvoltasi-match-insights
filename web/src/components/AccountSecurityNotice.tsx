import { t, useLanguage } from '../lib/i18n';
import {Link} from 'react-router-dom';
import {useArenaRpc} from '../hooks/useArenaRpc';
export default function AccountSecurityNotice(){
  useLanguage();
 const {data,error,load}=useArenaRpc<{unread:number}>('get_security_notice_count',{},[],30000);
 return <div><Link to="/account-security" className="block text-neonCyan underline">{t("Güvenlik bildirimleri ve oturumlar", "Security notices and sessions")}{data?.unread?' · '+data.unread+t(" yeni", " new"):''}</Link>{error&&<button className="text-xs" onClick={()=>void load()}>{t("Güvenlik bildirimlerini yeniden yükle", "Reload security notices")}</button>}</div>;
}
