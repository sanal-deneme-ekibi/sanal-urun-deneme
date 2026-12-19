import { beforeEach, describe, expect, it, vi } from 'vitest'

// MediaPipe'ın kendisini taklit ediyoruz: kaç kez model kurulduğunu sayalım
const kurulum = vi.hoisted(() => ({ yuz: 0, el: 0, hataVer: false, kapanan: 0 }))
vi.mock('@mediapipe/tasks-vision', () => ({
  FilesetResolver: { forVisionTasks: vi.fn(async () => ({})) },
  FaceLandmarker: {
    createFromOptions: vi.fn(async () => {
      kurulum.yuz++
      if (kurulum.hataVer) throw new Error('indirilemedi')
      return { close: () => void kurulum.kapanan++ }
    }),
  },
  HandLandmarker: { createFromOptions: vi.fn(async () => (kurulum.el++, { close: () => void kurulum.kapanan++ })) },
}))

beforeEach(() => {
  vi.resetModules()
  kurulum.yuz = kurulum.el = kurulum.kapanan = 0
  kurulum.hataVer = false
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { headers: { 'content-type': 'application/octet-stream' } })))
})

describe('takipçiler bir kez kurulur', () => {
  it('aynı model ikinci kez istenince yeniden kurulmaz', async () => {
    const m = await import('./mediapipe')
    const a = await m.yuzTakipcisi()
    const b = await m.yuzTakipcisi()
    expect(a).toBe(b)
    expect(kurulum.yuz).toBe(1)
    await m.elTakipcisi()
    await m.elTakipcisi()
    expect(kurulum.el).toBe(1)
  })
  it('kurulum başarısız olursa sonraki istekte yeniden denenir', async () => {
    const m = await import('./mediapipe')
    kurulum.hataVer = true
    await expect(m.yuzTakipcisi()).rejects.toThrow('indirilemedi')
    kurulum.hataVer = false
    await expect(m.yuzTakipcisi()).resolves.toBeTruthy()
    expect(kurulum.yuz).toBe(2)
  })
})

describe('ekrandan çıkınca bellekten silinir', () => {
  it('süre dolunca iki model de kapanır, sonraki istekte yeniden kurulur', async () => {
    vi.useFakeTimers()
    try {
      const m = await import('./mediapipe')
      await m.yuzTakipcisi()
      await m.elTakipcisi()
      m.sonraBirak(1000)
      await vi.advanceTimersByTimeAsync(999)
      expect(kurulum.kapanan).toBe(0)
      await vi.advanceTimersByTimeAsync(1)
      expect(kurulum.kapanan).toBe(2)
      await m.yuzTakipcisi()
      expect(kurulum.yuz).toBe(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it('süre dolmadan geri dönülürse silinmez ve yeniden kurulmaz', async () => {
    vi.useFakeTimers()
    try {
      const m = await import('./mediapipe')
      await m.yuzTakipcisi()
      m.sonraBirak(1000)
      await vi.advanceTimersByTimeAsync(500)
      await m.yuzTakipcisi()
      await vi.advanceTimersByTimeAsync(2000)
      expect(kurulum.kapanan).toBe(0)
      expect(kurulum.yuz).toBe(1)
    } finally {
      vi.useRealTimers()
    }
  })
})
