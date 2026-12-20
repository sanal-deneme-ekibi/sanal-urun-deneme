// "Denemelerim": çekilen deneme fotoğrafları yalnızca bu cihazda, tarayıcının deposunda (IndexedDB)
// saklanır. Hiçbir sunucuya gönderilmez; hesap gelse de fotoğraflar cihazda kalır, yalnızca profile
// bağlanır (aynı cihazda her profilin denemeleri ayrı).

export type DenemeTuru = 'gozluk' | 'yuzuk'

export type Deneme = {
  id: string
  /** Hesapsız çekilenler VARSAYILAN_PROFIL, giriş yapılmışsa seçili profilin id'si */
  profil: string
  /** ISO tarih */
  tarih: string
  tur: DenemeTuru
  /** "Siyah çerçeve · Numaralı cam" gibi */
  ayrinti: string
  foto: Blob
}

export const VARSAYILAN_PROFIL = 'varsayilan'

const VERITABANI = 'sanal-urun-deneme'
const DEPO = 'denemeler'

export const TUR_ADI: Record<DenemeTuru, string> = { gozluk: 'Gözlük', yuzuk: 'Yüzük' }

export function depoVarMi() {
  return typeof indexedDB !== 'undefined'
}

function ac(): Promise<IDBDatabase> {
  return new Promise((cozum, red) => {
    const istek = indexedDB.open(VERITABANI, 1)
    istek.onupgradeneeded = () => {
      const db = istek.result
      if (!db.objectStoreNames.contains(DEPO)) {
        const depo = db.createObjectStore(DEPO, { keyPath: 'id' })
        depo.createIndex('profil', 'profil')
      }
    }
    istek.onsuccess = () => cozum(istek.result)
    istek.onerror = () => red(istek.error)
  })
}

async function islem<T>(mod: IDBTransactionMode, is: (d: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await ac()
  try {
    return await new Promise<T>((cozum, red) => {
      const tx = db.transaction(DEPO, mod)
      const istek = is(tx.objectStore(DEPO))
      // Yazma işleminde sonuç, işlem tamamen bitince geçerli sayılır
      tx.oncomplete = () => cozum(istek.result)
      tx.onerror = () => red(tx.error ?? istek.error)
      tx.onabort = () => red(tx.error ?? new DOMException('İşlem iptal edildi', 'AbortError'))
    })
  } finally {
    db.close()
  }
}

function yeniId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export async function denemeEkle(
  d: Omit<Deneme, 'id' | 'tarih' | 'profil'> & { profil?: string },
): Promise<Deneme> {
  const kayit: Deneme = { id: yeniId(), tarih: new Date().toISOString(), profil: VARSAYILAN_PROFIL, ...d }
  // Tarayıcıdan, yer darlığında bu verileri kendiliğinden silmemesini iste (izin vermeyebilir)
  void navigator.storage?.persist?.().catch(() => {})
  await islem('readwrite', (s) => s.add(kayit))
  return kayit
}

export async function denemeleriGetir(profil = VARSAYILAN_PROFIL): Promise<Deneme[]> {
  const hepsi = await islem<Deneme[]>('readonly', (s) => s.index('profil').getAll(profil))
  return yenidenEskiye(hepsi)
}

export async function denemeSil(id: string) {
  await islem('readwrite', (s) => s.delete(id))
}

export async function tumDenemeleriSil(profil = VARSAYILAN_PROFIL) {
  const hepsi = await denemeleriGetir(profil)
  if (!hepsi.length) return
  const db = await ac()
  try {
    await new Promise<void>((cozum, red) => {
      const tx = db.transaction(DEPO, 'readwrite')
      const s = tx.objectStore(DEPO)
      for (const d of hepsi) s.delete(d.id)
      tx.oncomplete = () => cozum()
      tx.onerror = () => red(tx.error)
    })
  } finally {
    db.close()
  }
}

/** Hesapsız çekilen denemeleri bir profile taşı (fotoğraflar yine cihazda kalır). Taşınan sayı döner. */
export async function profileTasi(eski: string, yeni: string) {
  const hepsi = await denemeleriGetir(eski)
  if (!hepsi.length) return 0
  const db = await ac()
  try {
    await new Promise<void>((cozum, red) => {
      const tx = db.transaction(DEPO, 'readwrite')
      const s = tx.objectStore(DEPO)
      for (const d of hepsi) s.put({ ...d, profil: yeni })
      tx.oncomplete = () => cozum()
      tx.onerror = () => red(tx.error)
    })
  } finally {
    db.close()
  }
  return hepsi.length
}

// ---------- Saf yardımcılar (test edilir) ----------

export function yenidenEskiye<T extends { tarih: string }>(liste: T[]): T[] {
  return [...liste].sort((a, b) => (a.tarih < b.tarih ? 1 : a.tarih > b.tarih ? -1 : 0))
}

/** "18 Aralık 2026, 18:25" */
export function tarihYazisi(iso: string) {
  const t = new Date(iso)
  const ay = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'][t.getMonth()]
  const saat = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`
  return `${t.getDate()} ${ay} ${t.getFullYear()}, ${saat}`
}

/** Depo hatası kullanıcıya ne desin */
export function depoHatasi(h: unknown) {
  if (h instanceof DOMException && h.name === 'QuotaExceededError') {
    return 'Cihazda yer kalmadı. Eski denemelerinden bazılarını silip tekrar dene.'
  }
  return 'Deneme kaydedilemedi. Gizli sekmede ya da tarayıcı depolaması kapalıyken kaydedilemeyebilir.'
}
