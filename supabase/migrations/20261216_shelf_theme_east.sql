-- «شرقي» joins the shelf themes (its images are ready). The Pro rule needs no change: profiles_shelf_theme_guard
-- refuses every theme but wood for a reader without Pro.
alter table public.profiles drop constraint if exists profiles_shelf_theme_check;
alter table public.profiles add constraint profiles_shelf_theme_check
  check (shelf_theme in ('wood', 'najdi', 'hijazi', 'south', 'north', 'east'));
