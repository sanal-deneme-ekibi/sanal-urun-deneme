import { describe, expect, it } from 'vitest'
import { gozlukDurusu, KOPRU_YERI, YUZ_NOKTALARI as N } from './yuz'
import type { V3 } from './ekran'

// Kameraya düz bakan yüz (ekran pikseli, y yukarı)
function duzYuz(): V3[] {
  const p: V3[] = Array.from({ length: 478 }, () => [0, 0, 0] as V3)
  p[N.burunKoku] = [0, 20, 30]
  p[N.burunSirti] = [0, 0, 40]
  p[N.gozDisSag] = [-45, 15, 5]
  p[N.gozDisSol] = [45, 15, 5]
  p[N.sakakSag] = [-70, 10, -30]
  p[N.sakakSol] = [70, 10, -30]
  p[N.alin] = [0, 110, 10]
  p[N.cene] = [0, -110, 10]
  return p
}

const dondur = (p: V3[], a: number): V3[] =>
  p.map(([x, y, z]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z])

describe('gozlukDurusu', () => {
  it('düz yüzde eksenler ekranla aynı', () => {
    const d = gozlukDurusu(duzYuz())
    expect(d.sag[0]).toBeCloseTo(1)
    expect(d.yukari[1]).toBeCloseTo(1)
    expect(d.ileri[2]).toBeCloseTo(1)
  })
  it('köprü burun kökünün biraz altında, genişlik şakaklardan', () => {
    const d = gozlukDurusu(duzYuz())
    expect(d.merkez[1]).toBeCloseTo(20 - 20 * KOPRU_YERI)
    expect(d.genislikPx).toBeGreaterThan(130)
    expect(d.genislikPx).toBeLessThan(145)
  })
  it('baş yana eğilince gözlük de eğilir', () => {
    const d = gozlukDurusu(dondur(duzYuz(), 0.3))
    expect(Math.atan2(d.sag[1], d.sag[0])).toBeCloseTo(0.3)
  })
  it('aynalı görüntüde de sağ yönü soldan sağa', () => {
    const ayna = duzYuz().map(([x, y, z]) => [-x, y, z] as V3)
    const d = gozlukDurusu(ayna)
    expect(d.sag[0]).toBeGreaterThan(0.99)
    expect(d.ileri[2]).toBeGreaterThan(0.99)
  })
})
