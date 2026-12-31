import { useSyncExternalStore } from 'react'

// Avatarın görünüm tercihleri (saç, ten) için küçük depo: değer tarayıcıda (localStorage) saklanır,
// değişince onu kullanan bütün bileşenler yeniden çizilir.
export function tercihDeposu<T>(anahtar: string, coz: (metin: string | null) => T) {
  let deger: T | undefined
  const dinleyenler = new Set<() => void>()
  const oku = (): T => {
    if (deger === undefined) {
      let metin: string | null = null
      try {
        metin = localStorage.getItem(anahtar)
      } catch {
        // depolama kapalı
      }
      deger = coz(metin)
    }
    return deger
  }
  const dinle = (f: () => void) => {
    dinleyenler.add(f)
    return () => {
      dinleyenler.delete(f)
    }
  }
  return {
    oku,
    yaz: (yeni: T) => {
      deger = yeni
      try {
        localStorage.setItem(anahtar, JSON.stringify(yeni))
      } catch {
        // Gizli sekme vb.: kaydedilemezse de seçim bu oturumda geçerli
      }
      dinleyenler.forEach((f) => f())
    },
    useDeger: () => useSyncExternalStore(dinle, oku),
  }
}
