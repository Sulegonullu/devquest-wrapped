// Quiz content. Every option carries explicit personality weights:
// 3 points to its primary personality, 1 (or 2 for the engine question) to a secondary one.
// Pure data — importable from Node tests.

const q = (id, text, options) => Object.freeze({ id, text, options: Object.freeze(options.map(Object.freeze)) });
const o = (id, text, weights) => ({ id, text, weights: Object.freeze(weights) });

export const PLAYER_QUESTIONS = Object.freeze([
  q('p1', 'Bir oyuna başladığında ilk ne yaparsın?', [
    o('a', 'Haritanın kenarlarına koşup gizli yerleri ararım', { explorer: 3, fearless: 1 }),
    o('b', 'Ana göreve dalar, ilk boss\'a doğru yola çıkarım', { conqueror: 3, tryhard: 1 }),
    o('c', 'Ayarları, kontrolleri ve zorluk seviyesini optimize ederim', { tryhard: 3, conqueror: 1 }),
    o('d', 'Karakterimi ve evimi sakin sakin düzenlerim', { cozy: 3, collector: 1 }),
  ]),
  q('p2', 'Bir oyunda seni en çok ne mutlu eder?', [
    o('a', '%100 tamamlama ekranını görmek', { collector: 3, tryhard: 1 }),
    o('b', 'Kimsenin bulamadığı bir sırrı keşfetmek', { explorer: 3, collector: 1 }),
    o('c', 'İmkânsız görünen bir boss\'u devirmek', { conqueror: 3, fearless: 1 }),
    o('d', 'Rahat bir müzik eşliğinde hasat yapmak', { cozy: 3, explorer: 1 }),
  ]),
  q('p3', 'Hangi oyun dünyasında yaşamak isterdin?', [
    o('a', 'Sis kaplı, canavarlarla dolu terk edilmiş bir şehir', { fearless: 3, explorer: 1 }),
    o('b', 'Ucu bucağı olmayan açık dünya bir kıta', { explorer: 3, conqueror: 1 }),
    o('c', 'Küçük, huzurlu bir köy ve kendi bahçem', { cozy: 3, collector: 1 }),
    o('d', 'Turnuvaların hiç bitmediği neon bir arena şehri', { tryhard: 3, conqueror: 1 }),
  ]),
  q('p4', 'Takım arkadaşların seni nasıl tanımlar?', [
    o('a', 'Önden giden, herkesi peşinden sürükleyen lider', { conqueror: 3, fearless: 1 }),
    o('b', 'Herkesin envanterini dolduran yardımsever', { collector: 3, cozy: 1 }),
    o('c', 'Her hamleyi önceden hesaplayan stratejist', { tryhard: 3, conqueror: 1 }),
    o('d', 'Tehlikeli odaya ilk giren kişi', { fearless: 3, conqueror: 1 }),
  ]),
  q('p5', 'Bir oyunda kaybolursan ne yaparsın?', [
    o('a', 'Harika! Kaybolmak zaten amacım', { explorer: 3, cozy: 1 }),
    o('b', 'Rehbere bakar, en kısa rotayı bulurum', { tryhard: 3, collector: 1 }),
    o('c', 'Etrafta toplanacak eşya var mı diye bakarım', { collector: 3, explorer: 1 }),
    o('d', 'Karanlık koridora dalarım, ne olacaksa olsun', { fearless: 3, explorer: 1 }),
  ]),
  q('p6', 'En çok hangi oyun deneyimini tercih edersin?', [
    o('a', 'Gerilim dolu korku ve hayatta kalma', { fearless: 3, tryhard: 1 }),
    o('b', 'Rekabetçi sıralama maçları', { tryhard: 3, conqueror: 1 }),
    o('c', 'Strateji, savaş ve fetih', { conqueror: 3, collector: 1 }),
    o('d', 'Rahatlatıcı simülasyon ve çiftlik oyunları', { cozy: 3, collector: 1 }),
  ]),
  q('p7', 'Oyunu kapattıktan sonra aklında ne kalır?', [
    o('a', 'Yeni bulduğum o nadir eşya', { collector: 3, tryhard: 1 }),
    o('b', 'Ölmeden geçtiğim o karanlık bölüm', { fearless: 3, conqueror: 1 }),
    o('c', 'Haritada henüz gitmediğim yerler', { explorer: 3, collector: 1 }),
    o('d', 'Karakterlerle kurduğum sıcak dostluk', { cozy: 3, explorer: 1 }),
  ]),
]);

export const DEVELOPER_QUESTIONS = Object.freeze([
  q('d1', 'Hangi oyun motorunu kullanıyorsun?', [
    o('a', 'Unity', { architect: 2, bughunter: 1 }),
    o('b', 'Unreal Engine', { dreambuilder: 2, architect: 1 }),
    o('c', 'Godot', { wizard: 2, jamsurvivor: 1 }),
    o('d', 'GameMaker, Pico-8 ya da kendi motorum', { pixelartist: 2, wizard: 1 }),
  ]),
  q('d2', 'En çok hangi geliştirme alanında çalışıyorsun?', [
    o('a', 'Gameplay programlama ve sistemler', { wizard: 3, architect: 1 }),
    o('b', 'Pixel art, animasyon ve UI', { pixelartist: 3, dreambuilder: 1 }),
    o('c', 'Oyun tasarımı, hikâye ve level design', { dreambuilder: 3, pixelartist: 1 }),
    o('d', 'QA, test ve performans optimizasyonu', { bughunter: 3, architect: 1 }),
  ]),
  q('d3', 'Projeye başlarken ne yaparsın?', [
    o('a', 'Klasör yapısını ve mimariyi çizerim', { architect: 3, bughunter: 1 }),
    o('b', 'Bir moodboard ve dünya hikâyesi yazarım', { dreambuilder: 3, pixelartist: 1 }),
    o('c', 'Ana karakterin sprite\'ını çizerim', { pixelartist: 3, dreambuilder: 1 }),
    o('d', 'Boş projeyi açar, 10 dakikada bir şeyi hareket ettiririm', { jamsurvivor: 3, wizard: 1 }),
  ]),
  q('d4', 'En büyük geliştirme düşmanın ne?', [
    o('a', 'Sadece bazen ortaya çıkan o bug', { bughunter: 3, wizard: 1 }),
    o('b', 'Scope creep: "bir özellik daha ekleyelim"', { dreambuilder: 3, jamsurvivor: 1 }),
    o('c', 'Spagetti kod ve teknik borç', { architect: 3, wizard: 1 }),
    o('d', 'Hızla yaklaşan deadline', { jamsurvivor: 3, bughunter: 1 }),
  ]),
  q('d5', 'Bir Game Jam\'de hangi rolü üstlenirsin?', [
    o('a', 'Her şeyi birbirine bağlayan programcı', { wizard: 3, jamsurvivor: 1 }),
    o('b', 'Tüm görselleri yetiştiren sanatçı', { pixelartist: 3, jamsurvivor: 1 }),
    o('c', 'Fikri bulan ve herkesi heyecanlandıran tasarımcı', { dreambuilder: 3, jamsurvivor: 1 }),
    o('d', 'Son 2 saatte build\'i kurtaran kahraman', { jamsurvivor: 3, bughunter: 1 }),
  ]),
  q('d6', 'Bu yıl en büyük başarın neydi?', [
    o('a', 'Aylardır süren bir crash\'i nihayet çözdüm', { bughunter: 3, wizard: 1 }),
    o('b', 'Kendime ait bir sanat stili oturttum', { pixelartist: 3, dreambuilder: 1 }),
    o('c', 'Yeniden kullanılabilir bir sistem ya da araç yazdım', { architect: 3, wizard: 1 }),
    o('d', '48 saatte bir oyun bitirip yayınladım', { jamsurvivor: 3, dreambuilder: 1 }),
  ]),
  q('d7', 'Gece 03:00\'te seni ne ayakta tutar?', [
    o('a', 'Shader ve matematikle büyü yapmak', { wizard: 3, pixelartist: 1 }),
    o('b', 'Yarım kalmış harika bir oyun fikri', { dreambuilder: 3, pixelartist: 1 }),
    o('c', 'Debugger\'da adım adım iz sürmek', { bughunter: 3, architect: 1 }),
    o('d', 'Mükemmel tasarlanmış bir sistemin ilk kez çalışması', { architect: 3, wizard: 1 }),
  ]),
]);

export const QUIZZES = Object.freeze({
  player: Object.freeze({
    key: 'player',
    title: 'PLAYER IDENTITY',
    subtitle: 'Oyuncu Kimliğin',
    questions: PLAYER_QUESTIONS,
  }),
  developer: Object.freeze({
    key: 'developer',
    title: 'DEVELOPER IDENTITY',
    subtitle: 'Geliştirici Kimliğin',
    questions: DEVELOPER_QUESTIONS,
  }),
});

export const QUIZ_KEYS = Object.freeze(['player', 'developer']);
