import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { useHesap } from './HesapBaglami'
import { EN_AZ_SIFRE, epostaGecerli, hataMesaji, sifreGecerli } from './hesap'
import SifreGucuGostergesi from './SifreGucuGostergesi'
import { hesapsizSec } from './baslangic'

type Sekme = 'giris' | 'kayit'

const simge = (yol: ReactNode, boyut = 20) => (
  <svg width={boyut} height={boyut} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {yol}
  </svg>
)

const ARTILAR = [
  {
    simge: simge(<><path d="M4 7h10" /><path d="M4 12h16" /><path d="M4 17h7" /><path d="m17 15 3 3-3 3" /></>),
    baslik: 'Ölçülerin her cihazda',
    metin: 'Telefonda girdiğin ölçüler bilgisayarda da hazır olur.',
  },
  {
    simge: simge(<><circle cx="9" cy="8" r="3" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0" /><circle cx="17" cy="9" r="2.3" /><path d="M15 19a4.5 4.5 0 0 1 6-4.2" /></>),
    baslik: 'Ailen için ayrı profiller',
    metin: 'Kendin, annen, kardeşin: her profilin ölçüsü ve denemesi ayrı.',
  },
  {
    simge: simge(<><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-8 8" /></>),
    baslik: 'Denemelerini sakla',
    metin: 'Çektiğin fotoğraflar Denemelerim\'de, profiline göre ayrı tutulur.',
  },
  {
    simge: simge(<><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>),
    baslik: 'Fotoğrafların sende kalır',
    metin: 'Kamera görüntüsü ve denemelerin bu cihazdan çıkmaz, hesaba yüklenmez.',
  },
]

export default function GirisSayfasi() {
  const hesap = useHesap()
  const git = useNavigate()
  // Başka bir ekrandan (Denemelerim, Aksesuar) gelindiyse giriş sonrası oraya dönülür
  const durum = useLocation().state as { donus?: string; sekme?: Sekme } | null
  const donus = durum?.donus ?? '/olculer'
  const [sekme, setSekme] = useState<Sekme>(durum?.sekme ?? 'giris')
  const [ad, setAd] = useState('')
  const [model, setModel] = useState<'kadin' | 'erkek'>('kadin')
  const [eposta, setEposta] = useState('')
  const [sifre, setSifre] = useState('')
  const [sifreGoster, setSifreGoster] = useState(false)
  const [onay, setOnay] = useState(false)
  const [hata, setHata] = useState<string>()
  const [bilgi, setBilgi] = useState<string>()
  const [bekliyor, setBekliyor] = useState(false)

  const kayit = sekme === 'kayit'
  const gonderilebilir =
    !bekliyor && epostaGecerli(eposta) && (kayit ? sifreGecerli(sifre) : sifre.length > 0) && (!kayit || (ad.trim() && onay))

  // Supabase tanımlı değilse (.env.local yok) bu sayfanın anlamı yok
  if (!hesap.hesapVar) return <Navigate to="/olculer" replace />
  // Şifre sıfırlama bağlantısıyla gelindi: yeni şifre iste
  if (hesap.sifreYenileniyor) return <YeniSifre />
  // Zaten giriş yapılmışsa
  if (hesap.kullanici) return <Navigate to={donus} replace />

  const sekmeDegistir = (s: Sekme) => {
    setSekme(s)
    setHata(undefined)
    setBilgi(undefined)
  }

  const gonder = async (e: FormEvent) => {
    e.preventDefault()
    if (!gonderilebilir) return
    setHata(undefined)
    setBilgi(undefined)
    setBekliyor(true)
    try {
      if (kayit) {
        const sonuc = await hesap.kayitOl({ ad, model, eposta, sifre })
        if (sonuc === 'dogrula') {
          setBilgi(`${eposta.trim()} adresine bir doğrulama bağlantısı gönderdik. Bağlantıya tıklayınca hesabın açılır.`)
          setSifre('')
        } else git(donus, { replace: true })
      } else {
        await hesap.girisYap(eposta, sifre)
        git(donus, { replace: true })
      }
    } catch (h) {
      setHata(hataMesaji(h))
    } finally {
      setBekliyor(false)
    }
  }

  const sifremiUnuttum = async () => {
    setHata(undefined)
    setBilgi(undefined)
    if (!epostaGecerli(eposta)) {
      setHata('Önce e-posta adresini yaz, sıfırlama bağlantısını oraya gönderelim.')
      return
    }
    setBekliyor(true)
    try {
      await hesap.sifreSifirla(eposta)
      setBilgi(`Bu adrese kayıtlı bir hesap varsa ${eposta.trim()} adresine şifre sıfırlama bağlantısı gönderdik.`)
    } catch (h) {
      setHata(hataMesaji(h))
    } finally {
      setBekliyor(false)
    }
  }

  return (
    <div className="giris-sayfa">
      <div className="giris-ic">
        <section className="giris-kart" aria-label={kayit ? 'Hesap oluştur' : 'Giriş yap'}>
          <div className="giris-baslik">
            <h1>{kayit ? 'Hesap oluştur' : 'Tekrar hoş geldin'}</h1>
            <p>{kayit ? 'Ölçülerin ve profillerin hesabında saklansın.' : 'Ölçülerin ve profillerin seni bekliyor.'}</p>
          </div>

          <div className="segment giris-sekmeler" role="tablist">
            <button type="button" role="tab" aria-selected={!kayit} aria-pressed={!kayit} onClick={() => sekmeDegistir('giris')}>Giriş yap</button>
            <button type="button" role="tab" aria-selected={kayit} aria-pressed={kayit} onClick={() => sekmeDegistir('kayit')}>Hesap oluştur</button>
          </div>

          <form className="giris-form" onSubmit={gonder} noValidate>
            {kayit && (
              <>
                <label className="alan">
                  <span>Adın</span>
                  <input type="text" autoComplete="given-name" value={ad} onChange={(e) => setAd(e.target.value)} placeholder="Profilinde görünecek ad" />
                </label>
                <div className="alan">
                  <span>Avatar</span>
                  <div className="segment" role="radiogroup" aria-label="Avatar">
                    <button type="button" aria-pressed={model === 'kadin'} onClick={() => setModel('kadin')}>Kadın</button>
                    <button type="button" aria-pressed={model === 'erkek'} onClick={() => setModel('erkek')}>Erkek</button>
                  </div>
                </div>
              </>
            )}

            <label className="alan">
              <span>E-posta</span>
              <input type="email" autoComplete="email" inputMode="email" value={eposta} onChange={(e) => setEposta(e.target.value)} placeholder="ornek@eposta.com" />
            </label>

            <div className="alan">
              <span className="alan-ust">
                <label htmlFor="giris-sifre">Şifre</label>
                {!kayit && <button type="button" className="dugme-metin kucuk" onClick={sifremiUnuttum} disabled={bekliyor}>Şifremi unuttum</button>}
              </span>
              <span className="sifre-kutu">
                <input
                  id="giris-sifre"
                  type={sifreGoster ? 'text' : 'password'}
                  autoComplete={kayit ? 'new-password' : 'current-password'}
                  value={sifre}
                  onChange={(e) => setSifre(e.target.value)}
                  placeholder={kayit ? `En az ${EN_AZ_SIFRE} karakter, harf ve rakam` : ''}
                  aria-describedby={kayit ? 'sifre-kurallar' : undefined}
                />
                <button type="button" className="sifre-goster" onClick={() => setSifreGoster(!sifreGoster)} aria-label={sifreGoster ? 'Şifreyi gizle' : 'Şifreyi göster'}>
                  {sifreGoster
                    ? simge(<><path d="M3 3l18 18" /><path d="M10.6 6.1A9.7 9.7 0 0 1 12 6c5 0 9 6 9 6a15 15 0 0 1-3 3.4M6.5 7.6A15 15 0 0 0 3 12s4 6 9 6a9 9 0 0 0 3.4-.7" /></>, 18)
                    : simge(<><path d="M3 12s4-6 9-6 9 6 9 6-4 6-9 6-9-6-9-6z" /><circle cx="12" cy="12" r="2.5" /></>, 18)}
                </button>
              </span>
              {kayit && (
                <div id="sifre-kurallar">
                  <SifreGucuGostergesi sifre={sifre} eposta={eposta} />
                </div>
              )}
            </div>

            {kayit && (
              <label className="onay">
                <input type="checkbox" checked={onay} onChange={(e) => setOnay(e.target.checked)} />
                <span>
                  <Link to="/aydinlatma">Aydınlatma metnini</Link> okudum. Ölçülerimin hesabımda saklanmasını kabul ediyorum.
                </span>
              </label>
            )}

            {hata && <div className="sonuc" data-durum="dar" role="alert"><p>{hata}</p></div>}
            {bilgi && <div className="sonuc" data-durum="uygun" role="status"><p>{bilgi}</p></div>}

            <button type="submit" className="dugme giris-gonder" disabled={!gonderilebilir}>
              {bekliyor ? 'Bekleyin…' : kayit ? 'Hesap oluştur' : 'Giriş yap'}
            </button>
          </form>

          <div className="giris-ayrac"><span>ya da</span></div>
          <Link to={donus} className="dugme-ikincil giris-hesapsiz" onClick={hesapsizSec}>Hesapsız devam et</Link>
          <small className="giris-alt-not">Hesapsız devam edersen ölçülerin yalnızca bu cihazda kalır.</small>
        </section>

        <aside className="giris-artilar" aria-label="Hesabın faydaları">
          <span className="etiket">Neden hesap?</span>
          <ul>
            {ARTILAR.map((a) => (
              <li key={a.baslik}>
                <span className="secim-simge">{a.simge}</span>
                <span>
                  <b>{a.baslik}</b>
                  <small>{a.metin}</small>
                </span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  )
}

function YeniSifre() {
  const { sifreYenile } = useHesap()
  const git = useNavigate()
  const [sifre, setSifre] = useState('')
  const [sifreGoster, setSifreGoster] = useState(false)
  const [hata, setHata] = useState<string>()
  const [bekliyor, setBekliyor] = useState(false)

  const gonder = async (e: FormEvent) => {
    e.preventDefault()
    if (!sifreGecerli(sifre)) return
    setBekliyor(true)
    setHata(undefined)
    try {
      await sifreYenile(sifre)
      git('/olculer')
    } catch (h) {
      setHata(hataMesaji(h))
    } finally {
      setBekliyor(false)
    }
  }

  return (
    <div className="giris-sayfa">
      <div className="giris-ic tek">
        <section className="giris-kart" aria-label="Yeni şifre">
          <div className="giris-baslik">
            <h1>Yeni şifre belirle</h1>
            <p>Bundan sonra bu şifreyle giriş yapacaksın.</p>
          </div>
          <form className="giris-form" onSubmit={gonder} noValidate>
            <div className="alan">
              <label htmlFor="yeni-sifre">Yeni şifre</label>
              <span className="sifre-kutu">
                <input
                  id="yeni-sifre"
                  type={sifreGoster ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={sifre}
                  onChange={(e) => setSifre(e.target.value)}
                  placeholder={`En az ${EN_AZ_SIFRE} karakter, harf ve rakam`}
                  aria-describedby="yeni-sifre-kurallar"
                />
                <button type="button" className="sifre-goster" onClick={() => setSifreGoster(!sifreGoster)} aria-label={sifreGoster ? 'Şifreyi gizle' : 'Şifreyi göster'}>
                  {sifreGoster
                    ? simge(<><path d="M3 3l18 18" /><path d="M10.6 6.1A9.7 9.7 0 0 1 12 6c5 0 9 6 9 6a15 15 0 0 1-3 3.4M6.5 7.6A15 15 0 0 0 3 12s4 6 9 6a9 9 0 0 0 3.4-.7" /></>, 18)
                    : simge(<><path d="M3 12s4-6 9-6 9 6 9 6-4 6-9 6-9-6-9-6z" /><circle cx="12" cy="12" r="2.5" /></>, 18)}
                </button>
              </span>
              <div id="yeni-sifre-kurallar">
                <SifreGucuGostergesi sifre={sifre} />
              </div>
            </div>
            {hata && <div className="sonuc" data-durum="dar" role="alert"><p>{hata}</p></div>}
            <button type="submit" className="dugme giris-gonder" disabled={bekliyor || !sifreGecerli(sifre)}>
              {bekliyor ? 'Bekleyin…' : 'Şifreyi kaydet'}
            </button>
          </form>
        </section>
      </div>
    </div>
  )
}
