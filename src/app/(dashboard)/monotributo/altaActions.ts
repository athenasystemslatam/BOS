"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { refrescarMonotributo, requireEditorMonotributo, sincronizarRevisionesCliente } from "@/lib/monotributoServer";
import { sendEmailAltaBajaCliente } from "@/lib/email";

// Alta de monotributistas desde el módulo. Escribe en las mismas tablas que
// Panel General (clientes + servicios_cliente), así que lo que se carga acá
// aparece allá y viceversa: no hay una lista aparte que sincronizar.

function cuitDigitos(raw: string): string | null {
  const d = raw.replace(/\D/g, "");
  return d.length === 11 ? d : null;
}

export type ClienteEncontrado = {
  id: string;
  nombre: string;
  activo: boolean;
  enMonotributo: boolean;
};

/** Al tipear el CUIT: si el cliente ya existe en BOS (por ejemplo, cargado
 * desde Panel General con otro servicio), se le suma Monotributo. */
export async function buscarClientePorCuit(cuitRaw: string): Promise<ClienteEncontrado | null | { error: string }> {
  try {
    await requireEditorMonotributo();
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No autorizado." };
  }
  const cuit = cuitDigitos(cuitRaw);
  if (!cuit) return null;
  const admin = createAdminClient();
  const { data: c } = await admin.from("clientes").select("id, nombre, estado").eq("cuit", cuit).maybeSingle();
  if (!c) return null;
  const { data: s } = await admin
    .from("servicios_cliente")
    .select("estado")
    .eq("cliente_id", c.id)
    .eq("servicio", "monotributo")
    .eq("subtipo", "general")
    .maybeSingle();
  return { id: c.id, nombre: c.nombre, activo: c.estado === "activo", enMonotributo: !!s?.estado };
}

export async function agregarMonotributista(datos: {
  cuit: string;
  nombre: string;
  responsable_id: string | null;
}): Promise<{ error: string } | { ok: true; nuevo: boolean; nombre: string }> {
  let yo;
  try {
    yo = await requireEditorMonotributo();
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No autorizado." };
  }
  const cuit = cuitDigitos(datos.cuit);
  if (!cuit) return { error: "El CUIT debe tener 11 dígitos (ej: 20-12345678-9)." };

  const admin = createAdminClient();
  const { data: existente } = await admin.from("clientes").select("id, nombre, estado").eq("cuit", cuit).maybeSingle();

  let clienteId: string;
  let nombre: string;
  let reactivado = false;
  if (existente) {
    clienteId = existente.id;
    nombre = existente.nombre;
    if (existente.estado !== "activo") {
      const { error } = await admin
        .from("clientes")
        .update({ estado: "activo", fecha_baja: null, fecha_modificacion: new Date().toISOString() })
        .eq("id", clienteId);
      if (error) return { error: error.message };
      reactivado = true;
    }
  } else {
    nombre = datos.nombre.trim();
    if (!nombre) return { error: "Falta el nombre del cliente." };
    const { data: nuevo, error } = await admin
      .from("clientes")
      .insert({ nombre, cuit, terminacion_cuit: Number(cuit[10]), tipo_contribuyente: "monotributista" })
      .select("id")
      .single();
    if (error) return { error: error.code === "23505" ? "Ya existe un cliente con ese CUIT." : error.message };
    clienteId = nuevo.id;
  }

  const { data: servicio } = await admin
    .from("servicios_cliente")
    .select("estado")
    .eq("cliente_id", clienteId)
    .eq("servicio", "monotributo")
    .eq("subtipo", "general")
    .maybeSingle();
  if (servicio?.estado) return { error: `${nombre} ya está en Monotributo.` };

  const { error: errSvc } = await admin.from("servicios_cliente").upsert(
    {
      cliente_id: clienteId,
      servicio: "monotributo",
      subtipo: "general",
      estado: true,
      responsable_id: datos.responsable_id || null,
      fecha_baja: null,
    },
    { onConflict: "cliente_id,servicio,subtipo" }
  );
  if (errSvc) return { error: errSvc.message };

  // Mismo aviso que Panel General cuando alguien que no es admin reactiva un cliente.
  if (reactivado && !yo.isAdmin) {
    await sendEmailAltaBajaCliente(nombre, "alta", yo.nombre, "Monotributo").catch(() => {});
  }
  // Marcas de "A revisar" del cliente nuevo (forma de pago, medio, etc.) en el momento.
  await sincronizarRevisionesCliente(admin, clienteId, null).catch(() => {});
  refrescarMonotributo("/");
  return { ok: true, nuevo: !existente, nombre };
}
