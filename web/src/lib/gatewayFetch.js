import {gatewayScope} from './gatewayPolicy.js';
export function createGatewayFetch({supabaseUrl,origin,enabled=true,fetcher=(...args)=>fetch(...args)}) {
 const upstream=new URL(supabaseUrl).origin;
 return async(input,init)=>{
  const request=new Request(input,init),url=new URL(request.url);
  if(!enabled||url.origin!==upstream||!url.pathname.startsWith('/rest/v1/'))return fetcher(request);
  const path=url.pathname.slice('/rest/v1'.length);
  if(!gatewayScope(path,request.method))return fetcher(request);
  const destination=new URL('/api/game-action',origin);
  destination.searchParams.set('path',path+url.search);
  return fetcher(destination,{method:request.method,headers:request.headers,body:await request.arrayBuffer(),signal:request.signal,credentials:'same-origin'});
 };
}
