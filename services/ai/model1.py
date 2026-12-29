"""Model 1: ürün görselinden kıyafet türü (EfficientNet-B0, ONNX).

Ön işleme eğitimdekiyle (ml/notebooks/model1-egitim.ipynb) aynı olmak zorundadır; burada bir
şey değişirse ml/scripts/model1_sina.py ile ölçülen doğruluk artık geçerli olmaz.
"""

import io
import os
from functools import lru_cache
from pathlib import Path

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps, UnidentifiedImageError

# Modelin çıktı sırası = eğitimdeki sıra (ml/results/model1/model1-bilgi.json).
TURLER = ("tisort", "pantolon", "gomlek", "elbise", "etek")

VARSAYILAN_YOL = Path(__file__).parent / "models" / "model1.onnx"
AZAMI_PIKSEL = 50_000_000  # küçük dosyada dev boyut taşıyan görsellere karşı

_BOYUT = 224
_EN_BUYUK = 512
_ORTALAMA = np.array([0.485, 0.456, 0.406], np.float32)
_STD = np.array([0.229, 0.224, 0.225], np.float32)


class BozukGorsel(ValueError):
    """Dosya imzası doğru ama görsel açılamıyor ya da çok büyük."""


@lru_cache(maxsize=1)
def oturum() -> ort.InferenceSession | None:
    """Model dosyası varsa bir kez yüklenir; yoksa None döner ve servis sahte cevapla çalışır."""
    yol = Path(os.getenv("AI_MODEL1_YOLU") or VARSAYILAN_YOL)
    if not yol.is_file():
        return None
    return ort.InferenceSession(str(yol), providers=["CPUExecutionProvider"])


def gorseli_ac(icerik: bytes) -> Image.Image:
    try:
        with Image.open(io.BytesIO(icerik)) as dosya:
            if dosya.width * dosya.height > AZAMI_PIKSEL:
                raise BozukGorsel("Görselin piksel boyutu çok büyük.")
            gorsel = ImageOps.exif_transpose(dosya)  # telefon fotoğrafları yan durabiliyor
            if "A" in gorsel.getbands() or "transparency" in gorsel.info:
                gorsel = gorsel.convert("RGBA")  # saydam zemin siyah değil beyaz olsun
                zemin = Image.new("RGBA", gorsel.size, (255, 255, 255, 255))
                gorsel = Image.alpha_composite(zemin, gorsel)
            return gorsel.convert("RGB")
    except (UnidentifiedImageError, OSError, SyntaxError, Image.DecompressionBombError) as hata:
        raise BozukGorsel("Görsel açılamadı, dosya bozuk olabilir.") from hata


def girdiye_cevir(gorsel: Image.Image) -> np.ndarray:
    """Küçültür, kenar rengiyle kareye tamamlar, 224×224'e indirir ve normalleştirir."""
    oran = _EN_BUYUK / max(gorsel.size)
    if oran < 1:
        yeni = (max(1, round(gorsel.width * oran)), max(1, round(gorsel.height * oran)))
        gorsel = gorsel.resize(yeni, Image.LANCZOS)
    d = np.asarray(gorsel)
    kenarlar = np.concatenate([d[0], d[-1], d[:, 0], d[:, -1]])
    renk = tuple(int(v) for v in np.median(kenarlar, axis=0))
    k = max(gorsel.size)
    kare = Image.new("RGB", (k, k), renk)
    kare.paste(gorsel, ((k - gorsel.width) // 2, (k - gorsel.height) // 2))
    x = np.asarray(kare.resize((_BOYUT, _BOYUT), Image.BILINEAR), np.float32) / 255
    return ((x - _ORTALAMA) / _STD).transpose(2, 0, 1)[None]


def tahmin_et(model: ort.InferenceSession, icerik: bytes) -> tuple[str, float]:
    """(tür, 0–1 arası güven)"""
    girdi = girdiye_cevir(gorseli_ac(icerik))
    puan = model.run(None, {"gorsel": girdi})[0][0]
    ustel = np.exp(puan - puan.max())
    olasilik = ustel / ustel.sum()
    en_iyi = int(olasilik.argmax())
    return TURLER[en_iyi], float(min(olasilik[en_iyi], 1.0))
