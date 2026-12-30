// Hesap oluştururken ve yeni şifre belirlerken şifrenin altında görünür:
// kurallar (8 karakter, harf, rakam) tek tek işaretlenir, altında 4 parçalı güç çubuğu.

import { sifreGucu, sifreKurallari, EN_AZ_SIFRE } from './hesap'

const RENK = ['var(--dar)', 'var(--dar)', 'var(--bol)', 'var(--uygun)', 'var(--uygun)']

export default function SifreGucuGostergesi({ sifre, eposta = '' }: { sifre: string; eposta?: string }) {
  const k = sifreKurallari(sifre)
  const g = sifreGucu(sifre, eposta)
  const maddeler = [
    { tamam: k.uzunluk, metin: `En az ${EN_AZ_SIFRE} karakter` },
    { tamam: k.harf, metin: 'En az bir harf' },
    { tamam: k.rakam, metin: 'En az bir rakam' },
  ]
  return (
    <div className="sifre-gucu">
      <ul className="sifre-kurallar">
        {maddeler.map((m) => (
          <li key={m.metin} data-tamam={m.tamam}>
            <span aria-hidden="true">{m.tamam ? '✓' : '•'}</span>
            {m.metin}
            <span className="gizli">{m.tamam ? ' (tamam)' : ' (eksik)'}</span>
          </li>
        ))}
      </ul>
      {sifre.length > 0 && (
        <div className="sifre-cubuk-satir" aria-live="polite">
          <span className="sifre-cubuk" aria-hidden="true">
            {[1, 2, 3, 4].map((i) => (
              <span key={i} style={{ background: i <= g.puan ? RENK[g.puan] : undefined }} />
            ))}
          </span>
          <small style={{ color: RENK[g.puan] }}>Şifre gücü: {g.etiket}</small>
        </div>
      )}
    </div>
  )
}
