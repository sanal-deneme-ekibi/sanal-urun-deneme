// Uygulama ana adresten (/) açılınca nereye gidileceği.
//
// İlk açılış: tanıtım → "Başla" → giriş ekranı (orada "Hesapsız devam et" de var).
// Sonraki açılışlar: giriş yapılmışsa ya da bir kez "Hesapsız devam et" denmişse doğrudan Ölçülerim;
// hiç seçim yapılmamışsa giriş ekranı. Supabase tanımlı değilse giriş yoktur, Ölçülerim açılır.

const HESAPSIZ_ANAHTARI = 'sanal-urun-deneme.hesapsiz'

export function hesapsizSecildi(): boolean {
  try {
    return localStorage.getItem(HESAPSIZ_ANAHTARI) === '1'
  } catch {
    return false
  }
}

export function hesapsizSec() {
  try {
    localStorage.setItem(HESAPSIZ_ANAHTARI, '1')
  } catch {
    // depolama kapalıysa bir sonraki açılışta giriş ekranı yine gelir
  }
}

export type BaslangicDurumu = { tanitimGoruldu: boolean; hesapVar: boolean; girisli: boolean; hesapsiz: boolean }

export function baslangicYolu(d: BaslangicDurumu): '/tanitim' | '/giris' | '/olculer' {
  if (!d.tanitimGoruldu) return '/tanitim'
  if (!d.hesapVar || d.girisli || d.hesapsiz) return '/olculer'
  return '/giris'
}
