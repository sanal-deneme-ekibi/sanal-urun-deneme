import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SAC_RENKLERI, SAC_STILLERI, VARSAYILAN_SAC, sacKaydiniCoz } from './sac'
import { MODELLER } from '../olcu/kalibrasyon'

describe('saç seçimi', () => {
  it('kayıt yoksa ya da bozuksa varsayılan saç gelir', () => {
    expect(sacKaydiniCoz(null)).toEqual(VARSAYILAN_SAC)
    expect(sacKaydiniCoz('{bozuk')).toEqual(VARSAYILAN_SAC)
    expect(sacKaydiniCoz('{"kadin":null}')).toEqual(VARSAYILAN_SAC)
  })

  it('geçerli seçim korunur, öbür avatar etkilenmez', () => {
    const kayit = { kadin: { stil: 'orgu', renk: '#8c4024' } }
    expect(sacKaydiniCoz(JSON.stringify(kayit))).toEqual({ ...VARSAYILAN_SAC, ...kayit })
  })

  it('bilinmeyen stil ve renk varsayılana döner; erkek saçı kadına verilmez', () => {
    const metin = JSON.stringify({ kadin: { stil: 'geriye', renk: '#123456' }, erkek: { stil: 'toString', renk: 5 } })
    expect(sacKaydiniCoz(metin)).toEqual(VARSAYILAN_SAC)
  })

  it('her stilin GLB dosyası var, varsayılanlar listede', () => {
    for (const m of MODELLER) {
      for (const stil of Object.keys(SAC_STILLERI[m])) {
        expect(existsSync(new URL(`../../../../assets/models/sac_${m}_${stil}.glb`, import.meta.url)), `${m} ${stil}`).toBe(true)
      }
      expect(Object.keys(SAC_STILLERI[m])).toContain(VARSAYILAN_SAC[m].stil)
      expect(SAC_RENKLERI.map((r) => r.renk)).toContain(VARSAYILAN_SAC[m].renk)
    }
  })
})
