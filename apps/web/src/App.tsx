import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router'
import type { ReactNode } from 'react'
import Menu from './bilesenler/Menu'
import OlculerSayfasi from './olcu/OlculerSayfasi'
import AksesuarSayfasi from './aksesuar/AksesuarSayfasi'
import YakindaSayfasi from './ekranlar/YakindaSayfasi'
import KarsilamaSayfasi, { tanitimGoruldu } from './ekranlar/KarsilamaSayfasi'
import DenemeSayfasi from './kiyafet/DenemeSayfasi'
import { OlcuSaglayici } from './olcu/OlcuBaglami'
import { UrunSaglayici } from './urun/UrunBaglami'
import UrunEkleSayfasi from './urun/UrunEkleSayfasi'
import DenemelerimSayfasi from './denemeler/DenemelerimSayfasi'
import GirisSayfasi from './hesap/GirisSayfasi'
import AydinlatmaSayfasi from './hesap/AydinlatmaSayfasi'
import { HesapSaglayici, useHesap } from './hesap/HesapBaglami'
import { baslangicYolu, hesapsizSecildi } from './hesap/baslangic'
import BulunamadiSayfasi from './ekranlar/BulunamadiSayfasi'

// İlk girişte tanıtım, sonra giriş ekranı; giriş yapmış ya da hesapsız devam etmiş kullanıcı
// doğrudan Ölçülerim'e gider (tanıtım markadan açılır). Kurallar: hesap/baslangic.ts
function Baslangic() {
  const { hesapVar, hazirlaniyor, kullanici } = useHesap()
  // Oturum okunurken bekle, yoksa giriş yapmış kullanıcı bir an giriş ekranını görür
  if (hazirlaniyor) return null
  const yol = baslangicYolu({ tanitimGoruldu: tanitimGoruldu(), hesapVar, girisli: !!kullanici, hesapsiz: hesapsizSecildi() })
  return yol === '/tanitim' ? <KarsilamaSayfasi /> : <Navigate to={yol} replace />
}

// Sayfa değişince içerik hafifçe solarak ve birkaç piksel kayarak gelir (index.css: .sayfa-gecis).
// Yalnızca adres yolu değişince; ?tur= gibi ayar değişikliklerinde sayfa yeniden kurulmaz.
function SayfaGecisi({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  return (
    <div key={pathname} className="sayfa-gecis">
      {children}
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <HesapSaglayici>
      <OlcuSaglayici>
      <UrunSaglayici>
      <div className="kabuk">
        <Menu />
        <main className="kabuk-icerik">
          <SayfaGecisi>
          <Routes>
            <Route path="/" element={<Baslangic />} />
            <Route path="/tanitim" element={<KarsilamaSayfasi />} />
            <Route path="/olculer" element={<OlculerSayfasi />} />
            <Route path="/kiyafet" element={<DenemeSayfasi />} />
            <Route path="/kiyafet/ekle" element={<UrunEkleSayfasi />} />
            <Route path="/aksesuar" element={<AksesuarSayfasi />} />
            <Route path="/denemelerim" element={<DenemelerimSayfasi />} />
            <Route path="/giris" element={<GirisSayfasi />} />
            <Route path="/aydinlatma" element={<AydinlatmaSayfasi />} />
            {/* Eski adres: yer imleri bozulmasın */}
            <Route path="/gozluk" element={<Navigate to="/aksesuar" replace />} />
            <Route
              path="/favori"
              element={<YakindaSayfasi baslik="Favoriler" aciklama="Kaydedilen ürünler burada listelenecek (2. dönem)." />}
            />
            <Route path="*" element={<BulunamadiSayfasi />} />
          </Routes>
          </SayfaGecisi>
        </main>
      </div>
      </UrunSaglayici>
      </OlcuSaglayici>
      </HesapSaglayici>
    </BrowserRouter>
  )
}
