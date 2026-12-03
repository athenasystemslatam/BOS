-- Panel General muestra el responsable de Contable desde servicios_cliente
-- (servicio='contable', subtipo='general'), no desde balances.responsable_id.
-- Verificado el 03-dic: NINGÚN cliente tenía ese dato cargado ahí -- nunca se
-- sincronizó desde que existe el módulo Contable. Se completa de una vez
-- usando el balance 2026 (ya corregido contra el ESTATUS externo el 02-dic)
-- como fuente, que es la más al día.
-- No incluye responsable2_id: servicios_cliente solo tiene un responsable por
-- (cliente, servicio, subtipo), igual que ya hace Panel General en las demás
-- áreas (Sueldos, Impuestos, Monotributo).

insert into servicios_cliente (cliente_id, servicio, subtipo, responsable_id, estado)
select b.cliente_id, 'contable', 'general', b.responsable_id, true
from balances b
where b.anio_fiscal = 2026
  and b.responsable_id is not null
  and b.estado <> 'no_corresponde'
on conflict (cliente_id, servicio, subtipo) do update
  set responsable_id = excluded.responsable_id, estado = true, fecha_baja = null
returning cliente_id;
