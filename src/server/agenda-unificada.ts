/**
 * Agenda da igreja no app: além do calendário da secretaria, entram sozinhos
 * os compromissos da "Agenda e datas magnas" dos boletins publicados e os
 * eventos publicados no site (retiros, congressos…). Nada é gravado: a
 * leitura junta as fontes e tira os repetidos.
 */
import type { EventoAgenda, TipoEvento } from "@/lib/secretaria";

export type EventoUnificado = Omit<EventoAgenda, "exemplo" | "pedidoId" | "obs" | "inscricoes" | "descricao"> & {
  /** de onde veio quando não é da secretaria */
  origem?: "boletim" | "site";
  /** evento do site com inscrições pelo app */
  eventoId?: string;
  inscricoes?: boolean;
};

const sem = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\*+/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
/** mesmo compromisso: mesmo dia e um título contém o outro (ou começam igual) */
const COMUNS = new Set(["culto", "igreja", "senhor", "ceia", "deus", "domingo", "para", "como", "noite", "manha", "iecb", "brasilia", "congregacional", "evangelica"]);
const marcas = (t: string) => new Set(sem(t).split(" ").filter((w) => (/^\d+$/.test(w) || w.length >= 4) && !COMUNS.has(w)));
const parecidos = (a: string, b: string) => {
  const x = sem(a), y = sem(b);
  if (!x || !y) return false;
  if (x.includes(y) || y.includes(x) || x.slice(0, 14) === y.slice(0, 14)) return true;
  const mx = marcas(a), my = marcas(b);
  return [...mx].filter((w) => my.has(w)).length >= 2;
};
function tipoDe(t: string): TipoEvento {
  const s = sem(t);
  if (/congresso/.test(s)) return "congresso";
  if (/conferencia|retiro|acampamento|encontro/.test(s)) return "conferencia";
  if (/natal|pascoa|aniversario da igreja|ano novo|encerramento|reforma/.test(s)) return "magna";
  return "igreja";
}
const hora = (h: string) => { const m = h.match(/(\d{1,2})\s*h\s*(\d{2})?|(\d{1,2}):(\d{2})/); if (!m) return undefined; const hh = m[1] ?? m[3]; const mm = m[2] ?? m[4] ?? "00"; return `${hh!.padStart(2, "0")}:${mm}`; };

export async function eventosDaIgreja(desde: string, ate: string, base: EventoUnificado[]): Promise<EventoUnificado[]> {
  const fora: EventoUnificado[] = [];
  const jaTem = (data: string, titulo: string) => [...base, ...fora].some((e) => (e.data === data || (e.dataFim && e.data <= data && data <= e.dataFim)) && parecidos(e.titulo, titulo));

  // eventos publicados no site (com ou sem inscrição)
  try {
    const { obterConteudoPublico } = await import("@/lib/api");
    const c = await obterConteudoPublico();
    for (const e of c.eventos.itens.filter((x) => x.publicado !== false && x.data && (x.dataFim || x.data) >= desde && x.data <= ate)) {
      const ins = Boolean(e.inscricoes?.ativo);
      const iguais = base.filter((b) => (b.data === e.data) && parecidos(b.titulo, e.titulo));
      if (iguais.length) { for (const b of iguais) if (ins) { b.eventoId = e.id; b.inscricoes = true; } continue; }
      fora.push({ id: `site-${e.id}`, data: e.data, ...(e.dataFim && e.dataFim > e.data ? { dataFim: e.dataFim } : {}), ...(hora(e.horario ?? "") ? { hora: hora(e.horario!) } : {}),
        titulo: e.titulo, tipo: tipoDe(e.titulo), ...(e.local ? { local: e.local } : {}), origem: "site", eventoId: e.id, inscricoes: ins });
    }
  } catch { /* segue sem o site */ }

  // "Agenda e datas magnas" dos boletins publicados (o mais novo vale mais)
  try {
    const { indice, obter } = await import("./boletins");
    const { agenda, limpo } = await import("@/lib/boletim-web");
    const ultimos = (await indice()).filter((b) => b.publicado).slice(0, 6);
    for (const r of ultimos) {
      const b = await obter(r.id);
      if (!b) continue;
      for (const i of agenda(b).flatMap((g) => g.itens)) {
        const titulo = limpo(i.texto);
        if (!i.iso || !titulo || i.iso < desde || i.iso > ate || jaTem(i.iso, titulo)) continue;
        fora.push({ id: `bol-${i.iso}-${sem(titulo).slice(0, 24).replace(/ /g, "-")}`, data: i.iso, ...(hora(i.hora) ? { hora: hora(i.hora) } : {}), titulo, tipo: tipoDe(titulo), origem: "boletim" });
      }
    }
  } catch { /* segue sem os boletins */ }
  return fora;
}
