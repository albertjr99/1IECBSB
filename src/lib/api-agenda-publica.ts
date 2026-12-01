/**
 * O calendário da igreja (o que a Secretaria mantém no painel) para o site
 * público: só o que é de todos — nome, data, local e quem organiza. Ações,
 * equipes de apoio, situação e observações ficam no painel.
 */
import { createServerFn } from "@tanstack/react-start";
import type { Evento } from "./conteudo";

const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

export const agendaPublica = createServerFn({ method: "GET" }).handler(async (): Promise<Evento[]> => {
  const { lerAgenda } = await import("../server/secretaria");
  const a = await lerAgenda().catch(() => null);
  if (!a) return [];
  return a.eventos
    .filter((e) => !e.exemplo)
    .map((e) => ({
      id: `agenda-${e.id}`,
      titulo: e.titulo,
      data: e.data,
      dataFim: e.dataFim ?? "",
      horario: e.hora ?? "",
      local: e.local ?? "",
      descricao: [
        e.categoria ?? e.departamento,
        e.responsavel && `Organização: ${e.responsavel}`,
        e.dataOficial && e.dataOficial !== e.data && `Data comemorativa: ${dm(e.dataOficial)}`,
      ].filter(Boolean).join(" · "),
      imagem: "", rotuloLink: "", link: "", destaque: false, publicado: true,
    }));
});

const chave = (e: Pick<Evento, "data" | "titulo">) => `${e.data}|${e.titulo.normalize("NFD").replace(/[^\w]/g, "").toLowerCase()}`;

/** Eventos do site + calendário da igreja, sem repetir o que já foi cadastrado à mão. */
export function juntarAgenda(eventos: Evento[], agenda: Evento[]) {
  const ja = new Set(eventos.map(chave));
  return [...eventos, ...agenda.filter((e) => !ja.has(chave(e)))];
}
