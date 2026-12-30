create table perfiles (id uuid primary key references auth.users on delete cascade, email text not null);
create table entrenadores (user_id uuid primary key references auth.users on delete cascade);
create table reservas (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  email text not null,
  plan text not null, pista text not null, lugar text not null,
  objetivos text[] not null, otros text,
  edad int not null check (edad between 5 and 99),
  club text not null, categoria text not null,
  fecha date not null, hora text not null, notas text,
  estado text not null default 'Pendiente' check (estado in ('Pendiente','Confirmada','Cancelada')),
  creada timestamptz not null default now()
);
create unique index hora_unica on reservas (fecha, hora) where estado <> 'Cancelada';

create function nuevo_perfil() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.perfiles values (new.id, new.email); return new; end $$;
create trigger al_registrarse after insert on auth.users for each row execute function nuevo_perfil();

create function es_entrenador() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.entrenadores where user_id = auth.uid()) $$;
create function horas_ocupadas() returns table (fecha date, hora text) language sql stable security definer set search_path = '' as
$$ select fecha, hora from public.reservas where estado <> 'Cancelada' and fecha >= current_date $$;

alter table perfiles enable row level security;
alter table entrenadores enable row level security;
alter table reservas enable row level security;

revoke all on perfiles, entrenadores, reservas from anon, authenticated;
grant select on perfiles to authenticated;
grant select, insert on reservas to authenticated;
grant update (estado) on reservas to authenticated;

create policy ver_perfil on perfiles for select to authenticated using (id = auth.uid() or es_entrenador());
create policy ver on reservas for select to authenticated using (user_id = auth.uid() or es_entrenador());
create policy crear on reservas for insert to authenticated
  with check (user_id = auth.uid() and estado = 'Pendiente' and email = auth.jwt()->>'email');
create policy gestionar on reservas for update to authenticated using (es_entrenador()) with check (es_entrenador());
create policy cancelar on reservas for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and estado = 'Cancelada');
