// Menünün sağındaki hesap alanı.
// Giriş yapılmamışsa "Giriş yap"; yapılmışsa seçili profilin baş harfi ve adı, tıklayınca
// profil değiştirme, yeni profil ekleme ve çıkış.

import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useHesap } from './HesapBaglami'
import { hataMesaji } from './hesap'
import type { Model } from '../olcu/kalibrasyon'

const basHarf = (ad: string) => ad.trim().charAt(0).toLocaleUpperCase('tr-TR') || '?'

export default function HesapDugmesi() {
  const { hesapVar, hazirlaniyor, kullanici, profiller, aktifProfil, profilSec, profilEkle, cikisYap } = useHesap()
  const git = useNavigate()
  const [acik, setAcik] = useState(false)
  const [ekleniyor, setEkleniyor] = useState(false)
  const [ad, setAd] = useState('')
  const [model, setModel] = useState<Model>('kadin')
  const [hata, setHata] = useState<string>()
  const kutu = useRef<HTMLDivElement>(null)

  // Dışarı tıklayınca ya da Esc'e basınca kapan
  useEffect(() => {
    if (!acik) return
    const tik = (e: PointerEvent) => {
      if (kutu.current && !kutu.current.contains(e.target as Node)) setAcik(false)
    }
    const tus = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAcik(false)
    }
    document.addEventListener('pointerdown', tik)
    document.addEventListener('keydown', tus)
    return () => {
      document.removeEventListener('pointerdown', tik)
      document.removeEventListener('keydown', tus)
    }
  }, [acik])

  if (!hesapVar || hazirlaniyor) return null

  if (!kullanici) {
    return (
      <Link to="/giris" className="giris-link">
        Giriş yap
      </Link>
    )
  }

  const ekle = async (e: FormEvent) => {
    e.preventDefault()
    if (!ad.trim()) return
    setHata(undefined)
    try {
      await profilEkle(ad, model)
      setAd('')
      setEkleniyor(false)
      setAcik(false)
    } catch (h) {
      setHata(hataMesaji(h))
    }
  }

  const cik = async () => {
    setAcik(false)
    await cikisYap()
    git('/olculer')
  }

  return (
    <div className="hesap" ref={kutu}>
      <button
        type="button"
        className="hesap-dugme"
        aria-haspopup="menu"
        aria-expanded={acik}
        onClick={() => {
          setAcik(!acik)
          setEkleniyor(false)
          setHata(undefined)
        }}
        title={aktifProfil ? `Profil: ${aktifProfil.ad}` : 'Hesap'}
      >
        <span className="hesap-harf">{aktifProfil ? basHarf(aktifProfil.ad) : '…'}</span>
        <span className="hesap-ad">{aktifProfil?.ad ?? ''}</span>
      </button>

      {acik && (
        <div className="hesap-menu" role="menu">
          <span className="etiket">Profiller</span>
          <ul>
            {profiller.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={p.id === aktifProfil?.id}
                  onClick={() => {
                    profilSec(p.id)
                    setAcik(false)
                  }}
                >
                  <span className="hesap-harf kucuk">{basHarf(p.ad)}</span>
                  <span className="hesap-profil-ad">{p.ad}</span>
                  {p.id === aktifProfil?.id && (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="m5 12 5 5 9-10" />
                    </svg>
                  )}
                </button>
              </li>
            ))}
          </ul>

          {ekleniyor ? (
            <form className="hesap-ekle" onSubmit={ekle}>
              <input type="text" value={ad} onChange={(e) => setAd(e.target.value)} placeholder="Profil adı (ör. Annem)" autoFocus maxLength={40} />
              <div className="segment" role="radiogroup" aria-label="Avatar">
                <button type="button" aria-pressed={model === 'kadin'} onClick={() => setModel('kadin')}>Kadın</button>
                <button type="button" aria-pressed={model === 'erkek'} onClick={() => setModel('erkek')}>Erkek</button>
              </div>
              {hata && <small className="hesap-hata">{hata}</small>}
              <button type="submit" className="dugme" disabled={!ad.trim()}>Profili ekle</button>
            </form>
          ) : (
            <button type="button" className="hesap-satir" onClick={() => setEkleniyor(true)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Profil ekle
            </button>
          )}

          <div className="hesap-alt">
            <small title={kullanici.email}>{kullanici.email}</small>
            <button type="button" className="dugme-metin kucuk" onClick={cik}>Çıkış yap</button>
          </div>
        </div>
      )}
    </div>
  )
}
