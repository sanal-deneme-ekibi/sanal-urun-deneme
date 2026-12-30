import { Link } from 'react-router'

// Sayfanın en altında küçük bilgi satırı (tanıtım, aydınlatma, bulunamadı sayfaları)
export default function AltBilgi() {
  return (
    <footer className="alt-bilgi">
      <span>
        <b>GiySee</b> · Erzurum Teknik Üniversitesi Bilgisayar Mühendisliği bitirme projesi · 2026
      </span>
      <Link to="/aydinlatma">Aydınlatma metni</Link>
    </footer>
  )
}
