import { Suspense, useEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { agirliklariUygula, meshBul } from './agirlik'
import { AVATAR_URL, DRACO_YOLU, SAC_URL, TISORT_URL } from './modeller'
import { DOKU_PAYI, VARSAYILAN_SAC, useSac } from './sac'
import { DOKU_TENI, tenRengi, useTen } from './ten'
import { acikKenarlar, omuzKutusu, omuzuIsaretle, ortuluKoseler } from '../kiyafet/ortu'
import type { Agirliklar, Model } from '../olcu/kalibrasyon'

// Kıyafetin altında kalan tenin içeri çekilme miktarı (metre). Yalnızca görüntü.
const ICERI_CEKME_M = 0.025

type Props = {
  model: Model
  agirliklar: Agirliklar
  /** Üstüne tişört giydirilecekse true: tişörtün örttüğü ten biraz içeri çekilir, kumaştan taşmaz */
  kiyafetAltinda?: boolean
  /** Kol ile gövde arasındaki aralıktan görünen ten bu renge boyanır (kumaşın zemin rengi) */
  kumasRengi?: string
}

type Ek = { ortu: { value: number }; renk: { value: THREE.Color }; ten: { value: THREE.Color } }

const DOKU_TENI_RENGI = new THREE.Color(`rgb(${DOKU_TENI.join(', ')})`)

// Cilt malzemesine bir kez eklenen ek: aOrtu = 1 köşe içeri çekilir, 2 içeri çekilir ve kumaş rengine
// boyanır. uOrtu 0 iken etkisizdir; Ölçülerim ekranı aynı (önbellekteki) avatarı kullandığı için
// orada 0'a çekilir.
// uTen: ten rengi. Dokuda yalnız ten ve koyu gri çamaşır var; ten ne kadar baskınsa renk o kadar
// kaydırılır, çamaşır (kırmızısı lineer 0,042) olduğu gibi kalır.
function ortuEki(mesh: THREE.Mesh): Ek {
  const m = mesh.material as THREE.Material
  if (!m.userData.ek) {
    const ek: Ek = { ortu: { value: 0 }, renk: { value: new THREE.Color('#e8e8e8') }, ten: { value: DOKU_TENI_RENGI.clone() } }
    m.userData.ek = ek
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uOrtu = ek.ortu
      shader.uniforms.uKumas = ek.renk
      shader.uniforms.uTen = ek.ten
      shader.uniforms.uDokuTeni = { value: DOKU_TENI_RENGI }
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'attribute float aOrtu;\nuniform float uOrtu;\nvarying float vOrtu;\nvoid main() {\nvOrtu = aOrtu;')
        .replace('#include <skinning_vertex>', '#include <skinning_vertex>\ntransformed -= normalize(objectNormal) * min(aOrtu, 1.0) * uOrtu;')
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform float uOrtu;\nuniform vec3 uKumas;\nuniform vec3 uTen;\nuniform vec3 uDokuTeni;\nvarying float vOrtu;\nvoid main() {')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb += (uTen - uDokuTeni) * clamp((diffuseColor.r - 0.042) / (uDokuTeni.r - 0.042), 0.0, 1.0);\nif (uOrtu > 0.0 && vOrtu > 1.5) diffuseColor.rgb = uKumas;')
    }
    // Malzeme ilk çizimde derlenmiş olabilir; farklı anahtar vermezsek three eski programı yeniden kullanır
    m.customProgramCacheKey = () => 'avatar-ortu-ten'
    m.needsUpdate = true
  }
  return m.userData.ek as Ek
}

// Tişört şablonunu yükleyip avatarın hangi köşelerini örttüğünü bir kez hesaplar (köşe özniteliği aOrtu)
function OrtuMaskesi({ model, mesh }: { model: Model; mesh: THREE.Mesh }) {
  const { scene } = useGLTF(TISORT_URL[model], DRACO_YOLU)
  useEffect(() => {
    const g = mesh.geometry
    const kiyafet = meshBul(scene, 'Garment')
    if (g.getAttribute('aOrtu') || !kiyafet || !g.attributes.normal) return
    const k = kiyafet.geometry
    const ap = g.attributes.position.array
    const kp = k.attributes.position.array
    const ortu = ortuluKoseler(ap, g.attributes.normal.array, kp, k.index?.array ?? null)
    const kutu = k.index ? omuzKutusu(acikKenarlar(kp, k.index.array)) : null
    if (kutu) omuzuIsaretle(ortu, ap, kutu)
    g.setAttribute('aOrtu', new THREE.BufferAttribute(ortu, 1))
  }, [mesh, scene])
  return null
}

const sacUrl = (model: Model, stil: string) => (SAC_URL[model] as Record<string, string>)[stil]

// Gri saç dokusunun ortalaması, malzeme rengiyle çarpılınca tam seçilen renge gelsin
const DOKU_ORTALAMASI = new THREE.Color().setRGB(1 / DOKU_PAYI, 1 / DOKU_PAYI, 1 / DOKU_PAYI, THREE.SRGBColorSpace).r

// Saç (assets/models/sac_<model>_<stil>.glb, mesh adı Hair). Avatarla aynı key'leri taşır; aynı
// ağırlıklarla kafayı izler. Modeli ve rengi kullanıcı seçer (sac.ts).
function Sac({ model, agirliklar }: { model: Model; agirliklar: Agirliklar }) {
  const { stil, renk } = useSac(model)
  const { scene } = useGLTF(sacUrl(model, stil), DRACO_YOLU)
  const mesh = useMemo(() => meshBul(scene, 'Hair'), [scene])
  useEffect(() => {
    if (mesh) agirliklariUygula(mesh, agirliklar)
  }, [mesh, agirliklar])
  useEffect(() => {
    const m = mesh?.material as THREE.MeshStandardMaterial | undefined
    m?.color.set(renk).multiplyScalar(1 / DOKU_ORTALAMASI)
  }, [mesh, renk])
  return <primitive object={scene} />
}

// Tuğçe'nin avatarları (assets/models/avatar_<model>.glb)
export default function Avatar({ model, agirliklar, kiyafetAltinda = false, kumasRengi = '#e8e8e8' }: Props) {
  const { scene } = useGLTF(AVATAR_URL[model], DRACO_YOLU)
  const mesh = useMemo(() => meshBul(scene, 'Avatar'), [scene])
  const ton = useTen(model)

  useEffect(() => {
    if (mesh) agirliklariUygula(mesh, agirliklar)
  }, [mesh, agirliklar])

  useEffect(() => {
    if (!mesh) return
    const ek = ortuEki(mesh)
    ek.ortu.value = kiyafetAltinda ? ICERI_CEKME_M : 0
    return () => {
      ek.ortu.value = 0
    }
  }, [mesh, kiyafetAltinda])

  useEffect(() => {
    if (mesh) ortuEki(mesh).renk.value.set(kumasRengi)
  }, [mesh, kumasRengi])

  useEffect(() => {
    if (mesh) ortuEki(mesh).ten.value.set(tenRengi(ton))
  }, [mesh, ton])

  return (
    <>
      <primitive object={scene} />
      {/* Kendi Suspense'i: yeni saç inerken avatar ekrandan kaybolmasın */}
      <Suspense fallback={null}>
        <Sac model={model} agirliklar={agirliklar} />
      </Suspense>
      {kiyafetAltinda && mesh && <OrtuMaskesi model={model} mesh={mesh} />}
    </>
  )
}

useGLTF.preload(AVATAR_URL.kadin, DRACO_YOLU)
useGLTF.preload(sacUrl('kadin', VARSAYILAN_SAC.kadin.stil), DRACO_YOLU)
