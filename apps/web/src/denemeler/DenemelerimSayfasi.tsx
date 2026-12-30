import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { denemeleriGetir, denemeSil, depoVarMi, profileTasi, tarihYazisi, tumDenemeleriSil, TUR_ADI, VARSAYILAN_PROFIL } from './depo'
import { useHesap } from '../hesap/HesapBaglami'
import type { Deneme } from './depo'
import { fotoDosyaAdi, fotoKaydet, kaydetKisaYazi, kaydetYazisi } from '../bilesenler/foto'
import Bildirim from '../bilesenler/Bildirim'
import type { CSSProperties } from 'react'

/** Her deneme için bir resim adresi; sayfadan çıkınca bellekten silinir */
function useResimAdresleri(liste: Deneme[]) {
  const adresler = useMemo(() => new Map(liste.map((d) => [d.id, URL.createObjectURL(d.foto)])), [liste])
  useEffect(() => () => adresler.forEach((a) => URL.revokeObjectURL(a)), [adresler])
  return adresler
}

export default function DenemelerimSayfasi() {
  const destek = depoVarMi()
  const { hesapVar, hazirlaniyor, kullanici, aktifProfil } = useHesap()
  // Denemelerim yalnızca giriş yapınca (Supabase tanımlı değilse giriş olmadığı için açık kalır)
  const kilitli = hesapVar && !kullanici
  // Giriş yapılmışsa seçili profilin denemeleri, değilse hesapsız çekilenler
  const profil = aktifProfil?.id ?? VARSAYILAN_PROFIL
  const [hesapsizSayisi, setHesapsizSayisi] = useState(0)
  const [liste, setListe] = useState<Deneme[] | null>(destek ? null : [])
  const [hata, setHata] = useState<string | undefined>(destek ? undefined : 'Bu tarayıcı cihazda kayıt tutmayı desteklemiyor.')
  const [buyuk, setBuyuk] = useState<Deneme | null>(null)
  const [silinecek, setSilinecek] = useState<string | null>(null)
  const [hepsiniSil, setHepsiniSil] = useState(false)
  const [mesaj, setMesaj] = useState<string>()
  const adresler = useResimAdresleri(liste ?? [])

  const yukle = () =>
    Promise.all([denemeleriGetir(profil), profil === VARSAYILAN_PROFIL ? [] : denemeleriGetir(VARSAYILAN_PROFIL)])
      .then(([l, hesapsiz]) => {
        setListe(l)
        setHesapsizSayisi(hesapsiz.length)
      })
      .catch(() => {
        setListe([])
        setHata('Denemeler okunamadı. Gizli sekmede ya da tarayıcı depolaması kapalıyken bu sayfa çalışmaz.')
      })

  useEffect(() => {
    if (destek && !kilitli) void yukle()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- açılışta, profil ya da oturum değişince
  }, [profil, kilitli])

  const tasi = async () => {
    const n = await profileTasi(VARSAYILAN_PROFIL, profil)
    setMesaj(`${n} deneme ${aktifProfil?.ad ?? 'bu'} profiline taşındı`)
    await yukle()
  }

  useEffect(() => {
    if (!mesaj) return
    const t = setTimeout(() => setMesaj(undefined), 3500)
    return () => clearTimeout(t)
  }, [mesaj])

  // Büyük görünümü Esc ile kapat
  useEffect(() => {
    if (!buyuk) return
    const tus = (e: KeyboardEvent) => e.key === 'Escape' && setBuyuk(null)
    addEventListener('keydown', tus)
    return () => removeEventListener('keydown', tus)
  }, [buyuk])

  const kaydet = async (d: Deneme) => {
    const sonuc = await fotoKaydet(d.foto, fotoDosyaAdi(d.tur, new Date(d.tarih)))
    if (sonuc === 'indirildi') setMesaj('Fotoğraf cihazına indirildi')
    else if (sonuc === 'paylasildi') setMesaj('Fotoğraf paylaşıldı')
  }

  const sil = async (id: string) => {
    await denemeSil(id)
    setSilinecek(null)
    if (buyuk?.id === id) setBuyuk(null)
    await yukle()
  }

  const tumunuSil = async () => {
    await tumDenemeleriSil(profil)
    setHepsiniSil(false)
    await yukle()
  }

  if (hesapVar && hazirlaniyor) return null
  if (kilitli) return <GirisGerekli />

  return (
    <div className="denemeler-sayfa">
      <div className="denemeler-ic">
        <div className="denemeler-baslik">
          <div>
            <h1>Denemelerim</h1>
            {liste && liste.length > 0 && <span className="etiket">{liste.length} deneme</span>}
          </div>
          {liste && liste.length > 0 &&
            (hepsiniSil ? (
              <div className="denemeler-onay">
                <span>Hepsi silinsin mi?</span>
                <button type="button" className="dugme-ikincil tehlike" onClick={tumunuSil}>Evet, sil</button>
                <button type="button" className="dugme-metin" onClick={() => setHepsiniSil(false)}>Vazgeç</button>
              </div>
            ) : (
              <button type="button" className="dugme-metin" onClick={() => setHepsiniSil(true)}>Tümünü sil</button>
            ))}
        </div>

        <BilgiKutusu />

        {hesapsizSayisi > 0 && (
          <div className="denemeler-tasi">
            <span>Hesapsız çektiğin {hesapsizSayisi} deneme var.</span>
            <button type="button" className="dugme-ikincil" onClick={tasi}>{aktifProfil?.ad} profiline taşı</button>
          </div>
        )}

        {hata && (
          <div className="sonuc" data-durum="dar" role="alert">
            <p>{hata}</p>
          </div>
        )}

        <Bildirim mesaj={mesaj} />

        {liste && liste.length === 0 && !hata && (
          <div className="denemeler-bos">
            <p>Henüz deneme yok.</p>
            <p>Aksesuar ekranında fotoğraf çekip <b>Denemelerime ekle</b>'ye bastığında burada görünür.</p>
            <Link to="/aksesuar" className="dugme">Aksesuar dene</Link>
          </div>
        )}

        {liste && liste.length > 0 && (
          <ul className="denemeler-izgara">
            {liste.map((d, i) => (
              <li key={d.id} className="deneme-kart sirali" style={{ '--sira': Math.min(i, 8) } as CSSProperties}>
                <button type="button" className="deneme-resim" onClick={() => setBuyuk(d)} aria-label="Büyüt">
                  <img src={adresler.get(d.id)} alt={`${TUR_ADI[d.tur]} denemesi, ${d.ayrinti}`} loading="lazy" />
                </button>
                <div className="deneme-bilgi">
                  <b>{TUR_ADI[d.tur]}</b>
                  <span>{d.ayrinti}</span>
                  <small>{tarihYazisi(d.tarih)}</small>
                </div>
                <div className="deneme-dugmeler">
                  <button type="button" className="dugme-ikincil" onClick={() => kaydet(d)}>{kaydetKisaYazi()}</button>
                  {silinecek === d.id ? (
                    <>
                      <button type="button" className="dugme-ikincil tehlike" onClick={() => sil(d.id)}>Sil</button>
                      <button type="button" className="dugme-metin" onClick={() => setSilinecek(null)}>Vazgeç</button>
                    </>
                  ) : (
                    <button type="button" className="dugme-metin" onClick={() => setSilinecek(d.id)}>Sil</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {buyuk && (
        <div className="deneme-buyuk" role="dialog" aria-modal="true" aria-label="Deneme fotoğrafı" onClick={() => setBuyuk(null)}>
          <img src={adresler.get(buyuk.id)} alt={`${TUR_ADI[buyuk.tur]} denemesi, ${buyuk.ayrinti}`} onClick={(e) => e.stopPropagation()} />
          <div className="deneme-buyuk-alt" onClick={(e) => e.stopPropagation()}>
            <span>{TUR_ADI[buyuk.tur]} · {buyuk.ayrinti} · {tarihYazisi(buyuk.tarih)}</span>
            <button type="button" className="dugme-ikincil" onClick={() => kaydet(buyuk)}>{kaydetYazisi()}</button>
            <button type="button" className="dugme-ikincil" onClick={() => setBuyuk(null)}>Kapat</button>
          </div>
        </div>
      )}
    </div>
  )
}

const simge = (yol: ReactNode) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {yol}
  </svg>
)
const BILGI_ANAHTARI = 'denemeler-bilgi-kapali'

/** Denemelerin nerede saklandığını anlatan kutu; "Anladım" denince küçük bir rozete döner */
function GirisGerekli() {
  return (
    <div className="denemeler-sayfa">
      <div className="denemeler-ic">
        <div className="denemeler-baslik">
          <div>
            <h1>Denemelerim</h1>
          </div>
        </div>
        <div className="kilit-kutu">
          <span className="kilit-kutu-simge" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="5" y="11" width="14" height="9" rx="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
          </span>
          <h2>Denemelerini saklamak için giriş yap</h2>
          <p>
            Aksesuar ekranında çektiğin fotoğrafları burada profiline göre ayrı ayrı saklarsın.
            Fotoğrafların yine yalnızca bu cihazda kalır, hesaba yüklenmez.
          </p>
          <div className="kilit-kutu-dugmeler">
            <Link to="/giris" state={{ donus: '/denemelerim' }} className="dugme">Giriş yap</Link>
            <Link to="/giris" state={{ donus: '/denemelerim', sekme: 'kayit' }} className="dugme-ikincil">Hesap oluştur</Link>
          </div>
          <small>Giriş yapmadan da Aksesuar'da fotoğraf çekip cihazına kaydedebilirsin.</small>
        </div>
      </div>
    </div>
  )
}

function BilgiKutusu() {
  const [kapali, setKapali] = useState(() => {
    try {
      return localStorage.getItem(BILGI_ANAHTARI) === '1'
    } catch {
      return false
    }
  })
  const degistir = (k: boolean) => {
    setKapali(k)
    try {
      if (k) localStorage.setItem(BILGI_ANAHTARI, '1')
      else localStorage.removeItem(BILGI_ANAHTARI)
    } catch {
      // depolama kapalıysa yalnızca bu açılışta hatırlanır
    }
  }

  if (kapali) {
    return (
      <button type="button" className="bilgi-rozet" onClick={() => degistir(false)}>
        {simge(<><rect x="6" y="2.5" width="12" height="19" rx="2.5" /><path d="M11 18h2" /></>)}
        Yalnızca bu cihazda saklanır
      </button>
    )
  }

  return (
    <section className="bilgi-kutu" aria-label="Denemeler nerede saklanır">
      <div className="bilgi-kutu-ust">
        <span className="bilgi-kutu-simge">
          {simge(<><rect x="6" y="2.5" width="12" height="19" rx="2.5" /><path d="M11 18h2" /></>)}
        </span>
        <div>
          <b>Denemelerin bu cihazda kalır</b>
          <span>Fotoğraflar hiçbir yere yüklenmez, yalnızca bu tarayıcıda saklanır.</span>
        </div>
      </div>
      <ul className="bilgi-maddeler">
        <li>
          {simge(<><path d="M4 7h10" /><path d="M4 12h16" /><path d="M4 17h7" /><path d="m17 15 3 3-3 3" /></>)}
          <span><b>Ölçülerin</b> giriş yaptığında her cihazda seninle; denemeler ise yalnızca burada görünür.</span>
        </li>
        <li data-tur="uyari">
          {simge(<><path d="M12 3 2.5 20h19z" /><path d="M12 10v4" /><path d="M12 17.5v.01" /></>)}
          <span>Tarayıcı verilerini temizlersen denemeler de silinir. <b>Saklamak istediklerini indir.</b></span>
        </li>
      </ul>
      <button type="button" className="dugme-metin bilgi-kapat" onClick={() => degistir(true)}>Anladım</button>
    </section>
  )
}
