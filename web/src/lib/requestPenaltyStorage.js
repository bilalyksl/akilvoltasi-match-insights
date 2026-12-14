const prefix='av:request-wait:v1:';
export const storageKey=identity=>prefix+identity;
export function browserStorage(){try{return globalThis.localStorage;}catch{return null;}}
export function readPenalty(identity,storage=browserStorage(),now=Date.now()){
 try{
  const data=JSON.parse(storage?.getItem(storageKey(identity))??'null');
  if(!data||data.version!==1)return null;
  const future=v=>Number.isFinite(v)&&v>now&&v<=now+3600000;
  return {version:1,accountUntil:future(data.accountUntil)?data.accountUntil:0,
   endpoints:(Array.isArray(data.endpoints)?data.endpoints:[]).filter(e=>typeof e.key==='string'&&e.key.length<512&&/^(GET|HEAD|POST|PUT|PATCH|DELETE):\/rest\/v1\//.test(e.key)).slice(0,100).map(e=>({key:e.key,until:future(e.until)?e.until:0,level:Number.isInteger(e.level)&&e.level>=0&&e.level<=4?e.level:-1,at:Number.isFinite(e.at)&&e.at<=now&&e.at>now-86400000?e.at:0})).filter(e=>e.until||e.at)};
 }catch{return null;}
}
export function writePenalty(identity,data,storage=browserStorage()){
 try{storage?.setItem(storageKey(identity),JSON.stringify({version:1,...data}));}catch{}
}
export function restorePenalty(identity,now=Date.now()){
 const data=readPenalty(identity,undefined,now);
 return Math.max(data?.accountUntil??0,...(data?.endpoints??[]).map(e=>e.until));
}
