import { describe, expect, it } from 'vitest'
import { depoHatasi, tarihYazisi, yenidenEskiye } from './depo'

describe('yenidenEskiye', () => {
  it('en yeni deneme başta', () => {
    const l = [
      { id: 'a', tarih: '2026-12-18T10:00:00.000Z' },
      { id: 'b', tarih: '2026-12-18T12:00:00.000Z' },
      { id: 'c', tarih: '2026-12-17T23:00:00.000Z' },
    ]
    expect(yenidenEskiye(l).map((x) => x.id)).toEqual(['b', 'a', 'c'])
  })

  it('verilen diziyi değiştirmez', () => {
    const l = [{ tarih: '1' }, { tarih: '2' }]
    yenidenEskiye(l)
    expect(l.map((x) => x.tarih)).toEqual(['1', '2'])
  })
})

describe('tarihYazisi', () => {
  it('Türkçe ay adı ve iki haneli saat', () => {
    expect(tarihYazisi(new Date(2026, 11, 18, 8, 5).toISOString())).toBe('18 Aralık 2026, 08:05')
    expect(tarihYazisi(new Date(2027, 0, 2, 18, 25).toISOString())).toBe('2 Ocak 2027, 18:25')
  })
})

describe('depoHatasi', () => {
  it('yer kalmadıysa onu söyler', () => {
    expect(depoHatasi(new DOMException('dolu', 'QuotaExceededError'))).toMatch(/yer kalmadı/)
  })
  it('diğer hatalarda genel mesaj', () => {
    expect(depoHatasi(new Error('x'))).toMatch(/kaydedilemedi/)
  })
})
