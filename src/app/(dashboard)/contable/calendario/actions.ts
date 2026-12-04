"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAreaOrAdmin } from "@/lib/auth";
import { GRUPOS_CUIT, leerTablaGanancias, leerTablaAnual } from "@/lib/calendarioArcaContableUtil";

type Resultado = { error: string } | { requiereConfirmacion: true; cambios: number } | { ok: true; filas: number };

export async function guardarGanancias(texto: string, confirmarPisar: boolean): Promise<Resultado> {
  try {
    await requireAreaOrAdmin("contable");
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No autorizado." };
  }
  const { filas, errores } = leerTablaGanancias(texto);
  if (errores.length) return { error: errores.join(" · ") };
  if (!filas.length) return { error: "No se encontró ninguna fila para cargar." };

  const admin = createAdminClient();
  const filasPlanas = filas.flatMap((f) =>
    GRUPOS_CUIT.map((g, idx) => ({
      cierre_anio: f.cierreAnio,
      cierre_mes: f.cierreMes,
      grupo_cuit: g,
      fecha_vencimiento: f.fechas[idx],
    }))
  );

  const { data: actuales, error: errLeer } = await admin
    .from("calendario_arca_ganancias")
    .select("cierre_anio, cierre_mes, grupo_cuit, fecha_vencimiento")
    .in("cierre_anio", Array.from(new Set(filasPlanas.map((f) => f.cierre_anio))));
  if (errLeer) return { error: errLeer.message };

  const clave = (f: { cierre_anio: number; cierre_mes: number; grupo_cuit: string }) =>
    `${f.cierre_anio}-${f.cierre_mes}-${f.grupo_cuit}`;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const existentes = new Map(((actuales ?? []) as any[]).map((a) => [clave(a), a.fecha_vencimiento]));
  const cambios = filasPlanas.filter((f) => existentes.has(clave(f)) && existentes.get(clave(f)) !== f.fecha_vencimiento);
  if (cambios.length && !confirmarPisar) return { requiereConfirmacion: true, cambios: cambios.length };

  const { error } = await admin
    .from("calendario_arca_ganancias")
    .upsert(filasPlanas, { onConflict: "cierre_anio,cierre_mes,grupo_cuit" });
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  return { ok: true, filas: filasPlanas.length };
}

export async function eliminarCierreGanancias(cierreAnio: number, cierreMes: number) {
  try {
    await requireAreaOrAdmin("contable");
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No autorizado." };
  }
  const admin = createAdminClient();
  const { error } = await admin
    .from("calendario_arca_ganancias")
    .delete()
    .eq("cierre_anio", cierreAnio)
    .eq("cierre_mes", cierreMes);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function guardarAnual(tipo: "f899" | "f657", texto: string, confirmarPisar: boolean): Promise<Resultado> {
  try {
    await requireAreaOrAdmin("contable");
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No autorizado." };
  }
  const { filas, errores } = leerTablaAnual(texto);
  if (errores.length) return { error: errores.join(" · ") };
  if (!filas.length) return { error: "No se encontró ninguna fila para cargar." };

  const admin = createAdminClient();
  const filasPlanas = filas.flatMap((f) =>
    GRUPOS_CUIT.map((g, idx) => ({
      tipo,
      anio_fiscal: f.anioFiscal,
      grupo_cuit: g,
      fecha_vencimiento: f.fechas[idx],
    }))
  );

  const { data: actuales, error: errLeer } = await admin
    .from("calendario_arca_anual")
    .select("tipo, anio_fiscal, grupo_cuit, fecha_vencimiento")
    .eq("tipo", tipo)
    .in("anio_fiscal", Array.from(new Set(filasPlanas.map((f) => f.anio_fiscal))));
  if (errLeer) return { error: errLeer.message };

  const clave = (f: { tipo: string; anio_fiscal: number; grupo_cuit: string }) =>
    `${f.tipo}-${f.anio_fiscal}-${f.grupo_cuit}`;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const existentes = new Map(((actuales ?? []) as any[]).map((a) => [clave(a), a.fecha_vencimiento]));
  const cambios = filasPlanas.filter((f) => existentes.has(clave(f)) && existentes.get(clave(f)) !== f.fecha_vencimiento);
  if (cambios.length && !confirmarPisar) return { requiereConfirmacion: true, cambios: cambios.length };

  const { error } = await admin
    .from("calendario_arca_anual")
    .upsert(filasPlanas, { onConflict: "tipo,anio_fiscal,grupo_cuit" });
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  return { ok: true, filas: filasPlanas.length };
}

export async function eliminarAnioAnual(tipo: "f899" | "f657", anioFiscal: number) {
  try {
    await requireAreaOrAdmin("contable");
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No autorizado." };
  }
  const admin = createAdminClient();
  const { error } = await admin
    .from("calendario_arca_anual")
    .delete()
    .eq("tipo", tipo)
    .eq("anio_fiscal", anioFiscal);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}
