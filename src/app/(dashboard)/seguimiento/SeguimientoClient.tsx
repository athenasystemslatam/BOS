"use client";

import { useState, useMemo, useRef, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  AlertTriangle,
  Cloud,
  Check,
  Square,
  ChevronLeft,
  ChevronRight,
  Building2,
  ShieldCheck,
  Loader2,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Search,
  KeyRound,
  Copy,
  X,
  Bell,
  GripVertical,
  RotateCcw,
  Pencil,
  Maximize2,
  Download,
  UserMinus,
} from "lucide-react";
import { DarDeBajaServicioModal } from "@/components/DarDeBajaServicioModal";
import { Cliente, ClaveAcceso, EmailContacto, Liquidadora, Periodo, Tarea } from "@/types";
import { EmailsContactoEditor } from "@/components/EmailsContactoEditor";
import { ClavesAccesoEditor } from "@/components/ClavesAccesoEditor";
import { DescargarExcelButton } from "@/components/DescargarExcelButton";
import { useBackdropClose } from "@/lib/useBackdropClose";
import { guardar, useAvisoErrorGuardado } from "@/components/AvisoErrorGuardado";
import {
  editarDatosCliente,
  toggleManual,
  toggleSeguimientoExtra,
  updateLegajos,
  updateObservaciones,
  updateRecordatorio,
  updateAlicuotaArt,
  fetchPeriodo,
  fetchTareas,
  fetchRecordatoriosPrevios,
  syncDrive,
  CampoManual,
  SyncDriveResult,
} from "./actions";
import { getVencimientosGrupos, getVencimientoF931, MESES_NOMBRES, GRUPOS_CUIT } from "@/lib/vencimientos";
import { FalSeccion } from "@/components/FalSeccion";
import type { FilaFal } from "@/lib/fal";
import { FalCartel } from "./FalCartel";
import { TelefonosContactoEditor } from "@/components/TelefonosContactoEditor";
import { telefonosDeCliente } from "@/lib/contactos";
import type { TelefonoContacto } from "@/types";
import { leerSensiblesCliente, type SensiblesCliente } from "@/app/(dashboard)/clavesActions";

type ClienteConLiq = Cliente & { liquidadora: { id: string; nombre: string } };

interface Props {
  clientes: ClienteConLiq[];
  tareas: Tarea[];
  periodos: Periodo[];
  periodo: Periodo | null;
  liquidadoras: Pick<Liquidadora, "id" | "nombre">[];
  isAdmin: boolean;
  /** false = modo consulta (sin fila activa en liquidadoras): solo lectura,
   * salvo el campo Observaciones que queda habilitado para todos. */
  puedeEditar: boolean;
  recordatoriosPrevios: Record<string, string>;
  fal: { fechaCorte: string; filas: FilaFal[] };
  /** "mios" / "todos" para quien puede elegir; null para admin y quien ya ve todo. */
  vista?: "mios" | "todos" | null;
}

type TareaState = {
  rec_q1_manual: boolean;
  rec_q1_drive: boolean;
  recibos_manual: boolean;
  recibos_drive: boolean;
  f931_manual: boolean;
  f931_drive: boolean;
  bol_sind_manual: boolean;
  bol_sind_drive: boolean;
  rub_lsd_manual: boolean;
  rub_lsd_drive: boolean;
  sac_manual: boolean;
  sac_drive: boolean;
  legajos_cantidad: number;
  observaciones: string;
  recordatorio: string;
  // Ítem 97: "Preliquidado – esperando novedades" / "Novedades recibidas".
  // Si se tilda (1) antes de fin del mes liquidado, el objetivo de Recibos
  // pasa a ser la fecha de (2) + 1 día hábil (ver ítem 69).
  preliquidado: boolean;
  preliquidado_fecha: string | null;
  novedades_recibidas: boolean;
  novedades_recibidas_fecha: string | null;
};

const DEFAULTS: TareaState = {
  rec_q1_manual: false, rec_q1_drive: false,
  recibos_manual: false, recibos_drive: false,
  f931_manual: false, f931_drive: false,
  bol_sind_manual: false, bol_sind_drive: false,
  rub_lsd_manual: false, rub_lsd_drive: false,
  sac_manual: false, sac_drive: false,
  legajos_cantidad: 0,
  observaciones: "",
  recordatorio: "",
  preliquidado: false, preliquidado_fecha: null,
  novedades_recibidas: false, novedades_recibidas_fecha: null,
};

type CheckState = "empty" | "warning" | "drive" | "confirmed";

function enGrupoCuit(terminacion: number | null | undefined, grupo: number): boolean {
  const g = GRUPOS_CUIT[grupo];
  return terminacion != null && terminacion >= g.min && terminacion <= g.max;
}

function getCheckState(manual: boolean, drive: boolean): CheckState {
  if (manual && drive) return "confirmed";
  if (manual) return "warning";
  if (drive) return "drive";
  return "empty";
}

// ─── CheckboxCell ─────────────────────────────────────────────────────────────

function CheckboxCell({
  manual,
  drive,
  onToggle,
  disabled,
}: {
  manual: boolean;
  drive: boolean;
  onToggle: () => void;
  disabled?: boolean;
}) {
  const state = getCheckState(manual, drive);
  const labels: Record<CheckState, string> = {
    empty: "Sin marcar — clic para marcar",
    warning: "Marcado (Drive no confirmó el archivo)",
    drive: "Drive detectó el archivo — clic para confirmar",
    confirmed: "Completado y confirmado por Drive",
  };
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      title={disabled ? "Modo consulta — solo lectura" : labels[state]}
      className={clsx(
        "w-8 h-8 rounded-lg border-2 flex items-center justify-center transition-all mx-auto",
        disabled && "opacity-50 cursor-not-allowed",
        state === "empty" &&
          "border-dashed border-gray-400 hover:border-gray-500 hover:bg-gray-50",
        state === "warning" &&
          "bg-amber-50 border-amber-300 text-amber-600 hover:bg-amber-100",
        state === "drive" &&
          "bg-blue-50 border-blue-300 text-blue-500 hover:bg-blue-100",
        state === "confirmed" &&
          "bg-green-50 border-green-400 text-success hover:bg-green-100"
      )}
    >
      {state === "warning" && <AlertTriangle size={13} strokeWidth={2.5} />}
      {state === "drive" && <Cloud size={13} strokeWidth={2.5} />}
      {state === "confirmed" && <Check size={13} strokeWidth={3} />}
    </button>
  );
}

function DashCell() {
  return <span className="text-gray-200 text-base font-light select-none">—</span>;
}

// ─── FechaMarcaCell (ítem 97) ─────────────────────────────────────────────────
// Casilla que registra sola la fecha (sin "drive" de por medio, a
// diferencia de CheckboxCell) — igual al patrón ya usado en Contable.

function fmtCortaSeguimiento(fechaISO: string | null): string {
  if (!fechaISO) return "";
  const [, m, d] = fechaISO.slice(0, 10).split("-");
  return `${d}/${m}`;
}

function FechaMarcaCell({
  marcado,
  fecha,
  onToggle,
  disabled,
  tituloMarcado,
  tituloVacio,
}: {
  marcado: boolean;
  fecha: string | null;
  onToggle: () => void;
  disabled?: boolean;
  tituloMarcado: string;
  tituloVacio: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      title={disabled ? "Modo consulta — solo lectura" : marcado ? tituloMarcado : tituloVacio}
      className={clsx(
        "flex flex-col items-center justify-center gap-0.5 w-11 h-8 rounded-lg border-2 mx-auto transition-all",
        disabled && "opacity-50 cursor-not-allowed",
        marcado
          ? "bg-violet-50 border-violet-300 text-violet-600 hover:bg-violet-100"
          : "border-dashed border-gray-300 text-gray-300 hover:border-gray-400 hover:bg-gray-50"
      )}
    >
      {marcado ? <Check size={12} strokeWidth={3} /> : <Square size={12} strokeWidth={2} />}
      {marcado && fecha && (
        <span className="text-[8px] font-medium leading-none tabular-nums">{fmtCortaSeguimiento(fecha)}</span>
      )}
    </button>
  );
}

// ─── CopyButton ───────────────────────────────────────────────────────────────

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  function handleCopy() {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  return (
    <button
      type="button"
      onClick={handleCopy}
      title="Copiar"
      className="ml-1.5 text-gray-300 hover:text-bordo transition-colors"
    >
      {copied ? <Check size={12} strokeWidth={3} className="text-success" /> : <Copy size={12} />}
    </button>
  );
}

// ─── ClavesModal ──────────────────────────────────────────────────────────────

type PropsClavesModal = {
  cliente: ClienteConLiq;
  puedeEditar: boolean;
  onClose: () => void;
  onSaved: () => void;
};

// La lista no trae claves ni CUIL ARCA: se piden al servidor al abrir, y el
// servidor entrega solo lo que esta persona puede ver.
function ClavesModal(props: PropsClavesModal) {
  const [sens, setSens] = useState<SensiblesCliente | { error: string } | null>(null);
  const { cliente, onClose } = props;
  useEffect(() => {
    leerSensiblesCliente(cliente.id, "seguimiento sueldos")
      .then(setSens)
      .catch(() => setSens({ error: "No se pudieron leer los datos del cliente." }));
  }, [cliente.id]);
  if (sens && !("error" in sens)) {
    return <ClavesModalContenido {...props} cliente={{ ...cliente, claves_acceso: sens.claves_acceso, cuil_arca: sens.cuil_arca ?? undefined }} />;
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl border border-gray-100 w-full max-w-md mx-4 p-5 text-sm" onClick={(e) => e.stopPropagation()}>
        <p className={sens ? "text-danger" : "text-gray-400"}>{sens ? sens.error : "Cargando…"}</p>
      </div>
    </div>
  );
}

function ClavesModalContenido({ cliente, puedeEditar, onClose, onSaved }: PropsClavesModal) {
  const claves: ClaveAcceso[] = cliente.claves_acceso ?? [];
  // Clientes editados antes de agregar la aclaración por email todavía no
  // tienen emails_contacto_detalle cargado — se completa con la columna
  // vieja (solo direcciones) para no perderlos de vista, con aclaración
  // vacía hasta que alguien la cargue.
  const emailsIniciales: EmailContacto[] =
    cliente.emails_contacto_detalle && cliente.emails_contacto_detalle.length > 0
      ? cliente.emails_contacto_detalle
      : (cliente.emails_contacto ?? []).map((email) => ({ email, aclaracion: "" }));
  const [edit, setEdit] = useState(false);
  const [emails, setEmails] = useState<EmailContacto[]>(emailsIniciales);
  const [cuil, setCuil] = useState(cliente.cuil_arca ?? "");
  const telefonosIniciales = telefonosDeCliente(cliente);
  const [telefonos, setTelefonos] = useState<TelefonoContacto[]>(telefonosIniciales);
  const [obs, setObs] = useState(cliente.observaciones ?? "");
  const [clavesEdit, setClavesEdit] = useState<ClaveAcceso[]>(claves);
  const [err, setErr] = useState<string | null>(null);
  const [guardando, startGuardar] = useTransition();
  const backdrop = useBackdropClose(onClose);

  function guardar() {
    setErr(null);
    startGuardar(async () => {
      const r = await editarDatosCliente(cliente.id, {
        emails_contacto_detalle: emails,
        cuil_arca: cuil.trim() || null,
        telefono: telefonos[0]?.telefono.trim() || null,
        telefonos_detalle: telefonos,
        observaciones: obs.trim() || null,
        claves_acceso: clavesEdit,
      });
      if (r?.error) setErr(r.error);
      else onSaved();
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm"
      {...backdrop}
    >
      <div
        className={clsx(
          "bg-white rounded-xl shadow-xl border border-gray-100 w-full mx-4 p-5 max-h-[85vh] overflow-y-auto",
          edit ? "max-w-2xl" : "max-w-md"
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-[13px] font-semibold text-gray-800">{cliente.nombre}</p>
            <p className="text-[10px] text-gray-400 font-mono">{cliente.cuit}</p>
          </div>
          <div className="flex items-center gap-2">
            {puedeEditar && !edit && (
              <button
                onClick={() => setEdit(true)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-gray-400 hover:text-bordo border border-gray-200 rounded px-1.5 py-0.5 transition-colors"
              >
                <Pencil size={11} /> Editar
              </button>
            )}
            <button onClick={onClose} className="text-gray-300 hover:text-gray-500 transition-colors">
              <X size={16} />
            </button>
          </div>
        </div>

        {edit ? (
          <div className="space-y-4">
            <div>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                Emails de contacto
              </p>
              <EmailsContactoEditor emails={emails} onChange={setEmails} />
            </div>

            <div>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                CUIL ARCA
              </p>
              <input
                type="text"
                value={cuil}
                onChange={(e) => setCuil(e.target.value)}
                placeholder="20-12345678-9"
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 font-mono focus:outline-none focus:border-bordo"
              />
            </div>

            <div>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                Teléfono
              </p>
              <TelefonosContactoEditor telefonos={telefonos} onChange={setTelefonos} />
            </div>

            <div>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                Claves de acceso
              </p>
              <ClavesAccesoEditor claves={clavesEdit} onChange={setClavesEdit} sugerencias={[]} />
            </div>

            <div>
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                Observaciones
              </p>
              <textarea
                value={obs}
                onChange={(e) => setObs(e.target.value)}
                rows={3}
                placeholder="Notas adicionales…"
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-bordo resize-none"
              />
            </div>

            {err && (
              <p className="text-xs text-danger bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                {err}
              </p>
            )}

            <div className="flex justify-end gap-3 pt-1">
              <button
                onClick={() => {
                  setEdit(false);
                  setEmails(emailsIniciales);
                  setCuil(cliente.cuil_arca ?? "");
                  setTelefonos(telefonosIniciales);
                  setObs(cliente.observaciones ?? "");
                  setClavesEdit(claves);
                  setErr(null);
                }}
                className="text-sm font-medium text-gray-500 hover:text-gray-700 px-3 py-1.5 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={guardar}
                disabled={guardando}
                className="bg-bordo text-white text-sm font-medium px-4 py-1.5 rounded-lg hover:bg-bordo-dark transition-colors disabled:opacity-60"
              >
                {guardando ? "Guardando…" : "Guardar"}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Emails de contacto */}
            {emailsIniciales.length > 0 && (
              <div className="mb-4">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                  Email{emailsIniciales.length > 1 ? "s" : ""} de contacto
                </p>
                <div className="space-y-1.5">
                  {emailsIniciales.map((e, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-1.5 bg-gray-50 rounded-lg px-3 py-2 font-mono text-[13px] text-gray-700"
                    >
                      {e.email}
                      <CopyButton value={e.email} />
                      {e.aclaracion && (
                        <span className="ml-auto shrink-0 font-sans text-[11px] font-medium text-bordo bg-bordo/5 px-2 py-0.5 rounded-full">
                          {e.aclaracion}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* CUIL ARCA */}
            {cliente.cuil_arca && (
              <div className="mb-4">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                  CUIL ARCA
                </p>
                <div className="flex items-center gap-1.5 bg-gray-50 rounded-lg px-3 py-2 font-mono text-[13px] text-gray-700">
                  {cliente.cuil_arca}
                  <CopyButton value={cliente.cuil_arca} />
                </div>
              </div>
            )}

            {/* Teléfonos (la misma lista en todo el sistema) */}
            {telefonosIniciales.length > 0 && (
              <div className="mb-4">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                  Teléfono{telefonosIniciales.length > 1 ? "s" : ""}
                </p>
                <div className="space-y-1.5">
                  {telefonosIniciales.map((t, i) => (
                    <div key={i} className="flex items-center gap-1.5 bg-gray-50 rounded-lg px-3 py-2 text-[13px] text-gray-700">
                      {t.telefono}
                      <CopyButton value={t.telefono} />
                      {t.aclaracion && (
                        <span className="ml-auto shrink-0 text-[11px] font-medium text-bordo bg-bordo/5 px-2 py-0.5 rounded-full">{t.aclaracion}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Claves de acceso */}
            {claves.length > 0 ? (
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">
                  Claves de acceso
                </p>
                <div className="space-y-2">
                  {claves.map((clave, i) => (
                    <div key={i} className="bg-gray-50 rounded-lg px-3 py-2.5 text-[12px]">
                      <p className="font-semibold text-gray-600 mb-1.5">{clave.sistema}</p>
                      <div className="space-y-1">
                        {clave.identificador && (
                          <div className="flex items-center justify-between">
                            <span className="text-gray-400 text-[11px]">Identificador</span>
                            <div className="flex items-center font-mono text-gray-700">
                              <span className="select-all break-all">{clave.identificador}</span>
                              <CopyButton value={clave.identificador} />
                            </div>
                          </div>
                        )}
                        {clave.usuario && (
                          <div className="flex items-center justify-between">
                            <span className="text-gray-400 text-[11px]">Usuario</span>
                            <div className="flex items-center font-mono text-gray-700">
                              <span className="select-all break-all">{clave.usuario}</span>
                              <CopyButton value={clave.usuario} />
                            </div>
                          </div>
                        )}
                        {clave.contrasena && (
                          <div className="flex items-center justify-between">
                            <span className="text-gray-400 text-[11px]">
                              {clave.sistema.trim().toLowerCase() === "la estrella" ? "Clave" : "Contraseña"}
                            </span>
                            <div className="flex items-center font-mono text-gray-700">
                              <span className="select-all break-all">{clave.contrasena}</span>
                              <CopyButton value={clave.contrasena} />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-[12px] text-gray-400 text-center py-4">
                Sin claves de acceso registradas.
              </p>
            )}

            {/* Observaciones */}
            {cliente.observaciones && (
              <div className="mt-4">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                  Observaciones
                </p>
                <p className="bg-gray-50 rounded-lg px-3 py-2 text-[13px] text-gray-700 whitespace-pre-wrap">
                  {cliente.observaciones}
                </p>
              </div>
            )}

            <div className="mt-4">
              <FalSeccion clienteId={cliente.id} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ObservacionModal({
  nombre,
  periodoLabel,
  campo,
  placeholder,
  value,
  onChange,
  onClose,
  puedeEditar,
  tema = "bordo",
}: {
  nombre: string;
  periodoLabel: string;
  campo: string;
  placeholder: string;
  value: string;
  onChange: (valor: string) => void;
  onClose: () => void;
  puedeEditar: boolean;
  tema?: "bordo" | "amber";
}) {
  const backdrop = useBackdropClose(onClose);
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm"
      {...backdrop}
    >
      <div
        className="bg-white rounded-xl shadow-xl border border-gray-100 w-full max-w-lg mx-4 p-5 max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3 shrink-0">
          <div>
            <p className="text-[13px] font-semibold text-gray-800">{nombre}</p>
            <p className="text-[10px] text-gray-400 mt-0.5">{periodoLabel} · {campo}</p>
          </div>
          <button onClick={onClose} className="text-gray-300 hover:text-gray-500 transition-colors">
            <X size={16} />
          </button>
        </div>
        <textarea
          autoFocus
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={!puedeEditar}
          className={clsx(
            "w-full flex-1 min-h-[240px] text-[13px] border rounded-lg px-3 py-2.5 outline-none resize-none disabled:opacity-60 disabled:cursor-not-allowed",
            tema === "amber"
              ? "text-amber-800 border-amber-200 focus:border-amber-400 focus:ring-1 focus:ring-amber-400 bg-amber-50/30"
              : "text-gray-700 border-gray-200 focus:border-bordo focus:ring-1 focus:ring-bordo"
          )}
        />
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function SeguimientoClient({
  clientes,
  tareas: initialTareas,
  periodo: initialPeriodo,
  liquidadoras,
  isAdmin,
  puedeEditar,
  recordatoriosPrevios: initialRecordatoriosPrevios,
  fal,
  vista = null,
}: Props) {
  const router = useRouter();

  // Period state — managed client-side to avoid URL params (which make the route dynamic)
  const [currentPeriodo, setCurrentPeriodo] = useState<Periodo | null>(initialPeriodo);
  const [currentTareas, setCurrentTareas] = useState<Tarea[]>(initialTareas);
  const [isPending, startTransition] = useTransition();
  const { avisar, aviso } = useAvisoErrorGuardado();

  // Optimistic overrides for instant checkbox feedback
  const [overrides, setOverrides] = useState<Map<string, Partial<TareaState>>>(new Map());

  // Admin filter
  const [filtroLiq, setFiltroLiq] = useState<string>("todas");

  // Búsqueda por nombre
  const [searchQuery, setSearchQuery] = useState("");

  // Grupo de terminación de CUIT (índice en GRUPOS_CUIT); null = todos
  const [filtroCuit, setFiltroCuit] = useState<number | null>(null);

  // Modal de claves
  const [clienteClaves, setClienteClaves] = useState<ClienteConLiq | null>(null);

  // Modal de dar de baja el servicio Sueldos de un cliente puntual (Fase 3)
  const [bajandoServicio, setBajandoServicio] = useState<ClienteConLiq | null>(null);

  // Modal de observaciones expandidas (para leer/editar notas largas cómodo)
  const [obsExpandida, setObsExpandida] = useState<{ clienteId: string; nombre: string } | null>(null);

  // Modal de "Nota → Sig. mes" expandida (mismo criterio que Observaciones)
  const [recExpandida, setRecExpandida] = useState<{ clienteId: string; nombre: string } | null>(null);

  // Recordatorios del período anterior
  const [recordatoriosPrevios, setRecordatoriosPrevios] = useState<Record<string, string>>(
    initialRecordatoriosPrevios
  );

  // Alícuota ART — dato del cliente, no del período, así que se overridea
  // por clienteId solo (no clienteId+período como el resto de estos campos).
  const [alicuotaOverrides, setAlicuotaOverrides] = useState<Record<string, string>>({});

  // Debounce timers
  const debounceTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  // Drive sync
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<SyncDriveResult | null>(null);

  // Orden manual de las filas — por usuario, guardado en localStorage (este
  // navegador nada más). Arranca en null = orden por defecto del server, y
  // se carga en un effect para no romper la hidratación. Se guarda la lista
  // completa de ids ordenados; un cliente que no esté (nuevo) va al final
  // hasta que lo acomoden.
  const ORDEN_KEY = "bos-seguimiento-orden";
  const [ordenIds, setOrdenIds] = useState<string[] | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [handleActivo, setHandleActivo] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(ORDEN_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setOrdenIds(parsed.map(String));
      }
    } catch {
      /* localStorage no disponible: se queda con el orden por defecto */
    }
  }, []);

  function guardarOrden(ids: string[]) {
    setOrdenIds(ids);
    try {
      localStorage.setItem(ORDEN_KEY, JSON.stringify(ids));
    } catch {
      /* ignorar */
    }
  }

  function restablecerOrden() {
    setOrdenIds(null);
    try {
      localStorage.removeItem(ORDEN_KEY);
    } catch {
      /* ignorar */
    }
  }

  async function handleSync() {
    if (!currentPeriodo || isSyncing || !puedeEditar) return;
    setIsSyncing(true);
    setSyncResult(null);
    try {
      const result = await syncDrive(currentPeriodo.id, currentPeriodo.mes, currentPeriodo.anio);
      setSyncResult(result);
      if (!result.error) {
        const newTareas = await fetchTareas(currentPeriodo.id);
        setCurrentTareas(newTareas);
        setOverrides(new Map());
      }
    } finally {
      setIsSyncing(false);
    }
  }

  // Build tareas map from current data
  const tareasMap = useMemo(() => {
    const m = new Map<string, TareaState>();
    for (const t of currentTareas) {
      m.set(t.cliente_id, {
        rec_q1_manual: t.rec_q1_manual,
        rec_q1_drive: t.rec_q1_drive,
        recibos_manual: t.recibos_manual,
        recibos_drive: t.recibos_drive,
        f931_manual: t.f931_manual,
        f931_drive: t.f931_drive,
        bol_sind_manual: t.bol_sind_manual,
        bol_sind_drive: t.bol_sind_drive,
        rub_lsd_manual: t.rub_lsd_manual,
        rub_lsd_drive: t.rub_lsd_drive,
        sac_manual: t.sac_manual,
        sac_drive: t.sac_drive,
        legajos_cantidad: t.legajos_cantidad,
        observaciones: t.observaciones ?? "",
        recordatorio: t.recordatorio ?? "",
        preliquidado: t.preliquidado ?? false,
        preliquidado_fecha: t.preliquidado_fecha ?? null,
        novedades_recibidas: t.novedades_recibidas ?? false,
        novedades_recibidas_fecha: t.novedades_recibidas_fecha ?? null,
      });
    }
    return m;
  }, [currentTareas]);

  function getEffective(clienteId: string): TareaState {
    const server = tareasMap.get(clienteId) ?? DEFAULTS;
    const override = overrides.get(clienteId) ?? {};
    return { ...server, ...override };
  }

  // Rank por id según el orden manual. Si no hay orden guardado, rankMap
  // vale el orden por defecto (índice natural), así ordenar no cambia nada.
  const rankMap = useMemo(() => {
    const existentes = new Set(clientes.map((c) => c.id));
    const base = (ordenIds ?? []).filter((id) => existentes.has(id));
    const enBase = new Set(base);
    const completo = [...base, ...clientes.map((c) => c.id).filter((id) => !enBase.has(id))];
    return new Map(completo.map((id, i): [string, number] => [id, i]));
  }, [clientes, ordenIds]);

  const clientesFiltrados = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return clientes
      .filter((c) => {
        if (filtroLiq !== "todas" && c.liquidadora?.id !== filtroLiq) return false;
        if (q && !c.nombre.toLowerCase().includes(q)) return false;
        if (filtroCuit !== null && !enGrupoCuit(c.terminacion_cuit, filtroCuit)) return false;
        return true;
      })
      .sort((a, b) => (rankMap.get(a.id) ?? 0) - (rankMap.get(b.id) ?? 0));
  }, [clientes, filtroLiq, searchQuery, filtroCuit, rankMap]);

  // Mueve dragId justo antes de targetId en el orden completo y lo persiste.
  function aplicarDrop(targetId: string) {
    if (!dragId || dragId === targetId) return;
    const orden = Array.from(rankMap.entries())
      .sort((a, b) => a[1] - b[1])
      .map(([id]) => id);
    const sinDrag = orden.filter((id) => id !== dragId);
    const idx = sinDrag.indexOf(targetId);
    if (idx === -1) return;
    sinDrag.splice(idx, 0, dragId);
    guardarOrden(sinDrag);
  }

  const tieneQuincenales = useMemo(
    () => clientes.some((c) => c.es_quincenal),
    [clientes]
  );
  const esMesSAC = currentPeriodo
    ? currentPeriodo.mes === 6 || currentPeriodo.mes === 12
    : false;

  // Vencimientos del mes siguiente al período activo
  const vencimientosProximos = useMemo(() => {
    if (!currentPeriodo) return null;
    const mesNext = currentPeriodo.mes === 12 ? 1 : currentPeriodo.mes + 1;
    const anioNext = currentPeriodo.mes === 12 ? currentPeriodo.anio + 1 : currentPeriodo.anio;
    // getVencimientosGrupos recibe el período liquidado (no el mes en que vence):
    // con anioNext, diciembre 2026 se calculaba como diciembre 2027 (ítem 85).
    const grupos = getVencimientosGrupos(currentPeriodo.anio, currentPeriodo.mes);
    const hoy = new Date();
    const proximosDias = grupos
      .map((g) => {
        const diff = Math.ceil((g.fecha.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
        return { label: g.label, fecha: g.fecha, dias: diff };
      })
      .filter((g) => g.dias <= 14 && g.dias >= 0);
    return proximosDias.length > 0 ? { grupos: proximosDias, mesNext, anioNext } : null;
  }, [currentPeriodo]);

  // Días al vencimiento F.931 por empresa (solo cuando está pendiente)
  const semaforoF931 = useMemo(() => {
    if (!currentPeriodo) return new Map<string, number>();
    const hoy = new Date();
    const map = new Map<string, number>();
    for (const c of clientesFiltrados) {
      const fecha = getVencimientoF931(
        c.terminacion_cuit,
        currentPeriodo.anio,
        currentPeriodo.mes
      );
      const dias = Math.ceil((fecha.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
      map.set(c.id, dias);
    }
    return map;
  }, [clientesFiltrados, currentPeriodo]);

  // ── Period navigation (client-side, no URL change) ────────────────────────

  const periodoOptions = useMemo(() => {
    const now = new Date();
    let mes = now.getMonth() + 1;
    let anio = now.getFullYear();
    for (let i = 0; i < 12; i++) {
      if (mes === 1) { mes = 12; anio--; } else mes--;
    }
    const options: { label: string; value: string; mes: number; anio: number }[] = [];
    for (let i = 0; i < 15; i++) {
      options.push({ label: `${MESES_NOMBRES[mes]} ${anio}`, value: `${anio}-${mes}`, mes, anio });
      if (mes === 12) { mes = 1; anio++; } else mes++;
    }
    return options;
  }, []);

  function jumpPeriodo(anio: number, mes: number) {
    if (isPending) return;
    startTransition(async () => {
      const newPeriodo = await fetchPeriodo(anio, mes);
      if (newPeriodo) {
        const [newTareas, newRecordatorios] = await Promise.all([
          fetchTareas(newPeriodo.id),
          fetchRecordatoriosPrevios(newPeriodo.id),
        ]);
        setCurrentPeriodo(newPeriodo);
        setCurrentTareas(newTareas);
        setRecordatoriosPrevios(newRecordatorios);
        setOverrides(new Map());
      }
    });
  }

  function navPeriodo(delta: -1 | 1) {
    if (!currentPeriodo || isPending) return;
    let newMes = currentPeriodo.mes + delta;
    let newAnio = currentPeriodo.anio;
    if (newMes < 1) { newMes = 12; newAnio--; }
    if (newMes > 12) { newMes = 1; newAnio++; }
    jumpPeriodo(newAnio, newMes);
  }

  // Campos de texto/número: si el guardado falla no se borra lo escrito
  // (para poder reintentar), solo se avisa.
  function guardarTexto(accion: () => Promise<unknown>, que: string) {
    guardar(accion).then((error) => {
      if (error) avisar(`No se guardó ${que}: volvé a escribirlo o recargá la página. ${error}`);
    });
  }

  // ── Checkbox toggle (optimistic) ──────────────────────────────────────────

  function handleToggle(clienteId: string, campo: CampoManual) {
    if (!currentPeriodo || !puedeEditar) return;
    const current = getEffective(clienteId);
    const newValue = !current[`${campo}_manual`];

    const aplicar = (valor: boolean) =>
      setOverrides((prev) => {
        const next = new Map(prev);
        const existing = next.get(clienteId) ?? {};
        next.set(clienteId, { ...existing, [`${campo}_manual`]: valor });
        return next;
      });
    aplicar(newValue);

    const periodoId = currentPeriodo.id;
    guardar(() => toggleManual(clienteId, periodoId, campo, newValue)).then((error) => {
      if (!error) return;
      aplicar(!newValue);
      avisar(`No se guardó el cambio, se deshizo en pantalla. ${error}`);
    });
  }

  // Ítem 97: a diferencia de handleToggle, acá SÍ hay una fecha propia que
  // mostrar al toque (el servidor la vuelve a calcular igual, esto es solo
  // para no esperar la respuesta antes de pintar la fecha en la celda).
  function handleTogglePreliquidado(clienteId: string, campo: "preliquidado" | "novedades_recibidas") {
    if (!currentPeriodo || !puedeEditar) return;
    const current = getEffective(clienteId);
    const newValue = !current[campo];
    const fechaCampo = campo === "preliquidado" ? "preliquidado_fecha" : "novedades_recibidas_fecha";

    const fechaAnterior = current[fechaCampo] ?? null;
    const aplicar = (valor: boolean, fecha: string | null) =>
      setOverrides((prev) => {
        const next = new Map(prev);
        const existing = next.get(clienteId) ?? {};
        next.set(clienteId, { ...existing, [campo]: valor, [fechaCampo]: fecha });
        return next;
      });
    aplicar(newValue, newValue ? new Date().toISOString() : null);

    const periodoId = currentPeriodo.id;
    guardar(() => toggleSeguimientoExtra(clienteId, periodoId, campo, newValue)).then((error) => {
      if (!error) return;
      aplicar(!newValue, fechaAnterior);
      avisar(`No se guardó el cambio, se deshizo en pantalla. ${error}`);
    });
  }

  // ── Legajos (debounced) ───────────────────────────────────────────────────

  function handleLegajos(clienteId: string, valor: string) {
    if (!currentPeriodo || !puedeEditar) return;
    const num = Math.max(0, parseInt(valor) || 0);
    setOverrides((prev) => {
      const next = new Map(prev);
      const existing = next.get(clienteId) ?? {};
      next.set(clienteId, { ...existing, legajos_cantidad: num });
      return next;
    });
    const key = `${clienteId}-legajos`;
    clearTimeout(debounceTimers.current.get(key));
    debounceTimers.current.set(
      key,
      setTimeout(() => guardarTexto(() => updateLegajos(clienteId, currentPeriodo.id, num), "la cantidad de legajos"), 700)
    );
  }

  // ── Observaciones (debounced) ─────────────────────────────────────────────

  function handleObservaciones(clienteId: string, valor: string) {
    if (!currentPeriodo) return;
    setOverrides((prev) => {
      const next = new Map(prev);
      const existing = next.get(clienteId) ?? {};
      next.set(clienteId, { ...existing, observaciones: valor });
      return next;
    });
    const key = `${clienteId}-obs`;
    clearTimeout(debounceTimers.current.get(key));
    debounceTimers.current.set(
      key,
      setTimeout(
        () => guardarTexto(() => updateObservaciones(clienteId, currentPeriodo.id, valor), "la observación"),
        700
      )
    );
  }

  // ── Alícuota ART (debounced) ──────────────────────────────────────────────
  // No usa `overrides`/`getEffective` como el resto: es un dato del cliente,
  // no del período, entonces el override es por clienteId solo.

  function handleAlicuotaArt(clienteId: string, valor: string) {
    if (!puedeEditar) return;
    setAlicuotaOverrides((prev) => ({ ...prev, [clienteId]: valor }));
    const key = `${clienteId}-alicuota`;
    clearTimeout(debounceTimers.current.get(key));
    debounceTimers.current.set(
      key,
      setTimeout(() => guardarTexto(() => updateAlicuotaArt(clienteId, valor), "la alícuota ART"), 700)
    );
  }

  // ── Recordatorio (debounced) ──────────────────────────────────────────────

  function handleRecordatorio(clienteId: string, valor: string) {
    if (!currentPeriodo || !puedeEditar) return;
    setOverrides((prev) => {
      const next = new Map(prev);
      const existing = next.get(clienteId) ?? {};
      next.set(clienteId, { ...existing, recordatorio: valor });
      return next;
    });
    const key = `${clienteId}-rec`;
    clearTimeout(debounceTimers.current.get(key));
    debounceTimers.current.set(
      key,
      setTimeout(
        () => guardarTexto(() => updateRecordatorio(clienteId, currentPeriodo.id, valor), "la nota para el mes siguiente"),
        700
      )
    );
  }

  // ── Progress ──────────────────────────────────────────────────────────────

  const { totalDone } = useMemo(() => {
    let done = 0;
    for (const c of clientesFiltrados) {
      const t = getEffective(c.id);
      const checks = [
        t.recibos_manual || t.recibos_drive,
        t.f931_manual || t.f931_drive,
        c.tiene_sindicato ? t.bol_sind_manual || t.bol_sind_drive : true,
        c.tiene_rubrica_lsd && !!c.jurisdiccion ? t.rub_lsd_manual || t.rub_lsd_drive : true,
        esMesSAC ? t.sac_manual || t.sac_drive : true,
      ];
      if (checks.every(Boolean)) done++;
    }
    return { totalDone: done };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientesFiltrados, overrides, tareasMap, esMesSAC]);

  const totalPending = clientesFiltrados.length - totalDone;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full p-4 md:p-8">
      {aviso}
      {clienteClaves && (
        <ClavesModal
          cliente={clienteClaves}
          puedeEditar={puedeEditar}
          onClose={() => setClienteClaves(null)}
          onSaved={() => {
            setClienteClaves(null);
            router.refresh();
          }}
        />
      )}
      {bajandoServicio && (
        <DarDeBajaServicioModal
          clienteId={bajandoServicio.id}
          clienteNombre={bajandoServicio.nombre}
          servicio="sueldos"
          subtipo="general"
          servicioLabel="Sueldos"
          onClose={() => setBajandoServicio(null)}
          onConfirmado={() => router.refresh()}
        />
      )}
      {obsExpandida && (
        <ObservacionModal
          nombre={obsExpandida.nombre}
          periodoLabel={currentPeriodo?.nombre_mes ?? ""}
          campo="Observaciones"
          placeholder="Agregar nota..."
          value={getEffective(obsExpandida.clienteId).observaciones}
          onChange={(valor) => handleObservaciones(obsExpandida.clienteId, valor)}
          onClose={() => setObsExpandida(null)}
          puedeEditar={puedeEditar}
        />
      )}
      {recExpandida && (
        <ObservacionModal
          nombre={recExpandida.nombre}
          periodoLabel={currentPeriodo?.nombre_mes ?? ""}
          campo="Nota → Sig. mes"
          placeholder="Recordar el mes que viene..."
          value={getEffective(recExpandida.clienteId).recordatorio}
          onChange={(valor) => handleRecordatorio(recExpandida.clienteId, valor)}
          onClose={() => setRecExpandida(null)}
          puedeEditar={puedeEditar}
          tema="amber"
        />
      )}
      {/* Header */}
      <div className="shrink-0 flex flex-col gap-3 md:flex-row md:items-start md:justify-between mb-6">
        <div>
          <p className="text-xs text-gray-400 font-medium uppercase tracking-widest mb-1">
            Sueldos · Liquidaciones mensuales
          </p>
          <h1 className="text-[22px] font-semibold text-gray-900 tracking-tight flex items-center gap-3">
            Seguimiento
            {isAdmin && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-bordo/10 text-bordo px-2 py-0.5 rounded-full">
                <ShieldCheck size={11} />
                Vista admin
              </span>
            )}
            {!puedeEditar && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">
                Modo consulta — solo lectura
              </span>
            )}
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            {clientesFiltrados.length} clientes ·{" "}
            <span className="text-success font-medium">{totalDone} completas</span>
            {totalPending > 0 && (
              <>
                {" "}·{" "}
                <span className="text-warning font-medium">
                  {totalPending} pendientes
                </span>
              </>
            )}
          </p>
        </div>

        {/* Right side: sync + period nav */}
        <div className="flex items-center gap-2 flex-wrap">
          {vista && (
            <div className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5 text-xs font-medium">
              {([["mios", "Mis clientes", "/seguimiento"], ["todos", "Todos", "/seguimiento?ver=todos"]] as const).map(([k, label, href]) => (
                <a
                  key={k}
                  href={href}
                  className={clsx("px-2.5 py-1 rounded-md transition-colors", vista === k ? "bg-bordo text-white" : "text-gray-500 hover:text-gray-800")}
                >
                  {label}
                </a>
              ))}
            </div>
          )}
          {/* Ítem 147: Excel del checklist completo del período (recibos,
              F.931, etc.), distinto de "Exportar nómina" (facturación). */}
          {isAdmin && (
            <DescargarExcelButton
              href="/api/exportar/sueldos/seguimiento"
              title="Descargar este seguimiento (checklist del período) a Excel"
            />
          )}

          {/* Exportar nómina — para facturación, no necesita permiso de edición */}
          {currentPeriodo && (
            <a
              href={`/api/exportar/nomina-sueldos?periodo_id=${currentPeriodo.id}`}
              title="Exportar nómina por cliente a Excel"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-200 text-[12px] font-medium text-gray-600 hover:bg-gray-50 hover:border-gray-300 transition-colors"
            >
              <Download size={14} />
              <span className="hidden md:inline">Exportar nómina</span>
            </a>
          )}

          {/* Sincronizar Drive */}
          {puedeEditar && (
          <button
            onClick={handleSync}
            disabled={isSyncing || isPending || !currentPeriodo}
            title="Sincronizar Drive"
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-200 text-[12px] font-medium text-gray-600 hover:bg-gray-50 hover:border-gray-300 disabled:opacity-40 transition-colors"
          >
            {isSyncing ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <RefreshCw size={14} />
            )}
            <span className="hidden md:inline">{isSyncing ? "Sincronizando…" : "Sincronizar Drive"}</span>
          </button>
          )}

          {/* Period navigation */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => navPeriodo(-1)}
              disabled={isPending}
              className="w-9 h-9 rounded-lg border border-gray-200 flex items-center justify-center hover:bg-gray-50 disabled:opacity-40 transition-colors text-gray-400 hover:text-gray-700"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="relative">
              {isPending && (
                <Loader2 size={12} className="animate-spin text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
              )}
              <select
                value={currentPeriodo ? `${currentPeriodo.anio}-${currentPeriodo.mes}` : ""}
                onChange={(e) => {
                  const [anio, mes] = e.target.value.split("-").map(Number);
                  jumpPeriodo(anio, mes);
                }}
                disabled={isPending}
                className={clsx(
                  "py-2 rounded-lg border border-gray-200 bg-white text-[13px] font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-bordo focus:border-bordo disabled:opacity-40 cursor-pointer min-w-[145px]",
                  isPending ? "pl-8 pr-3" : "px-4"
                )}
              >
                {periodoOptions.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <button
              onClick={() => navPeriodo(1)}
              disabled={isPending}
              className="w-9 h-9 rounded-lg border border-gray-200 flex items-center justify-center hover:bg-gray-50 disabled:opacity-40 transition-colors text-gray-400 hover:text-gray-700"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      <FalCartel
        clientes={clientes}
        filas={fal.filas}
        fechaCorte={fal.fechaCorte}
        periodo={currentPeriodo}
        puedeEditar={puedeEditar}
        liquidadoras={liquidadoras}
      />

      {/* Sync result banner */}
      {syncResult && (
        <div
          className={clsx(
            "shrink-0 mb-4 flex items-center gap-2 px-4 py-2.5 rounded-lg text-[12px] font-medium border",
            syncResult.error
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-green-50 border-green-200 text-green-700"
          )}
        >
          {syncResult.error ? (
            <>
              <XCircle size={14} />
              Error: {syncResult.error}
            </>
          ) : (
            <>
              <CheckCircle2 size={14} />
              Drive sincronizado — {syncResult.archivosDetectados} archivos en{" "}
              {syncResult.clientesConArchivos} clientes
              {Object.keys(syncResult.errorCodes).length > 0 && (
                <span className="ml-2 text-green-500 font-normal">
                  ({Object.entries(syncResult.errorCodes)
                    .map(([k, v]) => `${v} ${k}`)
                    .join(", ")})
                </span>
              )}
            </>
          )}
          <button
            onClick={() => setSyncResult(null)}
            className="ml-auto text-current opacity-50 hover:opacity-100"
          >
            ×
          </button>
        </div>
      )}

      {/* Alerta vencimientos próximos */}
      {vencimientosProximos && (
        <div className="shrink-0 mb-4 flex items-start gap-2.5 px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 text-[12px] text-amber-800">
          <Bell size={14} className="mt-0.5 shrink-0 text-amber-500" />
          <div>
            <span className="font-semibold">Próximos vencimientos F.931 — </span>
            {vencimientosProximos.grupos.map((g, i) => (
              <span key={i}>
                {i > 0 && " · "}
                <span className="font-medium">CUITs {g.label}</span>{" "}
                {g.fecha.toLocaleDateString("es-AR", { day: "numeric", month: "short" })}
                <span className="text-amber-600"> ({g.dias === 0 ? "hoy" : `en ${g.dias}d`})</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Admin filter by liquidadora */}
      {liquidadoras.length > 0 && (
        <div className="shrink-0 flex items-center gap-2 mb-5 flex-wrap">
          <span className="text-[11px] text-gray-400 font-medium uppercase tracking-wide mr-1">
            Ver:
          </span>
          <button
            onClick={() => setFiltroLiq("todas")}
            className={clsx(
              "px-3 py-1 rounded-full text-[12px] font-medium border transition-all",
              filtroLiq === "todas"
                ? "bg-bordo text-white border-bordo"
                : "bg-white text-gray-500 border-gray-200 hover:border-gray-300 hover:text-gray-700"
            )}
          >
            Todas ({clientes.length})
          </button>
          {liquidadoras.map((liq) => {
            const count = clientes.filter(
              (c) => c.liquidadora?.id === liq.id
            ).length;
            return (
              <button
                key={liq.id}
                onClick={() => setFiltroLiq(liq.id)}
                className={clsx(
                  "px-3 py-1 rounded-full text-[12px] font-medium border transition-all",
                  filtroLiq === liq.id
                    ? "bg-bordo text-white border-bordo"
                    : "bg-white text-gray-500 border-gray-200 hover:border-gray-300 hover:text-gray-700"
                )}
              >
                {liq.nombre} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Búsqueda por empresa + leyenda, en la misma línea para no restarle
          alto a la tabla de abajo. */}
      <div className="shrink-0 flex flex-wrap items-center gap-4 mb-4">
        <div className="relative max-w-xs w-full sm:w-56">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300 pointer-events-none" />
          <input
            type="text"
            placeholder="Buscar cliente..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-[12px] border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-bordo focus:border-bordo placeholder:text-gray-300 bg-white"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500"
            >
              <X size={12} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-gray-400 font-medium uppercase tracking-wide mr-0.5">CUIT:</span>
          {[null, ...GRUPOS_CUIT.map((_, i) => i)].map((i) => {
            const base = clientes.filter((c) => filtroLiq === "todas" || c.liquidadora?.id === filtroLiq);
            const count = i === null ? base.length : base.filter((c) => enGrupoCuit(c.terminacion_cuit, i)).length;
            return (
              <button
                key={i ?? "todos"}
                onClick={() => setFiltroCuit(i)}
                className={clsx(
                  "px-2.5 py-1 rounded-full text-[12px] font-medium border transition-all",
                  filtroCuit === i
                    ? "bg-bordo text-white border-bordo"
                    : "bg-white text-gray-500 border-gray-200 hover:border-gray-300 hover:text-gray-700"
                )}
              >
                {i === null ? "Todos" : `${GRUPOS_CUIT[i].min}–${GRUPOS_CUIT[i].max}`} ({count})
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 text-[11px] text-gray-400">
          <div className="flex items-center gap-1.5">
            <div className="w-5 h-5 rounded-md border-2 border-dashed border-gray-200" />
            Pendiente
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-5 h-5 rounded-md border-2 bg-amber-50 border-amber-300 flex items-center justify-center">
              <AlertTriangle size={10} className="text-amber-500" />
            </div>
            Marcado (Drive no confirmó)
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-5 h-5 rounded-md border-2 bg-blue-50 border-blue-300 flex items-center justify-center">
              <Cloud size={10} className="text-blue-400" />
            </div>
            Drive detectó
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-5 h-5 rounded-md border-2 bg-green-50 border-green-400 flex items-center justify-center">
              <Check size={10} strokeWidth={3} className="text-success" />
            </div>
            Confirmado
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-5 h-5 rounded-md border-2 bg-violet-50 border-violet-300 flex items-center justify-center">
              <Check size={10} strokeWidth={3} className="text-violet-600" />
            </div>
            Preliq. / Novedades recibidas
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-[320px]">
      {/* No period */}
      {!currentPeriodo && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm py-16 text-center text-gray-400 text-sm">
          No se encontró el período.
        </div>
      )}

      {/* No clients */}
      {currentPeriodo && clientesFiltrados.length === 0 && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm py-16 text-center">
          <Building2 size={32} className="text-gray-200 mx-auto mb-3" />
          <p className="text-sm text-gray-400">No hay clientes para mostrar.</p>
        </div>
      )}

      {/* Mobile cards */}
      {currentPeriodo && clientesFiltrados.length > 0 && (
        <div className={clsx("md:hidden space-y-2 transition-opacity", isPending && "opacity-60")}>
          {clientesFiltrados.map((cliente) => {
            const t = getEffective(cliente.id);
            const checks = [
              t.recibos_manual || t.recibos_drive,
              t.f931_manual || t.f931_drive,
              cliente.tiene_sindicato ? t.bol_sind_manual || t.bol_sind_drive : true,
              cliente.tiene_rubrica_lsd && !!cliente.jurisdiccion ? t.rub_lsd_manual || t.rub_lsd_drive : true,
              esMesSAC ? t.sac_manual || t.sac_drive : true,
            ];
            const isComplete = checks.every(Boolean);
            const dias = semaforoF931.get(cliente.id) ?? 99;

            const campos: { key: CampoManual; label: string; aplica: boolean; manual: boolean; drive: boolean }[] = [
              ...(cliente.es_quincenal ? [{ key: "rec_q1" as CampoManual, label: "Q1", aplica: true, manual: t.rec_q1_manual, drive: t.rec_q1_drive }] : []),
              { key: "recibos", label: "Rec", aplica: true, manual: t.recibos_manual, drive: t.recibos_drive },
              { key: "f931", label: "F931", aplica: true, manual: t.f931_manual, drive: t.f931_drive },
              { key: "bol_sind", label: "Sind", aplica: cliente.tiene_sindicato, manual: t.bol_sind_manual, drive: t.bol_sind_drive },
              { key: "rub_lsd", label: "LSD", aplica: cliente.tiene_rubrica_lsd && !!cliente.jurisdiccion, manual: t.rub_lsd_manual, drive: t.rub_lsd_drive },
              ...(esMesSAC ? [{ key: "sac" as CampoManual, label: "SAC", aplica: true, manual: t.sac_manual, drive: t.sac_drive }] : []),
            ];

            return (
              <div
                key={cliente.id}
                className={clsx(
                  "bg-white rounded-xl border shadow-sm px-4 py-3",
                  isComplete ? "border-green-100" : "border-gray-100"
                )}
              >
                {/* Top row: name + status */}
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-semibold text-gray-800 truncate" title={cliente.nombre}>{cliente.nombre}</p>
                    <p className="text-[11px] text-gray-400 mt-0.5">{cliente.liquidadora?.nombre ?? "—"}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isComplete ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-success bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
                        <Check size={10} strokeWidth={3} /> Lista
                      </span>
                    ) : (
                      !t.f931_drive && !t.f931_manual && dias <= 7 && dias >= 0 && (
                        <span className={clsx(
                          "text-[11px] font-semibold px-2 py-0.5 rounded-full border",
                          dias === 0 ? "bg-red-100 text-red-700 border-red-300 animate-pulse"
                            : dias < 3 ? "bg-red-100 text-red-700 border-red-300"
                            : "bg-amber-100 text-amber-700 border-amber-200"
                        )}>
                          {dias === 0 ? "¡HOY!" : `F931 ${dias}d`}
                        </span>
                      )
                    )}
                    <button
                      type="button"
                      onClick={() => setClienteClaves(cliente)}
                      className={clsx(
                        "transition-colors",
                        cliente.tiene_sensibles
                          ? "text-gray-400 hover:text-bordo"
                          : "text-gray-200"
                      )}
                    >
                      <KeyRound size={15} />
                    </button>
                  </div>
                </div>

                {/* Recordatorio previo */}
                {recordatoriosPrevios[cliente.id] && (
                  <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1 mb-2 truncate">
                    ↩ {recordatoriosPrevios[cliente.id]}
                  </p>
                )}

                {/* Checkboxes row */}
                <div className="flex items-center gap-2 flex-wrap">
                  {/* Preliquidado / Novedades recibidas (ítem 97) */}
                  {([
                    { key: "preliquidado" as const, label: "Preliq", marcado: t.preliquidado },
                    { key: "novedades_recibidas" as const, label: "Noved", marcado: t.novedades_recibidas },
                  ]).map(({ key, label, marcado }) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleTogglePreliquidado(cliente.id, key)}
                      disabled={!puedeEditar}
                      className={clsx(
                        "flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-lg border-2 transition-all min-w-[44px]",
                        !puedeEditar && "opacity-50",
                        marcado ? "bg-violet-50 border-violet-300 text-violet-600" : "border-dashed border-gray-300 text-gray-300"
                      )}
                    >
                      <span className="text-[9px] font-semibold uppercase tracking-wide leading-none">{label}</span>
                      <span className="text-[13px] leading-none">
                        {marcado ? <Check size={13} strokeWidth={3} /> : <Square size={13} strokeWidth={2} />}
                      </span>
                    </button>
                  ))}
                  {campos.map(({ key, label, aplica, manual, drive }) =>
                    aplica ? (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleToggle(cliente.id, key)}
                        disabled={!puedeEditar}
                        className={clsx(
                          "flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-lg border-2 transition-all min-w-[44px]",
                          !puedeEditar && "opacity-50",
                          manual && drive ? "bg-green-50 border-green-400 text-success"
                            : manual ? "bg-amber-50 border-amber-300 text-amber-600"
                            : drive ? "bg-blue-50 border-blue-300 text-blue-500"
                            : "border-dashed border-gray-300 text-gray-300"
                        )}
                      >
                        <span className="text-[9px] font-semibold uppercase tracking-wide leading-none">
                          {label}
                        </span>
                        <span className="text-[13px] leading-none">
                          {manual && drive ? <Check size={13} strokeWidth={3} />
                            : manual ? <AlertTriangle size={12} strokeWidth={2.5} />
                            : drive ? <Cloud size={12} strokeWidth={2.5} />
                            : <Square size={13} strokeWidth={2} />}
                        </span>
                      </button>
                    ) : null
                  )}
                </div>
              </div>
            );
          })}

          {/* Mobile footer */}
          <div className="pt-2 pb-4 flex items-center gap-3 px-1">
            <div className="h-1.5 flex-1 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-success rounded-full transition-all duration-300"
                style={{ width: `${clientesFiltrados.length > 0 ? Math.round((totalDone / clientesFiltrados.length) * 100) : 0}%` }}
              />
            </div>
            <span className="text-[12px] font-medium text-gray-500 shrink-0">
              {totalDone}/{clientesFiltrados.length} completas
            </span>
          </div>
        </div>
      )}

      {/* Table — desktop only */}
      {currentPeriodo && clientesFiltrados.length > 0 && (
        <div
          className={clsx(
            "hidden md:flex md:flex-col h-full bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden transition-opacity",
            isPending && "opacity-60"
          )}
        >
          {/* Barra de progreso */}
          <div className="shrink-0 px-6 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50">
            <p className="text-[11px] text-gray-400 flex items-center gap-2">
              <span className="text-black">
                {clientesFiltrados.length} clientes en{" "}
                <span className="font-bold">{currentPeriodo.nombre_mes}</span>
              </span>
              {ordenIds && (
                <button
                  onClick={restablecerOrden}
                  title="Volver al orden por defecto"
                  className="inline-flex items-center gap-1 text-[10px] font-medium text-gray-400 hover:text-bordo border border-gray-200 rounded px-1.5 py-0.5 transition-colors"
                >
                  <RotateCcw size={10} />
                  Orden manual
                </button>
              )}
            </p>
            <div className="flex items-center gap-3">
              <div className="h-1.5 w-36 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-success rounded-full transition-all duration-300"
                  style={{
                    width: `${
                      clientesFiltrados.length > 0
                        ? Math.round(
                            (totalDone / clientesFiltrados.length) * 100
                          )
                        : 0
                    }%`,
                  }}
                />
              </div>
              <span className="text-[11px] font-medium text-gray-500">
                {clientesFiltrados.length > 0
                  ? Math.round((totalDone / clientesFiltrados.length) * 100)
                  : 0}
                % completado
              </span>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-auto [scrollbar-gutter:stable]">
            <table className="w-full" style={{ minWidth: 860 }}>
              <thead className="sticky top-0 z-20 bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="sticky left-0 z-10 bg-gray-50 px-4 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase tracking-wider min-w-[210px]">
                    Cliente
                  </th>
                  <th className="px-3 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase tracking-wider min-w-[110px]">
                    Liquidadora
                  </th>
                  {tieneQuincenales && (
                    <th className="px-2 py-3 text-center text-[11px] font-semibold text-gray-400 uppercase tracking-wider w-[72px]">
                      Rec.Q1
                    </th>
                  )}
                  <th className="px-2 py-3 text-center text-[11px] font-semibold text-violet-400 uppercase tracking-wider w-[60px]" title="Preliquidado – esperando novedades">
                    Preliq.
                  </th>
                  <th className="px-2 py-3 text-center text-[11px] font-semibold text-violet-400 uppercase tracking-wider w-[60px]" title="Novedades recibidas">
                    Noved.
                  </th>
                  {(
                    [
                      { key: "recibos" as CampoManual, label: "Recibos" },
                      { key: "f931" as CampoManual, label: "F.931" },
                      { key: "bol_sind" as CampoManual, label: "Bol.Sind" },
                      { key: "rub_lsd" as CampoManual, label: "Rúb.LSD" },
                    ]
                  ).map(({ key, label }) => (
                    <th
                      key={key}
                      className="px-2 py-3 text-center text-[11px] font-semibold text-gray-400 uppercase tracking-wider w-[72px]"
                    >
                      {label}
                    </th>
                  ))}
                  {esMesSAC && (
                    <th className="px-2 py-3 text-center text-[11px] font-semibold text-gray-400 uppercase tracking-wider w-[72px]">
                      SAC
                    </th>
                  )}
                  <th className="px-3 py-3 text-center text-[11px] font-semibold text-gray-400 uppercase tracking-wider w-[76px]">
                    Legajos
                  </th>
                  <th className="px-3 py-3 text-center text-[11px] font-semibold text-gray-400 uppercase tracking-wider w-[90px]">
                    Alíc. ART
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase tracking-wider min-w-[160px]">
                    Observaciones
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold text-amber-400 uppercase tracking-wider min-w-[230px]">
                    Nota → Sig. mes
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-50">
                {clientesFiltrados.map((cliente) => {
                  const t = getEffective(cliente.id);
                  const checks = [
                    t.recibos_manual || t.recibos_drive,
                    t.f931_manual || t.f931_drive,
                    cliente.tiene_sindicato
                      ? t.bol_sind_manual || t.bol_sind_drive
                      : true,
                    cliente.tiene_rubrica_lsd && !!cliente.jurisdiccion
                      ? t.rub_lsd_manual || t.rub_lsd_drive
                      : true,
                    esMesSAC ? t.sac_manual || t.sac_drive : true,
                  ];
                  const isComplete = checks.every(Boolean);

                  // Estado del F.931 — el mismo que muestra el letrero bajo el
                  // nombre. Se usa también para pintar el fondo de la fila con
                  // el color que le corresponde a ese letrero.
                  const f931Dias =
                    t.f931_drive || t.f931_manual ? 99 : semaforoF931.get(cliente.id) ?? 99;
                  const f931Estado: "presentado" | "sin_confirmar" | "vencido" | "proximo" | null =
                    t.f931_drive
                      ? "presentado"
                      : t.f931_manual
                      ? "sin_confirmar"
                      : f931Dias > 7
                      ? null
                      : f931Dias < 3
                      ? "vencido"
                      : "proximo";
                  const filaTint = clsx(
                    f931Estado === "presentado" && "bg-green-50/40 hover:bg-green-50/60",
                    f931Estado === "sin_confirmar" && "bg-orange-50/50 hover:bg-orange-50/70",
                    f931Estado === "vencido" && "bg-red-50/50 hover:bg-red-50/70",
                    f931Estado === "proximo" && "bg-amber-50/50 hover:bg-amber-50/70",
                    !f931Estado && "hover:bg-gray-50/60"
                  );
                  const celdaTint = clsx(
                    f931Estado === "presentado" && "bg-green-50 group-hover:bg-green-100",
                    f931Estado === "sin_confirmar" && "bg-orange-50 group-hover:bg-orange-100",
                    f931Estado === "vencido" && "bg-red-50 group-hover:bg-red-100",
                    f931Estado === "proximo" && "bg-amber-50 group-hover:bg-amber-100",
                    !f931Estado && "bg-white group-hover:bg-gray-50"
                  );

                  return (
                    <tr
                      key={cliente.id}
                      draggable={handleActivo}
                      onDragStart={() => setDragId(cliente.id)}
                      onDragOver={(e) => {
                        if (!dragId) return;
                        e.preventDefault();
                        if (overId !== cliente.id) setOverId(cliente.id);
                      }}
                      onDrop={() => aplicarDrop(cliente.id)}
                      onDragEnd={() => {
                        setDragId(null);
                        setOverId(null);
                        setHandleActivo(false);
                      }}
                      className={clsx(
                        "group transition-colors",
                        filaTint,
                        dragId === cliente.id && "opacity-40",
                        overId === cliente.id && dragId && dragId !== cliente.id && "border-t-2 border-bordo"
                      )}
                      // Filas fuera de pantalla no se calculan ni se pintan hasta
                      // que están por entrar en vista — con tablas de varios
                      // cientos de clientes, evita el costo de renderizar todo
                      // de una. contain-intrinsic-size le da al navegador una
                      // altura aproximada para que el scroll no salte mientras
                      // tanto (se ajusta sola a la real apenas se pinta).
                      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 52px" }}
                    >
                      {/* Empresa */}
                      <td className={clsx("sticky left-0 z-10 px-4 py-2.5", celdaTint)}>
                        <div className="flex items-center gap-2.5">
                          <span
                            onMouseDown={() => {
                              setHandleActivo(true);
                              // Por si sueltan sin llegar a arrastrar: sin
                              // esto la fila quedaba draggable indefinidamente.
                              window.addEventListener(
                                "mouseup",
                                () => setHandleActivo(false),
                                { once: true }
                              );
                            }}
                            title="Arrastrar para reordenar"
                            className="shrink-0 text-gray-300 hover:text-gray-500 cursor-grab active:cursor-grabbing -ml-1.5"
                          >
                            <GripVertical size={14} />
                          </span>
                          <div
                            className={clsx(
                              "w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0",
                              isComplete
                                ? "bg-green-100 text-success"
                                : "bg-gray-100 text-gray-500"
                            )}
                          >
                            {cliente.nombre.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p
                              className="text-[13px] font-medium text-gray-800 truncate max-w-[150px]"
                              title={cliente.nombre}
                            >
                              {cliente.nombre}
                            </p>
                            <p className="text-[10px] text-gray-400 font-mono">
                              {cliente.cuit}
                            </p>
                            {(() => {
                              // Estado 1: Drive confirmó
                              if (t.f931_drive) {
                                return (
                                  <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold leading-none border bg-green-100 text-green-700 border-green-300">
                                    ✓ Presentado
                                  </span>
                                );
                              }
                              // Estado 2: tildado manual, sin confirmación Drive
                              if (t.f931_manual) {
                                return (
                                  <span
                                    title="Tildado manualmente, Drive no encontró el archivo"
                                    className="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold leading-none border bg-orange-100 text-orange-700 border-orange-300"
                                  >
                                    ⚠ Sin confirmar
                                  </span>
                                );
                              }
                              // Estado 3: semáforo de días (ambos false) —
                              // mismo valor que usa f931Estado para el fondo.
                              const dias = f931Dias;
                              if (dias > 7) return null;
                              const critico = dias === 0;
                              const rojo = dias < 3;
                              return (
                                <span
                                  className={clsx(
                                    "inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold leading-none border",
                                    critico
                                      ? "bg-red-100 text-red-700 border-red-300 animate-pulse"
                                      : rojo
                                      ? "bg-red-100 text-red-700 border-red-300"
                                      : "bg-amber-100 text-amber-700 border-amber-200"
                                  )}
                                >
                                  {critico ? "¡HOY!" : dias < 0 ? "VENCIDO" : `F.931 en ${dias}d`}
                                </span>
                              );
                            })()}
                            {recordatoriosPrevios[cliente.id] && (
                              <p
                                className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5 mt-1 max-w-[150px] truncate"
                                title={`Nota del mes anterior: ${recordatoriosPrevios[cliente.id]}`}
                              >
                                ↩ {recordatoriosPrevios[cliente.id]}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            title="Ver CUIL ARCA y claves"
                            onClick={() => setClienteClaves(cliente)}
                            className={clsx(
                              "shrink-0 transition-colors hover:text-bordo",
                              cliente.tiene_sensibles
                                ? "text-gray-400"
                                : "text-gray-200"
                            )}
                          >
                            <KeyRound size={13} />
                          </button>
                        </div>
                      </td>

                      {/* Liquidadora */}
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="text-[12px] text-gray-500 truncate max-w-[90px]">
                            {cliente.liquidadora?.nombre ?? "—"}
                          </span>
                          {isAdmin && (
                            <button
                              onClick={() => setBajandoServicio(cliente)}
                              title="Dar de baja el servicio Sueldos"
                              className="text-gray-300 hover:text-danger transition-colors shrink-0"
                            >
                              <UserMinus size={12} />
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Rec Q1 */}
                      {tieneQuincenales && (
                        <td className="px-2 py-2.5 text-center">
                          {cliente.es_quincenal ? (
                            <CheckboxCell
                              manual={t.rec_q1_manual}
                              drive={t.rec_q1_drive}
                              onToggle={() => handleToggle(cliente.id, "rec_q1")}
                              disabled={!puedeEditar}
                            />
                          ) : (
                            <DashCell />
                          )}
                        </td>
                      )}

                      {/* Preliquidado (ítem 97) */}
                      <td className="px-2 py-2.5 text-center">
                        <FechaMarcaCell
                          marcado={t.preliquidado}
                          fecha={t.preliquidado_fecha}
                          onToggle={() => handleTogglePreliquidado(cliente.id, "preliquidado")}
                          disabled={!puedeEditar}
                          tituloMarcado="Preliquidado, esperando novedades del cliente"
                          tituloVacio="Marcar como preliquidado — esperando novedades"
                        />
                      </td>

                      {/* Novedades recibidas (ítem 97) */}
                      <td className="px-2 py-2.5 text-center">
                        <FechaMarcaCell
                          marcado={t.novedades_recibidas}
                          fecha={t.novedades_recibidas_fecha}
                          onToggle={() => handleTogglePreliquidado(cliente.id, "novedades_recibidas")}
                          disabled={!puedeEditar}
                          tituloMarcado="Novedades recibidas del cliente"
                          tituloVacio="Marcar novedades recibidas"
                        />
                      </td>

                      {/* Recibos */}
                      <td className="px-2 py-2.5 text-center">
                        <CheckboxCell
                          manual={t.recibos_manual}
                          drive={t.recibos_drive}
                          onToggle={() => handleToggle(cliente.id, "recibos")}
                          disabled={!puedeEditar}
                        />
                      </td>

                      {/* F.931 */}
                      <td className="px-2 py-2.5 text-center">
                        <CheckboxCell
                          manual={t.f931_manual}
                          drive={t.f931_drive}
                          onToggle={() => handleToggle(cliente.id, "f931")}
                          disabled={!puedeEditar}
                        />
                      </td>

                      {/* Bol.Sind */}
                      <td className="px-2 py-2.5 text-center">
                        {cliente.tiene_sindicato ? (
                          <CheckboxCell
                            manual={t.bol_sind_manual}
                            drive={t.bol_sind_drive}
                            onToggle={() => handleToggle(cliente.id, "bol_sind")}
                            disabled={!puedeEditar}
                          />
                        ) : (
                          <DashCell />
                        )}
                      </td>

                      {/* Rúb.LSD */}
                      <td className="px-2 py-2.5 text-center">
                        {cliente.tiene_rubrica_lsd && !!cliente.jurisdiccion ? (
                          <CheckboxCell
                            manual={t.rub_lsd_manual}
                            drive={t.rub_lsd_drive}
                            onToggle={() => handleToggle(cliente.id, "rub_lsd")}
                            disabled={!puedeEditar}
                          />
                        ) : (
                          <DashCell />
                        )}
                      </td>

                      {/* SAC */}
                      {esMesSAC && (
                        <td className="px-2 py-2.5 text-center">
                          <CheckboxCell
                            manual={t.sac_manual}
                            drive={t.sac_drive}
                            onToggle={() => handleToggle(cliente.id, "sac")}
                            disabled={!puedeEditar}
                          />
                        </td>
                      )}

                      {/* Legajos */}
                      <td className="px-3 py-2.5 text-center">
                        <input
                          type="number"
                          min={0}
                          value={t.legajos_cantidad || ""}
                          placeholder="0"
                          disabled={!puedeEditar}
                          onChange={(e) =>
                            handleLegajos(cliente.id, e.target.value)
                          }
                          className="w-14 text-center text-[12px] font-medium text-gray-700 border border-gray-200 rounded-md px-1 py-1 focus:outline-none focus:ring-1 focus:ring-bordo focus:border-bordo bg-transparent hover:border-gray-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        />
                      </td>

                      {/* Alícuota ART */}
                      <td className="px-3 py-2.5 text-center">
                        <input
                          type="text"
                          value={alicuotaOverrides[cliente.id] ?? cliente.alicuota_art ?? ""}
                          placeholder="0%"
                          disabled={!puedeEditar}
                          onChange={(e) =>
                            handleAlicuotaArt(cliente.id, e.target.value)
                          }
                          className="w-16 text-center text-[12px] font-medium text-gray-700 border border-gray-200 rounded-md px-1 py-1 focus:outline-none focus:ring-1 focus:ring-bordo focus:border-bordo bg-transparent hover:border-gray-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        />
                      </td>

                      {/* Observaciones */}
                      <td className="px-4 py-2.5">
                        <div className="relative">
                          <input
                            type="text"
                            value={t.observaciones}
                            placeholder="Agregar nota..."
                            disabled={!puedeEditar}
                            onChange={(e) =>
                              handleObservaciones(cliente.id, e.target.value)
                            }
                            className="w-full text-[12px] text-gray-600 border border-transparent rounded-md pl-2 pr-6 py-1 focus:outline-none focus:ring-1 focus:ring-bordo focus:border-bordo focus:bg-white hover:border-gray-200 bg-transparent placeholder:text-gray-300 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                          />
                          <button
                            type="button"
                            onClick={() => setObsExpandida({ clienteId: cliente.id, nombre: cliente.nombre })}
                            title="Ver completo"
                            className="absolute top-1 right-1 text-gray-300 hover:text-bordo transition-colors"
                          >
                            <Maximize2 size={11} />
                          </button>
                        </div>
                      </td>

                      {/* Recordatorio para el mes siguiente */}
                      <td className="px-4 py-2.5">
                        <div className="relative">
                          <input
                            type="text"
                            value={t.recordatorio}
                            placeholder="Recordar el mes que viene..."
                            disabled={!puedeEditar}
                            onChange={(e) =>
                              handleRecordatorio(cliente.id, e.target.value)
                            }
                            className="w-full text-[12px] text-amber-700 border border-transparent rounded-md pl-2 pr-6 py-1 focus:outline-none focus:ring-1 focus:ring-amber-400 focus:border-amber-300 focus:bg-amber-50/50 hover:border-amber-200 bg-transparent placeholder:text-amber-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          />
                          <button
                            type="button"
                            onClick={() => setRecExpandida({ clienteId: cliente.id, nombre: cliente.nombre })}
                            title="Ver completo"
                            className="absolute top-1 right-1 text-amber-300 hover:text-amber-600 transition-colors"
                          >
                            <Maximize2 size={11} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
