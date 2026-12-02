# Literatür taraması (taslak)

Ara raporun **2. Literatür Taraması ve İlgili Çalışmalar** bölümü için. Bölümün EK-3 rapor şablonu
kuralları:

- **BMU407 Ara Rapor:** en az 5 kaynak (en az 3'ü İngilizce). **Final ve Tez:** en az 8 (en az 5'i İngilizce).
  Aşağıdaki 12 kaynak final hedefini de karşılıyor; bahar raporlarında yeni çalışmalarla genişletilir.
- Çalışmalar **karşılaştırmalı** verilir: yöntem, güçlü ve eksik yönler, projenin literatürdeki konumu.
- Kaynaklar **IEEE** biçiminde, metindeki **geçiş sırasına göre** numaralanır: [1], [2]–[4].

Künyeler (yazar, yıl, sayfa, DOI) yayıncı sayfaları, CVF Open Access, PMLR ve dblp kayıtlarından doğrulandı.
Rapora geçirirken numaralar metindeki sıraya göre korunmalı; yeni kaynak eklenirse araya girdiği yerden
sonrası yeniden numaralanır.

**Kim genişletir:** 2.1 ve 2.6 Derya · 2.2 ve 2.3 Tuğçe · 2.4 Zeynep · 2.5 Derya ya da Tuğçe.
Her kişi kendi alt başlığına bahar için 1–2 yeni çalışma ekleyebilir (ör. Fashionpedia, MobileNetV3,
CLOTH3D, TryOnDiffusion); eklenen her kaynağın künyesi aynı şekilde doğrulanır.

---

## 2. Literatür taraması ve ilgili çalışmalar (rapor metni taslağı)

Sanal kıyafet deneme çalışmaları iki ana yaklaşıma ayrılır: kıyafeti iki boyutlu bir kişi fotoğrafının
üzerine yeniden çizen **görüntü tabanlı** yöntemler ve kıyafeti üç boyutlu bir vücut modeline giydiren
**3B tabanlı** yöntemler. Projemiz ikinci yaklaşımı, kullanıcının ölçüleriyle şekillenen bir avatar ve
ürün sayfasındaki beden tablosuyla birleştirir. Bu bölümde iki yaklaşımın temsilci çalışmaları,
projenin dayandığı veri ve model çalışmaları ile beden önerisi ve gerçek zamanlı artırılmış gerçeklik
(AR) çalışmaları özetlenmiştir.

### 2.1 Görüntü tabanlı sanal deneme

VITON [1], bir kıyafet görselini kişi fotoğrafındaki ilgili bölgeye 3B bilgi kullanmadan aktaran ilk
yaygın çalışmalardandır: önce kaba bir sonuç üretir, ardından ikinci bir ağ kıyafet bölgesini
keskinleştirir. HR-VITON [2] aynı problemi yüksek çözünürlükte ele alır ve kıyafetin bükülmesi ile
segmentasyon haritasının üretimini tek bir modülde birleştirerek hizalama hatalarını ve örtüşme
bozulmalarını azaltır. Bu yöntemler gerçekçi görüntü üretir; ancak çıktı tek bir fotoğraftır, kişinin
beden ölçüsünü bilmez, ürünün kullanıcıya dar mı bol mu geleceği sorusunu yanıtlamaz ve büyük üretici
ağlar gerektirdiği için tarayıcıda ya da telefonda çalıştırılması zordur.

### 2.2 Ölçülerden 3B vücut modeli

SMPL [3], binlerce 3B vücut taramasından öğrenilmiş, az sayıda şekil ve poz parametresiyle
denetlenen bir vücut modelidir ve 3B insan çalışmalarının fiilî standardı hâline gelmiştir. Wuhrer ve
Shu [4], bir vücut modelini yalnızca birkaç antropometrik ölçüden (boy, göğüs, bel vb.) kestirmeyi
inceler; bu, kullanıcının yalnızca mezura ölçülerini bildiği bizim senaryomuza en yakın problemdir.
Projemizde benzer bir eşleme, MakeHuman tabanlı avatarın shape key ağırlıkları ile cm ölçüleri
arasında ağırlıklı, sınırlı en küçük kareler çözücüsüyle kurulmuştur. Çözücünün doğruluğu, ABD
ordusunun 6.000'i aşkın kişiyi kapsayan açık antropometri verisi ANSUR II [5] içinden seçilen 20 gerçek
kişiyle ölçülmüştür (bkz. 4. bölüm, #34).

### 2.3 3B kıyafet modelleme ve doku aktarımı

TailorNet [6], kıyafetin 3B deformasyonunu vücut pozu, vücut şekli ve kıyafet stilinin bir fonksiyonu
olarak öğrenir; düşük ve yüksek frekanslı kırışıklıkları ayrı tahmin ederek fizik simülasyonuna yakın
sonuç verir, fakat bir simülasyon veri seti ve GPU gerektirir. Pix2Surf [7], ürün fotoğraflarındaki
dokuyu 3B bir vücut üzerindeki kıyafetin yüzeyine aktarmayı öğrenir; bu, projemizin ikinci döneme
bırakılan "desen bükme" adımının doğrudan karşılığıdır. Projemizde fizik simülasyonu yerine
parametrik bir kıyafet şablonu kullanılır: şablon vücut kesitlerinden üretilir, avatarın shape key'leriyle
birlikte şekil değiştirir ve beden tablosundaki ölçülere (boy, en, kol) kendi key'leriyle ulaşır; böylece
tarayıcıda gerçek zamanlı çalışır.

### 2.4 Kıyafet tanıma: veri setleri ve modeller

DeepFashion2 [8], yaklaşık 800 bin kıyafet örneği için kutu, maske ve yoğun anahtar nokta etiketleri
sunan bir kıyafet algılama, poz kestirimi ve segmentasyon kıyaslama setidir; projemizdeki tür
sınıflandırma ve anahtar nokta modellerinin ön eğitimi bu setle yapılacaktır (lisansı türetilmiş verinin
yayınlanmasını yasaklar, bkz. 6. bölüm). Tür sınıflandırma için seçilen EfficientNet [9], ağın derinliğini,
genişliğini ve girdi çözünürlüğünü tek bir katsayıyla birlikte ölçekleyerek düşük parametreyle yüksek
doğruluk elde eder. CLIP [10] ise 400 milyon görsel-metin çiftiyle eğitilmiş, hiç ince ayar yapmadan
(sıfır örnekle) sınıflandırma yapabilen büyük bir temel modeldir. Projenin araştırma sorusu bu iki uç
arasındadır: kendi setimizle ince ayar yapılmış küçük bir modelin, büyük bir temel modele doğruluk,
çıkarım süresi ve model boyutu açısından ne kadar yaklaştığı.

### 2.5 Beden önerisi

Sembium ve diğerleri [11], müşterilerin ve ürünlerin "gerçek beden" değerlerini geçmiş satın alma ve
iade kayıtlarından öğrenen gizli faktör modeliyle her müşteri–ürün çifti için küçük / uygun / büyük
tahmini yapar. Bu yaklaşım büyük bir satış geçmişi gerektirir ve yeni kullanıcı ya da yeni ürün için
çalışmaz. Projemiz geçmiş veriye ihtiyaç duymadan, avatarın ulaştığı vücut ölçülerini ürünün beden
tablosuyla doğrudan karşılaştırır (düz serili ürün genişliği × 2 − vücut çevresi = pay) ve sonucu
dar / uygun / bol olarak, ölçü ölçü gerekçesiyle sunar.

### 2.6 Gerçek zamanlı AR deneme

Kartynnik ve diğerleri [12], tek bir telefon kamerasından 468 noktalı yüz ağını mobil GPU'da gerçek
zamanlı kestiren modeli tanıtır; bu model MediaPipe Face Landmarker'ın temelidir ve projemizdeki gözlük
denemesinde gözlüğün yüze yerleştirilmesi için kullanılır.

### 2.7 Karşılaştırma ve projenin konumu

**Tablo 2.1.** Sanal deneme yaklaşımlarının karşılaştırması

| Çalışma | Yaklaşım | Kullanıcının beden ölçüsü | Beden önerisi | Tarayıcı / telefonda gerçek zamanlı | Gereken veri |
|---|---|---|---|---|---|
| VITON [1], HR-VITON [2] | 2B görüntü üretimi | Kullanılmaz | Yok | Hayır (büyük üretici ağ) | Kişi–kıyafet görsel çiftleri |
| TailorNet [6] | 3B, öğrenilmiş kıyafet deformasyonu | SMPL şekil parametreleri | Yok | Hayır (GPU) | Fizik simülasyonu veri seti |
| Pix2Surf [7] | 3B, fotoğraftan doku aktarımı | SMPL şekil parametreleri | Yok | Doku aktarımı gerçek zamanlı | Ürün fotoğrafları ve 3B kıyafetler |
| Sembium vd. [11] | Satış geçmişinden beden tahmini | Kullanılmaz (geçmişten öğrenilir) | Var (küçük / uygun / büyük) | Sunucu tarafı | Satın alma ve iade kayıtları |
| **Bu proje** | 3B, ölçüye dayalı avatar + parametrik şablon | cm ölçüleri (boy, göğüs, bel, kalça; isteğe bağlı kol, iç bacak, kilo) | Var (dar / uygun / bol, ölçü bazında) | Evet (tarayıcıda, WebGL) | Ürün görseli ve beden tablosu |

Görüntü tabanlı yöntemler gerçekçi görüntü üretir ama kullanıcının bedenini bilmez; 3B yöntemler
bedeni modeller ama ağır simülasyon ya da GPU gerektirir; beden önerisi çalışmaları ise görsel bir deneme
sunmaz ve satış geçmişine dayanır. Bu proje, kullanıcının cm ölçülerinden kurulan bir avatarı, beden
tablosuna göre şekillenen hafif bir kıyafet şablonu ve ölçü bazında gerekçelendirilen bir beden önerisiyle
birleştirerek, geçmiş veri gerektirmeyen ve tarayıcıda çalışan bir sanal deneme hattı önermektedir.
Hattın yapay zekâ adımlarında ise küçük bir modelin büyük bir temel modele ne kadar yaklaşabildiği
deneysel olarak incelenmektedir.

---

## Kaynaklar (IEEE)

[1] X. Han, Z. Wu, Z. Wu, R. Yu, and L. S. Davis, "VITON: An image-based virtual try-on network," in *Proc. IEEE/CVF Conf. Comput. Vis. Pattern Recognit. (CVPR)*, 2018, pp. 7543–7552.

[2] S. Lee, G. Gu, S. Park, S. Choi, and J. Choo, "High-resolution virtual try-on with misalignment and occlusion-handled conditions," in *Proc. Eur. Conf. Comput. Vis. (ECCV)*, Lecture Notes in Computer Science, vol. 13677, 2022, pp. 204–219, doi: 10.1007/978-3-031-19790-1_13.

[3] M. Loper, N. Mahmood, J. Romero, G. Pons-Moll, and M. J. Black, "SMPL: A skinned multi-person linear model," *ACM Trans. Graph.*, vol. 34, no. 6, Art. no. 248, 2015, doi: 10.1145/2816795.2818013.

[4] S. Wuhrer and C. Shu, "Estimating 3D human shapes from measurements," *Mach. Vis. Appl.*, vol. 24, no. 6, pp. 1133–1147, 2013, doi: 10.1007/s00138-012-0472-y.

[5] C. C. Gordon *et al.*, "2012 anthropometric survey of U.S. Army personnel: Methods and summary statistics," U.S. Army Natick Soldier Research, Development and Engineering Center, Natick, MA, USA, Tech. Rep. NATICK/TR-15/007, 2014.

[6] C. Patel, Z. Liao, and G. Pons-Moll, "TailorNet: Predicting clothing in 3D as a function of human pose, shape and garment style," in *Proc. IEEE/CVF Conf. Comput. Vis. Pattern Recognit. (CVPR)*, 2020, pp. 7363–7373.

[7] A. Mir, T. Alldieck, and G. Pons-Moll, "Learning to transfer texture from clothing images to 3D humans," in *Proc. IEEE/CVF Conf. Comput. Vis. Pattern Recognit. (CVPR)*, 2020, pp. 7023–7034.

[8] Y. Ge, R. Zhang, X. Wang, X. Tang, and P. Luo, "DeepFashion2: A versatile benchmark for detection, pose estimation, segmentation and re-identification of clothing images," in *Proc. IEEE/CVF Conf. Comput. Vis. Pattern Recognit. (CVPR)*, 2019, pp. 5337–5345, doi: 10.1109/CVPR.2019.00548.

[9] M. Tan and Q. V. Le, "EfficientNet: Rethinking model scaling for convolutional neural networks," in *Proc. 36th Int. Conf. Mach. Learn. (ICML)*, PMLR, vol. 97, 2019, pp. 6105–6114.

[10] A. Radford *et al.*, "Learning transferable visual models from natural language supervision," in *Proc. 38th Int. Conf. Mach. Learn. (ICML)*, PMLR, vol. 139, 2021, pp. 8748–8763.

[11] V. Sembium, R. Rastogi, A. Saroop, and S. Merugu, "Recommending product sizes to customers," in *Proc. 11th ACM Conf. Recommender Syst. (RecSys)*, 2017, pp. 243–250, doi: 10.1145/3109859.3109891.

[12] Y. Kartynnik, A. Ablavatski, I. Grishchenko, and M. Grundmann, "Real-time facial surface geometry from monocular video on mobile GPUs," presented at the CVPR Workshop on Computer Vision for Augmented and Virtual Reality, 2019, arXiv:1907.06724.

---

## Sunum için (1–2 slayt)

1. **Tablo 2.1** tek başına bir slayt: dört yaklaşım ve bizim satırımız.
2. Altına tek cümle: *"2B yöntemler bedeni bilmiyor, 3B yöntemler ağır, beden önerisi satış geçmişine
   dayanıyor; biz ölçüye dayalı, hafif ve tarayıcıda çalışan bir hat kuruyoruz."*
