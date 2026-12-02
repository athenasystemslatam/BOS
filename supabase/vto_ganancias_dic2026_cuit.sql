-- Fecha real de ARCA para el vencimiento de Ganancias (F.713, Personas
-- Jurídicas) de diciembre/2026, para los 3 balances con cierre julio/2026.
-- Dato pasado por Hector (hermano de Matías, trabaja en el estudio) desde la
-- Agenda de Vencimientos oficial de ARCA (seti.afip.gob.ar), según
-- terminación de CUIT: 0-1-2-3 -> 14/12, 4-5-6 -> 15/12, 7-8-9 -> 16/12.
-- Usa el sistema de "fecha manual" que ya existe en Contable
-- (contable_vto_manual / pantalla productividad/configuracion) -- no hace
-- falta tocar código, el motor de vencimientos ya respeta esta tabla.

-- VVG (CUIT 30718698290, termina en 0 -> grupo 0-1-2-3)
insert into contable_vto_manual (balance_id, tipo, fecha, motivo)
select b.id, 'ganancias', '2026-12-14',
  'Fecha oficial ARCA según terminación de CUIT (agenda ARCA, dic-2026)'
from balances b join clientes c on c.id = b.cliente_id
where c.cuit = '30718698290' and b.fecha_cierre = '2026-07-31'
on conflict (balance_id, tipo) do update set fecha = excluded.fecha, motivo = excluded.motivo
returning balance_id, tipo, fecha;

-- 4 FUEGOS (CUIT 30719294576, termina en 6 -> grupo 4-5-6)
insert into contable_vto_manual (balance_id, tipo, fecha, motivo)
select b.id, 'ganancias', '2026-12-15',
  'Fecha oficial ARCA según terminación de CUIT (agenda ARCA, dic-2026)'
from balances b join clientes c on c.id = b.cliente_id
where c.cuit = '30719294576' and b.fecha_cierre = '2026-07-31'
on conflict (balance_id, tipo) do update set fecha = excluded.fecha, motivo = excluded.motivo
returning balance_id, tipo, fecha;

-- ANYX (CUIT 30689916925, termina en 5 -> grupo 4-5-6)
insert into contable_vto_manual (balance_id, tipo, fecha, motivo)
select b.id, 'ganancias', '2026-12-15',
  'Fecha oficial ARCA según terminación de CUIT (agenda ARCA, dic-2026)'
from balances b join clientes c on c.id = b.cliente_id
where c.cuit = '30689916925' and b.fecha_cierre = '2026-07-31'
on conflict (balance_id, tipo) do update set fecha = excluded.fecha, motivo = excluded.motivo
returning balance_id, tipo, fecha;
