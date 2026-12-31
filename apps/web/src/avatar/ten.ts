// Avatarın ten rengi: 0 (en açık) – 100 (en koyu). Kadın ve erkek için ayrı, yalnızca bu tarayıcıda
// saklanır. Avatarın dokusu değişmez; ton, çizim sırasında verilir (Avatar.tsx).

import type { Model } from '../olcu/kalibrasyon'
import { tercihDeposu } from './tercih'

type Rgb = readonly [number, number, number]

/** Avatar dokusundaki düz ten rengi (blender/scripts/ic_camasir.py içindeki TEN) */
export const DOKU_TENI: Rgb = [231, 207, 192]

/** Eşit aralıklı duraklar (sRGB 0–255); aradaki tonlar karışımla bulunur */
export const TEN_DURAKLARI: readonly Rgb[] = [
  [244, 226, 216],
  DOKU_TENI,
  [214, 177, 151],
  [180, 136, 107],
  [136, 95, 72],
  [91, 63, 50],
]

/** Dokunun kendi rengi: kaydırıcıya dokunulmadıysa avatar eskisi gibi görünür */
export const VARSAYILAN_TON = 20

export function tenRengi(ton: number): string {
  const x = (Math.min(100, Math.max(0, ton)) / 100) * (TEN_DURAKLARI.length - 1)
  const i = Math.min(Math.floor(x), TEN_DURAKLARI.length - 2)
  const [a, b] = [TEN_DURAKLARI[i], TEN_DURAKLARI[i + 1]]
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * (x - i))).join(', ')})`
}

export function tenKaydiniCoz(metin: string | null): Record<Model, number> {
  let ham: Partial<Record<Model, unknown>> | null = null
  try {
    ham = JSON.parse(metin ?? 'null')
  } catch {
    // bozuk kayıt
  }
  const coz = (v: unknown) => (typeof v === 'number' && v >= 0 && v <= 100 ? v : VARSAYILAN_TON)
  return { kadin: coz(ham?.kadin), erkek: coz(ham?.erkek) }
}

const depo = tercihDeposu('sanal-urun-deneme.ten.v1', tenKaydiniCoz)

export const tenSec = (model: Model, ton: number) => depo.yaz({ ...depo.oku(), [model]: ton })
export const useTen = (model: Model): number => depo.useDeger()[model]
