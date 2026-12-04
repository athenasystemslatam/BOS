import { redirect } from "next/navigation";
import { getAreasDelUsuario, getCurrentLiquidadora } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { CalendarioArcaContableClient } from "./CalendarioArcaContableClient";
import type { GrupoCuit } from "@/lib/vencimientosContables";

export const dynamic = "force-dynamic";

export interface FilaGananciasExistente {
  id: string;
  cierre_anio: number;
  cierre_mes: number;
  grupo_cuit: GrupoCuit;
  fecha_vencimiento: string;
}

export interface FilaAnualExistente {
  id: string;
  tipo: "f899" | "f657";
  anio_fiscal: number;
  grupo_cuit: GrupoCuit;
  fecha_vencimiento: string;
}

// Ítem 91 bis: lo ven administradores y el equipo de Contable; editan admin y
// el equipo (no modo consulta) — mismo criterio que el calendario de
// Monotributo (contable/calendario/page.tsx).
export default async function CalendarioArcaContablePage() {
  const [yo, areas] = await Promise.all([getCurrentLiquidadora(), getAreasDelUsuario()]);
  if (!yo || (!yo.isAdmin && !areas.includes("contable"))) redirect("/contable");
  const puedeEditar = !yo.esCobranzas && !yo.esAdministrativo && yo.rol !== "viewer";

  const admin = createAdminClient();
  const [{ data: ganancias }, { data: anual }] = await Promise.all([
    admin
      .from("calendario_arca_ganancias")
      .select("id, cierre_anio, cierre_mes, grupo_cuit, fecha_vencimiento")
      .order("cierre_anio")
      .order("cierre_mes"),
    admin
      .from("calendario_arca_anual")
      .select("id, tipo, anio_fiscal, grupo_cuit, fecha_vencimiento")
      .order("tipo")
      .order("anio_fiscal"),
  ]);

  return (
    <CalendarioArcaContableClient
      ganancias={(ganancias ?? []) as FilaGananciasExistente[]}
      anual={(anual ?? []) as FilaAnualExistente[]}
      puedeEditar={puedeEditar}
    />
  );
}
