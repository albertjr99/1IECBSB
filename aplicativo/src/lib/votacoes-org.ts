/** Organizar votações pelo app: pastores e administração (igreja toda) e líderes (internas do ministério). */
import { chamar } from "./api";

export type TipoVot = "sim_nao" | "favor_contra_abstencao" | "personalizada";
export type SigiloVot = "secreta" | "presidencia" | "aberta";
export type Organizar =
  | { pode: false }
  | {
      pode: true; igreja: boolean;
      ministerios: { id: string; nome: string; icone: string; membros: string[] }[];
      pessoas: { id: string; nome: string }[];
      minhas: { id: string; titulo: string; situacao: "rascunho" | "agendada" | "em_andamento" | "encerrada"; inicio: string; fim: string; grupo: string; votaram: number; esperados: number; criadaPor: string }[];
    };
export type Gestao = {
  id: string; titulo: string; descricao: string; situacao: "rascunho" | "agendada" | "em_andamento" | "encerrada"; inicio: string; fim: string; prazo: string;
  sigilo: SigiloVot; tipo: TipoVot; grupo: string; quorum: number; quorumAtingido: boolean; votaram: number; esperados: number; oculto: boolean;
  contagem: { id: string; texto: string; votos: number }[]; nominal: { nome: string; opcao: string; em: string }[];
  eleitores: { id: string; nome: string; origem: "app" | "link" | "pessoal"; noRol: boolean | null; votouEm: string | null }[];
  externo: { link: string; senha: string; vagas: number; usadas: number; mensagem: string } | null;
  historico: { em: string; autor: string; acao: string }[];
};
export type NovaVotacao = {
  grupo: string; titulo: string; descricao: string; tipo: TipoVot; opcoes: { id: string; texto: string }[]; sigilo: SigiloVot;
  inicio: string; fim: string; quorum: number; encerrarQuandoTodosVotarem: boolean; rascunho: boolean; membros: string[]; externo: { ativo: boolean; vagas: number } | null;
};

export const carregarOrganizar = () => chamar<Organizar>("votacoesOrganizar");
export const salvarVotacaoApp = (d: NovaVotacao) => chamar<{ id: string }>("votacaoSalvar", d);
export const carregarGestao = (id: string) => chamar<Gestao>("votacaoGestao", { id });
export const agirVotacao = (id: string, acao: "abrir" | "encerrar" | "reabrir" | "excluir") => chamar<{ ok: true }>("votacaoAcao", { id, acao });

export const SIGILO_APP: Record<SigiloVot, { t: string; d: string }> = {
  secreta: { t: "Voto secreto", d: "Ninguém sabe em que cada um votou. Só se vê quem já votou." },
  presidencia: { t: "Reservado", d: "Resultado geral; o voto de cada um só a organização vê." },
  aberta: { t: "Voto aberto", d: "O voto de cada pessoa aparece no resultado." },
};
export const TIPO_APP: Record<TipoVot, string> = { favor_contra_abstencao: "A favor, contra ou abstenção", sim_nao: "Sim ou não", personalizada: "Opções próprias" };
export const SITUACAO_APP = { rascunho: "Rascunho", agendada: "Agendada", em_andamento: "Em andamento", encerrada: "Encerrada" } as const;
