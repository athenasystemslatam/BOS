# NOTES — memoria compartida entre sesiones

Cada sesión (Giuliana / Matías, cualquier cuenta de Claude) deja acá qué hizo y qué quedó pendiente, para que la siguiente no lo tenga que adivinar. Ver reglas en `CLAUDE.md` → "Dos cuentas / dos colaboradores".

## Sesión del 02-dic (Matías) — vencimientos de Contable vs calendario oficial de ARCA (sin cambios de código)

- **Origen de la regla actual** (Balance = cierre + 135 · Ganancias = Balance · 855 = Balance + 25 · 899 = 855 · 657 = Balance + 25): copiada del Excel ESTATUS BALANCES (ítems 39-41 y 105/107 del estatus). La duda quedó abierta el 21-sep ("Matías la está consultando aparte", ver "Pendientes / decisiones abiertas") y nunca se cerró. Estatus del 02-dic: ítem 38 "REVISAR HECTOR", ítem 156 "Calendario / 2 formularios — CONSULTAR A HECTOR", ítem 65.
- **Fuente oficial:** Agenda de Vencimientos de ARCA, https://seti.afip.gob.ar/av/seleccionVencimientos.do (formulario: fechas desde/hasta, terminación de CUIT, impuesto; Ganancias = 16, Bienes Personales = 4). Ya trae 2027.
- **Ganancias / Balance (DJ F.713, sociedades, presentación)**, por mes de cierre, CUIT 0-1-2-3 / 4-5-6 / 7-8-9:
  - Cierre ago/25: 13, 14, 15/01/26 · sep/25: 13, 18, 19/02/26 · oct/25: 13, 16, 17/03/26 · nov/25: 13, 14, 15/04/26 · dic/25: 13, 14, 15/05/26
  - Cierre ene/26: 16, 17, 18/06/26 · feb/26: 13, 14, 15/07/26 · mar/26: 13, 14, 18/08/26 · abr/26: 14, 15, 16/09/26 · may/26: 13, 14, 15/10/26 · jun/26: 13, 16, 17/11/26
  - Cierre jul/26: 14, 15, 16/12/26 · ago/26: 13, 14, 15/01/27 · sep/26: 15, 16, 17/02/27 · oct/26: 15, 16, 17/03/27 · nov/26: 13, 14, 15/04/27 · dic/26: 13, 14, 17/05/27 · ene/27: 14, 15, 16/06/27
  - BOS (cierre + 135) erra de 1 a 7 días, sin distinguir CUIT y a veces en fin de semana. **Grave:** en cierres oct/nov/dic da una fecha **posterior** a la real para CUIT 0-3 (dic: BOS 15/05, ARCA 13/05) → un balance presentado tarde figura "en término".
  - Las fechas manuales del 02-dic (VVG, 4 Fuegos, Anyx: 14, 15 y 16/12) coinciden con la fila oficial de cierre jul/26.
- **F899 = DJ F.899/A** (Bienes Personales, acciones y participaciones, responsable sustituto): **anual, no depende del cierre.** Año 2025: 11, 12, 16/06/26 · año 2026: 11, 14, 15/06/27. La regla actual (= 855) no corresponde. Ojo: el ESTATUS original tenía el 899 "casi todo 01/06/2027" (ítem 132) y se reemplazó por la fórmula.
- **F.855 y F.657:** no aparecen en la agenda (revisado Ganancias, Bienes Personales y Procedimiento). Falta saber qué son.
- **Preguntas para Hector (ítem 156):** (1) ¿Ganancias/Balance con la fecha oficial por mes de cierre y CUIT? (2) ¿El 899 es el F.899/A anual de junio? (3) ¿Qué son el 855 y el 657 y cuándo vencen? ¿Alguno es el "régimen de información" del ítem 156?
- **Propuesta → ya hecha (04-dic, ver sesión de abajo):** calendario de Contable como el del F.931, con las fechas reales de la planilla de Hector cargadas para 2027.
- **Pendiente aparte:** ver si ARCA ya publicó el calendario F.931 2027 (la agenda ya trae 2027 para Ganancias).

## Sesión del 04-dic (Matías) — Calendario ARCA de Contable (ítem 91 bis)

- **Qué es:** alternativa opcional a la regla general de días (ítem 91) para Ganancias, Balance PUB, F.899 y F.657 — usa las fechas reales de la agenda de ARCA en vez de calcular "cierre + N días". **F.855 queda afuera** (Hector no sabe qué es ni de dónde salió; por ahora se deja como estaba, pendiente de hablar con Giuliana si se saca del sistema).
- **Por default sigue todo en "regla"**, igual que antes — nadie lo prende solo. Se activa por tipo de vencimiento en **Productividad → Configuración**, tarjeta "Contable — Calendario ARCA": un desplegable por vencimiento, "Regla" o "Calendario ARCA". Tiene retorno total: alternar entre los dos no borra ni pisa ningún dato, solo cambia qué fecha se muestra; se puede cambiar las veces que haga falta.
- **Datos cargados:** 2027 completo desde `PLANILLA VENCIMIENTOS 2027.xlsx` de Hector — Ganancias (39 filas: 13 meses de cierre × 3 grupos de CUIT), F.899 y F.657 (6 filas cada uno, fecha fija por grupo de CUIT, no depende del mes de cierre). Balance PUB no tiene tabla propia: se calcula como "último día hábil del mes siguiente al de Ganancias" (confirmado contra las 39 filas reales).
- **Siempre gana, en este orden:** fecha manual del balance → prórroga → calendario ARCA (si está prendido) → regla (default). Prórrogas y fechas manuales pisan todo igual que antes, no se tocó esa lógica.
- **Terminología:** por pedido de Hector, "Balance" ahora se llama **"Balance PUB"** (Presentación Única de Balances, término oficial de ARCA) en toda la interfaz.
- **SQL corrido** (`supabase/add_calendario_arca_contable.sql` + `supabase/datos_calendario_arca_ganancias_2027.sql`, ambos solo aditivos, con RLS habilitado sin políticas igual que el resto de las tablas de Contable): tablas `calendario_arca_ganancias` y `calendario_arca_anual`.
- **Otros cambios de la misma ronda:** columna "Cliente" de Vencimientos truncada con tooltip (no se estira con el nombre más largo); CUIT mostrado debajo del nombre del cliente; botón "+" al final de las pestañas de año (Seguimiento y Vencimientos) para ir al año siguiente sin esperar a que exista un balance y sin tener que pedírselo a la IA.
- **Commits:** `8d41f53` (feature), `11ff25c` (truncado Cliente), `725106f` (Balance PUB), `ff3f9ed` (CUIT), `7fd791c` (botón "+").
- **F.855 (resuelto 04-dic, parte 3):** Matías habló con Hector y concluyeron que F.855 **no es un vencimiento propio** — su fecha real es la misma que el Balance PUB. Se sacó de `TIPOS_VTO`/`REGLAS_DEFAULT` (ya no es un vencimiento calculado aparte, F.899 ahora sale directo de Balance + 25 en vez de F.855 + 0). **El casillero "F.855 presentado"** (estado real de presentación en Seguimiento, con su propia fecha) se dejó intacto a pedido explícito — solo que ahora se mide "en término" contra el vencimiento de Balance PUB en vez de uno propio (dashboard, Productividad por contador, y el selector de Seguimiento). Se sacó la columna "VTO F.855" de Vencimientos y del Dashboard de Contable porque hoy sería idéntica a "VTO Balance PUB".

## SQL corrido sin anotar

- `supabase/add_responsable_confirmado_balances.sql` (03-dic) — corrido por Matías, confirmado el 04-dic (lo usa "Generar balances", que hereda el responsable del año anterior pendiente de confirmar, `96331ab`).

## Sesión del 05-dic (Matías) — F.899 / F.657 "A confirmar"

- Pedido de Hector: con Calendario ARCA prendido para F.899 o F.657, si no hay fecha oficial cargada para el año fiscal del balance (hoy solo está el año 2026 → vence en 2027), se muestra **"A confirmar"** (ámbar) en Seguimiento, Vencimientos y Configuración, en vez de "Balance + 25 días" — que para formularios anuales no tiene sentido (un balance 2027 mostraba el 899 en 2027 cuando vence en junio 2028). Origen `a_confirmar` en `vencimientosContables.ts`. Fecha manual y prórroga siguen ganando; con "Regla" no cambia nada. Se resuelve cargando el año en Contable → Calendario ARCA.

## Sesión del 04-dic, parte 2 (Matías) — pantalla para cargar el Calendario ARCA sin SQL (ítem 91 bis, continuación)

- **Por qué:** cargar 2027 se hizo entre los dos (Hector mandó la planilla, yo armé el SQL, Matías lo corrió en Supabase). Matías preguntó cómo se haría eso "si no hubiera IA" — antes no había forma sin editar la tabla a mano en Supabase. Mismo problema que ya se resolvió para Monotributo (`monotributo/calendario`, pegar texto tal como lo copia ARCA).
- **Qué se agregó:** pantalla **Contable → Calendario ARCA** (`contable/calendario`), misma visibilidad que el resto de Contable (admin o equipo del módulo; edita cualquiera que no sea viewer/cobranzas/administrativo). Dos bloques, cada uno con la tabla ya cargada + una caja para pegar texto + vista previa + confirmación antes de pisar una fecha existente:
  - **Ganancias/Balance PUB**: una línea por mes de cierre, 3 fechas (CUIT 0-3, 4-6, 7-9). Ej: `jul/26: 14/12/26, 15/12/26, 16/12/26`.
  - **F.899 / F.657**: una línea por año fiscal, mismo formato de 3 fechas.
  - Acepta variantes razonables (tab o `;` entre columnas, fechas "sueltas" tipo `14, 15, 16/12/26` completando mes/año con la fecha completa de la misma línea) — mismo criterio permisivo que Monotributo.
  - No pisa nada "en limpio": si alguna fecha pegada ya existía con otro valor, pide confirmar antes de guardar. Borrar un cierre/año tiene su propio botón con confirmación.
- **Sin SQL nuevo:** usa las mismas tablas `calendario_arca_ganancias` / `calendario_arca_anual` del ítem 91 original, con upsert (antes la carga inicial usaba `ignoreDuplicates`, ahora esta pantalla sí puede corregir una fecha mal cargada).
- **Acceso:** ítem nuevo "Calendario ARCA" en el menú de Contable; también un link desde la tarjeta de Productividad → Configuración.
- **Pendiente:** ninguno — queda disponible para cuando ARCA publique el calendario 2028 (o para corregir algo de 2027), sin depender de Claude Code.

## Sesión del 25-nov (cuenta athenasystems) — pedidos del DIAGNOSTICO (U1, U3, A6, V1, V2, V4, D1, D2) e Impuestos v2
- **Backup:** el botón ya estaba arreglado desde el 19-nov (`28f05cd`: fallaba en tablas sin columna `id`). Verificado hoy: backup completo de 58 tablas / 8.632 filas, sin errores, guardado fuera del repo en `DocumentsBOS_Backups` de la PC de la cuenta. El backup semanal del 22-nov también terminó bien.
- **Tareas automáticas (U1):** el middleware deja pasar `/api/cron/*` y `/api/alertas/*` (todas exigen `CRON_SECRET` adentro). Los workflows fallan y abren un issue si la respuesta no es 200; nuevo `vigia-tareas.yml` (diario) abre un issue si alguna tarea no terminó bien en su plazo o quedó desactivada. **Ojo:** desde este deploy Drive Sync, el reporte mensual y los mails diarios de Libros corren de verdad por primera vez desde agosto. No existe workflow para `/api/alertas/f931` (nunca existió): no se agregó porque empezaría a mandar mails a las liquidadoras.
- **Paginado (A6):** `lib/paginado.ts` en Panel General, asignaciones de Sueldos/Impuestos/Monotributo, historial de cierres de Contable y lecturas de Libros.
- **Claves (U3/A4):** las listas ya no traen `claves_acceso` ni `cuil_arca`; la llave, la ficha y los editores las piden a `clavesActions.ts`. Regla en `lib/clavesServer.ts`: admin todo; quien participa de un módulo, las de ese módulo y las generales (CUIL ARCA solo Sueldos); Cobranzas, Administrativo y consulta, nada. Al guardar se conservan las que la persona no veía. Cada lectura queda en los logs de Vercel como `[claves]`.
- **Impuestos v2:** SICORE, `impuestos_clientes` (agencias IIBB, municipios, apoyo IVA, otros servicios), ficha "Salo / Guille (rotativo)". **SQL pendiente de correr:** `supabase/add_impuestos_modulo_v2.sql` (solo agrega). Después, la importación de `BOS_Actualizacion_Clientes.xlsx`: SQL y reporte de la corrida en seco quedaron **fuera del repo** (datos de clientes) en `DocumentsBOS_Importaciones` de la PC de la cuenta. 21 filas quedaron sin aplicar a propósito (ver hoja "Sin aplicar" del reporte: monotributistas y "A confirmar" de la hoja "Para confirmar", 6 CUIT que no coinciden, 5 no encontrados, 1 alta sin CUIT).
- **Velocidad:** V1 `loading.tsx` en todos los módulos; V2 arrastre y marcas de Monotributo como mucho 1 vez por hora o al guardar (`TAG_MONOTRIBUTO`).
- **Permisos D1 / inicio D2:** `lib/permisos.ts`. Todos ven todos los módulos (los propios primero en el menú); viewer ya no edita; observaciones de Sueldos piden área Sueldos; Seguimiento de Sueldos con "Mis clientes / Todos"; importes de Monotributo solo para su equipo. Inicio = Seguimiento del primer módulo (admin y roles transversales: Panel General); con sesión vencida vuelve a la pantalla pedida (`?next=`).
- **Falta:** orden de módulos configurable por persona y filtro recordado en la base (D2, requieren columnas nuevas); cifrar claves (A4.2); RLS en tablas sin reglas (U4, necesita la consulta en Supabase); U2 (clave en el historial) sigue pendiente de decisión.

## Sesión del 18-nov (Giuliana) — Monotributo: permisos, Corna Hayes, deuda abonada y Facturación
- **Permisos:** el equipo de Monotributo reasigna responsables (Seguimiento y ficha, con historial y Deshacer; antes solo admin) y edita el Calendario. Calendario, Facturación, Categorías y Controles se ven para todos los que tienen el área; editan admin + equipo; Janina/cobranzas/solo lectura consultan (el servidor rechaza). Borrar una versión de Categorías: solo admin. Todas ven todos los clientes (el filtro por responsable se recuerda por navegador).
- **Deuda:** "El cliente la abonó" + fecha (`deuda_resuelta`); abonada sale de "con deuda" y de alertas. Ventana de deuda también en la ficha (`components/DeudaMonotributoModal.tsx`). Dashboard: Avisadas y Abonadas con %.
- **Facturación** (nuevo): `/monotributo/facturacion`, `/categorias`, `/controles`. Tablas `monotributo_categorias_versiones/_categorias` (versiones con vigencia), `monotributo_controles` (por año; por defecto feb, may, jun, ago, nov, dic; corte = último día del mes anterior, en jun/dic el del mismo mes; ventana = 12 meses que terminan en el corte), `monotributo_facturacion` (carga por cliente y control, ficha enviada), `monotributo_config` (umbral 85 %), `monotributo_facturacion_archivos` (fase 2, sin uso). Cálculo en SQL: `monotributo_facturacion_control()` y `_resumen()`. Ficha PDF a pedido: `/api/monotributo/ficha` (`lib/pdf-ficha-facturacion.tsx`, @react-pdf, no se guarda). Seguimiento no lee nada de facturación; Dashboard y Alertas solo el resumen del control en curso.
- **SQL corridos por Giuliana el 18-nov:** `add_monotributo_facturacion.sql`, `cargar_monotributo_categorias_2026.sql` (solo la tabla vigente desde 01/08/2026) y `monotributo_corna_hayes_duplicado.sql` (fuera del repo; pasó Impuestos IIBB con su responsable y 4 filas de `tareas` al Facundo con CUIT; el duplicado quedó inactivo). Ningún SQL pendiente de Monotributo.
- **Seguimiento de Monotributo:** responsable, forma de pago, medio, envío y destinatario se editan en la fila. Categoría, deuda e intimación se copian también a los meses siguientes ya creados (hasta el primero cambiado a mano).
- **Contactos unificados (toca Panel General, Clientes y Seguimiento de Sueldos — avisado a Matías por acá):** una sola lista de mails (`clientes.emails_contacto_detalle`) y de teléfonos con aclaración (`clientes.telefonos_detalle`, nueva; `telefono` se sigue completando con el primero) para todo el sistema. Lógica en `lib/contactos.ts`; editor `TelefonosContactoEditor`; en la ficha `ContactosCliente` (edita quien edita algún módulo del cliente; con historial y Deshacer si es de Monotributo, `panel-general/contactosActions.ts`). Monotributo ya no usa sus propios `mails`/`whatsapp` (quedan en la tabla, sin uso): lee los contactos generales (`leerContactos` en `monotributoServer.ts`); WhatsApp = el teléfono que diga "WhatsApp" en la aclaración, o el primero. Máximo 10 mails y 10 teléfonos. SQL `add_contactos_unificados.sql` corrido por Giuliana el 19-nov (con backup en `backup_contactos_20261118`): 63 clientes con teléfonos (61 con WhatsApp), 118 con mails sumados desde Monotributo.
- **Falta:** probar logueado como equipo; cargar categorías de los clientes (hoy vacías: sin eso no hay % del tope ni ficha); ficha con un cliente real; medir tiempos (logs `[tiempo]` en Vercel); fase 2 (archivo de ARCA) espera el archivo de ejemplo.

## Sesión del 17-nov (Giuliana) — Monotributo: segunda ronda (pagos, deuda, A revisar vs Alertas, Cartera, Calendario)

- **Los pagos no son responsabilidad del estudio:** el avance es "gestionados" (Enviado + Avisado + Pagado) sobre los activos (`contarGestionados` en `lib/monotributo.ts`). Sin columna "Fecha de pago"; filtro "Sin gestionar" (Pendiente, VEP generado, En borrador). Pagado y No pagó son informativos. Sin alertas "Verificar pago" ni "Verificar débito".
- **Deuda:** ventana chica en Seguimiento (estado, períodos, importe, avisada + fecha, nota), precargada con PERIODOS/NOTAS de la planilla, con historial y Deshacer. SQL `add_monotributo_deuda_nota.sql` **corrido** por Giuliana el 17-nov.
- **Sin caché:** las páginas de Monotributo tienen `dynamic = "force-dynamic"` (y `staleTimes.dynamic = 0` ya estaba): Dashboard y Alertas recalculan al instante.
- **A revisar = datos mal o faltantes** (se resuelven una vez); **Alertas = tareas del mes**. "Sin responsable" salió de Alertas.
- **Cartera:** barras proporcionales al total; solo Forma de pago, Medio, Envío (Categoría aparece cuando haya alguna). Sin etiqueta "Empresa" en Seguimiento. Los datos (tipo, empresa/grupo) siguen en la ficha y en el Excel por cliente.
- **Calendario** (antes "Calendario ARCA"): pegar acepta el formato de la página de ARCA (dd/mm/aa y "Recategorización semestral"). "Vencimientos" y "Productividad" salieron del submenú de Monotributo (las pantallas siguen existiendo; Productividad general no se tocó).

## Sesión del 17-nov (Giuliana) — Monotributo: ronda de ajustes de uso diario (puntos 1 a 5)

Un commit por punto, directo en `main`:
1. Seguimiento compacto (un renglón por cliente, "Empresa" solo si lo es), columna Cliente fija y barra horizontal siempre al pie, orden de columnas por uso, Recategorización solo en su ventana, "Mis clientes" por defecto (admins ven todo), botones directos en Alertas ("Marcar Avisado", "Marcar Enviado", "Ya avisada").
2. Ficha: Monotributo primero, categoría editable (se guarda en el mes de trabajo), solo-Monotributo oculta Domicilios/Sueldos/FAL, pie corregido.
3. **Calendario ARCA por año** (tabla `calendario_arca`, pantalla Monotributo → Calendario ARCA, solo admins). Antes estaba hardcodeado en 7 archivos (día 20 y feb/ago). Todo lee el vencimiento y la ventana de recategorización del calendario; sin tabla o sin año cargado usa el día 20 corrido a hábil. Aviso a admins si falta el año (o el siguiente en diciembre). `lib/calendarioArca.ts` / `calendarioArcaUtil.ts`.
4. **Historial y deshacer** (tabla `monotributo_historial`): antes/después de cada cambio; aviso "Deshacer"; ficha con "Historial de cambios" y "Revertir" (crea entrada nueva); "Reabrir" en A revisar y Alertas. El responsable se revierte desde "Historial de responsables". `lib/monotributoHistorial.ts`, `historialActions.ts`, `components/DeshacerAviso.tsx`.
5. A revisar: por defecto solo rojas; amarillas agrupadas por tipo con "Confirmar todas" (y "Confirmar sin deuda" en el grupo Deuda). Dashboard: destinatarios de VEP/QR y de aviso por separado, adheridos a débito/tarjeta aparte de "paga por su cuenta", "X de N con categoría", "importe cargado en X de Y", "rojas / amarillas". Alertas: débito/tarjeta → "Verificar débito" en lugar de "Sin avisar". Sincronización de marcas reescrita para no leer todo el historial de meses en cada carga. Medición `[tiempo]` en los registros de Vercel para Seguimiento, Dashboard, A revisar y Alertas.

- **Error de la etapa 2 corregido:** el lector de la planilla no tomaba la columna EMPRESA → `empresa_grupo` quedó vacío en la importación. Se completa con `supabase/monotributo_empresa_grupo.sql` (fuera del repo, por CUIT, sin pisar).
- SQL de la ronda (ya corridos): `add_calendario_arca.sql`, `add_monotributo_historial.sql`, `monotributo_resolver_pago_historico.sql` (resuelve las 128 marcas de pago de sep/oct con nota "historial importado, sin verificar" + índices), `monotributo_empresa_grupo.sql` (fuera del repo). El código funciona sin ellos (usa valores por defecto), pero el calendario, el historial y "Deshacer" se activan recién al correrlos.
- SQL de la ronda **corridos** por Giuliana el 17-nov (empresa_grupo: 132 completados). Tablas nuevas sumadas al backup de Monotributo.

## Pendientes al cerrar la sesión del 16-nov (Giuliana) — Módulo Monotributo

Hecho y en producción (directo en `main`, decisión de Giuliana): etapas 1, 2, 2b, 3, 4 y 7 (detalle en los bloques de abajo). SQL corridos: `add_monotributo_etapa1.sql`, `importar_monotributo_planilla.sql` (fuera del repo) y `add_monotributo_etapa7.sql`. Ningún SQL pendiente de Monotributo.

Queda pendiente:
- **Accesos (admin en `/equipo`):** Sofia P. y Candela R. no tienen login → completar mail + "Reenviar acceso". A Candela R. tildarle el área Monotributo. Hasta eso, solo Candela P. puede editar. Opcional: destildarle Monotributo (y Contable) a Janina; el código ya la excluye.
- **Prueba en pantalla real:** nadie probó todavía las etapas en producción (se subieron sin deploy de prueba). Pasada sugerida: estado del mes, ventana de deuda, ficha (forma de pago → la marca roja se resuelve sola), "Está bien así" en A revisar, números de Alertas (esperado nov-2026: 57 sin avisar, 28 deuda sin avisar, 18 VEP sin enviar, 10 sin responsable, 7 intimaciones) y Excel del Dashboard.
- **Corna Hayes:** el registro viejo "CORNA HAYES FACUNDO" quedó con CUIT vacío (era el de Florencia) y marcado "posible duplicado". Definir si se da de baja o se le carga el CUIT correcto.
- **Revisar a mano:** Moltato Gaston (planilla) vs Montalto Andres (BOS) con el mismo CUIT; Prieto Graciela y Jodra Micaela (activas en la planilla, inactivas en BOS); los 4 "inactivo con movimientos" (Martinez Alan, Veron Diego, Acosta Daniel, Rodriguez Carlos).
- **Resolución ARBA:** importada como texto; Giuliana tiene que contar qué es antes de modelarla.
- **Categoría:** vacía en todos. Más adelante: sugerirla desde el importe del VEP contra la tabla de cuotas vigente, siempre a confirmar.
- **Etapa 5 (Drive)** y **etapa 6 (borradores IMAP)**: para después, a pedido de Giuliana. La 6 sigue bloqueada hasta que Mati confirme la prueba IMAP desde Vercel (ítem 141).
- **Hueco general de permisos (no tocado fuera de Monotributo):** el rol "Solo lectura" (viewer) no se aplica en `requireAreaOrAdmin`/`requireLiquidadoraOrAdmin`; en los demás módulos un viewer con área puede editar. En Monotributo ya está cerrado.

## Sesión del 16-nov (Giuliana) — Monotributo etapa 3: Seguimiento mensual

- SQL de la etapa 7 (`add_monotributo_etapa7.sql`) **corrido** por Giuliana el 16-nov.
- Seguimiento: el estado del mes es un desplegable con los 7 estados (Pendiente, VEP generado, En borrador, Enviado, Avisado, Pagado, No pagó), con fecha y persona del último cambio (todo cambio queda en `monotributo_eventos`); Pagado completa la fecha de pago si no estaba. Columna "Pago y envío" con los datos fijos de la ficha (forma de pago, enviar/avisar, medio, destinatario). Filtros por estado (chips), sin pagar, con deuda, a revisar, y responsable (incluye "Sin responsable"). Si un guardado falla, la fila vuelve atrás y avisa (`AvisoErrorGuardado`).
- Deuda: ventana por cliente y mes con estado (Sin verificar / No / Sí), períodos, importe, avisada (+fecha), resuelta (+fecha), intimación (+fecha) y el texto original de la planilla. Intimación también editable directo en la tabla. Una deuda resuelta deja de contar como deuda (Seguimiento, Dashboard, Alertas).
- Arrastre (`arrastrarMes` / `arrastreDesde` en `lib/monotributoServer.ts`): deuda, intimación y categoría pasan al mes siguiente hasta que se cambien; el estado de la cuota no (cada mes arranca Pendiente). Corre al abrir Seguimiento, Dashboard y Alertas, y al crear la fila del mes desde la acción. Solo hasta el mes siguiente al actual.

## Sesión del 16-nov (Giuliana) — Monotributo etapa 7: alertas internas

- `/monotributo/alertas` (ítem "Alertas" en el menú + botón "Alertas (N)" en Seguimiento): solo internas, no se manda nada a clientes ni se usa Resend. Se calculan en el momento (`lib/monotributoAlertas.ts`) para el mes elegido, así que se cierran solas cuando cambia el estado: verificar pago (pasado el vencimiento, Enviado sin Pagado; nunca pasa solo a No pagó), VEP sin enviar (clientes con envío; amarillo antes del vencimiento, rojo después), sin avisar (clientes AVISAR sin Avisado), deuda sin avisar, intimación Sí/Fijarse, débito automático/tarjeta sin verificar (pasado el vencimiento, sin Pagado) y sin responsable. Cada una al responsable; las sin responsable, al admin ("Mis clientes" por defecto para quien tiene clientes).
- Botón "Resuelta" solo en Intimación (no hay estado en BOS que la cierre todavía): guarda quién/cuándo en `monotributo_alertas_resueltas`; si la intimación cambia, vuelve a aparecer.
- SQL `supabase/add_monotributo_etapa7.sql` — **corrido** el 16-nov.
- "Verificar pago" pasa a vivir en Alertas: la cola "A revisar" ya no crea marcas nuevas de pago (las que existían se siguen resolviendo solas).

## Sesión del 16-nov (Giuliana) — Monotributo etapa 4: Dashboard de cartera

- Dashboard de Monotributo ampliado (no rehecho): filtro por mes y por responsable (incluye "Sin responsable"), avance del mes por estado (los clientes sin registro del mes cuentan como Pendiente), cuenta regresiva al vencimiento del 20 (corrido a día hábil), avance por responsable con los 7 estados, cartera (forma de pago, medio, envío, categoría con "Sin categoría", tipo, empresa/grupo), deuda (con deuda, importe, sin verificar, avisada/no avisada, intimaciones), automatización (% sin envío mensual, envíos VEP/QR y avisos por mes, destinatarios distintos y los compartidos) y Datos a revisar.
- Un solo cálculo para pantalla y Excel: `lib/monotributoTablero.ts`. Excel: `/api/exportar/monotributo` (Resumen, Por responsable, Clientes).
- Solo Monotributo activo; administrativo/cobranzas nunca cuentan como responsables (sus clientes van a "Sin responsable").
- La deuda e intimación se importaron en noviembre 2026: en otros meses aparecen como "sin verificar" hasta que se arrastren (etapa 3).
- Etapas 5 (Drive) y 6 (borradores IMAP) quedan para después, a pedido de Giuliana. Etapa 7 (alertas internas): pendiente, el pedido llegó cortado.

## Sesión del 16-nov (Giuliana) — Monotributo etapa 2b: cola "A revisar"

- Importación de la planilla **corrida** el 16-nov (180 fichas, 43 altas, 63 cambios de responsable en historial, 299 marcas). La primera versión del SQL falló en el SQL Editor por usar tablas temporales entre sentencias (el editor puede ir por conexiones distintas): se rehízo como un único bloque `DO`. Si se vuelve a correr, la frena el control de CUIT vacío (a propósito).
- `/monotributo/revisar` (ítem "A revisar" en el menú): cola de marcas pendientes con filtros (responsable / "Mis clientes" / sin responsable, rojo/amarillo, campo, búsqueda), "Está bien así" por fila o en lote con nota, y "Confirmar sin deuda" en lote (carga Deuda = No en el último mes del cliente). Acciones en `monotributo/revisionesActions.ts`.
- `sincronizarRevisionesModulo` (`lib/monotributoServer.ts`) corre al abrir Seguimiento y la cola: crea/resuelve marcas de responsable, forma de pago, medio de contacto y "verificar pago" (VEP enviado sin Pagado pasado el 20), y resuelve "deuda sin verificar" cuando el último mes tiene Sí/No. No vuelve a marcar lo confirmado con el mismo valor. Nunca pasa nada solo a "No pagó".
- Seguimiento: botón "A revisar (N)", filtro "Solo a revisar", punto rojo/amarillo junto al cliente. Ficha: "Está bien así" por marca. Dashboard: tarjeta "Datos a revisar" por responsable.
- Fix: el botón de cuota de Seguimiento solo conocía Pendiente/Pagado — con los estados importados (Enviado, No pagó) un clic los pasaba a Pendiente. Ahora cualquier estado sin pagar pasa a Pagado y muestra su nombre. Cada cambio de estado queda en `monotributo_eventos` con quién y cuándo.
- Permisos: en Monotributo, el rol "Solo lectura" (viewer) tampoco edita (antes no se aplicaba en ningún módulo; en los demás sigue igual).

## Sesión del 16-nov (Giuliana) — Monotributo etapa 2: importación de la planilla

- **SQL `supabase/importar_monotributo_planilla.sql` — corrida** el 16-nov. **Fuera del repo** (datos de clientes, en `.git/info/exclude`); lo genera un script desde `monotributistas-revision.xlsx`. Todo en una transacción con controles: si BOS cambió desde el control (cantidad de altas ≠ 43 o cruces ≠ 180) se deshace solo. Probado contra una base en memoria que replica el estado del control.
- Qué hace: 43 altas (41 de la lista + Corna Hayes Facundo 20344352934 + Corna Hayes Florencia 27399116649); el "CORNA HAYES FACUNDO" que ya existía tenía el CUIT de Florencia → CUIT vacío (sin renombrar) y dos marcas rojas (CUIT y posible duplicado); 58 reasignaciones (57 Candela R. → Candela P. + Demb → Candela R.), 5 responsables asignados, 7 quitados ("Candela" sin inicial), todo con historial desde 11/2026, motivo "Importación planilla monotributo", sin mails; Monotributo agregado a Barraza, Miguez, Aristizabal Natalia y Medeot; 20 bajas del servicio (Martinez Alan, Veron Diego, Acosta Daniel y Rodriguez Carlos quedan activos y en rojo); fichas de los 180 clientes; estados sep-nov 2026 (origen importado, sin los PENDIENTE de AVISAR en sep/oct, no pisa meses ya marcados); deuda e intimación en noviembre; marcas de revisión.
- Código: administrativo/cobranzas nunca aparecen como responsables ni en métricas de Monotributo (`puedeSerResponsable` en `lib/monotributo.ts`: Seguimiento, Equipo, Dashboard, Productividad).
- **Pendiente fuera de código (admin en `/equipo`):** Candela R. no tiene el área Monotributo ni login; Sofia P. no tiene login (completar mail + "Reenviar acceso"). Janina: destildarle Monotributo (y Contable).
- Sigue: etapa 2b (cola "A revisar" con confirmación en lote; hoy las marcas se ven en la ficha del cliente).

## Sesión del 16-nov (Giuliana) — Monotributo etapa 1 (directo en `main`, decisión de Giuliana)

- Guía del módulo: `modulo-monotributo-arranque.md` (Descargas de Giuliana) + `monotributistas-revision.xlsx` (datos a importar en la etapa 2; fuera del repo).
- **SQL `supabase/add_monotributo_etapa1.sql` — corrida** por Giuliana el 16-nov (con backup antes). Amplía el CHECK de `monotributo_tareas.cuota_estado` (pendiente / vep_generado / en_borrador / enviado / avisado / pagado / no_pago; lo cargado sigue valiendo), agrega columnas de estado/VEP/deuda/intimación y crea `monotributo_clientes`, `monotributo_revisiones`, `monotributo_eventos`.
- Ficha del cliente: sección "Monotributo" editable (`MonotributoSeccion.tsx`, acciones en `monotributo/fichaActions.ts`), marcas rojo/amarillo y su historial. La ficha se abre ahora también desde Seguimiento de Monotributo. Reglas en `lib/monotributo.ts`, sincronización de marcas en `lib/monotributoServer.ts`.
- Decisiones de Giuliana: contacto propio del módulo (no se toca `clientes.emails_contacto`); AVISAR con QR/PMC = avisa + envía; Resolución ARBA como texto sin lógica; categoría vacía (más adelante, sugerencia desde el importe del VEP); se importan septiembre y octubre como historial (sin los PENDIENTE de clientes AVISAR); "Pagado" a mano, y pasado el vencimiento del 20 un VEP enviado sin pagar va a "A revisar" en amarillo ("verificar pago"), nunca a "No pagó" solo.
- Altas de clientes que no están en BOS: solo con OK de Giuliana sobre la lista completa; quedan con el servicio monotributo y nada más.
- **Janina** (administrativa): en Monotributo tiene que quedar en solo lectura y fuera de las métricas de responsables. Sin cambios todavía: propuesta pendiente de OK.

## Sesión del 04-nov (Matías) — vencimiento F.931 corrido por feriados (visita del Papa)

- ARCA corrió el vencimiento de la liquidación de octubre 2026 de 9-10-11/11 a 11-12-13/11 (DNU 1103/2026: feriados por la visita del Papa León XIV). Corregido a mano en `FECHAS_2026` (`src/lib/vencimientos.ts`), confirmado por Matías. Pusheado (`ac35448`).
- Surgió la idea de un **override manual de vencimientos** para Sueldos (al estilo del nivel 3 "fecha manual por balance" que ya existe para Contable en `/productividad/configuracion`), para no depender de un deploy cada vez que ARCA corre una fecha así. **Matías decidió dejarlo para más adelante** — no es un pendiente bloqueante, solo queda anotada la idea para cuando se quiera retomar.
- Importante para la próxima vez que pase algo similar: el F.931 de años con calendario oficial cargado (como 2026) nunca pasa por `esDiaHabil`/corrección de días hábiles — devuelve directo la fecha hardcodeada de `FECHAS_2026`. Un feriado ad hoc solo se refleja si alguien edita esa tabla a mano (como se hizo acá) o si se construye el override pendiente del punto anterior.

## Sesión del 29-oct (Giuliana) — FAL (Fondo de Asistencia Laboral) en Sueldos

- **SQL `supabase/add_clientes_fal.sql`** (tabla nueva `clientes_fal`, una fila por cliente) — **corrida** por Giuliana el 29-oct. Probado en producción tildando un paso.
- Cuatro pasos por cliente con fecha y persona: Aviso enviado, Respondió, ID FAL (reusa `clientes.id_fal` de Matías; la fecha de carga queda en `clientes_fal.id_fal_en`, solo cuando se carga desde FAL), Confirmado en ARCA. Acciones en `seguimiento/falActions.ts`, gateadas por `requireAreaOrAdmin("sueldos")`.
- Cartel en Seguimiento (`FalCartel.tsx`) desde el período oct-2026 hasta el día anterior al corte, con alerta "respondieron y falta confirmar en ARCA" y lista para marcar.
- Fecha de corte: Productividad → Configuración (`objetivos_area` sueldos, `fal_fecha_corte`, provisoria 15/01/2027). Al llegar, `aplicarDefaultFal` (`lib/falServer.ts`, corre al abrir Seguimiento) marca una sola vez "Asignado por default" con motivo a los no confirmados; candado por corte (`fal_default_aplicado_para`) y por fila (`default_aplicado_en`) para no pisar correcciones ni barrer clientes nuevos.
- Sección FAL editable en la ficha del cliente (`FalSeccion.tsx`: Panel General, Contable y la llavecita de Seguimiento). Columnas FAL en el Excel de Seguimiento.

## Sesión del 29-oct (Giuliana) — rama `giuliana/dashboard-sueldos-objetivos`, PR para que revise Mati

Dashboard de Sueldos (sin cambios de base):
- "En objetivo" (F.931 y Recibos) medía mal: contaba como verde lo pendiente todavía en plazo y lo detectado por Drive sin fecha. Ahora `clasificarEnVivo` (`lib/objetivoSueldos.ts`): verde = hecho con tilde ≤ objetivo; amarillo = hecho entre objetivo y límite; rojo = hecho después del límite o pendiente con el límite vencido; gris = pendiente en plazo; "sin fecha" = hecho por Drive sin timestamp (aparte, no cuenta como en objetivo — decisión de Giuliana). Fechas comparadas por día en hora de Argentina. Se ve "15/22 en objetivo · 2 fuera · 5 pendientes". El Excel del Dashboard usa lo mismo. `clasificarEstado` (la vieja) se reemplazó; `clasificar` de Productividad no se tocó.
- Cuadro "Objetivo del área": tarjetas por tanda de CUIT + Recibos, la próxima resaltada con "faltan X días hábiles" (sin feriados), las pasadas en gris.
- Tarjetas "Recibos liquidados" / "F.931 presentados" con el formato de "Avance global"; "Avance global" aclara que el total = clientes × 2 (recibos + F.931).

## Pendientes al cerrar la sesión del 29-oct (Matías)

Hecho ese día:
- Sueldos: nuevo campo `clientes.id_fal` (alfanumérico), editable junto al CUIL de ARCA en Panel General (alta/edición) y en Empresas (alta/edición), visible en la ficha de cliente de solo lectura. `supabase/add_clientes_id_fal.sql` **corrida** por Matías el 27-oct.
- Permiso: liquidadores (área Sueldos) ya pueden dar de alta clientes nuevos, no solo editarlos — antes `crearClienteConServicios` (Panel General) y `crearEmpresa` (Empresas) exigían admin/administrativo; ahora aceptan también a cualquiera del área Sueldos (`requireAreaOrAdmin("sueldos")`), igual que ya regía para editar. Alcance acotado a pedido: solo "agregar clientes", no se tocó el resto de lo que sigue siendo exclusivo de admin/administrativo en Panel General (editar/dar de baja cualquier cliente, exportar, backup) ni en Empresas (reasignar liquidadora, ver todas las carteras por defecto).
- Ítem 115 (resto de las "opciones de estado faltantes" del ESTATUS): "Presenta el cliente" agregado como opción más de 855/F899/F713/F657/IGJ (junto a Pendiente/Presentado/N/A) — significa que ese trámite puntual lo hace el cliente directo, no el estudio; no cuenta en productividad (`/productividad/contable`, igual que N/A) ni se pinta como vencido en el semáforo de la fecha. Tasa IGJ: la etiqueta pasa de "Enviada" a "Pago" (el valor guardado en la base sigue siendo `enviada`, no hizo falta migrar nada). Queda sin resolver del 115: "Suspendido" (ESTATUS) = "Frenado" (BOS) — sigue dependiendo de la decisión de fuente de verdad (ítem 134).
- Releída la planilla (export del 29-oct) para ver qué cambió: conteo nuevo 90 Hecho/13 Semi Hecho/1 Hecho con bug/2 Pendiente de definir/40 Pendiente. Ítem 114 sigue figurando "Pendiente" en la planilla pero ya está hecho en código (desactualizado, no tocar). Los ítems 130-135 (importar el ESTATUS) ahora tienen el detalle completo escrito adentro de la propia planilla (clientes puntuales, CUITs, responsables que faltan en BOS, casos donde BOS va adelante) — ya no hace falta un archivo aparte para encararlos.
- Ítem 130 (importar ESTATUS) — releída la planilla del 29-oct (export nuevo), que ahora trae el detalle completo de las diferencias con nombres puntuales. Primer bloque resuelto: los 14 clientes 2026 que el ESTATUS ya tenía como "Presentado en ARCA" (Bimares, Brulem, Estudio Queirolo, Maxigas, Danra Plain, Termogross, Rialto, Ishyma, Cisec, Samray, Four Ducks, Mayonesa, Anyx, Rodball) se actualizaron en BOS con `supabase/estatus_2026_presentados_arca.sql` **corrida** por Matías el 29-oct (14 filas, confirmado por el `returning`). Termogross e Ishyma quedan sin responsable asignado (decisión de Matías). Construcciones Armani 2025 (cliente inactivo, balance frenado): decidido por Matías el 29-oct, se deja como está, no se toca.
- Ítem 130/131 — Matías consiguió el archivo real `ESTATUS BALANCES 29102026.xlsx` (el que faltaba desde hacía semanas). Con eso se resolvieron los 5 "diferencia sin especificar" de 2025: Black Fish, Detectar USH, Apus Mart, Lipiant y Neo Kings SAS pasan a Finalizado/Presentado en ARCA con 855/F899/F713/F657 presentados (`supabase/estatus_2025_presentados_arca.sql`, **corrida** por Matías el 29-oct, confirmada de a un `update` por vez). Ítem 131 en acción real: "Neo Kings SAS" en BOS es "NEOKING SAS" en el ESTATUS — el cruce por nombre solo no alcanzaba, hubo que mirar el CUIT. Lipiant además tiene Tasa IGJ "Enviada" con correlativo 1986512; Neo Kings tiene un correlativo (1996991) pero IGJ/Tasa seguían "Pendiente" en el propio ESTATUS — se guardó solo el número, sin tocar el estado.
- **Ítem 130 dado por completo por Matías el 29-oct.** Quedan sin crear a propósito los balances de los clientes que nunca tuvieron uno (CCGM Forno, Customcoffee, Electronic Solutions, Fundación Pan y Arte, Grupo Tolf, Mascotienda, Prumarket83, Rivadavia, Herpam) — las fechas de cierre quedaron identificadas en el ESTATUS más arriba por si se retoma más adelante, igual que los dos casos raros (Fundación Pan y Arte/Pan y Arte SRL con "Frenado" vs "Sin asignar" según la columna, y Grupo Tcer con la nota de "dar de baja, no hice balances") y el dato de Smart Farming (ítem 135, sigue aparte).
- **Ítem 131 dado por completo por Matías el 29-oct.** Se verificaron los 4 casos que nombraba la planilla (Rodal, GEN, Mayana, IGI Bariloche/Madryn — 5 clientes): cruzando por CUIT contra el ESTATUS, cada uno tiene un único cliente en BOS, sin duplicados pese a usar un nombre corto distinto de la razón social. El cruce por CUIT (no por nombre) ya se venía aplicando en la práctica al resolver el ítem 130 (caso Neo Kings SAS / NEOKING SAS).
- **Ítem 132 dado por completo por Matías el 29-oct — no requería ningún cambio en BOS.** BOS nunca lee las fechas del ESTATUS: calcula el vencimiento siempre desde `fecha_cierre` con la fórmula única (`vencimientosContables.ts`), nunca con un valor a mano. Se confirmaron los errores que señalaba la planilla, pero están todos adentro del ESTATUS (no en BOS): Smart Farming tiene "15/08/2027" fijo en vez de fórmula (el cálculo real da 13/08/2026); Brulem tiene un valor corrupto en la fecha del 855; Bacaro y Electronic Solutions tienen esa celda vacía. Corregir eso es tarea de quien mantiene el ESTATUS, no de BOS.
- **Ítem 133 — bloqueado, necesita confirmación de Matías.** Confirmado en el ESTATUS 2026: Cristina (12 clientes), Diego (7) y Nicolás (6) figuran como responsable. En BOS: **Cristina y Nicolás no existen** (ni activos ni inactivos, en ningún módulo); **Diego existe pero está inactivo y cargado en Sueldos**, no en Contable. Falta que confirme: (1) si Cristina y Nicolás siguen en Contable hoy — si sí, crearlos en `/equipo` (nombre completo + mail); (2) si Diego sigue en el estudio y ahora en Contable — reactivarlo y agregarle el área, o si ya no está, dejar sus 7 clientes para reasignar a otra persona. Recién con eso resuelto se pueden reasignar los 25 balances (12+7+6) del "sin asignar" al responsable correcto.
- **Ítem 134 dado por completo por Matías el 29-oct.** De los 5 casos que nombraba la planilla (VVG, Codetria, Ideharcelas, Belgae, Tajmetal), comparados contra el ESTATUS real: Belgae y Tajmetal no tienen conflicto real (Belgae incluso confirma que ahí BOS va adelantado, como decía la nota); Ideharcelas y Codetria quedan atados al ítem 133 (el ESTATUS les pone de responsable a Cristina y Diego, los mismos sin resolver); VVG tenía un bug propio de BOS -- `info_recibida=true` pero `avance=0` (debería ser 25 según `calcularAvance`), corregido con `supabase/estatus_item134_vvg_avance.sql`, **corrida** por Matías el 29-oct.
- Ítem 117 — **corrección de un arreglo previo incompleto:** lo que se hizo el 26-oct (renombrar la columna "Con avance" en la tabla por contador) resolvía una colisión distinta a la que describía la planilla. El problema real: la tarjeta "En proceso" del Dashboard (`contable/dashboard/page.tsx`) juntaba Asignado+Legalizado bajo un nombre que no existe en ningún otro lado del módulo (la tabla de Seguimiento y la barra por año ya distinguían los dos). Se separó en dos tarjetas, "Asignado" y "Legalizado", mismos nombres que usa el resto. De paso, se renombró el campo interno `enProceso` del resumen por contador a `conAvance` (ya se llamaba así en la UI desde el 26-oct, pero la variable seguía con el nombre viejo) para no repetir la ambigüedad. Ítem 117 ahora sí queda resuelto del todo.

## Pendientes al cerrar la sesión del 26-oct (Matías)

Hecho ese día:
- Ítem 119 — rol "administrativo" (consulta solo lectura en Contable, acceso completo a Libros, edita Panel General como un admin; no el resto de acciones exclusivas de admin). `supabase/add_rol_administrativo.sql` **corrida** por Matías el 26-oct.
- Ítem 80 — Seguimiento ya no muestra a la persona de una asignación vieja tapando una edición directa del responsable más reciente (gana quien se tocó último, comparando `asignaciones.creado_en` contra `clientes.fecha_modificacion`). No toca Productividad (resuelve períodos históricos, ahí sigue ganando la asignación histórica).
- Ítem 147 — Sueldos: botón "Descargar Excel" en Dashboard y en Seguimiento (checklist del período), mismo patrón que Libros (`obtenerDatosDashboardSueldos`/`obtenerSeguimientoSueldos` en sendos `datos.ts`). El backup de Sueldos ya existía solo en el Dashboard; no se duplicó en Seguimiento.
- Contable: tooltip (`title`) con el texto completo al pasar el mouse por nombre de cliente y observaciones cortados.
- Decidido: IGJ y Tasa quedan como desplegable (no se pasan a casilla).
- Repaso general de este archivo: varias notas de sesiones previas (F657, IGJ/Tasa, "Legalizado→Finalizado", filtro por defecto de Panel General/Empresas, ítem 119 en la sección del 118) estaban desactualizadas — ya se habían resuelto en código pero seguían anotadas como pendientes. Corregidas/tachadas donde correspondía, incluyendo el intento (sin resultado, ARCA no publicó aún) de confirmar la fecha de F.931 de enero 2027.
- Ítem 116 — Nº correlativo IGJ: columna propia `balances.igj_numero` (antes se anotaba en Observaciones), editable en Contable junto a IGJ/Tasa. `supabase/add_balances_igj_numero.sql` **corrida** por Matías el 26-oct.
- Ítem 117 — Contable Dashboard: la tarjeta de arriba y la tabla por contador usaban el mismo nombre "En proceso" para dos cosas distintas (Asignado+Legalizado vs avance>0%). Se renombró la columna de la tabla por contador a "Con avance" (sin tocar ningún cálculo).
- Ítem 112 — Ficha de cliente abierta desde Contable: el link "Carpeta de Drive" apuntaba siempre a la carpeta de Sueldos (`clientes.drive_folder_id`, un solo campo para todo el sistema). Se ocultó ese link específicamente en la ficha de Contable (`ocultarDrive` en `FichaClienteBoton`) para no mostrar una carpeta equivocada — es la opción que el propio ítem dejaba como salida si no valía la pena crear un campo de Drive propio para Contable.
- Ítem 125 — Mapa de carga (Dashboard Contable): default pasó de "por fecha de cierre" a "por fecha de vencimiento"; ahora solo cuenta balances no finalizados; se agregó la leyenda de lectura al pie.
- Ítem 126 — "Próximos vencimientos" (Dashboard Contable) se separó en dos tablas: "Vencidos" (sin techo) y "Próximos 30 días" (hasta 15), en vez de una sola mezclada con tope de 10.
- Ítem 93 — **corrección de algo que yo mismo había marcado mal antes:** F657 SÍ perdía el N/A al tocar la casilla (el commit `720c151` del 23-oct lo había convertido a casilla binaria, no lo había arreglado — leí mal la nota vieja). Ahora F657 usa `FormVtoSelectCell` (select invisible de 3 opciones: Pendiente/Presentado/N/A, igual que IGJ).
- Ítem 115 (primer punto, "N/A en todos"): mismo arreglo del 93 extendido a 855, F899 y F713 — los tres tenían la misma casilla binaria y el mismo riesgo latente. `FormCheckCell`/`FormVtoCheckCell` quedaron sin uso y se borraron. Quedan sin tocar del 115: "Presenta el cliente" (estado nuevo, falta definir dónde aplica), "Pago" vs "Enviada" en Tasa IGJ (no está claro si son lo mismo) y "Suspendido"=Frenado (decisión, depende del ESTATUS).
- Ítem 110 — Nuevo campo `clientes.fecha_alta_estudio` (cuándo el cliente entró al estudio, distinto de `fecha_alta` que es cuándo se cargó en BOS), editable en Panel General → Editar → bloque Contable, debajo de la fecha de cierre. Solo guarda el dato — la decisión de si el primer balance "no corresponde" la sigue tomando el contador a mano (ítem 108). `supabase/add_clientes_fecha_alta_estudio.sql` **corrida** por Matías el 26-oct.

Queda pendiente, fuera de código:
- **Janina:** sigue sin destildarle el área Contable en `/equipo` (viene del 23-oct, ver abajo).
- Si se le quiere dar el rol administrativo a alguien, falta tildarle las áreas Contable y/o Libros en Equipo.

## Pendientes al cerrar la sesión del 23-oct (Matías)

Hechos ese día: ítems 105, 106, 107, 109, 122, 118, 85, 81, 82, 129 y 124 (detalle en cada bloque de abajo). Quedan sin cerrar, todos fuera de código:
- **108 (No corresponde):** hecho; falta la prueba con el caso testigo Smart Farming 2026. Smart Farming S.R.L. está activo pero **no tiene el servicio Contable** ni ningún balance: definir si se le activa, su fecha de cierre y el motivo (ítem 135, equipo contable).
- **Fecha de cierre fija faltante** (no se generan sus balances): Fundación Pan y Arte, Herpam SA, Pan y Arte SRL, Rivadavia SA.
- **Janina:** destildarle el área Contable en `/equipo`.
- **F.931 2027:** cargar el calendario oficial cuando lo publique ARCA, y verificar la fecha cargada de diciembre 2026 CUITs 0-3 (09/01/2027, sábado).
- **124:** cargar las fechas reales de presentación de los 71 balances terminados (a mano o importándolas del ESTATUS, ítems 130/134).
- Desde la PC de Matías los commits salen como `athenasystemslatam` (config local del repo), y Claude in Chrome solo se usa desde el perfil aislado "Claude BOS".

## SQL pendiente de correr en Supabase

- `add_libros_sacar_de_cola.sql` (12-nov, Libros "Sacar de la cola": estado final `quitada` + columnas `quitada_en/por/motivo` en `libros_tareas`).

Antes de eso, ninguno (Libros: etapas 1 a 11 corridas al 20-oct; `add_balances_vto_ganancias.sql`, `add_contable_reglas_vencimientos.sql`, `add_balances_no_corresponde.sql`, `add_clientes_cierre_cambios.sql` y `add_balances_fechas_reales.sql` corridas por Matías el 23-oct; `add_rol_administrativo.sql`, `add_balances_igj_numero.sql` y `add_clientes_fecha_alta_estudio.sql` corridas por Matías el 26-oct; `add_clientes_id_fal.sql` corrida por Matías el 27-oct).

### Objetivo "0 en término" — ítem 124 (23-oct, Matías)

- Causa: `add_balances_fechas_automaticas.sql` (20-oct) cargó en lo ya presentado `presentado_fecha`/`f855_fecha` = `updated_at` (fecha de la migración), así que todo daba tarde.
- `presentado_fecha_real` / `f855_fecha_real`: true en lo que BOS registra solo desde el 21-oct y en lo cargado a mano (Seguimiento → ⋯ → "Fechas de presentación…"). Lo aproximado no cuenta ni en término ni tarde: Dashboard muestra "· N sin fecha real" y Seguimiento marca "!" junto a "En ARCA".
- F.855 en la línea del objetivo es a propósito (ítem 70: piso = balance y 855 en término).
- Las fechas reales históricas probablemente estén en el ESTATUS de balances: importarlas es parte del ítem 130 (definir antes qué fuente manda, ítem 134).

### Fecha de cierre fija que genera el balance de cada año — ítem 109 (23-oct, Matías)

- Ya existía (`04305ed`): `clientes.cierre_ejercicio_mes/dia`, editable en Panel General → Editar (con Contable), autocompleta "Agregar balance".
- Nuevo: botón "Generar balances {año}" en Seguimiento Contable (`generarBalancesDelAnio`): un balance "Sin asignar" por cliente activo con Contable y cierre fijo que no lo tenga; muestra antes la lista y los clientes sin cierre fijo. No toca los existentes.
- Nuevo: cambiar un cierre ya cargado pide motivo y queda en `clientes_cierre_cambios`. El balance cuya fecha no coincide con la fija se marca con "!" en la columna Cierre.

### Contable: resp. 2 y balance nuevo — ítem 82 (23-oct, Matías)

- "+ resp. 2" ahora muestra el segundo desplegable (antes guardaba "" y nunca aparecía); no guarda nada hasta elegir a alguien.
- "Agregar balance" recarga la página al crear, así el balance aparece al toque (igual que "Generar balances").
- El punto 2 del ítem (elegir responsable pasa de Sin asignar a Asignado) ya estaba resuelto por el ítem 34.

### Guardados que fallaban sin aviso — ítem 81 (23-oct, Matías)

- `src/components/AvisoErrorGuardado.tsx`: `guardar(accion)` devuelve el error de una Server Action (o de conexión) y `useAvisoErrorGuardado()` muestra un aviso abajo a la derecha. Usarlo en cualquier pantalla nueva con cambios optimistas.
- Seguimiento Sueldos: casillas (recibos, F.931, etc., Preliquidado/Novedades) vuelven atrás si el guardado falla. Legajos, observaciones, nota sig. mes y alícuota ART no borran lo escrito, solo avisan.
- Contable: cualquier cambio de la fila (casillas, EECC, responsable, frenar, no corresponde, observaciones) vuelve el balance a como estaba y avisa.

### Años fijos y 2027 — ítem 85 (23-oct, Matías)

- Contable: el selector de años sale de `getAniosContables()` (`src/lib/aniosContables.ts`): años con balances desde 2025 + el año en curso. 2027 aparece solo en enero.
- F.931: `FECHAS_OFICIALES` en `src/lib/vencimientos.ts`, por año. **Pendiente: cargar 2027 cuando ARCA publique el calendario** (suele ser en diciembre), mismo formato que 2026. Hasta entonces 2027 usa estimado (9/10/11 del mes siguiente corrido a día hábil, sin feriados) y `/vencimientos` lo avisa en naranja.
- `/vencimientos` ya no dice 2026 fijo: año del mes de trabajo, con flechas para cambiar; el link del Dashboard de Sueldos lleva al año del período.
- Aviso de vencimientos del período diciembre (SeguimientoClient) se calculaba con el año siguiente → corregido.
- **A verificar:** el dato oficial cargado para F.931 de diciembre 2026, CUITs 0-3, es 09/01/2027, que cae sábado. Confirmar contra la resolución de ARCA (probablemente sea lunes 11/01). **Intentado el 26-oct:** ARCA todavía no publicó el calendario 2027 (suele salir en diciembre) — no hay nada para cargar/confirmar todavía, no repetir la búsqueda antes de diciembre.

### Responsables inactivos en Contable — ítem 118 (23-oct, Matías)

- "Inactivo" para Contable = `activa: false` o sin el área `contable` en `equipo_modulos`. Sigue visible con su nombre + "(inactivo)" en los balances donde ya está (Seguimiento: opción deshabilitada en el desplegable, no se puede asignar a otro), en el resumen por contador del Dashboard y en Productividad Contable (ahora trae también a los dados de baja).
- **Janina** no se saca por código: tiene marcada el área Contable en `/equipo`. Hay que destildársela ahí (lo hace un admin).
- ~~Ojo ítem 119 del estatus: figura "Hecho" pero no existe ningún rol "administrativo" en el código~~: resuelto el 26-oct, ver arriba.

### Cruce del estatus del 23-oct (Matías)

Figuran pendientes en el Sheet pero ya están hechos: 79 y 127 (`6c3c41b`), 91 (con el 107), 120 (`94bd7a3`), 121 y 123 (`d33861c`), 64 (`84b6665`/`afcaf55`), 76/77/78 (20-oct, ver arriba), 109 (este), 114 (fecha de recepción ya se guarda, `156f2d0`), 93 (F657 pasó a casilla, `720c151`). 122 (avance en 0 en el Dashboard: la consulta no traía envio1/info_recibida/estado_eecc) corregido el mismo día, junto con las columnas "Total {año}" del resumen por contador.

### Estado "No corresponde" en Contable (23-oct, Matías)

- Manual como Frenado (menú ⋯ → "No corresponde…", motivo obligatorio: otro estudio / entró con el ejercicio iniciado / baja / otro). Se vuelve con "Vuelve a corresponder" (recalcula desde EECC).
- `cuentaBalance()` en `contable/semaforo.ts`: filtro único para no contarlos. Aplicado en Seguimiento (chips y conteo por responsable; solo se ven en el chip "No corresponde"), Dashboard, Vencimientos, Equipo y Productividad Contable. Cualquier pantalla nueva que cuente balances tiene que pasar por ahí.

### Reglas de vencimiento configurables — ítem 91 (23-oct, Matías)

- Una sola fórmula: `src/lib/vencimientosContables.ts` (pura, la usa también ContableClient) + `vencimientosContablesServer.ts` (`getContextoVencimientos().resolver(balance)`). La usan Seguimiento, Dashboard, Vencimientos y Productividad Contable; no volver a escribir `cierre + N` en una pantalla.
- Niveles: (1) regla por vencimiento base + días en `objetivos_area.config.reglas_vto` (espejo en `balance_dias_vto`/`f855_dias_vto_extra`), más el ajuste en días por cliente del ítem 67; (2) prórroga por rango de cierre; (3) fecha manual por balance con motivo. Todo desde Productividad → Configuración (solo admin). Marcas P/M en Seguimiento y Vencimientos, con el motivo en el globito.
- Reemplaza lo del mismo día: se sacaron el botón "Prórroga Ganancias" y la edición de la fecha de Ganancias en Seguimiento.
- Quedó afuera (ítem aparte): correr fechas por fin de semana o por terminación de CUIT.

### Vencimiento de Ganancias como fecha propia (23-oct, Matías)

- `balances.vto_ganancias`: null = regla (mismo día que el VTO balance, cierre + 135); con fecha = prórroga. Se edita en Seguimiento Contable (columna "Vto Gcias", azul si está prorrogado, ↺ para volver a la regla) o en lote con "Prórroga Ganancias" (por mes de cierre del año fiscal, pisa también los cargados a mano — `aplicarProrrogaGanancias`).
- No mueve el VTO balance ni F.855/F899/F657, ni los filtros "Vencidos"/"Vencen en 30 días" (siguen por VTO balance). Vencimientos suma la columna "VTO Ganancias".

### `.claude/settings.local.json` fuera de Git (23-oct, Matías)

- Son los permisos que cada persona le aprueba a Claude Code en su PC; estaba commiteado y se mezclaban entre cuentas. Se sacó del repo (`git rm --cached`) y quedó en `.gitignore`. **Ojo Giuliana:** al hacer `git pull` de este cambio, Git **borra tu copia** del archivo. Antes del pull, copialo afuera (`copy .claude\settings.local.json %TEMP%\`) y después volvelo a poner en `.claude\` — o no hagas nada y Claude Code te vuelve a pedir los permisos de a uno. No afecta a la app ni a producción.

### Velocidad de todo BOS (20-oct, `2e651a4` + `f6d6a3e`)

- La sesión se consulta una vez por click (`getUsuario` con `cache()` en `lib/auth.ts`).
- Seguimiento/Dashboard de Sueldos, Productividad, Empresas, Panel General, Impuestos, Monotributo y Contable: consultas en paralelo en vez de una atrás de otra; Contable ya no repite consultas.
- Copiar legajos del mes anterior: al instante si el período es nuevo; si no, como mucho 1 vez por hora (tag `sueldos-legajos`, invalidado por `updateLegajos`).
- Tareas y asignaciones se leen de a 1000 filas (`traerTodas`): antes PostgREST las cortaba en 1000 sin avisar (Productividad, Empresas y legajos ya superaban ese número).
- Quedó afuera a propósito: cambiar el `<a>` del Sidebar por `<Link>` (riesgo de datos viejos, ya pasó), `loading.tsx` global e índices nuevos (requieren SQL).

### Velocidad de Libros (20-oct)

- Vercel (`pdx1`, Portland) y Supabase (`us-west-2`, Oregon) están en la misma zona: no hace falta cambiar la región.
- Cartel de Objetivos en caché 5 min y lo automático (`sincronizarLibrosAutomaticos`) como mucho cada 10 min al abrir pantallas; los dos se invalidan al guardar cualquier cosa en Libros (`refrescarLibros()` → `revalidateTag(TAG_LIBROS)`). El cron usa `sincronizarLibrosAutomaticosAhora` (sin caché). Cambios hechos fuera de Libros (estado del cliente en Panel General, balances en Contable) se reflejan en el cartel en hasta 5 min.
- `libros/loading.tsx`: esqueleto de carga al navegar entre pantallas de Libros.

### Clientes inactivos en Libros (20-oct)

- El servicio Libros no se da de baja: un cliente está en Libros mientras esté activo en BOS (`clientes.estado = 'activo'`). Seguimiento, Dashboard, Objetivos, mails y lo automático solo cuentan clientes activos (`clientes!inner(...)` + `.eq("clientes.estado", "activo")`). Libros → Clientes tiene Activos / Inactivos / Todos (arranca en Activos); el historial de los inactivos se conserva y se ve en su ficha. El estado del cliente se cambia solo en Panel General.

### Objetivos de Libros (20-oct, `src/lib/librosObjetivos.ts`)

- Métricas que calcula BOS: % SA/SAS con mandato cargado, % mandatos vencidos con renovación iniciada / cerrada, % libros con dato completo (último copiado + folios), % clientes con puesta al día completa, % envíos anuales copiados dentro de 60 días (desde que se crearon las tareas por balance legalizado).
- Cartel fijo arriba de todas las pantallas de Libros (`libros/layout.tsx`) con los objetivos actuales; Dashboard con sección Objetivos primero y Cumplidos. Con fecha límite, al llegar a la meta pasan solos a cumplido; sin fecha = permanente.
- Se editan en Configuración (admin), con machete SMART en el "?".

### Mails de Libros (20-oct, `src/lib/librosMails.ts`)

- Cron diario `/api/alertas/libros` (8:00 ART, solo corre desde `main`). Lunes a viernes: **mail diario** a cada
  persona del equipo de Libros (equipo_modulos 'libros', con mail, no excluida) con lo de sus clientes (responsable
  de Libros del cliente o del pedido) más lo de clientes sin responsable: seguimientos vencidos, avisos de mandato
  (cada umbral una sola vez) y folios bajos sin pedido. Si nadie del equipo lo recibe, va a los admins.
- **Resumen semanal** el día configurado (viernes por defecto) a las personas elegidas (por defecto los admins):
  puesta al día, mantenimiento, tareas por prioridad, mandatos y avance por responsable.
- Se configura en Libros → Configuración → Mails. Reemplazó a `sendAlertasLibros` de `email.ts` (un solo mail a
  ADMIN_EMAIL).

Ninguno de Libros. Corridos el 19-oct: `add_libros_etapa9.sql` y la importación de ENTRADA Y SALIDA e INCIDENCIAS
del sheet (`supabase/importar_libros_movimientos_control.sql` + `importar_libros_movimientos.sql`, fuera del repo por
datos de clientes; se generan desde los CSV de Descargas). Cruce: 336 de 355 movimientos (136 con libros separados,
200 con el texto del sheet) y 27 de 29 incidencias; quedaron afuera clientes que no están en BOS (DIGISTORE, NORTH
COFFEE, ROGEM, LOGISTICA DIEB…) y filas con dos clientes ("MIT, GETEL FIRST", "BLACKWATER/IVAISA"). Tipo y destino
deducidos del comentario; 32 ambiguos quedaron como entrada / otro. Lo importado tiene `importado = true`.
"BARILOCHE" → IGI BARILOCHE y "MADRYN" → IGI MADRYN (cruce por nombre) confirmados por Giuliana.

**Última importación del sheet (20-oct)** — `supabase/importar_libros_delta_20oct{,_control}.sql` (fuera del repo):
diferencias del sheet contra lo importado el 19-oct. Se aplicaron 49 prioridades reordenadas, los copiados del 19/10
de IVAISA y SAMRAY (actas), 7 movimientos del 14 al 19/10 (6 libros quedaron "en la copiadora" con la tarea en
Copiándose) y 1 tarea nueva (BOULEVARD PILAR · Inventario y Balance). **No** se importaron 794 filas de
ACTUALIZACION generadas en bloque (una por libro de cada cliente, "P1 · Pendiente"): BOS ya las calcula en "Atrasos
sin asignar". Desde el 20-oct el sheet queda en solo lectura: todo se carga en BOS.

`add_libros_etapa8.sql` (vencimiento preciso del mandato) también corrido el 19-oct.

`add_libros_etapa7.sql` (Dashboard: fecha meta y `libros_snapshot`) corrido el 20-oct.

Corridos el 19-oct: `add_libros_etapa6.sql` y la importación del trabajo en curso del sheet
(`supabase/importar_libros_trabajo_control.sql` + `importar_libros_trabajo.sql`, **fuera del repo** por datos
de clientes, en `.git/info/exclude` de la PC Windows; se generan desde los 4 CSV de Descargas). Antes,
`add_libros_etapa3.sql` y `add_libros_etapa4.sql` verificados como aplicados.

Resultado de la importación (control previo): 33 libros dados de alta como tomo 1 con nota "completar rúbrica,
folios, último copiado y ubicación", 102 tareas abiertas (prioridad a mano "Orden del sheet"), 64 copiados de
historial, presupuestos de tomo/libro nuevo (7 omitidos por tener uno abierto) y 36 facturas de la copiadora
(RODAL y GEN cruzados por CUIT; HYGGE y VVG por nombre, inactivos). Hay dos "Candela" activas: el responsable
de los presupuestos se asignó solo si había una sola en el equipo de Libros.
**Quedaron afuera** FLASHOVER y FUNDACION PAN Y ARTE (sin servicio Libros) y TALLER BILLY (inactivo): cuando
se les active Libros y se cargue el tipo societario, se vuelve a correr la importación (no duplica).

## Módulo Libros Societarios (en producción desde el 20-oct-2026; rama `libros/modulo` integrada a `main`)

Reemplaza el Google Sheet "GESTION DE LIBROS". Se trabaja en la rama `libros/modulo` y se integra a `main` por PR, por etapas (cada una se muestra en el deploy de prueba de la rama antes de seguir):
1. ✅ SQL `add_libros_etapa1.sql` (**corrido** en Supabase el 16-oct): `clientes_societario`, `libros_catalogo` (43 libros cargados), `libros`. Ficha "Societario y libros" en `/libros/clientes/[id]`.
2. ✅ Seguimiento (`/libros`): SQL `add_libros_etapa2.sql` (**corrido** 16-oct: `libros_estados`, `libros_tareas`, `libros_pedidos` — esta última sin pantalla hasta la etapa 3). Cola por cliente (un bloque por cliente y nivel; el nivel es el de su tarea más urgente; subir/bajar renumera `orden_manual` de las tareas abiertas del cliente). Prioridad propuesta por `prioridadSugerida` en `src/lib/libros.ts`; `prioridad_manual` solo si se cambió a mano (con motivo). "Al día" en `libroAlDia`: anual = último cierre con balance vencido (cierre + 135 días), trimestral = último trimestre cerrado hace +30 días, por evento no cuenta; compara por mes. Registrar copiado valida folios antes de escribir y con ≤ 10 folios libres crea `libros_pedidos(tipo='presupuesto_tomo_nuevo', automatico)` (índice único: uno abierto por libro). Antes se corrió también una corrección de la importación (organismo por jurisdicción legal, 50 libros a ubicación cliente, Candela P. como responsable de Libros), fuera del repo por datos de clientes.
3. ✅ Pedidos y trámites + Entrada y salida + Copiadora (`154310f`). SQL `add_libros_etapa3.sql` **corrido**.
4. ✅ Configuración (`/libros/configuracion`, admin: umbral de folios + renombrar/reordenar estados; los motivos siguen siendo texto libre) + digest diario de alertas al admin (`/api/alertas/libros`, `.github/workflows/alertas-libros.yml`) (`df0ae6d`). SQL `add_libros_etapa4.sql` **corrido**. El cron de GitHub solo corre desde `main` y le pega a producción: no se dispara hasta integrar el PR.
5. ✅ Ficha + indicador Contable (`03a2a61`, ver "Etapa 5" abajo). Sin columna en Panel General (decisión sep-2026). Conexión con Contable (`balances.estado` → 'legalizado'/'finalizado', NO `estado_eecc`). Coordinar con Matías el pendiente "Legalizado pasa solo a Finalizado".
6. ✅ Migración desde el sheet (cruce por CUIT) — **adelantada y corrida el 16-oct**: 93 clientes con Libros activo + tipo societario, 342 libros (tomo 1), 27 mandatos. El SQL (`supabase/importar_libros_sheet.sql` + `_control.sql`) y los CSV de origen quedaron **fuera del repo** a pedido (tienen datos de clientes); en la PC de origen están en `.git/info/exclude`. Para revisar a mano en la ficha: último copiado con fecha futura en CUSTOMCOFFEE (Libro de Actas, 31/12/2026) y METALURGICA PINTARELLI (Inv. y Balance, 01/11/2026); CISEC y RODBALL tenían "B2025-2026" / "2026 renovación cargos" y se cargaron como 2026; 3 mandatos solo traían el año (se cargó 01/01, con nota en observaciones).

Clientes del módulo = `servicios_cliente(servicio='libros', estado=true)` (se activa desde Panel General → Editar).

### Etapa 6 — flujo único + mandatos (19-oct, a partir de la auditoría de Giuliana)

- **Seguimiento = un solo flujo**: cada bloque de cliente muestra lo de una fila de ACTUALIZACION (libro, prioridad,
  estado, período, envío, retiro, detalle editable). Botones "Enviar a copiar" (`enviarACopiar`: movimiento de salida
  + Copiándose) y "Retirado / Registrar copiado" (`registrarCopiado`: entrada si el libro estaba en la copiadora,
  folios, historial y factura pendiente de la copiadora para el cliente, reutilizando una sin recibir si ya había).
  Entrada y salida y Copiadora quedan de consulta. Se sacaron de la tabla las columnas Responsable e Insistencias
  (los datos siguen en la base).
- **Automático** (`src/lib/librosAutomaticos.ts`, corre al abrir Seguimiento y Pedidos y en el cron): tareas del envío
  anual cuando el último balance está legalizado/finalizado (una vez por libro y balance), pedido de tomo nuevo por
  folios bajos (una vez por tomo) y renovación de autoridades al primer aviso de mandato (90 días por defecto, uno por
  cliente y mandato, con checklist, responsable de Libros y seguimiento a 7 días; pasa a P1 si el mandato vence).
- **Prioridad**: P1 solo por fecha límite de un tercero, pedido con fecha o balance legalizado con acta por hacer.
  Mandato vencido y folios bajos ya no suben las tareas.
- **Mandatos**: cerrar la renovación pide la designación y duración nuevas y actualiza `clientes_societario`; el
  mandato anterior queda como seguimiento del pedido. Mail diario: cada umbral (90/60/30/vencido) una sola vez.
  Filtro "Mandato sin cargar" (SA y SAS) en Libros → Clientes.
- **Puesta al día**: "Atrasados" (con último copiado) separado de "Sin dato" (hay que relevar, no copiar).

### Ajustes tras la prueba (19-oct, etapa 9)

- Prioridades (definición final, `DEFINICION_PRIORIDAD` en `src/lib/libros.ts`): P1 Urgente (fecha que no depende del
  estudio, balance legalizado con acta, mandato vencido = tareas de una renovación vencida), P2 Planificado (envío anual
  o material listo), P3 Bloqueado (falta material/información o sin libro esperando presupuesto). "?" en cada nivel.
- Seguimiento: "+ Agregar" (`AgregarTareaModal.tsx`: cliente, uno o varios libros, alta de libros faltantes con
  `altaLibroRapida`); aviso "N mandatos vencidos · N vencen en 90 días · Ver" sin lista.
- Renovaciones: estado derivado (`estadoRenovacion`): Pendiente / En curso / Cerrada, sin columna nueva.
- Pedidos: circuito de presupuestos Pedido → Enviado (monto, fecha) → Respuesta → Aprobado → "Abrir tomo nuevo"
  (`abrirTomoDesdePedido`: activa el "sin libro" o abre el tomo siguiente y cierra el pedido).
- Dashboard: en empresas y libros, por tipo de libro (Actas, Inv. y Balance, Diario, IVA, Registros) y por tipo
  societario; Logrado cuenta el historial importado del sheet + lo registrado en BOS; tarjetas ordenables arrastrando,
  orden guardado por usuario (`libros_preferencias`, por mail de login).
- Entrada y salida: muestra movimientos/incidencias sin libro (cliente + texto del sheet, marca "del sheet").
- Copiadora: todo editable en un modal; una factura puede sumar varios copiados del mismo cliente
  (`vincularTareasFactura` / `desvincularTareaFactura`).

### Ajustes tras la prueba (19-oct, etapa 8)

- Seguimiento: aviso de renovaciones solo con el número y link a Pedidos filtrado (`?tipo=renovacion_autoridades&en_curso=1`);
  pestañas "Cola · N clientes" y "Atrasos sin asignar · N libros en M clientes" (ex Puesta al día, sin el avance: va
  al Dashboard); un buscador por cliente o CUIT para las tres pestañas; orden por arrastrar y soltar (agarrando el ícono
  de la izquierda del bloque), guardado en `orden_manual` para todo el equipo; se sacaron las flechas.
- Registrar copiado propone "copiado hasta" = último cierre exigible del libro (en el envío anual, el cierre del
  balance si es posterior); al confirmar actualiza `libros.ultimo_periodo_copiado` (se queda con el mayor).
- Mandato: `vencimientoFinal` (`src/lib/libros.ts`) = vencimiento preciso o designación + años; lo usan avisos,
  mail, renovaciones, Dashboard, fichas y la llavecita de Panel General. Editable desde la lista de Clientes
  (`MandatoModal`) y la ficha (`MandatoCampos`, 3 años por defecto en SA). Si al guardar queda vigente por más que el
  primer aviso (o indeterminado), la renovación abierta se cierra sola con una nota en su historial.

### Etapa 7 — Dashboard (`/libros/dashboard`, 19-oct; se llamó Tablero hasta el 19-oct)

- Visible para todo el equipo; "Avance por responsable" solo para admin (la parte de cada persona = libros de los
  clientes que tiene asignados en Libros).
- Atraso por libro en `atrasoLibro` (`src/lib/libros.ts`): ejercicios (anual) o trimestres hasta lo exigible hoy;
  "sin dato" y "sin libro" aparte; por evento no cuenta. La ficha muestra "Atrasado · faltan N ejercicios".
- `src/lib/librosTablero.ts`: `calcularAtraso` + `guardarSnapshots`. La foto del día la guarda el cron del mail
  (`/api/alertas/libros`) y también el Dashboard al abrirse. **Línea base** = fila `es_base` con fecha 16-oct,
  calculada una sola vez (la primera vez que corre) con los datos actuales a esa fecha. Es el estado del sheet
  importado mientras no se registren copiados desde la app antes de esa primera corrida; si ya se habían
  registrado, la base queda un poco más baja que la real.
- "Puestos al día" = libros que en la foto de referencia (hace 7 / 30 días, o la base) no estaban al día y hoy sí.
  "Envíos anuales copiados" = tareas de origen balance terminadas en el período.

### En qué quedó (16-oct, segunda sesión)

- Etapa 3 **completa, commiteada y pusheada** en `libros/modulo` (`154310f`).
  - SQL `add_libros_etapa3.sql` **pendiente de correr** en Supabase (ver "SQL pendiente" arriba).
  - Deploy de prueba: https://bos-git-libros-modulo-athena-systems.vercel.app
  - Sidebar: 3 links nuevos bajo Libros (Pedidos / Entrada y salida / Copiadora).
  - Decisión de diseño: para presupuestos (`presupuesto_libro_nuevo`/`presupuesto_tomo_nuevo`),
    aprobar el pedido NO crea tareas automáticas — el nuevo tomo se abre desde la ficha del libro.
    Para todos los demás tipos, al aprobar se seleccionan los libros y se crean las tareas.
  - `equipo` en MovimientosClient se recibe pero no se usa todavía (reservado por si se agrega
    filtro de responsable; se puede quitar si queda sin uso al cerrar el módulo).
- **Falta:** correr el SQL de etapa 3 en Supabase, probar las 3 pantallas nuevas.
- **Próximo:** etapa 4 (Alertas, Configuración, mails).

### En qué quedó (16-oct, cierre de sesión)

- Etapa 2 **completa, commiteada y pusheada** en `libros/modulo` (`82c3ec4`), deploy de prueba en verde: https://bos-git-libros-modulo-athena-systems.vercel.app/libros. `tsc` y `lint` limpios. No queda nada a medias sin commitear.
- **Falta:** que Giuliana la pruebe en el deploy de prueba y la apruebe (cola, puesta al día, registrar copiado, historial en la ficha). Ojo: el deploy de prueba usa la base de producción y "Registrar copiado" no tiene deshacer.
- **Después:** etapa 3 (pantalla de Pedidos y trámites sobre `libros_pedidos`, que ya existe, + Entrada y salida con `libros_movimientos` y `copiadora_facturas`, que todavía no existen: van en `add_libros_etapa3.sql`). Al registrar una salida a copiadora, la tarea pasa al estado `codigo='copiandose'`.
- Nada de esto está en `main`: se integra por PR al final.
- **Solo en la PC de origen (no viajan con el repo):** los CSV del sheet (en Descargas) y los SQL de importación/corrección (`supabase/importar_libros_sheet*.sql`, `supabase/corregir_importacion_libros*.sql`), ya corridos los dos. Desde otra PC no hacen falta para seguir.
- En otra PC: `git fetch && git checkout libros/modulo`, `npm ci`, y verificar que la identidad de Git sea la de la cuenta que corresponde.

## Etapa 5 — Ficha + indicador Contable (oct-2026)

Decisiones:
- Libros NO va como columna en Panel General (decisión sep-2026, se mantiene).
- La sección "Societario y libros" se agregó a `FichaClienteBoton` (modal "Ver ficha" de Panel General y Contable).
  (`rediseno-panel-general` ya está integrada a `main` y `FichaClienteBoton.tsx` sigue en uso ahí: no hay nada que portar.)
- Indicador de balance Contable en `/libros/clientes`: badge "Acta pendiente" (ámbar) si
  `balances.estado = 'legalizado'`; badge "Finalizado" (gris) si `'finalizado'`. Solo lectura de
  la tabla balances, sin tocar el módulo Contable.

## Pendientes / decisiones abiertas

- **Contable — fórmula de vencimientos** (VTO Balance = cierre + 135 días, VTO 855 = cierre + 160 días): Matías la está consultando aparte, puede cambiar. (21-sep-2026) — **Sigue abierta al 02-dic:** comparada con la agenda de ARCA, consulta a Hector pendiente (ver sesión del 02-dic arriba).
- **Reparto de Cartera** (artifact aparte, no está en el repo): faltan cargar 10 clientes de Monotributo sin responsable. (21-sep-2026)

### Resueltas (ya no son pendientes — quedaban anotadas acá desactualizadas)

- ~~F657 como casilla~~: pusheado el 23-oct (`720c151`, ítem 93 — ver "Cruce del estatus" arriba).
- ~~IGJ y Tasa como casilla~~: **decidido 26-oct (Matías): quedan como desplegable**, no se pasan a casilla para no perder la diferencia "pendiente" vs "no corresponde".
- ~~Contable — "Legalizado" pasa solo a "Finalizado (en ARCA)"~~: ya resuelto por el ítem 34 (verificado en código 26-oct) — `calcularEstado()` en `semaforo.ts` deriva Estado desde EECC automáticamente (EECC Legalizado → Estado Legalizado; EECC En ARCA → Estado Finalizado), se recalcula solo en cada guardado (`actions.ts`).
- ~~Texto cortado sin globito~~: tooltip (`title`) agregado el 26-oct (`c7cc828`) al nombre de cliente y observaciones en la tabla de Contable.
- ~~Panel General / Clientes de Sueldos: filtro por defecto al usuario logueado~~: ya implementado (verificado en código 26-oct) — `filtroResponsable`/`miNombre` en `PanelGeneralClient.tsx` y `filtroLiq`/`creadoPor` en `EmpresasClient.tsx`.

## Hecho recientemente (sep-2026)

- Contable: semáforo de colores (Estado/EECC/Avance) en `contable/semaforo.ts`; EECC suma "Pendiente de pago"; columnas Pedido/Recepción de información con fecha automática; 855/F899/F713 como casilla; ficha de cliente (solo lectura, editable para admin); selector de años solo 2025/2026.
- "La Estrella" (estrella sindical): clave con `identificador` dentro de `claves_acceso` (sin migración).
- Panel General: ventana de confirmación final al dar de baja.
- Modales: arrastrar para seleccionar texto y soltar afuera ya no los cierra (`src/lib/useBackdropClose.ts`).
- Editor de claves: contraseña en su propia fila con botón de copiar.
