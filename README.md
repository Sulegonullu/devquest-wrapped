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
npm test           # 46 birim + güvenlik testi
npm run sprites    # karakter PNG'lerini assets/characters/ altına yeniden üretir
```

macOS / Linux'ta port değiştirmek için: `PORT=8080 npm start`.

Uygulama ES modülleri kullandığı için `index.html`'i doğrudan `file://` ile açmak yerine bir HTTP sunucusu
üzerinden açın.

### Yayınlama

Build adımı yoktur; klasör olduğu gibi statik bir hostinge yüklenebilir.

- **Önerilen: Netlify veya Cloudflare Pages.** `_headers` dosyasındaki güvenlik başlıklarını (CSP, `frame-ancestors`,
  `X-Frame-Options`, HSTS vb.) otomatik uygular. Siteyi yalnızca HTTPS üzerinden yayınlayın.
- **GitHub Pages gibi özel başlık desteklemeyen hostlar:** `index.html` içindeki `<meta>` CSP yine çalışır,
  ancak tarayıcılar `frame-ancestors`, `X-Frame-Options` ve HSTS'yi meta etiketinden kabul etmez. Bu durumda
  sayfa başka bir siteye `<iframe>` ile gömülebilir. Uygulamada hesap veya hassas işlem olmadığı için risk
  düşüktür, ama mümkünse başlık destekleyen bir host veya önünde bir CDN kullanın.
- **`server.js` üretim sunucusu değildir.** Yalnızca `127.0.0.1`'i dinleyen bir geliştirme sunucusudur;
  hız sınırlama, önbellekleme ve HTTPS içermez. İnternete açmayın.

## Özellikler

- **Landing**: DEVQUEST PRESENTS / WRAPPED 2026, animasyonlu pixel karakterler, dekoratif pixel objeler.
- **İki anket, 7'şer soru, 4'er seçenek**: her seferinde tek soru, segmentli ilerleme çubuğu, soru numarası,
  motivasyon mesajları, geri dönme / cevap değiştirme, zorunlu cevap kontrolü, "LEVEL COMPLETE" animasyonu.
  Klavye: `1`–`4` cevap seçer, ok tuşları seçenekler arasında gezer.
- **12 özgün pixel art karakter** (`js/sprites.js`): ortak sanat yönetimi (chibi oran, otomatik 1px dış çizgi,
  2 tonlu gölge), ama her birinin kendi silüeti, paleti, aksesuarı ve pozu var. Developer karakterlerinin hepsi
  ortak bir işaret taşır: boyunda yaka kartı (lanyard). Karakterler kodla çizilir; görsel dosyası yüklenmesi
  gerekmediği için "görsel yüklenemedi" durumu ve export'ta eksik görsel riski yoktur.
- **Sonuç kartı** (`js/card.js`): ekran görüntüsü değil, Canvas 2D ile çizilen ayrı bir 1080×1920 tasarım —
  pixel çerçeve, iki kimlik paneli, karakter sahnesi, retro stat çubukları, "MATCH %", isteğe bağlı isim,
  PLAY. CREATE. REPEAT. / DEVQUEST. Renkler kişiliklere göre dinamik değişir.
- **PNG export** (`js/export.js`): fontları (Türkçe glifleriyle) bekler → ayrı bir canvas'ta kartı çizer →
  boyutu doğrular → PNG'ye kodlar → PNG imzası ve IHDR'deki 1080×1920 ölçüsünü doğrular → indirir.
  Hata olursa sistem bilgisi içermeyen, anlaşılır bir mesaj gösterir.
  **SHARE YOUR IDENTITY** Web Share API ile dosya paylaşır; desteklenmiyorsa PNG'yi indirir ve bunu söyler.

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
| CSP | `default-src 'self'`, inline script/style yok, `img-src 'self'`, `connect-src 'none'` (uygulama hiçbir ağ isteği yapamaz), `object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'` | `index.html` meta + sunucu başlığı + `_headers` testleri |
| HTTP başlıkları | nosniff, X-Frame-Options DENY, Referrer-Policy no-referrer, Permissions-Policy, COOP, CORP; `_headers` ayrıca HSTS | sunucu + `_headers` testi |
| Girdi doğrulama | İsim beyaz listesi (harf/rakam/boşluk/`_.-`, en fazla 16), cevaplar soru listesine karşı doğrulanır | XSS payload, prototype pollution testleri |
| Depolama manipülasyonu | Boyut limiti, JSON + şema kontrolü, her cevap yeniden doğrulanır, geçersizler atılır | birim test + tarayıcı testi |
| Hatalı URL | Bilinmeyen hash rotaları ana sayfaya; eksik testle `#/result` ilgili ankete yönlendirir | tarayıcı testi |
| Sunucu | Sadece beyaz listedeki yollar ve dosya türleri, path traversal / null byte / bozuk encoding → 404, sadece GET/HEAD, hata mesajında iç bilgi yok | sunucu testi (17 kötü yol) |
| Export | Dosya adı yalnızca whitelist id'lerinden; PNG imzası ve ölçü doğrulaması | tarayıcı testi |
| Bağımlılıklar | Çalışma zamanı ve geliştirme bağımlılığı **sıfır** | `package.json` testi |

## Test sonuçları

**Otomatik (`npm test`, Node test runner): 46/46 geçti.**
`tests/scoring.test.js`, `data.test.js`, `storage-sanitize.test.js`, `card-layout.test.js`, `security.test.js`.

**Tarayıcıda yapılan kontroller (Chromium, 2026-12-03):**

- Landing, her iki anket, geri dönme/cevap değiştirme, klavye kısayolları, zorunlu cevap uyarısı, tamamlanma animasyonu, reveal ve sonuç ekranı.
- Eşitlik senaryosu: Explorer ve Conqueror 7'şer puan, eşit primary hit → liste sırası (Explorer).
- 36 kombinasyon × 2 isim (anonim ve 16 karakterlik "ĞĞĞ…") gerçek fontlarla çizildi: çakışma, taşma, kesilme yok.
- PNG: 1080×1920, `image/png`, ~170 KB; Türkçe karakterler (Ş, Ğ, İ, ı, ç, ü) kartta doğru.
- XSS: isim alanına `<img src=x onerror=alert(1)>` girildi → DOM'a eleman eklenmedi, kartta temizlenmiş metin.
- Manipüle edilmiş sessionStorage (geçersiz seçenek, HTML, `__proto__`, sahte `result`, bozuk JSON) → yalnızca geçerli cevaplar kaldı.
- Mobil (375×812): yatay taşma yok, dokunma hedefleri ≥ 52px, kart önizlemesi ölçekleniyor.
- Konsolda uygulamadan gelen hata yok.

**Sınırlar / elle doğrulanması gerekenler:** iOS Safari ve Android'de gerçek cihazda indirme ve Web Share
paylaşım sayfası bu ortamda test edilemedi. Ekran okuyucu ile tam bir erişilebilirlik denetimi yapılmadı
(roller, `aria-*` etiketleri, odak yönetimi ve `prefers-reduced-motion` desteği mevcut).

## Proje yapısı

```
devquest-wrapped/
├── index.html            # CSP meta, modül girişi
├── server.js             # bağımlılıksız statik sunucu + güvenlik başlıkları
├── _headers              # statik hosting için aynı başlıklar
├── css/                  # style (tasarım sistemi), landing, quiz, result
├── js/
│   ├── app.js            # router + ekranlar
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
└── tools/preview-sprites.js
```

## Lisanslar

Kod ve karakterler bu proje için özgün olarak üretildi.

Fontlar SIL Open Font License 1.1 ile dağıtılır; lisans metinleri `assets/fonts/` altındadır:

| Font | Telif | Lisans |
|---|---|---|
| Press Start 2P | The Press Start 2P Project Authors | [OFL-pressstart2p.txt](assets/fonts/OFL-pressstart2p.txt) |
| Pixelify Sans | The Pixelify Sans Project Authors | [OFL-pixelifysans.txt](assets/fonts/OFL-pixelifysans.txt) |
| VT323 | The VT323 Project Authors | [OFL-vt323.txt](assets/fonts/OFL-vt323.txt) |
