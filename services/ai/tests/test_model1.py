import io

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image

import main
import model1

istemci = TestClient(main.app)


class SahteModel:
    """ONNX oturumunun yerine geçer; verilen puanları döner."""

    def __init__(self, puan):
        self.puan = puan
        self.girdi = None

    def run(self, _, girdiler):
        self.girdi = girdiler["gorsel"]
        return [np.array([self.puan], np.float32)]


def dosya(gorsel: Image.Image, bicim: str = "JPEG", **k) -> bytes:
    tampon = io.BytesIO()
    gorsel.save(tampon, bicim, **k)
    return tampon.getvalue()


def gonder(icerik: bytes, tur: str = "image/jpeg"):
    return istemci.post("/tur", files={"gorsel": ("urun", io.BytesIO(icerik), tur)})


@pytest.fixture
def modelle(monkeypatch):
    def kur(puan=(0, 0, 0, 0, 5)):
        model = SahteModel(puan)
        monkeypatch.setattr(model1, "oturum", lambda: model)
        return model

    return kur


def test_tur_sirasi_servis_ile_ayni():
    assert model1.TURLER == main.TURLER


@pytest.mark.parametrize("sira", range(5))
def test_en_yuksek_puanli_tur_doner(modelle, sira):
    puan = [0.0] * 5
    puan[sira] = 3.0
    modelle(puan)
    veri = gonder(dosya(Image.new("RGB", (300, 400), "white"))).json()
    assert veri["tur"] == main.TURLER[sira]
    assert veri["model_hazir"] is True
    assert veri["guven"] == pytest.approx(np.exp(3) / (np.exp(3) + 4), abs=1e-4)


def test_buyuk_puanlar_tasmaz(modelle):
    modelle([1000, 0, 0, 0, 0])
    assert gonder(dosya(Image.new("RGB", (50, 50)))).json()["guven"] == 1.0


def test_acilamayan_gorsel_400(modelle):
    """İmzası JPEG ama devamı çöp: model yüklüyken 500 değil 400 dönmeli."""
    modelle()
    yanit = gonder(b"\xff\xd8\xff\xe0" + b"0" * 200)
    assert yanit.status_code == 400
    assert "açılamadı" in yanit.json()["detail"]


def test_yarim_kalmis_jpeg_400(modelle):
    modelle()
    tam = dosya(Image.effect_noise((400, 400), 80).convert("RGB"))
    assert gonder(tam[: len(tam) // 2]).status_code == 400


def test_cok_pikselli_gorsel_400(modelle, monkeypatch):
    modelle()
    monkeypatch.setattr(model1, "AZAMI_PIKSEL", 100)
    assert gonder(dosya(Image.new("RGB", (11, 10)))).status_code == 400


def test_girdi_bicimi_ve_kenar_rengi():
    x = model1.girdiye_cevir(Image.new("RGB", (100, 400), (10, 200, 30)))
    assert x.shape == (1, 3, 224, 224) and x.dtype == np.float32
    # Tek renk görselde eklenen boşluk da aynı renk olmalı
    assert np.ptp(x, axis=(2, 3)).max() < 1e-6


def test_en_boy_orani_korunur():
    """Dar uzun siyah ürün, beyaz kenarla: kareye tamamlanınca genişlemez."""
    g = Image.new("RGB", (200, 400), "white")
    g.paste("black", (50, 20, 150, 380))
    x = model1.girdiye_cevir(g)[0, 0]
    koyu = (x < 0).sum(axis=1)
    assert koyu[112] == pytest.approx(224 * 100 / 400, abs=2)


def test_telefon_yonu_duzeltilir():
    g = Image.new("RGB", (40, 20))
    exif = Image.Exif()
    exif[0x0112] = 6  # 90 derece dönük
    assert model1.gorseli_ac(dosya(g, exif=exif)).size == (20, 40)


@pytest.mark.parametrize("bicim", ["RGBA", "LA"])
def test_saydam_zemin_beyaz_olur(bicim):
    g = model1.gorseli_ac(dosya(Image.new(bicim, (10, 10)), "PNG"))
    assert g.getpixel((5, 5)) == (255, 255, 255)


def test_model_dosyasi_yoksa_none(monkeypatch, tmp_path):
    monkeypatch.setenv("AI_MODEL1_YOLU", str(tmp_path / "yok.onnx"))
    model1.oturum.cache_clear()
    try:
        assert model1.oturum() is None
    finally:
        model1.oturum.cache_clear()


@pytest.mark.skipif(not model1.VARSAYILAN_YOL.is_file(), reason="models/model1.onnx yok")
def test_gercek_model_yuklenir():
    tur, guven = model1.tahmin_et(model1.oturum(), dosya(Image.new("RGB", (300, 400), "white")))
    assert tur in main.TURLER and 0 < guven <= 1
