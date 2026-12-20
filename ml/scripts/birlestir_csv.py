"""Ekip üyelerinin kaynak/beden/site tablolarını tek veri setinde birleştirir.

Girdi (veri klasörü içinde):
  kaynak.csv, beden-tablolari.csv, siteler-<ad>.csv   — bu bilgisayarın sahibi
  ekipten/<ad>/kaynak-<ad>.csv                        — ekip arkadaşları
  ekipten/<ad>/beden-tablolari-<ad>.csv
  ekipten/<ad>/siteler-<ad>.csv

Çıktı (veri klasörü/birlesik/ içinde):
  kaynak.csv            tüm görseller, toplayan sütunu korunur
  beden-tablolari.csv   tüm ürünler
  siteler.csv           kod + toplayan + alan_adi  (kod tek başına benzersiz değil)

Kişi başına site kodları ayrı üretildiği için aynı kod farklı kişilerde farklı
siteyi gösterebilir (tr01 Zeynep'te defacto, Tuğçe'de hatemoglu). Birleşik site
tablosu bu yüzden koda değil, (kod, toplayan) ikilisine dayanır.

Kendi dosyaları hiç değiştirilmez; birleşik tablolar ayrı klasöre yazılır.
"""

from __future__ import annotations

import argparse
import csv
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

KAYNAK_SUTUNLARI = ["dosya", "url", "tarih", "toplayan", "gorunum", "not"]
BEDEN_SUTUNLARI = [
    "urun_id", "beden", "boy_cm", "en_cm", "kol_cm",
    "bel_cm", "kalca_cm", "ic_bacak_cm",
]
SITE_SUTUNLARI = ["kod", "toplayan", "alan_adi"]
TURLER = ["tisort", "pantolon", "gomlek", "elbise", "etek"]


def oku(yol: Path) -> list[dict]:
    """Türkçe Excel `;`, Google Sheets `,` ile kaydeder; ikisini de okur."""
    if not yol.is_file():
        return []
    with open(yol, encoding="utf-8-sig", newline="") as f:
        ornek = f.read(4096)
        f.seek(0)
        ayirac = ";" if ornek.count(";") > ornek.count(",") else ","
        return [s for s in csv.DictReader(f, delimiter=ayirac) if any(s.values())]


def yaz(yol: Path, sutunlar: list[str], satirlar: list[dict]) -> None:
    yol.parent.mkdir(parents=True, exist_ok=True)
    with open(yol, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=sutunlar, extrasaction="ignore")
        w.writeheader()
        w.writerows(satirlar)


def urun_id(dosya: str) -> str:
    """elbise_tr02_0007-2.jpg → elbise_tr02_0007 (ikinci fotoğraf eki atılır)."""
    return re.sub(r"-\d+$", "", dosya.rsplit(".", 1)[0])


def kaynaklar(kok: Path) -> list[tuple[str, Path, Path, Path]]:
    """(ad, kaynak, beden, siteler) dörtlüleri; önce ev sahibi, sonra ekipten."""
    cikti: list[tuple[str, Path, Path, Path]] = []
    siteler = sorted(kok.glob("siteler-*.csv"))
    ad = siteler[0].stem.replace("siteler-", "") if siteler else "ben"
    cikti.append((ad, kok / "kaynak.csv", kok / "beden-tablolari.csv",
                  siteler[0] if siteler else kok / "yok.csv"))
    for klasor in sorted((kok / "ekipten").glob("*")):
        if not klasor.is_dir():
            continue
        k = klasor.name
        if not (klasor / f"kaynak-{k}.csv").is_file():
            continue  # zipler/ gibi kişi klasörü olmayanlar atlanır
        cikti.append((k, klasor / f"kaynak-{k}.csv",
                      klasor / f"beden-tablolari-{k}.csv",
                      klasor / f"siteler-{k}.csv"))
    return cikti


def main() -> int:
    a = argparse.ArgumentParser(description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("kok", type=Path, help="veri klasörü")
    a.add_argument("--dene", action="store_true",
                   help="dosya yazmadan yalnızca raporu göster")
    ayar = a.parse_args()
    kok: Path = ayar.kok

    if not kok.is_dir():
        print(f"klasör yok: {kok}")
        return 1

    kaynak_hepsi: list[dict] = []
    beden_hepsi: list[dict] = []
    site_hepsi: list[dict] = []
    sorunlar: list[str] = []
    dosya_sahibi: dict[str, str] = {}

    for ad, kyol, byol, syol in kaynaklar(kok):
        kaynak = oku(kyol)
        beden = oku(byol)
        site = oku(syol)
        if not kaynak and not beden:
            sorunlar.append(f"{ad}: hiç satır okunamadı ({kyol.name})")
            continue

        for satir in kaynak:
            dosya = (satir.get("dosya") or "").strip()
            if not dosya:
                continue
            if dosya in dosya_sahibi:
                sorunlar.append(
                    f"aynı dosya adı iki kişide: {dosya} "
                    f"({dosya_sahibi[dosya]} ve {ad})")
                continue
            dosya_sahibi[dosya] = ad
            satir.setdefault("toplayan", ad)
            if not (satir.get("toplayan") or "").strip():
                satir["toplayan"] = ad
            kaynak_hepsi.append(satir)

        gorulen_beden: set[tuple[str, str]] = set()
        for satir in beden:
            anahtar = ((satir.get("urun_id") or "").strip(),
                       (satir.get("beden") or "").strip())
            if anahtar in gorulen_beden:
                continue
            gorulen_beden.add(anahtar)
            beden_hepsi.append(satir)

        for satir in site:
            site_hepsi.append({
                "kod": (satir.get("kod") or "").strip(),
                "toplayan": ad,
                "alan_adi": (satir.get("alan_adi") or "").strip(),
            })

    # --- tutarlılık denetimleri -------------------------------------------
    beden_idleri = {(s.get("urun_id") or "").strip() for s in beden_hepsi}
    urunler = {urun_id(s["dosya"]) for s in kaynak_hepsi if s.get("dosya")}
    olcusuz = sorted(urunler - beden_idleri)
    sahipsiz = sorted(beden_idleri - urunler)

    for u in olcusuz:
        sorunlar.append(f"ölçüsü yok: {u}")
    for u in sahipsiz:
        sorunlar.append(f"görseli yok ama beden tablosunda var: {u}")

    # ham/ ile kaynak.csv örtüşüyor mu
    for tur in TURLER:
        klasor = kok / "ham" / tur
        if not klasor.is_dir():
            continue
        diskte = {p.name for p in klasor.iterdir() if p.is_file()}
        tabloda = {s["dosya"] for s in kaynak_hepsi
                   if (s.get("dosya") or "").startswith(tur + "_")}
        for d in sorted(diskte - tabloda):
            sorunlar.append(f"diskte var, kaynak tablosunda yok: {tur}/{d}")
        for d in sorted(tabloda - diskte):
            sorunlar.append(f"tabloda var, diskte yok: {tur}/{d}")

    # aynı kod farklı siteyi gösteriyor mu
    kod_siteleri: dict[str, set[str]] = defaultdict(set)
    for s in site_hepsi:
        kod_siteleri[s["kod"]].add(s["alan_adi"])
    cakisan = {k: v for k, v in kod_siteleri.items() if len(v) > 1}

    # --- rapor -------------------------------------------------------------
    sayim = Counter()
    gorunum = defaultdict(Counter)
    for s in kaynak_hepsi:
        dosya = s.get("dosya") or ""
        tur = dosya.split("_")[0]
        if tur in TURLER:
            sayim[tur] += 1
            gorunum[tur][(s.get("gorunum") or "?").strip() or "?"] += 1

    print(f"{'tür':<10}{'görsel':>8}{'düz':>7}{'manken':>8}{'insan':>7}{'?':>4}  düz %")
    print("-" * 52)
    for tur in TURLER:
        n = sayim[tur]
        g = gorunum[tur]
        oran = f"{100 * g['duz'] / n:.0f}%" if n else "-"
        isaret = " ✓" if n and g["duz"] / n >= 0.30 else ""
        print(f"{tur:<10}{n:>8}{g['duz']:>7}{g['manken']:>8}{g['insan']:>7}"
              f"{g['?']:>4}  {oran}{isaret}")
    print("-" * 52)
    print(f"{'toplam':<10}{sum(sayim.values()):>8}")
    print(f"ürün: {len(urunler)}   beden satırı: {len(beden_hepsi)}")

    toplayanlar = Counter(s.get("toplayan", "?") for s in kaynak_hepsi)
    print("toplayan:", dict(toplayanlar))

    if cakisan:
        print("\nAynı kod farklı sitelerde kullanılmış (beklenen, kişi başına üretiliyor):")
        for kod, siteler in sorted(cakisan.items()):
            print(f"  {kod}: {', '.join(sorted(siteler))}")

    if sorunlar:
        print(f"\n{len(sorunlar)} sorun:")
        for p in sorunlar[:40]:
            print(f"  {p}")
        if len(sorunlar) > 40:
            print(f"  … ve {len(sorunlar) - 40} tane daha")
    else:
        print("\nSorun bulunamadı.")

    if ayar.dene:
        print("\n--dene açıktı, hiçbir dosya yazılmadı.")
        return 0

    hedef = kok / "birlesik"
    yaz(hedef / "kaynak.csv", KAYNAK_SUTUNLARI, kaynak_hepsi)
    yaz(hedef / "beden-tablolari.csv", BEDEN_SUTUNLARI, beden_hepsi)
    yaz(hedef / "siteler.csv", SITE_SUTUNLARI, site_hepsi)
    print(f"\nYazıldı: {hedef}")
    print(f"  kaynak.csv           {len(kaynak_hepsi)} satır")
    print(f"  beden-tablolari.csv  {len(beden_hepsi)} satır")
    print(f"  siteler.csv          {len(site_hepsi)} satır")
    return 0


if __name__ == "__main__":
    sys.exit(main())
