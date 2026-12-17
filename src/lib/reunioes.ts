/** Reuniões online: textos comuns ao servidor e ao app. */
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** "qui, 18/12 às 20h" (horário de Brasília). */
export function quandoReuniao(iso: string) {
  const d = new Date(new Date(iso).getTime() - 3 * 3600_000);
  const hh = d.getUTCHours(), mm = d.getUTCMinutes();
  return `${SEMANA[d.getUTCDay()]}, ${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")} às ${hh}h${mm ? String(mm).padStart(2, "0") : ""}`;
}
