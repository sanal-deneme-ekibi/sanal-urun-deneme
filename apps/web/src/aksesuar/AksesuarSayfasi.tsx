import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import YuzukDeneme, { MADENLER } from './YuzukDeneme'
import type { Maden } from './YuzukDeneme'
import GozlukDeneme, { CAMLAR, CERCEVELER } from './GozlukDeneme'
import type { Cam, Cerceve } from './GozlukDeneme'
import type { FotoCek, TakipDurumu } from './TakipKamerasi'
import type { KameraYonu } from './kamera'
import { elTakipcisi, sonraBirak, yuzTakipcisi } from './mediapipe'
import { Link } from 'react-router'
import { dokunmatik, fotoDosyaAdi, fotoKaydet, kaydetYazisi } from '../bilesenler/foto'
import { denemeEkle, depoHatasi, depoVarMi, VARSAYILAN_PROFIL } from '../denemeler/depo'
import { useHesap } from '../hesap/HesapBaglami'
import Bildirim from '../bilesenler/Bildirim'

type Tur = 'gozluk' | 'yuzuk'
type Cekim = { blob: Blob; tur: Tur; ayrinti: string }

// Giriş yapmamış kullanıcı "Denemelerime ekle"ye basınca giriş ekranına gider; çektiği fotoğraf
// kaybolmasın diye burada bekler ve Aksesuar'a dönünce önizleme yeniden açılır (yalnızca bellekte).
let bekleyenCekim: Cekim | null = null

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

const simge = (yol: ReactNode) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    {yol}
  </svg>
)
const SIMGE = {
  denemeler: simge(<><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-8 8" /></>),
  indir: simge(<><path d="M12 4v11" /><path d="m7 10 5 5 5-5" /><path d="M5 20h14" /></>),
  tamam: simge(<path d="m5 12.5 4.5 4.5L19 7.5" />),
  kilitBuyuk: simge(<><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>),
  kilit: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" style={{ verticalAlign: '-1px' }}>
      <rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  ),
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
  const [fotoMesaj, setFotoMesaj] = useState<{ metin: string; hata?: boolean }>()
  const [cekiliyor, setCekiliyor] = useState(false)

  // Mesaj birkaç saniye sonra kaybolsun
  useEffect(() => {
    if (!fotoMesaj) return
    const t = setTimeout(() => setFotoMesaj(undefined), 3500)
    return () => clearTimeout(t)
  }, [fotoMesaj])

  // Çekilen fotoğraf: önizlemede bekler, kullanıcı ne yapacağını seçer
  const [cekilen, setCekilen] = useState<(Cekim & { adres: string }) | null>(() =>
    bekleyenCekim ? { ...bekleyenCekim, adres: URL.createObjectURL(bekleyenCekim.blob) } : null,
  )
  const [eklendi, setEklendi] = useState(false)
  useEffect(() => {
    bekleyenCekim = null
  }, [])
  const git = useNavigate()
  const konum = useLocation()
  const { hesapVar, kullanici, aktifProfil } = useHesap()
  // Denemelerim yalnızca giriş yapınca (Supabase tanımlı değilse giriş olmadığı için açık kalır)
  const denemelerKilitli = hesapVar && !kullanici
  const giriseGit = () => {
    if (!cekilen) return
    bekleyenCekim = { blob: cekilen.blob, tur: cekilen.tur, ayrinti: cekilen.ayrinti }
    git('/giris', { state: { donus: konum.pathname + konum.search } })
  }

  const ayrinti =
    tur === 'gozluk'
      ? `${CERCEVELER.find((c) => c.ad === cerceve)?.etiket ?? ''} çerçeve · ${CAMLAR.find((c) => c.ad === cam)?.etiket ?? ''} cam`
      : `${MADENLER.find((m) => m.ad === maden)?.etiket ?? ''} · ${tasli ? 'Tek taş' : 'Alyans'}`

  const onizlemeKapat = () => {
    if (cekilen) URL.revokeObjectURL(cekilen.adres)
    setCekilen(null)
  }
  // Sayfadan çıkılırsa önizlemenin resim adresi bellekte kalmasın
  useEffect(() => () => { if (cekilen) URL.revokeObjectURL(cekilen.adres) }, [cekilen])
  useEffect(() => {
    if (!cekilen) return
    const tus = (e: KeyboardEvent) => e.key === 'Escape' && onizlemeKapat()
    addEventListener('keydown', tus)
    return () => removeEventListener('keydown', tus)
  })

  const fotoCek = async () => {
    const cek = fotoRef.current
    if (!cek || cekiliyor) return
    setCekiliyor(true)
    try {
      const blob = await cek()
      if (!blob) return setFotoMesaj({ metin: 'Fotoğraf çekilemedi', hata: true })
      setEklendi(false)
      setCekilen({ blob, adres: URL.createObjectURL(blob), tur, ayrinti })
    } catch {
      setFotoMesaj({ metin: 'Fotoğraf çekilemedi', hata: true })
    } finally {
      setCekiliyor(false)
    }
  }

  const cihazaKaydet = async () => {
    if (!cekilen) return
    const sonuc = await fotoKaydet(cekilen.blob, fotoDosyaAdi(cekilen.tur))
    if (sonuc === 'iptal') return
    setFotoMesaj({ metin: sonuc === 'paylasildi' ? 'Fotoğraf paylaşıldı' : 'Fotoğraf cihazına indirildi' })
    onizlemeKapat()
  }

  const denemelereEkle = async () => {
    if (!cekilen) return
    try {
      await denemeEkle({ tur: cekilen.tur, ayrinti: cekilen.ayrinti, foto: cekilen.blob, profil: aktifProfil?.id ?? VARSAYILAN_PROFIL })
      setEklendi(true)
    } catch (h) {
      setFotoMesaj({ metin: depoHatasi(h), hata: true })
      onizlemeKapat()
    }
  }

  const kameraAcik = durum === 'araniyor' || durum === 'bulundu'

  const turSec = (t: Tur) => {
    setDurum('yukleniyor')
    setHata(undefined)
    // Adresteki diğer ayarlar (ör. ?fps) korunur, yalnızca tur değişir
    setParametre(
      (once) => {
        const p = new URLSearchParams(once)
        if (t === 'gozluk') p.delete('tur')
        else p.set('tur', t)
        return p
      },
      { replace: true },
    )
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

  // Ekrandan çıkınca modeller 30 sn sonra bellekten silinsin (hemen geri dönülürse silinmez)
  useEffect(() => () => sonraBirak(), [])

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
          {DURUM_YAZISI[tur][durum]}
        </div>
        <div className="sahne-araclar">
          <button type="button" aria-pressed={yon === 'on'} onClick={() => setYon('on')}>Ön kamera</button>
          <button type="button" aria-pressed={yon === 'arka'} onClick={() => setYon('arka')}>Arka kamera</button>
        </div>
        {cekilen && (
          <div className="foto-onizleme" role="dialog" aria-modal="true" aria-label="Çekilen fotoğraf">
            <div className="foto-onizleme-kart">
              <img src={cekilen.adres} alt={`Çekilen ${cekilen.tur === 'gozluk' ? 'gözlük' : 'yüzük'} denemesi`} />
              <div className="foto-onizleme-icerik">
                <div>
                  <span className="etiket">{cekilen.tur === 'gozluk' ? 'Gözlük' : 'Yüzük'} denemen</span>
                  <h2 className="foto-onizleme-baslik">{cekilen.ayrinti}</h2>
                </div>

                <div className="secimler">
                  {depoVarMi() &&
                    (denemelerKilitli ? (
                      <button type="button" className="secim" data-durum="kilitli" onClick={giriseGit}>
                        <span className="secim-simge" aria-hidden="true">{SIMGE.kilitBuyuk}</span>
                        <span className="secim-yazi">
                          <b>Denemelerime ekle</b>
                          <small>Giriş yapınca kullanılır · Giriş yap →</small>
                        </span>
                      </button>
                    ) : eklendi ? (
                      <Link to="/denemelerim" className="secim" data-durum="tamam">
                        <span className="secim-simge" aria-hidden="true">{SIMGE.tamam}</span>
                        <span className="secim-yazi">
                          <b>Denemelerine eklendi</b>
                          <small>Denemelerim'de gör →</small>
                        </span>
                      </Link>
                    ) : (
                      <button type="button" className="secim" onClick={denemelereEkle}>
                        <span className="secim-simge" aria-hidden="true">{SIMGE.denemeler}</span>
                        <span className="secim-yazi">
                          <b>Denemelerime ekle</b>
                          <small>Uygulamada, bu cihazda saklanır</small>
                        </span>
                      </button>
                    ))}
                  <button type="button" className="secim" onClick={cihazaKaydet}>
                    <span className="secim-simge" aria-hidden="true">{SIMGE.indir}</span>
                    <span className="secim-yazi">
                      <b>{kaydetYazisi()}</b>
                      <small>{dokunmatik() ? 'Fotoğraflarına ya da başka bir uygulamaya' : 'İndirilenler klasörüne'}</small>
                    </span>
                  </button>
                </div>

                <div className="foto-onizleme-alt">
                  <small>
                    <span aria-hidden="true">{SIMGE.kilit}</span> Fotoğraf hiçbir yere yüklenmez.
                  </small>
                  <button type="button" className="dugme-metin" onClick={onizlemeKapat}>
                    {eklendi ? 'Denemeye dön' : 'Vazgeç'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        <button
          type="button"
          className="foto-dugme"
          onClick={fotoCek}
          disabled={!kameraAcik || cekiliyor || !!cekilen}
          aria-label="Fotoğraf çek"
          title="Fotoğraf çek: yalnızca senin cihazında saklanır"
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
              {IPUCU[tur]} Görüntü cihazından çıkmaz, işlem tarayıcında yapılır. Fotoğraf çekersen yalnızca senin cihazında saklanır.
            </span>
          </div>
        </div>
      </aside>
      <Bildirim mesaj={fotoMesaj?.metin} tur={fotoMesaj?.hata ? 'hata' : 'basari'} />
    </div>
  )
}
