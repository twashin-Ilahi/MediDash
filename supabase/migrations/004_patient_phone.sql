alter table desk.actor add column if not exists phone text
  check (phone is null or phone ~ '^\+8801[3-9][0-9]{8}$');
