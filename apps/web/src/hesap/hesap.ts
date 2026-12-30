// Hesapla ilgili saf yardımcılar (React'ten ve Supabase'ten bağımsız, test edilir).

import type { HedefOlculer, Model } from '../olcu/kalibrasyon'

export type Profil = { id: string; ad: string; model: Model }

/** Veri tabanındaki ölçü satırı (measurements). Kilo, kol boyu ve iç bacak isteğe bağlıdır, boş kalabilir. */
export type OlcuSatiri = {
  boy_cm: number
  gogus_cm: number
  bel_cm: number
  kalca_cm: number
  kilo_kg: number | null
  kol_boyu_cm: number | null
  ic_bacak_cm: number | null
}

export function satiraCevir(o: HedefOlculer): OlcuSatiri {
  return {
    boy_cm: o.boy,
    gogus_cm: o.gogus,
    bel_cm: o.bel,
    kalca_cm: o.kalca,
    kilo_kg: o.kilo ?? null,
    kol_boyu_cm: o.kol_boyu ?? null,
    ic_bacak_cm: o.ic_bacak ?? null,
  }
}

/** Veri tabanı dört ölçüyü zorunlu ve sıfırdan büyük ister; yazmadan önce kontrol */
export function satirGecerli(o: Partial<HedefOlculer>) {
  return [o.boy, o.gogus, o.bel, o.kalca].every((d) => typeof d === 'number' && Number.isFinite(d) && d > 0)
}

const dolu = (d: number | null | undefined): d is number => d !== null && d !== undefined

/**
 * Satırdaki değerler veri tabanından metin ("165.0") gelebilir.
 * Kol boyu ve iç bacak sütunları sonradan eklendi: eski satırlarda boştur. O zaman, varsa,
 * bu cihazda eskiden tutulan değer kullanılır (bir sonraki kayıtta hesaba da yazılır).
 */
export function satirdanCevir(s: OlcuSatiri, cihazdaki: Partial<HedefOlculer> = {}): HedefOlculer {
  const o: HedefOlculer = { boy: Number(s.boy_cm), gogus: Number(s.gogus_cm), bel: Number(s.bel_cm), kalca: Number(s.kalca_cm) }
  if (dolu(s.kilo_kg)) o.kilo = Number(s.kilo_kg)
  if (dolu(s.kol_boyu_cm)) o.kol_boyu = Number(s.kol_boyu_cm)
  else if (cihazdaki.kol_boyu !== undefined) o.kol_boyu = cihazdaki.kol_boyu
  if (dolu(s.ic_bacak_cm)) o.ic_bacak = Number(s.ic_bacak_cm)
  else if (cihazdaki.ic_bacak !== undefined) o.ic_bacak = cihazdaki.ic_bacak
  return o
}

export function ayniOlculer(a: HedefOlculer, b: HedefOlculer) {
  const anahtarlar = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof HedefOlculer>
  for (const k of anahtarlar) if (a[k] !== b[k]) return false
  return true
}

/**
 * İlk girişte "bu cihazdaki ölçülerini hesabına aktaralım mı?" sorulsun mu:
 * profilin hesapta hiç ölçüsü yoksa ve cihazdaki ölçüler varsayılandan farklıysa (yani kullanıcı girmişse).
 */
export function aktarmaSorulsunMu(hesaptaOlcuVar: boolean, cihazdaki: HedefOlculer, varsayilan: HedefOlculer) {
  return !hesaptaOlcuVar && !ayniOlculer(cihazdaki, varsayilan)
}

/** Supabase hata mesajlarını kullanıcıya Türkçe anlat */
export function hataMesaji(h: unknown): string {
  const m = (h instanceof Error ? h.message : typeof h === 'object' && h && 'message' in h ? String((h as { message: unknown }).message) : String(h)).toLowerCase()
  if (m.includes('invalid login credentials')) return 'E-posta ya da şifre hatalı.'
  if (m.includes('email not confirmed')) return 'E-postanı henüz doğrulamadın. Gelen kutundaki bağlantıya tıkla.'
  if (m.includes('user already registered') || m.includes('already been registered')) return 'Bu e-postayla zaten bir hesap var. Giriş yapmayı dene.'
  if (m.includes('password should contain') || m.includes('should contain at least one character')) return 'Şifre en az bir harf ve bir rakam içermeli.'
  if (m.includes('password should be at least') || m.includes('weak password') || m.includes('weak_password')) return 'Şifre çok kısa ya da zayıf. En az 8 karakter, harf ve rakam kullan.'
  if (m.includes('same password') || m.includes('should be different')) return 'Yeni şifren eskisiyle aynı olamaz.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar dene.'
  if (m.includes('invalid email') || m.includes('unable to validate email')) return 'E-posta adresi geçerli görünmüyor.'
  if (m.includes('failed to fetch') || m.includes('network')) return 'Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.'
  return 'Bir sorun oluştu, tekrar dene.'
}

export const epostaGecerli = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim())

// --- Şifre kuralları ---
// Supabase'de de aynı kural açık: en az 8 karakter, en az bir harf ve bir rakam.
// Burada kullanıcı yazarken gösterilir; asıl kontrolü yine sunucu yapar.

export const EN_AZ_SIFRE = 8

export type SifreKurallari = { uzunluk: boolean; harf: boolean; rakam: boolean }

export function sifreKurallari(s: string): SifreKurallari {
  return { uzunluk: s.length >= EN_AZ_SIFRE, harf: /\p{L}/u.test(s), rakam: /\d/.test(s) }
}

export const sifreGecerli = (s: string) => Object.values(sifreKurallari(s)).every(Boolean)

// Sık kullanılan ve tahmin edilmesi kolay şifreler (küçük harfle, kurala uyanlar dahil)
const BILINEN_SIFRELER = new Set([
  '12345678', '123456789', '1234567890', 'password', 'password1', 'password123', 'qwerty123', 'qwerty12',
  'abc12345', 'abcd1234', 'asdf1234', '1q2w3e4r', '1qaz2wsx', 'sifre123', 'şifre123', 'parola123',
  'galatasaray1', 'fenerbahce1', 'besiktas1', 'trabzon61', 'iloveyou1', 'admin123', 'deneme123', 'merhaba123',
])

export type SifreGucu = { puan: 0 | 1 | 2 | 3 | 4; etiket: string }

/**
 * Kaba bir güç tahmini (0–4). Kural dışı şifre en fazla 1 alır. Uzunluk, büyük/küçük harf
 * karışımı ve sembol puan kazandırır; bilinen şifreler, tek karakter tekrarı ve e-postanın
 * kendisini içermek puanı düşürür.
 */
export function sifreGucu(s: string, eposta = ''): SifreGucu {
  if (!s) return { puan: 0, etiket: '' }
  const k = s.toLocaleLowerCase('tr')
  const epostaAdi = eposta.split('@')[0]?.toLocaleLowerCase('tr') ?? ''
  const zayif =
    BILINEN_SIFRELER.has(k) ||
    /^(.)\1+$/.test(s) ||
    (epostaAdi.length >= 3 && k.includes(epostaAdi))
  let puan = 0
  if (sifreGecerli(s) && !zayif) {
    puan = 2
    if (s.length >= 12) puan++
    if (/\p{Lu}/u.test(s) && /\p{Ll}/u.test(s)) puan++
    if (/[^\p{L}\d]/u.test(s)) puan++
    if (s.length >= 16) puan++
  } else puan = s.length >= EN_AZ_SIFRE ? 1 : 0
  const p = Math.min(4, puan) as SifreGucu['puan']
  return { puan: p, etiket: ['Çok zayıf', 'Zayıf', 'Orta', 'İyi', 'Güçlü'][p] }
}
