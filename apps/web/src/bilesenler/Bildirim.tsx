import { createPortal } from 'react-dom'

// Tek tip kısa bildirim: ekranın altından kayarak gelir. Kaybolma süresini çağıran sayfa ayarlar
// (mesajı birkaç saniye sonra boşaltır). Sayfa geçişindeki kaydırma etkisinden etkilenmesin diye body'ye çizilir.
export type BildirimTuru = 'basari' | 'hata'

export default function Bildirim({ mesaj, tur = 'basari' }: { mesaj?: string; tur?: BildirimTuru }) {
  if (!mesaj) return null
  return createPortal(
    <div key={mesaj} className="bildirim cam" data-tur={tur} role={tur === 'hata' ? 'alert' : 'status'}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {tur === 'hata' ? (
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v5M12 16.5v.01" />
          </>
        ) : (
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        )}
      </svg>
      {mesaj}
    </div>,
    document.body,
  )
}
