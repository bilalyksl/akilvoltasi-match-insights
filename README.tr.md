# AkılVoltası maç istatistikleri

[Canlı oyunu oyna](https://akilvoltasi.vercel.app/) · [Web istemcisi ve oynanabilir demo](web/) · [English](README.md) · [JavaScript örneği](examples/summary.mjs) · [TypeScript örneği](examples/typed.mts)

Bu modül AkılVoltası’nın maç geçmişi ekranındaki hesaplamalardan ayrıldı. Bir oyuncunun galibiyet sayısını, toplam XP’sini, doğru cevap yüzdesini ve en başarılı olduğu kategoriyi hesaplar. Tarayıcıda veya Node.js üzerinde çalışır. Tüm örnekler kurgusaldır.

## Yerel deneme

Node.js 24 veya üzeriyle depo klasöründe çalıştır.

```sh
npm test
npm run example
```

Örnekte oyuncu bilimde beş sorudan dördünü, tarihte iki sorudan birini doğru yanıtlar. Toplam yedi cevabın beşi doğru olduğu için başarı oranı %71’dir. Yalnızca bilim kategorisi beş cevap eşiğine ulaşır ve %80 ile en başarılı kategori olur.

## Projeye ekleme

```sh
npm install github:bilalyksl/akilvoltasi-match-insights
```

```js
import { matchInsights } from 'akilvoltasi-match-insights'

const sonuc = matchInsights([{
  category: 'Bilim', correct_count: 4, wrong_count: 1,
  won: true, xp_earned: 100, finished_at: '2026-09-10T12:00:00Z'
}])
console.log(sonuc.strongest?.category) // Bilim
```

## Hesaplama kuralları

- Her kayıt tek oyuncunun tamamlanmış bir maçını temsil eder. Aynı kayıt iki kez verilirse iki kez sayılır. Giriş verilerini çağrıdan önce doğrula.
- Tarihleri saat dilimi içeren ISO biçiminde, cevap sayılarını negatif olmayan tam sayılarla ver.
- `ordered` en yeni maçtan başlayarak sıralanmış yeni bir dizidir. Orijinal satırları ve ek alanlarını korur.
- `wins` galibiyet sayısını, `xp` toplam deneyim puanını verir.
- `accuracy` hiç cevap yoksa `null`, tüm cevaplar yanlışsa 0 döndürür.
- `strongest` aynı adlı kategorinin tüm oyun modlarındaki cevaplarını birleştirir. En az beş cevap yoksa o kategori değerlendirme dışı kalır. Hiçbiri uygun değilse sonuç `null` olur.
- Sıralamada önce yuvarlanmamış başarı oranı, ardından cevap sayısı ve son olarak çalışma ortamının diline göre kategori adı kullanılır.

Hata bildirirken kurgusal verilerle beklediğin ve aldığın sonucu paylaş. Gerçek oyuncu kayıtlarını paylaşma.

[MIT lisansı](LICENSE)
