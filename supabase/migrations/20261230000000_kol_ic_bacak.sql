-- Kol boyu ve iç bacak da hesaba kaydedilir. İkisi de isteğe bağlıdır, boş kalabilir.
-- Sütunlar panelden eklendi; bu dosya şemayı depoda da aynı tutmak için. Yeniden çalıştırılırsa
-- bir şey değiştirmez.
alter table public.measurements
  add column if not exists kol_boyu_cm numeric(5, 1) check (kol_boyu_cm > 0),
  add column if not exists ic_bacak_cm numeric(5, 1) check (ic_bacak_cm > 0);
