"""Eğitilmiş Model 1'i (ONNX) test bölümünde üç koşulda sınar.

Koşullar:
    kirpilmis   maskenin kutusundan %5 payla kırpılmış ürün (ana sonuç, eğitimdeki gibi)
    tamami      görselin tamamı, kırpma yok
    tek-zemin   kırpılmış ürün, maskenin dışı tek renge boyanmış

Ön işleme ml/notebooks/model1-egitim.ipynb ile aynıdır; yapay zekâ servisi de aynısını yapmalıdır.

Kullanım:
    pip install onnxruntime -r ml/scripts/requirements.txt
    python ml/scripts/model1_sina.py model1.onnx etiketli/annotations.json etiketli/bolme.json ham/
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path

try:
    import numpy as np
    import onnxruntime as ort
    from PIL import Image, ImageDraw
except ImportError as hata:  # pragma: no cover
    sys.exit(f"Eksik paket ({hata.name}): pip install onnxruntime -r ml/scripts/requirements.txt")

# services/ai/main.py ile aynı sıra
TURLER = ("tisort", "pantolon", "gomlek", "elbise", "etek")
BOYUT, PAY, ENBUYUK = 224, 0.05, 512
ORTALAMA = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)
ZEMIN = (255, 255, 255)
KOSULLAR = ("kirpilmis", "tamami", "tek-zemin")


def kenar_rengi(gorsel: Image.Image) -> tuple[int, ...]:
    d = np.asarray(gorsel)
    kenar = np.concatenate([d[0], d[-1], d[:, 0], d[:, -1]])
    return tuple(int(v) for v in np.median(kenar, axis=0))


def girdiye_cevir(gorsel: Image.Image) -> np.ndarray:
    """Kenar rengiyle kareye tamamlar, 224×224'e küçültür, normalleştirir."""
    kenar = max(gorsel.size)
    kare = Image.new("RGB", (kenar, kenar), kenar_rengi(gorsel))
    kare.paste(gorsel, ((kenar - gorsel.width) // 2, (kenar - gorsel.height) // 2))
    d = np.asarray(kare.resize((BOYUT, BOYUT), Image.BILINEAR), np.float32) / 255
    return ((d - ORTALAMA) / STD).transpose(2, 0, 1)[None]


def urunu_kirp(gorsel: Image.Image, ann: dict) -> tuple[Image.Image, Image.Image]:
    maske = Image.new("L", gorsel.size, 0)
    for poligon in ann["segmentation"]:
        noktalar = [tuple(n) for n in np.array(poligon).reshape(-1, 2)]
        ImageDraw.Draw(maske).polygon(noktalar, fill=255)
    x, y, g, b = ann["bbox"]
    kutu = (
        max(0, round(x - g * PAY)),
        max(0, round(y - b * PAY)),
        min(gorsel.width, round(x + g * (1 + PAY))),
        min(gorsel.height, round(y + b * (1 + PAY))),
    )
    gorsel, maske = gorsel.crop(kutu), maske.crop(kutu)
    oran = ENBUYUK / max(gorsel.size)
    if oran < 1:
        yeni = (max(1, round(gorsel.width * oran)), max(1, round(gorsel.height * oran)))
        gorsel, maske = gorsel.resize(yeni, Image.LANCZOS), maske.resize(yeni, Image.BILINEAR)
    return gorsel, maske


def sina(model: Path, annotations: Path, bolme: Path, ham: Path) -> None:
    oturum = ort.InferenceSession(str(model), providers=["CPUExecutionProvider"])
    girdi = oturum.get_inputs()[0].name
    veri = json.loads(annotations.read_text(encoding="utf-8"))
    test = set(json.loads(bolme.read_text(encoding="utf-8"))["bolumler"]["test"])
    adlar = {g["id"]: g["file_name"] for g in veri["images"]}
    turler = {k["id"]: k["name"] for k in veri["categories"]}
    yollar = {y.name: y for y in ham.rglob("*.jpg")}

    toplam: Counter = Counter()
    dogru: Counter = Counter()
    hatalar: Counter = Counter()
    for ann in veri["annotations"]:
        ad = Path(adlar[ann["image_id"]]).name
        if re.sub(r"-2$", "", Path(ad).stem) not in test:
            continue
        if ad not in yollar:
            sys.exit(f"Görsel bulunamadı: {ad}")
        gercek, gorunum = turler[ann["category_id"]], ann["attributes"]["gorunum"]
        with Image.open(yollar[ad]) as dosya:
            tamami = dosya.convert("RGB")
        kirpik, maske = urunu_kirp(tamami, ann)
        tek_zemin = Image.composite(kirpik, Image.new("RGB", kirpik.size, ZEMIN), maske)
        toplam[gorunum] += 1
        for kosul, gorsel in zip(KOSULLAR, (kirpik, tamami, tek_zemin)):
            puan = oturum.run(None, {girdi: girdiye_cevir(gorsel)})[0][0]
            tahmin = TURLER[int(puan.argmax())]
            if tahmin == gercek:
                dogru[kosul, gorunum] += 1
            else:
                hatalar[kosul, gorunum, gercek, tahmin] += 1

    hepsi = sum(toplam.values())
    if not hepsi:
        sys.exit("Test bölümünde görsel yok.")
    print("| Koşul | " + " | ".join(sorted(toplam)) + " | toplam |")
    print("|---|" + "---|" * (len(toplam) + 1))
    for kosul in KOSULLAR:
        d = sum(dogru[kosul, g] for g in toplam)
        ara = " | ".join(f"{dogru[kosul, g]}/{toplam[g]}" for g in sorted(toplam))
        print(f"| {kosul} | {ara} | {d}/{hepsi} (%{d / hepsi * 100:.1f}) |".replace(".", ","))
    print("\nHatalar:")
    for (kosul, gorunum, gercek, tahmin), n in sorted(hatalar.items(), key=lambda h: (h[0][0], -h[1])):
        print(f"  {kosul:10} {gorunum:6} {gercek} -> {tahmin}: {n}")


def main() -> int:
    p = argparse.ArgumentParser(description="Model 1'i test bölümünde üç koşulda sınar.")
    p.add_argument("model", type=Path, help="model1.onnx")
    p.add_argument("annotations", type=Path, help="birleşik COCO dosyası")
    p.add_argument("bolme", type=Path, help="bol.py çıktısı")
    p.add_argument("ham", type=Path, help="ham görsellerin kökü")
    args = p.parse_args()
    for yol in (args.model, args.annotations, args.bolme, args.ham):
        if not yol.exists():
            sys.exit(f"Yok: {yol}")
    sina(args.model, args.annotations, args.bolme, args.ham)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
