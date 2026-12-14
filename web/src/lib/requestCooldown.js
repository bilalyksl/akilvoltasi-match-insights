const listeners=new Set();
let state={identity:'',until:0};
export function publishCooldown(identity,until){if(state.identity===identity&&state.until>=until)return;state={identity,until};for(const listener of listeners)listener();}
export function clearCooldown(){state={identity:'',until:0};for(const listener of listeners)listener();}
export const subscribeCooldown=listener=>{listeners.add(listener);return()=>listeners.delete(listener);};
export const getCooldown=()=>state;
