import { describe, expect, it } from 'vitest'
import { baslangicYolu } from './baslangic'

const D = { tanitimGoruldu: true, hesapVar: true, girisli: false, hesapsiz: false }

describe('baslangicYolu', () => {
  it('ilk açılışta tanıtım', () => {
    expect(baslangicYolu({ ...D, tanitimGoruldu: false })).toBe('/tanitim')
  })
  it('tanıtımdan sonra, seçim yapılmamışsa giriş ekranı', () => {
    expect(baslangicYolu(D)).toBe('/giris')
  })
  it('giriş yapılmışsa Ölçülerim', () => {
    expect(baslangicYolu({ ...D, girisli: true })).toBe('/olculer')
  })
  it('bir kez hesapsız devam edildiyse Ölçülerim', () => {
    expect(baslangicYolu({ ...D, hesapsiz: true })).toBe('/olculer')
  })
  it('Supabase tanımlı değilse giriş ekranı hiç gelmez', () => {
    expect(baslangicYolu({ ...D, hesapVar: false })).toBe('/olculer')
  })
})
