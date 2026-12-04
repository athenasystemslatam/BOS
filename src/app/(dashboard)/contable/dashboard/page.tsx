import { createAdminClient } from "@/lib/supabase/admin";
import { Building2, CheckCircle2, Clock, AlertTriangle, Ban, UserX, Target, BadgeCheck } from "lucide-react";
import clsx from "clsx";
import { ESTADO_BALANCE, calcularAvance, cuentaBalance, OBJETIVO_CONTABLE_TEXTO } from "../semaforo";
import { getContextoVencimientos } from "@/lib/vencimientosContablesServer";
import { aFecha } from "@/lib/vencimientosContables";
import { MapaCargaClient } from "./MapaCargaClient";
import { getCurrentLiquidadora } from "@/lib/auth";
import { BackupButton } from "@/components/BackupButton";
import { GuardarBackupStorageButton } from "@/components/GuardarBackupStorageButton";

function fmt(d: Date) {
  return d.toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" });
}

function diasRestantes(d: Date) {
  return Math.ceil((d.getTime() - Date.now()) / 86400000);
}

export default async function ContableDashboardPage({
  searchParams,
}: {
  searchParams: { anio?: string };
}) {
  const inicio = Date.now();
  // Ventana de dos años: un balance que cierra a fin de un año fiscal puede
  // vencer (cierre + 135/160 días) recién entrado el año siguiente, así que
  // el dashboard siempre trae los datos de año actual + el anterior juntos
  // (ver nota del 2026-10-20). El selector de arriba (2025/2026/Ambos) solo
  // filtra qué parte de esa ventana se muestra, no vuelve a consultar nada.
  const anioActual = new Date().getFullYear();
  const anios = [anioActual - 1, anioActual];
  const filtroAnio = anios.includes(Number(searchParams.anio)) ? Number(searchParams.anio) : null;
  const admin = createAdminClient();

  const [{ data: balancesRaw }, { data: equipoRaw }, { data: modulosRaw }, vencimientos, yo] = await Promise.all([
    admin
      .from("balances")
      .select(
        // envio1/info_recibida/estado_eecc: los usa calcularAvance para separar
        // "En proceso" de "Sin empezar" (sin ellos todo daba 0%, ítem 122).
        "id, cliente_id, anio_fiscal, fecha_cierre, estado, f855_estado, presentado_fecha, f855_fecha, " +
        "envio1, info_recibida, estado_eecc, presentado_fecha_real, f855_fecha_real, " +
        "clientes(nombre, cuit), " +
        "responsable:liquidadoras!balances_responsable_id_fkey(id, nombre), " +
        "responsable2:liquidadoras!balances_responsable2_id_fkey(id, nombre)"
      )
      .in("anio_fiscal", anios)
      .order("fecha_cierre"),
    admin.from("liquidadoras").select("id, nombre").eq("activa", true).order("nombre"),
    admin.from("equipo_modulos").select("equipo_id").eq("modulo", "contable"),
    getContextoVencimientos(),
    getCurrentLiquidadora(),
  ]);

  // "No corresponde" no cuenta en ningún número del dashboard.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const balancesTodos = ((balancesRaw as any[]) ?? []).filter(cuentaBalance);
  const hoy = new Date();

  const equipoIdsContable = new Set((modulosRaw ?? []).map((m) => m.equipo_id));
  const equipoContable = (equipoRaw ?? []).filter((e) => equipoIdsContable.has(e.id));

  const conVtoTodos = balancesTodos.map((b) => {
    const vtos = vencimientos.resolver({ ...b, cuit: b.clientes?.cuit });
    return {
      ...b,
      vtoBalance: aFecha(vtos.balance.fecha),
      vto855: aFecha(vtos.f855.fecha),
    };
  });
  // Todo lo que sigue se calcula sobre esto — ya sea la ventana completa
  // ("Ambos") o un solo año fiscal si el selector de arriba lo acota.
  const conVto = filtroAnio ? conVtoTodos.filter((b) => b.anio_fiscal === filtroAnio) : conVtoTodos;
  const balances = conVto;

  // Para el desglose por año de cada tarjeta (solo tiene sentido con "Ambos"
  // elegido — con un año puntual ya está todo acotado a ese año).
  function porAnio(pred: (b: (typeof conVtoTodos)[number]) => boolean): [number, number] {
    return [
      conVtoTodos.filter((b) => b.anio_fiscal === anios[0] && pred(b)).length,
      conVtoTodos.filter((b) => b.anio_fiscal === anios[1] && pred(b)).length,
    ];
  }

  // Objetivo del área (ítems 67/70): el mínimo legal es 100% en término.
  // Solo cuenta lo que ya venció (no tiene sentido evaluar "en término" algo
  // que todavía tiene plazo) y nunca a los frenados.
  // Ítem 124: los presentados sin fecha real (la migración del 20-oct cargó
  // como fecha la última modificación del registro) no cuentan ni a favor ni
  // en contra: se muestran aparte como "sin fecha real" hasta que se cargue.
  const vencidosBalanceTodos = conVto.filter((b) => b.estado !== "frenado" && b.vtoBalance < hoy);
  const sinFechaBalance = vencidosBalanceTodos.filter((b) => b.estado === "finalizado" && !b.presentado_fecha_real).length;
  const vencidosBalance = vencidosBalanceTodos.filter((b) => !(b.estado === "finalizado" && !b.presentado_fecha_real));
  const enTerminoBalance = vencidosBalance.filter(
    (b) => b.estado === "finalizado" && b.presentado_fecha && new Date(b.presentado_fecha) <= b.vtoBalance
  ).length;
  const vencidosF855Todos = conVto.filter((b) => b.estado !== "frenado" && b.vto855 < hoy);
  const sinFechaF855 = vencidosF855Todos.filter((b) => b.f855_estado === "presentado" && !b.f855_fecha_real).length;
  const vencidosF855 = vencidosF855Todos.filter((b) => !(b.f855_estado === "presentado" && !b.f855_fecha_real));
  const enTerminoF855 = vencidosF855.filter(
    (b) => b.f855_estado === "presentado" && b.f855_fecha && new Date(b.f855_fecha) <= b.vto855
  ).length;

  // Estado general del área
  const total = balances.length;
  const terminados = balances.filter((b) => b.estado === "finalizado").length;
  const frenados = balances.filter((b) => b.estado === "frenado").length;
  const sinAsignar = balances.filter((b) => b.estado === "sin_asignar").length;
  // Ítem 117: antes una sola tarjeta "En proceso" juntaba Asignado y
  // Legalizado bajo un nombre que no existe en ningún otro lado del módulo
  // (la tabla de Seguimiento y la barra por año sí distinguen los dos
  // estados). Separadas, usan los mismos dos nombres en todas partes.
  const asignados = balances.filter((b) => b.estado === "asignado").length;
  const legalizados = balances.filter((b) => b.estado === "legalizado").length;
  const vencidosSinCerrar = conVto.filter(
    (b) => b.estado !== "finalizado" && b.vtoBalance < hoy
  ).length;

  // Resumen por contador: "sin empezar" = asignado pero todavía en 0% de
  // avance (ni siquiera se pidió información); "con avance" = cualquier
  // avance > 0% que no sea ni terminado ni frenado. Ítem 117: se llama "con
  // avance" (no "en proceso") para no confundirse con las tarjetas de
  // arriba, que cuentan distinto (Asignado/Legalizado, haya avance o no).
  const respMap = new Map<
    string,
    {
      nombre: string;
      total: number;
      totalPorAnio: Record<number, number>;
      terminados: number;
      conAvance: number;
      sinEmpezar: number;
      frenados: number;
      proximosVencimientos: number;
    }
  >();
  for (const b of conVto) {
    const resps = [b.responsable, b.responsable2].filter(Boolean);
    for (const r of resps) {
      if (!r?.id) continue;
      if (!respMap.has(r.id)) {
        respMap.set(r.id, {
          // Ítem 118: mismo criterio que Seguimiento y Productividad.
          nombre: equipoContable.some((e) => e.id === r.id) ? r.nombre : `${r.nombre} (inactivo)`,
          total: 0,
          totalPorAnio: {},
          terminados: 0,
          conAvance: 0,
          sinEmpezar: 0,
          frenados: 0,
          proximosVencimientos: 0,
        });
      }
      const entry = respMap.get(r.id)!;
      entry.total++;
      entry.totalPorAnio[b.anio_fiscal] = (entry.totalPorAnio[b.anio_fiscal] ?? 0) + 1;
      if (b.estado === "finalizado") entry.terminados++;
      else if (b.estado === "frenado") entry.frenados++;
      else if (calcularAvance(b) === 0) entry.sinEmpezar++;
      else entry.conAvance++;
      if (b.estado !== "finalizado" && diasRestantes(b.vtoBalance) <= 30) entry.proximosVencimientos++;
    }
  }
  const porResponsable = Array.from(respMap.values()).sort((a, b) => b.total - a.total);

  // Próximos vencimientos (detalle) — incluye los ya vencidos sin cerrar,
  // ordenados primero por ser lo más urgente.
  const proximosVtoTodos = conVto
    .filter((b) => b.estado !== "finalizado")
    .map((b) => ({
      nombre: b.clientes?.nombre ?? "—",
      estado: b.estado,
      fechaCierre: b.fecha_cierre,
      vtoBalance: b.vtoBalance,
      vto855: b.vto855,
    }))
    .sort((a, b) => a.vtoBalance.getTime() - b.vtoBalance.getTime());
  // Ítem 126: dos listas separadas en vez de una sola mezclada — "Vencidos"
  // no tiene techo (hay que verlos todos), "Próximos 30 días" se recorta
  // para no alargar la pantalla.
  const vencidosDetalle = proximosVtoTodos.filter((b) => diasRestantes(b.vtoBalance) < 0);
  const proximos30Detalle = proximosVtoTodos
    .filter((b) => { const d = diasRestantes(b.vtoBalance); return d >= 0 && d <= 30; })
    .slice(0, 15);

  // Desglose por año de una tarjeta — solo tiene sentido con "Ambos", con un
  // año puntual elegido ya está todo acotado a ese año.
  function desglose(pred: (b: (typeof conVtoTodos)[number]) => boolean): string | undefined {
    if (filtroAnio) return undefined;
    const [a, b] = porAnio(pred);
    return `${a} de ${anios[0]} · ${b} de ${anios[1]}`;
  }

  console.info(`[tiempo] /contable/dashboard ${Date.now() - inicio} ms`);
  return (
    <div className="flex-1 overflow-y-auto p-6 bg-gray-50">
      {/* Header */}
      <div className="mb-6 flex items-start justify-between gap-3 flex-wrap">
        <div>
          <p className="text-xs text-gray-400 font-medium uppercase tracking-widest mb-1">Contable · Resumen</p>
          <h1 className="text-[20px] font-semibold text-gray-900">
            Dashboard {filtroAnio ?? `${anios[0]}–${anios[1]}`}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex gap-0.5 bg-gray-100 p-0.5 rounded-lg text-[13px] font-medium">
            {anios.map((a) => (
              <a
                key={a}
                href={`/contable/dashboard?anio=${a}`}
                className={clsx(
                  "px-3 py-1.5 rounded-md transition-all",
                  filtroAnio === a ? "bg-white text-emerald-700 shadow-sm" : "text-gray-500 hover:text-gray-700"
                )}
              >
                {a}
              </a>
            ))}
            <a
              href="/contable/dashboard"
              className={clsx(
                "px-3 py-1.5 rounded-md transition-all",
                !filtroAnio ? "bg-white text-emerald-700 shadow-sm" : "text-gray-500 hover:text-gray-700"
              )}
            >
              Ambos
            </a>
          </div>
          {yo?.isAdmin && <BackupButton modulo="contable" />}
          {yo?.isAdmin && <GuardarBackupStorageButton modulo="contable" />}
        </div>
      </div>

      {/* Objetivo del área (ítems 67/68/70) — mínimo legal: 100% en término.
          Días configurables desde /productividad/configuracion, con
          excepción por cliente (ver src/lib/objetivos.ts). */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm px-5 py-4 mb-5 flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2 shrink-0">
          <Target size={16} className="text-emerald-600" />
          <span className="text-[13px] font-semibold text-gray-900">Objetivo: {OBJETIVO_CONTABLE_TEXTO}</span>
        </div>
        <div className="flex items-center gap-5 ml-auto text-[12px]">
          <ObjetivoRatio label="Balances" ok={enTerminoBalance} total={vencidosBalance.length} sinFecha={sinFechaBalance} />
          <ObjetivoRatio label="F.855" ok={enTerminoF855} total={vencidosF855.length} sinFecha={sinFechaF855} />
        </div>
      </div>

      {/* Estado general */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3 mb-6">
        <StatCard
          label="Total balances"
          value={total}
          icon={<Building2 size={16} className="text-gray-400" />}
          desglose={desglose(() => true)}
        />
        <StatCard
          label="Terminados (En ARCA)"
          value={terminados}
          icon={<CheckCircle2 size={16} className="text-emerald-500" />}
          valueColor="text-emerald-600"
          desglose={desglose((b) => b.estado === "finalizado")}
        />
        <StatCard
          label="Asignado"
          value={asignados}
          icon={<Clock size={16} className="text-amber-500" />}
          valueColor="text-amber-600"
          desglose={desglose((b) => b.estado === "asignado")}
        />
        <StatCard
          label="Legalizado"
          value={legalizados}
          icon={<BadgeCheck size={16} className="text-green-500" />}
          valueColor="text-green-600"
          desglose={desglose((b) => b.estado === "legalizado")}
        />
        <StatCard
          label="Sin asignar"
          value={sinAsignar}
          icon={<UserX size={16} className="text-gray-400" />}
          desglose={desglose((b) => b.estado === "sin_asignar")}
        />
        <StatCard
          label="Frenados"
          value={frenados}
          icon={<Ban size={16} className="text-red-500" />}
          valueColor={frenados > 0 ? "text-red-600" : "text-gray-900"}
          desglose={desglose((b) => b.estado === "frenado")}
        />
        <StatCard
          label="Vencidos sin cerrar"
          value={vencidosSinCerrar}
          icon={<AlertTriangle size={16} className="text-red-500" />}
          desglose={desglose((b) => b.estado !== "finalizado" && b.vtoBalance < hoy)}
          valueColor={vencidosSinCerrar > 0 ? "text-red-600" : "text-gray-900"}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Resumen por contador */}
        <div className="md:col-span-2 bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-[14px] font-semibold text-gray-900">Resumen por contador</h2>
            {filtroAnio && <p className="text-[11px] text-gray-400 mt-0.5">Año fiscal {filtroAnio}</p>}
          </div>
          {porResponsable.length === 0 ? (
            <div className="py-14 text-center text-[13px] text-gray-400">Sin responsables asignados</div>
          ) : (
            <div className="max-h-[420px] overflow-auto [scrollbar-gutter:stable]">
              <table className="w-full">
                <thead className="sticky top-0 z-10 bg-white">
                  <tr className="border-b border-gray-50 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                    <th className="px-6 py-3 text-left">Contador</th>
                    <th className="px-3 py-3 text-center">Total</th>
                    {!filtroAnio &&
                      anios.map((a) => (
                        <th key={a} className="px-3 py-3 text-center">Total {a}</th>
                      ))}
                    <th className="px-3 py-3 text-center">Terminados</th>
                    <th className="px-3 py-3 text-center">Con avance</th>
                    <th className="px-3 py-3 text-center">Sin empezar</th>
                    <th className="px-3 py-3 text-center">Frenados</th>
                    <th className="px-3 py-3 text-center">Próx. vtos.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {porResponsable.map((r) => (
                    <tr key={r.nombre} className="hover:bg-gray-50/60 transition-colors">
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-emerald-50 flex items-center justify-center text-[11px] font-bold text-emerald-700 shrink-0">
                            {r.nombre.charAt(0).toUpperCase()}
                          </div>
                          <span className="text-[13px] font-medium text-gray-800">{r.nombre}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-center text-[13px] text-gray-600">{r.total}</td>
                      {!filtroAnio &&
                        anios.map((a) => (
                          <td key={a} className="px-3 py-3.5 text-center text-[13px] text-gray-400">
                            {r.totalPorAnio[a] ?? 0}
                          </td>
                        ))}
                      <td className="px-3 py-3.5 text-center text-[13px] text-emerald-600 font-medium">{r.terminados}</td>
                      <td className="px-3 py-3.5 text-center text-[13px] text-amber-600 font-medium">{r.conAvance}</td>
                      <td className="px-3 py-3.5 text-center text-[13px] text-gray-500">{r.sinEmpezar}</td>
                      <td className={clsx("px-3 py-3.5 text-center text-[13px] font-medium", r.frenados > 0 ? "text-red-600" : "text-gray-300")}>
                        {r.frenados}
                      </td>
                      <td className={clsx("px-3 py-3.5 text-center text-[13px] font-medium", r.proximosVencimientos > 0 ? "text-red-600" : "text-gray-300")}>
                        {r.proximosVencimientos}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Distribución por estado — una barra por año fiscal, nunca
            combinadas: son años de trabajo distintos (ver nota arriba). Con
            un año puntual elegido, se ve una sola. */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="text-[14px] font-semibold text-gray-900">Por estado</h2>
            <p className="text-[11px] text-gray-400 mt-0.5">
              {filtroAnio ? `Año fiscal ${filtroAnio}` : `Años fiscales ${anios[0]} y ${anios[1]}`}
            </p>
          </div>
          <div className="p-5 space-y-5">
            {(filtroAnio ? [filtroAnio] : anios).map((a) => (
              <BarraEstadoAnio key={a} anio={a} balances={conVtoTodos.filter((b) => b.anio_fiscal === a)} />
            ))}
          </div>
        </div>
      </div>

      {/* Mapa de carga por contador — cómo se distribuye el trabajo de cada
          uno a lo largo de la ventana de dos años, para detectar picos. */}
      <div className="mt-5">
        <MapaCargaClient
          contadores={equipoContable}
          balances={conVto
            .filter((b) => b.estado !== "finalizado")
            .map((b) => ({
              responsable_id: b.responsable?.id ?? null,
              responsable2_id: b.responsable2?.id ?? null,
              fechaCierre: b.fecha_cierre,
              fechaVencimiento: b.vtoBalance.toISOString().slice(0, 10),
            }))}
          anios={anios}
        />
      </div>

      {/* Próximos vencimientos — ítem 126: Vencidos y Próximos 30 días,
          separados (antes era una sola tabla mezclada). */}
      <TablaVencimientos titulo="Vencidos" filas={vencidosDetalle} />
      <TablaVencimientos titulo="Próximos 30 días" filas={proximos30Detalle} />
    </div>
  );
}

type FilaVencimiento = {
  nombre: string;
  estado: string;
  fechaCierre: string;
  vtoBalance: Date;
  vto855: Date;
};

function TablaVencimientos({ titulo, filas }: { titulo: string; filas: FilaVencimiento[] }) {
  if (filas.length === 0) return null;
  return (
    <div className="mt-5 bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
        <AlertTriangle size={14} className="text-amber-500" />
        <h2 className="text-[14px] font-semibold text-gray-900">{titulo}</h2>
        <span className="text-[11px] text-gray-400 ml-auto">{filas.length} balance{filas.length === 1 ? "" : "s"} no finalizado{filas.length === 1 ? "" : "s"}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-[12px] whitespace-nowrap">
          <thead className="sticky top-0 z-10 bg-white">
            <tr className="border-b border-gray-50 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
              <th className="px-6 py-3 text-left">Cliente</th>
              <th className="px-4 py-3 text-left">Cierre</th>
              <th className="px-4 py-3 text-left">VTO Balance PUB</th>
              <th className="px-4 py-3 text-left">VTO F.855</th>
              <th className="px-4 py-3 text-left">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filas.map((b, i) => {
              const dias = diasRestantes(b.vtoBalance);
              const urgente = dias <= 14;
              const proximo = dias <= 30;
              return (
                <tr key={i} className="hover:bg-gray-50/50 transition-colors">
                  <td className="px-6 py-3 font-medium text-gray-800">{b.nombre}</td>
                  <td className="px-4 py-3 text-gray-500">
                    {new Date(b.fechaCierre + "T00:00:00").toLocaleDateString("es-AR")}
                  </td>
                  <td className="px-4 py-3">
                    <span className={clsx(
                      "font-medium",
                      urgente ? "text-red-600" : proximo ? "text-amber-600" : "text-gray-700"
                    )}>
                      {fmt(b.vtoBalance)}
                      <span className="ml-1.5 text-[11px] font-normal opacity-70">
                        {dias === 0 ? "hoy" : dias > 0 ? `${dias}d` : "vencido"}
                      </span>
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{fmt(b.vto855)}</td>
                  <td className="px-4 py-3">
                    <EstadoBadge estado={b.estado} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon, valueColor = "text-gray-900", desglose }: {
  label: string; value: number; icon: React.ReactNode; valueColor?: string; desglose?: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm px-4 py-4">
      <div className="flex items-center justify-between mb-3">
        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider leading-tight">{label}</p>
        {icon}
      </div>
      <p className={clsx("text-[26px] font-bold leading-none tracking-tight", valueColor)}>{value}</p>
      {desglose && <p className="text-[11px] text-gray-400 mt-1.5 leading-tight">{desglose}</p>}
    </div>
  );
}

// Barra apilada por estado para UN año fiscal — nunca mezcla dos años en la
// misma barra, son cohortes de trabajo distintas (balances de 2025 y 2026
// vencen y se trabajan en ventanas separadas).
function BarraEstadoAnio({ anio, balances }: { anio: number; balances: { estado: string }[] }) {
  const total = balances.length;
  const segmentos = [
    { label: "Finalizado", count: balances.filter((b) => b.estado === "finalizado").length, color: ESTADO_BALANCE.finalizado.bar },
    { label: "Legalizado", count: balances.filter((b) => b.estado === "legalizado").length, color: ESTADO_BALANCE.legalizado.bar },
    { label: "Asignado", count: balances.filter((b) => b.estado === "asignado").length, color: ESTADO_BALANCE.asignado.bar },
    { label: "Sin asignar", count: balances.filter((b) => b.estado === "sin_asignar").length, color: ESTADO_BALANCE.sin_asignar.bar },
    { label: "Frenado", count: balances.filter((b) => b.estado === "frenado").length, color: ESTADO_BALANCE.frenado.bar },
  ].filter((s) => s.count > 0);

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[13px] font-semibold text-gray-800">{anio}</span>
        <span className="text-[11px] text-gray-400">{total} balance{total === 1 ? "" : "s"}</span>
      </div>
      <div className="h-4 bg-gray-100 rounded-md overflow-hidden flex">
        {total === 0
          ? null
          : segmentos.map((s) => (
              <div
                key={s.label}
                className={s.color}
                style={{ width: `${(s.count / total) * 100}%` }}
                title={`${s.label}: ${s.count}`}
              />
            ))}
      </div>
      <p className="text-[11px] text-gray-500 mt-1.5">
        {segmentos.length === 0
          ? "Sin balances"
          : segmentos.map((s) => `${s.count} ${s.label.toLowerCase()}`).join(" · ")}
      </p>
    </div>
  );
}

function ObjetivoRatio({ label, ok, total, sinFecha }: { label: string; ok: number; total: number; sinFecha: number }) {
  const extra = sinFecha > 0 && (
    <span
      className="text-amber-600 ml-1"
      title="Presentados antes de que BOS registrara la fecha real (migración del 20-oct-2026). Se carga desde Seguimiento → ⋯ → Fechas de presentación."
    >
      · {sinFecha} sin fecha real
    </span>
  );
  if (total === 0) {
    return (
      <span className="text-gray-400">
        <span className="font-medium text-gray-500">{label}:</span> sin vencidos todavía{extra}
      </span>
    );
  }
  const completo = ok === total;
  return (
    <span className={completo ? "text-emerald-600" : "text-red-600"}>
      <span className="font-medium">{label}:</span> {ok} de {total} en término{extra}
    </span>
  );
}

function EstadoBadge({ estado }: { estado: string }) {
  const { label, cls } = ESTADO_BALANCE[estado] ?? ESTADO_BALANCE.sin_asignar;
  return <span className={clsx("text-[11px] font-medium rounded-full px-2.5 py-1", cls)}>{label}</span>;
}
