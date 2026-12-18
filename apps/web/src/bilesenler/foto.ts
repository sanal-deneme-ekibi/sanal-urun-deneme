// Deneme anının fotoğrafı. Fotoğraf yalnızca kullanıcının kendi cihazına iner ya da onun
// seçtiği uygulamayla paylaşılır; hiçbir yere yüklenmez (rapor 6. bölüm).

/** Ekrana `object-fit: cover` ile oturan kaynağın görünen kısmı (kaynak pikseli cinsinden) */
export function kapakKirpimi(kaynak: { w: number; h: number }, hedef: { w: number; h: number }) {
  const olcek = Math.max(hedef.w / kaynak.w, hedef.h / kaynak.h)
  const sw = hedef.w / olcek
  const sh = hedef.h / olcek
  return { sx: (kaynak.w - sw) / 2, sy: (kaynak.h - sh) / 2, sw, sh }
}

const iki = (n: number) => String(n).padStart(2, '0')

/** deneme-gozluk-2026-12-18-17-53-08.jpg */
export function fotoDosyaAdi(tur: string, t = new Date()) {
  const tarih = `${t.getFullYear()}-${iki(t.getMonth() + 1)}-${iki(t.getDate())}`
  const saat = `${iki(t.getHours())}-${iki(t.getMinutes())}-${iki(t.getSeconds())}`
  return `deneme-${tur}-${tarih}-${saat}.jpg`
}

export type KayitSonucu = 'indirildi' | 'paylasildi' | 'iptal'

/** Telefon/tablet gibi dokunmatik ekran mı (orada paylaşma menüsü açılır) */
export function dokunmatik() {
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
}

/** Düğme yazısı: telefonda galeriye kaydetme paylaşma menüsünden yapılır */
export function kaydetYazisi() {
  return dokunmatik() ? 'Galeriye kaydet / paylaş' : 'Cihazıma indir'
}

/** Dar yerler (deneme kartları) için kısa hali */
export function kaydetKisaYazi() {
  return dokunmatik() ? 'Kaydet / paylaş' : 'İndir'
}

/**
 * Telefonda (dokunmatik ekranda) paylaşma menüsünü açar: Galeriye kaydet, mesajla gönder vb.
 * Bilgisayarda ya da paylaşma desteklenmiyorsa dosyayı indirir.
 */
export async function fotoKaydet(blob: Blob, ad: string): Promise<KayitSonucu> {
  const dosya = new File([blob], ad, { type: blob.type || 'image/jpeg' })
  if (dokunmatik() && navigator.canShare?.({ files: [dosya] })) {
    try {
      await navigator.share({ files: [dosya] })
      return 'paylasildi'
    } catch (h) {
      // Kullanıcı menüyü kapattı
      if (h instanceof DOMException && h.name === 'AbortError') return 'iptal'
      // Paylaşma başka bir sebeple olmadıysa indirmeye düş
    }
  }
  const adres = URL.createObjectURL(dosya)
  const a = document.createElement('a')
  a.href = adres
  a.download = ad
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Tarayıcı indirmeyi başlatana kadar adres geçerli kalsın
  setTimeout(() => URL.revokeObjectURL(adres), 10_000)
  return 'indirildi'
}
