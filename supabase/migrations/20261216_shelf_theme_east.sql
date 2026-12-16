-- «شرقي»: the sixth shelf theme. Only the list of allowed values grows; the Pro-only guard
-- (profiles_shelf_theme_guard) already covers it, since it blocks every theme but wood.
alter table public.profiles drop constraint if exists profiles_shelf_theme_check;
alter table public.profiles add constraint profiles_shelf_theme_check
  check (shelf_theme in ('wood', 'najdi', 'hijazi', 'south', 'north', 'east'));
