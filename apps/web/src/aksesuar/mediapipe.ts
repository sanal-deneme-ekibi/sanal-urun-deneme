// MediaPipe Tasks Vision ortak ayarları. Yüz (gözlük) ve el (yüzük) aynı wasm dosyalarını kullanır.
//
// Dosyalar önce uygulamanın kendi içinden aranır, yoksa internetten (CDN) indirilir:
//   wasm     → public/mediapipe/  (npm run dev / build öncesi node_modules'tan kendiliğinden kopyalanır)
//   modeller → public/modeller/   (bir kez indirilip repoya konur, bkz. public/modeller/README.md)
// Böylece sunumda internet yavaş ya da kapalı olsa da deneme açılır.
//
// Sürüm package.json'daki @mediapipe/tasks-vision ile birebir aynı olmalı (1.2.0): wasm ile
// paket uyuşmazsa "ASM_CONSTS[code] is not a function" hatası çıkıyor.

import { FilesetResolver } from '@mediapipe/tasks-vision'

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
