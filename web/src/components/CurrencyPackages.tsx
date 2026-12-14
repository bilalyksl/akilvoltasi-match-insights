import { localizeCatalogText } from '../lib/catalogLocale';
import { getLocale } from '../lib/i18n';
import { t, useLanguage } from '../lib/i18n';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Coins, Gem } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { errorMessage } from '../services/progressionService';

interface CurrencyPackage {
  id: string; name: string; currency: 'coin' | 'gem'; amount: number;
  price_try: number | null;
  purchasable: boolean;
}
export default function CurrencyPackages() {
  useLanguage();
  const [packages, setPackages] = useState<CurrencyPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [salesEnabled,setSalesEnabled] = useState(false);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const result = await supabase.rpc('get_currency_catalog');
        if (result.error) throw result.error;
        if (!cancelled) { setPackages(result.data?.packages ?? []); setSalesEnabled(result.data?.sales_enabled===true); setError(''); }
      } catch (err) { if (!cancelled) setError(errorMessage(err)); }
      finally { if (!cancelled) setLoading(false); }
    }
    void load();
    const refresh = () => void load();
    window.addEventListener('focus', refresh);
    return () => { cancelled = true; window.removeEventListener('focus', refresh); };
  }, [retry]);
  return <section aria-label={t("Altın ve Gem paketleri", "Gold and Gem packages")} className="space-y-5">
    <div><h2 className="text-2xl font-black">{t("Altın ve Gem", "Gold and Gems")}</h2><p className="text-sm text-zinc-300 mt-2">{salesEnabled?t("Paketini seç, satın alma bilgilerini incele ve Shopier’de öde. Doğrulanmış ödeme hesabına otomatik yüklenir.", "Choose a package, review purchase details, and pay through Shopier. Verified payments are credited to your account automatically."):t("Satın alma şu anda kapalıdır.", "Purchases are currently unavailable.")}</p><Link className="text-neonCyan underline" to="/purchases">{t("Satın alımlarım ve teslimatlarım", "My purchases and deliveries")}</Link></div>
    <div className="currency-explainer"><p><strong>{t("Ne için kullanılır?", "What is it used for?")}</strong> {t("Ürün kartındaki para birimini kontrol et: Altın ve Gem bakiyeleri ayrıdır.", "Check the currency on the product card: Gold and Gem balances are separate.")}</p><p>{t("Önce istediğin kozmetiği veya sabotajı seç, sonra gereken bakiyeyi belirle. Oynamak için paket almak zorunda değilsin.", "Choose your cosmetic or sabotage first, then check the required balance. Buying a package is not required to play.")}</p><Link to="/menu#daily-arena" className="text-neonCyan underline">{t("Görevlerle bakiye kazan →", "Earn currency through missions →")}</Link></div>
    <div className="flex flex-wrap gap-4 text-sm text-neonCyan underline"><Link to="/yasal/mesafeli-satis">{t("Satış ve teslimat", "Sales and delivery")}</Link><Link to="/yasal/iptal-iade">{t("İptal ve iade", "Cancellation and refunds")}</Link><Link to="/yasal/iletisim">{t("Satıcı ve destek", "Seller and support")}</Link></div>
    {loading && <p role="status">{t("Paketler yükleniyor…", "Loading packages…")}</p>}
    {error && <p role="alert" className="text-neonPink">{t("Paketler yüklenemedi:", "Could not load packages:")} {error} <button className="underline" onClick={() => setRetry(value => value + 1)}>{t("Tekrar dene", "Try again")}</button></p>}
    {!loading && !error && !packages.length && <p>{t("Şu anda satışta paket bulunmuyor.", "No packages are currently for sale.")}</p>}
    {!loading && !error && <div className="currency-products grid sm:grid-cols-2 lg:grid-cols-3 gap-5">{packages.map(pack => {

      const Icon = pack.currency === 'coin' ? Coins : Gem;
      return <article key={pack.id} className="rounded-3xl border-4 border-black bg-cardPop p-5 space-y-4 shadow-[5px_5px_0_#000]">
        <Icon aria-hidden="true" className={`w-14 h-14 ${pack.currency === 'coin' ? 'text-neonYellow' : 'text-neonCyan'}`} />
        <h3 className="text-xl font-black">{localizeCatalogText(pack.name)}</h3>
        <p className="font-bold">{pack.amount.toLocaleString(getLocale())} {pack.currency === 'coin' ? t("Altın", "Gold") : 'Gem'}</p>
        <p className="text-sm text-zinc-300">{pack.price_try != null ? new Intl.NumberFormat(getLocale(), {style:'currency',currency:'TRY'}).format(pack.price_try) : t("Fiyat henüz belirlenmedi", "Price not yet set")}</p>
        {pack.purchasable&&salesEnabled&&pack.price_try!=null?<Link to={'/purchase?package='+encodeURIComponent(pack.id)} className="block text-center w-full rounded-xl bg-neonGreen text-black p-3 font-black">{t("Satın al", "Buy")}</Link>:<button disabled className="w-full rounded-xl bg-black text-zinc-400 p-3 font-black">{salesEnabled?t("YAKINDA", "COMING SOON"):t("SATIN ALMA KAPALI", "PURCHASING DISABLED")}</button>}
        <p className="text-xs text-zinc-400">{pack.purchasable && salesEnabled && pack.price_try != null ? t("Paket içeriği ve toplam tutar, ödeme öncesinde tekrar gösterilir.", "Package contents and the total amount are shown again before payment.") : t("Bu paket için şu anda ödeme başlatılamaz.", "Payment is currently unavailable for this package.")}</p>
      </article>;
    })}</div>}
  </section>;
}
