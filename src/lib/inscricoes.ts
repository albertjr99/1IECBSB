/** Inscrições em eventos: tipos e regras puras. */
import type { Evento } from "./conteudo";

export type PessoaInscrita = { nome: string; idade?: number; eu?: boolean };
export type Inscricao = { id: string; membroId: string; nome: string; celular: string; pessoas: PessoaInscrita[]; criadoEm: string; chegou?: string };

export function inscricoesAbertas(e: Evento, hoje: string) {
  const c = e.inscricoes;
  return !!c?.ativo && (c.ate ? hoje <= c.ate : hoje <= (e.dataFim || e.data));
}
/** quantos pagam numa inscrição */
export const pagantes = (e: Evento, p: PessoaInscrita[]) => p.filter((x) => !(e.inscricoes?.gratisAte && x.idade !== undefined && x.idade <= e.inscricoes.gratisAte)).length;
