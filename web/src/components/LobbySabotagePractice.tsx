import { t, useLanguage } from '../lib/i18n';
import { useState } from 'react';
import GiftPackage from './GiftPackage';
import './lobby-sabotage-practice.css';

function PracticeRound() {
  useLanguage();
  const [round, setRound] = useState(0);
  const [decision, setDecision] = useState<'waiting' | 'opened' | 'skipped'>('waiting');
  const [expiresAt, setExpiresAt] = useState(() => new Date(Date.now() + 20000).toISOString());
  const gain = round % 2 === 0;
  const restart = () => {
    setRound(value => value + 1);
    setDecision('waiting');
    setExpiresAt(new Date(Date.now() + 20000).toISOString());
  };
  return <div className="lobby-practice__body">
    <p>{t("Arkadaşların gelirken hamleni dene. Bu prova yalnızca sana görünür; lobiden ayrılmazsın.", "Practice while your friends arrive. Only you see this practice; you stay in the lobby.")}</p>
    <div className="lobby-practice__score">{t("Örnek başlangıç puanın", "Your sample starting score")} <strong>300</strong><span>{t("Bu tur:", "This round:")} {gain ? t("kazanç", "gain") : t("kayıp", "loss")} {t("örneği", "example")}</span></div>
    {decision === 'skipped' ? <p role="status">{t("Paketi pas geçtin. Örnek puanın 300 kaldı; açılmayan paket etki etmez.", "You skipped the package. Your sample score stays at 300; unopened packages have no effect.")}</p> :
      <GiftPackage key={round} usageId={'lobby-practice-' + round} expiresAt={expiresAt} serverOffset={0} amount={100} attackerName={t("Hayali rakibin", "Your practice opponent")} onOpen={async () => {
        setDecision('opened');
        return {usage_id:'lobby-practice-' + round, opened_at:new Date().toISOString(), actual_score_delta:gain ? 100 : -100, rolled_score_delta:gain ? 100 : -100, score:gain ? 400 : 200};
      }}/>
    }
    <div className="lobby-practice__actions">
      {decision === 'waiting' && <button type="button" onClick={() => setDecision('skipped')}>{t("Kutuyu açmadan geç", "Skip without opening")}</button>}
      <button type="button" onClick={restart}>{decision === 'waiting' ? t("Diğer sonucu dene", "Try the other outcome") : t("Bir tur daha dene", "Try another round")}</button>
    </div>
    <p className="lobby-practice__note">{t("Ücretsiz prova · Altının, envanterin ve maç puanın değişmez. Burada iki sonucu sırayla gösteriyoruz. Örnek paket: %50 +100 / %50 −100 puan. Gerçek maçta sonuç rastgeledir; güncel değerler gelen kutuda yazar.", "Free practice · Your Gold, inventory, and match score do not change. We alternate the two outcomes here. Sample package: 50% +100 / 50% −100 points. Real match results are random; current values appear on the received box.")}</p>
  </div>;
}

export default function LobbySabotagePractice() {
  useLanguage();
  const [open, setOpen] = useState(false);
  return <details className="lobby-practice" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary><span>{t("Beklerken sabotaj provası", "Sabotage practice while waiting")}</span><small>{t("Hediye mi, tuzak mı? Ücretsiz dene", "Gift or trap? Try for free")}</small></summary>
    {open && <PracticeRound/>}
  </details>;
}
