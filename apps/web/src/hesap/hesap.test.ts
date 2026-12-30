import { describe, expect, it } from 'vitest'
import { aktarmaSorulsunMu, ayniOlculer, epostaGecerli, hataMesaji, satiraCevir, satirdanCevir, satirGecerli, sifreGecerli, sifreGucu, sifreKurallari } from './hesap'

const V = { boy: 165, gogus: 92, bel: 70, kalca: 96 }

describe('ölçü satırı', () => {
  it('kilo yoksa null gider', () => {
    expect(satiraCevir(V)).toEqual({ boy_cm: 165, gogus_cm: 92, bel_cm: 70, kalca_cm: 96, kilo_kg: null, kol_boyu_cm: null, ic_bacak_cm: null })
  })
  it('kol boyu ve iç bacak da satıra yazılır', () => {
    expect(satiraCevir({ ...V, kol_boyu: 58, ic_bacak: 77 })).toMatchObject({ kol_boyu_cm: 58, ic_bacak_cm: 77 })
  })
  it('veri tabanından metin gelse de sayıya çevrilir', () => {
    const o = satirdanCevir({ boy_cm: '170.5' as unknown as number, gogus_cm: 95, bel_cm: 75, kalca_cm: 99, kilo_kg: null, kol_boyu_cm: '61.0' as unknown as number, ic_bacak_cm: null })
    expect(o).toEqual({ boy: 170.5, gogus: 95, bel: 75, kalca: 99, kol_boyu: 61 })
  })
  it('eski satırda kol/iç bacak boşsa cihazdaki eski değer kullanılır', () => {
    const o = satirdanCevir({ boy_cm: 170, gogus_cm: 95, bel_cm: 75, kalca_cm: 99, kilo_kg: null, kol_boyu_cm: null, ic_bacak_cm: null }, { kol_boyu: 60, ic_bacak: 78 })
    expect(o).toMatchObject({ kol_boyu: 60, ic_bacak: 78 })
  })
  it('hesaptaki değer cihazdakinden önce gelir', () => {
    const o = satirdanCevir({ boy_cm: 170, gogus_cm: 95, bel_cm: 75, kalca_cm: 99, kilo_kg: null, kol_boyu_cm: 62, ic_bacak_cm: null }, { kol_boyu: 60 })
    expect(o.kol_boyu).toBe(62)
  })
  it('gidiş-dönüş aynı ölçüyü verir', () => {
    const o = { ...V, kilo: 58, kol_boyu: 59, ic_bacak: 76 }
    expect(ayniOlculer(satirdanCevir(satiraCevir(o)), o)).toBe(true)
  })
})

describe('satirGecerli', () => {
  it('dört ölçü de varsa geçerli', () => {
    expect(satirGecerli(V)).toBe(true)
  })
  it('biri boş ya da sıfırsa geçersiz', () => {
    expect(satirGecerli({ ...V, bel: undefined as unknown as number })).toBe(false)
    expect(satirGecerli({ ...V, boy: 0 })).toBe(false)
  })
})

describe('aktarmaSorulsunMu', () => {
  it('hesapta ölçü yok ve kullanıcı ölçü girmişse sorulur', () => {
    expect(aktarmaSorulsunMu(false, { ...V, bel: 72 }, V)).toBe(true)
  })
  it('cihazdaki varsayılansa sorulmaz', () => {
    expect(aktarmaSorulsunMu(false, V, V)).toBe(false)
  })
  it('hesapta zaten ölçü varsa sorulmaz', () => {
    expect(aktarmaSorulsunMu(true, { ...V, bel: 72 }, V)).toBe(false)
  })
})

describe('hataMesaji', () => {
  it('bilinen Supabase hatalarını Türkçeleştirir', () => {
    expect(hataMesaji(new Error('Invalid login credentials'))).toMatch(/hatalı/)
    expect(hataMesaji({ message: 'User already registered' })).toMatch(/zaten/)
    expect(hataMesaji(new Error('Email not confirmed'))).toMatch(/doğrula/)
    expect(hataMesaji(new TypeError('Failed to fetch'))).toMatch(/ulaşılamadı/)
  })
  it('bilinmeyende genel mesaj', () => {
    expect(hataMesaji('???')).toMatch(/sorun/)
  })
})

describe('epostaGecerli', () => {
  it('basit kontrol', () => {
    expect(epostaGecerli('derya@ornek.com')).toBe(true)
    expect(epostaGecerli('derya@ornek')).toBe(false)
    expect(epostaGecerli('a b@c.d')).toBe(false)
  })
})

describe('şifre kuralları', () => {
  it('8 karakter, harf ve rakam şart', () => {
    expect(sifreGecerli('abcdefg1')).toBe(true)
    expect(sifreGecerli('abc1')).toBe(false)
    expect(sifreGecerli('abcdefgh')).toBe(false)
    expect(sifreGecerli('12345678')).toBe(false)
  })
  it('Türkçe harfler de harf sayılır', () => {
    expect(sifreKurallari('çğışöü12').harf).toBe(true)
  })
})

describe('şifre gücü', () => {
  it('boş şifrede gösterge yok', () => {
    expect(sifreGucu('').etiket).toBe('')
  })
  it('kurala uymayan şifre zayıf kalır', () => {
    expect(sifreGucu('abcdefgh').puan).toBeLessThanOrEqual(1)
  })
  it('bilinen şifre kurala uysa da zayıf', () => {
    expect(sifreGucu('Sifre123').puan).toBeLessThanOrEqual(1)
  })
  it('e-postanın adını içeren şifre zayıf', () => {
    expect(sifreGucu('derya2026', 'derya@ornek.com').puan).toBeLessThanOrEqual(1)
  })
  it('uzun ve karışık şifre güçlü', () => {
    expect(sifreGucu('Kirmizi-Elma.2026').puan).toBe(4)
  })
  it('kurala uyan sade şifre orta', () => {
    expect(sifreGucu('kitap2026').puan).toBe(2)
  })
})
