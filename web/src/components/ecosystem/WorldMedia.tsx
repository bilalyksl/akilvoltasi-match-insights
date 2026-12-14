import { t, useLanguage } from '../../lib/i18n';
export interface Media {type:'image'|'audio';src:string;alt:string}
export default function WorldMedia({media}:{media?:Media}){
  useLanguage();if(!media||!/^\/world-media\/[a-z0-9-]+\.(svg|wav)$/.test(media.src))return null;return <figure className="world-media">{media.type==='image'?<img src={media.src} alt={media.alt} width="320" height="200"/>:<><audio controls preload="none" src={media.src} aria-label={t("Soru için kısa ses", "Short audio for the question")}/><details><summary>{t("Sesin metin karşılığı", "Audio transcript")}</summary><p>{media.alt}</p></details></>}</figure>}
