import { describe, expect, it } from 'vitest'
import { FpsOlcer, fpsGosterilsinMi } from './fps'

describe('FpsOlcer', () => {
  it('saniyede 30 kare işlenirse 30 FPS', () => {
    const o = new FpsOlcer()
    for (let i = 0; i <= 30; i++) o.ekle(1000 + i * (1000 / 30), 12)
    expect(o.sonuc()).toEqual({ fps: 30, ms: 12 })
  })
  it('1 saniyeden eski kareler sayılmaz', () => {
    const o = new FpsOlcer()
    for (let i = 0; i < 60; i++) o.ekle(i * 100, 10) // 10 FPS, 6 saniye
    expect(o.sonuc().fps).toBe(10)
  })
  it('ortalama süre son karelerden', () => {
    const o = new FpsOlcer()
    o.ekle(0, 10)
    o.ekle(50, 20)
    o.ekle(100, 30)
    expect(o.sonuc().ms).toBe(20)
  })
  it('tek karede sonuç sıfır', () => {
    const o = new FpsOlcer()
    o.ekle(0, 5)
    expect(o.sonuc()).toEqual({ fps: 0, ms: 0 })
  })
})

describe('fpsGosterilsinMi', () => {
  it('?fps varsa gösterilir', () => {
    expect(fpsGosterilsinMi('?fps')).toBe(true)
    expect(fpsGosterilsinMi('?fps=1')).toBe(true)
    expect(fpsGosterilsinMi('?x=1&fps')).toBe(true)
    expect(fpsGosterilsinMi('')).toBe(false)
    expect(fpsGosterilsinMi('?fpsx=1')).toBe(false)
  })
})
