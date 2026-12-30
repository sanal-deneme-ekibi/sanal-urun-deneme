import { useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import type { ReactNode } from 'react'
import { gorunenTema, temaOku, temaUygula } from './tema'
import type { Tema } from './tema'
import HesapDugmesi from '../hesap/HesapDugmesi'
import { useHesap } from '../hesap/HesapBaglami'

// Simgeler: sade çizgi SVG (emoji kullanmıyoruz)
const ikon = (yol: ReactNode) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {yol}
  </svg>
)

const TISORT = <path d="M9 3 4 6l2 4 2-1v12h8V9l2 1 2-4-5-3c-.7 1.2-1.8 2-3 2s-2.3-.8-3-2z" />

const SEKMELER = [
  { yol: '/olculer', ad: 'Ölçülerim', simge: ikon(<><circle cx="12" cy="6" r="3" /><path d="M7 21v-6l-2-5h14l-2 5v6" /></>) },
  { yol: '/kiyafet', ad: 'Kıyafet', simge: ikon(TISORT) },
  { yol: '/aksesuar', ad: 'Aksesuar', simge: ikon(<><circle cx="12" cy="15" r="6" /><path d="M9.5 6.5 12 4l2.5 2.5L12 9z" /></>) },
  { yol: '/denemelerim', ad: 'Denemelerim', simge: ikon(<><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-8 8" /></>) },
  { yol: '/favori', ad: 'Favoriler', simge: ikon(<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />) },
]

const SONRAKI: Record<Tema, Tema> = { otomatik: 'koyu', koyu: 'acik', acik: 'otomatik' }
const TEMA_ADI: Record<Tema, string> = { otomatik: 'Tema: cihaza göre', koyu: 'Tema: koyu', acik: 'Tema: açık' }

function TemaDugmesi() {
  const [tema, setTema] = useState<Tema>(temaOku)
  const gorunen = gorunenTema(tema)
  const degistir = () => {
    const t = SONRAKI[tema]
    temaUygula(t)
    setTema(t)
  }
  return (
    <button type="button" className="ikon-dugme" onClick={degistir} aria-label={`${TEMA_ADI[tema]}. Değiştir`} title={TEMA_ADI[tema]}>
      {tema === 'otomatik' ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="12" cy="12" r="8" />
          <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
        </svg>
      ) : gorunen === 'koyu' ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      )}
    </button>
  )
}

function Marka() {
  return (
    <Link to="/tanitim" className="marka" title="Tanıtım sayfasına dön">
      {/* Logodaki gibi: G işareti harfin yerine geçer, devamı yazı ("iySee"); her temada keskin kalsın diye yazı resim değil */}
      <img src={`${import.meta.env.BASE_URL}giysee-isaret.png`} width="40" height="40" alt="" className="marka-isaret" />
      <span className="marka-yazi" aria-label="GiySee">
        <span aria-hidden="true">
          iy<span className="marka-see">See</span>
        </span>
      </span>
    </Link>
  )
}

// Geniş ekranda üstte cam şerit (marka · sekmeler · hesap · tema).
// Telefonda sekmeler altta yüzen çubuğa iner; marka (tanıtıma dönüş), hesap ve tema düğmesi üstte ince bir şeritte kalır.
// Giriş gerektiren sekmeler (giriş yapılmamışsa küçük kilitle gösterilir)
const GIRIS_GEREKLI = new Set(['/denemelerim'])
const KILIT = (
  <svg className="sekme-kilit" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-label="Giriş gerekli">
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
)

/**
 * Seçili sekmenin arkasındaki zemin bir sekmeden diğerine kayarak geçer.
 * Konumu seçili bağlantının ölçüsünden alınır; pencere ya da menü boyutu değişince yeniden ölçülür.
 */
function useKayanGosterge() {
  const kutu = useRef<HTMLDivElement>(null)
  const [stil, setStil] = useState<{ left: number; top: number; width: number; height: number } | null>(null)
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    const k = kutu.current
    if (!k) return
    const olc = () => {
      const a = k.querySelector<HTMLElement>('a.active')
      setStil(a ? { left: a.offsetLeft, top: a.offsetTop, width: a.offsetWidth, height: a.offsetHeight } : null)
    }
    olc()
    const g = new ResizeObserver(olc)
    g.observe(k)
    return () => g.disconnect()
  }, [pathname])
  return { kutu, stil }
}

export default function Menu() {
  const { hesapVar, kullanici } = useHesap()
  const kilitli = (yol: string) => hesapVar && !kullanici && GIRIS_GEREKLI.has(yol)
  const { kutu, stil } = useKayanGosterge()
  return (
    <>
      <header className="ust-serit">
        <Marka />
        <div className="serit-sag">
          <HesapDugmesi />
          <TemaDugmesi />
        </div>
      </header>
      <div className="menu-alan">
        <nav aria-label="Ana menü" className="menu cam">
          <Marka />
          <div className="sekmeler" ref={kutu}>
            <span
              className="sekme-gosterge"
              aria-hidden="true"
              style={stil ? { transform: `translate(${stil.left}px, ${stil.top}px)`, width: stil.width, height: stil.height } : { opacity: 0 }}
            />
            {SEKMELER.map((s) => (
              <NavLink key={s.yol} to={s.yol}>
                {s.simge}
                {s.ad}
                {kilitli(s.yol) && KILIT}
              </NavLink>
            ))}
          </div>
          <div className="serit-sag">
            <HesapDugmesi />
            <TemaDugmesi />
          </div>
        </nav>
      </div>
    </>
  )
}
