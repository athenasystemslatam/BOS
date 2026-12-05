import { getAniosContables } from "@/lib/aniosContables";
import { createAdminClient } from "@/lib/supabase/admin";
import { CalendarDays } from "lucide-react";
import clsx from "clsx";
import { ESTADO_BALANCE, calcularAvance, cuentaBalance } from "../semaforo";
import { getContextoVencimientos } from "@/lib/vencimientosContablesServer";
import { aFecha, describirRegla, LABEL_VTO, TIPOS_VTO, vtoAConfirmar, type Vto } from "@/lib/vencimientosContables";
import { MarcaVto } from "../MarcaVto";


function fmt(d: Date) {
  return d.toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" });
}

function FechaVto({ vto }: { vto: Vto }) {
  if (vtoAConfirmar(vto)) {
    return <span className="text-amber-600 italic" title={vto.motivo ?? undefined}>A confirmar</span>;
  }
  return <>{fmt(aFecha(vto.fecha))}<MarcaVto vto={vto} /></>;
}

// Último dígito del CUIT, para "ordenar por terminación de CUIT" — mismo
// criterio que el orden de vencimiento del F.931. Sin CUIT, al final.
function terminacionCuit(cuit?: string | null): number {
  const d = cuit?.replace(/\D/g, "");
  return d ? Number(d.slice(-1)) : 99;
}

export default async function ContableVencimientosPage({
  searchParams,
}: {
  searchParams: { anio?: string; orden?: string };
}) {
  const anio = Number(searchParams.anio) || new Date().getFullYear();
  const orden = searchParams.orden === "cuit" ? "cuit" : "vencimiento";
  const admin = createAdminClient();
  const anios = await getAniosContables();

  const [{ data: balancesRaw }, vencimientos] = await Promise.all([
    admin
      .from("balances")
      .select(
        "id, cliente_id, fecha_cierre, estado, envio1, info_recibida, estado_eecc, vto_ganancias, " +
        "clientes(nombre, cuit), " +
        "responsable:liquidadoras!balances_responsable_id_fkey(nombre), " +
        "responsable2:liquidadoras!balances_responsable2_id_fkey(nombre)"
      )
      .eq("anio_fiscal", anio)
      .order("fecha_cierre"),
    getContextoVencimientos(),
  ]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const balances = ((balancesRaw as any[]) ?? []).filter(cuentaBalance);
  const hoy = new Date();

  const filas = balances.map((b) => {
    const vtos = vencimientos.resolver({ ...b, anio_fiscal: anio, cuit: b.clientes?.cuit });
    const vtoBalance = aFecha(vtos.balance.fecha);
    const diasVto = Math.ceil((vtoBalance.getTime() - hoy.getTime()) / 86400000);
    // Mismo cálculo por etapas que Seguimiento: la columna balances.avance
    // guardada puede estar desactualizada.
    const avance = calcularAvance(b);
    return { ...b, vtos, vtoBalance, diasVto, avance };
  });

  // Orden por vencimiento más próximo primero (no por fecha de cierre):
  // dos clientes con el mismo cierre pueden vencer en fechas distintas por
  // prórrogas, excepciones o fechas manuales. Si se elige "CUIT" arriba, se
  // reordena por terminación (sort estable: adentro de cada terminación
  // queda el orden anterior).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function porCuitSiCorresponde(lista: any[]): any[] {
    if (orden !== "cuit") return lista;
    return [...lista].sort((a, c) => terminacionCuit(a.clientes?.cuit) - terminacionCuit(c.clientes?.cuit));
  }
  const pendientes = porCuitSiCorresponde(
    filas.filter((b) => b.estado !== "finalizado").sort((a, c) => a.vtoBalance.getTime() - c.vtoBalance.getTime())
  );
  const finalizados = porCuitSiCorresponde(filas.filter((b) => b.estado === "finalizado"));

  return (
    <div className="flex-1 min-w-0 overflow-y-auto p-6 bg-gray-50">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <p className="text-xs text-gray-400 font-medium uppercase tracking-widest mb-1">Contable</p>
          <h1 className="text-[20px] font-semibold text-gray-900">Vencimientos {anio}</h1>
          <p className="text-[13px] text-gray-400 mt-1">
            {TIPOS_VTO.map((t) => `VTO ${LABEL_VTO[t]} ${describirRegla(vencimientos.reglasGenerales[t])}`).join(" · ")}
            {" "}(regla general — <b className="text-blue-500">P</b> prórroga, <b className="text-fuchsia-500">M</b> fecha manual, <b className="text-teal-500">A</b> calendario ARCA; el motivo se ve al pasar el mouse)
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex gap-0.5 bg-gray-100 p-0.5 rounded-lg">
            {anios.map((a) => (
              <a
                key={a}
                href={`/contable/vencimientos?anio=${a}${orden === "cuit" ? "&orden=cuit" : ""}`}
                className={clsx(
                  "px-3 py-1.5 text-[13px] font-medium rounded-md transition-all",
                  a === anio ? "bg-white text-emerald-700 shadow-sm" : "text-gray-500 hover:text-gray-700"
                )}
              >
                {a}
              </a>
            ))}
            {/* Ítem 85: el año siguiente al último listado todavía no tiene
                ningún balance, así que no sale solo en la lista — este botón
                lo abre igual (van a generarse en Seguimiento). */}
            <a
              href={`/contable/vencimientos?anio=${Math.max(...anios) + 1}${orden === "cuit" ? "&orden=cuit" : ""}`}
              title={`Ir a ${Math.max(...anios) + 1}`}
              className="px-2.5 py-1.5 text-[13px] font-medium rounded-md text-gray-400 hover:text-gray-700 transition-all"
            >
              +
            </a>
          </div>
          {/* Orden: por vencimiento más próximo (default) o por terminación
              de CUIT (mismo criterio que F.931) — a pedido de Matías. */}
          <div className="flex gap-0.5 bg-gray-100 p-0.5 rounded-lg">
            <a
              href={`/contable/vencimientos?anio=${anio}`}
              className={clsx(
                "px-3 py-1.5 text-[13px] font-medium rounded-md transition-all",
                orden !== "cuit" ? "bg-white text-emerald-700 shadow-sm" : "text-gray-500 hover:text-gray-700"
              )}
            >
              Vencimiento
            </a>
            <a
              href={`/contable/vencimientos?anio=${anio}&orden=cuit`}
              className={clsx(
                "px-3 py-1.5 text-[13px] font-medium rounded-md transition-all",
                orden === "cuit" ? "bg-white text-emerald-700 shadow-sm" : "text-gray-500 hover:text-gray-700"
              )}
            >
              CUIT
            </a>
          </div>
        </div>
      </div>

      {/* Leyenda */}
      <div className="flex flex-wrap items-center gap-4 mb-5 text-xs text-gray-500">
        <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-emerald-500" /> Más de 30 días</div>
        <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-amber-400" /> 14–30 días</div>
        <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-red-500" /> Menos de 14 días / vencido</div>
        <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-gray-200" /> Finalizado</div>
      </div>

      {/* Pendientes */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden mb-5">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
          <CalendarDays size={14} className="text-amber-500" />
          <h2 className="text-[14px] font-semibold text-gray-900">Pendientes de finalizar</h2>
          <span className="ml-auto text-[11px] text-gray-400">{pendientes.length} balances</span>
        </div>
        {pendientes.length === 0 ? (
          <div className="py-12 text-center text-[13px] text-gray-400">Todos los balances finalizados ✓</div>
        ) : (
          <div className="overflow-auto max-h-[55vh]">
            <table className="w-full text-[12px] whitespace-nowrap">
              <thead>
                <tr className="sticky top-0 z-20 text-[11px] font-semibold text-gray-400 uppercase tracking-wider shadow-[0_1px_0_0_#e5e7eb]">
                  <th className="sticky left-0 z-30 bg-gray-50 px-6 py-3 text-left max-w-[180px]">Cliente</th>
                  <th className="bg-gray-50 px-4 py-3 text-left">CUIT</th>
                  <th className="bg-gray-50 px-4 py-3 text-left">Responsable</th>
                  <th className="bg-gray-50 px-4 py-3 text-left">Cierre</th>
                  <th className="bg-gray-50 px-4 py-3 text-left">VTO Balance PUB</th>
                  <th className="bg-gray-50 px-4 py-3 text-left">VTO Ganancias</th>
                  <th className="bg-gray-50 px-4 py-3 text-left">VTO F.899</th>
                  <th className="bg-gray-50 px-4 py-3 text-left">VTO F.657</th>
                  <th className="bg-gray-50 px-4 py-3 text-left">Estado</th>
                  <th className="bg-gray-50 px-4 py-3 text-center">Avance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {pendientes.map((b) => {
                  const urgente = b.diasVto <= 14;
                  const proximo = b.diasVto <= 30;
                  const vencido = b.diasVto < 0;
                  const { label, cls } = ESTADO_BALANCE[b.estado] ?? ESTADO_BALANCE.sin_asignar;
                  return (
                    <tr key={b.id} className="group hover:bg-gray-50/50 transition-colors">
                      <td
                        title={b.clientes?.nombre ?? undefined}
                        className="sticky left-0 z-10 bg-white group-hover:bg-gray-50 px-6 py-3 max-w-[180px] cursor-default"
                      >
                        <div className="font-medium text-gray-800 truncate">{b.clientes?.nombre ?? "—"}</div>
                      </td>
                      <td className="px-4 py-3 text-gray-500 tabular-nums">
                        {b.clientes?.cuit ? b.clientes.cuit.replace(/(\d{2})(\d{8})(\d)/, "$1-$2-$3") : "—"}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {b.responsable?.nombre ?? "—"}
                        {b.responsable2?.nombre && (
                          <span className="text-gray-400 text-[11px]"> + {b.responsable2.nombre}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-500">
                        {new Date(b.fecha_cierre + "T00:00:00").toLocaleDateString("es-AR")}
                      </td>
                      <td className="px-4 py-3">
                        <div className={clsx(
                          "inline-flex flex-col gap-0.5 px-2.5 py-1.5 rounded-lg text-[11px]",
                          vencido || urgente ? "bg-red-50 text-red-700" : proximo ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"
                        )}>
                          <span className="font-semibold">{fmt(b.vtoBalance)}<MarcaVto vto={b.vtos.balance} /></span>
                          <span className="opacity-75">
                            {vencido ? "vencido" : b.diasVto === 0 ? "hoy" : `${b.diasVto}d`}
                          </span>
                        </div>
                      </td>
                      {(["ganancias", "f899", "f657"] as const).map((t) => (
                        <td key={t} className="px-4 py-3 text-gray-500">
                          <FechaVto vto={b.vtos[t]} />
                        </td>
                      ))}
                      <td className="px-4 py-3">
                        <span className={clsx("text-[11px] font-medium rounded-full px-2.5 py-1", cls)}>{label}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={clsx(
                          "text-[12px] font-semibold",
                          b.avance >= 80 ? "text-emerald-600" : b.avance >= 40 ? "text-amber-600" : "text-gray-400"
                        )}>
                          {b.avance}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Finalizados */}
      {finalizados.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
            <h2 className="text-[14px] font-semibold text-gray-900">Finalizados</h2>
            <span className="ml-auto text-[11px] text-gray-400">{finalizados.length} balances</span>
          </div>
          <div className="overflow-auto max-h-[40vh]">
            <table className="w-full text-[12px] whitespace-nowrap">
              <thead>
                <tr className="sticky top-0 z-20 text-[11px] font-semibold text-gray-400 uppercase tracking-wider shadow-[0_1px_0_0_#e5e7eb]">
                  <th className="sticky left-0 z-30 bg-gray-50 px-6 py-3 text-left max-w-[180px]">Cliente</th>
                  <th className="bg-gray-50 px-4 py-3 text-left">CUIT</th>
                  <th className="bg-gray-50 px-4 py-3 text-left">Responsable</th>
                  <th className="bg-gray-50 px-4 py-3 text-left">Cierre</th>
                  <th className="bg-gray-50 px-4 py-3 text-left">VTO Balance PUB</th>
                  <th className="bg-gray-50 px-4 py-3 text-left">VTO Ganancias</th>
                  <th className="bg-gray-50 px-4 py-3 text-left">VTO F.899</th>
                  <th className="bg-gray-50 px-4 py-3 text-left">VTO F.657</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 text-gray-400">
                {finalizados.map((b) => (
                  <tr key={b.id} className="group hover:bg-gray-50/50 transition-colors">
                    <td
                      title={b.clientes?.nombre ?? undefined}
                      className="sticky left-0 z-10 bg-white group-hover:bg-gray-50 px-6 py-3 max-w-[180px] cursor-default"
                    >
                      <div className="font-medium text-gray-500 truncate">{b.clientes?.nombre ?? "—"}</div>
                    </td>
                    <td className="px-4 py-3 text-gray-400 tabular-nums">
                      {b.clientes?.cuit ? b.clientes.cuit.replace(/(\d{2})(\d{8})(\d)/, "$1-$2-$3") : "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-500">{b.responsable?.nombre ?? "—"}</td>
                    <td className="px-4 py-3 text-gray-400">
                      {new Date(b.fecha_cierre + "T00:00:00").toLocaleDateString("es-AR")}
                    </td>
                    {TIPOS_VTO.map((t) => (
                      <td key={t} className="px-4 py-3 text-gray-400">
                        <FechaVto vto={b.vtos[t]} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
