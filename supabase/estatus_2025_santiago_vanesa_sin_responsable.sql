-- Ítem "Santiago - Vanesa" del ESTATUS 2025: 3 balances con responsable_id =
-- Santiago (inactivo) y responsable2_id = Vanesa -- pero esa Vanesa es la
-- persona activa hoy en el equipo, no la que realmente llevaba estos balances
-- en 2025 (esa Vanesa y Santiago dejaron de trabajar en el estudio en 2025 y
-- no tienen una fila propia en liquidadoras). Decisión de Matías (02-dic):
-- vaciar el responsable en los 3 -- es el dato real (nadie del equipo actual
-- los llevó) y en el caso de CISCLA TEXTIL (todavía pendiente, no finalizado)
-- esto lo hace aparecer como "sin asignar" para que alguien lo retome.
-- 3 AES y CONFECCIONES TEXT. SRL ya están Finalizados (EECC en ARCA), así que
-- `estado` no cambia -- queda igual sin responsable.

-- 3 AES (CUIT 30711228272) -- ya finalizado, no cambia `estado`
update balances b set
  responsable_id = null,
  responsable2_id = null,
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30711228272' and b.anio_fiscal = 2025
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.responsable2_id;

-- CISCLA TEXTIL (CUIT 30716604507) -- todavía pendiente -> pasa a sin_asignar
update balances b set
  responsable_id = null,
  responsable2_id = null,
  estado = 'sin_asignar',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30716604507' and b.anio_fiscal = 2025
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.responsable2_id;

-- CONFECCIONES TEXT. S.R.L. (CUIT 30714876674) -- ya finalizado, no cambia `estado`
update balances b set
  responsable_id = null,
  responsable2_id = null,
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30714876674' and b.anio_fiscal = 2025
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.responsable2_id;
