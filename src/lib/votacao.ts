/** Votação Online — tipos e regras compartilhadas entre o painel e a cédula. */

export type TipoVotacao = "sim_nao" | "favor_contra_abstencao" | "personalizada";
export type Sigilo = "secreta" | "presidencia" | "aberta";

export type Opcao = { id: string; texto: string };

export type Eleitor = {
  id: string;
  nome: string;
  contato: string;
  /** Link individual de voto: quem tem o link vota uma única vez. */
  token: string;
  /** membro do aplicativo (vota logado, pelo app) */
  membroId?: string;
  /** entrou pelo link da votação (participação de fora do app) */
  origem?: "app" | "link";
  /** quem entrou pelo link: como se identificou */
  identificacao?: { celular: string; noRol: boolean; em: string };
};

/** Participação de quem não usa o app: um link da votação + uma senha, com número de vagas. */
export type Externo = { token: string; senha: string; vagas: number };

/** De quem é a votação: da igreja toda ou interna de um ministério/departamento. */
export type Escopo = { tipo: "igreja" } | { tipo: "ministerio"; ministerioId: string; nome: string };

export type Votacao = {
  id: string;
  titulo: string;
  descricao: string;
  tipo: TipoVotacao;
  opcoes: Opcao[];
  sigilo: Sigilo;
  /** ISO */
  inicio: string;
  fim: string;
  /** Votos mínimos para a votação valer (0 = sem quórum). */
  quorum: number;
  encerrarQuandoTodosVotarem: boolean;
  eleitores: Eleitor[];
  /** link e senha para quem participa de fora do app */
  externo?: Externo;
  escopo?: Escopo;
  /** criada pelo app: o membro que organiza (vê a apuração e encerra pelo app) */
  organizadorId?: string;
  rascunho: boolean;
  encerradaEm?: string;
  encerradaPor?: string;
  criadaPor: string;
  criadaEm: string;
  historico: { em: string; autor: string; acao: string }[];
};

export type Situacao = "rascunho" | "agendada" | "em_andamento" | "encerrada";

export const SITUACAO_ROTULO: Record<Situacao, string> = {
  rascunho: "Rascunho",
  agendada: "Agendada",
  em_andamento: "Em andamento",
  encerrada: "Encerrada",
};

export const TIPO_ROTULO: Record<TipoVotacao, string> = {
  sim_nao: "Sim ou não",
  favor_contra_abstencao: "A favor, contra ou abstenção",
  personalizada: "Opções personalizadas",
};

export const SIGILO_ROTULO: Record<Sigilo, string> = {
  secreta: "Voto secreto",
  presidencia: "Voto reservado à presidência",
  aberta: "Voto aberto",
};

export const SIGILO_DESC: Record<Sigilo, string> = {
  secreta: "Ninguém sabe em que cada pessoa votou — nem quem administra o painel. Só se sabe quem já votou.",
  presidencia: "O resultado é geral; o voto de cada pessoa só aparece para quem administra o painel.",
  aberta: "O voto de cada pessoa aparece no resultado.",
};

/** Quantos votos se esperam: quem está na lista + as vagas do link ainda não usadas. */
export function totalEsperado(v: Pick<Votacao, "eleitores" | "externo">) {
  const doLink = v.eleitores.filter((e) => e.origem === "link").length;
  return v.eleitores.length - doLink + Math.max(doLink, v.externo?.vagas ?? 0);
}

/** O que a pessoa que entra pelo link precisa saber sobre a identificação, conforme o sigilo. */
export const IDENTIFICACAO_DESC: Record<Sigilo, string> = {
  secreta: "Sua identificação serve só para garantir um voto por pessoa. O voto é secreto: não fica ligado ao seu nome.",
  presidencia: "Sua identificação garante um voto por pessoa. O resultado é geral; o seu voto só é visto pela presidência da votação.",
  aberta: "Votação aberta: o seu nome aparece junto do seu voto no resultado.",
};

export function opcoesDa(v: Pick<Votacao, "tipo" | "opcoes">): Opcao[] {
  if (v.tipo === "sim_nao") return [{ id: "sim", texto: "Sim" }, { id: "nao", texto: "Não" }];
  if (v.tipo === "favor_contra_abstencao") return [{ id: "favor", texto: "A favor" }, { id: "contra", texto: "Contra" }, { id: "abstencao", texto: "Abstenção" }];
  return v.opcoes;
}

export function situacaoDa(v: Pick<Votacao, "rascunho" | "inicio" | "fim" | "encerradaEm">, agora = Date.now()): Situacao {
  if (v.rascunho) return "rascunho";
  if (v.encerradaEm || agora >= new Date(v.fim).getTime()) return "encerrada";
  if (agora < new Date(v.inicio).getTime()) return "agendada";
  return "em_andamento";
}

export type Resultado = {
  totalEleitores: number;
  votaram: number;
  quorumAtingido: boolean;
  contagem: { id: string; texto: string; votos: number }[];
  /** Só quando o sigilo permite identificar o voto. */
  nominal?: { nome: string; opcao: string; em: string }[];
  /** Quem já votou (sem dizer em quê). */
  presenca: { eleitorId: string; em: string }[];
};
