"use client";

import { useState, useTransition } from "react";
import { useBackdropClose } from "@/lib/useBackdropClose";
import { agregarMonotributista, buscarClientePorCuit, type ClienteEncontrado } from "./altaActions";

// Alta desde Monotributo. Si el CUIT ya está en BOS (por ejemplo, un cliente
// de Panel General con otro servicio) se le suma Monotributo; si no, se crea.
export function AgregarMonotributistaModal({
  equipo,
  onClose,
  onListo,
}: {
  equipo: { id: string; nombre: string }[];
  onClose: () => void;
  onListo: (mensaje: string) => void;
}) {
  const [cuit, setCuit] = useState("");
  const [nombre, setNombre] = useState("");
  const [responsable, setResponsable] = useState("");
  const [encontrado, setEncontrado] = useState<ClienteEncontrado | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, startGuardar] = useTransition();
  const backdrop = useBackdropClose(onClose);

  async function buscar(valor: string) {
    setEncontrado(null);
    setError(null);
    if (valor.replace(/\D/g, "").length !== 11) return;
    setBuscando(true);
    const r = await buscarClientePorCuit(valor).catch(() => null);
    setBuscando(false);
    if (r && "error" in r) setError(r.error);
    else setEncontrado(r);
  }

  function guardar() {
    setError(null);
    startGuardar(async () => {
      const r = await agregarMonotributista({ cuit, nombre, responsable_id: responsable || null });
      if ("error" in r) return setError(r.error);
      onListo(r.nuevo ? `${r.nombre}: cliente creado y agregado a Monotributo.` : `${r.nombre}: agregado a Monotributo.`);
    });
  }

  const cuitOk = cuit.replace(/\D/g, "").length === 11;
  const puedeGuardar = cuitOk && !buscando && !encontrado?.enMonotributo && (encontrado || nombre.trim());
  const campo = "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-amber-300";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm" {...backdrop}>
      <div className="bg-white rounded-xl shadow-xl border border-gray-100 w-full max-w-md mx-4 p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div>
          <h2 className="text-base font-semibold text-gray-900">Agregar monotributista</h2>
          <p className="text-xs text-gray-500 mt-0.5">Queda cargado también en Panel General.</p>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-gray-600">CUIT</span>
          <input
            value={cuit}
            onChange={(e) => { setCuit(e.target.value); buscar(e.target.value); }}
            placeholder="20-12345678-9"
            className={campo}
            autoFocus
          />
        </label>

        {buscando && <p className="text-xs text-gray-400">Buscando en BOS…</p>}
        {encontrado && (
          <p className={encontrado.enMonotributo ? "text-xs text-red-600" : "text-xs text-gray-600 bg-amber-50 rounded-lg px-3 py-2"}>
            {encontrado.enMonotributo
              ? `${encontrado.nombre} ya está en Monotributo.`
              : `Ya existe en BOS: ${encontrado.nombre}${encontrado.activo ? "" : " (estaba dado de baja: se reactiva)"}. Se le agrega Monotributo.`}
          </p>
        )}

        {!encontrado && (
          <label className="block space-y-1">
            <span className="text-xs font-medium text-gray-600">Nombre</span>
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} className={campo} disabled={!cuitOk} />
          </label>
        )}

        <label className="block space-y-1">
          <span className="text-xs font-medium text-gray-600">Responsable</span>
          <select value={responsable} onChange={(e) => setResponsable(e.target.value)} className={campo}>
            <option value="">Sin asignar</option>
            {equipo.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </label>

        {error && <p className="text-xs text-danger bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button onClick={onClose} className="text-sm font-medium text-gray-500 hover:text-gray-700 px-3 py-1.5 rounded-lg hover:bg-gray-50">
            Cancelar
          </button>
          <button
            onClick={guardar}
            disabled={!puedeGuardar || guardando}
            className="bg-amber-500 text-white text-sm font-medium px-4 py-1.5 rounded-lg hover:bg-amber-600 disabled:opacity-50"
          >
            {guardando ? "Guardando…" : "Agregar"}
          </button>
        </div>
      </div>
    </div>
  );
}
