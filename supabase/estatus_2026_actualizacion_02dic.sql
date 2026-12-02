-- Actualización del estado de Balances 2026 contra el ESTATUS externo
-- (archivo 'ESTATUS BALANCES BACKUP 2 12 2026.xlsx', comparado el 02-dic contra
-- el backup completo del mismo día). Decisiones de Matías (02-dic):
--  - En los 5 responsables que no coincidían, gana el Excel (se sigue usando a diario).
--  - 'Diego' del Excel es una persona distinta del 'Diego' inactivo que ya había en
--    BOS -> se creó 'Diego R.' (drrodriguez@kmaconsultores.com.ar) y se le asignan
--    sus clientes.
--  - Fecha de cierre: Grupo Garmi pasa a 31/12 (coincide con el Excel). Apus Mart
--    SRL se deja como está en BOS (31/12) -- en este caso el Excel (31/07) está mal.
--  - 2025 queda sin tocar por ahora (prioridad: 2026). Pendiente aparte: 3 balances
--    2025 con responsable2_id apuntando a la Vanesa activa actual, que no es la misma
--    persona que la Vanesa que figura en el ESTATUS 2025 (dejado sin resolver a pedido
--    de Matías, foco en 2026).
-- Solo se sube de estado hacia adelante -- 4 casos donde BOS ya estaba más adelantado
-- que el Excel se dejaron sin tocar (no están en este script). `estado` y `avance` se
-- recalculan a mano acá igual que lo haría la UI (ver calcularEstado/calcularAvance en
-- contable/semaforo.ts), porque el trigger no existe a nivel de base.

-- 4 FUEGOS (CUIT 30719294576)
update balances b set
  responsable_id = '2ae83924-0443-44d1-9d95-e21097d32f38',
  estado = 'asignado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30719294576' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- ANYX (CUIT 30689916925)
update balances b set
  f855_estado = 'presentado',
  f713_estado = 'presentado',
  igj_tasa = 'no_corresponde',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30689916925' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- APUS MART SRL (CUIT 30718923189)
update balances b set
  responsable_id = 'a5de2225-6358-4713-aeba-3d068f2508f1',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30718923189' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- ARIES SEGURIDAD (CUIT 30712400621)
update balances b set
  responsable_id = '2ae83924-0443-44d1-9d95-e21097d32f38',
  estado_eecc = 'presentado_arca',
  f855_estado = 'presentado',
  estado = 'finalizado',
  avance = 100,
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30712400621' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- ASOCIACIÓN IDEHARCELAS (CUIT 33710244109)
update balances b set
  responsable_id = '2ae83924-0443-44d1-9d95-e21097d32f38',
  estado = 'asignado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '33710244109' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- BACARO INVERSIONES GASTRONOMICAS SRL (CUIT 30719312469)
update balances b set
  responsable_id = 'f0485ab7-a207-476a-909b-4732427bf27e',
  estado = 'asignado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30719312469' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- BIMARES (CUIT 30719128455)
update balances b set
  f855_estado = 'presentado',
  f713_estado = 'presentado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30719128455' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- BRULEM S.R.L (CUIT 30718444663)
update balances b set
  igj_tasa = 'no_corresponde',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30718444663' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- CERCANO OESTE GNC S.R.L. (CUIT 33719304309)
update balances b set
  responsable_id = '2ae83924-0443-44d1-9d95-e21097d32f38',
  estado = 'asignado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '33719304309' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- CISEC S.A. (CUIT 30716683636)
update balances b set
  f713_estado = 'presentado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30716683636' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- CITY VOLT S.A (CUIT 33719083639)
update balances b set
  responsable_id = (select id from liquidadoras where email = 'drrodriguez@kmaconsultores.com.ar'),
  estado = 'asignado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '33719083639' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- CM CABA S.R.L. (CUIT 30719169682)
update balances b set
  igj_tasa = 'no_corresponde',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30719169682' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- CODETRIA SA (CUIT 33717466999)
update balances b set
  responsable_id = (select id from liquidadoras where email = 'drrodriguez@kmaconsultores.com.ar'),
  estado = 'asignado',
  avance = 10,
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '33717466999' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- CONFECCIONES TEXT. S.R.L. (CUIT 30714876674)
update balances b set
  f713_estado = 'presentado',
  envio3 = true,
  responsable_id = 'a5de2225-6358-4713-aeba-3d068f2508f1',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30714876674' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- DELICIAS DEL NORTE S.R.L (CUIT 30712305890)
update balances b set
  estado_eecc = 'pendiente_pago',
  f713_estado = 'presentado',
  avance = 75,
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30712305890' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- DETECTAR USH SRL (CUIT 30716804824)
update balances b set
  responsable_id = 'f0485ab7-a207-476a-909b-4732427bf27e',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30716804824' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- ESTUDIO QUEIROLO (CUIT 30717847500)
update balances b set
  f855_estado = 'presentado',
  f713_estado = 'presentado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30717847500' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- FAPREMOL S.A (CUIT 30717808041)
update balances b set
  f713_estado = 'presentado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30717808041' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- GASTROFAN (CUIT 30715821989)
update balances b set
  responsable_id = 'ee6ee62e-4640-4c77-be0c-d4020fcba9d9',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30715821989' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- GEN (CUIT 30718010132)
update balances b set
  estado_eecc = 'presentado_arca',
  f855_estado = 'presentado',
  f713_estado = 'presentado',
  estado = 'finalizado',
  avance = 100,
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30718010132' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- GRUPO GARMI (CUIT 30717226905)
update balances b set
  responsable_id = 'f0485ab7-a207-476a-909b-4732427bf27e',
  fecha_cierre = '2026-12-31',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30717226905' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- GRUPO SIPROCSI (CUIT 30713215801)
update balances b set
  responsable_id = '2ae83924-0443-44d1-9d95-e21097d32f38',
  estado = 'asignado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30713215801' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- GUARREN (CUIT 30717425290)
update balances b set
  f713_estado = 'presentado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30717425290' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- HYGGE INVESTMENTS S.A (CUIT 30718254910)
update balances b set
  estado_eecc = 'pendiente_pago',
  f713_estado = 'presentado',
  avance = 75,
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30718254910' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- ISHYMA (CUIT 30715040634)
update balances b set
  responsable_id = '2ae83924-0443-44d1-9d95-e21097d32f38',
  f855_estado = 'presentado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30715040634' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- IVAISA SA (CUIT 30717086704)
update balances b set
  estado_eecc = 'presentado_arca',
  f855_estado = 'presentado',
  f713_estado = 'presentado',
  estado = 'finalizado',
  avance = 100,
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30717086704' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- MAXIGAS S A (CUIT 30638569368)
update balances b set
  f855_estado = 'presentado',
  f713_estado = 'presentado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30638569368' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- MAYANA (CUIT 30716423030)
update balances b set
  estado_eecc = 'presentado_arca',
  f855_estado = 'presentado',
  igj_tasa = 'no_corresponde',
  estado = 'finalizado',
  avance = 100,
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30716423030' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- MAYONESA SRL (CUIT 30718302915)
update balances b set
  f855_estado = 'presentado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30718302915' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- METALURGICA PINTARELLI SRL (CUIT 30683702443)
update balances b set
  igj_tasa = 'no_corresponde',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30683702443' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- MITLAU S.R.L. (CUIT 30717088561)
update balances b set
  responsable_id = '09d8a5f6-3e89-411d-a756-d38095fc28e1',
  estado = 'asignado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30717088561' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- PERSEVERANCIA TOSTADORES (CUIT 30718256190)
update balances b set
  responsable_id = '2ae83924-0443-44d1-9d95-e21097d32f38',
  estado = 'asignado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30718256190' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- RIALTO CAFFE S.R.L. (CUIT 30716742594)
update balances b set
  f855_estado = 'presentado',
  f713_estado = 'presentado',
  igj_tasa = 'no_corresponde',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30716742594' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- RODAL (CUIT 30716096730)
update balances b set
  estado_eecc = 'presentado_arca',
  f855_estado = 'presentado',
  f713_estado = 'presentado',
  estado = 'finalizado',
  avance = 100,
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30716096730' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- RODBALL (CUIT 30597915264)
update balances b set
  f713_estado = 'presentado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30597915264' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- RST SOLUCIONES INDUSTRIALES S.A. (CUIT 30717174492)
update balances b set
  responsable_id = (select id from liquidadoras where email = 'drrodriguez@kmaconsultores.com.ar'),
  estado = 'asignado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30717174492' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- SABERES Y SABORES (CUIT 33716968869)
update balances b set
  responsable_id = '2ae83924-0443-44d1-9d95-e21097d32f38',
  estado = 'asignado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '33716968869' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- SAFFIRO (CUIT 30716802953)
update balances b set
  responsable_id = '2ae83924-0443-44d1-9d95-e21097d32f38',
  estado = 'asignado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30716802953' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- SAMRAY SA (CUIT 33718121529)
update balances b set
  f855_estado = 'presentado',
  f713_estado = 'presentado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '33718121529' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- SELTIC S.R.L. (CUIT 30711347131)
update balances b set
  envio1 = true,
  avance = 10,
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30711347131' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- SOLUCIONES MEDIOAMBIENTALES (CUIT 30717360229)
update balances b set
  responsable_id = '2ae83924-0443-44d1-9d95-e21097d32f38',
  estado = 'asignado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30717360229' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- TERMOGROSS S.R.L. (CUIT 30709327727)
update balances b set
  responsable_id = '2ae83924-0443-44d1-9d95-e21097d32f38',
  f855_estado = 'presentado',
  f713_estado = 'presentado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30709327727' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- TERRAZAS DEL TALAR S.R.L (CUIT 30718506863)
update balances b set
  igj_tasa = 'no_corresponde',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30718506863' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- TIENDA KATAR S.A (CUIT 30718636589)
update balances b set
  responsable_id = (select id from liquidadoras where email = 'drrodriguez@kmaconsultores.com.ar'),
  estado = 'asignado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30718636589' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- TO NICE (CUIT 30715654004)
update balances b set
  responsable_id = '2ae83924-0443-44d1-9d95-e21097d32f38',
  estado = 'asignado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30715654004' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- TOTAL MEAT S.A. (CUIT 30718420349)
update balances b set
  responsable_id = (select id from liquidadoras where email = 'drrodriguez@kmaconsultores.com.ar'),
  estado = 'asignado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30718420349' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- TREVI CASOBA S.R.L. (CUIT 30717502317)
update balances b set
  igj_tasa = 'no_corresponde',
  envio1 = true,
  avance = 10,
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30717502317' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;

-- VELAS FIESTA S.A. (CUIT 30717464687)
update balances b set
  responsable_id = (select id from liquidadoras where email = 'drrodriguez@kmaconsultores.com.ar'),
  estado = 'asignado',
  updated_at = now()
from clientes c
where b.cliente_id = c.id and c.cuit = '30717464687' and b.anio_fiscal = 2026
returning c.nombre, b.estado, b.avance, b.estado_eecc, b.responsable_id, b.fecha_cierre;
