// Personality definitions. Pure data — no DOM access, importable from Node tests.
// The array order is also the final, deterministic tie-break order (see scoring.js).

export const PLAYER_PERSONALITIES = Object.freeze([
  {
    id: 'explorer',
    name: 'THE EXPLORER',
    tagline: 'Haritanın kenarı senin başlangıç çizgin.',
    description:
      'Ana görev bekleyebilir; önce şu dağın arkasında ne olduğuna bakman gerek. Gizli geçitleri, unutulmuş köyleri ve kimsenin uğramadığı köşeleri ilk sen bulursun.',
    accent: '#42D6C5',
    accent2: '#C7F36B',
    stats: [['MERAK', 10], ['DAYANIKLILIK', 7], ['YÖN BULMA', 9]],
  },
  {
    id: 'conqueror',
    name: 'THE CONQUEROR',
    tagline: 'Her boss bir merdiven basamağı.',
    description:
      'Zorluk seviyesi yükseldikçe gözlerin parlar. Kaleleri alır, boss\'ları devirir, haritayı kendi bayrağınla boyarsın. Senin için oyun, kazanılacak bir savaştır.',
    accent: '#FF9F43',
    accent2: '#F5F5F5',
    stats: [['GÜÇ', 10], ['LİDERLİK', 9], ['SABIR', 5]],
  },
  {
    id: 'collector',
    name: 'THE COLLECTOR',
    tagline: '%100 olmadan oyun bitmez.',
    description:
      'Envanterin bir müze, başarım listen bir sanat eseri. Her nadir eşya, her gizli kart ve her kozmetik senin koleksiyonunda yerini bulur. Tamamlama ekranı en sevdiğin son.',
    accent: '#C7F36B',
    accent2: '#FF9F43',
    stats: [['TİTİZLİK', 10], ['ŞANS', 8], ['ENVANTER', 10]],
  },
  {
    id: 'cozy',
    name: 'THE COZY SOUL',
    tagline: 'Hasat, kahve ve huzur.',
    description:
      'Bahçeni sular, komşularınla sohbet eder, evini en ince ayrıntısına kadar dekore edersin. Senin için en iyi oyun, içine sıcak bir battaniye gibi sarıldığın oyundur.',
    accent: '#9B72CF',
    accent2: '#C7F36B',
    stats: [['HUZUR', 10], ['YARATICILIK', 8], ['DOSTLUK', 9]],
  },
  {
    id: 'tryhard',
    name: 'THE TRYHARD',
    tagline: 'Frame data ezberde, hedef bir üst lig.',
    description:
      'Ayarlar optimize, tuş atamaları kusursuz, refleksler keskin. Her maç bir antrenman, her kayıp bir analiz. Sıralama tablosunun tepesi seni bekliyor.',
    accent: '#FF9F43',
    accent2: '#42D6C5',
    stats: [['REFLEKS', 10], ['APM', 9], ['ODAK', 9]],
  },
  {
    id: 'fearless',
    name: 'THE FEARLESS',
    tagline: 'Karanlık koridor? Tam senlik.',
    description:
      'Fener pilin bitmek üzere, sesler yaklaşıyor ve sen hâlâ ilerliyorsun. Korku oyunları, permadeath ve hayatta kalma senin oyun alanın. Kalbin hızlanır ama adımların asla.',
    accent: '#9B72CF',
    accent2: '#FF9F43',
    stats: [['CESARET', 10], ['SOĞUKKANLILIK', 9], ['HAYATTA KALMA', 8]],
  },
]);

export const DEVELOPER_PERSONALITIES = Object.freeze([
  {
    id: 'bughunter',
    name: 'THE BUG HUNTER',
    tagline: 'Bir bug kaçabilir. Sen değil.',
    description:
      'Konsol logları senin iz sürme kitabın. Sadece salı günleri, sadece 60 FPS üstünde çıkan o hatayı bulan sensin. Ekibin sana güveniyor çünkü build senden geçtiyse sağlamdır.',
    accent: '#C7F36B',
    accent2: '#42D6C5',
    stats: [['DEBUG', 10], ['SABIR', 9], ['DİKKAT', 10]],
  },
  {
    id: 'dreambuilder',
    name: 'THE DREAM BUILDER',
    tagline: 'Fikir defterin hiç bitmiyor.',
    description:
      'Dünyalar, hikâyeler ve mekanikler kafanda sürekli dönüyor. Bir ekibe vizyon veren, herkesi aynı hayale inandıran kişi sensin. Scope\'u sadece biraz kontrol altında tutman lazım.',
    accent: '#9B72CF',
    accent2: '#FF9F43',
    stats: [['HAYAL GÜCÜ', 10], ['VİZYON', 9], ['SCOPE KONTROL', 4]],
  },
  {
    id: 'wizard',
    name: 'THE CODE WIZARD',
    tagline: 'Shader yazar, matematikle büyü yapar.',
    description:
      'Başkalarının imkânsız dediği sistemleri birkaç satırda çalıştırırsın. Fizik, AI, prosedürel üretim… Kod senin büyü kitabın ve her derleme küçük bir ritüel.',
    accent: '#42D6C5',
    accent2: '#9B72CF',
    stats: [['MANA', 10], ['ALGORİTMA', 10], ['YORUM SATIRI', 3]],
  },
  {
    id: 'pixelartist',
    name: 'THE PIXEL ARTIST',
    tagline: 'Her piksel bilinçli bir karar.',
    description:
      'Bir oyunun ilk bakışta hissettirdiği her şey senin elinden çıkar. Paletler, animasyon kareleri ve UI detaylarıyla oyuna ruh verirsin. 16x16 bir alana koca bir duygu sığdırırsın.',
    accent: '#FF9F43',
    accent2: '#C7F36B',
    stats: [['ESTETİK', 10], ['DETAY', 9], ['RENK BİLGİSİ', 10]],
  },
  {
    id: 'architect',
    name: 'THE ARCHITECT',
    tagline: 'Önce diyagram, sonra kod.',
    description:
      'Temiz mimari, yeniden kullanılabilir sistemler ve düzenli klasör yapısı senin imzan. Projenin ikinci yılında herkes sana teşekkür eder çünkü her şey hâlâ ayakta.',
    accent: '#42D6C5',
    accent2: '#F5F5F5',
    stats: [['SİSTEM', 10], ['PLANLAMA', 10], ['ÖLÇEKLENME', 9]],
  },
  {
    id: 'jamsurvivor',
    name: 'THE GAME JAM SURVIVOR',
    tagline: '48 saat, 6 kahve, 1 oyun.',
    description:
      'Deadline yaklaştıkça güçlenirsin. Uykusuz geceler, son dakika build\'leri ve "çalışıyor, dokunma" anları seni yıldırmaz. Bitirmek senin süper gücün.',
    accent: '#C7F36B',
    accent2: '#FF9F43',
    stats: [['KAFEİN', 10], ['HIZ', 10], ['UYKU', 2]],
  },
]);

const byId = (list) => Object.freeze(Object.fromEntries(list.map((p) => [p.id, p])));

export const PLAYER_BY_ID = byId(PLAYER_PERSONALITIES);
export const DEVELOPER_BY_ID = byId(DEVELOPER_PERSONALITIES);
