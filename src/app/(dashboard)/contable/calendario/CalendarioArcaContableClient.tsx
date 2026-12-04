"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Check } from "lucide-react";
import { MESES_NOMBRES } from "@/lib/vencimientos";
import { GRUPOS_CUIT, leerTablaGanancias, leerTablaAnual } from "@/lib/calendarioArcaContableUtil";
import { guardarGanancias, eliminarCierreGanancias, guardarAnual, eliminarAnioAnual } from "./actions";
import type { FilaGananciasExistente, FilaAnualExistente } from "./page";

const INPUT =
  "w-full text-sm border border-gray-200 rounded-lg px-3 py-2 font-mono focus:outline-none focus:border-emerald-400 bg-white";

function fmt(fecha: string): string {
  const [y, m, d] = fecha.split("-");
  return `${d}/${m}/${y}`;
}

function Tarjeta({ titulo, ayuda, children }: { titulo: string; ayuda: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 md:p-6">
      <h2 className="text-[15px] font-semibold text-gray-900 mb-1">{titulo}</h2>
      <p className="text-[12px] text-gray-400 mb-4 whitespace-pre-line">{ayuda}</p>
      {children}
    </div>
  );
}

function BloqueGanancias({ filas, puedeEditar }: { filas: FilaGananciasExistente[]; puedeEditar: boolean }) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [msg, setMsg] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [pideConfirmar, setPideConfirmar] = useState<number | null>(null);
  const [isPending, startTransition] = useTransition();

  const grupos = useMemo(() => {
    const m = new Map<string, { anio: number; mes: number; porGrupo: Record<string, string> }>();
    for (const f of filas) {
      const k = `${f.cierre_anio}-${f.cierre_mes}`;
      if (!m.has(k)) m.set(k, { anio: f.cierre_anio, mes: f.cierre_mes, porGrupo: {} });
      m.get(k)!.porGrupo[f.grupo_cuit] = f.fecha_vencimiento;
    }
    return Array.from(m.values()).sort((a, b) => a.anio - b.anio || a.mes - b.mes);
  }, [filas]);

  const previa = useMemo(() => leerTablaGanancias(texto), [texto]);

  function guardar(confirmarPisar: boolean) {
    setMsg(null);
    startTransition(async () => {
      const r = await guardarGanancias(texto, confirmarPisar);
      if ("error" in r) return setMsg({ tipo: "error", texto: r.error });
      if ("requiereConfirmacion" in r) return setPideConfirmar(r.cambios);
      setPideConfirmar(null);
      setTexto("");
      setMsg({ tipo: "ok", texto: `Guardado: ${r.filas} fechas.` });
      router.refresh();
    });
  }

  function borrarCierre(anio: number, mes: number) {
    if (!confirm(`¿Borrar el cierre ${MESES_NOMBRES[mes]}/${anio} (las 3 fechas por grupo de CUIT)?`)) return;
    startTransition(async () => {
      await eliminarCierreGanancias(anio, mes);
      router.refresh();
    });
  }

  return (
    <Tarjeta
      titulo="Ganancias y Balance PUB — por mes de cierre"
      ayuda={
        'Una línea por mes de cierre, con las 3 fechas en orden CUIT 0-3, 4-6, 7-9. Ejemplo:\n' +
        "jul/26: 14/12/26, 15/12/26, 16/12/26\n" +
        'Si cargás un mes de cierre que ya existe, se actualiza (pide confirmación antes de pisar).'
      }
    >
      {grupos.length > 0 && (
        <div className="border border-gray-100 rounded-lg overflow-hidden mb-4">
          <table className="w-full text-[12px]">
            <thead className="bg-gray-50 text-gray-500">
              <tr>
                <th className="text-left px-3 py-1.5">Cierre</th>
                {GRUPOS_CUIT.map((g) => (
                  <th key={g} className="text-left px-3 py-1.5">CUIT {g}</th>
                ))}
                {puedeEditar && <th className="w-8" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {grupos.map((g) => (
                <tr key={`${g.anio}-${g.mes}`}>
                  <td className="px-3 py-1.5 text-gray-700">{MESES_NOMBRES[g.mes]}/{g.anio}</td>
                  {GRUPOS_CUIT.map((cuit) => (
                    <td key={cuit} className="px-3 py-1.5 text-gray-500 tabular-nums">
                      {g.porGrupo[cuit] ? fmt(g.porGrupo[cuit]) : "—"}
                    </td>
                  ))}
                  {puedeEditar && (
                    <td className="px-2">
                      <button onClick={() => borrarCierre(g.anio, g.mes)} className="text-gray-300 hover:text-red-500" title="Borrar este cierre">
                        <Trash2 size={13} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {grupos.length === 0 && <p className="text-[13px] text-gray-400 mb-4">Todavía no hay nada cargado.</p>}

      {puedeEditar && (
        <>
          <textarea
            value={texto}
            onChange={(e) => { setTexto(e.target.value); setPideConfirmar(null); setMsg(null); }}
            placeholder={"jul/26: 14/12/26, 15/12/26, 16/12/26\nago/26: 13/01/27, 14/01/27, 15/01/27"}
            rows={4}
            className={INPUT}
          />
          {texto.trim() && (
            <div className="mt-2 text-[12px]">
              {previa.errores.length > 0 ? (
                <ul className="text-red-600 space-y-0.5">
                  {previa.errores.map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              ) : (
                <p className="text-emerald-600">
                  Se va a cargar: {previa.filas.map((f) => `${MESES_NOMBRES[f.cierreMes]}/${f.cierreAnio}`).join(" · ")}
                </p>
              )}
            </div>
          )}

          {pideConfirmar !== null && (
            <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[12px] text-amber-800 flex items-center justify-between gap-3">
              <span>Esto va a pisar {pideConfirmar} fecha{pideConfirmar === 1 ? "" : "s"} ya cargada{pideConfirmar === 1 ? "" : "s"}.</span>
              <button onClick={() => guardar(true)} disabled={isPending} className="shrink-0 px-3 py-1 rounded-md bg-amber-600 text-white font-medium hover:bg-amber-700">
                Sí, actualizar
              </button>
            </div>
          )}

          <div className="flex items-center gap-3 mt-3">
            <button
              onClick={() => guardar(false)}
              disabled={isPending || !texto.trim() || previa.errores.length > 0}
              className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors disabled:opacity-50"
            >
              Guardar
            </button>
            {msg?.tipo === "ok" && (
              <span className="inline-flex items-center gap-1 text-[12px] text-emerald-600 font-medium">
                <Check size={13} /> {msg.texto}
              </span>
            )}
            {msg?.tipo === "error" && <span className="text-[12px] text-red-600">{msg.texto}</span>}
          </div>
        </>
      )}
    </Tarjeta>
  );
}

function BloqueAnual({ filas, puedeEditar }: { filas: FilaAnualExistente[]; puedeEditar: boolean }) {
  const router = useRouter();
  const [tipo, setTipo] = useState<"f899" | "f657">("f899");
  const [texto, setTexto] = useState("");
  const [msg, setMsg] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [pideConfirmar, setPideConfirmar] = useState<number | null>(null);
  const [isPending, startTransition] = useTransition();

  const grupos = useMemo(() => {
    const m = new Map<number, Record<string, string>>();
    for (const f of filas) {
      if (f.tipo !== tipo) continue;
      if (!m.has(f.anio_fiscal)) m.set(f.anio_fiscal, {});
      m.get(f.anio_fiscal)![f.grupo_cuit] = f.fecha_vencimiento;
    }
    return Array.from(m.entries()).sort((a, b) => a[0] - b[0]);
  }, [filas, tipo]);

  const previa = useMemo(() => leerTablaAnual(texto), [texto]);

  function guardar(confirmarPisar: boolean) {
    setMsg(null);
    startTransition(async () => {
      const r = await guardarAnual(tipo, texto, confirmarPisar);
      if ("error" in r) return setMsg({ tipo: "error", texto: r.error });
      if ("requiereConfirmacion" in r) return setPideConfirmar(r.cambios);
      setPideConfirmar(null);
      setTexto("");
      setMsg({ tipo: "ok", texto: `Guardado: ${r.filas} fechas.` });
      router.refresh();
    });
  }

  function borrarAnio(anioFiscal: number) {
    if (!confirm(`¿Borrar ${tipo.toUpperCase()} del año fiscal ${anioFiscal} (las 3 fechas por grupo de CUIT)?`)) return;
    startTransition(async () => {
      await eliminarAnioAnual(tipo, anioFiscal);
      router.refresh();
    });
  }

  return (
    <Tarjeta
      titulo="F.899 y F.657 — anuales, por grupo de CUIT"
      ayuda={
        'Una línea por año fiscal, con las 3 fechas en orden CUIT 0-3, 4-6, 7-9. Ejemplo:\n' +
        "2026: 11/06/27, 14/06/27, 15/06/27"
      }
    >
      <div className="flex gap-1 mb-4 bg-gray-100 p-0.5 rounded-lg w-fit">
        {(["f899", "f657"] as const).map((t) => (
          <button
            key={t}
            onClick={() => { setTipo(t); setTexto(""); setMsg(null); setPideConfirmar(null); }}
            className={`px-3 py-1.5 text-[13px] font-medium rounded-md transition-all ${
              t === tipo ? "bg-white text-emerald-700 shadow-sm" : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {t === "f899" ? "F.899" : "F.657"}
          </button>
        ))}
      </div>

      {grupos.length > 0 && (
        <div className="border border-gray-100 rounded-lg overflow-hidden mb-4">
          <table className="w-full text-[12px]">
            <thead className="bg-gray-50 text-gray-500">
              <tr>
                <th className="text-left px-3 py-1.5">Año fiscal</th>
                {GRUPOS_CUIT.map((g) => (
                  <th key={g} className="text-left px-3 py-1.5">CUIT {g}</th>
                ))}
                {puedeEditar && <th className="w-8" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {grupos.map(([anioFiscal, porGrupo]) => (
                <tr key={anioFiscal}>
                  <td className="px-3 py-1.5 text-gray-700">{anioFiscal}</td>
                  {GRUPOS_CUIT.map((cuit) => (
                    <td key={cuit} className="px-3 py-1.5 text-gray-500 tabular-nums">
                      {porGrupo[cuit] ? fmt(porGrupo[cuit]) : "—"}
                    </td>
                  ))}
                  {puedeEditar && (
                    <td className="px-2">
                      <button onClick={() => borrarAnio(anioFiscal)} className="text-gray-300 hover:text-red-500" title="Borrar este año">
                        <Trash2 size={13} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {grupos.length === 0 && <p className="text-[13px] text-gray-400 mb-4">Todavía no hay nada cargado para {tipo.toUpperCase()}.</p>}

      {puedeEditar && (
        <>
          <textarea
            value={texto}
            onChange={(e) => { setTexto(e.target.value); setPideConfirmar(null); setMsg(null); }}
            placeholder={"2026: 11/06/27, 14/06/27, 15/06/27"}
            rows={3}
            className={INPUT}
          />
          {texto.trim() && (
            <div className="mt-2 text-[12px]">
              {previa.errores.length > 0 ? (
                <ul className="text-red-600 space-y-0.5">
                  {previa.errores.map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              ) : (
                <p className="text-emerald-600">
                  Se va a cargar: {previa.filas.map((f) => f.anioFiscal).join(" · ")}
                </p>
              )}
            </div>
          )}

          {pideConfirmar !== null && (
            <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[12px] text-amber-800 flex items-center justify-between gap-3">
              <span>Esto va a pisar {pideConfirmar} fecha{pideConfirmar === 1 ? "" : "s"} ya cargada{pideConfirmar === 1 ? "" : "s"}.</span>
              <button onClick={() => guardar(true)} disabled={isPending} className="shrink-0 px-3 py-1 rounded-md bg-amber-600 text-white font-medium hover:bg-amber-700">
                Sí, actualizar
              </button>
            </div>
          )}

          <div className="flex items-center gap-3 mt-3">
            <button
              onClick={() => guardar(false)}
              disabled={isPending || !texto.trim() || previa.errores.length > 0}
              className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors disabled:opacity-50"
            >
              Guardar
            </button>
            {msg?.tipo === "ok" && (
              <span className="inline-flex items-center gap-1 text-[12px] text-emerald-600 font-medium">
                <Check size={13} /> {msg.texto}
              </span>
            )}
            {msg?.tipo === "error" && <span className="text-[12px] text-red-600">{msg.texto}</span>}
          </div>
        </>
      )}
    </Tarjeta>
  );
}

export function CalendarioArcaContableClient({
  ganancias,
  anual,
  puedeEditar,
}: {
  ganancias: FilaGananciasExistente[];
  anual: FilaAnualExistente[];
  puedeEditar: boolean;
}) {
  return (
    <div className="flex-1 min-w-0 overflow-y-auto p-6 bg-gray-50">
      <div className="mb-6">
        <p className="text-xs text-gray-400 font-medium uppercase tracking-widest mb-1">Contable</p>
        <h1 className="text-[20px] font-semibold text-gray-900">Calendario ARCA</h1>
        <p className="text-[13px] text-gray-400 mt-1 max-w-3xl">
          Fechas oficiales de ARCA, alternativa a la regla general de días (ítem 91). No se usan solas: hay que
          prender &quot;Calendario ARCA&quot; para cada vencimiento en Productividad → Configuración. Mientras tanto, cargar
          o cambiar algo acá no afecta nada.
        </p>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6 items-start">
        <div className="xl:col-span-3">
          <BloqueGanancias filas={ganancias} puedeEditar={puedeEditar} />
        </div>
        <div className="xl:col-span-2">
          <BloqueAnual filas={anual} puedeEditar={puedeEditar} />
        </div>
      </div>
    </div>
  );
}
