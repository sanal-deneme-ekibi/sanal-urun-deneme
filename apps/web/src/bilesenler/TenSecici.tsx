import { useOlculer } from '../olcu/OlcuBaglami'
import { TEN_DURAKLARI, tenRengi, tenSec, useTen } from '../avatar/ten'

const SERIT = `linear-gradient(90deg, ${TEN_DURAKLARI.map((r) => `rgb(${r.join(', ')})`).join(', ')})`

// Avatarın ten rengi: açıktan koyuya kaydırıcı. Kadın ve erkeğin tonu ayrı tutulur.
export default function TenSecici() {
  const { model } = useOlculer()
  const ton = useTen(model)
  return (
    <div className="ten-secici">
      <label htmlFor="ten-tonu">Ten rengi</label>
      <input
        id="ten-tonu"
        type="range"
        min={0}
        max={100}
        value={ton}
        aria-valuetext={`Açıktan koyuya yüzde ${ton}`}
        onChange={(e) => tenSec(model, Number(e.target.value))}
        style={{ '--serit': SERIT, '--ton': tenRengi(ton) } as React.CSSProperties}
      />
      <span className="ten-uclar" aria-hidden="true">
        <span>Açık</span>
        <span>Koyu</span>
      </span>
    </div>
  )
}
