import { useEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { kameraAc, kameraHatasi } from './kamera'
import type { KameraYonu } from './kamera'
import { kapakKirpimi } from '../bilesenler/foto'
import { FpsOlcer, fpsGosterilsinMi } from './fps'

export type TakipDurumu = 'yukleniyor' | 'kamera' | 'araniyor' | 'bulundu' | 'hata'

/** MediaPipe'ın Hand/Face Landmarker sınıflarının bizim kullandığımız ortak kısmı */
/** Kamera görüntüsü + üstündeki aksesuar, ekranda görünen haliyle tek JPEG */
export type FotoCek = () => Promise<Blob | null>

export type Takipci<S> = {
  detectForVideo(video: HTMLVideoElement, zaman: number): S
  close(): void
}

/**
 * Kamera + MediaPipe döngüsü + kameranın üstünde şeffaf 3B sahne. Yüzük ve gözlük bunu kullanır.
 *
 * - `olustur`: modeli verir (FaceLandmarker / HandLandmarker). Model paylaşılır ve sayfa açıkken
 *   bellekte kalır; burada kapatılmaz, yalnızca kamera kapatılır.
 * - `isle`: her yeni video karesinin sonucu; bir şey bulunduysa true döner
 * - `children`: 3B sahnenin içeriği. Ortografik kamera, zoom 1: bir birim = bir ekran pikseli.
 * - `fotoRef`: verilirse fotoğraf çeken fonksiyon buraya konur (kamera açık değilse null)
 */
export default function TakipKamerasi<S>({ yon, olustur, isle, durumDegisti, modelHatasi, children, videoRef, fotoRef }: {
  yon: KameraYonu
  olustur: () => Promise<Takipci<S>>
  isle: (sonuc: S) => boolean
  durumDegisti: (d: TakipDurumu, mesaj?: string) => void
  modelHatasi: string
  children: ReactNode
  videoRef: RefObject<HTMLVideoElement | null>
  fotoRef?: RefObject<FotoCek | null>
}) {
  // Üst bileşen her çizimde yeni fonksiyon verebilir; döngüyü yeniden başlatmamak için ref'te tutuyoruz
  const geri = useRef({ olustur, isle, durumDegisti, modelHatasi })
  geri.current = { olustur, isle, durumDegisti, modelHatasi }
  const [hazir, setHazir] = useState(false)
  // ?fps ile açılırsa köşede takip hızı görünür (rapordaki ölçüm için)
  const [fpsAcik] = useState(() => fpsGosterilsinMi(location.search))
  const [olcum, setOlcum] = useState<{ fps: number; ms: number } | null>(null)

  useEffect(() => {
    let takipci: Takipci<S> | undefined
    let akis: MediaStream | undefined
    let kare = 0
    let iptal = false
    let sonDurum: TakipDurumu | null = null

    const bildir = (d: TakipDurumu, mesaj?: string) => {
      if (d === sonDurum && !mesaj) return
      sonDurum = d
      geri.current.durumDegisti(d, mesaj)
    }

    const kapat = () => {
      cancelAnimationFrame(kare)
      akis?.getTracks().forEach((t) => t.stop())
      akis = undefined
      takipci = undefined
    }

    async function baslat() {
      bildir('yukleniyor')
      takipci = await geri.current.olustur()
      if (iptal) return kapat()

      bildir('kamera')
      const video = videoRef.current
      if (!video) return kapat()
      akis = await kameraAc(video, yon)
      if (iptal) return kapat()
      setHazir(true)
      bildir('araniyor')

      let sonZaman = -1
      const olcer = fpsAcik ? new FpsOlcer() : null
      let sonGosterim = 0
      const dongu = () => {
        if (iptal || !takipci) return
        // Aynı video karesini iki kez işleme
        if (video.currentTime !== sonZaman) {
          sonZaman = video.currentTime
          const t0 = performance.now()
          const bulundu = geri.current.isle(takipci.detectForVideo(video, t0))
          bildir(bulundu ? 'bulundu' : 'araniyor')
          if (olcer) {
            const t1 = performance.now()
            olcer.ekle(t1, t1 - t0)
            // Ekrana saniyede iki kez yaz; her karede yazmak ölçümü bozar
            if (t1 - sonGosterim > 500) {
              sonGosterim = t1
              setOlcum(olcer.sonuc())
            }
          }
        }
        kare = requestAnimationFrame(dongu)
      }
      dongu()
    }

    baslat().catch((h) => {
      if (iptal) return
      // Model aşamasında düştüyse sorun kamera değil, indirme
      bildir('hata', sonDurum === 'yukleniyor' ? geri.current.modelHatasi : kameraHatasi(h))
    })

    return () => {
      iptal = true
      setHazir(false)
      kapat()
    }
  }, [yon, videoRef, fpsAcik])

  return (
    <div className="kamera-alan">
      <video
        ref={videoRef}
        playsInline
        muted
        style={{ transform: yon === 'on' ? 'scaleX(-1)' : undefined, opacity: hazir ? 1 : 0 }}
      />
      <Canvas orthographic camera={{ position: [0, 0, 2000], zoom: 1, near: 1, far: 6000 }} gl={{ alpha: true }}>
        <ambientLight intensity={0.4} />
        <directionalLight position={[300, 600, 900]} intensity={1.6} />
        <Environment resolution={64}>
          <Lightformer intensity={3} position={[0, 2, 3]} scale={[6, 2, 1]} />
          <Lightformer intensity={1.5} position={[-3, 0, 2]} scale={[2, 4, 1]} color="#ffe9c8" />
          <Lightformer intensity={1} position={[3, -1, 2]} scale={[2, 4, 1]} color="#c8d4ff" />
        </Environment>
        {children}
        {fotoRef && hazir && <FotoYakalayici fotoRef={fotoRef} videoRef={videoRef} ayna={yon === 'on'} />}
      </Canvas>
      {fpsAcik && olcum && (
        <div className="fps-sayaci" aria-hidden="true">
          {olcum.fps} FPS · {olcum.ms} ms/kare
        </div>
      )}
    </div>
  )
}

/**
 * Sahnenin içinde durur ve `fotoRef`'e fotoğraf çeken fonksiyonu koyar.
 * Önce video karesi (ekrandaki gibi kırpılmış ve aynalanmış), üstüne 3B sahne çizilir.
 * Sahne çekimden hemen önce yeniden çizildiği için WebGL tamponunu korumaya gerek yok.
 */
function FotoYakalayici({ fotoRef, videoRef, ayna }: {
  fotoRef: RefObject<FotoCek | null>
  videoRef: RefObject<HTMLVideoElement | null>
  ayna: boolean
}) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)

  useEffect(() => {
    const ref = fotoRef as { current: FotoCek | null }
    ref.current = async () => {
      const video = videoRef.current
      const sahne = gl.domElement
      const w = sahne.width
      const h = sahne.height
      if (!video || !video.videoWidth || !w || !h) return null

      const tuval = document.createElement('canvas')
      tuval.width = w
      tuval.height = h
      const c = tuval.getContext('2d')
      if (!c) return null

      const k = kapakKirpimi({ w: video.videoWidth, h: video.videoHeight }, { w, h })
      c.save()
      if (ayna) {
        c.translate(w, 0)
        c.scale(-1, 1)
      }
      c.drawImage(video, k.sx, k.sy, k.sw, k.sh, 0, 0, w, h)
      c.restore()

      gl.render(scene, camera)
      c.drawImage(sahne, 0, 0, w, h)

      return new Promise<Blob | null>((cozum) => tuval.toBlob(cozum, 'image/jpeg', 0.92))
    }
    return () => {
      ref.current = null
    }
  }, [gl, scene, camera, fotoRef, videoRef, ayna])

  return null
}
