import { afterEach, describe, expect, it, vi } from 'vitest'
import { turOnerisi, turSor } from './turTahmini'

describe('turOnerisi', () => {
  it('tişört ve güven yüksekse hazır', () => {
    expect(turOnerisi({ tur: 'tisort', guven: 0.912, model_hazir: true })).toEqual({ durum: 'hazir', tur: 'tisort', ad: 'Tişört', yuzde: 91 })
  })
  it('başka tür ve güven yüksekse uyarı', () => {
    expect(turOnerisi({ tur: 'etek', guven: 0.87, model_hazir: true })).toMatchObject({ durum: 'baska', ad: 'Etek', yuzde: 87 })
  })
  it('model hazır değilse (sahte cevap) gösterilmez', () => {
    expect(turOnerisi({ tur: 'tisort', guven: 0.99, model_hazir: false }).durum).toBe('yok')
  })
  it('güven 0,50 altındaysa gösterilmez, tam 0,50 gösterilir', () => {
    expect(turOnerisi({ tur: 'elbise', guven: 0.49, model_hazir: true }).durum).toBe('yok')
    expect(turOnerisi({ tur: 'elbise', guven: 0.5, model_hazir: true }).durum).toBe('baska')
  })
  it('bilinmeyen tür ya da boş cevap gösterilmez', () => {
    expect(turOnerisi({ tur: 'ceket', guven: 0.9, model_hazir: true }).durum).toBe('yok')
    expect(turOnerisi(null).durum).toBe('yok')
  })
})

describe('turSor', () => {
  const foto = 'data:image/jpeg;base64,/9j/4AAQ'
  afterEach(() => vi.unstubAllGlobals())

  it('servisin cevabını döner', async () => {
    const f = vi.fn(async (u: string) => (u.startsWith('data:') ? new Response(new Blob(['x'], { type: 'image/jpeg' })) : Response.json({ tur: 'tisort', guven: 0.9, model_hazir: true })))
    vi.stubGlobal('fetch', f)
    expect(await turSor(foto)).toEqual({ tur: 'tisort', guven: 0.9, model_hazir: true })
    const [adres, secenek] = f.mock.calls[1] as unknown as [string, RequestInit]
    expect(adres).toMatch(/\/tur$/)
    expect((secenek.body as FormData).get('gorsel')).toBeInstanceOf(Blob)
  })
  it('servis kapalıysa hata fırlatmaz, null döner', async () => {
    vi.stubGlobal('fetch', vi.fn(async (u: string) => {
      if (u.startsWith('data:')) return new Response(new Blob(['x']))
      throw new TypeError('Failed to fetch')
    }))
    expect(await turSor(foto)).toBeNull()
  })
  it('400 dönerse null', async () => {
    vi.stubGlobal('fetch', vi.fn(async (u: string) => (u.startsWith('data:') ? new Response(new Blob(['x'])) : new Response('{}', { status: 400 }))))
    expect(await turSor(foto)).toBeNull()
  })
  it('beklenmeyen biçimde cevap null', async () => {
    vi.stubGlobal('fetch', vi.fn(async (u: string) => (u.startsWith('data:') ? new Response(new Blob(['x'])) : Response.json({ sonuc: 'tisort' }))))
    expect(await turSor(foto)).toBeNull()
  })
})
