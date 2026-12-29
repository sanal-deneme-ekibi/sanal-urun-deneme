# Model 1 – tür sınıflandırma (#33)

EfficientNet-B0, ImageNet ağırlıkları, kendi setimizle ince ayar. Eğitim 216, doğrulama 59, test
70 görsel (43 ürün); bölme ürün bazlı. Eğitim: `ml/notebooks/model1-egitim.ipynb`, Colab T4,
tohum 42, saklanan epoch 24. DeepFashion2 ön eğitimi yapılmadı.

## Test sonucu ve CLIP kıyası

| Model | Doğruluk | %95 aralık | F1 (makro) | Çıkarım süresi (ms, CPU) | Boyut (MB) |
|---|---|---|---|---|---|
| EfficientNet-B0 (bizim) | %91,4 (64/70) | %85–%97 | 0,911 | 43 | 16 |
| CLIP ViT-B/32 (sıfır örnekli) | %87,1 (61/70) | %80–%94 | 0,874 | 145 | 605 |

Doğruluk farkı 3 görseldir ve aralıklar örtüşür: bu test bölümüyle doğrulukta üstünlük
gösterilmiş sayılmaz. Kesin olan fark boyut ve sürededir. CLIP'in süresi yalnızca görsel
kodlayıcıya aittir.

![Karışıklık matrisi](karisiklik-matrisi.png)

![Öğrenme eğrisi](ogrenme-egrisi.png)

## Görselin veriliş biçimine duyarlılık

`ml/scripts/model1_sina.py` çıktısı:

| Koşul | Düz çekim | İnsan üzerinde | Toplam |
|---|---|---|---|
| Kırpılmış ürün (ana sonuç) | 37/39 | 27/31 | 64/70 (%91,4) |
| Kırpılmamış, görselin tamamı | 36/39 | 19/31 | 55/70 (%78,6) |
| Kırpılmış, maskenin dışı beyaz | 38/39 | 30/31 | 68/70 (%97,1) |

- Zemin DeFacto, Koton, beyaz ya da koyu mavi yapıldığında doğruluk değişmiyor (%97,1).
- Kırpılmadan verilen insanlı görsellerde etek ve pantolon elbise sanılıyor. **Uygulamada tür
  tahmininden önce ürün kırpılmalı.**

## Sınırlar

Test bölümü küçük ve eğitimle aynı sitelerden. Kullanıcının kendi çektiği fotoğrafta ölçüm
yapılmadı. Kırpma kutusu maskeden geliyor; elle kırpma bu kadar düzgün olmayabilir.

Model dosyası (`model1.onnx`, 16,6 MB) depoda değil, `veri-seti/model1/` altındadır. Ön işleme
bilgisi `model1-bilgi.json`, tek tek tahminler `metrikler.json` içindedir.
