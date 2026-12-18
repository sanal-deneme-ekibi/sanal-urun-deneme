import { describe, expect, it } from 'vitest'
import { fotoDosyaAdi, kapakKirpimi } from './foto'

describe('kapakKirpimi', () => {
  it('yatay video dikey ekranda: yanlardan kırpar, boyu tam kullanır', () => {
    const k = kapakKirpimi({ w: 1280, h: 720 }, { w: 400, h: 800 })
    expect(k.sh).toBeCloseTo(720)
    expect(k.sw).toBeCloseTo(360)
    expect(k.sx).toBeCloseTo(460)
    expect(k.sy).toBeCloseTo(0)
  })

  it('dikey video yatay ekranda: alttan ve üstten kırpar', () => {
    const k = kapakKirpimi({ w: 720, h: 1280 }, { w: 1000, h: 500 })
    expect(k.sw).toBeCloseTo(720)
    expect(k.sh).toBeCloseTo(360)
    expect(k.sx).toBeCloseTo(0)
    expect(k.sy).toBeCloseTo(460)
  })

  it('oranlar aynıysa kırpmaz', () => {
    expect(kapakKirpimi({ w: 640, h: 480 }, { w: 320, h: 240 })).toEqual({ sx: 0, sy: 0, sw: 640, sh: 480 })
  })

  it('görünen kısım hedefle aynı orana sahiptir', () => {
    const k = kapakKirpimi({ w: 1920, h: 1080 }, { w: 390, h: 600 })
    expect(k.sw / k.sh).toBeCloseTo(390 / 600)
  })
})

describe('fotoDosyaAdi', () => {
  it('tür ve yerel tarih-saat, iki haneli', () => {
    expect(fotoDosyaAdi('gozluk', new Date(2026, 0, 5, 9, 3, 7))).toBe('deneme-gozluk-2026-01-05-09-03-07.jpg')
  })
})
