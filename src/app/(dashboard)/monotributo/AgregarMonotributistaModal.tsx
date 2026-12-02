"use client";

import { useState, useTransition } from "react";
import { useBackdropClose } from "@/lib/useBackdropClose";
import { EmailsContactoEditor } from "@/components/EmailsContactoEditor";
import { TelefonosContactoEditor } from "@/components/TelefonosContactoEditor";
import { FORMAS_PAGO, FORMA_PAGO_LABEL, MEDIOS, MEDIO_LABEL, type FormaPago, type Medio } from "@/lib/monotributo";
import type { EmailContacto, TelefonoContacto } from "@/types";
import { agregarMonotributista, buscarClientePorCuit, type ClienteEncontrado } from "./altaActions";

const TIPO_LABEL: Record<string, string> = { empresa: "Empresa", inscripto: "Inscripto", monotributista: "Monotributista" };

// Alta completa desde Monotributo: el mismo proceso que en Panel General
// (cliente, contactos, responsable) más la ficha de Monotributo. Si el CUIT
// ya está en BOS se precargan sus datos y se le suma Monotributo.
export function AgregarMonotributistaModal({
  equipo,
  onClose,
  onListo,
}: {
  equipo: { id: string; nombre: string }[];
  onClose: () => void;
  onListo: () => void;
}) {
  const [cuit, setCuit] = useState("");
  const [nombre, setNombre] = useState("");
  const [responsable, setResponsable] = useState("");
  const [emails, setEmails] = useState<EmailContacto[]>([]);
  const [telefonos, setTelefonos] = useState<TelefonoContacto[]>([]);
  const [formaPago, setFormaPago] = useState<FormaPago | "">("");
  const [medio, setMedio] = useState<Medio | "">("");
  const [avisa, setAvisa] = useState(false);
  const [enviaVep, setEnviaVep] = useState(false);
  const [destinatario, setDestinatario] = useState("");
  const [observaciones, setObservaciones] = useState("");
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
    if (r && "error" in r) return setError(r.error);
    setEncontrado(r);
    if (r) {
      setEmails(r.emails);
      setTelefonos(r.telefonos);
      setFormaPago((r.ficha?.forma_pago as FormaPago) ?? "");
      setMedio((r.ficha?.medio as Medio) ?? "");
      setAvisa(!!r.ficha?.avisa);
      setEnviaVep(!!r.ficha?.envia_vep);
      setDestinatario(r.ficha?.destinatario ?? "");
      setObservaciones(r.ficha?.observaciones ?? "");
    }
  }

  function guardar() {
    setError(null);
    startGuardar(async () => {
      const r = await agregarMonotributista({
        cuit,
        nombre,
        responsable_id: responsable || null,
        emails,
        telefonos,
        ficha: {
          forma_pago: formaPago || null,
          medio: medio || null,
          avisa,
          envia_vep: enviaVep,
          destinatario: destinatario.trim() || null,
          observaciones: observaciones.trim() || null,
        },
      });
      if ("error" in r) return setError(r.error);
      onListo();
    });
  }

  const cuitOk = cuit.replace(/\D/g, "").length === 11;
  const esEmpresa = encontrado?.tipo === "empresa";
  const bloqueado = !!encontrado && (encontrado.enMonotributo || esEmpresa);
  const puedeGuardar = cuitOk && !buscando && !bloqueado && (encontrado || nombre.trim());
  const campo = "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-amber-300 disabled:bg-gray-50";
  const etiqueta = "text-xs font-medium text-gray-600";
  const seccion = "text-[10px] font-semibold text-gray-400 uppercase tracking-wider pt-2 border-t border-gray-100";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm" {...backdrop}>
      <div
        className="bg-white rounded-xl shadow-xl border border-gray-100 w-full max-w-2xl mx-4 p-5 space-y-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <h2 className="text-base font-semibold text-gray-900">Agregar monotributista</h2>
          <p className="text-xs text-gray-500 mt-0.5">Queda cargado también en Panel General.</p>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className={etiqueta}>CUIT</span>
            <input
              value={cuit}
              onChange={(e) => { setCuit(e.target.value); buscar(e.target.value); }}
              placeholder="20-12345678-9"
              className={campo}
              autoFocus
            />
          </label>
          <label className="block space-y-1">
            <span className={etiqueta}>Nombre</span>
            <input
              value={encontrado ? encontrado.nombre : nombre}
              onChange={(e) => setNombre(e.target.value)}
              className={campo}
              disabled={!cuitOk || !!encontrado}
            />
          </label>
        </div>

        {buscando && <p className="text-xs text-gray-400">Buscando en BOS…</p>}
        {encontrado && (
          <p
            className={
              bloqueado
                ? "text-xs text-danger bg-red-50 border border-red-100 rounded-lg px-3 py-2"
                : "text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2"
            }
          >
            {encontrado.enMonotributo
              ? `Este CUIT ya existe y ${encontrado.nombre} ya está en Monotributo.`
              : esEmpresa
                ? `Este CUIT ya existe: ${encontrado.nombre} está cargado como Empresa. Una empresa no puede ser monotributista.`
                : `Atención: este CUIT ya existe en BOS (${encontrado.nombre}, ${TIPO_LABEL[encontrado.tipo] ?? encontrado.tipo}${encontrado.activo ? "" : ", dado de baja"}). Se le suma Monotributo${encontrado.tipo !== "monotributista" ? " y su tipo de contribuyente pasa a Monotributista" : ""}${encontrado.activo ? "" : " y se reactiva"}.`}
          </p>
        )}

        {!bloqueado && (
          <>
            <label className="block space-y-1">
              <span className={etiqueta}>Responsable</span>
              <select value={responsable} onChange={(e) => setResponsable(e.target.value)} className={campo}>
                <option value="">Sin asignar</option>
                {equipo.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
            </label>

            <p className={seccion}>Contacto (el mismo en todo BOS)</p>
            <div className="space-y-1">
              <span className={etiqueta}>Mails</span>
              <EmailsContactoEditor emails={emails} onChange={setEmails} />
            </div>
            <div className="space-y-1">
              <span className={etiqueta}>Teléfonos (aclarar &quot;WhatsApp&quot; en el que corresponda)</span>
              <TelefonosContactoEditor telefonos={telefonos} onChange={setTelefonos} />
            </div>

            <p className={seccion}>Monotributo</p>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className={etiqueta}>Forma de pago</span>
                <select value={formaPago} onChange={(e) => setFormaPago(e.target.value as FormaPago | "")} className={campo}>
                  <option value="">Sin definir</option>
                  {FORMAS_PAGO.map((f) => <option key={f} value={f}>{FORMA_PAGO_LABEL[f]}</option>)}
                </select>
              </label>
              <label className="block space-y-1">
                <span className={etiqueta}>Medio de contacto</span>
                <select value={medio} onChange={(e) => setMedio(e.target.value as Medio | "")} className={campo}>
                  <option value="">Sin definir</option>
                  {MEDIOS.map((m) => <option key={m} value={m}>{MEDIO_LABEL[m]}</option>)}
                </select>
              </label>
              <label className="block space-y-1">
                <span className={etiqueta}>Destinatario</span>
                <input value={destinatario} onChange={(e) => setDestinatario(e.target.value)} className={campo} />
              </label>
              <div className="flex items-end gap-4 pb-2 text-sm text-gray-700">
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={avisa} onChange={(e) => setAvisa(e.target.checked)} /> Se le avisa</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={enviaVep} onChange={(e) => setEnviaVep(e.target.checked)} /> Se le envía VEP</label>
              </div>
            </div>
            <label className="block space-y-1">
              <span className={etiqueta}>Observaciones</span>
              <textarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} rows={2} className={campo} />
            </label>
          </>
        )}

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
