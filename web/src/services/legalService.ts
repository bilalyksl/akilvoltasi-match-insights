import release from '../config/legal-release.json';
import meta from '../config/legal-release-meta.json';
export { release, meta };
export interface LegalRelease {version:string;published_date:string;membership_statement:string;notice_statement:string;purchase_statements?:string[];documents:Record<string,{title:string;sections:{title:string;text:string}[]}>}
export function downloadLegal(data:LegalRelease, receipt?:Record<string,unknown>) {
 const text=[`AkılVoltası | ${data.version}`,receipt ? JSON.stringify(receipt,null,2) : '',...(data.purchase_statements??[]), ...Object.values(data.documents).flatMap(doc=>[doc.title,...doc.sections.map(s=>s.title+'\n'+s.text)])].join('\n\n');
 const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=`akilvoltasi-yasal-${data.version}.txt`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
