"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { refrescarMonotributo, requireEditorMonotributo, sincronizarRevisionesCliente } from "@/lib/monotributoServer";
import { sendEmailAltaBajaCliente } from "@/lib/email";
import { columnasContacto, emailsDeCliente, limpiarEmails, limpiarTelefonos, telefonosDeCliente } from "@/lib/contactos";
import { guardarFichaMonotributo, type CambiosMonotributo } from "./fichaActions";
import type { EmailContacto, TelefonoContacto } from "@/types";

// Alta completa de un monotributista desde el módulo: cliente, servicio,
// contactos y ficha de Monotributo en un solo paso. Escribe en las mismas
// tablas que Panel General (clientes + servicios_cliente + monotributo_clientes),
// así que lo que se carga acá aparece allá y viceversa.

function cuitDigitos(raw: string): string | null {
  const d = raw.replace(/\D/g, "");
  return d.length === 11 ? d : null;
}

export type ClienteEncontrado = {
  id: string;
  nombre: string;
  activo: boolean;
  enMonotributo: boolean;
  tipo: string;
  emails: EmailContacto[];
  telefonos: TelefonoContacto[];
  ficha: CambiosMonotributo | null;
};

/** Al tipear el CUIT: si el cliente ya existe en BOS se precargan sus datos. */
export async function buscarClientePorCuit(cuitRaw: string): Promise<ClienteEncontrado | null | { error: string }> {
  try {
    await requireEditorMonotributo();
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No autorizado." };
  }
  const cuit = cuitDigitos(cuitRaw);
  if (!cuit) return null;
  const admin = createAdminClient();
  const { data: c } = await admin
    .from("clientes")
    .select("id, nombre, estado, tipo_contribuyente, emails_contacto, emails_contacto_detalle, telefono, telefonos_detalle")
    .eq("cuit", cuit)
    .maybeSingle();
  if (!c) return null;
  const [{ data: s }, { data: f }] = await Promise.all([
    admin.from("servicios_cliente").select("estado").eq("cliente_id", c.id).eq("servicio", "monotributo").eq("subtipo", "general").maybeSingle(),
    admin.from("monotributo_clientes").select("forma_pago, medio, avisa, envia_vep, destinatario, observaciones").eq("cliente_id", c.id).maybeSingle(),
  ]);
  return {
    id: c.id,
    nombre: c.nombre,
    activo: c.estado === "activo",
    enMonotributo: !!s?.estado,
    tipo: c.tipo_contribuyente ?? "empresa",
    emails: emailsDeCliente(c),
    telefonos: telefonosDeCliente(c),
    ficha: (f as CambiosMonotributo | null) ?? null,
  };
}

export async function agregarMonotributista(datos: {
  cuit: string;
  nombre: string;
  responsable_id: string | null;
  emails: EmailContacto[];
  telefonos: TelefonoContacto[];
  ficha: CambiosMonotributo;
}): Promise<{ error: string } | { ok: true; nuevo: boolean; nombre: string; cambioTipo: boolean }> {
  let yo;
  try {
    yo = await requireEditorMonotributo();
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No autorizado." };
  }
  const cuit = cuitDigitos(datos.cuit);
  if (!cuit) return { error: "El CUIT debe tener 11 dígitos (ej: 20-12345678-9)." };

  const admin = createAdminClient();
  const { data: existente } = await admin
    .from("clientes")
    .select("id, nombre, estado, tipo_contribuyente")
    .eq("cuit", cuit)
    .maybeSingle();

  // Una empresa nunca es monotributista; un inscripto sí puede pasar a serlo.
  if (existente?.tipo_contribuyente === "empresa") {
    return { error: `${existente.nombre} está cargado como Empresa: una empresa no puede ser monotributista. Si el CUIT o el tipo están mal, corregilo en Panel General.` };
  }

  const ahora = new Date().toISOString();
  const contactos = columnasContacto(limpiarEmails(datos.emails), limpiarTelefonos(datos.telefonos));
  let clienteId: string;
  let nombre: string;
  let reactivado = false;
  let cambioTipo = false;

  if (existente) {
    clienteId = existente.id;
    nombre = existente.nombre;
    const { data: svc } = await admin
      .from("servicios_cliente")
      .select("estado")
      .eq("cliente_id", clienteId)
      .eq("servicio", "monotributo")
      .eq("subtipo", "general")
      .maybeSingle();
    if (svc?.estado) return { error: `${nombre} ya está en Monotributo.` };

    reactivado = existente.estado !== "activo";
    cambioTipo = existente.tipo_contribuyente !== "monotributista";
    const { error } = await admin
      .from("clientes")
      .update({
        ...contactos,
        ...(reactivado ? { estado: "activo", fecha_baja: null } : {}),
        ...(cambioTipo ? { tipo_contribuyente: "monotributista" } : {}),
        fecha_modificacion: ahora,
      })
      .eq("id", clienteId);
    if (error) return { error: error.message };
  } else {
    nombre = datos.nombre.trim();
    if (!nombre) return { error: "Falta el nombre del cliente." };
    const { data: nuevo, error } = await admin
      .from("clientes")
      .insert({ nombre, cuit, terminacion_cuit: Number(cuit[10]), tipo_contribuyente: "monotributista", ...contactos })
      .select("id")
      .single();
    if (error) return { error: error.code === "23505" ? "Ya existe un cliente con ese CUIT." : error.message };
    clienteId = nuevo.id;
  }

  const { error: errSvc } = await admin.from("servicios_cliente").upsert(
    { cliente_id: clienteId, servicio: "monotributo", subtipo: "general", estado: true, responsable_id: datos.responsable_id || null, fecha_baja: null },
    { onConflict: "cliente_id,servicio,subtipo" }
  );
  if (errSvc) return { error: errSvc.message };

  // Ficha de Monotributo con la misma validación e historial que la ficha del cliente.
  const ficha = await guardarFichaMonotributo(clienteId, datos.ficha);
  if ("error" in ficha) return { error: `Se dio de alta, pero la ficha no se guardó: ${ficha.error}` };

  if (reactivado && !yo.isAdmin) {
    await sendEmailAltaBajaCliente(nombre, "alta", yo.nombre, "Monotributo").catch(() => {});
  }
  await sincronizarRevisionesCliente(admin, clienteId, yo.id).catch(() => {});
  refrescarMonotributo("/");
  return { ok: true, nuevo: !existente, nombre, cambioTipo };
}
