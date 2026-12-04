// Yüz noktalarından gözlüğün ekrandaki yeri, yönü ve boyutu.
//
// MediaPipe Face Landmarker yüzde 478 nokta verir. Gözlük için kullandıklarımız:
//   168 = iki göz arası, burun kökü   ·   6 = burun sırtı, biraz aşağısı
//   33 / 263 = gözlerin dış köşeleri  ·   127 / 356 = şakaklar (kulak önü)
//   10 = alnın üstü                   ·   152 = çene ucu
// Gözlüğün köprüsü burun köküne oturur; genişlik şakaktan şakağa uzaklıktan gelir.

import { birim, boy, capraz, dikBilesen, fark, topla } from './ekran'
import type { V3 } from './ekran'

export const YUZ_NOKTALARI = {
  burunKoku: 168,
  burunSirti: 6,
  gozDisSag: 33,
  gozDisSol: 263,
  sakakSag: 127,
  sakakSol: 356,
  alin: 10,
  cene: 152,
} as const

/** Köprünün burun kökünden burun sırtına doğru ne kadar aşağıda durduğu (0 = kök, 1 = sırt) */
export const KOPRU_YERI = 0.3
/** Çerçeve genişliği / şakaklar arası uzaklık */
export const CERCEVE_ORANI = 0.98

export type GozlukDurusu = {
  /** Köprünün ortası (ekran pikseli) */
  merkez: V3
  /** Yüzün sağa yönü (ekranda soldan sağa) */
  sag: V3
  /** Yüzün yukarı yönü */
  yukari: V3
  /** Yüzün baktığı yön: kameraya doğru */
  ileri: V3
  /** Çerçeve genişliği (ekran pikseli) */
  genislikPx: number
}

/** 478 yüz noktasından gözlüğün duruşu. Noktalar ekran pikseline çevrilmiş olmalı. */
export function gozlukDurusu(p: V3[]): GozlukDurusu {
  const N = YUZ_NOKTALARI
  // Sağ yönü göz köşelerinden: ekranda her zaman soldan sağa baksın (ön kamera aynası fark etmesin)
  let sag = birim(fark(p[N.gozDisSol], p[N.gozDisSag]))
  if (sag[0] < 0) sag = [-sag[0], -sag[1], -sag[2]]
  // Yukarı: çeneden alına, sağ yönüne dik
  let yukari = birim(dikBilesen(fark(p[N.alin], p[N.cene]), sag))
  if (yukari[1] < 0 && Math.abs(yukari[1]) > Math.abs(yukari[2])) yukari = [-yukari[0], -yukari[1], -yukari[2]]
  const ileri = birim(capraz(sag, yukari))

  const merkez = topla(p[N.burunKoku], fark(p[N.burunSirti], p[N.burunKoku]), KOPRU_YERI)
  const genislikPx = boy(fark(p[N.sakakSol], p[N.sakakSag])) * CERCEVE_ORANI
  return { merkez, sag, yukari, ileri, genislikPx }
}
