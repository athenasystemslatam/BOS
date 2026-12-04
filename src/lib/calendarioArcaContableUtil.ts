// Calendario ARCA de Contable (ítem 91 bis): parseo puro de texto pegado,
// sin base de datos — lo usa la pantalla de carga (contable/calendario).
// Formato por línea, mismo orden de grupo de CUIT que grupoCuit (0-3, 4-6, 7-9):
//   Ganancias/Balance: "jul/26: 14/12/26, 15/12/26, 16/12/26" (un mes de cierre)
//   F.899 / F.657:      "2026: 11/06/27, 14/06/27, 15/06/27" (un año fiscal)
// También acepta columnas separadas por tab o ";" (como se pega de un Excel),
// y fechas "sueltas" tipo "14, 15, 16/12/26" — el mes/año se completa con la
// primera fecha completa de la misma línea.

import { leerFecha, iso } from "@/lib/calendarioArcaUtil";
import type { GrupoCuit } from "@/lib/vencimientosContables";

export const GRUPOS_CUIT: GrupoCuit[] = ["0-3", "4-6", "7-9"];

const MESES: Record<string, number> = {
  enero: 1, ene: 1, febrero: 2, feb: 2, marzo: 3, mar: 3, abril: 4, abr: 4,
  mayo: 5, may: 5, junio: 6, jun: 6, julio: 7, jul: 7, agosto: 8, ago: 8,
  septiembre: 9, setiembre: 9, sep: 9, set: 9, octubre: 10, oct: 10,
  noviembre: 11, nov: 11, diciembre: 12, dic: 12,
};

function leerMesAnio(txt: string): { mes: number; anio: number } | null {
  const t = txt.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/^cierre\s+/, "");
  const m = t.match(/^([a-z]+|\d{1,2})[\s/-]+(\d{2,4})$/);
  if (!m) return null;
  const mes = MESES[m[1]] ?? (/^\d{1,2}$/.test(m[1]) ? Number(m[1]) : NaN);
  if (!(mes >= 1 && mes <= 12)) return null;
  const anio = m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]);
  return { mes, anio };
}

// Completa fechas "sueltas" (solo el día) con el mes/año de la primera fecha
// completa de la línea — así se puede pegar tal como lo anota Hector.
function expandirFechas(tokens: string[]): (string | null)[] {
  let refM: number | null = null;
  let refY: number | null = null;
  for (const t of tokens) {
    const f = leerFecha(t);
    if (f) { refM = Number(f.slice(5, 7)); refY = Number(f.slice(0, 4)); break; }
  }
  return tokens.map((t) => {
    const full = leerFecha(t);
    if (full) return full;
    const bare = t.trim().match(/^(\d{1,2})$/);
    if (bare && refM && refY) {
      const d = Number(bare[1]);
      const f = new Date(refY, refM - 1, d);
      if (f.getFullYear() === refY && f.getMonth() === refM - 1 && f.getDate() === d) return iso(f);
    }
    return null;
  });
}

function partirColumnas(linea: string): string[] {
  return linea.replace(":", ";").split(/\t|;/).map((c) => c.trim()).filter(Boolean);
}

export interface FilaGananciasPegada {
  cierreAnio: number;
  cierreMes: number;
  fechas: [string, string, string];
}

export function leerTablaGanancias(texto: string): { filas: FilaGananciasPegada[]; errores: string[] } {
  const filas: FilaGananciasPegada[] = [];
  const errores: string[] = [];

  texto.split(/\r?\n/).forEach((linea, i) => {
    if (!linea.trim()) return;
    const n = `Línea ${i + 1} ("${linea.trim().slice(0, 50)}")`;
    const cols = partirColumnas(linea);
    if (cols.length < 2) return void errores.push(`${n}: falta el mes de cierre o las fechas.`);
    const cierre = leerMesAnio(cols[0]);
    if (!cierre) return void errores.push(`${n}: "${cols[0]}" no es un mes de cierre válido (ej: "jul/26").`);
    const tokens = cols.slice(1).join(",").split(",").map((s) => s.trim()).filter(Boolean);
    if (tokens.length !== 3) return void errores.push(`${n}: se esperaban 3 fechas (CUIT 0-3, 4-6, 7-9), hay ${tokens.length}.`);
    const fechas = expandirFechas(tokens);
    if (fechas.some((f) => !f)) return void errores.push(`${n}: alguna fecha no se pudo leer.`);
    filas.push({ cierreAnio: cierre.anio, cierreMes: cierre.mes, fechas: fechas as [string, string, string] });
  });

  return { filas, errores };
}

export interface FilaAnualPegada {
  anioFiscal: number;
  fechas: [string, string, string];
}

export function leerTablaAnual(texto: string): { filas: FilaAnualPegada[]; errores: string[] } {
  const filas: FilaAnualPegada[] = [];
  const errores: string[] = [];

  texto.split(/\r?\n/).forEach((linea, i) => {
    if (!linea.trim()) return;
    const n = `Línea ${i + 1} ("${linea.trim().slice(0, 50)}")`;
    const cols = partirColumnas(linea);
    if (cols.length < 2) return void errores.push(`${n}: falta el año fiscal o las fechas.`);
    const anioTxt = cols[0].trim();
    if (!/^\d{2,4}$/.test(anioTxt)) return void errores.push(`${n}: "${cols[0]}" no es un año válido.`);
    const anioFiscal = anioTxt.length === 2 ? 2000 + Number(anioTxt) : Number(anioTxt);
    const tokens = cols.slice(1).join(",").split(",").map((s) => s.trim()).filter(Boolean);
    if (tokens.length !== 3) return void errores.push(`${n}: se esperaban 3 fechas (CUIT 0-3, 4-6, 7-9), hay ${tokens.length}.`);
    const fechas = expandirFechas(tokens);
    if (fechas.some((f) => !f)) return void errores.push(`${n}: alguna fecha no se pudo leer.`);
    filas.push({ anioFiscal, fechas: fechas as [string, string, string] });
  });

  return { filas, errores };
}
