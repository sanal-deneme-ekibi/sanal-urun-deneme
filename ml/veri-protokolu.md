# Veri toplama protokolü ve etiket şeması

Hangi görselleri, nereden, nasıl toplayacağımız ve CVAT'ta nasıl etiketleyeceğimiz.
Üç üye de etiketlemeye katılır, bu yüzden herkesin aynı kuralları uygulaması gerekir.

İlgili dosyalar: [ml/README.md](README.md) · [docs/glb-sozlesmesi.md](../docs/glb-sozlesmesi.md) · [docs/calisma-kurallari.md](../docs/calisma-kurallari.md)

---

## 1. Hangi veriyi topluyoruz

| Kaynak | İçerik | Hangi model | Nasıl elde edilir |
|---|---|---|---|
| DeepFashion2 | ~491 bin görsel, 13 tür, maske + anahtar nokta | 1, 2, 3 | Başvuru formu (#10) |
| Fashionpedia | Segmentasyon maskeleri | 2 (ek veri) | Açık indirme |
| VITON-HD | Düz ürün fotoğrafları | 2 (ek veri) | Açık indirme |
| ANSUR II | Vücut ölçüleri (binlerce kişi) | Avatar aralıkları, 4 | Açık indirme |
| **Kendi setimiz** | 800–1500 Türk e-ticaret ürün görseli | İnce ayar, test | Elle toplanır |
| **Kendi setimiz** | 60–90 kendi kıyafetimiz, mezurayla ölçülmüş | Uçtan uca ölçü doğrulama | Kendimiz çekeriz |
| **Kendi setimiz** | 300–500 beden tablosu | Ölçü çözücü testi | Ürün sayfasından |

Hazır modeller (CLIP, SAM, rembg) kıyaslama içindir. Maskeler SAM ya da klasik görüntü işleme
(GrabCut) ön etiketiyle çıkarılabilir; her biri gözle kontrol edilip düzeltilir.

### Hedef dağılım (kendi setimiz)

Beş tür arasında dengeli olmalı, yoksa Model 1 çoğunluk sınıfa kayar.

| Tür | Hedef görsel |
|---|---|
| `tisort` | 60–80 |
| `pantolon` | 60–80 |
| `gomlek` | 60–80 |
| `elbise` | 60–80 |
| `etek` | 60–80 |

Her tür içinde en az %30'u manken/insan üzerinde, en az %30'u düz (katlanmış veya askıda) olsun. Model ikisini de görmeli.

**Toplama 9 Aralık 2026'da biter.** O gün ne toplandıysa onunla etiketlemeye geçilir
(10–12 Aralık), ardından eğitim. Tarih kaymaz; eksik kalan tür ikinci dönemde tamamlanır.

> **Hedef neden düşürüldü?** İlk hedef tür başına 100–300'dü (toplam 800–1500). 04.12.2026'da
> toplamaya başlayınca iki şey ölçüldü: ölçü tablosu yayınlayan ürün oranı yaklaşık yarı yarıya
> (yani 60 ürün girmek için ~120 sayfa açmak gerekiyor) ve gate 3'e 9 gün kalmıştı. Eski hedef
> için kişi başı günde ~55 ürün gerekiyordu, bu gerçekçi değildi.
>
> Model 1 zaten ImageNet ağırlıklarından başlıyor, sıfırdan öğrenmiyor; 5 sınıf × 70 görselle
> makul bir temel çizgi çıkar. **Kaliteden değil sayıdan kısıldı:** %30/%30 görünüm dengesi ve
> her görselin beden tablosu şartı aynen duruyor. Ara raporda bu bir yöntem tercihi olarak
> anlatılır — küçük ve temiz bir setle temel çizgi kurup ikinci dönemde büyütmek.

---

## 2. Toplama kuralları

### Toplanır

- Ürünün tek başına göründüğü, 400×400 pikselden büyük görseller
- Arka planı sade olanlar **ve** karışık olanlar (ikisi de lazım)
- Ürün sayfasındaki beden tablosu (ekran görüntüsü değil, sayı olarak CSV'ye)

### Toplanmaz

- Filigranlı (watermark) görseller
- Aynı ürünün farklı açılardan 2'den fazla fotoğrafı (set şişer, çeşitlilik artmaz)
- 5 tür dışındaki ürünler (ayakkabı, çanta, mont, iç giyim)
- **Yapay zekâ ile üretilmiş görseller.** Bazı siteler ürün kartına "YAPAY ZEKÂ DESTEKLİ
  GÖRSEL" gibi bir etiket koyuyor (04.12.2026'da Koton'da görüldü). Modelimiz gerçek
  fotoğrafları tanıyacak; üretilmiş görsellerle eğitmek seti bozar. Etiketi olan ürün alınmaz.
- **Beden tablosu ürünün değil vücudun ölçüsünü veren ürünler** (aşağıya bakın)

### İnsan yüzü

Yüz görünen görsel **atılmaz, yüz bulanıklaştırılır**. Kırpma yapılmaz: yakadan kesilen bir
tişörtte `yaka_orta` anahtar noktası kaybolur ve görsel Model 3 için kullanılamaz hâle gelir.

Bulanıklaştırma `ml/scripts/yuz_bulanik.py` ile toplu yapılır (OpenCV yüz bulma + Gaussian).
Betiğin kaçırdığı yüzler etiketleme sırasında görülürse elle bulanıklaştırılır. Yüzü
bulanıklaştırılmış görsel `ham/` klasöründe orijinalinin yerine geçer; orijinal saklanmaz.

### Yasal ve etik sınır

- E-ticaret görselleri **yalnızca araştırma için** kullanılır.
- Veri seti **yayınlanmaz**, repoya konmaz, üçüncü kişiyle paylaşılmaz.
- Raporda örnek görsel gösterilecekse kendi çektiğimiz fotoğraflardan seçilir.
- Her görselin kaynak linki `kaynak.csv` içinde tutulur; kaynağı belirsiz görsel sete girmez.
- Site `robots.txt`'ine uyulur; toplu indirme betiği yazılmaz, görseller elle alınır.

---

## 3. Dosya düzeni ve adlandırma

Veri **repoya girmez**. Google Drive'da ortak klasörde durur:

```
sanal-urun-deneme-veri/
  ham/                      toplanan görseller, dokunulmamış
    tisort/
    pantolon/
    gomlek/
    elbise/
    etek/
  etiketli/                 CVAT'tan dışa aktarılan
    train/  val/  test/
  kendi-kiyafetlerimiz/     mezurayla ölçtüğümüz 60-90 parça
  kaynak.csv                her görselin kaynağı
  beden-tablolari.csv       300-500 beden tablosu
```

Repoda yalnızca indirme ve hazırlama betikleri bulunur (`ml/scripts/`).

### Görsel adı

```
<tur>_<kaynak>_<sira>.jpg        tisort_tr01_0042.jpg
```

- `<tur>`: `tisort` · `pantolon` · `gomlek` · `elbise` · `etek` (GLB sözleşmesiyle birebir aynı)
- `<kaynak>`: site kısaltması (`tr01`, `tr02`…) veya `kendi`
- `<sira>`: 4 haneli, sıfır dolgulu

### kaynak.csv

| Sütun | Örnek |
|---|---|
| `dosya` | `tisort_tr01_0042.jpg` |
| `url` | ürün sayfasının adresi |
| `tarih` | `2026-11-05` |
| `toplayan` | `zeynep` |
| `gorunum` | `duz` · `manken` · `insan` (isteğe bağlı; %30 oranlarını toplarken izlemek için) |
| `not` | `sitede çevre verilmişti, ikiye bölündü` (isteğe bağlı) |

`ml/scripts/topla.py` bu tabloyu, `beden-tablolari.csv`'yi ve site kısaltmalarını
(`siteler-<toplayan>.csv`: `tr01` ↔ alan adı, kişi başına ayrı dosya) toplarken kendisi doldurur.

### beden-tablolari.csv

| Sütun | Örnek | Hangi türlerde |
|---|---|---|
| `urun_id` | `tisort_tr01_0042` | hepsi |
| `beden` | `M` | hepsi |
| `boy_cm` | `70` | hepsi (ürünün boyu) |
| `en_cm` | `52` | `tisort`, `gomlek`, `elbise` (göğüs genişliği) |
| `kol_cm` | `21` | `tisort`, `gomlek`, `elbise` |
| `bel_cm` | `38` | `pantolon`, `etek`, `elbise` |
| `kalca_cm` | `52` | `pantolon`, `etek`, `elbise` |
| `ic_bacak_cm` | `78` | `pantolon` |

Türle ilgisi olmayan sütun boş bırakılır. Sütun adları Supabase'deki `size_charts` tablosuyla
aynı, böylece doğrudan aktarılır.

**Ölçüler düz serili genişliktir, çevre değildir.** E-ticaret beden tabloları ürünü düz sererek
ölçer: `en_cm` koltuk altından koltuk altına, `bel_cm` ve `kalca_cm` ise ilgili hizada kenardan
kenaradır. Vücut ölçüleri (`measurements` tablosu) ise çevredir. Uygunluk hesabı ürün ölçüsünü
**2 ile çarpıp** vücut çevresiyle karşılaştırır. `boy_cm`, `kol_cm` ve `ic_bacak_cm` uzunluktur,
çarpılmaz.

Ürün sayfası çevre veriyorsa (bazı siteler verir) ikiye bölünüp düz genişliğe çevrilir ve
`kaynak.csv`'ye not düşülür. `topla.py`'de bunun için `cevre` sütunu var: `evet` yazılırsa
betik ikiye böler.

### Tablo ürünü mü, giyeni mi ölçüyor?

Toplamaya başlamadan önce **her üründe** bu kontrol edilir. Üç durum var, ikisi kullanılabilir:

| Durum | Nasıl anlaşılır | Ne yapılır |
|---|---|---|
| **Ürünün düz serili ölçüsü** | Kadın M üst için göğüs ~50–65 cm | Doğrudan yazılır, `cevre` boş |
| **Ürünün çevre ölçüsü** | Kadın M üst için göğüs ~100–120 cm | `cevre` sütununa `evet` |
| **Giyenin vücut ölçüsü** | Tablo "göğüs / bel / basen" der, sayfada "mağazanın beden ölçüleri, ürünün tam boyutları değildir" benzeri bir not vardır | **Ürün alınmaz** |

Üçüncüsü en tehlikelisi: vücut ölçüsünü ikiye bölmek hata vermez, sadece saçma bir sayı
üretir ve veri sete sessizce girer. Ayırt etmenin pratik yolu, tablonun **ürüne mi bedene mi**
ait olduğunu söyleyen nota bakmaktır.

Siteye göre durum (04.12.2026 itibarıyla, değişebilir):

- **DeFacto** — ürün sayfasında "ÖLÇÜLER" → "**ÜRÜN BİLGİLERİ**" sekmesi ürünün kendi
  ölçülerini beden beden veriyor (Göğüs, Önden Uzunluk, Kol Uzunluğu, Sırt Genişliği, Kol
  Genişliği). Kullanılır. Ama her üründe bu sekme yok — yoksa ürün atlanır. "MODEL BİLGİLERİ"
  sekmesi mankenin ölçüleridir, işimize yaramaz.
- **Koton** — beden tablosu vücut ölçüsü veriyor ve sayfada açıkça "Standart bedenler, Koton
  mağazasının beden ölçülerini yansıtır, ürünün tam boyutlarını değildir" yazıyor.
  **Kullanılmaz.**

Sütun eşlemesi (DeFacto örneği): `en_cm` ← Göğüs, `boy_cm` ← Önden Uzunluk,
`kol_cm` ← Kol Uzunluğu. "Sırt Genişliği" `en_cm` değildir, karıştırılmamalı.

---

## 4. CVAT etiket şeması

Proje adı: `sanal-urun-deneme`. Üç etiket türü aynı anda kullanılır.

### 4.1 Tür (sınıflandırma — Model 1)

Her görsele tam bir tür etiketi. Görselde birden fazla giysi görünse bile **yalnızca asıl ürün,
yani fotoğrafın toplandığı ürün etiketlenir**; pantolon fotoğrafındaki tişört ya da gömlek fotoğrafındaki
etek çizilmez. Böylece her görselde tek maske olur ve kural bütün sette aynı uygulanır.
(Karar: 26.12.2026)

| Etiket | Karşılığı |
|---|---|
| `tisort` | yakasız veya kısa patlı üst; kol uzunluğu fark etmez |
| `gomlek` | boydan boya düğme sırası **ve** yakası olan üst |
| `elbise` | tek parça, üst + alt birleşik |
| `pantolon` | iki paçalı alt |
| `etek` | tek parçalı alt |

Üst giyimde ayrım tek kurala bağlıdır: **boydan boya düğme sırası + yaka varsa `gomlek`, yoksa
`tisort`.** Kol uzunluğu, kumaş ve örgü bu kararı etkilemez.

Sınırda kalan durumlar:

| Ürün | Tür | Neden |
|---|---|---|
| Uzun kollu yakasız üst | `tisort` | kol uzunluğu ayrım ölçütü değil |
| Polo yaka | `tisort` | patı boydan boya değil, kısa |
| Kazak, sweatshirt | `tisort` | düğme ve yaka yok |
| Bluz | düğme + yaka varsa `gomlek`, yoksa `tisort` | aynı kural |
| Şort | `pantolon` | iki paça |
| Tulum | sete girmez | üst + alt birleşik ama elbise değil |
| Elbise + ceket | yalnızca elbise | ceket 5 türün dışında |
| Hırka, ceket, mont | sete girmez | dış giyim kapsam dışı |

Kurala rağmen tereddüt eden görsel **etiketlenmez**, `ham/belirsiz/` klasörüne konur ve haftalık
toplantıda üçü birlikte karara bağlar; çıkan karar bu tabloya eklenir.

**Model 1'in gördüğü girdi kırpılmış üründür**, görselin tamamı değil. Kırpma, maskenin
sınırlayıcı kutusudur (%5 pay bırakılır). Her görselde tek maske olduğu için her görsel tek bir
eğitim örneği verir. Kırpma, etiketlenmeyen diğer giysilerin büyük kısmını dışarıda bırakır.

Kırpmaları `ml/scripts/kirp.py` maskelerden üretir; elle kırpma yapılmaz. Çalışma zamanında
kullanıcı tek ürün yüklediği için görselin tamamı zaten o ürünün kırpılmış hâlidir.

### 4.2 Maske (segmentasyon — Model 2)

- CVAT şekli: **Polygon**
- Etiket adı: türün kendisi (`tisort`, `pantolon`, …)
- Yalnızca kumaş; ten, saç, arka plan, askı, manken ayağı dışarıda kalır
- Ürünün arkasından görünen parçalar (örn. kolun arkası) maskeye **dahil edilmez**
- Kıyafet başka bir şeyle örtülüyorsa yalnızca görünen kısım çizilir
- Düz çekimde ürünün üstünde duran kendi kemeri maskede kalır; insan üzerinde sonradan takılmış
  kemer ve aksesuar dışarıda kalır
- İnce ip ve bağcık (bel ipi, paça fiyongu) çizilmez
- Geniş ya da alttan açık boşluklar (bacak arası, kolla gövde arası) dışarıda bırakılır; küçük,
  kapalı boşluklar maskede kalabilir
- Kol ya da el kıyafeti ikiye bölüyorsa ikinci maske açılmaz; parçalar ince bir şeritle tek
  poligonda birleştirilir
- Poligon 200 noktayı geçmesin; kıvrımlar makul sadelikte

Nitelik (attribute):

| Nitelik | Değerler | Anlamı |
|---|---|---|
| `gorunum` | `duz` · `manken` · `insan` | ürün nasıl sergilenmiş |
| `kirpik` | `evet` · `hayir` | ürünün bir kısmı kadraj dışında mı |

`kirpik: evet` yalnızca ürün fotoğrafın kenarında kesiliyorsa verilir; el, kol ya da saçla
örtülmesi `kirpik` sayılmaz.

### 4.3 Anahtar noktalar (Model 3)

- CVAT şekli: **Skeleton** (7 nokta)
- Yalnızca `tisort` için (1. dönem). Diğer türler 2. dönemde eklenir.
- **Noktalar isimle eşleştirilir, sırayla değil.** Dışa aktarma dosyası nokta adlarını da
  taşıdığı için eğitim ve çıkarım kodu noktayı adına bakarak bulur; "ikinci eleman sol
  omuzdur" gibi konuma dayalı varsayım yapılmaz. CVAT, iskeleti çizerken kullanılan noktalama
  sırasını yazıyor ve bu aşağıdaki sırayla aynı olmak zorunda değil. `dogrula.py` yedi ismin
  tam olarak bulunduğunu denetler; sıra farklıysa yalnızca uyarır.
- Aşağıdaki sıra sözleşmenin kanonik sırasıdır; `docs/glb-sozlesmesi.md` ile aynıdır ve
  dosyadan okunan adlar bu listeye eşlenir:

| # | Ad | Nerede |
|---|---|---|
| 0 | `yaka_orta` | yaka açıklığının ön ortası |
| 1 | `omuz_sol` | sol omuz dikişinin en dış noktası |
| 2 | `omuz_sag` | sağ omuz dikişinin en dış noktası |
| 3 | `kol_sol` | sol kol ucunun orta noktası |
| 4 | `kol_sag` | sağ kol ucunun orta noktası |
| 5 | `etek_sol` | alt kenarın sol köşesi |
| 6 | `etek_sag` | alt kenarın sağ köşesi |

**Sol/sağ, görsele bakanın değil, kıyafeti giyen kişinin solu ve sağıdır.** Düz serili bir tişörtte bakanın solundaki kol, giyenin sağ koludur.

Görünmeyen nokta (örn. kol arkada kalmış) `occluded` işaretlenir, silinmez — Model 3 nokta sayısını sabit bekler.
Kadraj dışında kalan nokta, fotoğrafın en yakın kenarına konur ve o da `occluded` işaretlenir.

Yakası hiç görünmeyen tişört görseli setten çıkarılır. Arkadan çekilmiş düz ürün bunun dışındadır:
`yaka_orta` arka yakanın ortasına konur ve ön yakayla karışmaması için `occluded` işaretlenir.
Sol/sağ arkadan çekimde de giyene göredir; ekranda önden çekimin tersine döner.

**Her iskelet, ait olduğu maskeyle aynı gruba alınır** (şekilleri seçip <kbd>G</kbd>). Bir
görselde birden çok kıyafet varsa gruplama olmadan hangi noktaların hangi maskeye ait olduğu
belirlenemez; `birlestir.py` o durumda hata verir (bölüm 6.3).

Nokta sırası CVAT'ta değişirse sorun olmaz: `birlestir.py` noktaları **isimle** eşleştirir,
sırayla değil. Yine de şemayı kurarken yukarıdaki sırada tanımlayın.

---

## 5. Veri bölme

| Bölüm | Oran | Kullanım |
|---|---|---|
| `train` | %70 | eğitim |
| `val` | %15 | hiperparametre ve erken durdurma |
| `test` | %15 | yalnızca son rapor |

- Bölme **ürün bazında** yapılır, görsel bazında değil: aynı ürünün iki fotoğrafı farklı bölümlere düşmemeli, yoksa test sonucu olduğundan iyi çıkar.
- `test` bölümüne eğitim sırasında **hiç bakılmaz**.
- Bölme `ml/scripts/bol.py` ile sabit `seed` kullanılarak yapılır; sonuç tekrarlanabilir olmalı.
- Bölme **tür ve görünüm ikilisine göre katmanlıdır** (stratified): `tisort`+`duz`, `tisort`+`manken`,
  `tisort`+`insan`, `pantolon`+`duz`… her kutu kendi içinde %70/15/15 bölünür. Düz bölme, az sayıda
  olan kombinasyonları (örn. `etek`+`insan`) tek bir bölüme yığabilir ve test sonucunu yanıltır.
- `bol.py` bölme sonrası her kutunun bölüm başına sayısını yazdırır; bir kutuda test payı sıfırsa
  uyarı verir.

---

## 6. Dışa aktarma

CVAT'tan format: **Datumaro 1.0**. COCO değil — sebebi aşağıda ölçülmüş durumda.

### 6.1 Neden COCO değil

25.11.2026'da `deneme-format-kontrolu` görevinde (3 görsel, maske + 7 nokta + nitelikler
elle yazıldı) üç biçim de denendi:

| Biçim | maske | 7 nokta | `gorunum` / `kirpik` |
|---|---|---|---|
| COCO 1.0 | var | **sessizce düşer** | var |
| COCO Keypoints 1.0 | yok (`segmentation: []`) | var | yok |
| **Datumaro 1.0** | **var** | **var** | **var** |

COCO 1.0'ın davranışı tehlikeli: nokta adları `categories` içinde görünür, bu yüzden dosyaya
bakınca noktalar varmış gibi durur, ama `annotations` içinde tek bir anahtar nokta yoktur.
Bu denenmeden toplu etiketlemeye geçilseydi kayıp ancak model eğitiminde fark edilirdi.

Sebep şemada bir hata değil: CVAT iskeleti **ayrı bir etiket** olarak tutar
(`tisort_noktalar`), poligon etiketinin içine nokta gömülemez. İki etiketi birleştirmek
dışa aktarıcıların değil, bizim işimiz.

### 6.2 Akış

1. CVAT → **Datumaro 1.0** ile dışa aktar (`annotations/default.json`).
2. `python ml/scripts/birlestir.py <default.json> -o etiketli/<bolum>/annotations.json`
   — maske, 7 nokta ve nitelikleri tek COCO dosyasında birleştirir. Eğitim tarafı standart
   COCO okumaya devam eder.
3. `python ml/scripts/dogrula.py etiketli/<bolum>/annotations.json` — tür adları listeye
   uyuyor mu, her tişört maskesinin 7 noktası var mı, poligonlar kapalı mı, nitelikler dolu mu.

Dışa aktarılan dosya: `etiketli/<bolum>/annotations.json`

### 6.3 Maske ile noktasını eşleştirme

`birlestir.py` maskeyi kendi iskeletiyle **grup numarasından** eşler; grup Datumaro'da korunur.

- Bir görselde **tek** maske ve tek iskelet varsa gruplama olmasa da eşleşme kesindir.
- Bir görselde **birden çok** kıyafet varsa gruplama **zorunludur**; gruplanmamışsa betik
  hata verir ve durur (sessizce yanlış eşleştirmektense durması istenir).
- Bu yüzden etiketlerken her maske ile iskeleti aynı gruba alınır (CVAT'ta şekilleri seçip
  <kbd>G</kbd>). Alışkanlık haline gelsin diye tek kıyafetli görsellerde de yapılır.

---

## 7. Kalite kontrol

- Bir türü toplayan kişi ile etiketleyen kişi farklıdır; ikinci göz, toplama hatalarını da yakalar.
- Her üye kendi etiketlediğinin **%10'unu** başka bir üyeye çapraz kontrol ettirir.
- İlk 50 görsel üçü birlikte etiketlenir; sınırda kalan durumlar burada konuşulur ve bu belgeye eklenir.
- Anlaşmazlık ölçütü: aynı 20 görseli üç kişi ayrı ayrı etiketler, maske mIoU'su %85'in altındaysa kurallar netleştirilir.
- Düzeltilen her kural bu belgeye yazılır; belge değişince PR ile gelir.

---

## 8. Kim ne yapıyor

| İş | Kim |
|---|---|
| DeepFashion2 başvurusu (#10) | C |
| Bu belge ve etiket şeması | C |
| CVAT projesinin kurulması ve deneme dışa aktarma | C |
| Etiketleme | A, B, C |
| Kendi kıyafetlerimizin ölçülmesi | A, B, C |
| Betikler (`kirp.py`, `bol.py`, `dogrula.py`, `yuz_bulanik.py`) | C |

### Görsel toplamada tür paylaşımı

Herkes kendi türünün hem görselini hem beden tablosunu toplar; böylece eksik sütun kimde
kalıyor belli olur.

| Kim | Türler | Hedef | Issue |
|---|---|---|---|
| A | `tisort`, `pantolon` | 120–160 | #42, #69 |
| B | `etek` | 60–80 | — |
| C | `gomlek`, `elbise` | 120–160 | #30 |

Paylaşım 05.12.2026'da güncellendi: `pantolon` B'den A'ya geçti, B'de `etek` kaldı. B'nin payı
diğerlerinin yarısı; arayüz tarafının yükü bu dönem B'de olduğu için ekip böyle kararlaştırdı.

Bir tür hedefine erken ulaşırsa fazlası en geride kalan türe kaydırılır; haftalık toplantıda
sayılara bakılır.
