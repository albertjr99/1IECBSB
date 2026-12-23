/** Gabinete pastoral no app: tipos, chamadas e formatos de data. */
import { API, chamar } from "./api";

export type Assunto = "pessoal" | "administrativo";
export const ASSUNTOS: Record<Assunto, string> = { pessoal: "Assuntos pessoais", administrativo: "Assuntos administrativos da igreja" };
export const ASSUNTO_CURTO: Record<Assunto, string> = { pessoal: "Pessoais", administrativo: "Administrativos" };
export type SituacaoPedido = "aguardando" | "confirmado" | "sugerido" | "recusado" | "cancelado";

export type PastorApp = { id: string; nome: string; cargo: string; foto: string; local: string; duracao: number; atende: boolean };
export type PedidoGabinete = {
  id: string; membroId: string; membroNome: string; pastorId: string; assunto: Assunto; inicio: string; fim: string; situacao: SituacaoPedido;
  sugestao?: { inicio: string; fim: string }; mensagem?: string; criadoEm: string; respondidoEm?: string; canceladoPor?: "membro" | "pastor";
  acompanhantes?: { id: string; nome: string }[];
};
export type HorarioLivre = { inicio: string; fim: string; hora: string; livre: boolean; preferido?: boolean };
export type DiaAtendimento = { dia: string; horas: HorarioLivre[] };
export type DadosGabinete = { pastores: PastorApp[]; meus: PedidoGabinete[]; comigo?: PedidoGabinete[]; pastor: { id: string; pendentes: number } | null };
export type MembroBusca = { id: string; nome: string; foto?: string };
export const buscarMembros = (q: string) => chamar<{ membros: MembroBusca[] }>("membrosBusca", { q });
export type DadosPastor = {
  pastor: PastorApp & { faixas: FaixaApp[]; datas?: DataApp[]; bloqueios?: BloqueioApp[]; restrito?: boolean };
  pendentes: PedidoGabinete[]; sugeridos: PedidoGabinete[]; proximos: PedidoGabinete[]; agenda: DiaAtendimento[];
};

export const carregarGabinete = () => chamar<DadosGabinete>("gabinete");
export const carregarAgendaPastor = (pastorId: string) => chamar<{ dias: DiaAtendimento[] }>("gabineteAgenda", { pastorId });
export const pedirGabinete = (pastorId: string, assunto: Assunto, inicio: string, acompanhantes: string[] = []) => chamar<{ ok: true; id: string }>("gabinetePedir", { pastorId, assunto, inicio, ...(acompanhantes.length ? { acompanhantes } : {}) });
export const cancelarGabinete = (id: string) => chamar<{ ok: true }>("gabineteCancelar", { id });
export const responderSugestao = (id: string, aceitar: boolean) => chamar<{ ok: true }>("gabineteSugestao", { id, aceitar });
export type BloqueioApp = { id: string; de: string; ate: string; motivo?: string };
/** Atendimento numa data específica (além da semana-padrão), como no calendário do painel. */
export type DataApp = { data: string; inicio: string; fim: string };
export type FaixaApp = { dia: number; inicio: string; fim: string };
export const salvarHorarios = (h: { datas?: DataApp[]; faixas: FaixaApp[]; duracao: number; local: string; restrito: boolean }) => chamar<{ ok: true }>("gabineteHorarios", h);
export const fecharDias = (de: string, ate: string, motivo: string) => chamar<{ ok: true; bloqueios: BloqueioApp[] }>("gabineteBloqueio", { acao: "fechar", de, ate, motivo });
export const reabrirDias = (id: string) => chamar<{ ok: true; bloqueios: BloqueioApp[] }>("gabineteBloqueio", { acao: "reabrir", id });
export const carregarGabinetePastor = () => chamar<DadosPastor>("gabinetePastor");
export const responderPedido = (id: string, acao: "confirmar" | "sugerir" | "recusar" | "cancelar", extra: { inicio?: string; mensagem?: string } = {}) =>
  chamar<{ ok: true }>("gabineteResponder", { id, acao, ...extra });

export const fotoPastor = (f: string) => (!f ? "" : f.startsWith("http") || f.startsWith("data:") ? f : `${API}${f}`);

const SEM = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const SEM_CURTO = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
const p2 = (n: number) => String(n).padStart(2, "0");
/** Instante em Brasília (UTC−3 fixo). */
const br = (iso: string) => new Date(new Date(iso).getTime() - 3 * 3600e3);
export const horaDe = (iso: string) => { const d = br(iso); return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`; };
export const diaLongo = (iso: string) => { const d = br(iso); return `${SEM[d.getUTCDay()]}, ${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}`; };
export const quandoGab = (iso: string) => `${diaLongo(iso)} · ${horaDe(iso)}`;
export const semanaCurta = (dia: string) => SEM_CURTO[new Date(`${dia}T12:00:00Z`).getUTCDay()]!;
export const diaDoMes = (dia: string) => p2(Number(dia.slice(8, 10)));
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const mesDe = (dia: string) => MESES[Number(dia.slice(5, 7)) - 1]!;
