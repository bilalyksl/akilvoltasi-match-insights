import type {TournamentState} from '../../types/tournament';
import {getLanguage} from '../../lib/i18n';
export function tournamentNextStep(data:TournamentState):string {
 if(getLanguage()==='en')return englishNextStep(data);
 const t=data.tournament,bank=data.bank??[];
 if(t.status==='draft'){
 const missing:number[]=[];for(let n=1;n<=20;n++)if(!bank.some(q=>q.stage==='qualifying'&&q.round===n&&q.seat===0))missing.push(n);
 if(missing.length)return `Soru kasasında eksik eleme soruları: ${missing.join(', ')}. Aşama olarak Eleme, koltuk olarak Ortak soru seçerek ekle veya tam JSON paketini içe aktar; ardından kaydet.`;
 for(let r=1;r<=t.final_rounds;r++)for(const seat of t.final_mode==='classic'?[0]:[1,2,3,4])if(!bank.some(q=>q.stage==='final'&&q.round===r&&q.seat===seat))return `Final soru setinde ${r}. tur / ${seat===0?'ortak soru':seat+'. finalist'} eksik. Soru kasasından ekleyip kaydet.`;
 if(!bank.some(q=>q.stage==='tiebreak'&&q.round===1&&q.seat===0))return 'En az bir eşitlik sorusu gerekli. Soru kasasında Eşitlik, 1. tur, Ortak soru seç ve kaydet.';
 return 'Soru seti sayısal olarak tamam. Soruları ve ödülleri son kez kontrol edip Kayıtları aç ve soruları kilitle işlemini uygula.';
 }
 if(t.status==='registration')return data.registered<4?`Şu an ${data.registered} kayıtlı oyuncu var; ${4-data.registered} kişi daha gerekli. Davetler bölümünden bağlantı paylaş veya kullanıcı adına bildirim gönder. Kontenjanın dolması gerekmez.`:`${data.registered} oyuncu hazır. Kontenjanı veya planlanan saati beklemeden Elemeyi başlatabilirsin. Kayıtlar kapanır ve herkeste 10 saniyelik ortak geri sayım başlar.`;
 if(t.status==='qualifying')return 'Oyuncuların 20 soruyu bitirmesini veya eleme süresinin dolmasını bekle. Sonra Elemeyi bitir işlemi ilk dört kişiyi ve varsa iki yedeği seçer.';
 if(t.status==='preparation')return 'Canlı yayın bölümünde dört finalistin kamerasını ve kadrajını kontrol et. Her finalist Kadrajım hazır düğmesine basmalı; ardından Canlı finali başlat.';
 if(t.status==='final'&&t.round>t.final_rounds&&!t.deadline)return 'Tüm final turları tamamlandı. Finali sonuçlandır düğmesini kullan; eşitlik varsa sistem düelloya geçer.';
 if(t.status==='final'||t.status==='tiebreak')return t.deadline?'Soru açık. Cevaplar tamamlanınca veya süre dolunca Sonraki yarışmacı / tur (eşitlikte Yanıtları kilitle) ile ilerle.':'Soruyu aç ile devam et. Tüm final turları bittiyse Finali sonuçlandır; eşitlikte Eşitliği değerlendir kullan.';
 return t.status==='cancelled'?'Turnuva iptal edildi. Alınmış ve daha önce iade edilmemiş kayıt ücretleri geri verildi. Yeni bir turnuva veya ücretsiz prova oluşturabilirsin.':'Turnuva tamamlandı. Sonuçlar ve ödüller kaydedildi; yeni bir deneme için ücretsiz prova oluşturabilirsin.';
}
export function tournamentErrorHelp(error:string):string {
 if(getLanguage()==='en')return englishErrorHelp(error);
 if(/Eleme için 1|Final soru seti|eşitlik sorusu|tekrar eden soru|kategori ve zorluk/.test(error))return 'Soru kasasını aç. Eksik aşama/tur/koltuğu tamamla, tekrar eden soruları değiştir; Soru kasasını ve ödülleri kaydet düğmesine basıp tekrar dene.';
 if(/ileri tarih|kayıt bitiş|kayıt kapalı|Kayıt kapalı|kayıt kapandı/i.test(error))return 'Kayıt bitiş saatini ve turnuvanın aşamasını kontrol et. Süresi geçmiş taslak veya kayıt için Hazırlık ve akış bölümündeki Kayıt bitiş saatini değiştir seçeneğini kullan; başlamış elemeye yeni kayıt alınmaz.';
 if(/Soru açılamıyor|Önce soruyu aç|Bu tur için soru/.test(error))return 'Açık soru varsa önce yanıtları veya süreyi bekleyip sonraki tura geç. Soru yoksa Soruyu aç; son tur bittiyse Finali sonuçlandır kullan.';
 if(/Eleme henüz bitmedi/.test(error))return 'Katılımcı listesindeki tamamlanan cevapları kontrol et. Herkes 20 soruyu bitirdiğinde veya sayaç sıfırlandığında tekrar dene.';
 if(/Yetersiz altın/.test(error))return 'Oyuncunun bakiyesi giriş ücretini karşılamalı. Ücretsiz denemek için prova turnuvası kullan.';
 if(/kadraj|hazır/i.test(error))return 'Canlı yayın bölümünde hazır olmayan finalistleri kontrol et. Kamera bağlantısı kurulmalı ve oyuncu Kadrajım hazır seçeneğini onaylamalı.';
 return 'Yukarıdaki gerekçeyi ve Hazırlık ve akış bölümündeki sonraki adımı kontrol et. Bağlantı hatasında ekranı yenile; işlem kaydından son işlemin uygulanıp uygulanmadığına bak.';
}

function englishNextStep(data:TournamentState):string {
 const tournament=data.tournament,bank=data.bank??[];
 if(tournament.status==='draft'){
  const missing:number[]=[];
  for(let n=1;n<=20;n++)if(!bank.some(q=>q.stage==='qualifying'&&q.round===n&&q.seat===0))missing.push(n);
  if(missing.length)return `Missing qualifying questions: ${missing.join(', ')}. Add them with Qualifying as the stage and Shared question as the seat, or import a complete JSON pack; then save.`;
  for(let r=1;r<=tournament.final_rounds;r++)for(const seat of tournament.final_mode==='classic'?[0]:[1,2,3,4])if(!bank.some(q=>q.stage==='final'&&q.round===r&&q.seat===seat))return `The final question set is missing round ${r} / ${seat===0?'shared question':`finalist ${seat}`}. Add it to the question bank and save.`;
  if(!bank.some(q=>q.stage==='tiebreak'&&q.round===1&&q.seat===0))return 'At least one tiebreak question is required. In the question bank, select Tiebreak, round 1 and Shared question, then save.';
  return 'The question count is complete. Review the questions and rewards, then select Open registration and lock questions.';
 }
 if(tournament.status==='registration')return data.registered<4?`There are ${data.registered} registered players; ${4-data.registered} more are needed. Share a link or send a username invitation from Invitations. You do not need to fill every seat.`:`${data.registered} players are ready. You can start qualifying without waiting for full capacity or the scheduled time. Registration closes and a shared 10-second countdown begins.`;
 if(tournament.status==='qualifying')return 'Wait for players to finish the 20 questions or for qualifying time to expire. End qualifying then selects the top four players and up to two reserves.';
 if(tournament.status==='preparation')return 'Check all four finalists’ cameras and framing in Live broadcast. Each finalist must select My camera is ready; then start the live final.';
 if(tournament.status==='final'&&tournament.round>tournament.final_rounds&&!tournament.deadline)return 'All final rounds are complete. Select Finish the final; a tie starts a duel.';
 if(tournament.status==='final'||tournament.status==='tiebreak')return tournament.deadline?'The question is open. Once answers are complete or time expires, select Next competitor / round (Lock answers for a tiebreak).':'Select Open question to continue. Once all final rounds are complete, select Finish the final; for a tiebreak, use Resolve the tiebreak.';
 return tournament.status==='cancelled'?'The tournament was canceled. Entry fees that had not already been refunded were returned. You can create a new tournament or a free rehearsal.':'The tournament is complete. Results and rewards are saved; create a free rehearsal for another trial.';
}
function englishErrorHelp(error:string):string {
 if(/Eleme için 1|Final soru seti|eşitlik sorusu|tekrar eden soru|kategori ve zorluk/.test(error))return 'Open the question bank. Complete missing stages, rounds or seats and replace duplicate questions. Save the question bank and rewards, then retry.';
 if(/ileri tarih|kayıt bitiş|kayıt kapalı|Kayıt kapalı|kayıt kapandı/i.test(error))return 'Check the registration deadline and tournament stage. For expired drafts or registrations, use Change registration deadline under Preparation and flow. No new registrations are accepted after qualifying starts.';
 if(/Soru açılamıyor|Önce soruyu aç|Bu tur için soru/.test(error))return 'If a question is open, wait for answers or time to expire before advancing. Otherwise, select Open question; after the last round, select Finish the final.';
 if(/Eleme henüz bitmedi/.test(error))return 'Check completed answers in the participant list. Retry when everyone has finished 20 questions or the timer reaches zero.';
 if(/Yetersiz altın/.test(error))return 'The player needs enough gold for the entry fee. Use a rehearsal tournament for a free trial.';
 if(/kadraj|hazır/i.test(error))return 'Check finalists who are not ready in Live broadcast. Their camera must be connected and they must confirm My camera is ready.';
 return 'Check the reason above and the next step under Preparation and flow. If the connection fails, refresh and check the action log to see whether the last action was applied.';
}
