// Supabase istemcisi. Adres ve açık (anon/publishable) anahtar apps/web/.env.local içinden gelir:
//   VITE_SUPABASE_URL=...
//   VITE_SUPABASE_ANON_KEY=...
// Tanımlı değilse istemci yoktur ve uygulama hesapsız çalışır (ölçüler bu tarayıcıda saklanır).
// Açık anahtar yalnızca tablolarda RLS açıkken güvenlidir; service_role anahtarı asla buraya konmaz.

import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'

const adres = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anahtar = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase: SupabaseClient | null = adres && anahtar ? createClient(adres, anahtar) : null

export const hesapVar = supabase !== null
