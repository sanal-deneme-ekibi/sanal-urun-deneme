// Ürün fotoğrafı yüklenince yapay zekâ servisine (POST /tur, Model 1) türü sorar.
// Sonuç yalnızca ÖNERİDİR: kullanıcıyı hiçbir zaman engellemez.
//
// - model_hazir false ise cevap sahtedir → hiçbir şey gösterilmez.
// - Güven 0,50'nin altındaysa → gösterilmez (Zeynep'in ölçümü: düz çekimde bu sınırın üstündeki
//   önerilerin hepsi doğru çıktı; insanlı fotoğrafta emin olup yanılabiliyor, o yüzden "öneri").
// - Servis kapalı, yavaş ya da hata verdi → sessizce gösterilmez, ekran eskisi gibi çalışır.

export const TUR_ADLARI: Record<string, string> = {
  tisort: 'Tişört',
  gomlek: 'Gömlek',
  pantolon: 'Pantolon',
  elbise: 'Elbise',
  etek: 'Etek',
}

/** Bu dönem yalnızca tişört şablonu var */
export const HAZIR_TUR = 'tisort'

export const GUVEN_ESIGI = 0.5

const AI_ADRESI = (import.meta.env.VITE_AI_URL as string | undefined) ?? 'http://localhost:8000'
const ZAMAN_ASIMI = 8000

export type TurYaniti = { tur: string; guven: number; model_hazir: boolean }

export type TurOnerisi =
  | { durum: 'yok' }
  | { durum: 'hazir' | 'baska'; tur: string; ad: string; yuzde: number }

/** Servisin cevabını ekranda ne gösterileceğine çevirir */
export function turOnerisi(y: TurYaniti | null, esik = GUVEN_ESIGI): TurOnerisi {
  if (!y || !y.model_hazir || !(y.guven >= esik) || !(y.tur in TUR_ADLARI)) return { durum: 'yok' }
  return {
    durum: y.tur === HAZIR_TUR ? 'hazir' : 'baska',
    tur: y.tur,
    ad: TUR_ADLARI[y.tur],
    yuzde: Math.round(y.guven * 100),
  }
}

/** Fotoğrafı (data URL) servise gönderir. Ne olursa olsun hata fırlatmaz: sorun varsa null döner. */
export async function turSor(fotoDataUrl: string, iptal?: AbortSignal): Promise<TurYaniti | null> {
  const zaman = new AbortController()
  const sayac = setTimeout(() => zaman.abort(), ZAMAN_ASIMI)
  const vazgec = () => zaman.abort()
  iptal?.addEventListener('abort', vazgec)
  try {
    const blob = await (await fetch(fotoDataUrl)).blob()
    const form = new FormData()
    form.append('gorsel', blob, blob.type === 'image/png' ? 'urun.png' : 'urun.jpg')
    const yanit = await fetch(`${AI_ADRESI}/tur`, { method: 'POST', body: form, signal: zaman.signal })
    if (!yanit.ok) return null
    const v = (await yanit.json()) as Partial<TurYaniti>
    if (typeof v.tur !== 'string' || typeof v.guven !== 'number' || typeof v.model_hazir !== 'boolean') return null
    return { tur: v.tur, guven: v.guven, model_hazir: v.model_hazir }
  } catch {
    return null
  } finally {
    clearTimeout(sayac)
    iptal?.removeEventListener('abort', vazgec)
  }
}
