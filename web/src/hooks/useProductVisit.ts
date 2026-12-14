import { useEffect } from 'react';
import { useAuth } from '../components/AuthBootstrap';
import { supabase } from '../lib/supabaseClient';
const sent=new Set<string>();
export function useProductVisit(screen:'menu'|'shop'|'arena'){
 const {user}=useAuth();
 useEffect(()=>{if(!user||user.is_anonymous)return;const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul'}).format(new Date()),key=user.id+':'+day+':'+screen;if(sent.has(key))return;sent.add(key);void supabase.rpc('record_product_visit',{p_screen:screen}).then(({error})=>{if(error)sent.delete(key);});},[user?.id,screen]);
}
