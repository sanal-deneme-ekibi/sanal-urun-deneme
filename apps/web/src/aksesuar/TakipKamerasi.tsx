import { useEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { Canvas } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { visionDosyalari } from './mediapipe'
import { kameraAc, kameraHatasi } from './kamera'
import type { KameraYonu } from './kamera'

export type TakipDurumu = 'yukleniyor' | 'kamera' | 'araniyor' | 'bulundu' | 'hata'

/** MediaPipe'ın Hand/Face Landmarker sınıflarının bizim kullandığımız ortak kısmı */
export type Takipci<S> = {
  detectForVideo(video: HTMLVideoElement, zaman: number): S
  close(): void
}

/**
 * Kamera + MediaPipe döngüsü + kameranın üstünde şeffaf 3B sahne. Yüzük ve gözlük bunu kullanır.
 *
 * - `olustur`: modeli yükler (FaceLandmarker / HandLandmarker)
 * - `isle`: her yeni video karesinin sonucu; bir şey bulunduysa true döner
 * - `children`: 3B sahnenin içeriği. Ortografik kamera, zoom 1: bir birim = bir ekran pikseli.
 */
export default function TakipKamerasi<S>({ yon, olustur, isle, durumDegisti, modelHatasi, children, videoRef }: {
  yon: KameraYonu
  olustur: (dosyalar: Awaited<ReturnType<typeof visionDosyalari>>) => Promise<Takipci<S>>
  isle: (sonuc: S) => boolean
  durumDegisti: (d: TakipDurumu, mesaj?: string) => void
  modelHatasi: string
  children: ReactNode
  videoRef: RefObject<HTMLVideoElement | null>
}) {
  // Üst bileşen her çizimde yeni fonksiyon verebilir; döngüyü yeniden başlatmamak için ref'te tutuyoruz
  const geri = useRef({ olustur, isle, durumDegisti, modelHatasi })
  geri.current = { olustur, isle, durumDegisti, modelHatasi }
  const [hazir, setHazir] = useState(false)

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
      takipci?.close()
      akis = undefined
      takipci = undefined
    }

    async function baslat() {
      bildir('yukleniyor')
      const dosyalar = await visionDosyalari()
      if (iptal) return
      takipci = await geri.current.olustur(dosyalar)
      if (iptal) return kapat()

      bildir('kamera')
      const video = videoRef.current
      if (!video) return kapat()
      akis = await kameraAc(video, yon)
      if (iptal) return kapat()
      setHazir(true)
      bildir('araniyor')

      let sonZaman = -1
      const dongu = () => {
        if (iptal || !takipci) return
        // Aynı video karesini iki kez işleme
        if (video.currentTime !== sonZaman) {
          sonZaman = video.currentTime
          const bulundu = geri.current.isle(takipci.detectForVideo(video, performance.now()))
          bildir(bulundu ? 'bulundu' : 'araniyor')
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
  }, [yon, videoRef])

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
      </Canvas>
    </div>
  )
}
