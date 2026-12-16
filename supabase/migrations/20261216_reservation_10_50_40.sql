-- EventCrafter: reservation marketplace et echeancier client 10/50/40.
-- Colonnes additives pour conserver le nom du service, la date et l'heure,
-- et identifier chaque justificatif par echeance.
alter table public.booking
  add column if not exists service_title text,
  add column if not exists event_time time,
  add column if not exists installment_plan text;

alter table public.payment_proof
  add column if not exists installment_number smallint,
  add column if not exists installment_label text;

create index if not exists payment_proof_booking_created_idx
  on public.payment_proof (booking_id, created_date desc)
  where booking_id is not null;
