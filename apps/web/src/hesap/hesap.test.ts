import { describe, expect, it } from 'vitest'
import { aktarmaSorulsunMu, ayniOlculer, epostaGecerli, hataMesaji, satiraCevir, satirdanCevir, satirGecerli } from './hesap'

const V = { boy: 165, gogus: 92, bel: 70, kalca: 96 }

describe('ölçü satırı', () => {
  it('kilo yoksa null gider', () => {
    expect(satiraCevir(V)).toEqual({ boy_cm: 165, gogus_cm: 92, bel_cm: 70, kalca_cm: 96, kilo_kg: null })
  })
  it('veri tabanından metin gelse de sayıya çevrilir, kol/iç bacak cihazdan eklenir', () => {
    const o = satirdanCevir(
      { boy_cm: '170.5' as unknown as number, gogus_cm: 95, bel_cm: 75, kalca_cm: 99, kilo_kg: null },
      { kol_boyu: 60 },
    )
    expect(o).toEqual({ boy: 170.5, gogus: 95, bel: 75, kalca: 99, kol_boyu: 60 })
  })
  it('gidiş-dönüş aynı ölçüyü verir', () => {
    const o = { ...V, kilo: 58 }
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
