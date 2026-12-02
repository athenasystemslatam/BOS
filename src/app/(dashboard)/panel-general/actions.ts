"use server";

import { ERROR_TELEFONOS_DETALLE, MAX_EMAILS_CONTACTO as MAX_EMAILS_GENERAL, telefonosDelForm } from "@/lib/contactos";
import { refrescarMonotributo, requireEditorMonotributo, sincronizarRevisionesCliente } from "@/lib/monotributoServer";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import { getCurrentLiquidadora, requireAdminOrAdministrativo, requireAreaOrAdmin, requireOperativoOrAdmin } from "@/lib/auth";
import { sendEmailBajaServicio, sendEmailAsignacionServicio, sendEmailAltaBajaCliente } from "@/lib/email";
import { SERVICIOS_CONFIG } from "@/lib/modulos";
import type { ClaveAcceso, Cliente, ClienteSocietario, Rol } from "@/types";
import { alcanceClaves, fusionarClaves, protegerCliente, puedeVerCuil } from "@/lib/clavesServer";

// Ficha de cliente de solo lectura para la llavecita de Panel General —
// misma info y mismo componente (FichaClienteBoton) que ya usa Contable.
// Sin restricción de área porque Panel General no tiene una propia: lo
// único que se exige es estar logueado (igual que para ver la pantalla).
export async function getFichaCliente(clienteId: string): Promise<Cliente | null> {
  const yo = await getCurrentLiquidadora();
  if (!yo) return null;

  const admin = createAdminClient();

  const [{ data }, { data: servicioLibros }] = await Promise.all([
    admin.from("clientes").select("*").eq("id", clienteId).maybeSingle(),
    admin.from("servicios_cliente")
      .select("cliente_id")
      .eq("cliente_id", clienteId)
      .eq("servicio", "libros")
      .eq("estado", true)
      .maybeSingle(),
  ]);

  const cliente = data ? ((await protegerCliente(data as Cliente, "ficha")) as Cliente) : null;
  if (!cliente) return null;

  if (!servicioLibros) return cliente;

  // El cliente tiene libros activo — enriquecer con datos societarios y de libros
  const [
    { data: socRaw },
    { data: librosRaw },
    { data: pedidosRaw },
    { data: cfgRaw },
    { data: balanceRaw },
  ] = await Promise.all([
    admin.from("clientes_societario").select("*").eq("cliente_id", clienteId).maybeSingle(),
    admin.from("libros").select("estado, ubicacion, extraviado, folios_totales, folios_usados").eq("cliente_id", clienteId),
    admin.from("libros_pedidos").select("estado").eq("cliente_id", clienteId).in("estado", ["abierto", "esperando_cliente", "esperando_tercero"]),
    admin.from("libros_config").select("umbral_folios").maybeSingle(),
    admin.from("balances").select("anio_fiscal, estado").eq("cliente_id", clienteId).order("anio_fiscal", { ascending: false }).limit(1).maybeSingle(),
  ]);

  const umbral = (cfgRaw as { umbral_folios: number } | null)?.umbral_folios ?? 10;

  type LibroRow = { estado: string; ubicacion: string; extraviado: boolean; folios_totales: number | null; folios_usados: number };
  const libros = (librosRaw ?? []) as LibroRow[];

  const ubicacionCounts = { estudio: 0, cliente: 0, copiadora: 0, otro: 0, extraviados: 0 };
  let foliosCriticos = 0;
  for (const l of libros) {
    if (l.extraviado) ubicacionCounts.extraviados++;
    else if (l.ubicacion === "estudio") ubicacionCounts.estudio++;
    else if (l.ubicacion === "cliente") ubicacionCounts.cliente++;
    else if (l.ubicacion === "copiadora") ubicacionCounts.copiadora++;
    else ubicacionCounts.otro++;

    if (l.folios_totales != null && (l.folios_totales - l.folios_usados) <= umbral) {
      foliosCriticos++;
    }
  }

  const bal = balanceRaw as { anio_fiscal: number; estado: string } | null;

  cliente.fichaLibros = {
    societario: (socRaw as ClienteSocietario) ?? null,
    libros_total: libros.length,
    ubicacion: ubicacionCounts,
    folios_criticos: foliosCriticos,
    pedidos_abiertos: (pedidosRaw ?? []).length,
    balance_estado: bal?.estado ?? null,
    balance_anio: bal?.anio_fiscal ?? null,
  };

  return cliente;
}

function parseCuit(raw: string) {
  const digits = raw.replace(/\D/g, "");
  if (digits.length !== 11) return null;
  return { digits, terminacion: parseInt(digits[10]) };
}

const MAX_EMAILS_CONTACTO = MAX_EMAILS_GENERAL;

// emails_contacto_detalle es la fuente nueva (email + aclaración de área).
// emails_contacto (solo direcciones, la columna vieja) se sigue derivando y
// guardando en paralelo para no tener que tocar lo que ya la lee (exportar
// a Excel, tarjetas mobile) — ver comentario en types/index.ts.
function parseEmailsContactoDetalle(formData: FormData): { email: string; aclaracion: string }[] {
  try {
    const raw = JSON.parse((formData.get("emails_contacto_detalle") as string) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .map((e) => ({ email: String(e?.email ?? "").trim(), aclaracion: String(e?.aclaracion ?? "").trim() }))
      .filter((e) => e.email)
      .slice(0, MAX_EMAILS_CONTACTO);
  } catch {
    return [];
  }
}

// Sucursales/locales en otras jurisdicciones (ver LocalesEditor) — solo se
// guardan si "tiene_locales" viene activo, ver más abajo.
function parseLocales(formData: FormData): { domicilio: string; jurisdiccion: string }[] {
  try {
    const raw = JSON.parse((formData.get("locales") as string) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .map((l) => ({ domicilio: String(l?.domicilio ?? "").trim(), jurisdiccion: String(l?.jurisdiccion ?? "").trim() }))
      .filter((l) => l.domicilio || l.jurisdiccion);
  } catch {
    return [];
  }
}

const ERROR_JURISDICCION_LOCALES =
  'Para guardar jurisdicción/domicilios/locales, ejecutá primero en Supabase: alter table clientes add column if not exists domicilio_fiscal text, add column if not exists jurisdiccion_fiscal text, add column if not exists domicilio_legal text, add column if not exists jurisdiccion_legal text, add column if not exists tiene_locales boolean default false, add column if not exists locales jsonb default \'[]\'::jsonb;';

const ERROR_EMAILS_DETALLE =
  'Para guardar la aclaración de los emails, ejecutá primero en Supabase: alter table clientes add column if not exists emails_contacto_detalle jsonb default \'[]\'::jsonb;';

export async function crearClienteConServicios(formData: FormData) {
  try {
    await requireAdminOrAdministrativo();
  } catch {
    // Liquidadores (área Sueldos) también pueden dar de alta clientes desde
    // Panel General, igual que ya podían hacerlo en Empresas al editar.
    try {
      await requireAreaOrAdmin("sueldos");
    } catch (e) {
      return { error: e instanceof Error ? e.message : "No autorizado." };
    }
  }

  const supabase = createAdminClient();

  const nombre = (formData.get("nombre") as string)?.trim();
  const cuitRaw = (formData.get("cuit") as string)?.trim();
  const tipo_contribuyente = (formData.get("tipo_contribuyente") as string) ?? "empresa";
  const emails_contacto_detalle = parseEmailsContactoDetalle(formData);
  const emails_contacto = emails_contacto_detalle.map((e) => e.email);
  const telefonos_detalle = telefonosDelForm(formData);
  const telefono = telefonos_detalle[0]?.telefono ?? null;
  const domicilio_fiscal = (formData.get("domicilio_fiscal") as string)?.trim() || null;
  const jurisdiccion_fiscal = (formData.get("jurisdiccion_fiscal") as string)?.trim() || null;
  const domicilio_legal = (formData.get("domicilio_legal") as string)?.trim() || null;
  const jurisdiccion_legal = (formData.get("jurisdiccion_legal") as string)?.trim() || null;
  const tiene_locales = formData.get("tiene_locales") === "true";
  const locales = tiene_locales ? parseLocales(formData) : [];
  // Ítem 87: igual que en editarClienteConServicios — generales, no solo
  // para clientes con Sueldos activo.
  let claves_acceso: unknown = [];
  try { claves_acceso = JSON.parse((formData.get("claves_acceso") as string) || "[]"); } catch { /* keep [] */ }
  const observaciones = (formData.get("observaciones") as string)?.trim() || null;
  const driveFolderRaw = (formData.get("drive_folder_id") as string)?.trim() || null;
  const drive_folder_id = driveFolderRaw
    ? (driveFolderRaw.match(/\/folders\/([-\w]+)/)?.[1] ?? driveFolderRaw)
    : null;

  if (!nombre || !cuitRaw) {
    return { error: "Nombre y CUIT son obligatorios." };
  }

  const parsed = parseCuit(cuitRaw);
  if (!parsed) return { error: "El CUIT debe tener 11 dígitos (ej: 20-12345678-9)." };

  let servicios: { servicio: string; subtipo: string; responsable_id: string | null }[] = [];
  try {
    servicios = JSON.parse((formData.get("servicios") as string) || "[]");
  } catch {
    return { error: "Error al procesar los servicios." };
  }
  // Una empresa nunca es monotributista (mismo control que el alta desde Monotributo).
  if (tipo_contribuyente === "empresa" && servicios.some((s) => s.servicio === "monotributo")) {
    return { error: "Una empresa no puede tener Monotributo. Si es monotributista o inscripto, cambiá el tipo de contribuyente." };
  }

  const { data: cliente, error: clienteError } = await supabase
    .from("clientes")
    .insert({
      nombre,
      cuit: parsed.digits,
      terminacion_cuit: parsed.terminacion,
      tipo_contribuyente,
      emails_contacto,
      emails_contacto_detalle,
      telefono,
      telefonos_detalle,
      domicilio_fiscal,
      jurisdiccion_fiscal,
      domicilio_legal,
      jurisdiccion_legal,
      tiene_locales,
      locales,
      claves_acceso,
      observaciones,
      drive_folder_id,
    })
    .select("id")
    .single();

  if (clienteError) {
    if (clienteError.code === "23505") return { error: "Ya existe un cliente con ese CUIT." };
    if (clienteError.message.includes("telefonos_detalle")) return { error: ERROR_TELEFONOS_DETALLE };
    if (clienteError.message.includes("telefono"))
      return { error: 'Para guardar el teléfono, ejecutá primero en Supabase: alter table clientes add column if not exists telefono text;' };
    if (
      clienteError.message.includes("jurisdiccion_") ||
      clienteError.message.includes("domicilio_") ||
      clienteError.message.includes("locales")
    )
      return { error: ERROR_JURISDICCION_LOCALES };
    if (clienteError.message.includes("emails_contacto_detalle")) return { error: ERROR_EMAILS_DETALLE };
    return { error: clienteError.message };
  }

  if (servicios.length > 0) {
    const { error: svcError } = await supabase.from("servicios_cliente").insert(
      servicios.map((s) => ({
        cliente_id: cliente.id,
        servicio: s.servicio,
        subtipo: s.subtipo,
        responsable_id: s.responsable_id || null,
      }))
    );
    if (svcError) return { error: svcError.message };
  }

  // Si Sueldos está entre los servicios tildados, además de guardarlo en
  // servicios_cliente hay que reflejarlo en columnas propias de `clientes`
  // que Seguimiento/Dashboard/Productividad leen directo (servicios_cliente
  // no alcanza ahí, ver crearEmpresa en empresas/actions.ts):
  // - liquidador_id: de quién es la empresa para esas pantallas.
  // - es_quincenal / tiene_sindicato / tiene_rubrica_lsd (+jurisdiccion):
  //   de esto depende qué tareas le exige Seguimiento (Q1, Bol. Sind., LSD).
  // Sin esto, una empresa creada acá con Sueldos activo no aparecía en las
  // pantallas de su responsable, y aunque apareciera, entraba "vacía" —
  // Seguimiento no le pedía ninguna de esas tareas aunque correspondieran.
  const sueldos = servicios.find((s) => s.servicio === "sueldos");
  if (sueldos) {
    const fecha_inicio_liquidacion = (formData.get("sueldos_fecha_inicio_liquidacion") as string)?.trim() || null;
    const es_quincenal = formData.get("sueldos_es_quincenal") === "true";
    const tiene_sindicato = formData.get("sueldos_tiene_sindicato") === "true";
    const sindicato_nombre = (formData.get("sueldos_sindicato_nombre") as string)?.trim() || null;
    const tiene_rubrica_lsd = formData.get("sueldos_tiene_rubrica_lsd") === "true";
    const jurisdiccion = (formData.get("sueldos_jurisdiccion") as string)?.trim() || null;
    // Mismos campos que Clientes → Editar (cuil_arca, art, red_bancaria,
    // fecha_alta_empleador) — se completan acá directamente para no obligar
    // a pasar por las dos pantallas al dar de alta.
    const cuil_arca = (formData.get("sueldos_cuil_arca") as string)?.trim() || null;
    const id_fal = (formData.get("sueldos_id_fal") as string)?.trim() || null;
    const art = (formData.get("sueldos_art") as string)?.trim() || null;
    const red_bancaria = (formData.get("sueldos_red_bancaria") as string)?.trim() || null;
    const fecha_alta_empleador = (formData.get("sueldos_fecha_alta_empleador") as string)?.trim() || null;

    const update: Record<string, unknown> = {
      fecha_inicio_liquidacion,
      es_quincenal,
      tiene_sindicato,
      sindicato_nombre: tiene_sindicato ? sindicato_nombre : null,
      tiene_rubrica_lsd,
      jurisdiccion,
      cuil_arca,
      id_fal,
      art,
      red_bancaria,
      fecha_alta_empleador,
    };
    update.liquidador_id = sueldos.responsable_id || null;

    await supabase.from("clientes").update(update).eq("id", cliente.id);
  }

  // Un cliente puede tener servicios de varios módulos a la vez (sueldos,
  // impuestos, contable, monotributo) — revalidar todo el sitio de una.
  // Si entra a Monotributo, que sus marcas de "A revisar" aparezcan ya (no a la hora).
  if (servicios.some((s) => s.servicio === "monotributo")) {
    await sincronizarRevisionesCliente(supabase, cliente.id, null).catch(() => {});
    refrescarMonotributo("/");
  } else revalidatePath("/", "layout");
  return { success: true };
}

/** Datos completos de una empresa (más allá de lo que trae vista_empresas,
 * que solo tiene nombres de responsable, no ids) para precargar el modal de
 * Editar: la fila de `clientes` entera + sus servicios con responsable_id. */
export async function getEmpresaCompleta(clienteId: string) {
  try {
    await requireAdminOrAdministrativo();
  } catch {
    return null;
  }

  const supabase = createAdminClient();
  const [{ data: cliente }, { data: servicios }] = await Promise.all([
    supabase.from("clientes").select("*").eq("id", clienteId).maybeSingle(),
    // Ítem 89: responsable.nombre hace falta para poder mostrar, aunque esté
    // inactivo o fuera del equipo del módulo, a quién tiene asignado ahora
    // (si no, el <select> no encuentra su value entre las opciones activas
    // y el navegador lo muestra como "Sin asignar" sin serlo).
    supabase
      .from("servicios_cliente")
      .select("servicio, subtipo, estado, responsable_id, responsable:liquidadoras(id, nombre)")
      .eq("cliente_id", clienteId),
  ]);

  if (!cliente) return null;
  return { cliente: await protegerCliente(cliente, "editar cliente"), servicios: servicios ?? [] };
}

export async function editarClienteConServicios(formData: FormData) {
  let yo;
  try {
    yo = await requireAdminOrAdministrativo();
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No autorizado." };
  }

  const supabase = createAdminClient();

  const id = formData.get("id") as string;
  const nombre = (formData.get("nombre") as string)?.trim();
  const cuitRaw = (formData.get("cuit") as string)?.trim();
  const tipo_contribuyente = (formData.get("tipo_contribuyente") as string) ?? "empresa";
  const emails_contacto_detalle = parseEmailsContactoDetalle(formData);
  const emails_contacto = emails_contacto_detalle.map((e) => e.email);
  const telefonos_detalle = telefonosDelForm(formData);
  const telefono = telefonos_detalle[0]?.telefono ?? null;
  const domicilio_fiscal = (formData.get("domicilio_fiscal") as string)?.trim() || null;
  const jurisdiccion_fiscal = (formData.get("jurisdiccion_fiscal") as string)?.trim() || null;
  const domicilio_legal = (formData.get("domicilio_legal") as string)?.trim() || null;
  const jurisdiccion_legal = (formData.get("jurisdiccion_legal") as string)?.trim() || null;
  const tiene_locales = formData.get("tiene_locales") === "true";
  const locales = tiene_locales ? parseLocales(formData) : [];
  // Ítem 87: Claves, Observaciones y Drive vivían solo dentro del bloque de
  // Sueldos — un cliente solo de Impuestos/Contable/Monotributo no tenía
  // dónde cargarlas. Ahora son generales, independientes de los servicios.
  let claves_acceso: unknown = [];
  try { claves_acceso = JSON.parse((formData.get("claves_acceso") as string) || "[]"); } catch { /* keep [] */ }
  const observaciones = (formData.get("observaciones") as string)?.trim() || null;
  const driveFolderRaw = (formData.get("drive_folder_id") as string)?.trim() || null;
  const drive_folder_id = driveFolderRaw
    ? (driveFolderRaw.match(/\/folders\/([-\w]+)/)?.[1] ?? driveFolderRaw)
    : null;

  if (!id || !nombre || !cuitRaw) {
    return { error: "Nombre y CUIT son obligatorios." };
  }

  const parsed = parseCuit(cuitRaw);
  if (!parsed) return { error: "El CUIT debe tener 11 dígitos (ej: 20-12345678-9)." };

  let servicios: { servicio: string; subtipo: string; responsable_id: string | null }[] = [];
  try {
    servicios = JSON.parse((formData.get("servicios") as string) || "[]");
  } catch {
    return { error: "Error al procesar los servicios." };
  }
  // Una empresa nunca es monotributista (mismo control que el alta desde Monotributo).
  if (tipo_contribuyente === "empresa" && servicios.some((s) => s.servicio === "monotributo")) {
    return { error: "Una empresa no puede tener Monotributo. Si es monotributista o inscripto, cambiá el tipo de contribuyente." };
  }

  // Ítem 109: cambiar una fecha de cierre que ya estaba cargada es una
  // excepción — motivo obligatorio y queda registrada. Cargarla por primera
  // vez no lo es. Se valida antes de guardar nada, para no dejar la ficha a medias.
  let cambioCierre: Record<string, unknown> | null = null;
  if (servicios.some((s) => s.servicio === "contable")) {
    const mesRaw = (formData.get("contable_cierre_ejercicio_mes") as string)?.trim();
    const diaRaw = (formData.get("contable_cierre_ejercicio_dia") as string)?.trim();
    const mesNuevo = mesRaw ? parseInt(mesRaw) : null;
    const diaNuevo = diaRaw ? parseInt(diaRaw) : null;
    const { data: antes } = await supabase
      .from("clientes")
      .select("cierre_ejercicio_mes, cierre_ejercicio_dia")
      .eq("id", id)
      .maybeSingle();
    if (
      antes?.cierre_ejercicio_mes && antes?.cierre_ejercicio_dia &&
      (antes.cierre_ejercicio_mes !== mesNuevo || antes.cierre_ejercicio_dia !== diaNuevo)
    ) {
      const motivo = (formData.get("contable_cierre_motivo") as string)?.trim();
      if (!motivo) return { error: "Para cambiar la fecha de cierre de ejercicio hay que indicar el motivo." };
      cambioCierre = {
        cliente_id: id,
        mes_anterior: antes.cierre_ejercicio_mes,
        dia_anterior: antes.cierre_ejercicio_dia,
        mes_nuevo: mesNuevo,
        dia_nuevo: diaNuevo,
        motivo,
        creado_por: yo.id,
      };
    }
  }

  // El editor solo recibió las claves (y el CUIL) que esta persona puede ver: lo demás se conserva.
  const alcance = await alcanceClaves();
  const { data: sensiblesAntes } = await supabase.from("clientes").select("claves_acceso, cuil_arca").eq("id", id).maybeSingle();

  const { error: clienteError } = await supabase
    .from("clientes")
    .update({
      nombre,
      cuit: parsed.digits,
      terminacion_cuit: parsed.terminacion,
      tipo_contribuyente,
      emails_contacto,
      emails_contacto_detalle,
      telefono,
      telefonos_detalle,
      domicilio_fiscal,
      jurisdiccion_fiscal,
      domicilio_legal,
      jurisdiccion_legal,
      tiene_locales,
      locales,
      claves_acceso: fusionarClaves(sensiblesAntes?.claves_acceso, Array.isArray(claves_acceso) ? (claves_acceso as ClaveAcceso[]) : [], alcance),
      observaciones,
      drive_folder_id,
      fecha_modificacion: new Date().toISOString(),
    })
    .eq("id", id);

  if (clienteError) {
    if (clienteError.code === "23505") return { error: "Ya existe un cliente con ese CUIT." };
    if (clienteError.message.includes("telefonos_detalle")) return { error: ERROR_TELEFONOS_DETALLE };
    if (clienteError.message.includes("telefono"))
      return { error: 'Para guardar el teléfono, ejecutá primero en Supabase: alter table clientes add column if not exists telefono text;' };
    if (
      clienteError.message.includes("jurisdiccion_") ||
      clienteError.message.includes("domicilio_") ||
      clienteError.message.includes("locales")
    )
      return { error: ERROR_JURISDICCION_LOCALES };
    if (clienteError.message.includes("emails_contacto_detalle")) return { error: ERROR_EMAILS_DETALLE };
    return { error: clienteError.message };
  }

  // Estado previo de los servicios de este cliente — para distinguir, al
  // guardar, entre transferencia (sigue activo, cambió el responsable) y
  // baja (se destildó): la baja nunca dispara el mail de transferencia y
  // viceversa, ver crearAsignacionServicio/darDeBajaServicio.
  const { data: previos } = await supabase
    .from("servicios_cliente")
    .select("servicio, subtipo, estado, responsable_id")
    .eq("cliente_id", id);
  const previosPorClave = new Map(
    (previos ?? []).map((p) => [`${p.servicio}:${p.subtipo}`, p])
  );

  // Activar/actualizar responsable de los servicios tildados. Upsert (no
  // insert) porque el servicio puede ya existir dado de baja de antes — en
  // ese caso lo reactiva en vez de chocar con la restricción única
  // (cliente_id, servicio, subtipo).
  const hoy = new Date();
  for (const s of servicios) {
    const nuevoResponsable = s.responsable_id || null;
    const previo = previosPorClave.get(`${s.servicio}:${s.subtipo}`);

    const { error: svcError } = await supabase.from("servicios_cliente").upsert(
      {
        cliente_id: id,
        servicio: s.servicio,
        subtipo: s.subtipo,
        estado: true,
        // Se limpia por si el servicio ya había estado dado de baja antes
        // (mismo motivo que reactivarCliente): sin esto quedaba una fecha
        // vieja sin sentido en un servicio que ya está activo de nuevo.
        fecha_baja: null,
        responsable_id: nuevoResponsable,
      },
      { onConflict: "cliente_id,servicio,subtipo" }
    );
    if (svcError) return { error: svcError.message };

    // Transferencia: el servicio sigue activo (ya existía o recién se activa)
    // y el responsable cambió respecto al que tenía. Se avisa al nuevo.
    if (nuevoResponsable && nuevoResponsable !== (previo?.responsable_id ?? null)) {
      const { data: responsable } = await supabase
        .from("liquidadoras")
        .select("nombre, email")
        .eq("id", nuevoResponsable)
        .maybeSingle();
      const servicioLabel =
        SERVICIOS_CONFIG.find((c) => c.servicio === s.servicio && c.subtipo === s.subtipo)?.label
        ?? s.servicio;
      if (responsable?.email) {
        await sendEmailAsignacionServicio(
          responsable.nombre, responsable.email, nombre, servicioLabel,
          hoy.getFullYear(), hoy.getMonth() + 1, null
        );
      }
    }
  }

  // Dar de baja (sin borrar, mismo criterio que "Dar de baja" de la tabla)
  // los servicios que tenía activos y se destildaron acá.
  const activos = new Set(servicios.map((s) => `${s.servicio}:${s.subtipo}`));
  const existentes = (previos ?? []).filter((p) => p.estado);
  for (const e of existentes) {
    if (activos.has(`${e.servicio}:${e.subtipo}`)) continue;
    await supabase
      .from("servicios_cliente")
      .update({ estado: false, fecha_baja: hoy.toISOString() })
      .eq("cliente_id", id)
      .eq("servicio", e.servicio)
      .eq("subtipo", e.subtipo);

    if (e.responsable_id) {
      const { data: responsable } = await supabase
        .from("liquidadoras")
        .select("nombre, email")
        .eq("id", e.responsable_id)
        .maybeSingle();
      const servicioLabel =
        SERVICIOS_CONFIG.find((c) => c.servicio === e.servicio && c.subtipo === e.subtipo)?.label
        ?? e.servicio;
      if (responsable?.email) {
        await sendEmailBajaServicio(responsable.nombre, responsable.email, nombre, servicioLabel, hoy);
      }
    }
  }

  // Mismo bloque que crearClienteConServicios: sincronizar los campos propios
  // de Sueldos que Seguimiento/Dashboard/Productividad leen directo de `clientes`.
  const sueldos = servicios.find((s) => s.servicio === "sueldos");
  if (sueldos) {
    const fecha_inicio_liquidacion = (formData.get("sueldos_fecha_inicio_liquidacion") as string)?.trim() || null;
    const es_quincenal = formData.get("sueldos_es_quincenal") === "true";
    const tiene_sindicato = formData.get("sueldos_tiene_sindicato") === "true";
    const sindicato_nombre = (formData.get("sueldos_sindicato_nombre") as string)?.trim() || null;
    const tiene_rubrica_lsd = formData.get("sueldos_tiene_rubrica_lsd") === "true";
    const jurisdiccion = (formData.get("sueldos_jurisdiccion") as string)?.trim() || null;
    const cuil_arca = (formData.get("sueldos_cuil_arca") as string)?.trim() || null;
    const id_fal = (formData.get("sueldos_id_fal") as string)?.trim() || null;
    const art = (formData.get("sueldos_art") as string)?.trim() || null;
    const red_bancaria = (formData.get("sueldos_red_bancaria") as string)?.trim() || null;
    const fecha_alta_empleador = (formData.get("sueldos_fecha_alta_empleador") as string)?.trim() || null;

    const update: Record<string, unknown> = {
      fecha_inicio_liquidacion,
      es_quincenal,
      tiene_sindicato,
      sindicato_nombre: tiene_sindicato ? sindicato_nombre : null,
      tiene_rubrica_lsd,
      jurisdiccion,
      cuil_arca: puedeVerCuil(alcance) ? cuil_arca : sensiblesAntes?.cuil_arca ?? null,
      id_fal,
      art,
      red_bancaria,
      fecha_alta_empleador,
    };
    // Ojo: antes esto era "if (sueldos.responsable_id) update.liquidador_id = ..."
    // — un guard que solo propagaba cuando SE ELEGÍA alguien, y nunca cuando
    // se pasaba a "Sin asignar" (responsable_id vacío/null). El resultado era
    // que sacarle el responsable a un cliente no se guardaba nunca: quedaba
    // el liquidador_id viejo en la base sin que nadie se enterara. Ahora se
    // guarda siempre, elijan a alguien o lo dejen sin asignar.
    const nuevoResponsableSueldos = sueldos.responsable_id || null;

    // Se necesita el valor previo para saber si esto es un cambio real de
    // responsable (y, si lo es, dejarlo en el historial — ver más abajo).
    const { data: clienteAntes } = await supabase.from("clientes").select("liquidador_id").eq("id", id).maybeSingle();
    const anteriorResponsableSueldos = clienteAntes?.liquidador_id ?? null;

    update.liquidador_id = nuevoResponsableSueldos;

    const { error: sueldosError } = await supabase.from("clientes").update(update).eq("id", id);
    if (sueldosError) {
      return { error: sueldosError.message };
    }

    // Igual que editarEmpresa: sincronizar servicios_cliente.responsable_id
    // (sueldos/general), de donde lee Panel General (vista_empresas). Mismo
    // fix: antes solo se sincronizaba si había alguien elegido.
    await supabase
      .from("servicios_cliente")
      .update({ responsable_id: nuevoResponsableSueldos })
      .eq("cliente_id", id)
      .eq("servicio", "sueldos")
      .eq("subtipo", "general");

    // Si cambió a una persona nueva (no a "Sin asignar" — la tabla
    // asignaciones exige liquidador_id, no admite null), dejarlo en el
    // historial igual que "Transferir Cartera": Productividad resuelve el
    // responsable de cada período leyendo primero ese historial, así que sin
    // este registro un cambio hecho acá no se reflejaba en sus reportes.
    if (nuevoResponsableSueldos && nuevoResponsableSueldos !== anteriorResponsableSueldos) {
      const hoy = new Date();
      // upsert, no insert: "asignaciones" tiene UNIQUE (cliente_id, desde_anio,
      // desde_mes) — si ya se había tocado este cliente en el mismo mes (otra
      // edición, o un "Transferir Cartera"), esto reemplaza esa fila en vez de
      // chocar con un error de clave duplicada.
      await supabase.from("asignaciones").upsert(
        {
          cliente_id: id,
          liquidador_id: nuevoResponsableSueldos,
          desde_anio: hoy.getFullYear(),
          desde_mes: hoy.getMonth() + 1,
          motivo: "Editado desde la ficha del cliente",
          creado_por: yo.id,
        },
        { onConflict: "cliente_id,desde_anio,desde_mes" }
      );
    }
  }

  // Fecha de cierre de ejercicio fija (Contable) — ver add_cierre_ejercicio_fijo.sql.
  const contable = servicios.find((s) => s.servicio === "contable");
  if (contable) {
    const mesRaw = (formData.get("contable_cierre_ejercicio_mes") as string)?.trim();
    const diaRaw = (formData.get("contable_cierre_ejercicio_dia") as string)?.trim();
    const cierre_ejercicio_mes = mesRaw ? parseInt(mesRaw) : null;
    const cierre_ejercicio_dia = diaRaw ? parseInt(diaRaw) : null;
    const fecha_alta_estudio = (formData.get("contable_fecha_alta_estudio") as string)?.trim() || null;

    if (cambioCierre) {
      const { error: logError } = await supabase.from("clientes_cierre_cambios").insert(cambioCierre);
      if (logError) return { error: logError.message };
    }

    await supabase
      .from("clientes")
      .update({ cierre_ejercicio_mes, cierre_ejercicio_dia, fecha_alta_estudio })
      .eq("id", id);
  }

  // Alta o baja de Monotributo desde acá: que el módulo lo refleje ya.
  if (servicios.some((s) => s.servicio === "monotributo")) await sincronizarRevisionesCliente(supabase, id, null).catch(() => {});
  refrescarMonotributo("/");
  return { success: true };
}

export async function darDeBajaServicio(
  clienteId: string,
  servicio: string,
  subtipo: string,
  fechaBaja?: string
) {
  try {
    await requireAdminOrAdministrativo();
  } catch (e) {
    // El equipo de Monotributo da de baja monotributistas desde su módulo.
    try {
      if (servicio !== "monotributo") throw e;
      await requireEditorMonotributo();
    } catch (e2) {
      return { error: e2 instanceof Error ? e2.message : "No autorizado." };
    }
  }

  const supabase = createAdminClient();

  // Traer responsable y nombre del cliente antes de la baja, para avisar
  // por mail después (no afecta el update si después no hay a quién avisar).
  const [{ data: servicioActual }, { data: cliente }] = await Promise.all([
    supabase
      .from("servicios_cliente")
      .select("responsable_id")
      .eq("cliente_id", clienteId)
      .eq("servicio", servicio)
      .eq("subtipo", subtipo)
      .maybeSingle(),
    supabase.from("clientes").select("nombre").eq("id", clienteId).maybeSingle(),
  ]);

  // La fecha elegida (puede ser pasada, hoy o futura) es la que determina
  // desde cuándo deja de verse en Seguimiento — ver estaVigenteHoy. Si no
  // se manda ninguna (ej. llamado en cascada desde darDeBajaCliente sin
  // especificarla), se usa hoy, igual que el comportamiento de antes.
  const fecha = fechaBaja ? new Date(`${fechaBaja}T00:00:00`) : new Date();
  const { error } = await supabase
    .from("servicios_cliente")
    .update({ estado: false, fecha_baja: fechaBaja ?? fecha.toISOString() })
    .eq("cliente_id", clienteId)
    .eq("servicio", servicio)
    .eq("subtipo", subtipo);

  if (error) return { error: error.message };

  // Avisar por mail al responsable que tenía el servicio — sin esto se
  // enteraba recién al no verlo más en su módulo. No corta la baja si falla.
  if (servicioActual?.responsable_id && cliente?.nombre) {
    const { data: responsable } = await supabase
      .from("liquidadoras")
      .select("nombre, email")
      .eq("id", servicioActual.responsable_id)
      .maybeSingle();
    const servicioLabel =
      SERVICIOS_CONFIG.find((s) => s.servicio === servicio && s.subtipo === subtipo)?.label
      ?? servicio;
    if (responsable?.email) {
      await sendEmailBajaServicio(responsable.nombre, responsable.email, cliente.nombre, servicioLabel, fecha);
    }
  }

  if (servicio === "monotributo") refrescarMonotributo("/");
  else revalidatePath("/", "layout");
  return { success: true };
}

// Ítem (Panel General): dar de alta/baja un cliente lo puede hacer cualquier
// rol salvo viewer (antes era solo admin/administrativo). Se usa solo para
// el texto del mail a los admins.
const ROL_LABEL_ALTA_BAJA: Record<Rol, string> = {
  admin: "Administrador/a",
  supervisor: "Supervisor/a",
  liquidadora: "Liquidadora",
  viewer: "Solo lectura",
  cobranzas: "Cobranzas",
  administrativo: "Administrativo/a",
};

export async function darDeBajaCliente(clienteId: string, fechaBaja?: string) {
  let yo;
  try {
    yo = await requireOperativoOrAdmin();
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No autorizado." };
  }

  const supabase = createAdminClient();
  // fecha_baja existía en la tabla desde siempre pero nadie la llenaba acá
  // — Panel General mostraba "Inactiva" apenas se tocaba el botón, sin
  // ninguna fecha elegible. Ahora guarda la fecha real desde la que el
  // cliente deja de aparecer en Seguimiento (ver estaVigenteHoy).
  const { data: actualizado, error } = await supabase
    .from("clientes")
    .update({
      estado: "inactivo",
      fecha_baja: fechaBaja ? `${fechaBaja}T00:00:00` : new Date().toISOString(),
      fecha_modificacion: new Date().toISOString(),
    })
    .eq("id", clienteId)
    .select("nombre")
    .maybeSingle();

  if (error) return { error: error.message };

  // Ítem 87: antes esto dejaba todos los servicios activos — el cliente
  // desaparecía de Panel General pero seguía apareciendo asignado en
  // Contable/Impuestos/Monotributo/Sueldos, sin que su responsable se
  // enterara. Se da de baja cada servicio activo igual que si se hiciera
  // uno por uno (mismo aviso por mail al responsable, misma fecha elegida).
  const { data: activos } = await supabase
    .from("servicios_cliente")
    .select("servicio, subtipo")
    .eq("cliente_id", clienteId)
    .eq("estado", true);
  for (const s of activos ?? []) {
    await darDeBajaServicio(clienteId, s.servicio, s.subtipo, fechaBaja);
  }

  // Ítem: ahora cualquier rol operativo puede dar de baja un cliente (antes
  // solo admin/administrativo) — si no fue un admin, se avisa a los admins
  // para que tengan visibilidad. No corta la baja si el mail falla.
  if (!yo.isAdmin && actualizado?.nombre) {
    await sendEmailAltaBajaCliente(actualizado.nombre, "baja", yo.nombre, ROL_LABEL_ALTA_BAJA[yo.rol] ?? yo.rol);
  }

  revalidatePath("/", "layout");
  return { success: true };
}

export async function reactivarCliente(clienteId: string) {
  let yo;
  try {
    yo = await requireOperativoOrAdmin();
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No autorizado." };
  }

  const supabase = createAdminClient();
  // Se limpia fecha_baja al reactivar — si no, quedaría una fecha vieja
  // dando vueltas que no significa nada (el cliente ya está activo de
  // nuevo, estaVigenteHoy ni la mira mientras lo esté).
  const { data: actualizado, error } = await supabase
    .from("clientes")
    .update({ estado: "activo", fecha_baja: null, fecha_modificacion: new Date().toISOString() })
    .eq("id", clienteId)
    .select("nombre")
    .maybeSingle();

  if (error) return { error: error.message };

  if (!yo.isAdmin && actualizado?.nombre) {
    await sendEmailAltaBajaCliente(actualizado.nombre, "alta", yo.nombre, ROL_LABEL_ALTA_BAJA[yo.rol] ?? yo.rol);
  }

  revalidatePath("/", "layout");
  return { success: true };
}
