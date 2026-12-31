// Avatarın saç modeli ve rengi. Seçim her avatar (kadın / erkek) için ayrı, yalnızca bu tarayıcıda
// saklanır; ölçüleri ve kıyafeti etkilemez, hesaba yazılmaz.

import { useSyncExternalStore } from 'react'
import type { Model } from '../olcu/kalibrasyon'

/** Dosya adı: assets/models/sac_<model>_<stil>.glb (üreten: blender/scripts/sac_olustur.py) */
export const SAC_STILLERI = {
  kadin: { duz: 'Düz', kut: 'Küt', atkuyrugu: 'At kuyruğu', orgu: 'Örgü', kivircik: 'Kıvırcık' },
  erkek: { kisa: 'Kısa', kakullu: 'Kâküllü', yana: 'Yana taralı', geriye: 'Geriye taralı', kivircik: 'Kıvırcık' },
} as const satisfies Record<Model, Record<string, string>>

export const SAC_RENKLERI = [
  { ad: 'Siyah', renk: '#26211f' },
  { ad: 'Koyu kahve', renk: '#524236' },
  { ad: 'Kahve', renk: '#70503a' },
  { ad: 'Kumral', renk: '#9a7650' },
  { ad: 'Sarı', renk: '#cfab70' },
  { ad: 'Kızıl', renk: '#8c4024' },
  { ad: 'Gri', renk: '#a19e9a' },
] as const

/** Saç dokusu gridir ve en parlak tel 1 olsun diye bu sayıya bölünmüştür (betikteki EN_PARLAK) */
export const DOKU_PAYI = 1.45

export type SacSecimi = { stil: string; renk: string }
export type SacKaydi = Record<Model, SacSecimi>

export const VARSAYILAN_SAC: SacKaydi = {
  kadin: { stil: 'duz', renk: '#70503a' },
  erkek: { stil: 'kisa', renk: '#524236' },
}

const ANAHTAR = 'sanal-urun-deneme.sac.v1'

/** Kayıttan okunanı denetler: bilinmeyen stil ya da renk (ör. listeden kaldırılmış) varsayılana döner */
export function sacKaydiniCoz(metin: string | null): SacKaydi {
  let ham: Partial<Record<Model, Partial<SacSecimi>>> | null = null
  try {
    ham = JSON.parse(metin ?? 'null')
  } catch {
    // bozuk kayıt
  }
  const coz = (model: Model): SacSecimi => {
    const { stil, renk } = ham?.[model] ?? {}
    return {
      stil: stil && Object.hasOwn(SAC_STILLERI[model], stil) ? stil : VARSAYILAN_SAC[model].stil,
      renk: SAC_RENKLERI.find((r) => r.renk === renk)?.renk ?? VARSAYILAN_SAC[model].renk,
    }
  }
  return { kadin: coz('kadin'), erkek: coz('erkek') }
}

function oku(): SacKaydi {
  try {
    return sacKaydiniCoz(localStorage.getItem(ANAHTAR))
  } catch {
    return VARSAYILAN_SAC
  }
}

let kayit: SacKaydi | null = null
const dinleyenler = new Set<() => void>()
const anlik = () => (kayit ??= oku())
const dinle = (f: () => void) => {
  dinleyenler.add(f)
  return () => {
    dinleyenler.delete(f)
  }
}

export function sacSec(model: Model, degisen: Partial<SacSecimi>) {
  const eski = anlik()
  kayit = { ...eski, [model]: { ...eski[model], ...degisen } }
  try {
    localStorage.setItem(ANAHTAR, JSON.stringify(kayit))
  } catch {
    // Gizli sekme vb.: kaydedilemezse de seçim bu oturumda geçerli
  }
  dinleyenler.forEach((f) => f())
}

export function useSac(model: Model): SacSecimi {
  return useSyncExternalStore(dinle, anlik)[model]
}
