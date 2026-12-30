import { Link } from 'react-router'
import AltBilgi from '../bilesenler/AltBilgi'

// Yanlış ya da eski bir adrese gelindiğinde boş ekran yerine bu sayfa görünür
export default function BulunamadiSayfasi() {
  return (
    <div className="giris-sayfa">
      <section className="bulunamadi">
        <img src={`${import.meta.env.BASE_URL}giysee-isaret.png`} width="72" height="72" alt="" />
        <span className="etiket">404</span>
        <h1>Bu sayfayı bulamadık</h1>
        <p>Adres yanlış yazılmış ya da sayfa taşınmış olabilir.</p>
        <div className="bulunamadi-dugmeler">
          <Link to="/olculer" className="dugme">
            Ölçülerime git
          </Link>
          <Link to="/tanitim" className="dugme-ikincil">
            Tanıtım sayfası
          </Link>
        </div>
      </section>
      <AltBilgi />
    </div>
  )
}
