/** Calendário do próximo ano (pedidos dos líderes) e certidões do Departamento Infantil. */
import { chamar } from "./api";

export type TipoCertidao = "pf" | "pcdf";
export type SituacaoCertidao = "valida" | "vencendo" | "vencida" | "ausente";
export const SITUACAO_CERTIDAO_ROTULO: Record<SituacaoCertidao, string> = { valida: "Em dia", vencendo: "Vence em breve", vencida: "Vencida", ausente: "Não apresentou" };
export const CERTIDOES: { tipo: TipoCertidao; curto: string; onde: string }[] = [
  { tipo: "pf", curto: "Polícia Federal", onde: "https://www.gov.br/pf/pt-br/assuntos/antecedentes-criminais" },
  { tipo: "pcdf", curto: "Polícia Civil do DF", onde: "https://certidaoweb.pcdf.df.gov.br/" },
];

export type CertidoesEquipe = {
  exige: boolean;
  pessoas: { membroId: string; geral: SituacaoCertidao; habilitado: boolean; venceEm?: string; tipos: { tipo: TipoCertidao; curto: string; situacao: SituacaoCertidao; validaAte?: string; id?: string }[] }[];
};

export type EventoAgenda = { id: string; data: string; dataFim?: string; hora?: string; titulo: string; tipo: string; local?: string; departamento?: string; bloqueia?: boolean };
export type SituacaoPedido = "pendente" | "aprovado" | "recusado" | "cancelado";
export const SITUACAO_PEDIDO_ROTULO: Record<SituacaoPedido, string> = { pendente: "Aguardando", aprovado: "Aprovado", recusado: "Não aprovado", cancelado: "Cancelado" };
export type PedidoAgenda = { id: string; ministerioId: string; departamento: string; data: string; dataFim?: string; hora?: string; titulo: string; situacao: SituacaoPedido; motivo?: string };
export type Agenda = {
  ano: number; aberto: boolean; pedidosAte?: string; lider: boolean;
  ministerios: { id: string; nome: string; icone: string }[];
  eventos: (EventoAgenda & { origem?: "boletim" | "site"; eventoId?: string; inscricoes?: boolean })[]; emAnalise: string[]; meusPedidos: PedidoAgenda[];
  /** meses que a agenda cobre (aaaa-mm); servidores antigos não mandam */
  de?: string; ate?: string;
};

export const carregarCalendario = () => chamar<Agenda>("calendario");
export const pedirData = (d: { ministerioId: string; data: string; dataFim?: string; hora?: string; titulo: string; local?: string; publico?: string; descricao?: string }) => chamar<{ id: string }>("calendarioPedir", d);
export const cancelarPedido = (id: string) => chamar<{ ok: true }>("calendarioCancelar", { id });
export const carregarCertidoes = (ministerioId: string) => chamar<CertidoesEquipe>("certidoesEquipe", { ministerioId });
export const enviarCertidao = (d: { ministerioId: string; membroId: string; tipo: TipoCertidao; emitidaEm: string; validaAte: string; nome: string; base64: string }) => chamar<{ id: string }>("certidaoEnviar", d);
export const linkCertidao = (id: string) => chamar<{ url: string }>("certidaoLink", { id });

export const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const somarDias = (dia: string, n: number) => {
  const [a, m, d] = dia.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
};
export const diaDaSemana = (dia: string) => new Date(`${dia}T12:00:00Z`).getUTCDay();
export function diasDoEvento(e: { data: string; dataFim?: string }) {
  const fim = e.dataFim && e.dataFim > e.data ? e.dataFim : e.data;
  const out: string[] = [];
  for (let d = e.data; d <= fim && out.length < 40; d = somarDias(d, 1)) out.push(d);
  return out;
}
