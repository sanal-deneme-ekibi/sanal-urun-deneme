import { useOlculer } from '../olcu/OlcuBaglami'
import { SAC_RENKLERI, SAC_STILLERI, sacSec, useSac } from '../avatar/sac'

// Avatarın saç modeli ve rengi. Kadın ve erkeğin seçimi ayrı tutulur.
export default function SacSecici() {
  const { model } = useOlculer()
  const { stil, renk } = useSac(model)
  return (
    <div className="sac-secici">
      <div role="group" aria-label="Saç modeli" className="sac-stiller">
        {Object.entries(SAC_STILLERI[model]).map(([ad, etiket]) => (
          <button key={ad} type="button" aria-pressed={ad === stil} onClick={() => sacSec(model, { stil: ad })}>
            {etiket}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Saç rengi" className="renkler">
        {SAC_RENKLERI.map((r) => (
          <button
            key={r.renk}
            type="button"
            aria-label={r.ad}
            title={r.ad}
            aria-pressed={r.renk === renk}
            onClick={() => sacSec(model, { renk: r.renk })}
            style={{ background: r.renk }}
          />
        ))}
      </div>
    </div>
  )
}
