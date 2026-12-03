"use client";

import { useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import { Download, Pencil, Plus, Search, X } from "lucide-react";
import clsx from "clsx";
import { EquipoMiembro, TipoContribuyente, VistEmpresa } from "@/types";
import { NuevoClienteModal } from "./NuevoClienteModal";
import { EditarClienteModal } from "./EditarClienteModal";
import { darDeBajaServicio, darDeBajaCliente, reactivarCliente, getFichaCliente } from "./actions";
import { useBackdropClose } from "@/lib/useBackdropClose";
import { hoyAR } from "@/lib/estadoVigente";
import { FichaClienteBoton } from "@/components/FichaClienteBoton";
import { BackupButton } from "@/components/BackupButton";
import { GuardarBackupStorageButton } from "@/components/GuardarBackupStorageButton";

// Rediseño Panel General (handoff sep-2026): Libros queda fuera de esta
// pantalla por decisión del usuario — es otro módulo y se gestiona aparte.
const GRUPOS = [
  { key: "sueldos", label: "Sueldos", cols: [{ key: "sueldos:general", label: "Responsable" }] },
  {
    key: "impuestos",
    label: "Impuestos",
    cols: [
      { key: "impuestos:iva", label: "IVA" },
      { key: "impuestos:iibb", label: "IIBB" },
      { key: "impuestos:seh", label: "Seg. e Hig." },
    ],
  },
  { key: "contable", label: "Contable", cols: [{ key: "contable:general", label: "Responsable" }] },
  { key: "monotributo", label: "Monotributo", cols: [{ key: "monotributo:general", label: "Responsable" }] },
] as const;

const VISTA_FIELD: Record<string, keyof VistEmpresa> = {
  "sueldos:general": "responsable_sueldos",
  "impuestos:iva": "responsable_impuestos_iva",
  "impuestos:iibb": "responsable_impuestos_iibb",
  "impuestos:seh": "responsable_impuestos_seh",
  "contable:general": "responsable_contable",
  "monotributo:general": "responsable_monotributo",
};

// Todas las columnas de responsable, para el filtro "cualquier área" — la
// vista guarda el nombre (no el id) en cada una.
const RESPONSABLE_FIELDS = Object.values(VISTA_FIELD);

const TODAS_LAS_COLUMNAS = new Set<string>(GRUPOS.flatMap((g) => g.cols.map((c) => c.key as string)));

const TIPO_CONTRIB_LABEL: Record<TipoContribuyente, string> = {
  empresa: "Empresa",
  monotributista: "Monotributista",
  inscripto: "Inscripto",
};

const STOPWORDS = new Set(["de", "del", "la", "el", "y", "&", "s.a.", "s.r.l.", "sa", "srl"]);

function sigla(nombre: string) {
  const palabras = nombre
    .toLowerCase()
    .replace(/[.,&]/g, " ")
    .split(/\s+/)
    .filter((t) => t && !STOPWORDS.has(t));
  return ((palabras[0]?.[0] ?? "") + (palabras[1]?.[0] ?? "")).toUpperCase();
}

// Búsqueda insensible a acentos — sin esto "lanus" no encontraba "Textiles
// Lanús". Se normalizan ambos lados con NFD y se sacan los diacríticos.
// Tras NFD, los acentos quedan como marcas combinantes en el rango
// U+0300-U+036F. Se arma con String.fromCharCode (no un literal \u en el
// código fuente) para no correr riesgo de que el rango termine
// guardado/pegado como los caracteres combinantes reales.
const DIACRITICOS = new RegExp("[" + String.fromCharCode(0x300) + "-" + String.fromCharCode(0x36f) + "]", "g");

function normalizar(t: string) {
  // Sin esto, "lanus" no encontraba "Textiles Lanús".
  return t.toLowerCase().normalize("NFD").replace(DIACRITICOS, "");
}

type Confirmando =
  | { tipo: "servicio"; clienteId: string; servicio: string; subtipo: string }
  | { tipo: "cliente"; clienteId: string }
  | { tipo: "reactivar"; clienteId: string };

export function PanelGeneralClient({
  empresas,
  equipo,
  equipoModulos,
  serviciosActivos,
  sueldosSinLiquidadora,
  isAdmin,
  puedeCrearCliente,
  puedeDarAltaBaja,
  miNombre,
}: {
  empresas: VistEmpresa[];
  equipo: EquipoMiembro[];
  equipoModulos: { equipo_id: string; modulo: string }[];
  serviciosActivos: Record<string, string[]>;
  sueldosSinLiquidadora: string[];
  isAdmin: boolean;
  /** Ítem (liquidadores en Panel General): además de admin/administrativo,
   *  cualquiera del área Sueldos puede dar de alta un cliente nuevo — pero
   *  no editar cualquier cliente, eso sigue siendo de isAdmin. */
  puedeCrearCliente: boolean;
  /** Ítem: dar de alta/baja (activo/inactivo) un cliente ya existente lo
   *  puede hacer cualquier rol salvo viewer (solo lectura) — separado de
   *  isAdmin porque no habilita editar el resto de la ficha. */
  puedeDarAltaBaja: boolean;
  miNombre: string | null;
}) {
  const [search, setSearch] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<TipoContribuyente | "">("");
  const [soloSinResponsable, setSoloSinResponsable] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState<"activos" | "inactivos" | "">("activos");
  const [filtroArea, setFiltroArea] = useState("");
  // Un no-admin que ya figura como responsable de al menos un cliente
  // arranca viendo su propia cartera en vez de "Cualquier responsable" — un
  // admin sigue viendo todo por defecto. La vista guarda nombres (no ids)
  // en las columnas de responsable, por eso se compara así.
  const [filtroResponsable, setFiltroResponsable] = useState(() =>
    !isAdmin && miNombre && empresas.some((e) => RESPONSABLE_FIELDS.some((f) => e[f] === miNombre))
      ? miNombre
      : ""
  );
  const [hoverRow, setHoverRow] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState<Confirmando | null>(null);
  // Baja pendiente de la última confirmación en ventana (tras "Confirmar").
  const [bajaFinal, setBajaFinal] = useState<Confirmando | null>(null);
  // Fecha a partir de la cual se considera dado de baja (no el momento del
  // clic) — determina desde cuándo deja de aparecer en Seguimiento. Se
  // reinicia a hoy cada vez que se abre la ventana de confirmación.
  const [fechaBaja, setFechaBaja] = useState(hoyAR);
  const [isPending, startTransition] = useTransition();
  const backdropBaja = useBackdropClose(() => {
    if (!isPending) setBajaFinal(null);
  });
  const [actionError, setActionError] = useState<string | null>(null);

  // Columna "Cliente" fija al scrollear lateralmente: se parte la tabla en
  // dos. La de la izquierda (solo Cliente) vive en su propio contenedor SIN
  // scroll horizontal, así nunca se desplaza de costado — no hay position:
  // sticky (a Chrome le hacía pintar mal restos de columnas ya scrolleadas
  // en esta tabla) ni transform por JS (iba un frame atrás del scroll y
  // "temblaba"). El scroll vertical de las dos mitades se sincroniza abajo.
  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const frozenScrollRef = useRef<HTMLDivElement>(null);
  // Alto de la barra de scroll horizontal de la mitad derecha (0 si no hay).
  // La izquierda no la tiene, así que sin compensar esto la derecha puede
  // scrollear ~15px más y las dos se despegan cerca del final.
  const [scrollbarComp, setScrollbarComp] = useState(0);

  // Sincronizar el scroll vertical entre las dos mitades. Antes se copiaba
  // el scrollTop en el evento "scroll" de cada lado — ese evento a veces
  // llega con un frame de atraso respecto al scroll real (se nota
  // scrolleando seguido: las dos mitades se ven "a destiempo" por una
  // fracción de segundo). Ahora se copia en cada frame de pantalla
  // (requestAnimationFrame) mientras el mouse está scrolleando, así queda
  // pegado al scroll real en vez de esperar a que el evento se despache.
  // ladoActivoRef indica cuál de las dos mitades manda: se marca con
  // onWheel (no con onScroll, que también se dispararía por la propia
  // copia y generaría un ida y vuelta) — la tabla de escritorio es de
  // mouse/trackpad únicamente, en mobile se usan las tarjetas.
  const ladoActivoRef = useRef<"body" | "frozen">("body");
  useLayoutEffect(() => {
    let raf: number;
    function loop() {
      const body = bodyScrollRef.current;
      const frozen = frozenScrollRef.current;
      if (body && frozen) {
        if (ladoActivoRef.current === "frozen") {
          if (body.scrollTop !== frozen.scrollTop) body.scrollTop = frozen.scrollTop;
        } else if (frozen.scrollTop !== body.scrollTop) {
          frozen.scrollTop = body.scrollTop;
        }
      }
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const sinLiqSet = useMemo(() => new Set(sueldosSinLiquidadora), [sueldosSinLiquidadora]);

  // Empresas activas con al menos un servicio activo sin responsable asignado
  // — misma condición que ya pinta "Sin responsable" en cada celda, pero
  // agregada para el filtro de un clic. No se guarda en ningún lado.
  const empresasSinResponsable = useMemo(() => {
    const set = new Set<string>();
    for (const empresa of empresas) {
      if (empresa.estado !== "activo") continue;
      const activos = serviciosActivos[empresa.id] ?? [];
      for (const key of activos) {
        const field = VISTA_FIELD[key];
        if (field && !empresa[field]) {
          set.add(empresa.id);
          break;
        }
      }
    }
    return set;
  }, [empresas, serviciosActivos]);

  // KPIs de cabecera — sobre todas las columnas de servicio. No piden datos
  // nuevos: salen de lo que ya llega por props.
  const kpi = useMemo(() => {
    const activas = empresas.filter((e) => e.estado === "activo");
    let servicios = 0;
    let sinResp = 0;
    for (const e of activas) {
      const activos = serviciosActivos[e.id] ?? [];
      for (const key of activos) {
        if (!TODAS_LAS_COLUMNAS.has(key)) continue;
        servicios++;
        const field = VISTA_FIELD[key];
        if (field && !e[field]) sinResp++;
      }
    }
    return { activas: activas.length, servicios, sinResp };
  }, [empresas, serviciosActivos]);

  const filtradas = useMemo(() => {
    const q = normalizar(search).trim();
    // El CUIT se guarda sin guiones — se le sacan los caracteres no
    // numéricos a lo tipeado para que busque igual con o sin guiones.
    const qCuit = q.replace(/\D/g, "");
    return empresas.filter((e) => {
      if (q && !normalizar(e.nombre).includes(q) && !(qCuit && e.cuit.includes(qCuit))) return false;
      if (filtroTipo && e.tipo_contribuyente !== filtroTipo) return false;
      if (filtroEstado === "activos" && e.estado !== "activo") return false;
      if (filtroEstado === "inactivos" && e.estado === "activo") return false;
      if (soloSinResponsable && !empresasSinResponsable.has(e.id)) return false;
      // "Cualquier área": alcanza con que la persona sea responsable de un
      // solo servicio (ej. solo IVA) para que la empresa aparezca — no hace
      // falta que lo sea en todas.
      if (filtroResponsable && !RESPONSABLE_FIELDS.some((f) => e[f] === filtroResponsable)) return false;
      if (filtroArea) {
        const activos = serviciosActivos[e.id] ?? [];
        if (filtroArea === "__ninguna__") {
          if (activos.some((k) => TODAS_LAS_COLUMNAS.has(k))) return false;
        } else if (!activos.some((k) => k.startsWith(filtroArea + ":"))) {
          return false;
        }
      }
      return true;
    });
  }, [empresas, search, filtroTipo, filtroEstado, soloSinResponsable, empresasSinResponsable, filtroResponsable, filtroArea, serviciosActivos]);

  // Filtrando por un área puntual, solo tiene sentido mostrar su columna de
  // responsable (no las otras 3 áreas sin relación con el filtro elegido).
  const gruposVisibles = useMemo(() => {
    if (filtroArea && filtroArea !== "__ninguna__") return GRUPOS.filter((g) => g.key === filtroArea);
    return GRUPOS;
  }, [filtroArea]);

  const columnasVisibles = gruposVisibles.flatMap((g) => g.cols.map((c) => ({ ...c, grupo: g.key })));
  // El atajo de "una sola columna ocupa las dos filas" (ver <thead> de la
  // derecha) solo es seguro cuando hay al menos un grupo de varias columnas
  // visible que le dé contenido real a la fila 2 — si no, la fila 2 queda
  // sin ninguna celda y colapsa a altura casi nula, desalineando esta tabla
  // con la de Cliente (que siempre reserva el alto de las dos filas).
  const hayGrupoMultiple = gruposVisibles.some((g) => g.cols.length > 1);

  // Contador "sin responsable" sobre lo ya filtrado (búsqueda + tipo + estado
  // + responsable + área) — a diferencia de kpi.sinResp (cabecera, global,
  // cuenta servicios en toda la cartera), este cuenta clientes dentro de la
  // vista actual, y solo mirando las columnas visibles (si hay un área
  // elegida, solo esa).
  const sinRespFiltrado = useMemo(() => {
    let count = 0;
    for (const e of filtradas) {
      if (e.estado !== "activo") continue;
      const activos = serviciosActivos[e.id] ?? [];
      const falta = columnasVisibles.some((c) => activos.includes(c.key) && !e[VISTA_FIELD[c.key]]);
      if (falta) count++;
    }
    return count;
  }, [filtradas, columnasVisibles, serviciosActivos]);

  // Datos por fila que comparten las dos mitades de la tabla (Cliente a la
  // izquierda, el resto a la derecha) — así no se recalculan/desincronizan.
  const filasConEstilo = useMemo(
    () =>
      filtradas.map((empresa, ri) => ({
        empresa,
        activa: empresa.estado === "activo",
        zebra: ri % 2 === 1 ? "bg-paper-alt" : "bg-paper",
      })),
    [filtradas]
  );

  // Las dos mitades tienen que quedar alineadas fila a fila — encabezado Y
  // filas del cuerpo se resuelven ahora con el mismo truco (ver el
  // <thead> izquierdo más abajo): en vez de medir por JS el alto real de
  // un lado y aplicárselo al otro (eso hacía que, nada más entrar a la
  // pantalla, se viera todo chico y estirarse de golpe apenas el efecto
  // corregía la altura — el HTML del servidor se pinta antes de que el JS
  // llegue a medir/corregir), cada fila de la derecha lleva un espaciador
  // invisible con el mismo molde exacto (mismo tamaño de fuente/line-height)
  // que el bloque nombre+CUIT de la izquierda. Al ser el mismo molde de
  // CSS en las dos tablas, el layout nativo de cada una les da la misma
  // altura de fila sin depender de ninguna medición — correcto ya desde
  // el primer pintado, sin flash posible.
  const hayFilas = filtradas.length > 0;
  useLayoutEffect(() => {
    const medir = () => {
      const b = bodyScrollRef.current;
      if (b) setScrollbarComp(b.offsetHeight - b.clientHeight);
    };
    medir();
    const ro = new ResizeObserver(medir);
    if (bodyScrollRef.current) ro.observe(bodyScrollRef.current);
    window.addEventListener("resize", medir);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", medir);
    };
  }, [gruposVisibles.length, hayFilas]);

  function confirmar(c: Confirmando) {
    setActionError(null);
    if (
      confirmando &&
      confirmando.tipo === c.tipo &&
      confirmando.clienteId === c.clienteId &&
      (c.tipo !== "servicio" ||
        (confirmando.tipo === "servicio" &&
          confirmando.servicio === c.servicio &&
          confirmando.subtipo === c.subtipo))
    ) {
      // Segunda pulsación: en vez de ejecutar, pide una última confirmación
      // en una ventana (ver bajaFinal / ejecutarBaja).
      setConfirmando(null);
      setFechaBaja(hoyAR());
      setBajaFinal(c);
    } else {
      setConfirmando(c);
    }
  }

  // La etiqueta Activa/Inactiva es el botón: va directo a la ventana de
  // confirmación. Habilitado para cualquier rol operativo (puedeDarAltaBaja),
  // no solo admin.
  function pedirCambioEstado(clienteId: string, activa: boolean) {
    if (!puedeDarAltaBaja) return;
    setActionError(null);
    setConfirmando(null);
    setFechaBaja(hoyAR());
    setBajaFinal({ tipo: activa ? "cliente" : "reactivar", clienteId });
  }

  function ejecutarBaja() {
    const c = bajaFinal;
    if (!c) return;
    startTransition(async () => {
      const result =
        c.tipo === "servicio"
          ? await darDeBajaServicio(c.clienteId, c.servicio, c.subtipo, fechaBaja)
          : c.tipo === "reactivar"
            ? await reactivarCliente(c.clienteId)
            : await darDeBajaCliente(c.clienteId, fechaBaja);
      if (result?.error) setActionError(result.error);
      setBajaFinal(null);
    });
  }

  // Texto de la ventana de confirmación final.
  const bajaFinalInfo = (() => {
    if (!bajaFinal) return null;
    const nombre = empresas.find((e) => e.id === bajaFinal.clienteId)?.nombre ?? "este cliente";
    if (bajaFinal.tipo === "cliente") {
      return {
        titulo: "¿Dar de baja al cliente?",
        detalle: `Vas a dar de baja a «${nombre}». Va a pasar a Inactiva en todo el sistema.`,
        boton: "Sí, dar de baja el cliente",
      };
    }
    if (bajaFinal.tipo === "reactivar") {
      return {
        titulo: "¿Reactivar al cliente?",
        detalle: `Vas a reactivar a «${nombre}». Va a volver a figurar como Activa en todo el sistema.`,
        boton: "Sí, reactivar el cliente",
      };
    }
    const key = `${bajaFinal.servicio}:${bajaFinal.subtipo}`;
    const grupo = GRUPOS.find((g) => g.cols.some((c) => c.key === key));
    const col = grupo?.cols.find((c) => c.key === key);
    const servicioLabel = grupo
      ? col && col.label !== "Responsable" ? `${grupo.label} — ${col.label}` : grupo.label
      : key;
    return {
      titulo: "¿Dar de baja el servicio?",
      detalle: `Vas a dar de baja el servicio ${servicioLabel} de «${nombre}». El cliente sigue activo con sus otros servicios.`,
      boton: "Sí, dar de baja el servicio",
    };
  })();

  function esConfirmando(c: Confirmando) {
    if (!confirmando || confirmando.tipo !== c.tipo || confirmando.clienteId !== c.clienteId) return false;
    if (c.tipo === "servicio" && confirmando.tipo === "servicio") {
      return confirmando.servicio === c.servicio && confirmando.subtipo === c.subtipo;
    }
    return true;
  }

  function verSinAsignar() {
    setSoloSinResponsable(true);
    setSearch("");
  }

  return (
    <>
      <div className="flex flex-col h-full bg-appbg p-4 md:p-0 md:pl-7 md:pr-7 md:pb-6">
        {/* Encabezado */}
        <div className="flex items-end justify-between gap-6 md:gap-[30px] py-4 md:py-[30px] md:pt-[30px] md:px-0.5 md:pb-5 shrink-0 flex-wrap">
          <div>
            <p className="text-[10.5px] font-semibold tracking-[.2em] uppercase text-ink-faint">
              Cartera del estudio
            </p>
            <h1 className="text-[26px] md:text-[33px] font-semibold tracking-[-.032em] leading-none text-ink mt-2.5">
              Panel General
            </h1>
          </div>

          <div className="flex items-stretch border border-line-input rounded-xl bg-paper overflow-hidden">
            <div className="px-4 md:px-5 py-[11px]">
              <p className="text-xl md:text-[23px] font-semibold tracking-[-.02em] leading-none text-ink tabular-nums">
                {kpi.activas}
              </p>
              <p className="text-[10.5px] font-medium tracking-[.1em] uppercase text-ink-faint mt-[5px]">Activos</p>
            </div>
            <div className="w-px bg-line-soft" />
            <div className="px-4 md:px-5 py-[11px]">
              <p className="text-xl md:text-[23px] font-semibold tracking-[-.02em] leading-none text-ink tabular-nums">
                {kpi.servicios}
              </p>
              <p className="text-[10.5px] font-medium tracking-[.1em] uppercase text-ink-faint mt-[5px]">Servicios</p>
            </div>
            <div className="w-px bg-line-soft" />
            {kpi.sinResp > 0 ? (
              <button
                onClick={verSinAsignar}
                title={`${kpi.sinResp} servicio${kpi.sinResp !== 1 ? "s" : ""} contratado${kpi.sinResp !== 1 ? "s" : ""} sin responsable asignado`}
                className="px-4 md:px-5 py-[11px] bg-alerta-bg text-left hover:brightness-[0.98] transition-[filter]"
              >
                <p className="text-xl md:text-[23px] font-semibold tracking-[-.02em] leading-none text-alerta-fg tabular-nums">
                  {kpi.sinResp}
                </p>
                <p className="text-[10.5px] font-medium tracking-[.1em] uppercase text-alerta-label mt-[5px]">
                  Sin asignar
                </p>
              </button>
            ) : (
              <div className="px-4 md:px-5 py-[11px]">
                <p className="text-xl md:text-[23px] font-semibold tracking-[-.02em] leading-none text-ink tabular-nums">
                  0
                </p>
                <p className="text-[10.5px] font-medium tracking-[.1em] uppercase text-ink-faint mt-[5px]">
                  Sin asignar
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2.5 md:px-0.5 pb-4 shrink-0">
          <div className="relative w-full sm:w-[290px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cliente o CUIT…"
              className="w-full text-[12.5px] text-ink bg-paper border border-line-input rounded-[9px] pl-[34px] pr-3 py-[9px] outline-none transition-[border-color,box-shadow] duration-150 focus:border-bordo focus:ring-[3px] focus:ring-bordo/[0.09] placeholder:text-ink-faint"
            />
          </div>

          <div className="hidden sm:block w-px h-[22px] bg-line-input mx-0.5" />

          <select
            value={filtroResponsable}
            onChange={(e) => setFiltroResponsable(e.target.value)}
            className="text-[12.5px] text-ink border border-line-input rounded-[9px] pl-3 pr-2 py-[9px] bg-paper outline-none focus:border-bordo"
          >
            <option value="">Cualquier responsable</option>
            {equipo.map((m) => (
              <option key={m.id} value={m.nombre}>{m.nombre}</option>
            ))}
          </select>

          <select
            value={filtroTipo}
            onChange={(e) => setFiltroTipo(e.target.value as TipoContribuyente | "")}
            className="text-[12.5px] text-ink border border-line-input rounded-[9px] pl-3 pr-2 py-[9px] bg-paper outline-none focus:border-bordo"
          >
            <option value="">Cualquier tipo</option>
            <option value="empresa">Empresa</option>
            <option value="monotributista">Monotributista</option>
            <option value="inscripto">Inscripto</option>
          </select>

          <select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value as "activos" | "inactivos" | "")}
            className="text-[12.5px] text-ink border border-line-input rounded-[9px] pl-3 pr-2 py-[9px] bg-paper outline-none focus:border-bordo"
          >
            <option value="activos">Activos</option>
            <option value="inactivos">Inactivos</option>
            <option value="">Todos</option>
          </select>

          <select
            value={filtroArea}
            onChange={(e) => setFiltroArea(e.target.value)}
            className="text-[12.5px] text-ink border border-line-input rounded-[9px] pl-3 pr-2 py-[9px] bg-paper outline-none focus:border-bordo"
          >
            <option value="">Cualquier área</option>
            {GRUPOS.map((g) => (
              <option key={g.key} value={g.key}>{g.label}</option>
            ))}
            <option value="__ninguna__">Sin ningún área</option>
          </select>

          {sinRespFiltrado > 0 && (
            <span
              title={
                filtroArea && filtroArea !== "__ninguna__"
                  ? `${sinRespFiltrado} cliente${sinRespFiltrado !== 1 ? "s" : ""} de esta área sin responsable asignado`
                  : `${sinRespFiltrado} cliente${sinRespFiltrado !== 1 ? "s" : ""} sin responsable asignado en esta vista`
              }
              className="inline-flex items-center gap-1.5 bg-alerta-bg text-alerta-fg text-xs font-semibold px-2.5 py-[7px] rounded-full"
            >
              {sinRespFiltrado} sin responsable
            </span>
          )}

          {isAdmin && (
            <a
              href="/api/exportar/clientes"
              title="Exportar todos los clientes a Excel"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-subtle border border-line-input rounded-[9px] px-3 py-[9px] bg-paper hover:bg-paper-hover hover:text-ink transition-colors"
            >
              <Download size={13} />
              Exportar
            </a>
          )}
          {isAdmin && <BackupButton modulo="panel-general" />}
          {isAdmin && <GuardarBackupStorageButton modulo="panel-general" />}

          {soloSinResponsable && (
            <button
              onClick={() => setSoloSinResponsable(false)}
              className="flex items-center gap-1.5 bg-alerta-bg text-alerta-fg text-xs font-semibold px-2.5 py-[7px] rounded-full hover:brightness-[0.98] transition-[filter]"
            >
              Sin asignar
              <X size={12} />
            </button>
          )}

          {puedeCrearCliente && (
            <button
              onClick={() => setCreando(true)}
              className="ml-auto inline-flex items-center gap-2 bg-bordo text-white text-[12.5px] font-semibold px-4 py-2.5 rounded-[9px] hover:bg-bordo-light transition-colors"
            >
              <Plus size={14} />
              Nuevo cliente
            </button>
          )}
        </div>

        {actionError && (
          <div className="mb-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700 shrink-0">
            {actionError}
          </div>
        )}

        {/* Mobile cards — el rediseño es de la tabla de escritorio; en
            celular se mantiene la lista simple existente. */}
        <div className="md:hidden flex-1 min-h-0 overflow-y-auto space-y-2">
          {filtradas.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm px-6 py-16 text-center">
              <p className="text-gray-400 text-sm">
                {search || filtroTipo
                  ? "No hay clientes que coincidan con los filtros"
                  : "No hay clientes cargados aún"}
              </p>
            </div>
          ) : (
            filtradas.map((empresa) => {
              const activos = serviciosActivos[empresa.id] ?? [];
              return (
                <div key={empresa.id} className="bg-white rounded-xl border border-gray-100 shadow-sm px-4 py-3">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <p className="text-[14px] font-semibold text-gray-800 flex items-center gap-1.5">
                        {empresa.nombre}
                        <FichaClienteBoton
                          clienteId={empresa.id}
                          nombre={empresa.nombre}
                          fetchAction={getFichaCliente}
                          puedeEditar={isAdmin}
                          onEditar={() => setEditando(empresa.id)}
                        />
                      </p>
                      <p className="text-[11px] text-gray-400 font-mono mt-0.5">
                        {empresa.cuit.replace(/(\d{2})(\d{8})(\d)/, "$1-$2-$3")}
                      </p>
                      {empresa.emails_contacto && empresa.emails_contacto.length > 0 && (
                        <p
                          className="text-[11px] text-gray-400 truncate"
                          title={empresa.emails_contacto.join("\n")}
                        >
                          {empresa.emails_contacto.join(", ")}
                        </p>
                      )}
                    </div>
                    <div className="shrink-0 flex flex-col items-end gap-1">
                      <button
                        type="button"
                        disabled={!puedeDarAltaBaja}
                        onClick={() => pedirCambioEstado(empresa.id, empresa.estado === "activo")}
                        title={puedeDarAltaBaja ? (empresa.estado === "activo" ? "Dar de baja" : "Reactivar") : undefined}
                        className={clsx(
                          "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium disabled:cursor-default",
                          empresa.estado === "activo" ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-500"
                        )}
                      >
                        {empresa.estado === "activo" ? "Activa" : "Inactiva"}
                      </button>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-gray-50 text-gray-500">
                        {TIPO_CONTRIB_LABEL[empresa.tipo_contribuyente] ?? empresa.tipo_contribuyente}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    {GRUPOS.flatMap((g) => g.cols.map((c) => ({ ...c, grupoLabel: g.label }))).map(({ key, label, grupoLabel }) => {
                      if (!activos.includes(key)) return null;
                      const field = VISTA_FIELD[key];
                      const nombre = empresa[field] as string | null;
                      const esSueldos = key === "sueldos:general";
                      const warning = esSueldos && sinLiqSet.has(empresa.id);
                      const etiqueta = label === "Responsable" ? grupoLabel : `${grupoLabel} — ${label}`;
                      return (
                        <div key={key} className="flex items-center gap-2 text-[12px] flex-wrap">
                          <span className="text-gray-400 min-w-[120px]">{etiqueta}:</span>
                          {warning ? (
                            <span className="flex items-center gap-1 text-amber-600">Falta asignar en Sueldos</span>
                          ) : nombre ? (
                            <span className="text-gray-700">{nombre}</span>
                          ) : (
                            <span className="text-gray-300">Sin responsable</span>
                          )}
                          {esSueldos && empresa.fecha_inicio_liquidacion && (
                            <span className="text-gray-300 text-[11px]">
                              (desde {new Date(empresa.fecha_inicio_liquidacion).toLocaleDateString("es-AR", { timeZone: "UTC" })})
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-3 mt-2 pt-2 border-t border-gray-50">
                      <button
                        onClick={() => setEditando(empresa.id)}
                        className="flex items-center gap-1 text-[12px] text-gray-500 hover:text-bordo transition-colors"
                      >
                        <Pencil size={12} /> Editar
                      </button>
                      <a
                        href={`/api/exportar/clientes?id=${empresa.id}`}
                        className="flex items-center gap-1 text-[12px] text-gray-500 hover:text-bordo transition-colors"
                      >
                        <Download size={12} /> Exportar
                      </a>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Tabla desktop */}
        <div className="hidden md:flex flex-1 min-h-0 bg-paper border border-line-panel rounded-[14px] flex-col overflow-hidden">
          {filtradas.length > 0 && (
            <div className="shrink-0 border-b border-line-soft px-[26px] py-[11px] flex items-center justify-between gap-5 text-[11.5px]">
              <p className="text-ink-subtle">
                <span className="font-semibold text-ink tabular-nums">{filtradas.length}</span> de {empresas.length} clientes
              </p>
              <p className="text-ink-faint">
                Una raya “—” indica servicio no contratado · dar de baja un servicio no da de baja al cliente
              </p>
            </div>
          )}
          {filtradas.length === 0 ? (
            <div className="flex-1 min-h-0 py-[72px] px-6 text-center">
              <p className="font-archivo text-base font-semibold tracking-[-.015em] text-ink">Sin resultados</p>
              <p className="text-[12.5px] text-ink-faint mt-2">
                Probá con otro nombre, CUIT o filtro de estado.
              </p>
            </div>
          ) : (
            /* Tabla partida en dos: la columna "Cliente" vive en su propio
               contenedor a la izquierda SIN scroll horizontal (por eso nunca
               tiembla ni deja asomar contenido), y todo el resto scrollea de
               costado a la derecha. El scroll vertical se sincroniza entre
               las dos mitades por requestAnimationFrame (ver ladoActivoRef
               más arriba). Reemplaza al viejo panel con transform, que iba
               un frame atrás del scroll. */
            <div className="flex-1 min-h-0 flex overflow-hidden">
              {/* ── Mitad izquierda: solo Cliente ── */}
              <div
                ref={frozenScrollRef}
                onWheel={() => { ladoActivoRef.current = "frozen"; }}
                className="shrink-0 overflow-y-auto overflow-x-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {/* border-separate (no collapse): con collapse, Chrome se
                    lleva mal con thead sticky (se le van los bordes / repinta
                    mal). Con border-spacing 0 se ve igual. Mismo criterio que
                    la tabla de Seguimiento, que fija el encabezado sin
                    problemas. */}
                <table className="w-[294px] border-separate border-spacing-0 text-[12.5px] table-fixed">
                  <colgroup>
                    <col className="w-[294px]" />
                  </colgroup>
                  <thead className="sticky top-0 z-20 bg-paper">
                    {/* Fila 1: espaciador invisible, mismo molde exacto que
                        la fila 1 de Impuestos (mismo padding/tipografía,
                        sin texto visible) — así el layout nativo de ESTA
                        tabla (sin JS de por medio) le da al encabezado la
                        misma altura que al de la derecha, correcto ya
                        desde el primer pintado del servidor. Antes se
                        medía la altura de la derecha por JS y se la
                        aplicaba acá — por eso se veía "Cliente" chico un
                        instante y después estirarse de golpe. */}
                    <tr aria-hidden>
                      <th className="bg-paper pt-[18px] pb-1.5 border-r border-r-line-group">
                        <div className="pb-[7px] px-3.5 flex items-center justify-center gap-2.5">
                          <span className="invisible font-archivo text-[11.5px] font-semibold tracking-[.1em] uppercase whitespace-nowrap">
                            Cliente
                          </span>
                        </div>
                      </th>
                    </tr>
                    <tr>
                      <th className="bg-paper align-bottom text-left pl-[26px] pr-4 pb-[9px] pt-[11px] text-[10px] font-semibold tracking-[.14em] uppercase text-ink-faint border-b border-b-line-rule border-r border-r-line-group box-border">
                        Cliente
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filasConEstilo.map(({ empresa, activa, zebra }) => {
                      const filaHover = hoverRow === empresa.id;
                      const rowBg = filaHover ? "bg-paper-hover" : zebra;
                      return (
                        <tr
                          key={empresa.id}
                          onMouseEnter={() => setHoverRow(empresa.id)}
                          onMouseLeave={() => setHoverRow(null)}
                          // Mismo valor que la fila espejo de la tabla de la
                          // derecha (ver más abajo) — así las dos quedan
                          // sincronizadas incluso mientras están "saltadas".
                          style={{ contentVisibility: "auto", containIntrinsicSize: "auto 55px" }}
                        >
                          <td className={clsx("pl-[26px] pr-4 py-[13px] border-b border-b-line-row border-r border-r-line-group align-middle whitespace-nowrap", rowBg)}>
                            <div className="flex items-center gap-[11px]">
                              <span
                                className={clsx(
                                  "w-[29px] h-[29px] rounded-[9px] shrink-0 flex items-center justify-center font-archivo text-[11.5px] font-semibold",
                                  activa ? "bg-bordo-tint2 text-bordo" : "bg-paper-alt text-ink-faint"
                                )}
                              >
                                {sigla(empresa.nombre)}
                              </span>
                              <div className="min-w-0">
                                <p className="text-[13px] font-medium tracking-[-.012em] text-ink truncate" title={empresa.nombre}>
                                  {empresa.nombre}
                                </p>
                                <p className="font-plex text-[10.5px] text-ink-faint mt-[3px]">
                                  {empresa.cuit.replace(/(\d{2})(\d{8})(\d)/, "$1-$2-$3")}
                                </p>
                              </div>
                              <FichaClienteBoton
                                clienteId={empresa.id}
                                nombre={empresa.nombre}
                                fetchAction={getFichaCliente}
                                puedeEditar={isAdmin}
                                onEditar={() => setEditando(empresa.id)}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {/* Iguala el alto scrolleable con el de la derecha, que
                    pierde ~15px por su barra de scroll horizontal. */}
                {scrollbarComp > 0 && <div style={{ height: scrollbarComp }} aria-hidden />}
              </div>

              {/* ── Mitad derecha: todo lo demás (scroll horizontal + vertical) ── */}
              <div
                ref={bodyScrollRef}
                onWheel={() => { ladoActivoRef.current = "body"; }}
                className="flex-1 min-w-0 overflow-auto pr-[26px] [scrollbar-gutter:stable]"
              >
                {/* min-width = suma real de las columnas del colgroup de
                    abajo (170px por columna de servicio + Tipo/Estado/admin).
                    Antes era un número fijo (1010px, calculado para las 6
                    columnas de servicio): al filtrar a un área de una sola
                    columna sobraba ancho y el navegador lo repartía entre las
                    columnas de ancho fijo, desalineando encabezado y celdas. */}
                <table
                  className="w-full border-separate border-spacing-0 text-[12.5px] table-fixed"
                  style={{ minWidth: columnasVisibles.length * 170 + 132 + 116 + (isAdmin ? 190 : 0) }}
                >
                <colgroup>
                  {columnasVisibles.map((c) => (
                    <col key={c.key} className="w-[170px]" />
                  ))}
                  <col className="w-[132px]" />
                  <col className="w-[116px]" />
                  {isAdmin && <col className="w-[190px]" />}
                </colgroup>
                <thead className="sticky top-0 z-20 bg-paper">
                  {/* Fila 1: nombre de módulo. Los de una sola columna
                      (Sueldos/Contable/Monotributo) ocupan directamente las
                      dos filas — no tiene sentido repetir "Responsable"
                      abajo si no hay nada más que distinguir. Impuestos, con
                      3 subcolumnas, sí se abre en dos filas. */}
                  <tr>
                    {gruposVisibles.map((g, gi) => {
                      const unaSola = g.cols.length === 1 && hayGrupoMultiple;
                      if (unaSola) {
                        return (
                          <th
                            key={g.key}
                            rowSpan={2}
                            className={clsx(
                              // border-b-bordo / border-l-line-group (por lado,
                              // no el shorthand): con "border-bordo" +
                              // "border-line-group" juntos, el segundo pisa el
                              // color de TODOS los lados y la raya de abajo
                              // quedaba gris en Contable/Monotributo.
                              "bg-paper align-bottom text-center px-3.5 pb-[9px] pt-[11px] border-b-2 border-b-bordo",
                              gi > 0 && "border-l border-l-line-group"
                            )}
                          >
                            <span className="font-archivo text-[11.5px] font-semibold tracking-[.1em] uppercase text-ink whitespace-nowrap">
                              {g.label}
                            </span>
                          </th>
                        );
                      }
                      return (
                        <th
                          key={g.key}
                          colSpan={g.cols.length}
                          className={clsx("bg-paper pt-[18px] pb-1.5", gi > 0 && "border-l border-line-group")}
                        >
                          {/* Sin línea acá: la raya bordó va abajo de todo,
                              debajo de IVA/IIBB/Seg. e Hig. (ver fila 2),
                              alineada con la de los demás módulos. */}
                          <div className="pb-[7px] px-3.5 flex items-center justify-center gap-2.5">
                            <span className="font-archivo text-[11.5px] font-semibold tracking-[.1em] uppercase text-ink whitespace-nowrap">
                              {g.label}
                            </span>
                          </div>
                        </th>
                      );
                    })}
                    {/* Tipo (de contribuyente) y Estado forman un mismo
                        grupo de "info general del cliente" — la raya
                        divisoria de módulos arranca en Tipo, no se repite
                        entre Tipo y Estado. */}
                    <th
                      rowSpan={2}
                      className="bg-paper align-bottom text-center px-3.5 pb-[9px] pt-[11px] text-[10px] font-semibold tracking-[.14em] uppercase text-ink-faint border-b border-b-line-rule border-l border-l-line-group"
                    >
                      Tipo
                    </th>
                    <th
                      rowSpan={2}
                      className="bg-paper align-bottom text-center px-3.5 pb-[9px] pt-[11px] text-[10px] font-semibold tracking-[.14em] uppercase text-ink-faint border-b border-b-line-rule"
                    >
                      Estado
                    </th>
                    {isAdmin && (
                      <th rowSpan={2} className="bg-paper border-b border-b-line-rule border-l border-l-line-group" />
                    )}
                  </tr>
                  {/* Fila 2: solo subcolumnas de los grupos con más de una
                      (hoy, únicamente Impuestos) — los de una sola columna
                      ya ocuparon su celda en la fila 1 con rowSpan=2. La
                      raya bordó del fondo va acá, al mismo nivel que la de
                      Sueldos/Contable/Monotributo, para que sea una sola
                      línea continua. */}
                  <tr>
                    {gruposVisibles.flatMap((g, gi) =>
                      g.cols.length === 1 && hayGrupoMultiple
                        ? []
                        : g.cols.map((c, i) => (
                            <th
                              key={c.key}
                              className={clsx(
                                "bg-paper text-center px-3.5 pb-[9px] pt-[11px] text-[10px] font-medium tracking-[.1em] uppercase text-ink-faint border-b-2 border-b-bordo",
                                i === 0 && gi > 0 && "border-l border-l-line-group"
                              )}
                            >
                              {c.label}
                            </th>
                          ))
                    )}
                  </tr>
                </thead>

                <tbody>
                  {filasConEstilo.map(({ empresa, activa, zebra }) => {
                    const activos = serviciosActivos[empresa.id] ?? [];
                    const filaHover = hoverRow === empresa.id;
                    const rowBg = filaHover ? "bg-paper-hover" : zebra;

                    return (
                      <tr
                        key={empresa.id}
                        onMouseEnter={() => setHoverRow(empresa.id)}
                        onMouseLeave={() => setHoverRow(null)}
                        // Mismo valor que la fila espejo de la tabla de la
                        // izquierda (columna Cliente) — así las dos quedan
                        // sincronizadas incluso mientras están "saltadas".
                        style={{ contentVisibility: "auto", containIntrinsicSize: "auto 55px" }}
                      >
                        {/* Celdas de servicio */}
                        {columnasVisibles.map((c, ci) => {
                          const [servicio, subtipo] = c.key.split(":");
                          const field = VISTA_FIELD[c.key];
                          const nombre = field ? (empresa[field] as string | null) : null;
                          const tieneServicio = activos.includes(c.key);
                          const esSueldos = c.key === "sueldos:general";
                          const warning = esSueldos && tieneServicio && sinLiqSet.has(empresa.id);
                          // Divisoria entre módulos. La primera columna de
                          // todas (Sueldos) no la lleva: ahí la línea la
                          // dibuja el borde derecho de la mitad "Cliente".
                          const primero = ci > 0 && gruposVisibles.some((g) => g.cols[0]?.key === c.key);
                          const confirmServicio: Confirmando = { tipo: "servicio", clienteId: empresa.id, servicio, subtipo };
                          const pendienteEste = esConfirmando(confirmServicio);

                          return (
                            <td
                              key={c.key}
                              onMouseEnter={() => setHoverRow(empresa.id)}
                              className={clsx(
                                "px-3.5 py-[13px] text-center align-middle border-b border-b-line-row whitespace-nowrap",
                                rowBg,
                                primero && "border-l border-l-line-group"
                              )}
                            >
                              {warning ? (
                                <span className="inline-flex items-center gap-[7px] text-xs font-medium text-alerta-text">
                                  <span className="w-[5px] h-[5px] rounded-full bg-alerta-dot shrink-0" />
                                  Sin asignar
                                </span>
                              ) : tieneServicio ? (
                                <span className="inline-flex items-center gap-2 group/cell">
                                  <span className="text-[12.5px] font-medium text-ink-cell">
                                    {nombre ?? <span className="text-ink-faint">Sin responsable</span>}
                                  </span>
                                  {isAdmin && activa && (
                                    pendienteEste ? (
                                      <span className="inline-flex items-center gap-1">
                                        <button
                                          onClick={() => confirmar(confirmServicio)}
                                          disabled={isPending}
                                          className="text-[10px] font-bold text-white bg-danger rounded-[6px] px-[7px] py-[3px] disabled:opacity-50"
                                        >
                                          Confirmar
                                        </button>
                                        <button
                                          onClick={() => setConfirmando(null)}
                                          className="text-[11px] text-ink-faint px-[3px] py-0.5"
                                        >
                                          ✕
                                        </button>
                                      </span>
                                    ) : (
                                      <button
                                        onClick={() => confirmar(confirmServicio)}
                                        title="Dar de baja este servicio"
                                        className="text-[11px] leading-none text-transparent group-hover/cell:text-dot hover:!text-danger hover:bg-red-50 rounded-[5px] p-[3px] transition-colors"
                                      >
                                        ✕
                                      </button>
                                    )
                                  )}
                                </span>
                              ) : (
                                <span className="inline-block w-3.5 h-px bg-line-dash align-middle" />
                              )}
                            </td>
                          );
                        })}

                        {/* Tipo de contribuyente */}
                        <td className={clsx("px-3.5 py-[13px] text-center border-b border-b-line-row border-l border-l-line-group whitespace-nowrap", rowBg)}>
                          <span className="text-[12.5px] font-medium text-ink-cell">
                            {TIPO_CONTRIB_LABEL[empresa.tipo_contribuyente] ?? empresa.tipo_contribuyente}
                          </span>
                        </td>

                        {/* Estado */}
                        <td className={clsx("px-3.5 py-[13px] text-center border-b border-b-line-row whitespace-nowrap", rowBg)}>
                          {/* Espaciador invisible: mismo molde exacto (tamaño
                              de fuente + line-height) que el bloque
                              nombre+CUIT de la mitad izquierda. inline-block
                              + w-0 + overflow-hidden: no ocupa ancho ni se ve,
                              pero su alto entra en el cálculo de la línea, así
                              esta fila queda tan alta como la de enfrente sin
                              medir nada por JS — ver comentario más arriba. */}
                          <span className="invisible inline-block w-0 overflow-hidden align-middle" aria-hidden>
                            <span className="block text-[13px] font-medium tracking-[-.012em] whitespace-nowrap">X</span>
                            <span className="block font-plex text-[10.5px] mt-[3px] whitespace-nowrap">X</span>
                          </span>
                          <button
                            type="button"
                            disabled={!puedeDarAltaBaja}
                            onClick={() => pedirCambioEstado(empresa.id, activa)}
                            title={puedeDarAltaBaja ? (activa ? "Dar de baja" : "Reactivar") : undefined}
                            className={clsx(
                              "inline-flex items-center gap-[7px] text-[11.5px] font-medium rounded-[7px] px-[7px] py-[3px] -my-[3px] transition-colors disabled:cursor-default",
                              activa ? "text-activo" : "text-ink-subtle",
                              puedeDarAltaBaja && (activa ? "hover:bg-red-50 hover:text-danger" : "hover:bg-paper-hover hover:text-activo")
                            )}
                          >
                            <span className={clsx("w-[5px] h-[5px] rounded-full shrink-0", activa ? "bg-activo-dot" : "bg-dot")} />
                            {activa ? "Activa" : "Inactiva"}
                          </button>
                        </td>

                        {/* Acciones */}
                        {isAdmin && (
                          <td className={clsx("px-3.5 py-[13px] text-center border-b border-b-line-row border-l border-l-line-group whitespace-nowrap group/acciones", rowBg)}>
                            <span className="inline-flex items-center gap-1">
                              <a
                                href={`/api/exportar/clientes?id=${empresa.id}`}
                                title="Exportar este cliente a Excel"
                                className="text-ink-faint hover:!text-bordo transition-colors p-[5px] rounded-[6px]"
                              >
                                <Download size={12} />
                              </a>
                              <button
                                onClick={() => setEditando(empresa.id)}
                                title="Editar"
                                className="text-ink-faint hover:!text-bordo transition-colors p-[5px] rounded-[6px]"
                              >
                                <Pencil size={12} />
                              </button>
                            </span>
                          </td>
                        )}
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

      {bajaFinal && bajaFinalInfo && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[rgba(23,20,26,.46)] p-4"
          {...backdropBaja}
        >
          <div
            className="bg-paper rounded-2xl shadow-[0_30px_70px_rgba(23,20,26,.3)] w-full max-w-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-archivo text-[19px] font-semibold tracking-[-.02em] text-ink">
              {bajaFinalInfo.titulo}
            </h2>
            <p className="text-[13px] text-ink-muted mt-3">{bajaFinalInfo.detalle}</p>
            {bajaFinal.tipo !== "reactivar" && (
              <label className="block mt-4">
                <span className="block text-[12px] font-medium text-ink-muted mb-1">
                  Fecha de baja — a partir de ese día deja de aparecer en Seguimiento
                </span>
                <input
                  type="date"
                  value={fechaBaja}
                  onChange={(e) => setFechaBaja(e.target.value)}
                  className="w-full text-[13px] text-ink border border-line-input rounded-[9px] px-3 py-2 outline-none focus:border-bordo"
                />
              </label>
            )}
            <p className="text-[13px] font-semibold text-danger mt-4">¿Estás seguro?</p>
            <div className="flex justify-end gap-2.5 mt-6">
              <button
                onClick={() => setBajaFinal(null)}
                disabled={isPending}
                className="px-4 py-2.5 text-[12.5px] font-medium text-ink-muted bg-white border border-line-input rounded-[9px] hover:bg-paper-hover transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={ejecutarBaja}
                disabled={isPending}
                className={clsx(
                  "px-[18px] py-2.5 text-[12.5px] font-semibold text-white rounded-[9px] hover:brightness-95 transition-[filter] disabled:opacity-50",
                  bajaFinal.tipo === "reactivar" ? "bg-bordo" : "bg-danger"
                )}
              >
                {isPending ? (bajaFinal.tipo === "reactivar" ? "Reactivando…" : "Dando de baja…") : bajaFinalInfo.boton}
              </button>
            </div>
          </div>
        </div>
      )}

      {creando && (
        <NuevoClienteModal
          equipo={equipo}
          equipoModulos={equipoModulos}
          onClose={() => setCreando(false)}
        />
      )}

      {editando && (
        <EditarClienteModal
          clienteId={editando}
          equipo={equipo}
          equipoModulos={equipoModulos}
          onClose={() => setEditando(null)}
        />
      )}
    </>
  );
}
