import { t, useLanguage, getLocale } from '../lib/i18n';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout, { AdminFeedback } from '../components/admin/AdminLayout';
import { useArenaRpc } from '../hooks/useArenaRpc';
import { commerce } from '../config/commerce';
interface Order {
  order_id: string; payment_status: 'paid'|'unpaid'; currency: string; total_minor: number;
  buyer_email: string|null; ordered_at: string; received_at: string;
  line_items: {product_id:string;title:string;quantity:number;total_minor:number}[];
  delivery_status:string;delivery_reason:string|null;user_id:string|null;delivered_amount:number|null;delivered_currency:string|null;
}
const money = (minor:number, currency:string) => (minor/100).toLocaleString(getLocale(),{style:'currency',currency});
export default function AdminShopier() {
  useLanguage();
  const [offset,setOffset] = useState(0);
  const {data,error,ready,load,act,busy} = useArenaRpc<Order[]>('admin_shopier_orders',{p_offset:String(offset)});
  const [matching,setMatching]=useState<string|null>(null),[notice,setNotice]=useState('');
  return <AdminLayout title={t("SHOPIER SİPARİŞLERİ", "SHOPIER ORDERS")}>
    <p className="text-sm text-zinc-300">{t("Doğrulanmış Shopier ödemeleri, satın alma kodu ve paket bilgileri eşleştiğinde otomatik teslim edilir. Eşleşmeyen siparişler inceleme bekler; yeniden ödeme istemeden önce Shopier kaydını kontrol et.", "Verified Shopier payments are delivered automatically when purchase codes and package details match. Unmatched orders await review; check the Shopier record before asking for another payment.")}</p><Link to="/admin/packages" className="text-neonCyan underline">{t("Paketleri ve fiyatları yönet", "Manage packages and prices")}</Link>
    <div className="flex flex-wrap gap-5"><a href={commerce.shopierUrl} target="_blank" rel="noopener noreferrer" className="text-neonCyan underline">{t("Shopier mağazası ↗", "Shopier store ↗")}</a><button onClick={()=>void load()} className="text-neonGreen font-black">{t("Siparişleri yenile", "Refresh orders")}</button></div>
    <AdminFeedback ready={ready} error={error} loading={t("Siparişler yükleniyor…", "Loading orders…")} retry={load}/>
    {notice&&<p role="status">{notice}</p>}

    {ready && !error && data?.length === 0 && <p role="status" className="rounded-2xl bg-cardPop p-6">{t("Henüz kaydedilmiş sipariş yok. Shopier webhook bağlantısı etkinleştirildikten sonra yeni siparişler burada görünür.", "No recorded orders yet. New orders appear here after the Shopier webhook connection is enabled.")}</p>}
    {!error && data?.map(order => <article key={order.order_id} className="bg-cardPop rounded-2xl border border-white/20 p-5 space-y-3 break-words">
      <div className="flex flex-wrap justify-between gap-3"><h2 className="font-black">{t("Sipariş #", "Order #")}{order.order_id}</h2><strong className="text-neonYellow">{money(order.total_minor,order.currency)}</strong></div>
      <p className="text-sm">{order.payment_status==='paid'?t("Ödeme alındı", "Payment received"):t("Ödeme alınmadı", "Payment not received")} · <span className={order.delivery_status==='delivered'?'text-neonGreen':'text-neonPink'}>{order.delivery_status==='delivered'?t("Teslim edildi", "Delivered"):order.delivery_reason??t("Eşleştirme bekliyor", "Awaiting match")}</span></p>
      {order.user_id&&<p className="text-sm break-all">{t("Hesap:", "Account:")} {order.user_id} · {order.delivered_amount} {order.delivered_currency==='coin'?t("altın", "gold"):t("gem", "gems")}</p>}
      <p className="text-xs text-zinc-400">{new Date(order.ordered_at).toLocaleString(getLocale())} · {order.buyer_email || t("E-posta bildirilmedi", "No email provided")}</p>
      <ul className="space-y-2">{order.line_items.map((item,index)=><li key={index} className="rounded-xl bg-black p-3 text-sm">{item.quantity} × {item.title}<span className="block text-xs text-zinc-400">{t("Ürün #", "Product #")}{item.product_id} · {money(item.total_minor,order.currency)}</span></li>)}</ul>
      {order.delivery_status!=='delivered'&&<button onClick={()=>setMatching(order.order_id)} className="text-neonCyan underline">{t("İncelenen siparişi eşleştir", "Match reviewed order")}</button>}
    </article>)}
    {matching&&<form className="bg-cardPop border-2 border-neonPink rounded-xl p-5 space-y-3" onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const result=await act('admin_match_shopier_order',{p_order_id:matching,p_checkout_id:f.get('checkout'),p_reason:f.get('reason')});if(result!==undefined){setMatching(null);setNotice(result==='delivered'?t("Sipariş eşleştirildi ve bakiye teslim edildi.", "Order matched and balance credited."):t("Tutar, ürün veya onay koşulları eşleşmedi. İnceleme gerekçesini kontrol edin.", "Amount, product or consent conditions did not match. Check the review reason."));}}}><h2 className="font-black">{t("Sipariş #", "Order #")}{matching} {t("· Eşleştirme", "· Matching")}</h2><p>{t("Alıcının Shopier siparişini ve hedef hesabını destek başvurusuyla doğrula. Üyenin indirdiği sözleşmedeki satın alma kayıt ID’sini kullan. Bu işlem eşleşirse gerçek bakiye yükler; ürün, fiyat ve ayrı onay kontrolleri korunur.", "Verify the buyer's Shopier order and target account through a support request. Use the purchase record ID in the member's downloaded agreement. A match credits real currency; product, price and separate consent checks remain enforced.")}</p><label className="block">{t("Satın alma kayıt ID", "Purchase record ID")}<input name="checkout" required className="bg-black block w-full p-3 rounded-xl"/></label><label className="block">{t("Doğrulama gerekçesi", "Verification reason")}<textarea name="reason" required minLength={10} maxLength={500} className="bg-black block w-full p-3 rounded-xl"/></label><button disabled={busy} className="text-neonGreen">{busy?t("Eşleştiriliyor…", "Matching…"):t("Doğruladım, eşleştir ve teslim et", "Verified: match and deliver")}</button><button type="button" disabled={busy} className="ml-4" onClick={()=>setMatching(null)}>{t("Vazgeç", "Cancel")}</button></form>}
    <div className="flex gap-5"><button disabled={!offset||!ready||busy||!!error} onClick={()=>setOffset(Math.max(0,offset-50))} className="text-neonCyan disabled:opacity-40">{t("Önceki", "Previous")}</button><span>{t("Sayfa", "Page")} {offset/50+1}</span><button disabled={!ready||busy||!data || data.length<50 || !!error} onClick={()=>setOffset(offset+50)} className="text-neonCyan disabled:opacity-40">{t("Sonraki", "Next")}</button></div>
  </AdminLayout>;
}
