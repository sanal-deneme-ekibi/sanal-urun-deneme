import { useEffect, useRef, useState } from 'react'

/**
 * Öğe ekrana girince bir kez true olur. Sayfanın altındaki kartların sırayla belirme hareketi
 * kullanıcı oraya kaydırınca başlasın diye (yoksa sayfa açılırken, görünmeden biter).
 */
export function useGorununce<T extends Element>() {
  const ref = useRef<T>(null)
  // Eski tarayıcıda gözlemci yoksa hemen görünür say
  const [gorundu, setGorundu] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const el = ref.current
    if (!el || gorundu) return
    const g = new IntersectionObserver(
      (k) => {
        if (k.some((x) => x.isIntersecting)) {
          setGorundu(true)
          g.disconnect()
        }
      },
      { threshold: 0.2 },
    )
    g.observe(el)
    return () => g.disconnect()
  }, [gorundu])
  return { ref, gorundu }
}
