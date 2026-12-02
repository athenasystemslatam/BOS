-- Corrección del fix anterior (estatus_2025_santiago_vanesa_sin_responsable.sql):
-- no hacía falta vaciar responsable_id -- ya apuntaba a un "Santiago" inactivo
-- que es un registro distinto y correcto (sin colisión). El problema real era
-- solo responsable2_id, que apuntaba a la "Vanesa" ACTIVA hoy -- persona
-- distinta a la que realmente llevaba estos balances en 2025. Ahora: se crea
-- un registro propio para esa Vanesa que ya no trabaja en el estudio (inactiva,
-- "Vanesa (ex)" para no confundirla con la actual) y se restaura el responsable
-- en los 3 balances, sin perder el dato histórico de quién los llevó.

-- 1) Crear el registro de la Vanesa que ya no está (inactiva, sin mail)
insert into liquidadoras (nombre, rol, activa)
values ('Vanesa (ex)', 'liquidadora', false);

-- 2) Restaurar responsable_id (Santiago, inactivo, ya existía) y
--    responsable2_id (la nueva "Vanesa (ex)") en los 3 balances 2025.
--    CISCLA TEXTIL vuelve a "asignado" (tiene responsable otra vez); los
--    otros dos ya están Finalizados y no cambian de estado.

-- 3 AES (CUIT 30711228272)
update balances b set
  responsable_id = '7b18daea-aeda-4799-a92f-b6c34c59f7f6',
  responsable2_id = (select id from liquidadoras where nombre = 'Vanesa (ex)'),
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30711228272' and b.anio_fiscal = 2025
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.responsable2_id;

-- CISCLA TEXTIL (CUIT 30716604507) -- vuelve a asignado
update balances b set
  responsable_id = '7b18daea-aeda-4799-a92f-b6c34c59f7f6',
  responsable2_id = (select id from liquidadoras where nombre = 'Vanesa (ex)'),
  estado = 'asignado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30716604507' and b.anio_fiscal = 2025
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.responsable2_id;

-- CONFECCIONES TEXT. S.R.L. (CUIT 30714876674)
update balances b set
  responsable_id = '7b18daea-aeda-4799-a92f-b6c34c59f7f6',
  responsable2_id = (select id from liquidadoras where nombre = 'Vanesa (ex)'),
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30714876674' and b.anio_fiscal = 2025
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.responsable2_id;
