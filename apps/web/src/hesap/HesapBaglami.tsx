// Oturum ve profiller bütün ekranlarda ortak.
//
// Supabase tanımlı değilse (ya da kullanıcı giriş yapmadıysa) hesap yoktur: uygulama eskisi gibi
// ölçüleri bu tarayıcıda saklar, denemeler "varsayilan" profile yazılır.
// Giriş yapılınca profiller veri tabanından (profiles) gelir; seçili profil bu cihazda hatırlanır.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Profil } from './hesap'
import type { Model } from '../olcu/kalibrasyon'

type KayitBilgisi = { ad: string; model: Model; eposta: string; sifre: string }

type Baglam = {
  /** Supabase tanımlı mı (değilse giriş düğmeleri hiç görünmez) */
  hesapVar: boolean
  /** Oturum durumu okunurken true */
  hazirlaniyor: boolean
  kullanici: User | null
  profiller: Profil[]
  aktifProfil: Profil | null
  /** Şifre sıfırlama bağlantısıyla gelindiyse yeni şifre istenir */
  sifreYenileniyor: boolean
  girisYap: (eposta: string, sifre: string) => Promise<void>
  /** 'girildi': hemen oturum açıldı · 'dogrula': e-posta doğrulaması bekleniyor */
  kayitOl: (b: KayitBilgisi) => Promise<'girildi' | 'dogrula'>
  sifreSifirla: (eposta: string) => Promise<void>
  sifreYenile: (yeni: string) => Promise<void>
  cikisYap: () => Promise<void>
  profilSec: (id: string) => void
  profilEkle: (ad: string, model: Model) => Promise<Profil>
  profilModeliDegistir: (id: string, model: Model) => Promise<void>
}

const HesapBaglami = createContext<Baglam | null>(null)

const AKTIF_ANAHTARI = (kullaniciId: string) => `sanal-urun-deneme.aktif-profil.${kullaniciId}`

function aktifOku(kullaniciId: string) {
  try {
    return localStorage.getItem(AKTIF_ANAHTARI(kullaniciId))
  } catch {
    return null
  }
}
function aktifYaz(kullaniciId: string, id: string) {
  try {
    localStorage.setItem(AKTIF_ANAHTARI(kullaniciId), id)
  } catch {
    // depolama kapalıysa seçim yalnızca bu açılışta hatırlanır
  }
}

type ProfilSatiri = { id: string; ad: string; cinsiyet: Model }
const profileCevir = (s: ProfilSatiri): Profil => ({ id: s.id, ad: s.ad, model: s.cinsiyet })

export function HesapSaglayici({ children }: { children: ReactNode }) {
  const [hazirlaniyor, setHazirlaniyor] = useState(supabase !== null)
  const [kullanici, setKullanici] = useState<User | null>(null)
  // Profiller kime aitse onun id'siyle tutulur; çıkış yapılınca ayrıca temizlemeye gerek kalmaz
  const [profilDurumu, setProfilDurumu] = useState<{ sahip: string; liste: Profil[]; aktif: string | null }>({ sahip: '', liste: [], aktif: null })
  const gecerli = kullanici && profilDurumu.sahip === kullanici.id
  const profiller = useMemo(() => (gecerli ? profilDurumu.liste : []), [gecerli, profilDurumu.liste])
  const aktifId = gecerli ? profilDurumu.aktif : null
  const [sifreYenileniyor, setSifreYenileniyor] = useState(false)

  // Oturum: açılışta mevcut oturumu oku, sonra değişiklikleri dinle
  useEffect(() => {
    if (!supabase) return
    let iptal = false
    void supabase.auth.getSession().then(({ data }) => {
      if (iptal) return
      setKullanici(data.session?.user ?? null)
      setHazirlaniyor(false)
    })
    const { data } = supabase.auth.onAuthStateChange((olay, oturum) => {
      setKullanici(oturum?.user ?? null)
      if (olay === 'PASSWORD_RECOVERY') setSifreYenileniyor(true)
    })
    return () => {
      iptal = true
      data.subscription.unsubscribe()
    }
  }, [])

  // Kullanıcı değişince profilleri getir; hiç profil yoksa kayıtta verilen bilgiyle ilkini oluştur
  useEffect(() => {
    if (!supabase || !kullanici) return
    let iptal = false
    const yukle = async () => {
      const { data, error } = await supabase!.from('profiles').select('id, ad, cinsiyet').order('created_at')
      if (error || iptal) return
      let liste = (data as ProfilSatiri[]).map(profileCevir)
      if (!liste.length) {
        const meta = kullanici.user_metadata as { ad?: string; model?: Model }
        const { data: yeni, error: h } = await supabase!
          .from('profiles')
          .insert({ owner_id: kullanici.id, ad: meta.ad?.trim() || 'Ben', cinsiyet: meta.model ?? 'kadin' })
          .select('id, ad, cinsiyet')
          .single()
        if (h || iptal) return
        liste = [profileCevir(yeni as ProfilSatiri)]
      }
      const kayitli = aktifOku(kullanici.id)
      setProfilDurumu({ sahip: kullanici.id, liste, aktif: liste.some((p) => p.id === kayitli) ? kayitli : liste[0].id })
    }
    void yukle()
    return () => {
      iptal = true
    }
  }, [kullanici])

  const girisYap = useCallback(async (eposta: string, sifre: string) => {
    if (!supabase) throw new Error('Hesap kapalı')
    const { error } = await supabase.auth.signInWithPassword({ email: eposta.trim(), password: sifre })
    if (error) throw error
  }, [])

  const kayitOl = useCallback(async ({ ad, model, eposta, sifre }: KayitBilgisi) => {
    if (!supabase) throw new Error('Hesap kapalı')
    const { data, error } = await supabase.auth.signUp({
      email: eposta.trim(),
      password: sifre,
      // Ad ve avatar, ilk profil oluşturulurken kullanılır (e-posta doğrulaması sonrası da)
      options: { data: { ad: ad.trim(), model }, emailRedirectTo: `${location.origin}/olculer` },
    })
    if (error) throw error
    return data.session ? 'girildi' : 'dogrula'
  }, [])

  const sifreSifirla = useCallback(async (eposta: string) => {
    if (!supabase) throw new Error('Hesap kapalı')
    const { error } = await supabase.auth.resetPasswordForEmail(eposta.trim(), {
      redirectTo: `${location.origin}/giris`,
    })
    if (error) throw error
  }, [])

  const sifreYenile = useCallback(async (yeni: string) => {
    if (!supabase) throw new Error('Hesap kapalı')
    const { error } = await supabase.auth.updateUser({ password: yeni })
    if (error) throw error
    setSifreYenileniyor(false)
  }, [])

  const cikisYap = useCallback(async () => {
    await supabase?.auth.signOut()
  }, [])

  const profilSec = useCallback(
    (id: string) => {
      setProfilDurumu((d) => ({ ...d, aktif: id }))
      if (kullanici) aktifYaz(kullanici.id, id)
    },
    [kullanici],
  )

  const profilEkle = useCallback(
    async (ad: string, model: Model) => {
      if (!supabase || !kullanici) throw new Error('Giriş yapılmadı')
      const { data, error } = await supabase
        .from('profiles')
        .insert({ owner_id: kullanici.id, ad: ad.trim(), cinsiyet: model })
        .select('id, ad, cinsiyet')
        .single()
      if (error) throw error
      const p = profileCevir(data as ProfilSatiri)
      setProfilDurumu((d) => ({ ...d, liste: [...d.liste, p], aktif: p.id }))
      aktifYaz(kullanici.id, p.id)
      return p
    },
    [kullanici],
  )

  const profilModeliDegistir = useCallback(async (id: string, model: Model) => {
    if (!supabase) return
    setProfilDurumu((d) => ({ ...d, liste: d.liste.map((p) => (p.id === id ? { ...p, model } : p)) }))
    await supabase.from('profiles').update({ cinsiyet: model }).eq('id', id)
  }, [])

  const deger = useMemo<Baglam>(
    () => ({
      hesapVar: supabase !== null,
      hazirlaniyor,
      kullanici,
      profiller,
      aktifProfil: profiller.find((p) => p.id === aktifId) ?? null,
      sifreYenileniyor,
      girisYap,
      kayitOl,
      sifreSifirla,
      sifreYenile,
      cikisYap,
      profilSec,
      profilEkle,
      profilModeliDegistir,
    }),
    [hazirlaniyor, kullanici, profiller, aktifId, sifreYenileniyor, girisYap, kayitOl, sifreSifirla, sifreYenile, cikisYap, profilSec, profilEkle, profilModeliDegistir],
  )

  return <HesapBaglami.Provider value={deger}>{children}</HesapBaglami.Provider>
}

export function useHesap(): Baglam {
  const b = useContext(HesapBaglami)
  if (!b) throw new Error('useHesap, HesapSaglayici içinde kullanılmalı')
  return b
}
