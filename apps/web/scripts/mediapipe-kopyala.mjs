// MediaPipe wasm dosyalarını node_modules'tan public/mediapipe'a kopyalar.
// npm run dev / build öncesi kendiliğinden çalışır (package.json: predev, prebuild).
// Kopyalar repoya girmez (.gitignore); paket sürümü değişince kendiliğinden yenilenir.
import { cpSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const kok = join(dirname(fileURLToPath(import.meta.url)), '..')
const kaynak = join(kok, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm')
const hedef = join(kok, 'public', 'mediapipe')

if (!existsSync(kaynak)) {
  console.warn('[mediapipe] wasm bulunamadı, önce npm install çalıştırın. İnternetteki kopya kullanılacak.')
} else {
  cpSync(kaynak, hedef, { recursive: true })
  console.log('[mediapipe] wasm dosyaları public/mediapipe içine kopyalandı')
}
