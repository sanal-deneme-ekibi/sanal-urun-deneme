import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { HandLandmarker } from '@mediapipe/tasks-vision'
import type { HandLandmarkerResult } from '@mediapipe/tasks-vision'
import { adresSec, EL_MODELI } from './mediapipe'
import TakipKamerasi from './TakipKamerasi'
import type { TakipDurumu } from './TakipKamerasi'
import type { KameraYonu } from './kamera'
import { ekranaCevir, parmakGenisligiMm, yuzukDurusu } from './el'
import type { ElNoktasi } from './el'

export type Maden = 'altin' | 'gumus' | 'rose'
export const MADENLER: { ad: Maden; etiket: string; renk: string }[] = [
  { ad: 'altin', etiket: 'Altın', renk: '#e8b84a' },
  { ad: 'gumus', etiket: 'Gümüş', renk: '#d9dde4' },
  { ad: 'rose', etiket: 'Rose', renk: '#e7a58c' },
]

export type ElDurumu = TakipDurumu

/** Algılama döngüsü ile 3B sahne arasındaki ortak veri. State yerine ref: her karede React yeniden çizmesin. */
type SonEl = { noktalar: ElNoktasi[] | null }

// ---------- 3B yüzük ----------

const X = new THREE.Vector3()
const Y = new THREE.Vector3()
const Z = new THREE.Vector3()
const M = new THREE.Matrix4()
const hedefYon = new THREE.Quaternion()
const hedefYer = new THREE.Vector3()

function Yuzuk({ el, video, ayna, maden, tasli }: {
  el: React.RefObject<SonEl>
  video: React.RefObject<HTMLVideoElement | null>
  ayna: boolean
  maden: Maden
  tasli: boolean
}) {
  const grup = useRef<THREE.Group>(null)
  const boyut = useRef(0)
  const { size } = useThree()
  const renk = MADENLER.find((m) => m.ad === maden)!.renk

  // Parmak: görünmez ama derinliğe yazan silindir. Yüzüğün parmağın arkasında kalan yarısını gizler.
  const parmakMalzeme = useMemo(() => new THREE.MeshBasicMaterial({ colorWrite: false }), [])

  useFrame(() => {
    const g = grup.current
    const v = video.current
    const n = el.current?.noktalar
    if (!g) return
    if (!n || !v || !v.videoWidth) {
      g.visible = false
      return
    }
    const p = n.map((k) => ekranaCevir(k, { w: v.videoWidth, h: v.videoHeight }, { w: size.width, h: size.height }, ayna))
    const d = yuzukDurusu(p)

    // Eksenler: yüzüğün deliği (yerel Z) parmak boyunca, taş (yerel Y) elin üstüne
    Z.set(...d.eksen)
    Y.set(...d.ust)
    X.crossVectors(Y, Z).normalize()
    M.makeBasis(X, Y, Z)
    hedefYon.setFromRotationMatrix(M)
    hedefYer.set(...d.merkez)

    // İlk görüldüğünde doğrudan yerine koy, sonra yumuşat (titremeyi azaltır)
    const yumusatma = g.visible ? 0.45 : 1
    g.position.lerp(hedefYer, yumusatma)
    g.quaternion.slerp(hedefYon, yumusatma)
    boyut.current += (d.genislikPx - boyut.current) * (g.visible ? 0.3 : 1)
    g.scale.setScalar(boyut.current)
    g.visible = true
  })

  // Ölçüler parmak genişliği = 1 birim alınarak verildi; grup ölçeği gerçek boyuta getirir
  const ic = 0.53
  const kalinlik = 0.09
  return (
    <group ref={grup} visible={false}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={parmakMalzeme} renderOrder={-1}>
        <cylinderGeometry args={[0.5, 0.5, 4, 24, 1, true]} />
      </mesh>
      <mesh>
        <torusGeometry args={[ic + kalinlik, kalinlik, 24, 72]} />
        <meshStandardMaterial color={renk} metalness={1} roughness={0.22} />
      </mesh>
      {tasli && (
        <group position={[0, ic + kalinlik * 2, 0]}>
          <mesh position={[0, 0.06, 0]} scale={[0.17, 0.2, 0.17]}>
            <octahedronGeometry args={[1, 0]} />
            <meshPhysicalMaterial color="#ffffff" roughness={0} metalness={0} transmission={0.6} thickness={0.5} ior={2.4} />
          </mesh>
          <mesh rotation={[0, 0, 0]}>
            <cylinderGeometry args={[0.13, 0.09, 0.08, 6]} />
            <meshStandardMaterial color={renk} metalness={1} roughness={0.25} />
          </mesh>
        </group>
      )}
    </group>
  )
}

// ---------- Sayfa parçası ----------

export default function YuzukDeneme({ yon, maden, tasli, durumDegisti, olcuDegisti }: {
  yon: KameraYonu
  maden: Maden
  tasli: boolean
  durumDegisti: (d: ElDurumu, mesaj?: string) => void
  olcuDegisti: (mm: number | null) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const el = useRef<SonEl>({ noktalar: null })
  const olcu = useRef({ mm: 0, zaman: 0 })
  const olcuBildir = useRef(olcuDegisti)
  olcuBildir.current = olcuDegisti

  // Kamera değişince ya da sayfadan çıkınca eski el ve ölçü silinsin
  useEffect(() => {
    const e = el.current
    const o = olcu.current
    return () => {
      e.noktalar = null
      o.mm = 0
      olcuBildir.current(null)
    }
  }, [yon])

  const isle = (sonuc: HandLandmarkerResult) => {
    const n = sonuc.landmarks?.[0]
    el.current.noktalar = n ?? null
    if (!n) return false
    const dunya = sonuc.worldLandmarks?.[0]
    const o = olcu.current
    if (dunya) {
      const yeni = parmakGenisligiMm(dunya)
      o.mm = o.mm ? o.mm + (yeni - o.mm) * 0.1 : yeni
    }
    // Ölçüyü saniyede iki kez göster, her karede değil
    const simdi = performance.now()
    if (simdi - o.zaman > 500) {
      o.zaman = simdi
      olcuBildir.current(Math.round(o.mm * 2) / 2)
    }
    return true
  }

  return (
    <TakipKamerasi
      yon={yon}
      videoRef={videoRef}
      olustur={(dosyalar) =>
        adresSec(EL_MODELI).then((adres) =>
          HandLandmarker.createFromOptions(dosyalar, {
            baseOptions: { modelAssetPath: adres, delegate: 'GPU' },
            runningMode: 'VIDEO',
            numHands: 1,
            minHandDetectionConfidence: 0.6,
            minTrackingConfidence: 0.5,
          }),
        )
      }
      isle={isle}
      durumDegisti={durumDegisti}
      modelHatasi="El takip modeli indirilemedi. İnternet bağlantını kontrol edip sayfayı yenile."
    >
      <Yuzuk el={el} video={videoRef} ayna={yon === 'on'} maden={maden} tasli={tasli} />
    </TakipKamerasi>
  )
}
