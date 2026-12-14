# AkılVoltası web client

[Play the live game](https://akilvoltasi.vercel.app/) · [Türkçe](#türkçe) · [Match insights](../README.md) · [SQL examples](./local-db-kit/README.md)

The local demo starts in English. Switch to Turkish at any time, answer three questions, see the explanations, and open a practice gift box. The demo keeps your language preference in this browser. It needs no account or API keys.

## Quick start

Use Node.js 24 with npm. From the repository root, run the following commands.

```sh
cd web
npm ci
npm run dev
```

Open the local URL printed by Vite. The app listens on the loopback interface. The source includes the client views for the multiplayer game. The local entry point serves the quiz and fictional legal samples. Routes that need a server show a local demo notice.

## Where to start reading

| Path | Purpose |
| --- | --- |
| [Demo.jsx](src/Demo.jsx) | Local routes |
| [TrialQuiz.tsx](src/components/TrialQuiz.tsx) | Answers, progress, explanations and practice gift |
| [App.jsx](src/App.jsx) | Reference application routes for the connected client |
| [pages](src/pages/) | Lobby, game modes, profile, groups, competitions and supporting screens |
| [i18n.js](src/lib/i18n.js) | Language selection, persistence and cross-tab updates |
| [local-db-kit](local-db-kit/) | Offline SQL exercises for scoring, XP and word handling |

The public client has a disabled network adapter, no browser fingerprint collection and fictional seller details. Production configuration, deployment files, private player data, question sets, restricted artwork, service credentials and production server code are excluded. Running the demo does not operate accounts, accept payments, award XP or join a live match.

## Verify

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:preview
```

The preview test uses a fresh Turkish-language browser. It checks the English default, retained selection after reload, mobile width, all three questions and the practice gift. An unexpected external network request fails the test. To use installed Microsoft Edge instead, set the environment variable `BROWSER_CHANNEL` to `msedge` before running the preview test.

## Türkçe

[Canlı oyuna git](https://akilvoltasi.vercel.app/). Yerel demoyu çalıştırmak için Node.js 24 ile depo kökünde `cd web`, ardından `npm ci` ve `npm run dev` komutlarını çalıştır. Vite’ın gösterdiği yerel adresi aç.

İlk açılış dili İngilizcedir. Menüden Türkçeyi seçtiğinde tercih bu tarayıcıda saklanır. Üç soruluk denemeyi oynayabilir, açıklamaları okuyabilir ve örnek hediye kutusunu açabilirsin. Hesap ve anahtar gerekmez.

Çok oyunculu ekranların istemci kodlarını inceleyebilirsin. Yerel demo canlı sunucuya bağlanmaz. Gerçek ödeme, giriş, eşleşme ve çevrimiçi puan kaydı çalışmaz. Gizli yapılandırmalar, oyuncu kayıtları, soru havuzu ve üretim sunucusu paylaşılmadı. Satıcı bilgileri ve yasal belgeler kurgusal örneklerdir.
