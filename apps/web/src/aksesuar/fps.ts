// Kamera denemelerinde (gözlük, yüzük) takip hızını ölçer. Yalnızca adres çubuğuna ?fps
// eklenince ekranda görünür; rapordaki performans ölçümü için.

/** Son 1 saniyede işlenen kare sayısı (FPS) ve bir karenin MediaPipe'ta ortalama kaç ms sürdüğü */
export class FpsOlcer {
  private kareler: { zaman: number; sure: number }[] = []
  private pencere: number
  constructor(pencere = 1000) {
    this.pencere = pencere
  }

  /** zaman: kare işlendiği an (ms), sure: MediaPipe'ın o kareyi işleme süresi (ms) */
  ekle(zaman: number, sure: number) {
    this.kareler.push({ zaman, sure })
    const sinir = zaman - this.pencere
    while (this.kareler.length && this.kareler[0].zaman <= sinir) this.kareler.shift()
  }

  sonuc(): { fps: number; ms: number } {
    const n = this.kareler.length
    if (n < 2) return { fps: 0, ms: 0 }
    const sure = this.kareler[n - 1].zaman - this.kareler[0].zaman
    const fps = sure > 0 ? ((n - 1) * 1000) / sure : 0
    const ms = this.kareler.reduce((t, k) => t + k.sure, 0) / n
    return { fps: Math.round(fps), ms: Math.round(ms * 10) / 10 }
  }
}

/** Adreste ?fps varsa sayaç gösterilir (?fps, ?fps=1, ?x=1&fps) */
export const fpsGosterilsinMi = (arama: string) => new URLSearchParams(arama).has('fps')
