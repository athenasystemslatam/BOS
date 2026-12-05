// Ítem 91: única fórmula de vencimientos de Contable — la usan Seguimiento,
// Dashboard, Vencimientos y Productividad. Tres niveles, cada uno pisa al
// anterior: (1) regla general por vencimiento (base + días), con el ajuste
// en días por cliente del ítem 67; (2) prórroga por período de cierre;
// (3) fecha manual del balance, con motivo.
// Sin imports de servidor: también lo usa ContableClient (componente de
// cliente). La carga desde la base está en vencimientosContablesServer.ts.

export const TIPOS_VTO = ["balance", "ganancias", "f899", "f657"] as const;
export type TipoVto = (typeof TIPOS_VTO)[number];
export type BaseVto = "cierre" | TipoVto;

export const LABEL_VTO: Record<BaseVto, string> = {
  cierre: "Cierre",
  balance: "Balance PUB",
  ganancias: "Ganancias",
  f899: "F899",
  f657: "F657",
};

export type ReglaVto = { base: BaseVto; dias: number };
export type ReglasVto = Record<TipoVto, ReglaVto>;

// F.855 existió como vencimiento aparte hasta el 04-dic, cuando Hector
// confirmó que en realidad es el mismo vencimiento que el Balance PUB (no
// uno propio) — se sacó de acá. El casillero "F.855 presentado" (estado real
// de presentación, columna f855_estado de balances) no se tocó: sigue, pero
// ahora se mide contra vtos.balance en vez de un vencimiento propio.
export const REGLAS_DEFAULT: ReglasVto = {
  balance: { base: "cierre", dias: 135 },
  ganancias: { base: "balance", dias: 0 },
  f899: { base: "balance", dias: 25 },
  f657: { base: "balance", dias: 25 },
};

// Un vencimiento solo puede apoyarse en el cierre o en uno anterior en
// TIPOS_VTO — así nunca se arma un ciclo.
export function basesPermitidas(tipo: TipoVto): BaseVto[] {
  return ["cierre", ...TIPOS_VTO.slice(0, TIPOS_VTO.indexOf(tipo))];
}

// "a_confirmar": F.899/F.657 con Calendario ARCA prendido pero sin fecha
// oficial cargada para ese año fiscal. `fecha` conserva la de la regla solo
// para ordenar; las pantallas muestran "A confirmar" en su lugar.
export type OrigenVto = "regla" | "prorroga" | "manual" | "calendario_arca" | "a_confirmar";
export type Vto = { fecha: string; origen: OrigenVto; motivo: string | null };

export function vtoAConfirmar(vto: Vto): boolean {
  return vto.origen === "a_confirmar";
}
export type VtosBalance = Record<TipoVto, Vto>;

// Calendario ARCA (dic-2026): fechas oficiales copiadas a mano de la agenda
// de ARCA (ver NOTES.md), alternativa a la regla general. Por default todo
// sigue en "regla" — nadie lo prende solo.
export type FuenteVto = "regla" | "calendario_arca";
export const TIPOS_CON_CALENDARIO_ARCA: TipoVto[] = ["balance", "ganancias", "f899", "f657"];
export type GrupoCuit = "0-3" | "4-6" | "7-9";

// Último dígito del CUIT → grupo (mismo criterio que F.931, ver GRUPOS_CUIT
// en src/lib/vencimientos.ts).
export function grupoCuit(cuit: string | null | undefined): GrupoCuit | null {
  if (!cuit) return null;
  const digitos = cuit.replace(/\D/g, "");
  if (!digitos) return null;
  const ultimo = Number(digitos.slice(-1));
  if (Number.isNaN(ultimo)) return null;
  if (ultimo <= 3) return "0-3";
  if (ultimo <= 6) return "4-6";
  return "7-9";
}

// Tabla de Ganancias: clave "anio-mes-grupo" (mes/año del cierre) → fecha
// de vencimiento real. Balance se deriva de esta misma fecha (ver abajo),
// no tiene tabla propia.
export type CalendarioGanancias = Map<string, string>;
export function claveCalendarioGanancias(cierre: string, grupo: GrupoCuit): string {
  const [anio, mes] = cierre.slice(0, 10).split("-");
  return `${anio}-${mes}-${grupo}`;
}

// F.899 y F.657 son anuales (no dependen del mes de cierre del cliente,
// confirmado con los datos de Hector, dic-2026): clave "tipo-anioFiscal-grupo".
export type CalendarioAnual = Map<string, string>;
export function claveCalendarioAnual(tipo: TipoVto, anioFiscal: number, grupo: GrupoCuit): string {
  return `${tipo}-${anioFiscal}-${grupo}`;
}

// Balance (Memoria + EECC + Informe de auditoría / Presentación Única de
// Balances) = último día hábil del mes siguiente al de Ganancias, según lo
// explicó Hector (dic-2026) — no es una cantidad fija de días del cierre.
export function ultimoDiaHabilMesSiguiente(fecha: string): string {
  const [y, m] = fecha.slice(0, 10).split("-").map(Number);
  const mesSig = m === 12 ? 1 : m + 1;
  const anioSig = m === 12 ? y + 1 : y;
  const ultimoDia = new Date(Date.UTC(anioSig, mesSig, 0)).getUTCDate();
  const d = new Date(Date.UTC(anioSig, mesSig - 1, ultimoDia));
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export type Prorroga = {
  id: string;
  tipo: TipoVto;
  cierre_desde: string;
  cierre_hasta: string;
  fecha: string;
  motivo: string;
  creado_en: string;
};

export type VtoManual = { fecha: string; motivo: string };
export type ManualesBalance = Partial<Record<TipoVto, VtoManual>>;

type ConfigVto = {
  reglas_vto?: Partial<Record<TipoVto, Partial<ReglaVto>>>;
  balance_dias_vto?: number | null;
  // Nombre histórico (venía de "días extra para F.855"): hoy ajusta F.657
  // nada más — F.855 ya no es un vencimiento propio, ver más arriba.
  f855_dias_vto_extra?: number | null;
};

// Regla general (objetivos_area.config) + ajuste en días del cliente
// (objetivos_excepcion_cliente.config, ítem 67). Si todavía no se guardó
// reglas_vto, se arma desde los dos números viejos (135 / 25).
export function resolverReglas(general: ConfigVto, excepcion?: ConfigVto | null): ReglasVto {
  const reglas: ReglasVto = { ...REGLAS_DEFAULT };
  if (general.reglas_vto) {
    for (const tipo of TIPOS_VTO) {
      const r = general.reglas_vto[tipo];
      if (!r) continue;
      const base = r.base && basesPermitidas(tipo).includes(r.base) ? r.base : reglas[tipo].base;
      const dias = typeof r.dias === "number" ? r.dias : reglas[tipo].dias;
      reglas[tipo] = { base, dias };
    }
  } else {
    if (typeof general.balance_dias_vto === "number") reglas.balance = { ...reglas.balance, dias: general.balance_dias_vto };
    if (typeof general.f855_dias_vto_extra === "number") {
      reglas.f657 = { ...reglas.f657, dias: general.f855_dias_vto_extra };
    }
  }
  if (excepcion) {
    if (typeof excepcion.balance_dias_vto === "number") reglas.balance = { ...reglas.balance, dias: excepcion.balance_dias_vto };
    if (typeof excepcion.f855_dias_vto_extra === "number") {
      reglas.f657 = { ...reglas.f657, dias: excepcion.f855_dias_vto_extra };
    }
  }
  return reglas;
}

// Aritmética en UTC sobre "YYYY-MM-DD": evita que el huso horario corra un día.
export function sumarDias(fecha: string, dias: number): string {
  const [y, m, d] = fecha.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + dias)).toISOString().slice(0, 10);
}

export function calcularVencimientos(
  b: { fecha_cierre: string; anio_fiscal?: number; cuit?: string | null },
  reglas: ReglasVto,
  prorrogas: Prorroga[],
  manuales?: ManualesBalance,
  calendarioArca?: {
    fuentes: Partial<Record<TipoVto, FuenteVto>>;
    ganancias: CalendarioGanancias;
    anual: CalendarioAnual;
  },
): VtosBalance {
  const cierre = b.fecha_cierre.slice(0, 10);
  const vtos = {} as VtosBalance;
  for (const tipo of TIPOS_VTO) {
    const manual = manuales?.[tipo];
    if (manual) {
      vtos[tipo] = { fecha: manual.fecha, origen: "manual", motivo: manual.motivo };
      continue;
    }
    // Si se solapan dos prórrogas para el mismo vencimiento, gana la última cargada.
    const prorroga = prorrogas
      .filter((p) => p.tipo === tipo && p.cierre_desde <= cierre && cierre <= p.cierre_hasta)
      .sort((a, c) => c.creado_en.localeCompare(a.creado_en))[0];
    if (prorroga) {
      vtos[tipo] = { fecha: prorroga.fecha, origen: "prorroga", motivo: prorroga.motivo };
      continue;
    }
    const { base, dias } = reglas[tipo];
    const fechaBase = base === "cierre" ? cierre : vtos[base].fecha;
    vtos[tipo] = { fecha: sumarDias(fechaBase, dias), origen: "regla", motivo: null };
  }

  // Calendario ARCA: solo pisa lo que quedó en "regla" (prórroga y manual
  // siguen ganando siempre) y solo para los tipos que el usuario prendió a
  // propósito en Configuración — por default queda todo como estaba.
  const grupo = calendarioArca ? grupoCuit(b.cuit) : null;
  if (calendarioArca && grupo) {
    const { fuentes, ganancias } = calendarioArca;
    if (fuentes.ganancias === "calendario_arca" && vtos.ganancias.origen === "regla") {
      const real = ganancias.get(claveCalendarioGanancias(cierre, grupo));
      if (real) vtos.ganancias = { fecha: real, origen: "calendario_arca", motivo: null };
    }
    if (fuentes.balance === "calendario_arca" && vtos.balance.origen === "regla") {
      vtos.balance = { fecha: ultimoDiaHabilMesSiguiente(vtos.ganancias.fecha), origen: "calendario_arca", motivo: null };
    }
  }
  // F.899/F.657 son anuales: "cierre + N días" no tiene sentido para ellos,
  // así que sin fecha oficial cargada se muestran "A confirmar" (pedido de
  // Hector, dic-2026) en vez de una fecha calculada.
  if (calendarioArca) {
    for (const tipo of ["f899", "f657"] as const) {
      if (calendarioArca.fuentes[tipo] !== "calendario_arca" || vtos[tipo].origen !== "regla") continue;
      const real = grupo && typeof b.anio_fiscal === "number"
        ? calendarioArca.anual.get(claveCalendarioAnual(tipo, b.anio_fiscal, grupo))
        : undefined;
      vtos[tipo] = real
        ? { fecha: real, origen: "calendario_arca", motivo: null }
        : {
            fecha: vtos[tipo].fecha,
            origen: "a_confirmar",
            motivo: grupo
              ? `Sin fecha oficial cargada en Calendario ARCA para el año fiscal ${b.anio_fiscal ?? "?"}`
              : "El cliente no tiene CUIT cargado",
          };
    }
  }

  return vtos;
}

export function aFecha(fecha: string): Date {
  return new Date(fecha + "T00:00:00");
}

// Texto corto de la regla, para leyendas: "Balance + 25 días".
export function describirRegla(regla: ReglaVto): string {
  const base = regla.base === "cierre" ? "cierre" : `VTO ${LABEL_VTO[regla.base]}`;
  return regla.dias === 0 ? `= ${base}` : `= ${base} + ${regla.dias} días`;
}
