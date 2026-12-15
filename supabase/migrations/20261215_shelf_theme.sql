-- «رفّي» themes: the reader's chosen bookcase. wood is free and the default; the four regional themes come with Pro.
-- The check lists the five themes that have images today; «شرقي» is added here when its images are ready.
alter table public.profiles
  add column if not exists shelf_theme text not null default 'wood'
  check (shelf_theme in ('wood', 'najdi', 'hijazi', 'south', 'north'));

-- A regional theme is saved only for a Pro reader. Runs after profiles_guard (trigger names fire in order),
-- so new.is_pro is already the value the reader is allowed to have. A reader who later loses Pro keeps the
-- saved choice; the app shows wood until Pro is back.
create or replace function public.profiles_shelf_theme_guard()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
begin
  if new.shelf_theme <> 'wood'
     and (tg_op = 'INSERT' or new.shelf_theme is distinct from old.shelf_theme)
     and not new.is_pro and not public.pro_writer() then
    raise exception 'shelf_theme_pro_only' using errcode = '42501';
  end if;
  return new;
end $function$;

drop trigger if exists profiles_shelf_theme_guard on public.profiles;
create trigger profiles_shelf_theme_guard before insert or update of shelf_theme on public.profiles
  for each row execute function public.profiles_shelf_theme_guard();
