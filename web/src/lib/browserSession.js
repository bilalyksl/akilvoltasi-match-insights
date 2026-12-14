import { t } from './i18n.js';
// The opaque cookie is HttpOnly. Nothing here reads, creates or persists a
// browser identifier; the server verifies this Auth session before binding it.
let pending;
export async function prepareBrowserSession(accessToken,fetcher=fetch,fingerprint=null) {
 const proofKey=fingerprint?.digest??'';
 if(pending?.token===accessToken&&pending.proofKey===proofKey)return pending.promise;
 const promise=(async()=>{
  const response=await fetcher('/api/browser-session',{method:'POST',credentials:'same-origin',headers:{authorization:'Bearer '+accessToken,'content-type':'application/json'},body:JSON.stringify(fingerprint?{fingerprint}:{}),signal:AbortSignal.timeout(15000)});
  const result=await response.json();
  if(!response.ok)throw Error(result.status==='invalid_cookie'?t("Eski tarayıcı anahtarı temizlendi. Tekrar dene.","The old browser key was cleared. Try again."):result.status==='cookie_required'?t("Bu oturumun tarayıcı anahtarı eksik veya değişmiş. Çıkış yapıp yeniden giriş yap.","This session’s browser key is missing or has changed. Sign out and sign in again."):t("Tarayıcı güvenlik oturumu hazırlanamadı. Tekrar deneyebilirsin.","Could not prepare the secure browser session. You can try again."));
  if(!['ok','blocked'].includes(result.status))throw Error(t("Tarayıcı güvenlik yanıtı doğrulanamadı.","The browser security response could not be verified."));
  return result;
 })();
 pending={token:accessToken,proofKey,promise};
 try{return await promise;}finally{if(pending?.promise===promise)pending=undefined;}
}
