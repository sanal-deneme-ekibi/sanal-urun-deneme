# Ara rapor — Giriş bölümü (taslak)

Ara raporun **1. Giriş** bölümü için. EK-3 şablonuna göre Giriş ara raporda **tam yazılır** ve şunları
anlatır: problemin ne olduğu, neden önemli olduğu, projenin amacı, kapsamı ve raporun bölüm yapısı.

**Kaynak numaraları hakkında:** IEEE'de kaynaklar metindeki geçiş sırasına göre numaralanır. Giriş
raporun ilk bölümü olduğu için burada geçen kaynaklar raporda ilk numaraları alacak. Bu taslakta
karışıklık olmasın diye [`literatur.md`](literatur.md)'deki numaralar korundu, yeni üç kaynak [13]–[15]
olarak eklendi. Rapor Word'de birleştirilirken bütün numaralar baştan sırayla verilmeli.

---

## 1. Giriş

### 1.1 Problem

İnternetten kıyafet alan bir kullanıcı ürünü satın almadan önce deneyemez. Elinde yalnızca ürün
fotoğrafları, çoğu zaman bir mankenin üzerinde çekilmiş görseller ve markadan markaya değişen bir beden
tablosu vardır. Kullanıcı kendi vücut ölçülerini bu tabloyla karşılaştırmak, ürünün üzerinde nasıl
duracağını da hayal etmek zorundadır. Bu belirsizlik literatürde *ürün uyum belirsizliği* (product fit
uncertainty) olarak adlandırılır: Hong ve Pavlou [13], çevrim içi pazarlarda uyum belirsizliğinin iade
üzerindeki etkisinin ürün kalitesine dair belirsizlikten daha güçlü olduğunu göstermiştir. Kıyafette bu
belirsizlik doğrudan bedenle ilgilidir; çevrim içi giyim alışverişinde beden ve kalıp uyumsuzluğu iade
nedenleri arasında ilk sırada yer alır [14].

Kullanıcılar bu belirsizliği çoğu zaman aynı ürünü birden fazla bedende sipariş edip uymayanları iade
ederek aşmaya çalışır [11]. Bu davranış satıcı için iade, kargo ve yeniden stoklama maliyeti, kullanıcı
için zaman kaybı ve hayal kırıklığı, çevre için de gereksiz taşıma ve ambalaj demektir.

### 1.2 Problemin önemi ve mevcut çözümlerin eksikleri

Problemi azaltmaya yönelik çalışmalar iki ana kola ayrılır (ayrıntılar 2. bölümde).

- **Görüntü tabanlı sanal deneme** [1], [2] kıyafeti kişinin fotoğrafına inandırıcı biçimde aktarır,
  ancak kullanıcının gerçek ölçülerini kullanmaz. Sonuç güzel görünür ama "bu beden bana olur mu?"
  sorusunu yanıtlamaz; ayrıca büyük üretici ağlar gerektirdiği için tarayıcıda ve telefonda gerçek
  zamanlı çalışmaz.
- **Beden önerisi sistemleri** [11] geçmiş satın alma ve iade kayıtlarından beden tahmin eder. Bu
  yaklaşım yeni kullanıcı ve yeni ürün için veri olmadığında çalışmaz ve kullanıcıya kıyafetin
  üzerinde nasıl duracağını göstermez. Kullanıcıların kendi vücut bilgisini paylaştığı uyum yorumları
  bile iade olasılığını düşürür [15]; bu, ölçüye dayalı bilginin değerini gösterir.

3B yaklaşımlar [3], [6] vücut ölçüsünü ve kıyafet biçimini birlikte modelleyebilir, ancak genellikle
GPU, fizik simülasyonu verisi ve ağır bir hesaplama hattı gerektirir. Kullanıcının kendi ölçülerini,
ürünün beden tablosunu ve görsel denemeyi **aynı uygulamada** ve **sıradan bir tarayıcıda** bir araya
getiren bir çözüm hâlâ eksiktir. Projemiz bu boşluğu hedefler.

### 1.3 Projenin amacı

Projenin amacı, kullanıcının internetten almak istediği bir kıyafeti kendi ölçüleriyle şekillenmiş 3B
bir avatarın üzerinde denemesini ve hangi bedenin kendisine uyacağını görmesini sağlayan, tarayıcıda ve
telefonda çalışan bir sanal deneme uygulaması geliştirmektir.

Bu amaca bağlı alt hedefler şunlardır:

1. Kullanıcının girdiği boy, kilo, göğüs, bel ve kalça ölçülerinden (isteğe bağlı olarak kol boyu ve
   iç bacak) kişisel bir 3B avatar üretmek ve avatarın ölçülerinin girilen değerlere yakınlığını
   ölçmek.
2. Ürün sayfasındaki beden tablosunu avatarın ölçüleriyle karşılaştırarak her beden için
   **dar / uygun / bol** değerlendirmesi ve bir beden önerisi sunmak.
3. Ürün fotoğrafından kıyafetin türünü, maskesini ve anahtar noktalarını bulan **kendi eğittiğimiz**
   modelleri geliştirmek ve bu bilgilerle ürünün desenini 3B kıyafet şablonuna aktarmak.
4. Gözlük gibi aksesuarları telefon kamerasında kullanıcının yüzüne gerçek zamanlı yerleştirmek [12].

Proje ayrıca şu araştırma sorusunu yanıtlamayı amaçlar: *küçük ve hızlı bir model, sanal deneme
hattında büyük bir temel modele ne kadar yaklaşabilir?* Karşılaştırma yalnızca doğrulukla değil,
çıkarım süresi ve model boyutuyla da yapılır, çünkü hedef uygulamanın tarayıcıda ve telefonda
çalışmasıdır (bkz. 3. bölüm).

### 1.4 Kapsam

Proje iki döneme yayılır.

**Birinci dönem (bu rapor):**

- Kadın ve erkek avatarların Blender + MPFB2 ile üretilmesi, yedi ölçü için şekil anahtarları
  (shape key) ve kalibrasyon tablosu.
- Kullanıcı ölçülerini avatar ağırlıklarına çeviren **ölçü çözücü** ve doğruluk testi.
- Beden tablosuyla **beden uygunluğu** (çevre ölçüleri ve iç bacak uzunluğu).
- Kıyafet tanıma için veri seti toplama ve etiketleme kuralları, tür sınıflandırma modelinin eğitimi ve
  temel modelle (CLIP [10]) karşılaştırma altyapısı.
- Yapay zekâ servisinin sözleşmesi ve veri tabanı şeması.
- React tabanlı web arayüzü: ölçü girişi, avatar görüntüleyici, beden önerisi.
- Ön çalışma olarak tişört için parametrik 3B kıyafet şablonu.

**İkinci dönem:** segmentasyon ve anahtar nokta modellerinin eğitimi, desen bükme ile ürün dokusunun
şablona aktarılması, diğer kıyafet türleri (gömlek, elbise, pantolon, etek) için şablonlar, gözlük ve
yüzük gibi aksesuarların deneme ekranı, kullanıcı testleri.

**Kapsam dışı:** kumaşın fizik tabanlı simülasyonu (kıyafet önceden hazırlanmış şablonlarla
giydirilir), fotoğraftan vücut ölçüsü çıkarma (ölçüler kullanıcıdan alınır) ve satın alma, ödeme gibi
e-ticaret işlevleri.

### 1.5 Raporun yapısı

Raporun geri kalanı şöyle düzenlenmiştir. **2. bölümde** görüntü tabanlı sanal deneme, ölçülerden 3B
vücut modeli, 3B kıyafet modelleme, kıyafet tanıma, beden önerisi ve gerçek zamanlı AR deneme
alanlarındaki çalışmalar karşılaştırılır ve projenin bu alandaki konumu belirtilir. **3. bölümde**
sistem gereksinimleri ve mimarisi, kullanılan araçlar ve veri setleri, avatar, ölçü çözücü, beden
uygunluğu ve yapay zekâ modellerinin gerçekleştirilmesi ile test yöntemi anlatılır. **4. bölümde** şu
ana kadar elde edilen bulgular, özellikle ölçü doğruluğu testinin sonuçları sunulur. **5. bölümde** iş
paketleri, zaman planı, riskler ve kalan işler, **6. bölümde** veri toplama ve kişisel verilerle ilgili
etik konular ele alınır. **Ek A**'da projede kullanılan standartlar ve gerçekçi kısıtlar özetlenir.

---

## Bu bölümde yeni geçen kaynaklar (IEEE)

Aşağıdakiler `literatur.md`'de yok, Giriş için eklendi. Künyeler INFORMS yayıncı sayfası ve RePEc
kaydından, [14] Crossref kaydından doğrulandı.

[13] Y. Hong and P. A. Pavlou, "Product fit uncertainty in online markets: Nature, effects, and
antecedents," *Inf. Syst. Res.*, vol. 25, no. 2, pp. 328–344, 2014, doi: 10.1287/isre.2014.0520.

[14] A. Nestler, N. Karessli, K. Hajjar, R. Weffer, and R. Shirvany, "SizeFlags: Reducing size and fit
related returns in fashion e-commerce," in *Proc. 27th ACM SIGKDD Conf. Knowl. Discov. Data Min. (KDD)*,
2021, pp. 3432–3440, doi: 10.1145/3447548.3467160.

[15] Y. Wang, V. Ramachandran, and O. R. Liu Sheng, "Do fit opinions matter? The impact of fit context
on online product returns," *Inf. Syst. Res.*, vol. 32, no. 1, pp. 268–289, 2021,
doi: 10.1287/isre.2020.0965.

Giriş'te literatürden kullanılanlar: [1] VITON, [2] HR-VITON, [3] SMPL, [6] TailorNet, [10] CLIP,
[11] Sembium vd., [12] Kartynnik vd.

**Bilerek kullanılmayanlar:** sektör anketlerindeki iade yüzdeleri (ör. "%53'ü bedenden") hakemli
olmadığı ve kaynağa göre çok değiştiği için metne sayı olarak girmedi; yalnızca "ilk sırada" ifadesi
kullanıldı.

## Sunum için (1 slayt)

**Problem → Amaç**
- İnternetten kıyafet denenemiyor; beden belirsizliği iadenin bir numaralı nedeni [13], [14]
- Mevcut çözümler ya görsel (ölçü yok) ya istatistik (görsel yok)
- Bizim hedefimiz: kendi ölçünle şekillenen avatar + beden önerisi + tarayıcıda/telefonda çalışma
- 1. dönem: avatar, ölçü çözücü, beden uygunluğu, veri ve Model 1 · 2. dönem: desen aktarma, diğer türler, aksesuar
