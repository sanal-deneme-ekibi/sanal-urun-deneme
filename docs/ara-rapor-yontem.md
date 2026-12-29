# Ara rapor — Yöntem bölümü (taslak)

Bu belge ara raporun yöntem bölümünün taslağıdır (#35). Rapora kopyalanmadan önce ekip
okumalı; sonundaki **Rapora girmeden önce kapatılacaklar** listesi henüz kapanmadı.

Kaynak belgeler: [`ml/veri-protokolu.md`](../ml/veri-protokolu.md) ·
[`docs/glb-sozlesmesi.md`](glb-sozlesmesi.md) · [`services/ai/README.md`](../services/ai/README.md)

> **Sayılar hakkında:** bu taslakta yer alan ölçüm sonuçları yalnızca çalıştırılıp
> kaydedilmiş olanlardır. Ölçü doğruluğu testi (#34) çalıştı, Tablo 2 sonuçlarını
> `ml/results/olcu-dogrulugu/rapor.md`'den alıyor. Model 1 metrikleri (#33) ve Tablo 1
> `ml/results/model1/rapor.md`'den geliyor.

---

## 1. Sistemin genel akışı

Kullanıcı almak istediği kıyafetin fotoğrafını yükler. Sistem sırasıyla şunları yapar:

1. **Tür tanıma** — ürün beş türden hangisi (tişört, gömlek, elbise, pantolon, etek).
2. **Segmentasyon** — ürünün kumaş maskesi çıkarılır, arka plan ve manken ayıklanır.
3. **Anahtar nokta bulma** — maskenin üzerinde sabit sayıda yapısal nokta bulunur
   (tişört için 7: yaka ortası, iki omuz, iki kol ucu, iki etek ucu).
4. **Desen bükme** — ürünün dokusu, anahtar noktalar kullanılarak 3B kıyafet şablonunun
   standart UV düzenine oturtulur.
5. **Giydirme** — şablon, kullanıcının ölçüleriyle şekillenmiş kişisel avatara giydirilir.

Buna paralel iki hat daha çalışır: kullanıcının cm cinsinden ölçüleri avatarın shape key
ağırlıklarına çevrilir (**ölçü çözücü**), ve ürün sayfasındaki beden tablosu avatarın
ölçüleriyle karşılaştırılarak **beden uygunluğu** dar/uygun/bol olarak sunulur.

Birinci dönemin kapsamı: 1–3. adımların veri altyapısı ve eğitimi, ölçü çözücü, beden
uygunluğu, servis sözleşmesi ve veri tabanı şeması. 4. ve 5. adımlar ikinci döneme bırakıldı.

---

## 2. Yapay zekâ hattı ve modeller

### 2.1 Model 1 — tür sınıflandırma

Beş sınıflı sınıflandırma. Mimari olarak **EfficientNet-B0** (alternatif: MobileNetV3)
seçildi; ImageNet ağırlıklarıyla başlatılıp kendi setimizle ince ayar yapıldı. Planlanan
DeepFashion2 ön eğitimi, kendi setimizle alınan sonuç yeterli bulunduğu için yapılmadı.
Eğitim iki aşamalı: 5 epoch yalnızca yeni sınıflandırma katmanı, 25 epoch ağın tamamı.
Modelin site zeminini öğrenmemesi için eğitimde maskenin dışı rastgele renge boyandı.

Modelin gördüğü girdi **görselin tamamı değil, kırpılmış üründür**. Kırpma, segmentasyon
maskesinin sınırlayıcı kutusundan %5 pay bırakılarak üretilir (`ml/scripts/kirp.py`). Bu
seçimin gerekçesi: bir insanlı fotoğrafta hem tişört hem pantolon bulunur; kırpma etiketlenmeyen
diğer giysilerin çoğunu dışarıda bırakır. Çalışma zamanında da ürün kırpılmalıdır: kırpılmadan
verilen insanlı görsellerde doğruluk 27/31'den 19/31'e düştü.

Sınıf tanımı kumaş ya da kol uzunluğuna değil tek bir yapısal kurala bağlandı: **boydan boya
düğme sırası ve yakası olan üst `gomlek`, olmayan `tisort`.** Polo yaka, kazak ve uzun kollu
yakasız üstler bu kurala göre `tisort` sayılır. Kurala rağmen tereddüt edilen görsel
etiketlenmez, haftalık toplantıda karara bağlanır ve karar protokole eklenir. Amaç
etiketleyiciler arası tutarlılık: üç kişi etiketlediği için öznel sınırlar sistematik
gürültü üretir.

**Kıyas:** CLIP, eğitimsiz ve sıfır örnekli. Karşılaştırmada doğruluk tek başına değil,
**çıkarım süresi (ms) ve model boyutu (MB)** de raporlanıyor (Tablo 1).

### 2.2 Model 2 — segmentasyon

Ürünün kumaş maskesini çıkarır. Maskeye yalnızca kumaş girer; ten, saç, arka plan, askı ve
manken ayağı dışarıda kalır. Ürünün arkasından görünen parçalar (örneğin kolun arkası)
maskeye dâhil edilmez, örtülü kıyafette yalnızca görünen kısım çizilir.

Eğitim verisi CVAT'ta poligon olarak etiketlenir. Her maskeye iki nitelik yazılır:
`gorunum` (düz / manken / insan) ve `kirpik` (ürünün bir kısmı kadraj dışında mı).
`gorunum` niteliği hem bölmede katman değişkeni olarak kullanılır hem de modelin her iki
sergileme biçimini de görmesini güvence altına alır.

### 2.3 Model 3 — anahtar nokta bulma

Tişört için 7 nokta: `yaka_orta`, `omuz_sol`, `omuz_sag`, `kol_sol`, `kol_sag`, `etek_sol`,
`etek_sag`. Sol ve sağ **giyenin** solu ve sağıdır, bakanın değil.

İki tasarım kararı:

- **Nokta sayısı sabittir.** Görünmeyen nokta (örneğin kol arkada kalmış) silinmez,
  `occluded` işaretlenir; model sabit uzunlukta çıktı bekler.
- **Noktalar isimle eşleştirilir, sırayla değil.** CVAT'ın dışa aktarmada sırayı
  değiştirebildiği görüldüğü için hem doğrulama betiği hem dönüştürücü eşleştirmeyi isim
  üzerinden yapar. Sıra bağımlılığı sessiz bir hata kaynağıdır: yanlış sıralanmış noktalar
  desen bükmeyi yanlış yere oturtur ve bu ancak görsel sonuçta fark edilir.

### 2.4 Beden uygunluğu neden model değil

Planda isteğe bağlı duran dördüncü model (dar / uygun / bol tahmini) çıkarıldı. Böyle bir model,
hangi kişinin hangi bedeni denediğini ve sonucun nasıl olduğunu gösteren gerçek deneme verisi
gerektirir; projede bu veri yok. Karar beden tablosuna dayanan kurallarla veriliyor. İleride
kullanıcı geri bildirimi toplanırsa model eklenebilir.

---

## 3. Veri seti

### 3.1 Kaynaklar ve lisans koşulları

| Kaynak | İçerik | Kullanım | Lisans / koşul |
|---|---|---|---|
| DeepFashion2 | ~491 bin görsel, 13 tür, maske + anahtar nokta | Model 1–3 ön eğitim | Başvuru formu ile erişim. Yalnızca ticari olmayan araştırma; görsellerin telifi CUHK'de değil; çoğaltma, satış ve dağıtım yasak (kurum içi kendi kullanımı istisna); erişim her an kesilebilir |
| Fashionpedia | Segmentasyon maskeleri | Model 2 ek veri | Etiketler ve ontoloji **CC BY 4.0**. Görsellerin telifi Fashionpedia'da değil; Flickr, Unsplash, Pexels gibi sağlayıcıların kendi koşulları geçerli. Ticari olmayan kısıt yok |
| VITON-HD | Düz ürün fotoğrafları | Model 2 ek veri | **CC BY-NC 4.0** — ticari olmayan kullanım, makaleye atıf ve yapılan değişikliklerin belirtilmesi şartıyla. Veri seti açıkça yalnızca araştırma amaçlı |
| ANSUR II | Binlerce kişinin vücut ölçüsü | Avatar aralıkları, ölçü doğruluğu testi | ABD Ordusu Natick tarafından 2017'de kamuya açıldı; ilgili teknik raporlar "approved for public release, distribution unlimited" ibaresi taşır |
| Kendi setimiz | 800–1500 Türk e-ticaret ürün görseli | İnce ayar ve test | Yalnızca araştırma; yayınlanmaz, depoya konmaz, üçüncü kişiyle paylaşılmaz |
| Kendi setimiz | 60–90 kendi kıyafetimiz, mezurayla ölçülmüş | Uçtan uca ölçü doğrulama | Kendi çektiğimiz fotoğraflar; raporda örnek görsel bunlardan seçilir |
| Kendi setimiz | 300–500 beden tablosu | Ölçü çözücü testi | Ürün sayfasından sayı olarak alınır |

### 3.2 Kendi setimiz neden gerekli

Hazır setler Türk e-ticaret sitelerinin görsel diliyle eşleşmiyor ve hiçbiri **beden tablosu**
içermiyor. Projenin ayırt edici tarafı ürünün gerçek ölçülerini kullanması olduğu için,
görsel ile o ürünün beden tablosunu birlikte içeren bir sete ihtiyaç var; bu yalnızca elle
toplanarak elde edilebiliyor.

Tür dağılımı dengeli tutuluyor (tişört ve pantolon 200–300, gömlek ve elbise 150–250, etek
100–200), aksi hâlde Model 1 çoğunluk sınıfa kayar. Her tür içinde en az %30 düz, en az %30
manken/insan olması şartı var.

### 3.3 Toplama kuralları

Toplu indirme betiği yazılmıyor, görseller elle alınıyor ve sitelerin `robots.txt`
kurallarına uyuluyor. Filigranlı görseller alınmıyor; aynı ürünün ikiden fazla fotoğrafı
alınmıyor (set şişer, çeşitlilik artmaz). Her görselin kaynak linki `kaynak.csv`'de tutuluyor;
kaynağı belirsiz görsel sete girmiyor.

**İnsan yüzü:** yüz görünen görsel atılmıyor, yüz bulanıklaştırılıyor (OpenCV yüz bulma +
Gaussian, `ml/scripts/yuz_bulanik.py`). Kırpma tercih edilmedi, çünkü yakadan kesilen bir
tişörtte `yaka_orta` anahtar noktası kaybolur ve görsel Model 3 için kullanılamaz hâle gelir.
Bulanıklaştırılmış görsel orijinalinin yerine geçer, orijinal saklanmaz.

### 3.4 Etiketleme ve dışa aktarma

Etiketleme CVAT üzerinde, üç üyenin de aynı şema ile çalıştığı tek bir projede yapılıyor.
Şema: beş tür için poligon etiketi (`gorunum` ve `kirpik` nitelikleriyle) ve tişört için
7 noktalı ayrı bir iskelet etiketi.

**Dışa aktarma biçimi ölçülerek seçildi.** Üç görsellik bir deneme görevinde maske, 7 nokta
ve nitelikler elle yazılıp üç biçim de denendi:

| Biçim | Maske | 7 nokta | `gorunum` / `kirpik` |
|---|---|---|---|
| COCO 1.0 | var | **sessizce düşüyor** | var |
| COCO Keypoints 1.0 | yok | var | yok |
| Datumaro 1.0 | var | var | var |

COCO 1.0'ın davranışı özellikle tehlikeli: nokta adları `categories` bölümünde göründüğü için
dosyaya bakıldığında noktalar varmış gibi durur, ama `annotations` bölümünde tek bir anahtar
nokta yoktur. Bu deneme yapılmasaydı kayıp ancak model eğitimi aşamasında fark edilecekti.

Sebep şemada bir hata değil: CVAT iskeleti ayrı bir etiket olarak tutar, poligon etiketinin
içine nokta gömülemez. Bu yüzden dışa aktarma Datumaro 1.0 ile yapılıyor ve
`ml/scripts/birlestir.py` ile tek bir COCO dosyasına çevriliyor; eğitim tarafı standart COCO
okumaya devam ediyor. Maske ile iskeleti CVAT'ın grup numarasından eşleşiyor; bir görselde
birden çok kıyafet varsa gruplama zorunlu, gruplanmamışsa betik sessizce yanlış eşleştirmek
yerine hata verip duruyor.

Her dışa aktarmadan sonra `ml/scripts/dogrula.py` çalıştırılıyor: tür adları listeye uyuyor mu,
her tişört maskesinin 7 noktası var mı, poligonlar kapalı mı, nitelikler dolu mu.

### 3.5 Bölme

Eğitim / doğrulama / test ayrımı %70 / %15 / %15. İki kural var:

- **Bölme ürün bazlıdır, görsel bazlı değil.** Aynı ürünün ikinci fotoğrafı `-2` ekiyle
  adlandırılıyor ve bölme betiği ikisini aynı ürün sayıp aynı bölüme koyuyor. Aksi hâlde aynı
  ürünün bir fotoğrafı eğitimde diğeri testte kalır ve test sonucu olduğundan iyi çıkar.
- **Bölme tür ve görünüm değişkenlerine göre katmanlı yapılır**, böylece test bölümünde her
  türden ve her sergileme biçiminden örnek bulunur.

Bölme sabit bir rastgelelik tohumuyla üretiliyor, yani tekrarlanabilir (`ml/scripts/bol.py`).

---

## 4. 3B avatar ve kıyafet şablonu

Sistemin 3B tarafı iki varlıktan oluşuyor: kullanıcının ölçüleriyle şekillenen **avatar** ve
ürünün beden tablosuna göre şekillenen **kıyafet şablonu**. İkisi de Blender'da Python
betikleriyle üretiliyor (`blender/scripts/`), elle modelleme yapılmıyor; böylece bir ayar
değişince bütün dosyalar aynı betikle yeniden üretilebiliyor. Kadın ve erkek için ayrı avatar
ve ayrı şablon var. Dosyaların ortak kuralları (shape key adları, birimler, UV düzeni, anahtar
noktalar) `docs/glb-sozlesmesi.md`'de sabitlendi.

### 4.1 Avatar üretimi

Avatar, MakeHuman'ın Blender eklentisi **MPFB2** ile üretiliyor (`avatar_olustur.py`). Önce bütün
ölçüleri en küçük hâlinde bir taban vücut, sonra her shape key için o ölçünün en büyük hâli
üretiliyor. Avatarın yedi shape key'i var: `height`, `chest`, `waist`, `hip`, `weight`,
`arm_length`, `leg_length`. Kol ve bacak boyu boydan bağımsız key'ler: aynı boyda kolu ya da
bacağı uzun insanları da gösterebilmek için. Key'lerin aralıkları ANSUR II'deki gerçek kişileri
kapsayacak şekilde ayarlandı.

Tarayıcıda akıcı çalışması için taban vücut **20.000 üçgen** sınırının altına sadeleştiriliyor.
Sadeleştirilmiş mesh'in her köşesi tam çözünürlüklü yüzeydeki bir üçgene bağlanıyor ve aynı bağ
bütün key'lere uygulanıyor; böylece hepsi aynı topolojide shape key oluyor (MakeHuman'ın proxy
yöntemine benzer).

Görünüm bilinçli olarak **vitrin mankeni**: kasık ve yüzdeki anatomik ayrıntılar Laplace
yumuşatmasıyla siliniyor, avatar iç çamaşırlı (kadında sütyen ve külot, erkekte boxer). Çamaşır
ayrı bir mesh değil, cilt dokusuna çiziliyor; avatar tek mesh kalıyor, çamaşır shape key'lerle
birlikte geriliyor ve ölçümleri etkilemiyor.

### 4.2 Avatarın ölçülmesi ve kalibrasyonu

Ölçü çözücünün (5. bölüm) ihtiyaç duyduğu "her key her ölçüyü ne kadar değiştiriyor" bilgisi
Blender'da avatar ölçülerek çıkarılıyor (`olcum.py`). Çevreler vücudun yatay kesitlerinden
ölçülüyor: kesitin dışbükey zarfının çevresi, yani mezuranın vücudu sardığı uzunluk. Ölçüm
yükseklikleri sabit bir yüksekliğe değil vücudun kendi işaret noktalarına (kasık, koltuk altı)
göre tanımlı; böylece bacak boyu değişince bel ölçüsü yanlış yere kaymıyor. Kol boyu omuz
başından bileğe, iç bacak kasıktan yere ölçülüyor. Kilo, mesh hacminden yoğunlukla hesaplanıyor;
yoğunluk ANSUR II'deki gerçek kişilerle ayarlandı (kadın 1,06, erkek 1,12 kg/L).

Key'ler birlikte açıldığında etkileri tam toplanmadığı için kalibrasyon, key'leri tek tek 0'dan
1'e götürerek değil, **taban + her key tek başına + 40 rastgele karışım** üzerinde en küçük
kareler uyumuyla bulunuyor. Doğrusal modelin hatası uyumda kullanılmayan 12 ayrı karışımla
ölçülüyor; ölçü başına ortalama hata kadında göğüs 0,36, bel 0,28, kalça 0,40 cm, erkekte göğüs
0,46, bel 0,67, kalça 0,54 cm; boy ve iç bacakta 0,05 cm'nin altında.

### 4.3 Tişört şablonu

Şablon, hazır bir kıyafet modeli değil, avatarın kendi vücudundan **prosedürel** olarak
üretiliyor (`sablon_tisort.py`):

1. Gövde, vücudu yatay düzlemlerle keserek örülüyor: her kesitin dışbükey zarfına bolluk payı
   ekleniyor ve zarf sabit sayıda noktaya (64) bölünüyor. Göğsün altında kumaş göğüsten düz
   iniyor, bele oturmuyor.
2. Kollar, kol ekseni boyunca eksene dik kesitlerle aynı şekilde örülüyor ve gövdedeki **kol
   ağzına dikiliyor**: mesh'te açık kenar yalnızca yaka, etek ve iki manşet.
3. Her halka aynı sayıda noktadan oluştuğu için bütün vücut key'leri ve ürün ölçüleri aynı
   topolojide çıkıyor; farkları shape key oluyor. Şablon, avatarın yedi vücut key'ini aynı
   adlarla taşıyor; arayüz avatara verilen ağırlıkları şablona da veriyor ve tişört avatarla
   birlikte şekil değiştiriyor.

Şablonun ayrıca üç **ürün key'i** var: `length` (tişört boyu), `width` (en, göğüs bolluğu) ve
`sleeve` (kol boyu). Bunlar beden tablosundaki `boy_cm`, `en_cm`, `kol_cm` sütunlarına karşılık
geliyor. Ürün key'lerinin ağırlıkları, avatardakine benzer bir kalibrasyon ve sınırlı en küçük
kareler çözücüsüyle tablodaki ölçülerden bulunuyor. Fark şu: kıyafetin ölçüsü vücuda da bağlı
(büyük göğüslü vücuttaki tişört de daha geniş), bu yüzden kalibrasyon vücut key'lerinin kıyafet
ölçüsüne etkisini de (`govde_etki`) taşıyor. Bu etki hesaba katılmadığında 27 durumda ortalama
hata 6,8 cm, katıldığında 3,2 cm ölçüldü (#41).

`width` key'inin alt sınırı, kumaşın deriye en çok yaklaşabileceği yer olarak ayarlandı:
daha dar bir değerde kalça ve kürek kemiğinde deri kumaştan dışarı çıkıyor. Bu ayarla varsayılan
kadın vücutta M bedeni tabloya tam oturuyor; vücuttan dar bir bedenin (ör. S) en dar hâline
inilemiyor ve arayüz bunu "avatarda biraz bol görünür" diye bildiriyor, çünkü o beden o kişiye
gerçekte de olmaz.

Şablonun UV düzeni sabit (ön, arka, kollar) ve Model 3'ün yedi anahtar noktasının şablon
üzerindeki karşılıkları ayrı bir dosyada tutuluyor (`sablon_tisort_<model>.keypoints.json`).
İkinci dönemin desen bükme adımı (1. bölüm, 4. adım) bu ikisinin üzerine kurulacak: ürün
fotoğrafındaki noktalar şablondaki karşılıklarına eşlenerek doku UV düzenine oturtulacak.

**Kapsam notu.** Plana göre giydirme ikinci dönemin işiydi; tişört şablonu ve giydirme birinci
dönemde ön çalışma olarak hazırlandı ve arayüzde çalışıyor. Diğer türlerin (pantolon, gömlek,
elbise, etek) şablonları ve desen bükme ikinci döneme kalıyor.

---

## 5. Ölçü çözücü

### 5.1 Problem

Avatar, Blender'da tanımlanmış yedi shape key ile şekilleniyor: `height`, `chest`, `waist`,
`hip`, `weight`, `arm_length`, `leg_length` (4.1). Her key 0–1 arasında bir ağırlık alıyor. Kullanıcı ise cm cinsinden ölçü
giriyor. Çözücünün işi bu dönüşümü ters yönde yapmak: verilen ölçülere en yakın avatarı
üreten ağırlıkları bulmak.

Zorluk, key'lerin birbirinden bağımsız olmaması. `weight` bütün çevreleri büyütüyor, `height`
kiloyu artırıyor. Yani tek bir ölçüyü tek bir key'le ayarlamak mümkün değil.

### 5.2 Kalibrasyon tablosu ve doğrusal model

Her key'in her ölçüye etkisi Blender'da bir kez ölçülüp kalibrasyon dosyasına yazılıyor
(`assets/models/avatar_<model>.calib.json`, nasıl ölçüldüğü 4.2'de). Model doğrusal:

```
olcu = taban[olcu] + Σ etki[key][olcu] × agirlik[key]
```

Doğrusallık varsayımı iki yerde sınandı: kalibrasyonda kullanılmayan 12 karışımda cm
ölçülerinin ortalama hatası 0,7 cm'nin altında (4.2), ve ölçü doğruluğu testinde (#34) 20 gerçek
kişi için çözücünün tahmini ile avatarın Blender'da ölçülen değeri arasındaki ortalama fark ölçü
başına en çok 1,2 cm (kadında kalça); diğer ölçülerde daha küçük (`ml/results/olcu-dogrulugu/rapor.md`).

### 5.3 Yöntem

Ağırlıklar 0–1 aralığında kalmak koşuluyla `Σ (ulasilan − hedef)²` en küçükleniyor:
**sınırlı en küçük kareler**, izdüşümlü gradyan (projected gradient) ile çözülüyor. Yedi
bilinmeyen ve en çok yedi denklem olduğu için küçük bir yineleyici çözüm yetiyor, dış kütüphane
gerekmiyor ve hesap tarayıcıda çalışıyor.

Kilo, kol boyu ve iç bacak **isteğe bağlı** ölçüler: kullanıcı bilmiyorsa girmiyor, o ölçü hedefe
girmiyor ve ilgili key'ler diğer ölçülerden çözülüyor.

Her ölçünün bir önem katsayısı var; boy diğerlerinden yüksek tutuldu, çünkü boy hatası
görsel olarak en çabuk fark edilen hata.

### 5.4 Kilo kararı

Avatar aynı anda hem çevreleri hem kiloyu tutturamıyor. Ölçüldü: kilo hedefe eklenmediğinde
normal aralıklarda çevre hatası 0,0 cm'ye iniyor; kilo hedefe eklendiğinde çevre hatası
0,5–1,5 cm'ye çıkıyor ve kilo yine de 7–14 kg sapıyor. Kıyafet uygunluğu çevrelere bağlı
olduğu için kilo zorunlu bir hedef değil: kullanıcı isterse giriyor ve çözücü onu düşük bir önem
katsayısıyla (0,3) kullanıyor; böylece kilo çevreleri bozmadan yalnızca ince ayar yapıyor.
Girilmediğinde avatarın kilosu hacminden çıkıyor; ölçü doğruluğu testinde bu kilo gerçek kiloya
ortalama 2,7–2,8 kg yakın çıktı (Tablo 2).

### 5.5 Sınır durumları

Kullanıcının ölçüsü avatarın kapsadığı aralığın dışındaysa ilgili ağırlık 0 veya 1'e dayanıyor
ve o key `sinirda` listesine giriyor. Arayüz uyarıyı `sinirda`'ya değil ölçü başına dönen
`fark` değerine bakarak gösteriyor: bir ağırlığın sınıra dayanması tek başına sorun değil,
çünkü key'ler birbirinin yerini tutabiliyor ve çözücü ölçüyü başka bir key'le yakalayabiliyor.
Ölçünün gerçekten tutturulamadığını `fark` söylüyor; `sinirda` tanı amaçlı.

---

## 6. Beden uygunluğu

Çözücünün çıktısı uygunluk hesabının girdisi. Ürünün beden tablosundaki ölçüler avatarın
**ulaştığı** ölçülerle karşılaştırılıyor (kullanıcının yazdığı hedefle değil: kullanıcı
avatarda ne görüyorsa öneri de ona göre olmalı).

**Birim kuralı:** ürün ölçüleri düz serili genişliktir (ürün masaya serilmişken ölçülen en),
vücut ölçüleri çevredir. Karşılaştırma `urun_olcusu × 2` ile yapılıyor. `boy`, `kol` ve
`ic_bacak` uzunluk olduğu için çarpılmıyor. Ürünün `boy` ve `kol` ölçüsünün vücutta karşılığı
olmadığı için bunlar kullanıcıya "karşılaştırılamayan" olarak bildiriliyor. `ic_bacak` ise
kullanıcı iç bacağını girdiyse pantolonda doğrudan karşılaştırılıyor (kısa / uygun / uzun) ama
bedeni değiştirmiyor, not olarak gösteriliyor: pantolonda bedeni bel ve kalça belirler, uzunluk
paça ya da boy seçeneğiyle çözülür.

Türe göre bakılan ölçüler: tişört ve gömlekte göğüs; elbisede göğüs, bel, kalça; pantolonda
bel ve kalça; etekte bel ve kalça.

Sonuç tek bir etiket değil, **ölçü başına** dönüyor ("göğüs 4 cm dar"), çünkü beli uyan ama
kalçası dar bir pantolonu "dar" diye tek kelimeyle geçmek kullanıcıya bilgi vermiyor.

Eşikler (`dar: 4 cm`, `bol: 12 cm`) şu an ilk tahmin; gerçek ürünlerle ayarlanacak. Eşiklerin
tek bir yerde sabit tutulmasının nedeni bu.

İki kayan nokta hatası bu hesapta bulunup düzeltildi: eşiğe tam oturan payların yuvarlama
gürültüsüyle yanlış tarafa düşmesi, ve ortadan eşit uzaklıktaki iki bedenin arasında kazananın
gürültüyle belirlenmesi. İkincisi aynı kullanıcıya aynı ölçülerle farklı beden önerilmesi
anlamına geliyordu.

---

## 7. Servis ve veri tabanı

**Servis.** Yapay zekâ tarafı FastAPI ile ayrı bir servis olarak yazıldı. İlk uç nokta
`POST /tur`: görsel yüklenir, tür ve güven değeri döner. Model 1 eğitildi ama servise
henüz bağlanmadı, cevap şu an sahte; yanıt `model_hazir: false` alanını taşıyor, böylece arayüz cevabın gerçek
olmadığını biliyor. Bu sıralama bilinçli: **sözleşme modelden önce sabitlendi**, arayüz uca
baştan bağlanabildi ve model gelince yalnızca içi değişecek. Dosya türü ve boyut denetimi
(5 MB sınırı) var, hatalar 400 ile dönüyor.

**Veri tabanı.** PostgreSQL (Supabase). Beş tablo: kullanıcı profilleri, ölçüler, ürünler,
beden tabloları ve denemeler. Yetkilendirme uygulama katmanında değil **veri tabanı
seviyesinde satır bazlı güvenlikle (RLS)** yapılıyor: bir kullanıcı yalnızca kendi
satırlarını görebiliyor. Gerekçe, ölçü ve vücut verisinin hassas olması; uygulama
katmanındaki bir hata bu durumda veriyi açığa çıkarmıyor.

Kilo sütunu isteğe bağlı bırakıldı, çünkü hassas bir bilgi ve kullanıcının girmesi zorunlu
değil. Beden tabloları için "en az bir ölçü dolu olmalı" kısıtı var; tür başına hangi
sütunların anlamlı olduğu değiştiği için tek tek zorunlu kılınmadı.

---

## 8. Araştırma sorusu ve deneyler

**Araştırma sorusu:** küçük ve hızlı bir model, sanal deneme hattında büyük bir temel modele
ne kadar yaklaşabilir? Ölçüt yalnızca doğruluk değil; çıkarım süresi ve model boyutu da
ölçütün parçası, çünkü hedef tarayıcıda ve telefonda çalışabilmek.

Bundan çıkan deneyler:

1. **Model 1 ile CLIP kıyası** (#33) — aynı test bölümünde doğruluk, F1, çıkarım süresi (ms)
   ve model boyutu (MB).
2. **Ölçü doğruluğu testi** (#34) — 20 farklı ölçü seti için çözücü → avatar → Blender ile
   gerçek ölçüm zinciri; ölçü başına ortalama ve en büyük fark. Bu aynı zamanda kalibrasyon
   tablosunun doğrusal varsayımının ne kadar tuttuğunu gösteriyor. Kabul eşikleri: çevreler
   için 1 cm, kilo için 4 kg.

---

## 9. Ölçülebilir sonuçlar

> Tablo 1 #33'ün çıktısından (`ml/results/model1/rapor.md`), Tablo 2 #34'ün çıktısından (`ml/results/olcu-dogrulugu/rapor.md`) alındı.

**Tablo 1 — Model 1 ve CLIP kıyası** (ayrılmış test bölümü)

| Model | Doğruluk | F1 (makro) | Çıkarım süresi (ms) | Boyut (MB) |
|---|---|---|---|---|
| EfficientNet-B0 | %91,4 (64/70) | 0,911 | 43 | 16 |
| CLIP ViT-B/32 (sıfır örnekli) | %87,1 (61/70) | 0,874 | 145 | 605 |

%95 güven aralıkları (ürün bazlı bootstrap): %85–%97 ve %80–%94. Aralıklar örtüştüğü için
doğrulukta üstünlük iddia edilmiyor; fark boyut ve sürede. Karışıklık matrisi, zemin ve kırpma
deneyleri `ml/results/model1/rapor.md`'de.

**Tablo 2 — Ölçü doğruluğu** (ANSUR II'den 20 gerçek kişi: 10 kadın, 10 erkek)

Kullanıcı boy, göğüs, bel, kalça, kol boyu ve iç bacağı girmiş; çözücünün bulduğu ağırlıklarla
avatar kurulup Blender'da ölçüldü. Fark = avatarda ölçülen − girilen. Kilo girilmedi; avatarın
hacimden hesaplanan kilosu gerçek kiloyla karşılaştırıldı.

| Ölçü | Kadın: ortalama / en büyük | Erkek: ortalama / en büyük | Eşik |
|---|---|---|---|
| Boy (cm) | 0,0 / 0,2 | 0,1 / 0,3 | 1 cm |
| Göğüs (cm) | 0,6 / 1,2 | 0,4 / 1,3 | 1 cm |
| Bel (cm) | **1,0 / 4,2** | 0,7 / 1,4 | 1 cm |
| Kalça (cm) | **1,2 / 3,9** | 0,9 / 1,6 | 1 cm |
| Kol boyu (cm) | 0,4 / 0,8 | 0,7 / 3,5 | 1 cm |
| İç bacak (cm) | 0,4 / 2,0 | 0,7 / 3,4 | 1 cm |
| Kilo (kg, girilmedi) | 2,8 / 10,2 | 2,7 / 6,9 | 4 kg |

Ortalamada boy, göğüs, kol ve iç bacak eşiğin altında; kadında bel ve kalça eşikte ya da az
üstünde. En büyük farklar avatarın aralığının sınırına dayanan uç vücut tiplerinde çıkıyor:
kadında "elma" (bel kalçaya göre geniş) ve "kısa-dolu" setler, erkekte uzun bacaklı set. Bu
setlerde çözücünün bir ya da birkaç ağırlığı 0 veya 1'e dayandı; yani hata çözücüden değil,
avatarın o vücut tipini kapsamamasından geliyor. Yalnızca boy, göğüs, bel ve kalça girildiğinde
(kol ve iç bacak bilinmeden) çevre sonuçları neredeyse aynı kalıyor. Ayrıntılı tablo ve sınırda
kalan setlerin listesi `ml/results/olcu-dogrulugu/rapor.md`'de.

---

## Rapora girmeden önce kapatılacaklar

- [x] Model 4 plandan çıkarıldı (bölüm 2.4), uygunluk kural tabanlı kaldı
- [x] Tablo 1, #33'ün `ml/results/model1/` çıktısından dolduruldu
- [x] Tablo 2, #34'ün `ml/results/` çıktısından dolduruldu
- [ ] Ekip taslağı okumalı (3B tarafı Tuğçe tarafından 4. bölüm olarak yazıldı; 1. bölümdeki
      4. ve 5. adımların anlatımı bununla uyumlu)
- [ ] ANSUR II'nin indirileceği kaynaktaki dağıtım ibaresi birebir teyit edilmeli
- [ ] Hocaya sunulacak demoyla tutarlılık kontrolü
