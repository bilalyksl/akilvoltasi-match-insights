import { localizeLegalRelease } from '../lib/legalLocale';
import { t, useLanguage } from '../lib/i18n';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import NeonLayout from '../components/NeonLayout';
import { release, downloadLegal, type LegalRelease } from '../services/legalService';
import { supabase } from '../lib/supabaseClient';
import { errorMessage } from '../services/progressionService';
export default function Legal(){
  const language = useLanguage();
 const {slug=''}=useParams();const [params]=useSearchParams();const version=params.get('version')||release.version;
 const [archive,setArchive]=useState<LegalRelease|null>(null);const [error,setError]=useState('');
 useEffect(()=>{let active=true;setArchive(null);setError('');if(version===release.version)return;
  void (async()=>{try{const r=await supabase.from('legal_releases').select('snapshot').eq('version',version).single();if(r.error)throw r.error;const d=JSON.parse(r.data.snapshot) as LegalRelease;if(active)setArchive(d);}catch(e){if(active)setError(errorMessage(e));}})();return()=>{active=false;};
 },[version]);
 const data:LegalRelease|null=version===release.version?release:archive;
 const doc=data ? localizeLegalRelease(data, language).documents[slug] : undefined;
 return <NeonLayout><main className="w-full max-w-3xl mx-auto p-4 md:p-8 space-y-5 flex-1">
  <Link to="/menu" className="text-neonCyan">{t("← Ana menü", "← Main menu")}</Link>
  {error&&<p role="alert">{t("Belge yüklenemedi:", "Could not load document:")} {error}</p>}
  {!data&&!error&&<p role="status">{t("Belge yükleniyor…", "Loading document…")}</p>}
  {data&&!doc&&<p role="alert">{t("Bu sürümde belge bulunamadı.", "Document not found in this version.")}</p>}
  {data&&doc&&<><h1 className="text-3xl font-black">{doc.title}</h1><p className="text-xs text-zinc-400">{t("Sürüm", "Version")} {data.version} {t("· Yayım:", "· Published:")} {data.published_date}</p>
  <p className="border border-neonYellow/40 bg-neonYellow/10 rounded-xl p-4 text-sm text-neonYellow">{t("Üyelik kabulü satış onayı değildir. Satışa açık paketlerin fiyatı ve siparişe özel bilgileri ödeme öncesinde ayrıca sunulur.", "Membership acceptance is not purchase consent. Prices and order-specific information for available packages are provided separately before payment.")}</p>
  <button onClick={()=>downloadLegal(data)} className="text-neonCyan underline">{t("Bu sürümdeki metinleri indir", "Download this version's documents")}</button>
  {doc.sections.map(s=><section key={s.title} className="bg-cardPop rounded-2xl p-5 space-y-3"><h2 className="text-xl font-bold text-neonCyan">{s.title}</h2><p className="text-zinc-300 leading-relaxed whitespace-pre-wrap">{s.text}</p></section>)}
  <div className="flex flex-wrap gap-4 text-neonCyan text-sm"><a href="mailto:help@example.invalid">help@example.invalid</a><Link to="/legal-account">{t("Onaylarım ve başvurularım", "My consents and requests")}</Link></div>
  </>}
 </main></NeonLayout>;
}
