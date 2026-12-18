import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import YuzukDeneme, { MADENLER } from './YuzukDeneme'
import type { Maden } from './YuzukDeneme'
import GozlukDeneme, { CAMLAR, CERCEVELER } from './GozlukDeneme'
import type { Cam, Cerceve } from './GozlukDeneme'
import type { FotoCek, TakipDurumu } from './TakipKamerasi'
import type { KameraYonu } from './kamera'
import { elTakipcisi, yuzTakipcisi } from './mediapipe'
import { fotoDosyaAdi, fotoKaydet } from '../bilesenler/foto'

type Tur = 'gozluk' | 'yuzuk'

const DURUM_YAZISI: Record<Tur, Record<TakipDurumu, string>> = {
  gozluk: {
    yukleniyor: 'Yüz takip modeli yükleniyor…',
    kamera: 'Kamera açılıyor…',
    araniyor: 'Yüzünü kameraya göster',
    bulundu: 'Yüz bulundu',
    hata: 'Başlatılamadı',
  },
  yuzuk: {
    yukleniyor: 'El takip modeli yükleniyor…',
    kamera: 'Kamera açılıyor…',
    araniyor: 'Elini kameraya göster',
    bulundu: 'El bulundu',
    hata: 'Başlatılamadı',
  },
}

const IPUCU: Record<Tur, string> = {
  gozluk: 'Kameraya düz bak, yüzün aydınlık olsun. Başını sağa sola çevirerek gözlüğü yandan da görebilirsin.',
  yuzuk: 'Elinin üstünü kameraya çevir, parmaklarını hafif aç. İyi ışıkta takip daha düzgün olur.',
}

export default function AksesuarSayfasi() {
  const [parametre, setParametre] = useSearchParams()
  const tur: Tur = parametre.get('tur') === 'yuzuk' ? 'yuzuk' : 'gozluk'

  const [yon, setYon] = useState<KameraYonu>('on')
  const [cerceve, setCerceve] = useState<Cerceve>('siyah')
  const [cam, setCam] = useState<Cam>('seffaf')
  const [maden, setMaden] = useState<Maden>('altin')
  const [tasli, setTasli] = useState(true)
  const [durum, setDurum] = useState<TakipDurumu>('yukleniyor')
  const [hata, setHata] = useState<string>()
  const [mm, setMm] = useState<number | null>(null)
  const fotoRef = useRef<FotoCek | null>(null)
  const [fotoMesaj, setFotoMesaj] = useState<string>()
  const [cekiliyor, setCekiliyor] = useState(false)

  // Mesaj birkaç saniye sonra kaybolsun
  useEffect(() => {
    if (!fotoMesaj) return
    const t = setTimeout(() => setFotoMesaj(undefined), 2500)
    return () => clearTimeout(t)
  }, [fotoMesaj])

  const fotoCek = async () => {
    const cek = fotoRef.current
    if (!cek || cekiliyor) return
    setCekiliyor(true)
    try {
      const blob = await cek()
      if (!blob) return setFotoMesaj('Fotoğraf çekilemedi')
      const sonuc = await fotoKaydet(blob, fotoDosyaAdi(tur))
      if (sonuc === 'indirildi') setFotoMesaj('Fotoğraf cihazına indirildi')
      else if (sonuc === 'paylasildi') setFotoMesaj('Fotoğraf paylaşıldı')
    } catch {
      setFotoMesaj('Fotoğraf çekilemedi')
    } finally {
      setCekiliyor(false)
    }
  }
  const kameraAcik = durum === 'araniyor' || durum === 'bulundu'

  const turSec = (t: Tur) => {
    setDurum('yukleniyor')
    setHata(undefined)
    setParametre(t === 'gozluk' ? {} : { tur: t }, { replace: true })
  }
  const durumDegisti = (d: TakipDurumu, mesaj?: string) => {
    setDurum(d)
    setHata(d === 'hata' ? mesaj : undefined)
  }

  // Açık olan deneme hazır olunca diğer modeli de arka planda kur: Gözlük ↔ Yüzük geçişi beklemesin
  useEffect(() => {
    if (durum !== 'bulundu' && durum !== 'araniyor') return
    const diger = tur === 'gozluk' ? elTakipcisi : yuzTakipcisi
    const t = setTimeout(() => void diger().catch(() => {}), 1500)
    return () => clearTimeout(t)
  }, [durum, tur])

  const nokta = durum === 'bulundu' ? 'uygun' : durum === 'hata' ? 'dar' : 'bol'

  return (
    <div className="duzen">
      <section className="sahne kamera" aria-label={tur === 'gozluk' ? 'Gözlük denemesi' : 'Yüzük denemesi'}>
        {tur === 'gozluk' ? (
          <GozlukDeneme key="gozluk" fotoRef={fotoRef} yon={yon} cerceve={cerceve} cam={cam} durumDegisti={durumDegisti} />
        ) : (
          <YuzukDeneme key="yuzuk" fotoRef={fotoRef} yon={yon} maden={maden} tasli={tasli} durumDegisti={durumDegisti} olcuDegisti={setMm} />
        )}
        <div className="sahne-cip cam kamera-cip" role="status">
          <span className="nokta" data-durum={nokta} />
          {fotoMesaj ?? DURUM_YAZISI[tur][durum]}
        </div>
        <div className="sahne-araclar">
          <button type="button" aria-pressed={yon === 'on'} onClick={() => setYon('on')}>Ön kamera</button>
          <button type="button" aria-pressed={yon === 'arka'} onClick={() => setYon('arka')}>Arka kamera</button>
        </div>
        <button
          type="button"
          className="foto-dugme"
          onClick={fotoCek}
          disabled={!kameraAcik || cekiliyor}
          aria-label="Fotoğraf çek"
          title="Fotoğraf çek: yalnızca senin cihazına kaydedilir"
        >
          <span aria-hidden="true" />
        </button>
      </section>

      <aside className="panel cam">
        <div className="panel-ic">
          <div className="panel-baslik">
            <h1>{tur === 'gozluk' ? 'Gözlük dene' : 'Yüzük dene'}</h1>
            <div role="group" aria-label="Aksesuar" className="segment">
              <button type="button" aria-pressed={tur === 'gozluk'} onClick={() => turSec('gozluk')}>Gözlük</button>
              <button type="button" aria-pressed={tur === 'yuzuk'} onClick={() => turSec('yuzuk')}>Yüzük</button>
            </div>
          </div>

          {hata && (
            <div className="sonuc" data-durum="dar" role="alert">
              <span className="sonuc-baslik">Deneme başlatılamadı</span>
              <span>{hata}</span>
            </div>
          )}

          {tur === 'gozluk' ? (
            <>
              <div className="bolum">
                <span className="etiket">Çerçeve</span>
                <div role="group" aria-label="Çerçeve" className="segment">
                  {CERCEVELER.map((c) => (
                    <button key={c.ad} type="button" aria-pressed={cerceve === c.ad} onClick={() => setCerceve(c.ad)}>
                      <span className="nokta" style={{ background: c.renk, marginRight: 6, display: 'inline-block' }} />
                      {c.etiket}
                    </button>
                  ))}
                </div>
              </div>
              <div className="bolum">
                <span className="etiket">Cam</span>
                <div role="group" aria-label="Cam" className="segment">
                  {CAMLAR.map((c) => (
                    <button key={c.ad} type="button" aria-pressed={cam === c.ad} onClick={() => setCam(c.ad)}>
                      {c.etiket}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="bolum">
                <span className="etiket">Maden</span>
                <div role="group" aria-label="Maden" className="segment">
                  {MADENLER.map((m) => (
                    <button key={m.ad} type="button" aria-pressed={maden === m.ad} onClick={() => setMaden(m.ad)}>
                      <span className="nokta" style={{ background: m.renk, marginRight: 6, display: 'inline-block' }} />
                      {m.etiket}
                    </button>
                  ))}
                </div>
              </div>
              <div className="bolum">
                <span className="etiket">Model</span>
                <div role="group" aria-label="Model" className="segment">
                  <button type="button" aria-pressed={tasli} onClick={() => setTasli(true)}>Tek taş</button>
                  <button type="button" aria-pressed={!tasli} onClick={() => setTasli(false)}>Alyans</button>
                </div>
              </div>
              <div className="sonuc" data-durum={mm ? 'uygun' : undefined}>
                <span className="sonuc-baslik">
                  Parmak genişliği <span className="mono">{mm ? `≈ ${mm.toFixed(1)} mm` : '—'}</span>
                </span>
                <span>Kameradan kabaca tahmin; ölçü olarak kullanma. Yüzük numarası tahmini ilerde eklenecek.</span>
              </div>
            </>
          )}

          <div className="bolum" style={{ gap: 6 }}>
            <span className="etiket">İpucu</span>
            <span style={{ color: 'var(--metin)', lineHeight: 1.5 }}>
              {IPUCU[tur]} Görüntü cihazından çıkmaz, işlem tarayıcında yapılır. Fotoğraf çekersen yalnızca senin cihazına kaydedilir.
            </span>
          </div>
        </div>
      </aside>
    </div>
  )
}
