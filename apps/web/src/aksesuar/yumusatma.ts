// Takip noktalarındaki titremeyi azaltan filtreler.
//
// Sabit oranlı yumuşatmada (lerp 0.5) ya titreme kalıyor ya da hızlı harekette aksesuar geride
// kalıyordu. "One Euro" filtresi hıza göre ayarlanır: el/baş dururken güçlü yumuşatır (titreme
// yok), hızlanınca yumuşatmayı azaltır (gecikme yok).
// Kaynak: G. Casiez, N. Roussel, D. Vogel, "1€ Filter: A Simple Speed-based Low-pass Filter for
// Noisy Input in Interactive Systems", CHI 2012.

/** dt saniyelik adımda, kesim frekansına (Hz) karşılık gelen yumuşatma katsayısı (0–1) */
export function katsayi(kesimHz: number, dt: number) {
  const tau = 1 / (2 * Math.PI * kesimHz)
  return 1 / (1 + tau / dt)
}

export type BirEuroAyar = {
  /** Dururken kesim frekansı (Hz). Küçüldükçe daha sakin, ama daha geç. */
  minKesim: number
  /** Hız arttıkça kesimin ne kadar artacağı. Büyüdükçe hızlı harekette daha az gecikme. */
  beta: number
  /** Hız tahminini yumuşatan kesim (Hz) */
  turevKesim?: number
}

/** Tek sayı için One Euro filtresi */
export class BirEuro {
  private x: number | null = null
  private dx = 0
  private t = 0
  private ayar: BirEuroAyar

  constructor(ayar: BirEuroAyar) {
    this.ayar = ayar
  }

  sifirla() {
    this.x = null
    this.dx = 0
  }

  /** t: saniye cinsinden zaman */
  filtrele(deger: number, t: number): number {
    if (this.x === null) {
      this.x = deger
      this.t = t
      return deger
    }
    const dt = t - this.t
    if (dt <= 0) return this.x
    this.t = t
    const hiz = (deger - this.x) / dt
    this.dx += katsayi(this.ayar.turevKesim ?? 1, dt) * (hiz - this.dx)
    const kesim = this.ayar.minKesim + this.ayar.beta * Math.abs(this.dx)
    this.x += katsayi(kesim, dt) * (deger - this.x)
    return this.x
  }
}

/** Birden çok bileşen (ör. x, y, z) için aynı ayarla ayrı ayrı filtre */
export class BirEuroVektor {
  private f: BirEuro[]
  constructor(boyut: number, ayar: BirEuroAyar) {
    this.f = Array.from({ length: boyut }, () => new BirEuro(ayar))
  }
  sifirla() {
    this.f.forEach((f) => f.sifirla())
  }
  filtrele(d: readonly number[], t: number): number[] {
    return d.map((v, i) => this.f[i].filtrele(v, t))
  }
}

/**
 * Dönüş için: açısal hıza göre slerp katsayısı. Döndürme dörtlüklerle (quaternion) yapıldığı için
 * bileşen bileşen filtrelenmez; önceki yönle yeni yön arasındaki açıya göre ne kadar yaklaşılacağı seçilir.
 */
export class DonusYumusatici {
  private aciHizi = 0
  private t: number | null = null
  private ayar: BirEuroAyar
  constructor(ayar: BirEuroAyar) {
    this.ayar = ayar
  }
  sifirla() {
    this.t = null
    this.aciHizi = 0
  }
  /** aci: önceki yönle hedef arasındaki açı (radyan). Dönen değer: slerp katsayısı (0–1) */
  katsayi(aci: number, t: number): number {
    if (this.t === null) {
      this.t = t
      return 1
    }
    const dt = t - this.t
    if (dt <= 0) return 0
    this.t = t
    this.aciHizi += katsayi(this.ayar.turevKesim ?? 1, dt) * (aci / dt - this.aciHizi)
    return katsayi(this.ayar.minKesim + this.ayar.beta * Math.abs(this.aciHizi), dt)
  }
}

/**
 * Parmak ölçüsü için: son N ölçümün ortancası. Ortalamadan farklı olarak tek tük saçma değerler
 * (el yaklaşınca/uzaklaşınca model yanılınca) sonucu oynatmaz. Mantıksız aralıktakiler hiç alınmaz.
 */
export class KayanOrtanca {
  private degerler: number[] = []
  private uzunluk: number
  private alt: number
  private ust: number
  constructor(uzunluk: number, alt = -Infinity, ust = Infinity) {
    this.uzunluk = uzunluk
    this.alt = alt
    this.ust = ust
  }
  sifirla() {
    this.degerler = []
  }
  ekle(d: number) {
    if (!Number.isFinite(d) || d < this.alt || d > this.ust) return
    this.degerler.push(d)
    if (this.degerler.length > this.uzunluk) this.degerler.shift()
  }
  get sayi() {
    return this.degerler.length
  }
  get ortanca(): number | null {
    const n = this.degerler.length
    if (!n) return null
    const s = [...this.degerler].sort((a, b) => a - b)
    return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2
  }
}
