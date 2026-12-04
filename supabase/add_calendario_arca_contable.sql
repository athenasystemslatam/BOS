-- Calendario ARCA de Contable (04-dic-2026): fechas oficiales de ARCA,
-- copiadas a mano por Hector, como alternativa a la regla general de
-- vencimientos (ítem 91). Aditivo: no toca ninguna tabla existente. Por
-- default todo sigue usando la regla de siempre (fuentes_vto en
-- objetivos_area.config, apagado hasta que se prenda a propósito en
-- Productividad → Configuración).
-- No confundir con la tabla "calendario_arca" (Monotributo, 17-nov-2026):
-- es otra funcionalidad, nombres distintos a propósito.

-- Ganancias: depende del mes de cierre + grupo de CUIT. Balance se calcula
-- a partir de esta misma fecha (mes siguiente, último día hábil) y no
-- necesita tabla propia.
create table if not exists calendario_arca_ganancias (
  id uuid primary key default gen_random_uuid(),
  cierre_anio smallint not null,
  cierre_mes smallint not null,
  grupo_cuit text not null check (grupo_cuit in ('0-3','4-6','7-9')),
  fecha_vencimiento date not null,
  creado_en timestamptz not null default now(),
  unique (cierre_anio, cierre_mes, grupo_cuit)
);
alter table calendario_arca_ganancias enable row level security;

-- F.899 y F.657 son anuales, no dependen del mes de cierre del cliente —
-- confirmado con los datos de Hector (dic-2026). anio_fiscal es el mismo
-- que usa la tabla balances (el lote de generación, no el año calendario).
create table if not exists calendario_arca_anual (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('f899', 'f657')),
  anio_fiscal smallint not null,
  grupo_cuit text not null check (grupo_cuit in ('0-3','4-6','7-9')),
  fecha_vencimiento date not null,
  creado_en timestamptz not null default now(),
  unique (tipo, anio_fiscal, grupo_cuit)
);
alter table calendario_arca_anual enable row level security;
