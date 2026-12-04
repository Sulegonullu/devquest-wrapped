# DevQuest Wrapped 2026

**YOUR GAME. YOUR IDENTITY.** — Spotify Wrapped'den ilham alan, oyun kültürüne özel bir pixel art web uygulaması.
Kullanıcı iki kısa test çözer (**Player Identity** + **Developer Identity**), iki kimliği tek bir
**1080 × 1920 PNG** sonuç kartında alır, indirir ve paylaşır.

![Karakterler](assets/characters/contact-sheet.png)

## Hızlı başlangıç

Gereksinim: **Node.js 20+** (yalnızca yerel sunucu ve testler için). Uygulamanın npm bağımlılığı yoktur,
bu yüzden `npm install` gerekmez.

```powershell
git clone <repo-url> devquest-wrapped
cd devquest-wrapped
npm start          # http://localhost:5173  (port değiştirmek için: $env:PORT=8080; npm start)
npm test           # birim, güvenlik ve build testleri
npm run build      # yayınlanacak dosyaları dist/ klasörüne kopyalar
npm run sprites    # karakter PNG'lerini assets/characters/ altına yeniden üretir
```

macOS / Linux'ta port değiştirmek için: `PORT=8080 npm start`.

Uygulama ES modülleri kullandığı için `index.html`'i doğrudan `file://` ile açmak yerine bir HTTP sunucusu
üzerinden açın.

### Yayınlama

`npm run build` yalnızca tarayıcının ihtiyaç duyduğu dosyaları `dist/` klasörüne kopyalar: `index.html`, `_headers`,
`css/`, `js/`, fontlar (OFL lisanslarıyla) ve favicon. `server.js`, `tests/`, `tools/`, `package.json`, README,
git verisi ve karakter önizleme görselleri yayına çıkmaz (`tests/build.test.js` bunu doğrular). Paketleme veya
küçültme yapılmaz; dosyalar olduğu gibi kopyalanır.

- **Önerilen: Cloudflare Pages veya Netlify** (`_headers` dosyasındaki CSP, `frame-ancestors`, `X-Frame-Options`,
  HSTS vb. başlıkları uygular). Git bağlantısında ayarlar:
  - Build command: `npm run build`
  - Build output directory: `dist`
  - Node sürümü 20 veya üstü (gerekirse ortam değişkeni `NODE_VERSION=22`)
- **Elle yükleme:** `npm run build` çalıştırıp `dist` klasörünü Netlify'ın "Deploy manually" alanına sürükleyin.
- **GitHub Pages gibi özel başlık desteklemeyen hostlar:** `<meta>` CSP çalışır ama `frame-ancestors`,
  `X-Frame-Options` ve HSTS uygulanmaz. Uygulama bir frame içinde açıldığında kendini çizmez, yine de başlık
  destekleyen bir host tercih edin.
- **`server.js` üretim sunucusu değildir.** Yalnızca `127.0.0.1`'i dinleyen bir geliştirme sunucusudur;
  hız sınırlama, önbellekleme ve HTTPS içermez. İnternete açmayın.

## Akış

```
Landing ──START──► Kimlik seçimi ──CONTINUE──► Sorular ──FINISH──► Reveal + sonuç kartı
                   │ PLAYER IDENTITY     → 7 oyuncu sorusu            → tek oyuncu kartı
                   │ DEVELOPER IDENTITY  → 7 geliştirici sorusu       → tek geliştirici kartı
                   └ BOTH IDENTITIES     → 7 oyuncu + 7 geliştirici   → birleşik kart (1–14 numaralı)
```

- Kurallar `js/flow.js`'te saf fonksiyonlar olarak durur (`nextRoute`, `guardRoute`, `backTarget`, `overallStep`,
  `resultsFor`); seçim yapılmadan soru/sonuç rotalarına gidilemez, moda ait olmayan anket açılamaz.
- Seçim (`mode`) sessionStorage'da cevaplarla birlikte doğrulanarak saklanır; sayfa yenilense de kalınan yerden devam edilir.
- BACK, Both modunda geliştirici 1. sorudan oyuncu 7. soruya döner; ilk sorudan seçim ekranına gider.
  Seçim ekranına dönüp kimlik değiştirmek verilen cevapları silmez.

## Özellikler

- **Landing**: büyük logo, idle animasyonlu iki karakter, yavaş yükselen pixel parçacıklar, parlayan START.
  Devam eden bir oturum varsa CONTINUE YOUR JOURNEY + YENİDEN BAŞLA.
- **Kimlik seçimi**: üç kart (radiogroup). Seçilen kart neon çerçeve alır, hafifçe büyür, karakteri canlanır,
  diğerleri geri çekilir; CONTINUE seçim yapılana kadar pasif. Ok tuşlarıyla seçilebilir.
  Mobilde yatay kompakt kartlar, ≥768px'te üç sütun.
- **Soru ekranı**: kimlik etiketi (Both'ta BÖLÜM 1/2–2/2), SORU N / toplam, animasyonlu segmentli ilerleme çubuğu,
  büyük soru metni, A–D cevap kartları (seçimde neon çerçeve + pop), alt sabit BACK / NEXT çubuğu.
  Bir soru ilk kez cevaplanınca otomatik ilerler; cevap değiştirmek ilerletmez. `1`–`4` cevap seçer, ok tuşları gezinir.
  Kimliğe göre renk: Player yeşil + turuncu, Developer mor + camgöbeği, Both yeşil + mor + altın.
- **Reveal**: arka plan kararır → "Calculating…" → pixel parıltı → karakter belirir → isim → açıklama ve
  istatistikler sırayla → kart yerine oturur. Animasyonlar duraklatılsa bile JS son durumu garanti eder (`reveal-done`).
- **12 özgün pixel art karakter** (`js/sprites.js`), kodla çizilir; export'ta eksik görsel riski yoktur.
- **Üç kart tipi** (`js/card.js`, 1080×1920): tek oyuncu, tek geliştirici, birleşik. Hepsinde DevQuest Wrapped 2026,
  isteğe bağlı isim, karakter, kişilik adı, kısa açıklama, statlar ve "DEVQUEST · OYUN GELİŞTİRME TOPLULUĞU".
  Kartta arayüz öğesi veya animasyon yoktur.
- **İndirme** (`js/export.js`): fontlar → ayrı canvas → PNG → imza + IHDR 1080×1920 doğrulaması → indirme.
  Dosya adları: `devquest-wrapped-2026-player-<id>.png`, `…-developer-<id>.png`, `…-<player>-<developer>.png`.
  Uygulama içi tarayıcılarda (Instagram, TikTok, Facebook…) veya `download` desteklenmiyorsa kart bir diyalogda
  açılır, basılı tutup kaydetme talimatı gösterilir. İndirmeden sonra "Görseli aç" yedeği belirir. iPhone'da
  Fotoğraflar'a kaydetme ipucu gösterilir. Düğmeler hazırlanırken meşgul durumuna geçer.
- **Paylaşım**: `navigator.canShare({files})` varsa Web Share (iptal hata sayılmaz). Yoksa masaüstünde
  **COPY CARD** (görsel panoya kopyalanır), o da olmazsa kart indirilir ve kullanıcıya söylenir.

### Animasyonlar

| Nerede | Ne | Süre |
|---|---|---|
| Ekran geçişi | çıkış: fade + yukarı kayma (WAAPI), giriş: translateY | 160 / 350 ms |
| Landing | karakter idle bob, "+" yanıp sönme, START parlaması, parçacıklar | döngü |
| Seçim | kart büyüme + neon, seçili karakter bob + pop, onay kutusu pop | 260 ms |
| Soru | soru kaydırma (ileri/geri yönlü), cevap pop, ilerleme çubuğu dolması, hatalı NEXT'te sallanma | 150–350 ms |
| Level complete | overlay + dolan bar (yalnız ilk kez) | ~1 s |
| Reveal | karartma, parıltı, karakter pop, sıralı metin, kart oturma | toplam ~3 s |

Yalnız `transform` / `opacity` canlandırılır. `prefers-reduced-motion` tüm animasyonları kapatır ve parçacıkları gizler;
sekme gizliyken dekoratif döngüler duraklatılır; ≤430px'te parçacık sayısı yarıya iner.

### Mobil

Mobile-first CSS; kırılımlar ~380, 430, 768, 1024. `100dvh` (+ `100vh` yedeği), `env(safe-area-inset-*)`,
alt sabit aksiyon çubukları (masaüstünde normal akışta), ≥52px dokunma hedefleri, hover efektleri yalnızca
`@media (hover: hover)` içinde, `touch-action: manipulation`, ≥16px input (iOS odak zoom'u yok), metin ölçekleme
engellenmez, isim alanı odaktayken alt çubuk sabit olmaktan çıkar (klavye örtmesin), yatay telefon düzeni.

## Kişilik algoritması (`js/scoring.js`)

Rastgelelik yoktur. Her seçeneğin açık puanları vardır (birincil kişiliğe 3, ikincile 1; motor sorusunda 2/1).

1. Tüm sorular, o sorunun kendi seçenek id'lerinden biriyle cevaplanmış olmalı; aksi halde sonuç üretilmez
   (`MISSING_ANSWER`, `INVALID_OPTION`, `UNKNOWN_QUESTION`, `INVALID_INPUT`).
2. En yüksek toplam puan kazanır.
3. Eşitlikte sırasıyla: (a) o kişiliğe en yüksek puanı veren seçeneklerin sayısı ("primary hits"),
   (b) `js/personalities.js`'teki sabit liste sırası.

Player ve Developer sonuçları birbirinden bağımsız hesaplanır. Testler her iki anketin **tüm 16.384** cevap
kombinasyonunu dener: 6 kişiliğin hepsi erişilebilir ve dağılım dengeli.

## Gizlilik ve mimari

- **Backend yok.** Hesap, e-posta, şifre, analitik, çerez yok; cevaplar hiçbir sunucuya gönderilmez
  (istemci kodunda `fetch`/XHR/WebSocket bulunmadığı test edilir).
- İlerleme yalnızca **sessionStorage**'da tutulur (sekme kapanınca silinir), sadece seçenek id'leri saklanır.
  İsim hiçbir yerde saklanmaz. Sonuçlar saklanmaz, her seferinde cevaplardan yeniden hesaplanır.
- **Verilerimi sil ve çık** ve **CREATE AGAIN** tüm kaydı temizler. İsim alanı boş bırakılırsa kart anonimdir.
- Fontlar self-host edilir (SIL Open Font License); Google'a istek gitmez.
- Genişletme: puanlama ve depolama saf modüllerdir; ileride bir backend eklenirse `storage.js`'teki
  `createStore` arayüzünün bir sunucu uygulaması yazılması yeterlidir.

## Güvenlik

| Önlem | Nasıl | Doğrulama |
|---|---|---|
| XSS | Tüm metin `textContent` / canvas `fillText` ile; `innerHTML`, `eval`, `new Function`, `document.write` yok | statik test + tarayıcıda payload denemesi |
| Trusted Types | CSP `require-trusted-types-for 'script'; trusted-types 'none'` | tarayıcıda `innerHTML` ataması engellendi |
| CSP | `default-src 'self'`, inline script/style yok, `img-src 'self' blob:` (yalnız yerelde üretilen kart PNG'sini kaydetme diyaloğunda göstermek için), `connect-src 'none'` (uygulama hiçbir ağ isteği yapamaz), `object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'` | `index.html` meta + sunucu başlığı + `_headers` testleri |
| HTTP başlıkları | nosniff, X-Frame-Options DENY, Referrer-Policy no-referrer, Permissions-Policy, COOP, CORP; `_headers` ayrıca HSTS | sunucu + `_headers` testi |
| Girdi doğrulama | İsim beyaz listesi (harf/rakam/boşluk/`_.-`, en fazla 16), cevaplar soru listesine karşı doğrulanır | XSS payload, prototype pollution testleri |
| Depolama manipülasyonu | Boyut limiti, JSON + şema kontrolü, her cevap yeniden doğrulanır, geçersizler atılır | birim test + tarayıcı testi |
| Hatalı URL | Bilinmeyen hash rotaları ana sayfaya; eksik testle `#/result` ilgili ankete yönlendirir | tarayıcı testi |
| Sunucu | Sadece beyaz listedeki yollar ve dosya türleri, path traversal / null byte / bozuk encoding → 404, sadece GET/HEAD, hata mesajında iç bilgi yok | sunucu testi (17 kötü yol) |
| Export | Dosya adı yalnızca whitelist id'lerinden; PNG imzası ve ölçü doğrulaması | tarayıcı testi |
| DNS rebinding | Sunucu yalnızca `localhost` / `127.0.0.1` / `[::1]` Host başlığını kabul eder, diğerleri 421 | sunucu testi |
| Clickjacking | `frame-ancestors 'none'` + `X-Frame-Options: DENY`; `_headers` desteklemeyen barındırıcılar için uygulama bir frame içinde hiç çizilmez | test + tarayıcıda iframe denemesi |
| Tarayıcı izinleri | Permissions-Policy kamera, mikrofon, konum, ödeme, USB/seri/HID/Bluetooth, pano okuma ve ekran yakalamayı kapatır | sunucu + `_headers` testi |
| Bağımlılıklar | Çalışma zamanı ve geliştirme bağımlılığı **sıfır** | `package.json` testi |

## Test sonuçları

**Otomatik (`npm test`, Node test runner): 74/74 geçti.**
`tests/scoring.test.js`, `data.test.js`, `storage-sanitize.test.js`, `card-layout.test.js`, `security.test.js`,
`flow.test.js` (modlar, yönlendirme, 1–14 sıralama, sınır ötesi BACK, sonuç koruması, mod saklama),
`build.test.js` (dist/ yalnızca site dosyalarını içerir, sayfanın istediği her dosya var),
`ui-contract.test.js` (tüm CSS bağlı, safe-area/dvh, reduced-motion, hover yalnız hover cihazlarda).

**Tarayıcıda yapılan kontroller (masaüstü Chromium tabanlı uygulama içi tarayıcı, 2026-12-04):**

- Üç akış uçtan uca: Player (7 soru → tek kart), Developer (7 soru → tek kart), Both (14 soru → birleşik kart).
- Seçim yokken CONTINUE pasif; Player modunda `#/developer` adresi yönlendiriliyor; Both'ta 8. sorudan BACK → 7. soru.
- Üç kart tipinin PNG'si: 1080×1920, doğru dosya adları; "Görseli aç" diyaloğu `blob:` görseli CSP ihlali olmadan gösterdi.
- COPY CARD: tarayıcı panoya yazmayı reddetti → beklenen yedek (indirme + mesaj) çalıştı. Gerçek pano kopyalama doğrulanamadı.
- Genişlikler 320, 375, 390, 430, 768, 1024, 1440 ve 812×375 yatay: dört ekranda da yatay taşma yok, alt çubuk düğmeleri tek satır.
- Konsolda hata yok.

**Gerçek cihaz testi yapılmadı.** Yukarıdaki mobil sonuçlar masaüstü tarayıcıda viewport emülasyonudur
(Android Chrome UA'sı ile). iOS Safari, gerçek Android Chrome, Firefox ve Edge'de test edilmedi; Web Share
paylaşım sayfası, iOS "Fotoğraflar'a kaydet" akışı ve uygulama içi tarayıcı davranışı gerçek cihazda doğrulanmalı.
Ekran okuyucu ile tam erişilebilirlik denetimi yapılmadı.

## Proje yapısı

```
devquest-wrapped/
├── index.html            # CSP meta, modül girişi
├── server.js             # bağımlılıksız statik sunucu + güvenlik başlıkları
├── _headers              # statik hosting için aynı başlıklar
├── css/                  # style (tasarım sistemi), landing, select, quiz, result
├── js/
│   ├── app.js            # router + ekranlar
│   ├── flow.js           # kimlik modları ve akış kuralları (saf)
│   ├── dom.js            # güvenli DOM yardımcıları (textContent only)
│   ├── questions.js      # sorular ve puan ağırlıkları
│   ├── personalities.js  # 12 kişilik
│   ├── scoring.js        # puanlama algoritması
│   ├── storage.js        # doğrulanmış sessionStorage
│   ├── sanitize.js       # isim temizleme
│   ├── sprites.js        # pixel art karakterler
│   ├── card.js           # 1080×1920 kart yerleşimi + çizimi
│   └── export.js         # PNG oluşturma, indirme, paylaşım
├── assets/
│   ├── characters/       # npm run sprites çıktısı (README/önizleme için)
│   ├── fonts/            # Press Start 2P, Pixelify Sans, VT323 (OFL)
│   └── logo/
├── tests/
└── tools/                # build.js (dist/ üretimi), preview-sprites.js
```

## Lisanslar

Kod ve karakterler bu proje için özgün olarak üretildi.

Fontlar SIL Open Font License 1.1 ile dağıtılır; lisans metinleri `assets/fonts/` altındadır:

| Font | Telif | Lisans |
|---|---|---|
| Press Start 2P | The Press Start 2P Project Authors | [OFL-pressstart2p.txt](assets/fonts/OFL-pressstart2p.txt) |
| Pixelify Sans | The Pixelify Sans Project Authors | [OFL-pixelifysans.txt](assets/fonts/OFL-pixelifysans.txt) |
| VT323 | The VT323 Project Authors | [OFL-vt323.txt](assets/fonts/OFL-vt323.txt) |
