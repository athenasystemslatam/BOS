-- Datos del Calendario ARCA de Contable (04-dic-2026): copiados a mano por
-- Hector de la agenda oficial de ARCA (planilla "PLANILLA VENCIMIENTOS
-- 2027.xlsx", hoja "Vencimientos Ganancias" — 39 filas, verificadas todas).
-- No pisa nada si ya corrió antes (ON CONFLICT DO NOTHING).
-- Requiere antes: add_calendario_arca_contable.sql

insert into calendario_arca_ganancias (cierre_anio, cierre_mes, grupo_cuit, fecha_vencimiento) values
  (2026,  7, '0-3', '2026-12-14'),
  (2026,  7, '4-6', '2026-12-15'),
  (2026,  7, '7-9', '2026-12-16'),
  (2026,  8, '0-3', '2027-01-13'),
  (2026,  8, '4-6', '2027-01-14'),
  (2026,  8, '7-9', '2027-01-15'),
  (2026,  9, '0-3', '2027-02-15'),
  (2026,  9, '4-6', '2027-02-16'),
  (2026,  9, '7-9', '2027-02-17'),
  (2026, 10, '0-3', '2027-03-15'),
  (2026, 10, '4-6', '2027-03-16'),
  (2026, 10, '7-9', '2027-03-17'),
  (2026, 11, '0-3', '2027-04-13'),
  (2026, 11, '4-6', '2027-04-14'),
  (2026, 11, '7-9', '2027-04-15'),
  (2026, 12, '0-3', '2027-05-13'),
  (2026, 12, '4-6', '2027-05-14'),
  (2026, 12, '7-9', '2027-05-17'),
  (2027,  1, '0-3', '2027-06-14'),
  (2027,  1, '4-6', '2027-06-15'),
  (2027,  1, '7-9', '2027-06-16'),
  (2027,  2, '0-3', '2027-07-13'),
  (2027,  2, '4-6', '2027-07-14'),
  (2027,  2, '7-9', '2027-07-15'),
  (2027,  3, '0-3', '2027-08-13'),
  (2027,  3, '4-6', '2027-08-17'),
  (2027,  3, '7-9', '2027-08-18'),
  (2027,  4, '0-3', '2027-09-13'),
  (2027,  4, '4-6', '2027-09-14'),
  (2027,  4, '7-9', '2027-09-15'),
  (2027,  5, '0-3', '2027-10-13'),
  (2027,  5, '4-6', '2027-10-14'),
  (2027,  5, '7-9', '2027-10-15'),
  (2027,  6, '0-3', '2027-11-15'),
  (2027,  6, '4-6', '2027-11-16'),
  (2027,  6, '7-9', '2027-11-17'),
  (2027,  7, '0-3', '2027-12-13'),
  (2027,  7, '4-6', '2027-12-14'),
  (2027,  7, '7-9', '2027-12-15')
on conflict (cierre_anio, cierre_mes, grupo_cuit) do nothing;

-- F.899 y F.657 (hojas "Vencimientos F899" y "Vencimientos F657"): una sola
-- fecha por grupo de CUIT, igual para cualquier mes de cierre (confirmado:
-- las 36 filas de cada hoja repiten la misma fecha por grupo). Se cargan
-- bajo anio_fiscal = 2026 porque es el lote de balances que corresponde a
-- estos cierres (ago/2026 a jul/2027) según venimos usando toda la
-- temporada — si no es así, avisar para corregir (son solo 6 filas).
insert into calendario_arca_anual (tipo, anio_fiscal, grupo_cuit, fecha_vencimiento) values
  ('f899', 2026, '0-3', '2027-06-11'),
  ('f899', 2026, '4-6', '2027-06-14'),
  ('f899', 2026, '7-9', '2027-06-15'),
  ('f657', 2026, '0-3', '2027-07-28'),
  ('f657', 2026, '4-6', '2027-07-29'),
  ('f657', 2026, '7-9', '2027-07-30')
on conflict (tipo, anio_fiscal, grupo_cuit) do nothing;
