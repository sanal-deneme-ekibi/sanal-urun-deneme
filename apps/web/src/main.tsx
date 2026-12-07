import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { temaOku, temaUygula } from './bilesenler/tema'
import { onYukle } from './aksesuar/mediapipe'

// Kayıtlı tema seçimi ilk çizimden önce uygulanır (açılışta yanlış temanın görünüp değişmesin diye)
temaUygula(temaOku())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Gözlük ve yüzük dosyaları arka planda inmeye başlasın (Aksesuar açılınca beklenmesin)
onYukle()
