import { t, useLanguage, getLocale } from '../lib/i18n';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import './solo-result-share.css';

type Props = { score: number; correct: number; total: number; category: string; guest: boolean };
export default function SoloResultShare({ score, correct, total, category, guest }: Props) {
  useLanguage();
 const [notice, setNotice] = useState('');
 const [busy, setBusy] = useState(false);
 const lock = useRef(false);
 const url = new URL('/guest?play=solo', window.location.origin).href;
 const text = t('{category} tek kişilik oyununda {total} soruda {score} puan yaptım. Sen kaç yaparsın?', 'I scored {score} points across {total} questions in solo {category}. What can you score?', {category,total,score});
 async function act(action: 'share' | 'copy' | 'image') {
  if(lock.current) return;
  lock.current=true;setBusy(true);setNotice('');
  try {
   if(action==='share' && typeof navigator.share==='function') {
    await navigator.share({title:t("AkılVoltası · Sen kaç yaparsın?", "AkılVoltası · What can you score?"),text,url});
    setNotice(t("Davet paylaşım ekranına iletildi.", "Invite sent to the sharing screen."));
   } else if(action==='image') {
    const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=630;
    const ctx=canvas.getContext('2d');if(!ctx) throw new Error(t("Kart oluşturulamadı.", "Could not create card."));
    ctx.fillStyle='#0b101d';ctx.fillRect(0,0,1200,630);
    ctx.fillStyle='#e4f58b';ctx.fillRect(50,50,7,530);
    ctx.font='bold 30px sans-serif';ctx.fillText('AkılVoltası',95,105);
    ctx.fillStyle='#b4c0d2';ctx.font='24px sans-serif';ctx.fillText(t("TEK KİŞİLİK OYUN · ", "SOLO GAME · ")+category.toLocaleUpperCase(getLocale()),95,165,1020);
    ctx.fillStyle='#e4f58b';ctx.font='bold 120px sans-serif';ctx.fillText(score+t(" PUAN", " POINTS"),90,315,1030);
    ctx.fillStyle='#f5f3eb';ctx.font='32px sans-serif';ctx.fillText(total+t(" soruda ", " questions, ")+correct+t(" doğru", " correct"),95,380);
    ctx.font='bold 48px sans-serif';ctx.fillText(t("Sen kaç yaparsın?", "What can you score?"),95,475);
    ctx.fillStyle='#b4c0d2';ctx.font='22px sans-serif';ctx.fillText(window.location.host+t(" / Ücretsiz oyna", " / Play for free"),95,555,1030);
    const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw new Error(t("Kart oluşturulamadı.", "Could not create card."));
    const asset=URL.createObjectURL(blob);const a=document.createElement('a');a.href=asset;a.download=t('akilvoltasi-tek-kisilik-sonuc.png','akilvoltasi-solo-result.png');a.click();setTimeout(()=>URL.revokeObjectURL(asset),1000);
    setNotice(t("Skor kartın indirildi. Davet bağlantısıyla birlikte paylaşabilirsin.", "Score card downloaded. Share it with your invite link."));
   } else {
    await navigator.clipboard.writeText(text+' '+url);
    setNotice(t("Skorun ve davet bağlantısı kopyalandı.", "Your score and invite link were copied."));
   }
  } catch(error) {
   setNotice(error instanceof DOMException && error.name==='AbortError' ? t("Paylaşım iptal edildi.", "Sharing cancelled.") : t("İşlem tamamlanamadı. Davet bağlantısını aşağıdaki alandan kopyalayabilirsin.", "Could not complete the action. Copy the invite link below."));
  } finally {lock.current=false;setBusy(false);}
 }
 return <section className="solo-share" aria-label={t("Sonucunu paylaş", "Share your result")}>
  <p className="solo-share__eyebrow">{t("BU KEZ ARKADAŞIN DENESİN", "LET YOUR FRIEND TRY")}</p><h3>{t("Sen kaç yaparsın?", "What can you score?")}</h3>
  <p>{t("Skorunu paylaş, arkadaşını ücretsiz bir tura davet et. Her turda sorular yeniden seçilir; bu bir aynı sorular düellosu değildir.", "Share your score and invite a friend to a free round. Questions are selected again each round; this is not a duel using the same questions.")}</p>
  <div className="solo-share__actions">{typeof navigator.share==='function' && <button disabled={busy} onClick={()=>void act('share')}>{t("Arkadaşına meydan oku", "Challenge a friend")}</button>}<button disabled={busy} onClick={()=>void act('copy')}>{t("Skoru ve daveti kopyala", "Copy score and invite")}</button><button disabled={busy} onClick={()=>void act('image')}>{t("Skor kartını indir", "Download score card")}</button></div>
  <label>{t("Davet bağlantısı", "Invite link")}<input readOnly value={url} onFocus={event=>event.currentTarget.select()} /></label>
  {notice && <p role="status">{notice}</p>}
  <div className="solo-share__next"><strong>{t("Bilgin hazır. Sırada beklenmedik hamleler var.", "Your knowledge is ready. Unexpected moves are next.")}</strong><p>{t("Çok oyunculu maçlarda sabotajlarla rakibinin planını boz.", "Disrupt your opponents with sabotage in multiplayer matches.")}</p><Link to={guest ? '/auth?tab=register' : '/store?tab=sabotage'}>{guest ? t("Hesap oluştur, sabotajları keşfet →", "Create account and explore sabotage →") : t("Sabotajları ücretsiz dene →", "Try sabotage for free →")}</Link></div>
 </section>;
}
