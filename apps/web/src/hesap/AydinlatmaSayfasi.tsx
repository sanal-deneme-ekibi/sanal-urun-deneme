// KVKK aydınlatma metni: hesap oluştururken onay kutusundan açılır.
// İçerik raporun 6.2 bölümüyle aynı şeyi söyler; biri değişirse öteki de güncellenmeli.

import { useNavigate } from 'react-router'
import AltBilgi from '../bilesenler/AltBilgi'

const BOLUMLER: { baslik: string; maddeler: string[] }[] = [
  {
    baslik: 'Hangi bilgileri topluyoruz',
    maddeler: [
      'Hesap: e-posta adresin ve şifren. Şifren bizde açık hâliyle durmaz, giriş hizmeti tarafından şifrelenerek saklanır.',
      'Profiller: her profil için verdiğin ad ve avatar seçimi (kadın / erkek).',
      'Ölçüler: boy, göğüs, bel ve kalça; istersen kilo, kol boyu ve iç bacak. Bu üçünü girmek zorunlu değildir.',
    ],
  },
  {
    baslik: 'Neyi toplamıyoruz',
    maddeler: [
      'Kamera görüntüsü cihazında işlenir, hiçbir sunucuya gönderilmez.',
      'Çektiğin fotoğraflar ve Denemelerim yalnızca bu cihazda, tarayıcının deposunda durur; hesaba yüklenmez.',
      'Ürün eklerken yüklediğin ürün fotoğrafı, türünü tanımak için yapay zekâ servisimize gönderilir; orada kaydedilmez, tahmin bitince silinir.',
    ],
  },
  {
    baslik: 'Ne için kullanıyoruz',
    maddeler: [
      'Ölçülerini avatara uygulamak ve sana beden önermek için. Hesaplama tarayıcında yapılır.',
      'Ölçülerinin farklı cihazlarda hazır olması ve aile bireyleri için ayrı profiller tutabilmen için.',
      'Bilgilerin reklam, satış ya da başka bir amaçla kullanılmaz, üçüncü kişilerle paylaşılmaz.',
    ],
  },
  {
    baslik: 'Nerede ve nasıl saklanıyor',
    maddeler: [
      'Hesap, profil ve ölçü bilgileri Supabase bulut veri tabanında saklanır.',
      'Satır bazlı güvenlik (RLS) açıktır: her kullanıcı yalnızca kendi kayıtlarını görebilir ve değiştirebilir.',
      'Hesapsız kullanırsan hiçbir bilgi sunucuya gitmez, ölçülerin yalnızca bu cihazda kalır.',
    ],
  },
  {
    baslik: 'Hakların',
    maddeler: [
      '6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) 11. maddesi uyarınca bilgilerinin işlenip işlenmediğini öğrenme, düzeltilmesini ve silinmesini isteme hakkın vardır.',
      'Ölçülerini istediğin an Ölçülerim ekranından değiştirebilirsin. Hesabının tamamen silinmesini proje ekibinden isteyebilirsin.',
    ],
  },
]

export default function AydinlatmaSayfasi() {
  const git = useNavigate()
  return (
    <div className="giris-sayfa">
      <article className="aydinlatma">
        <button type="button" className="dugme-metin" onClick={() => git(-1)}>
          ← Geri dön
        </button>
        <h1>Aydınlatma metni</h1>
        <p className="aydinlatma-giris">
          GiySee (Sanal Ürün Deneme), Erzurum Teknik Üniversitesi Bilgisayar Mühendisliği bitirme projesi olarak geliştirilmektedir.
          Bu metin, hesap oluşturduğunda hangi bilgilerinin nasıl işlendiğini anlatır.
        </p>
        {BOLUMLER.map((b) => (
          <section key={b.baslik}>
            <h2>{b.baslik}</h2>
            <ul>
              {b.maddeler.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </section>
        ))}
      </article>
      <AltBilgi />
    </div>
  )
}
