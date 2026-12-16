/** Eventos da igreja com inscrição pelo app. */
import { API, chamar } from "./api";

export type PessoaInscrita = { nome: string; idade?: number; eu?: boolean };
export type InscricoesEvento = {
  aberto: boolean; vagas: number; restantes: number | null; inscritos: number; ate: string; valorCentavos: number; familiares: boolean; gratisAte: number;
  minha: { id: string; pessoas: PessoaInscrita[]; criadoEm: string; totalCentavos: number } | null;
};
export type EventoApp = { id: string; titulo: string; data: string; dataFim: string; horario: string; local: string; descricao: string; imagem: string; inscricoes: InscricoesEvento | null };

export const carregarEventos = () => chamar<{ eventos: EventoApp[] }>("eventos");
export const inscrever = (eventoId: string, pessoas: PessoaInscrita[]) => chamar<{ ok: true }>("eventoInscrever", { eventoId, pessoas });
export const cancelarInscricao = (eventoId: string) => chamar<{ ok: true }>("eventoCancelar", { eventoId });
export const imagemEvento = (u: string) => (!u ? "" : u.startsWith("http") ? u : `${API}${u}`);
export const pagantes = (i: InscricoesEvento, p: PessoaInscrita[]) => p.filter((x) => !(i.gratisAte && x.idade !== undefined && x.idade <= i.gratisAte)).length;
