// MediaPipe Tasks Vision ortak ayarları. Yüz (gözlük) ve el (yüzük) aynı wasm dosyalarını kullanır.
//
// Dosyalar önce uygulamanın kendi içinden aranır, yoksa internetten (CDN) indirilir:
//   wasm     → public/mediapipe/  (npm run dev / build öncesi node_modules'tan kendiliğinden kopyalanır)
//   modeller → public/modeller/   (bir kez indirilip repoya konur, bkz. public/modeller/README.md)
// Böylece sunumda internet yavaş ya da kapalı olsa da deneme açılır.
//
// Sürüm package.json'daki @mediapipe/tasks-vision ile birebir aynı olmalı (1.2.0): wasm ile
// paket uyuşmazsa "ASM_CONSTS[code] is not a function" hatası çıkıyor.

import { FaceLandmarker, FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'

const TABAN = import.meta.env.BASE_URL

const WASM = {
  yerel: `${TABAN}mediapipe`,
  uzak: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.0/wasm',
}

export const EL_MODELI = {
  yerel: `${TABAN}modeller/hand_landmarker.task`,
  uzak: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
}

export const YUZ_MODELI = {
  yerel: `${TABAN}modeller/face_landmarker.task`,
  uzak: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
}

/**
 * Dosya uygulamanın içinde varsa yerel adresi, yoksa internetteki adresi verir.
 * Vite olmayan dosya için de 200 ile index.html döndürür; bu yüzden içerik türüne de bakıyoruz.
 */
export async function adresSec(dosya: { yerel: string; uzak: string }, deneme = dosya.yerel): Promise<string> {
  try {
    const r = await fetch(deneme, { method: 'HEAD' })
    if (r.ok && !(r.headers.get('content-type') ?? '').includes('text/html')) return dosya.yerel
  } catch {
    // yerelde yok, internetten denenecek
  }
  return dosya.uzak
}

let dosyalar: ReturnType<typeof FilesetResolver.forVisionTasks> | null = null

export function visionDosyalari() {
  dosyalar ??= adresSec(WASM, `${WASM.yerel}/vision_wasm_internal.js`).then((a) => FilesetResolver.forVisionTasks(a))
  return dosyalar
}

// ---------------------------------------------------------------------------
// Modeller bir kez kurulur ve Aksesuar ekranı açıkken çalışma belleğinde (RAM) tutulur.
// Kamera değişince ya da Gözlük ↔ Yüzük geçişinde baştan yüklenmez.
// Ekrandan çıkılınca BIRAKMA_SURESI sonra bellekten silinir (telefonda yer kaplamasın); o süre içinde
// geri dönülürse silinmez, beklemeden açılır. Telefona kalıcı bir şey yazılmaz.

export const BIRAKMA_SURESI = 30_000
let birakmaZamanlayici: ReturnType<typeof setTimeout> | null = null

function birakmayiIptalEt() {
  if (birakmaZamanlayici) clearTimeout(birakmaZamanlayici)
  birakmaZamanlayici = null
}

/** İki modeli de hemen kapatıp belleği boşaltır */
export function takipcileriBirak() {
  birakmayiIptalEt()
  const eski = [yuz, el]
  yuz = el = null
  for (const s of eski) s?.then((t) => t.close()).catch(() => {})
}

/** Aksesuar ekranından çıkarken çağrılır: biraz bekleyip modelleri bellekten siler */
export function sonraBirak(ms = BIRAKMA_SURESI) {
  birakmayiIptalEt()
  birakmaZamanlayici = setTimeout(takipcileriBirak, ms)
}

let yuz: Promise<FaceLandmarker> | null = null
let el: Promise<HandLandmarker> | null = null

/** Kurulum başarısız olursa önbellekte bozuk söz kalmasın, sonraki denemede yeniden kurulsun */
function tekrarDenenebilir<T>(soz: Promise<T>, sifirla: () => void): Promise<T> {
  soz.catch(sifirla)
  return soz
}

export function yuzTakipcisi(): Promise<FaceLandmarker> {
  birakmayiIptalEt()
  yuz ??= tekrarDenenebilir(
    Promise.all([visionDosyalari(), adresSec(YUZ_MODELI)]).then(([d, adres]) =>
      FaceLandmarker.createFromOptions(d, {
        baseOptions: { modelAssetPath: adres, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numFaces: 1,
      }),
    ),
    () => (yuz = null),
  )
  return yuz
}

export function elTakipcisi(): Promise<HandLandmarker> {
  birakmayiIptalEt()
  el ??= tekrarDenenebilir(
    Promise.all([visionDosyalari(), adresSec(EL_MODELI)]).then(([d, adres]) =>
      HandLandmarker.createFromOptions(d, {
        baseOptions: { modelAssetPath: adres, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.6,
        minTrackingConfidence: 0.5,
      }),
    ),
    () => (el = null),
  )
  return el
}

/**
 * Uygulama açılıp boşta kalınca büyük dosyaları arka planda indirmeye başlar (tarayıcı önbelleğine).
 * Model kurulmaz, yalnızca dosyalar iner; böylece Aksesuar açıldığında beklenen süre kısalır ve
 * Ölçülerim ekranındaki 3B sahne yavaşlamaz.
 */
export function onYukle() {
  const indir = async () => {
    for (const dosya of [WASM, YUZ_MODELI, EL_MODELI]) {
      try {
        const adres =
          dosya === WASM
            ? (await adresSec(WASM, `${WASM.yerel}/vision_wasm_internal.js`)) + '/vision_wasm_internal.wasm'
            : await adresSec(dosya)
        await fetch(adres, { priority: 'low' } as RequestInit)
      } catch {
        // ön yükleme isteğe bağlı; olmazsa Aksesuar açılınca normal yüklenir
      }
    }
  }
  // 3B sahne her karede çizdiği için tarayıcı hiç "boşta" kalmayabilir: en geç 3 saniye sonra başla
  const bosta = (window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void })
    .requestIdleCallback
  if (bosta) bosta(() => void indir(), { timeout: 3000 })
  else setTimeout(() => void indir(), 2000)
}
