import { t, useLanguage } from '../lib/i18n';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Gamepad2, Timer, Coins, ArrowUpRight, Zap, Users, Trophy, Palette, HelpCircle, Gift } from 'lucide-react';
import NeonLayout, { neonButton } from '../components/NeonLayout';
import TrialQuiz from '../components/TrialQuiz';
import InstallApp from '../components/InstallApp';
import { useAuth } from '../components/AuthBootstrap';
import './PlayerExperience.css';
const modes = [
  { get title() { return t("Klasik", "Classic"); }, icon: Gamepad2, color: 'text-neonPink', get text() { return t("Aynı soru, aynı heyecan. Doğru cevabı bul ve arkadaşlarını geride bırak.", "Same question, shared excitement. Find the right answer and outscore your friends."); }, get detail() { return t("İLK MAÇ İÇİN İYİ BİR BAŞLANGIÇ", "A GREAT PLACE TO START"); } },
  { get title() { return t("Ben Bilirim", "Word Arena"); }, icon: HelpCircle, color: 'text-neonCyan', get text() { return t("Harfini seç, kelimeyi çöz. Her açılan harfle puanın azalırken kararını ver.", "Pick a letter and solve the word. Each revealed letter reduces your score—choose your moment."); }, get detail() { return t("KELİME BİLGİSİ · CANLI REKABET", "WORD KNOWLEDGE · LIVE COMPETITION"); } },
  { title: 'Speedrun', icon: Timer, color: 'text-neonGreen', get text() { return t("Sıra beklemek yok. Soruları kendi hızında çöz, süre dolmadan farkı aç.", "No waiting your turn. Answer at your own pace and build a lead before time runs out."); }, get detail() { return t("KENDİ TEMPON · ORTAK HEDEF", "YOUR PACE · SHARED GOAL"); } },
  { get title() { return t("Risk Zinciri", "Risk Chain"); }, icon: Zap, color: 'text-neonYellow', get text() { return t("Bilgine ne kadar güveniyorsun? Riskini seç, önerilen yanıtı değerlendir.", "How confident are you? Choose your risk and judge the suggested answer."); }, get detail() { return t("BİLGİ + KARAR VERME", "KNOWLEDGE + DECISION MAKING"); } },
];
export default function Landing() {
  useLanguage();
  const { user } = useAuth();
  const location = useLocation();
  const tab = new URLSearchParams(location.search).get('tab');
  if (tab === 'login' || tab === 'register') return <Navigate to={`/auth?tab=${tab}`} replace />;
  if (tab === 'guest' || tab === 'play' || location.hash.startsWith('#auth')) return <Navigate to="/guest" replace />;
  return <NeonLayout back={false}>
    <main className="arena-showcase studio-landing flex-1 w-full max-w-[1500px] mx-auto p-4 md:p-8 space-y-12">
      <section className="experience-hero grid lg:grid-cols-2 gap-8 lg:gap-12 items-center rounded-3xl p-2 md:p-7">
        <div className="space-y-6 py-4">
          <span className="inline-flex items-center gap-2 bg-black text-neonGreen px-3 py-2 rounded-full text-xs font-black tracking-wider"><Zap size={15} /> {t("ARKADAŞLARINLA CANLI BİLGİ YARIŞMASI", "LIVE TRIVIA WITH FRIENDS")}</span>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tighter leading-[1.02]">{t("Bilgini konuştur.", "Show what you know.")}<br /><span className="text-neonGreen">{t("Planlarını boz.", "Disrupt their plans.")}</span></h1>
          <p className="text-zinc-300 text-base md:text-lg max-w-lg leading-relaxed">{t("Sadece soru çözme. Arkadaşlarınla yarış, beklenmedik bir sabotajla oyunun yönünü değiştir. Üye olmadan üç soruyu çöz ve sürpriz kutuyu dene.", "Go beyond trivia. Compete with friends and turn the game around with surprise sabotage. Try three questions and a mystery box without signing up.")}</p>
          <div className="flex flex-col sm:flex-row gap-3">
            <a href="#dene" className={neonButton + ' growth-trial-primary'}>{t("Önce 3 soruda dene", "Try 3 questions first")} <ArrowUpRight size={20} /></a>
            <Link to={user ? '/solo' : '/guest?play=solo'} className={neonButton}>{t("Tek başına oyna", "Play solo")} <Gamepad2 size={20} /></Link>
            <Link to={user ? user.is_anonymous ? '/guest' : '/menu' : '/auth'} className="growth-account-link">{user ? t("OTURUMUNA DEVAM ET", "CONTINUE YOUR SESSION") : t("ÜYE OL / GİRİŞ YAP", "SIGN UP / SIGN IN")}</Link>
          </div>
          <Link to="/guest" className="inline-flex items-center gap-2 font-black text-sm text-white underline underline-offset-4">{t("MİSAFİR OLARAK KATIL", "JOIN AS GUEST")} <ArrowUpRight size={16} /></Link>
          <p className="text-xs text-zinc-400">{t("Tek başına dört modu da ücretsiz oynayabilirsin; lobi kodu gerekmez. Arkadaşlarının lobisine misafir olarak katılabilir, üye olarak kendi odanı kurabilirsin.", "Play all four modes solo for free, without a lobby code. Join friends as a guest or create an account to host your own room.")}</p>
          <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-white/10 pt-5 text-sm text-zinc-300"><span><strong className="text-white">4</strong> {t("oyun modu", "game modes")}</span><span><strong className="text-white">{t("Senin", "Your")}</strong> {t("arkadaşların", "friends")}</span><span><strong className="text-white">{t("Sürpriz", "Surprise")}</strong> {t("hamleler", "moves")}</span></div>
        </div>
        <TrialQuiz arenaPath={user && !user.is_anonymous ? '/menu' : '/auth?tab=register'} />
      </section>
      <section className="studio-sabotage-story" aria-labelledby="sabotage-story-title">
        <div className="studio-gift-scene" aria-hidden="true"><span className="studio-gift-orbit" /><Gift size={80} strokeWidth={1} /><span className="studio-gift-plus">+ ?</span><span className="studio-gift-minus">− ?</span></div>
        <div><p className="studio-eyebrow">{t("BİZİM OYUNUMUZDA SÜRPRİZ VAR", "EXPECT THE UNEXPECTED")}</p><h2 id="sabotage-story-title">{t("Bir hediye.", "One gift.")}<br />{t("İki ihtimal.", "Two possibilities.")}</h2><p>{t("Rakibinden gelen kutu masum görünüyor. Açtığında puanın artabilir de azalabilir de. Merakına mı güveneceksin, mevcut puanına mı?", "Your opponent's box looks harmless. Opening it could increase or reduce your score. Will you follow your curiosity or protect your points?")}</p><span className="studio-story-caption"><Gift size={15} /> {t("Sabotaj Paketi · Açma kararı sende", "Sabotage Package · You decide whether to open it")}</span></div>
      </section>
      <section aria-label={t("Nasıl oynanır?", "How to play")} className="grid md:grid-cols-3 gap-4">
        {[['01',t("Odanı kur", "Create your room"),t("Bir mod seç ve sana uygun oda ayarlarını belirle.", "Pick a mode and customize your room settings.")],['02',t("Ekibini çağır", "Invite your friends"),t("Lobi bağlantısını paylaş. Arkadaşların kodla da katılabilir.", "Share the lobby link. Friends can also join with the code.")],['03',t('Hamleni yap','Make your move'),t("Bilgini göster, sabotajın zamanını seç ve maçın gidişatını değiştir.", "Show your knowledge, time your sabotage, and change the course of the match.")]].map(([n,title,text])=><article key={n} className="bg-cardPop border-2 border-black rounded-2xl p-5"><span className="text-neonPink text-xs font-black">{n}</span><h2 className="font-black text-xl my-2">{title}</h2><p className="text-sm text-zinc-300">{text}</p></article>)}
      </section>
      <section aria-labelledby="modes-title" className="space-y-5">
        <div><p className="text-xs text-neonCyan font-black tracking-widest">{t("HER EKİBİN BİR OYUNU VAR", "A GAME FOR EVERY GROUP")}</p><h2 id="modes-title" className="text-3xl md:text-4xl font-black mt-2">{t("Bu akşam nasıl yarışıyoruz?", "How are we competing tonight?")}</h2></div>
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-5">{modes.map(({title,icon:Icon,color,text,detail})=><article key={title} className="mode-showcase bg-cardPop border-4 border-black rounded-3xl p-6 shadow-[5px_5px_0_#000]"><Icon className={color} size={30}/><h3 className="text-2xl font-black mt-5 mb-3">{title}</h3><p className="text-sm text-zinc-300 leading-relaxed">{text}</p><p className={`text-[10px] font-black mt-5 pt-4 border-t border-white/10 ${color}`}>{detail}</p></article>)}</div>
        <details className="border border-white/15 rounded-2xl p-5 bg-black/20"><summary className="cursor-pointer"><h3 className="inline font-black"><Coins className="inline mr-2 text-neonYellow" size={18}/>{t("Büyük Rest / Bahis", "High Stakes / Wager")}</h3></summary><p className="text-sm text-zinc-300 mt-3">{t("Ayrı bir oyun modu değil, oda oluştururken seçilebilen oyun içi coinli rekabet seçeneği. Katılım bedelini oda ayarlarında görürsün. Yalnızca üyelere açıktır.", "An optional competition using in-game coins, selected when creating a room. It is not a separate mode. The entry fee is shown in room settings. Members only.")}</p></details>
      </section>
      <section className="grid md:grid-cols-3 gap-5" aria-label={t("Arenada seni neler bekliyor?", "What awaits you in the arena?")}>
        {[{icon:Trophy,title:t("Bir sonraki hedefin hazır", "Your next goal awaits"),text:t("Günlük görevler ve seviye ödülleri, oynadığın her maçı daha büyük bir yolculuğa bağlar.", "Daily missions and level rewards make every match part of a bigger journey.")},{icon:Users,title:t("Rakipten daha fazlası", "More than opponents"),text:t("Grubunu bul, arkadaşlarınla buluş. Özel davetli turnuvalarda final sahnesine çık.", "Find your group and meet your friends. Reach the finals in invitation-only tournaments.")},{icon:Palette,title:t("Skorun kadar tarzın da konuşsun", "Let your style speak too"),text:t("Çerçeve ve unvanları mağazada dene. Beğendiğini hedefin yap, ödüllerini kendi tarzına dönüştür.", "Explore frames and titles in the store. Set your sights on a favorite and turn rewards into your own style.")}].map(({icon:Icon,title,text})=><article key={title} className="rounded-3xl border border-white/10 p-6 bg-black/20"><Icon className="text-neonCyan mb-4"/><h2 className="text-xl font-black mb-3">{title}</h2><p className="text-sm text-zinc-300 leading-relaxed">{text}</p></article>)}
      </section>
      <section className="studio-landing-cta rounded-3xl bg-neonGreen text-black p-7 md:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6"><div><h2 className="text-3xl md:text-4xl font-black">{t("Arkadaşların hazır mı?", "Are your friends ready?")}</h2><p className="mt-3">{t("Odanı kur. Daveti paylaş. Beklenmeyeni yap.", "Create a room. Share the invite. Make an unexpected move.")}</p></div><Link to={user && !user.is_anonymous?'/menu':'/auth?tab=register'} className="bg-black text-white font-black rounded-2xl p-5 whitespace-nowrap">{t("ARENAYA KATIL →", "JOIN THE ARENA →")}</Link></section>
      <InstallApp />
    </main>
  </NeonLayout>;
}
