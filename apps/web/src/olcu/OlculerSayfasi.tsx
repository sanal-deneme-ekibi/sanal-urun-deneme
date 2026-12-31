import { Suspense } from 'react'
import { Link } from 'react-router'
import Viewer from '../viewer/Viewer'
import Avatar from '../avatar/Avatar'
import OlcuPaneli from './OlcuPaneli'
import UygunlukPaneli from '../uygunluk/UygunlukPaneli'
import ModelSecici from '../bilesenler/ModelSecici'
import SacSecici from '../bilesenler/SacSecici'
import TenSecici from '../bilesenler/TenSecici'
import { useOlculer } from './OlcuBaglami'
import { MODEL_ETIKETLERI } from './kalibrasyon'
import { useUrun } from '../urun/UrunBaglami'
import { enUygunBeden } from '../uygunluk/uygunluk'
import { ORNEK_BEDENLER } from '../uygunluk/ornekBedenler'
import { useHesap } from '../hesap/HesapBaglami'

export default function OlculerSayfasi() {
  // Ölçüler ve çözücü sonucu bütün ekranlarda ortak (OlcuBaglami)
  const { model, olculer, sonuc, olcuDegistir, kayitYeri, kayitDurumu, aktarmaTeklifi, aktar, aktarmayiReddet } = useOlculer()
  const { hesapVar, aktifProfil } = useHesap()
  const { urun } = useUrun()

  // Beden önerisi, kullanıcının yazdığı hedefi değil avatarın ulaştığı ölçüyü kullanır.
  const vucut = {
    gogus: sonuc.ulasilan.gogus,
    bel: sonuc.ulasilan.bel,
    kalca: sonuc.ulasilan.kalca,
    // İç bacak yalnızca kullanıcı girdiyse: girmediyse avatarın tahmini, gerçek ölçü değil
    ic_bacak: olculer.ic_bacak !== undefined ? sonuc.ulasilan.ic_bacak : undefined,
  }
  const tablo = urun?.bedenler?.length ? urun.bedenler : ORNEK_BEDENLER.tisort
  const oneri = enUygunBeden('tisort', tablo, vucut)

  return (
    <div className="duzen">
      <section className="sahne" aria-label="Avatar">
        <Viewer
          boy={sonuc.ulasilan.boy / 100}
          etiket={`Avatarın · ${MODEL_ETIKETLERI[model].toLocaleLowerCase('tr')} · ${Math.round(sonuc.ulasilan.boy)} cm`}
          gorunumler
        >
          <Suspense fallback={null}>
            <Avatar model={model} agirliklar={sonuc.agirliklar} />
          </Suspense>
        </Viewer>
      </section>
      <aside className="panel cam">
        <div className="panel-ic">
          <div className="panel-baslik">
            <h1>Ölçülerim</h1>
            <ModelSecici />
          </div>
          <KayitYazisi yer={kayitYeri} durum={kayitDurumu} profilAdi={aktifProfil?.ad} hesapVar={hesapVar} />

          {aktarmaTeklifi && (
            <div className="aktar-kutu" role="status">
              <b>Bu cihazdaki ölçülerin hesabına aktarılsın mı?</b>
              <span>Daha önce hesapsız girdiğin ölçüler {aktifProfil?.ad} profiline kaydedilir.</span>
              <div className="aktar-dugmeler">
                <button type="button" className="dugme" onClick={aktar}>Aktar</button>
                <button type="button" className="dugme-metin" onClick={aktarmayiReddet}>Hayır, yeniden gireceğim</button>
              </div>
            </div>
          )}
          {/* OlcuPaneli kendi başlığını da çiziyor; burada sayfa başlığı var, onunki gizlenir */}
          <div className="gomulu olcu-gomulu">
            <OlcuPaneli olculer={olculer} sonuc={sonuc} degisti={olcuDegistir} />
          </div>

          {oneri && (
            <Link to="/kiyafet" className="oneri-kart">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minWidth: 0 }}>
                <span className="etiket" style={{ color: 'var(--uygun)' }}>
                  Tişörtte önerimiz
                </span>
                <span style={{ fontSize: 14, color: 'var(--metin)' }}>
                  {urun ? 'Ürününün tablosuna göre' : 'Örnek tabloya göre'} · avatarda dene
                </span>
              </div>
              <b>{oneri.beden}</b>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>
          )}

          <details className="acilir bolum">
            <summary>Avatarın teni ve saçı</summary>
            <TenSecici />
            <SacSecici />
          </details>

          <details className="acilir bolum">
            <summary>Diğer ürün türleri ve beden tablosu</summary>
            <div className="gomulu">
              <UygunlukPaneli vucut={vucut} />
            </div>
          </details>
        </div>
      </aside>
    </div>
  )
}

function KayitYazisi({ yer, durum, profilAdi, hesapVar }: { yer: 'cihaz' | 'hesap'; durum: 'kayitli' | 'kaydediliyor' | 'hata' | 'bos'; profilAdi?: string; hesapVar: boolean }) {
  if (yer === 'cihaz') {
    if (!hesapVar) return null
    return (
      <small className="kayit-yazi">
        Ölçülerin bu cihazda saklanıyor. <Link to="/giris">Giriş yap</Link>, her cihazda hazır olsun.
      </small>
    )
  }
  const metin =
    durum === 'kaydediliyor'
      ? 'kaydediliyor…'
      : durum === 'hata'
        ? 'kaydedilemedi, bağlantını kontrol et'
        : durum === 'bos'
          ? 'hesabında henüz ölçü yok, girdiğin ölçüler kaydedilecek'
          : 'hesabına kaydedildi'
  return (
    <small className="kayit-yazi" data-durum={durum}>
      <b>{profilAdi}</b> · {metin}
    </small>
  )
}
