-- Solo lectura: compara el responsable del balance 2026 (ya corregido contra
-- el ESTATUS externo, 02-dic) contra el responsable "actual" de Contable que
-- usa Panel General (servicios_cliente, lo que alimenta vista_empresas).
-- Muestra solo los que difieren.

select
  c.nombre as cliente,
  lb.nombre as responsable_balance_2026,
  lb2.nombre as responsable2_balance_2026,
  ls.nombre as responsable_panel_general
from balances b
join clientes c on c.id = b.cliente_id
left join liquidadoras lb on lb.id = b.responsable_id
left join liquidadoras lb2 on lb2.id = b.responsable2_id
left join servicios_cliente sc
  on sc.cliente_id = c.id and sc.servicio = 'contable' and sc.subtipo = 'general' and sc.estado = true
left join liquidadoras ls on ls.id = sc.responsable_id
where b.anio_fiscal = 2026
  and coalesce(lb.nombre, '') is distinct from coalesce(ls.nombre, '')
order by c.nombre;
