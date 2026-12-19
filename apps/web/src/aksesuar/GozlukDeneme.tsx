import { useEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { FaceLandmarkerResult, NormalizedLandmark } from '@mediapipe/tasks-vision'
import { yuzTakipcisi } from './mediapipe'
import TakipKamerasi from './TakipKamerasi'
import type { FotoCek, TakipDurumu } from './TakipKamerasi'
import type { KameraYonu } from './kamera'
import { ekranaCevir } from './ekran'
import { BirEuro, BirEuroVektor, DonusYumusatici } from './yumusatma'
import { gozlukDurusu } from './yuz'

export type Cerceve = 'siyah' | 'kahve' | 'altin'
export const CERCEVELER: { ad: Cerceve; etiket: string; renk: string; metal: boolean }[] = [
  { ad: 'siyah', etiket: 'Siyah', renk: '#15161b', metal: false },
  { ad: 'kahve', etiket: 'Kahve', renk: '#6b4430', metal: false },
  { ad: 'altin', etiket: 'Altın tel', renk: '#d8b46a', metal: true },
]
export type Cam = 'seffaf' | 'gunes'
export const CAMLAR: { ad: Cam; etiket: string }[] = [
  { ad: 'seffaf', etiket: 'Numaralı' },
  { ad: 'gunes', etiket: 'Güneş' },
]

/** Köşeleri yuvarlatılmış dikdörtgen (ortası 0,0) */
function yuvarlakDikdortgen(w: number, h: number, r: number, yol: THREE.Path | THREE.Shape) {
  const x = -w / 2
  const y = -h / 2
  yol.moveTo(x + r, y)
  yol.lineTo(x + w - r, y)
  yol.quadraticCurveTo(x + w, y, x + w, y + r)
  yol.lineTo(x + w, y + h - r)
  yol.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  yol.lineTo(x + r, y + h)
  yol.quadraticCurveTo(x, y + h, x, y + h - r)
  yol.lineTo(x, y + r)
  yol.quadraticCurveTo(x, y, x + r, y)
  return yol
}

// Ölçüler çerçeve genişliği = 1 birim alınarak verildi; grup ölçeği gerçek boyuta getirir
const CAM_G = 0.4
const CAM_Y = 0.3
const CAM_X = 0.255

const X = new THREE.Vector3()
const Y = new THREE.Vector3()
const Z = new THREE.Vector3()
const M = new THREE.Matrix4()
const hedefYon = new THREE.Quaternion()
// Konum ve boyut piksel cinsinden. minKesim küçüldükçe daha sakin; beta büyüdükçe hızlı harekette daha az gecikme
const YER_AYARI = { minKesim: 1.2, beta: 0.008 }
// Dönüş: açısal hız (radyan/saniye) üzerinden
const DONUS_AYARI = { minKesim: 1.5, beta: 0.6 }
const hedefYer = new THREE.Vector3()

function Gozluk({ yuz, video, ayna, cerceve, cam }: {
  yuz: React.RefObject<{ noktalar: NormalizedLandmark[] | null }>
  video: React.RefObject<HTMLVideoElement | null>
  ayna: boolean
  cerceve: Cerceve
  cam: Cam
}) {
  const grup = useRef<THREE.Group>(null)
  // Hıza göre yumuşatma: dururken sakin, hızlı harekette gecikmesiz (bkz. yumusatma.ts)
  const filtre = useMemo(
    () => ({
      yer: new BirEuroVektor(3, YER_AYARI),
      boy: new BirEuro(YER_AYARI),
      donus: new DonusYumusatici(DONUS_AYARI),
    }),
    [],
  )
  const { size } = useThree()
  const c = CERCEVELER.find((k) => k.ad === cerceve)!
  const kalinlik = c.metal ? 0.016 : 0.034

  const { kasa, camSekli } = useMemo(() => {
    const dis = yuvarlakDikdortgen(CAM_G + kalinlik * 2, CAM_Y + kalinlik * 2, 0.11, new THREE.Shape()) as THREE.Shape
    dis.holes.push(yuvarlakDikdortgen(CAM_G, CAM_Y, 0.1, new THREE.Path()) as THREE.Path)
    const kasa = new THREE.ExtrudeGeometry(dis, { depth: c.metal ? 0.016 : 0.03, bevelEnabled: false, curveSegments: 10 })
    const camSekli = new THREE.ShapeGeometry(yuvarlakDikdortgen(CAM_G, CAM_Y, 0.1, new THREE.Shape()) as THREE.Shape, 10)
    return { kasa, camSekli }
  }, [kalinlik, c.metal])
  useEffect(() => () => { kasa.dispose(); camSekli.dispose() }, [kasa, camSekli])

  // Baş: görünmez ama derinliğe yazan elips. Baş dönünce uzaktaki sap başın arkasında kalır.
  const basMalzeme = useMemo(() => new THREE.MeshBasicMaterial({ colorWrite: false }), [])

  useFrame((durum) => {
    const g = grup.current
    const v = video.current
    const n = yuz.current?.noktalar
    if (!g) return
    if (!n || !v || !v.videoWidth) {
      g.visible = false
      // Bir dahaki görünüşte eski yerden kaymasın, doğrudan yerine otursun
      filtre.yer.sifirla()
      filtre.boy.sifirla()
      filtre.donus.sifirla()
      return
    }
    const p = n.map((k) => ekranaCevir(k, { w: v.videoWidth, h: v.videoHeight }, { w: size.width, h: size.height }, ayna))
    const d = gozlukDurusu(p)
    X.set(...d.sag)
    Y.set(...d.yukari)
    Z.set(...d.ileri)
    M.makeBasis(X, Y, Z)
    hedefYon.setFromRotationMatrix(M)
    hedefYer.set(...d.merkez)

    // İlk görüldüğünde filtreler doğrudan yerine koyar, sonra hıza göre yumuşatır
    const zaman = durum.clock.elapsedTime
    const [x, y, z] = filtre.yer.filtrele(d.merkez, zaman)
    g.position.set(x, y, z)
    g.quaternion.slerp(hedefYon, filtre.donus.katsayi(g.quaternion.angleTo(hedefYon), zaman))
    g.scale.setScalar(filtre.boy.filtrele(d.genislikPx, zaman))
    g.visible = true
  })

  const kasaMalzeme = (
    <meshStandardMaterial color={c.renk} metalness={c.metal ? 1 : 0.05} roughness={c.metal ? 0.25 : 0.35} />
  )
  return (
    <group ref={grup} visible={false}>
      <mesh material={basMalzeme} renderOrder={-1} position={[0, 0.05, -0.62]} scale={[0.46, 0.72, 0.6]}>
        <sphereGeometry args={[1, 32, 24]} />
      </mesh>

      {[-1, 1].map((s) => (
        <group key={s} position={[s * CAM_X, -0.03, 0]}>
          <mesh geometry={kasa}>{kasaMalzeme}</mesh>
          <mesh geometry={camSekli} position={[0, 0, 0.012]}>
            <meshPhysicalMaterial
              color={cam === 'gunes' ? '#1c222b' : '#e6eeff'}
              transparent
              opacity={cam === 'gunes' ? 0.72 : 0.12}
              roughness={0.05}
              metalness={0}
              depthWrite={false}
            />
          </mesh>
          {/* Sap: menteşeden kulağa doğru geriye */}
          <mesh position={[s * (CAM_G / 2 + kalinlik), 0.08, -0.4]}>
            <boxGeometry args={[c.metal ? 0.012 : 0.022, c.metal ? 0.012 : 0.03, 0.8]} />
            {kasaMalzeme}
          </mesh>
        </group>
      ))}
      {/* Köprü */}
      <mesh position={[0, 0.05, 0.015]}>
        <boxGeometry args={[CAM_X * 2 - CAM_G, c.metal ? 0.014 : 0.03, c.metal ? 0.014 : 0.03]} />
        {kasaMalzeme}
      </mesh>
    </group>
  )
}

export default function GozlukDeneme({ fotoRef, yon, cerceve, cam, durumDegisti }: {
  yon: KameraYonu
  cerceve: Cerceve
  cam: Cam
  durumDegisti: (d: TakipDurumu, mesaj?: string) => void
  fotoRef?: RefObject<FotoCek | null>
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const yuz = useRef<{ noktalar: NormalizedLandmark[] | null }>({ noktalar: null })

  useEffect(() => {
    const y = yuz.current
    return () => {
      y.noktalar = null
    }
  }, [yon])

  const isle = (sonuc: FaceLandmarkerResult) => {
    const n = sonuc.faceLandmarks?.[0]
    yuz.current.noktalar = n ?? null
    return !!n
  }

  return (
    <TakipKamerasi
      yon={yon}
      videoRef={videoRef}
      fotoRef={fotoRef}
      olustur={yuzTakipcisi}
      isle={isle}
      durumDegisti={durumDegisti}
      modelHatasi="Yüz takip modeli indirilemedi. İnternet bağlantını kontrol edip sayfayı yenile."
    >
      <Gozluk yuz={yuz} video={videoRef} ayna={yon === 'on'} cerceve={cerceve} cam={cam} />
    </TakipKamerasi>
  )
}
