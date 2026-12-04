// Kamera görüntüsündeki noktaları ekran pikseline çevirme ve küçük vektör yardımcıları.
// Yüzük (el) ve gözlük (yüz) aynı hesabı kullanır.
//
// Ekran pikseli: orta nokta 0,0; x sağa, y yukarı, z kameraya doğru (three.js ile aynı).

export type Nokta = { x: number; y: number; z: number }
export type V3 = [number, number, number]

/**
 * Video ekranda `object-fit: cover` ile gösterildiğinde, videonun 0–1 koordinatını ekran pikseline
 * çevirir (orta nokta 0,0; y yukarı). `ayna`: ön kamerada görüntü aynalanır, x de aynalanmalı.
 */
export function ekranaCevir(
  n: Nokta,
  video: { w: number; h: number },
  kutu: { w: number; h: number },
  ayna: boolean,
): V3 {
  const olcek = Math.max(kutu.w / video.w, kutu.h / video.h)
  const gw = video.w * olcek
  const gh = video.h * olcek
  const x = (ayna ? 1 - n.x : n.x) * gw - gw / 2
  const y = gh / 2 - n.y * gh
  // z, x ile aynı ölçekte ve kameraya yaklaştıkça küçülür
  const z = -n.z * gw
  return [x, y, z]
}

export const fark = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const topla = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const nokta = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const capraz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const boy = (a: V3) => Math.hypot(a[0], a[1], a[2])
export const birim = (a: V3): V3 => {
  const l = boy(a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
export const duzlemde = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1])
/** a'nın b'ye dik bileşeni (b birim olmalı) */
export const dikBilesen = (a: V3, b: V3): V3 => topla(a, b, -nokta(a, b))
