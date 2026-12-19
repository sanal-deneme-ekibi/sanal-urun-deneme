import { describe, expect, it } from 'vitest'
import { BirEuro, BirEuroVektor, DonusYumusatici, KayanOrtanca, katsayi } from './yumusatma'

const kare = 1 / 60

describe('katsayi', () => {
  it('0 ile 1 arasında; kesim büyüdükçe artar', () => {
    const a = katsayi(1, kare)
    const b = katsayi(10, kare)
    expect(a).toBeGreaterThan(0)
    expect(b).toBeLessThan(1)
    expect(b).toBeGreaterThan(a)
  })
})

describe('BirEuro', () => {
  const ayar = { minKesim: 1, beta: 0.01 }

  it('ilk değeri olduğu gibi verir', () => {
    expect(new BirEuro(ayar).filtrele(100, 0)).toBe(100)
  })

  it('dururken titremeyi bastırır', () => {
    const f = new BirEuro(ayar)
    let t = 0
    let enBuyukSapma = 0
    for (let i = 0; i < 300; i++) {
      const titrek = 200 + (i % 2 ? 3 : -3) // ±3 piksel titreme
      const c = f.filtrele(titrek, (t += kare))
      if (i > 60) enBuyukSapma = Math.max(enBuyukSapma, Math.abs(c - 200))
    }
    expect(enBuyukSapma).toBeLessThan(0.5)
  })

  it('hızlı harekette sabit yumuşatmadan daha az geride kalır', () => {
    const f = new BirEuro(ayar)
    let t = 0
    let sabit = 0
    let euro = 0
    for (let i = 0; i <= 30; i++) {
      const gercek = i * 20 // saniyede 1200 piksel
      t += kare
      euro = f.filtrele(gercek, t)
      sabit = i === 0 ? gercek : sabit + (gercek - sabit) * 0.5
    }
    expect(600 - euro).toBeLessThan(600 - sabit)
  })

  it('sıfırlanınca yeni değere atlar', () => {
    const f = new BirEuro(ayar)
    f.filtrele(0, 0)
    f.filtrele(0, kare)
    f.sifirla()
    expect(f.filtrele(500, 2 * kare)).toBe(500)
  })
})

describe('BirEuroVektor', () => {
  it('her bileşeni ayrı filtreler', () => {
    const v = new BirEuroVektor(3, { minKesim: 1, beta: 0 })
    expect(v.filtrele([1, 2, 3], 0)).toEqual([1, 2, 3])
    const s = v.filtrele([11, 2, 3], kare)
    expect(s[0]).toBeGreaterThan(1)
    expect(s[0]).toBeLessThan(11)
    expect(s[1]).toBe(2)
  })
})

describe('DonusYumusatici', () => {
  it('ilk karede doğrudan yerine koyar, sonra hızlı dönüşte daha çok yaklaşır', () => {
    const d = new DonusYumusatici({ minKesim: 1, beta: 0.5 })
    expect(d.katsayi(0, 0)).toBe(1)
    const yavas = d.katsayi(0.001, kare)
    const d2 = new DonusYumusatici({ minKesim: 1, beta: 0.5 })
    d2.katsayi(0, 0)
    let hizli = 0
    for (let i = 1; i <= 10; i++) hizli = d2.katsayi(0.1, i * kare)
    expect(hizli).toBeGreaterThan(yavas)
  })
})

describe('KayanOrtanca', () => {
  it('tek tük uç değerler ortancayı oynatmaz', () => {
    const k = new KayanOrtanca(9)
    for (const d of [17, 17.5, 18, 17, 30, 17.5, 5, 18, 17]) k.ekle(d)
    expect(k.ortanca).toBe(17.5)
  })
  it('aralık dışındakileri hiç almaz', () => {
    const k = new KayanOrtanca(5, 12, 25)
    k.ekle(7)
    k.ekle(40)
    expect(k.sayi).toBe(0)
    expect(k.ortanca).toBeNull()
    k.ekle(18)
    expect(k.ortanca).toBe(18)
  })
  it('en eski değerler düşer', () => {
    const k = new KayanOrtanca(3)
    for (const d of [10, 10, 10, 20, 20, 20]) k.ekle(d)
    expect(k.ortanca).toBe(20)
  })
})
