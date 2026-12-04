import clsx from "clsx";
import type { Vto } from "@/lib/vencimientosContables";

// Marca de un vencimiento que no sale de la regla general (ítem 91):
// P = prórroga por período, M = fecha manual del balance, A = calendario
// ARCA (fecha oficial, dic-2026). El motivo va en el globito. Sin marca =
// regla general.
const MARCAS: Record<string, { letra: string; label: string; color: string }> = {
  prorroga: { letra: "P", label: "Prórroga", color: "bg-blue-500" },
  manual: { letra: "M", label: "Fecha manual", color: "bg-fuchsia-500" },
  calendario_arca: { letra: "A", label: "Calendario ARCA (fecha oficial)", color: "bg-teal-500" },
};

export function MarcaVto({ vto }: { vto: Vto }) {
  const marca = MARCAS[vto.origen];
  if (!marca) return null;
  return (
    <span
      title={`${marca.label}${vto.motivo ? `: ${vto.motivo}` : ""}`}
      className={clsx(
        "inline-flex items-center justify-center w-3.5 h-3.5 rounded-full text-[8px] font-bold text-white align-middle ml-1 cursor-help shrink-0",
        marca.color
      )}
    >
      {marca.letra}
    </span>
  );
}
