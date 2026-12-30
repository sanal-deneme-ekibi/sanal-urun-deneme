// Kullanıcının ölçüleri ve avatar modeli bütün ekranlarda ortak.
// Ölçülerim ekranında değişen ölçü, Kıyafet ekranındaki avatara da yansır.
//
// Hesapsız: ölçüler yalnızca bu tarayıcıda (localStorage) saklanır.
// Giriş yapılmışsa: seçili profilin ölçüleri veri tabanından (measurements) gelir, değişince
// kısa bir beklemeden sonra yeni satır olarak yazılır (şema geçmişi tutar, en son satır okunur).
// Kol boyu ve iç bacak da aynı satıra yazılır (ikisi de boş kalabilir).

import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { olcuCozucu } from './cozucu'
import type { CozucuSonucu } from './cozucu'
import { KALIBRASYONLAR } from './kalibrasyon'
import type { HedefOlculer, Model, OlcuAdi } from './kalibrasyon'
import { useHesap } from '../hesap/HesapBaglami'
import { supabase } from '../hesap/supabase'
import { aktarmaSorulsunMu, satiraCevir, satirdanCevir, satirGecerli } from '../hesap/hesap'
import type { OlcuSatiri } from '../hesap/hesap'

type Kayit = { model: Model; olculer: Record<Model, HedefOlculer> }

const VARSAYILAN: Kayit = {
  model: 'kadin',
  olculer: {
    kadin: { boy: 165, gogus: 92, bel: 70, kalca: 96 },
    erkek: { boy: 178, gogus: 100, bel: 86, kalca: 100 },
  },
}

const ANAHTAR = 'sanal-urun-deneme.olculer.v1'

function oku(): Kayit {
  try {
    const metin = localStorage.getItem(ANAHTAR)
    if (!metin) return VARSAYILAN
    const kayit = JSON.parse(metin) as Kayit
    if (!kayit.olculer?.kadin || !kayit.olculer?.erkek) return VARSAYILAN
    return kayit
  } catch {
    return VARSAYILAN
  }
}

function yaz(kayit: Kayit) {
  try {
    localStorage.setItem(ANAHTAR, JSON.stringify(kayit))
  } catch {
    // Gizli sekme vb.: kaydedemezsek de uygulama çalışmaya devam eder.
  }
}

type Baglam = {
  model: Model
  olculer: HedefOlculer
  sonuc: CozucuSonucu
  modelSec: (model: Model) => void
  olcuDegistir: (ad: OlcuAdi, deger: number | undefined) => void
  /** Ölçüler nerede saklanıyor */
  kayitYeri: 'cihaz' | 'hesap'
  /** Hesaba yazılıyor mu / yazılamadı mı (Ölçülerim'de küçük durum yazısı için) */
  kayitDurumu: 'kayitli' | 'kaydediliyor' | 'hata' | 'bos'
  /** İlk girişte: bu cihazdaki ölçüler hesaba aktarılsın mı diye sorulacak */
  aktarmaTeklifi: boolean
  aktar: () => void
  aktarmayiReddet: () => void
}

// Kol boyu ve iç bacak eskiden yalnızca cihazda tutuluyordu. Artık hesaba yazılıyor; cihazdaki eski
// değer yalnızca hesaptaki satırda bu iki sütun boşsa okunur, sonra silinir.
const CIHAZ_EK_ANAHTARI = (profilId: string) => `sanal-urun-deneme.olcu-ek.${profilId}`
type CihazEk = Pick<HedefOlculer, 'kol_boyu' | 'ic_bacak'>
function ekOku(profilId: string): CihazEk {
  try {
    return JSON.parse(localStorage.getItem(CIHAZ_EK_ANAHTARI(profilId)) ?? '{}') as CihazEk
  } catch {
    return {}
  }
}
function ekSil(profilId: string) {
  try {
    localStorage.removeItem(CIHAZ_EK_ANAHTARI(profilId))
  } catch {
    // depolama kapalı
  }
}

const YAZMA_BEKLEMESI = 1200

// Aktarma sorusu bir kez sorulur (kabul de ret de hatırlanır)
const AKTARMA_ANAHTARI = (profilId: string) => `sanal-urun-deneme.aktarma-soruldu.${profilId}`
function aktarmaSoruldu(profilId: string) {
  try {
    return localStorage.getItem(AKTARMA_ANAHTARI(profilId)) === '1'
  } catch {
    return false
  }
}

const OlcuBaglami = createContext<Baglam | null>(null)

export function OlcuSaglayici({ children }: { children: ReactNode }) {
  const { aktifProfil, profiller, profilModeliDegistir } = useHesap()
  const [kayit, setKayit] = useState<Kayit>(oku)

  // --- Hesap modu ---
  // Okunan ölçüler hangi profile aitse onunla tutulur (profil değişince eskisi kendiliğinden geçersiz)
  const [okunan, setOkunan] = useState<{ profil: string; olculer: HedefOlculer | null; hesaptaVar: boolean } | null>(null)
  const [aktarmaKapaliProfil, setAktarmaKapaliProfil] = useState<string | null>(null)
  const aktarmaKapat = (id: string) => {
    setAktarmaKapaliProfil(id)
    try {
      localStorage.setItem(AKTARMA_ANAHTARI(id), '1')
    } catch {
      // depolama kapalı
    }
  }
  const [kayitDurumu, setKayitDurumu] = useState<Baglam['kayitDurumu']>('kayitli')
  const bekleyen = useRef<{ zaman: ReturnType<typeof setTimeout>; yaz: () => void } | null>(null)
  const profilId = aktifProfil?.id ?? null
  const guncelOkunan = okunan && okunan.profil === profilId ? okunan : null
  const hesapOlculer = guncelOkunan?.olculer ?? null
  const setHesapOlculer = (o: HedefOlculer) => profilId && setOkunan({ profil: profilId, olculer: o, hesaptaVar: guncelOkunan?.hesaptaVar ?? false })

  // Profil değişince ölçülerini getir
  useEffect(() => {
    if (!supabase || !profilId) return
    let iptal = false
    void supabase
      .from('measurements')
      .select('boy_cm, gogus_cm, bel_cm, kalca_cm, kilo_kg, kol_boyu_cm, ic_bacak_cm')
      .eq('profile_id', profilId)
      .order('created_at', { ascending: false })
      .limit(1)
      .then(({ data, error }) => {
        if (iptal || error) return
        const satir = (data as OlcuSatiri[])[0]
        setOkunan({ profil: profilId, olculer: satir ? satirdanCevir(satir, ekOku(profilId)) : null, hesaptaVar: !!satir })
      })
    return () => {
      iptal = true
    }
  }, [profilId])

  // Profil değişirken ya da sayfa kapanırken bekleyen yazma kaybolmasın
  useEffect(() => {
    return () => {
      const b = bekleyen.current
      if (b) {
        clearTimeout(b.zaman)
        b.yaz()
        bekleyen.current = null
      }
    }
  }, [profilId])

  const hesabaYaz = (id: string, o: HedefOlculer, hemen = false) => {
    // Zorunlu bir ölçü boşken yazma (kullanıcı kutuyu silip yeniden yazıyor olabilir)
    if (!satirGecerli(o)) return
    const yaz = () => {
      bekleyen.current = null
      setKayitDurumu('kaydediliyor')
      void supabase!
        .from('measurements')
        .insert({ profile_id: id, ...satiraCevir(o) })
        .then(({ error }) => {
          setKayitDurumu(error ? 'hata' : 'kayitli')
          if (!error) ekSil(id)
          if (!error) setOkunan((d) => (d && d.profil === id ? { ...d, hesaptaVar: true } : d))
        })
    }
    if (bekleyen.current) clearTimeout(bekleyen.current.zaman)
    if (hemen) return yaz()
    setKayitDurumu('kaydediliyor')
    bekleyen.current = { zaman: setTimeout(yaz, YAZMA_BEKLEMESI), yaz }
  }

  const guncelle = (yeni: Kayit) => {
    setKayit(yeni)
    yaz(yeni)
  }

  const hesapta = !!aktifProfil && !!supabase
  const model: Model = hesapta ? aktifProfil!.model : kayit.model
  const olculer: HedefOlculer = hesapta ? (hesapOlculer ?? VARSAYILAN.olculer[model]) : kayit.olculer[kayit.model]
  // cm → shape key ağırlıkları; modelin kendi kalibrasyonuyla
  const sonuc = useMemo(() => olcuCozucu(olculer, KALIBRASYONLAR[model]), [olculer, model])

  // Okuma bitmeden (guncelOkunan yokken) sorulmaz. Cihazdaki ölçüler hesap sahibinindir, bu yüzden
  // yalnızca ilk profilde (kayıtta açılan) sorulur; sonradan eklenen "Annem" gibi profillerde sorulmaz.
  const aktarmaTeklifi =
    hesapta &&
    !!guncelOkunan &&
    profilId === profiller[0]?.id &&
    aktarmaKapaliProfil !== profilId &&
    !aktarmaSoruldu(profilId!) &&
    hesapOlculer === null &&
    aktarmaSorulsunMu(guncelOkunan.hesaptaVar, kayit.olculer[model], VARSAYILAN.olculer[model])

  const deger: Baglam = {
    model,
    olculer,
    sonuc,
    modelSec: (m) => {
      if (hesapta) void profilModeliDegistir(aktifProfil!.id, m)
      else guncelle({ ...kayit, model: m })
    },
    olcuDegistir: (ad, d) => {
      const yeni = { ...olculer, [ad]: d } as HedefOlculer
      if (d === undefined) delete (yeni as Partial<HedefOlculer>)[ad]
      if (hesapta) {
        setHesapOlculer(yeni)
        hesabaYaz(aktifProfil!.id, yeni)
      } else {
        guncelle({ ...kayit, olculer: { ...kayit.olculer, [kayit.model]: yeni } })
      }
    },
    kayitYeri: hesapta ? 'hesap' : 'cihaz',
    kayitDurumu: !hesapta ? 'kayitli' : kayitDurumu === 'kayitli' && guncelOkunan && !guncelOkunan.hesaptaVar ? 'bos' : kayitDurumu,
    aktarmaTeklifi,
    aktar: () => {
      if (!hesapta) return
      const o = kayit.olculer[model]
      setHesapOlculer(o)
      hesabaYaz(aktifProfil!.id, o, true)
      aktarmaKapat(aktifProfil!.id)
    },
    aktarmayiReddet: () => profilId && aktarmaKapat(profilId),
  }

  return <OlcuBaglami.Provider value={deger}>{children}</OlcuBaglami.Provider>
}

export function useOlculer(): Baglam {
  const b = useContext(OlcuBaglami)
  if (!b) throw new Error('useOlculer, OlcuSaglayici içinde kullanılmalı')
  return b
}
