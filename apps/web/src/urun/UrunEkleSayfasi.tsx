// Kıyafet → Ürün ekle. 1. dönemde tür ve kırpma elle seçilir (Model 1 / Model 2 gelince otomatik).

import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import NoktaAraci from './NoktaAraci'
import { VARSAYILAN_NOKTALAR, govdeKutusu } from './bukme'
import type { Noktalar } from './bukme'
import { urunNoktalari } from './useUrunDokusu'
import { dosyayiKucult, gorselYukle, kirpmaRengi } from './gorsel'
import { useUrun } from './UrunBaglami'
import BedenTablosuGirisi from './BedenTablosuGirisi'
import { metindenOku, metneCevir, tabloDenetle, tabloTemizle } from './bedenTablosu'
import type { MetinSatiri } from './bedenTablosu'
import { ORNEK_BEDENLER } from '../uygunluk/ornekBedenler'
import { turOnerisi, turSor } from './turTahmini'
import type { TurOnerisi } from './turTahmini'

const TURLER = [
  { ad: 'Tişört', hazir: true },
  { ad: 'Gömlek', hazir: false },
  { ad: 'Pantolon', hazir: false },
  { ad: 'Elbise', hazir: false },
  { ad: 'Etek', hazir: false },
]

export default function UrunEkleSayfasi() {
  const { urun, urunKaydet } = useUrun()
  const git = useNavigate()
  const dosyaGirdisi = useRef<HTMLInputElement>(null)

  const [foto, setFoto] = useState<string | null>(urun?.foto ?? null)
  const [noktalar, setNoktalar] = useState<Noktalar>(urun ? urunNoktalari(urun) : VARSAYILAN_NOKTALAR)
  const [zeminRengi, setZeminRengi] = useState(urun?.zeminRengi ?? '#e8e8e8')
  const [renkElle, setRenkElle] = useState(Boolean(urun))
  const [arkaAyni, setArkaAyni] = useState(urun?.arkaAyni ?? false)
  const [zeminTemizle, setZeminTemizle] = useState(urun?.zeminTemizle ?? true)
  const [hata, setHata] = useState<string | null>(null)
  // Yapay zekâ servisinin tür önerisi (yalnızca öneri; servis yoksa hiç görünmez)
  const [oneri, setOneri] = useState<{ foto: string; oneri: TurOnerisi } | null>(null)
  const [tablo, setTablo] = useState<MetinSatiri[]>(() => metneCevir(urun?.bedenler ?? ORNEK_BEDENLER.tisort))
  const bedenler = tabloTemizle(metindenOku(tablo))
  const uyarilar = tabloDenetle(bedenler)
  const tabloEngelli = uyarilar.some((u) => u.engel)
  const [img, setImg] = useState<HTMLImageElement | null>(null)

  useEffect(() => {
    if (!foto) return setImg(null)
    let iptal = false
    gorselYukle(foto).then((i) => !iptal && setImg(i))
    return () => {
      iptal = true
    }
  }, [foto])

  // Yeni fotoğraf gelince türünü sor; fotoğraf değişirse eski istek iptal edilir
  useEffect(() => {
    if (!foto) return
    const iptal = new AbortController()
    void turSor(foto, iptal.signal).then((y) => {
      if (!iptal.signal.aborted) setOneri({ foto, oneri: turOnerisi(y) })
    })
    return () => iptal.abort()
  }, [foto])
  const gecerliOneri = oneri && oneri.foto === foto ? oneri.oneri : null

  // Kullanıcı rengi kendisi seçmediyse, kırpma değiştikçe baskın rengi yeniden bul
  useEffect(() => {
    if (img && !renkElle) setZeminRengi(kirpmaRengi(img, govdeKutusu(noktalar)))
  }, [img, noktalar, renkElle])

  const dosyaSecildi = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const dosya = e.target.files?.[0]
    e.target.value = '' // aynı dosya tekrar seçilebilsin
    if (!dosya) return
    if (!dosya.type.startsWith('image/')) return setHata('Lütfen bir görsel dosyası seçin.')
    try {
      setHata(null)
      setFoto(await dosyayiKucult(dosya))
      setNoktalar(VARSAYILAN_NOKTALAR)
      setRenkElle(false)
    } catch {
      setHata('Bu görsel açılamadı. Başka bir fotoğraf deneyin (JPEG veya PNG).')
    }
  }

  const kaydet = () => {
    if (!foto || tabloEngelli) return
    urunKaydet({ foto, noktalar, zeminRengi, arkaAyni, zeminTemizle, bedenler })
    git('/kiyafet')
  }

  return (
    <div className="duzen">
      <section className="sahne calisma" aria-label="Ürün fotoğrafı">
        {foto ? (
          <>
            <div className="foto-cerceve">
              <NoktaAraci src={foto} noktalar={noktalar} degisti={setNoktalar} />
            </div>
            <p style={{ margin: 0, maxWidth: 560, fontSize: 14, lineHeight: 1.5, color: 'var(--metin)' }}>
              Mavi noktaları tişörtün üstüne sürükleyin: yaka ortası, iki omuz dikişi, iki kol ucunun ortası ve eteğin
              iki köşesi. Sağ ve sol, tişörtü giyenin sağı ve soludur (fotoğrafta sağ omuz solda durur).
              <br />
              <button
                type="button"
                onClick={() => setNoktalar(VARSAYILAN_NOKTALAR)}
                style={{ border: 'none', background: 'none', color: 'var(--vurgu)', padding: 0, fontSize: 14 }}
              >
                Noktaları sıfırla
              </button>
            </p>
          </>
        ) : (
          <button
            type="button"
            onClick={() => dosyaGirdisi.current?.click()}
            style={{
              width: '100%',
              maxWidth: 560,
              aspectRatio: '4 / 3',
              border: '2px dashed var(--cam-cizgi)',
              borderRadius: 12,
              background: 'var(--cam)',
              color: 'var(--metin)',
              fontSize: 16,
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
            }}
          >
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 3 4 6l2 4 2-1v12h8V9l2 1 2-4-5-3c-.7 1.2-1.8 2-3 2s-2.3-.8-3-2z" />
            </svg>
            Ürün fotoğrafı yükleyin veya çekin
            <small style={{ color: 'var(--soluk)' }}>Düz zemine serilmiş, karşıdan çekilmiş tişört en iyi sonucu verir</small>
          </button>
        )}
      </section>

      <aside className="panel cam">
      <div className="panel-ic" style={{ minHeight: '100%' }}>
        <div className="panel-baslik">
          <h1>Ürün ekle</h1>
        </div>

        <input ref={dosyaGirdisi} type="file" accept="image/*" onChange={dosyaSecildi} hidden />
        <button type="button" className="dugme-ikincil" onClick={() => dosyaGirdisi.current?.click()}>
          {foto ? 'Başka fotoğraf seç' : 'Fotoğraf yükle / çek'}
        </button>
        {hata && (
          <p role="alert" style={{ margin: 0, color: 'var(--dar)', fontSize: 14 }}>
            {hata}
          </p>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span className="etiket">Tür</span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {TURLER.map((t) => (
              <span
                key={t.ad}
                aria-disabled={!t.hazir}
                style={{
                  borderRadius: 999,
                  padding: '5px 12px',
                  fontSize: 13,
                  border: `1px solid ${t.hazir ? 'var(--ters)' : 'var(--cizgi)'}`,
                  background: t.hazir ? 'var(--ters)' : 'transparent',
                  color: t.hazir ? 'var(--ters-yazi)' : 'var(--soluk)',
                  fontWeight: t.hazir ? 600 : 400,
                }}
              >
                {t.ad}
                {!t.hazir && ' · yakında'}
              </span>
            ))}
          </div>
          {gecerliOneri?.durum === 'hazir' && (
            <p className="tur-oneri" data-durum="uygun" role="status">
              Fotoğraftaki ürün <b>tişört</b> gibi görünüyor (%{gecerliOneri.yuzde}).
            </p>
          )}
          {gecerliOneri?.durum === 'baska' && (
            <p className="tur-oneri" data-durum="bol" role="status">
              Fotoğraftaki ürün <b>{gecerliOneri.ad.toLocaleLowerCase('tr')}</b> gibi görünüyor (%{gecerliOneri.yuzde}). Şimdilik yalnızca
              tişört deneyebilirsin; yine de devam edebilirsin.
            </p>
          )}
        </div>

        {foto && (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label htmlFor="zemin-rengi" style={{ fontSize: 14, color: 'var(--metin)' }}>
                Arka ve kolların rengi
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <input
                  id="zemin-rengi"
                  type="color"
                  value={zeminRengi}
                  onChange={(e) => {
                    setZeminRengi(e.target.value)
                    setRenkElle(true)
                  }}
                  style={{ width: 48, height: 40, border: '1px solid var(--cizgi)', borderRadius: 8, padding: 2, background: 'var(--kart)' }}
                />
                <small style={{ color: 'var(--soluk)', lineHeight: 1.4 }}>
                  {renkElle ? (
                    <button type="button" onClick={() => setRenkElle(false)} style={{ border: 'none', background: 'none', color: 'var(--vurgu-yumusak)', padding: 0, cursor: 'pointer', fontSize: 13 }}>
                      Fotoğraftan bul
                    </button>
                  ) : (
                    'Fotoğraftaki baskın renk'
                  )}
                </small>
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 14, color: 'var(--metin)', lineHeight: 1.4 }}>
              <input type="checkbox" checked={zeminTemizle} onChange={(e) => setZeminTemizle(e.target.checked)} style={{ marginTop: 3 }} />
              <span>
                Fotoğraf zeminini temizle
                <br />
                <small style={{ color: 'var(--soluk)' }}>Çerçeveye giren masa veya duvar kumaş rengine boyanır. Açık renkli çizgiler silinirse kapatın.</small>
              </span>
            </label>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 14, color: 'var(--metin)', lineHeight: 1.4 }}>
              <input type="checkbox" checked={arkaAyni} onChange={(e) => setArkaAyni(e.target.checked)} style={{ marginTop: 3 }} />
              <span>
                Arkası da aynı desende
                <br />
                <small style={{ color: 'var(--soluk)' }}>Çizgili, kareli gibi her yeri desenli kumaşlar için. Önde baskı varsa kapalı bırakın.</small>
              </span>
            </label>
          </>
        )}

        <BedenTablosuGirisi
          satirlar={tablo}
          degisti={setTablo}
          uyarilar={uyarilar}
          ornekYukle={() => setTablo(metneCevir(ORNEK_BEDENLER.tisort))}
        />

        {/* Kaydet düğmesi panelin altına yapışık: tablo uzasa da hep görünür */}
        <div className="panel-alt">
          <button
            type="button"
            className="dugme"
            disabled={!foto || tabloEngelli}
            onClick={kaydet}
          >
            {urun ? 'Kaydet ve avatarda dene' : 'Avatarda dene'}
          </button>
          {!foto && <small style={{ color: 'var(--soluk)', textAlign: 'center' }}>Önce ürün fotoğrafı ekleyin.</small>}
          {urun && (
            <button
              type="button"
              className="dugme-metin"
              style={{ color: 'var(--dar)', alignSelf: 'center', minHeight: 36 }}
              onClick={() => {
                urunKaydet(null)
                git('/kiyafet')
              }}
            >
              Ürünü kaldır
            </button>
          )}
        </div>
      </div>
      </aside>
    </div>
  )
}
