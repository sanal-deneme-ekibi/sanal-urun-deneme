import { useProgress } from '@react-three/drei'

// Avatar ve kıyafet modelleri inerken sahnenin ortasında: hafifçe nabız atan bir silüet ve
// altında ince ilerleme çubuğu. (Eskiden drei'nin tam ekran "Yükleniyor… %" yazısı vardı.)
export default function YuklemeGostergesi() {
  const { active, progress } = useProgress()
  if (!active) return null
  return (
    <div className="yukleme" role="status" aria-label={`Avatar yükleniyor, yüzde ${Math.round(progress)}`}>
      <svg className="yukleme-siluet" width="70" height="170" viewBox="0 0 70 170" aria-hidden="true">
        <circle cx="35" cy="16" r="12" />
        <path d="M14 38c0-5 4-8 9-8h24c5 0 9 3 9 8l4 50c.4 4-5 5-6 1l-5-36v114c0 5-9 5-9 0V100h-4v67c0 5-9 5-9 0V53l-5 36c-1 4-6.4 3-6-1z" />
      </svg>
      <span className="yukleme-cubuk" aria-hidden="true">
        <span style={{ width: `${Math.max(6, progress)}%` }} />
      </span>
    </div>
  )
}
