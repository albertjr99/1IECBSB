/** Eventos da igreja com inscrição pelo app. */
import { API, chamar } from "./api";

export type Respostas = Record<string, string | string[]>;
/** membroId/foto: a pessoa também usa o app (escolhida no rol). */
export type PessoaInscrita = { nome: string; idade?: number; eu?: boolean; membroId?: string; foto?: string; respostas?: Respostas };
export type TipoPergunta = "curta" | "longa" | "escolha" | "varias" | "simnao" | "data" | "numero" | "aceite";
export type PerguntaInscricao = { id: string; texto: string; tipo: TipoPergunta; obrigatoria: boolean; opcoes?: string[]; porPessoa?: boolean; ajuda?: string };
export type InscricoesEvento = {
  aberto: boolean; vagas: number; restantes: number | null; inscritos: number; ate: string; valorCentavos: number; familiares: boolean; gratisAte: number;
  /** ficha de inscrição (apps antigos ignoram) */
  perguntas?: PerguntaInscricao[];
  minha: { id: string; pessoas: PessoaInscrita[]; criadoEm: string; totalCentavos: number; respostas?: Respostas } | null;
  /** quando outra pessoa me incluiu na inscrição dela */
  incluido?: { id: string; por: string; pessoa: PessoaInscrita; pessoas: string[]; totalCentavos: number } | null;
};
export type EventoApp = { id: string; titulo: string; data: string; dataFim: string; horario: string; local: string; descricao: string; imagem: string; inscricoes: InscricoesEvento | null };

export const carregarEventos = () => chamar<{ eventos: EventoApp[] }>("eventos");
export const inscrever = (eventoId: string, pessoas: PessoaInscrita[], respostas?: Respostas) => chamar<{ ok: true }>("eventoInscrever", { eventoId, pessoas, respostas });
/** Primeira pergunta obrigatória sem resposta (para avisar antes de enviar). */
export function faltando(perguntas: PerguntaInscricao[], r: Respostas | undefined) {
  return perguntas.find((p) => {
    if (!p.obrigatoria) return false;
    const v = r?.[p.id];
    return v === undefined || v === "" || (Array.isArray(v) && !v.length) || (p.tipo === "aceite" && v !== "Sim");
  });
}
export const cancelarInscricao = (eventoId: string) => chamar<{ ok: true }>("eventoCancelar", { eventoId });
export const imagemEvento = (u: string) => (!u ? "" : u.startsWith("http") ? u : `${API}${u}`);
export const pagantes = (i: InscricoesEvento, p: PessoaInscrita[]) => p.filter((x) => !(i.gratisAte && x.idade !== undefined && x.idade <= i.gratisAte)).length;

export type PessoaDoApp = { id: string; nome: string; foto?: string; idade?: number; respostas: Respostas; ja?: string };
/** Nome, idade e ficha já preenchida de alguém do app (ou de mim). */
export const pessoaDoApp = (eventoId: string, membroId: string) => chamar<PessoaDoApp>("inscricaoPessoa", { eventoId, membroId });
