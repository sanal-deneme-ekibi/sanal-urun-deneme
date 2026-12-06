"""Toplanan görsellerdeki yüzleri bulanıklaştırır.

Protokol (ml/veri-protokolu.md, bölüm 2): yüz görünen görsel atılmaz, yüzü bulanıklaştırılır.
Kırpma yapılmaz; yakadan kesilen bir tişörtte `yaka_orta` anahtar noktası kaybolur.

Bulanıklaştırılmış görsel orijinalinin yerine yazılır. Betiğin kaçırdığı yüzler etiketleme
sırasında görülürse elle bulanıklaştırılır.

Yüz yalnızca görselin **üst %40'ında** aranır (`--ust-oran`). Sebep: baskılı tişörtlerde
göğüsteki baskı yüz sanılıp bulanıklaştırılıyordu (#42) ve ürünün tam ortası bozuluyordu.
Bant dışında kalan adaylar sayılıp dosya adlarıyla listelenir, böylece gerçekten aşağıda
kalmış bir yüz varsa gözden kaçmaz.

Kullanım:
    python ml/scripts/yuz_bulanik.py ham/ --dene        # ne yapacağını yazar, dosyaya dokunmaz
    python ml/scripts/yuz_bulanik.py ham/               # bulanıklaştırır
    python ml/scripts/yuz_bulanik.py ham/ --yedek eski/ # orijinalleri önce buraya kopyalar
    python ml/scripts/yuz_bulanik.py ham/ --ust-oran 1  # eski davranış: tüm görselde ara
"""

from __future__ import annotations

import argparse
import shutil
import sys
from pathlib import Path

try:
    import cv2
except ImportError:  # pragma: no cover
    sys.exit("opencv-python gerekli: pip install -r ml/scripts/requirements.txt")

UZANTILAR = {".jpg", ".jpeg", ".png"}


KASKAD_ADI = "haarcascade_frontalface_default.xml"


def _kaskad_yollari() -> list[Path]:
    """Kaskad dosyasının olabileceği yerler. opencv-python 4.x cv2.data ile getirir."""
    adaylar = []
    veri = getattr(cv2, "data", None)
    if veri is not None and getattr(veri, "haarcascades", None):
        adaylar.append(Path(veri.haarcascades) / KASKAD_ADI)
    adaylar.append(Path(cv2.__file__).parent / "data" / KASKAD_ADI)
    adaylar.append(Path(__file__).parent / KASKAD_ADI)
    return adaylar


def _bulucu(yol: Path | None = None) -> cv2.CascadeClassifier:
    adaylar = [yol] if yol else _kaskad_yollari()
    for aday in adaylar:
        if aday and aday.exists():
            bulucu = cv2.CascadeClassifier(str(aday))
            if not bulucu.empty():
                return bulucu
    sys.exit(
        "Yüz bulucu bulunamadı. Aranan yerler:\n"
        + "\n".join(f"  {a}" for a in adaylar if a)
        + "\n\nopencv-python 4.x bu dosyayı kendisi getirir:\n"
        "  pip install -r ml/scripts/requirements.txt\n"
        f"Elinizde varsa yolunu verin: --kaskad <yol>/{KASKAD_ADI}"
    )


# Yüz yalnızca görselin üst bandında aranır. Baskılı tişörtlerde göğüsteki baskı yüz sanılıp
# bulanıklaştırılıyordu (#42): ürünün tam ortası bozuluyor ve bu Model 2 için en değerli piksel.
# Giyim fotoğraflarında yüz hemen her zaman üst %40'ta; boydan çekimde %20'nin bile üstünde.
# Kaçan yüz zaten etiketleme sırasında elle düzeltiliyor (protokol bölüm 2), ama bozulan ürün
# fark edilmiyor — bu yüzden takas bilerek "kaçırmak, bozmaktan iyidir" yönünde yapıldı.
UST_ORAN = 0.4


def bandda_mi(kutu: tuple[int, int, int, int], yukseklik: int, ust_oran: float) -> bool:
    """Kutunun merkezi görselin üst bandına düşüyor mu. Merkez kullanılır ki sınıra oturan
    bir yüz kıl payı dışarıda kalmasın."""
    _, y, _, y_boy = kutu
    return (y + y_boy / 2) <= yukseklik * ust_oran


def yuzleri_bul(gorsel, bulucu, ust_oran: float = UST_ORAN):
    """(kabul edilen kutular, bant dışında kaldığı için elenen kutular) döndürür."""
    gri = cv2.cvtColor(gorsel, cv2.COLOR_BGR2GRAY)
    gri = cv2.equalizeHist(gri)
    # minSize: ürün üzerindeki küçük desenleri yüz sanmasın diye.
    hepsi = [tuple(map(int, k)) for k in bulucu.detectMultiScale(gri, 1.1, 6, minSize=(40, 40))]
    yukseklik = gorsel.shape[0]
    kabul = [k for k in hepsi if bandda_mi(k, yukseklik, ust_oran)]
    elenen = [k for k in hepsi if not bandda_mi(k, yukseklik, ust_oran)]
    return kabul, elenen


def bulaniklastir(gorsel, kutular) -> None:
    """Her kutuyu yerinde bulanıklaştırır. Çekirdek kutu boyutuna göre seçilir."""
    for x, y, g, y_boy in kutular:
        parca = gorsel[y : y + y_boy, x : x + g]
        if parca.size == 0:
            continue
        k = max(9, (min(g, y_boy) // 2) | 1)  # tek sayı olmalı
        gorsel[y : y + y_boy, x : x + g] = cv2.GaussianBlur(parca, (k, k), 0)


def gorselleri_bul(kok: Path) -> list[Path]:
    return sorted(p for p in kok.rglob("*") if p.suffix.lower() in UZANTILAR and p.is_file())


def main() -> int:
    ayrıştırıcı = argparse.ArgumentParser(description="Görsellerdeki yüzleri bulanıklaştırır.")
    ayrıştırıcı.add_argument("kok", type=Path, help="görsellerin bulunduğu klasör (alt klasörler dahil)")
    ayrıştırıcı.add_argument("--dene", action="store_true", help="dosyaya dokunmadan ne yapacağını yaz")
    ayrıştırıcı.add_argument("--yedek", type=Path, help="orijinalleri önce bu klasöre kopyala")
    ayrıştırıcı.add_argument("--kaskad", type=Path, help=f"{KASKAD_ADI} dosyasının yolu (bulunamazsa)")
    ayrıştırıcı.add_argument(
        "--ust-oran", type=float, default=UST_ORAN, dest="ust_oran",
        help=f"yüz görselin üst bu oranında aranır (varsayılan {UST_ORAN}); 1.0 = tüm görsel",
    )
    args = ayrıştırıcı.parse_args()

    if not 0 < args.ust_oran <= 1:
        sys.exit("--ust-oran 0 ile 1 arasında olmalı")

    if not args.kok.is_dir():
        sys.exit(f"Klasör yok: {args.kok}")

    bulucu = _bulucu(args.kaskad)
    gorseller = gorselleri_bul(args.kok)
    if not gorseller:
        print(f"{args.kok} içinde görsel yok.")
        return 0

    bulunan = degisen = okunamayan = 0
    elenen_dosyalar: list[tuple[str, int]] = []
    for yol in gorseller:
        gorsel = cv2.imread(str(yol))
        if gorsel is None:
            print(f"  okunamadı: {yol}")
            okunamayan += 1
            continue
        kutular, elenen = yuzleri_bul(gorsel, bulucu, args.ust_oran)
        if elenen:
            elenen_dosyalar.append((str(yol.relative_to(args.kok)), len(elenen)))
        if not kutular:
            continue
        bulunan += len(kutular)
        print(f"  {yol.relative_to(args.kok)}: {len(kutular)} yüz")
        if args.dene:
            continue
        if args.yedek:
            hedef = args.yedek / yol.relative_to(args.kok)
            hedef.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(yol, hedef)
        bulaniklastir(gorsel, kutular)
        cv2.imwrite(str(yol), gorsel)
        degisen += 1

    print(
        f"\n{len(gorseller)} görsel tarandı, {bulunan} yüz bulundu, "
        f"{degisen} dosya değiştirildi, {okunamayan} dosya okunamadı."
    )
    if elenen_dosyalar:
        toplam = sum(a for _, a in elenen_dosyalar)
        print(
            f"\nÜst %{args.ust_oran * 100:.0f} dışında kaldığı için {toplam} aday elendi "
            f"({len(elenen_dosyalar)} görselde). Bunlar genelde ürün üzerindeki baskıdır, ama "
            "gerçekten aşağıda kalmış bir yüz de olabilir; bu görselleri bir kez gözden geçirin:"
        )
        for ad, adet in elenen_dosyalar:
            print(f"  {ad}: {adet} aday")
    if args.dene:
        print("--dene açıktı, hiçbir dosya değiştirilmedi.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
