import { describe, expect, it } from 'vitest'
import { DOKU_TENI, VARSAYILAN_TON, tenKaydiniCoz, tenRengi } from './ten'

const parlaklik = (ton: number) => tenRengi(ton).match(/\d+/g)!.reduce((t, v) => t + Number(v), 0)

describe('ten rengi', () => {
  it('varsayılan ton, avatar dokusunun kendi rengidir', () => {
    expect(tenRengi(VARSAYILAN_TON)).toBe(`rgb(${DOKU_TENI.join(', ')})`)
  })

  it('kaydırıcı sağa gittikçe ten hep koyulaşır', () => {
    for (let t = 1; t <= 100; t++) expect(parlaklik(t), `ton ${t}`).toBeLessThan(parlaklik(t - 1))
  })

  it('aralık dışı ton uçta kalır', () => {
    expect(tenRengi(-5)).toBe(tenRengi(0))
    expect(tenRengi(140)).toBe(tenRengi(100))
  })

  it('kayıt okunur; bozuk ya da aralık dışı değer varsayılana döner', () => {
    expect(tenKaydiniCoz('{"kadin":70,"erkek":0}')).toEqual({ kadin: 70, erkek: 0 })
    for (const m of [null, '{bozuk', '{"kadin":"70","erkek":101}']) {
      expect(tenKaydiniCoz(m)).toEqual({ kadin: VARSAYILAN_TON, erkek: VARSAYILAN_TON })
    }
  })
})
