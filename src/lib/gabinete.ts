/**
 * Gabinete pastoral: o membro pede uma conversa com um pastor, num horário
 * livre da agenda dele; o pastor confirma, sugere outro horário ou recusa.
 * Regras puras (sem servidor), usadas pelo painel e pelo servidor.
 */

export type Assunto = "pessoal" | "administrativo";
export const ASSUNTOS: Record<Assunto, string> = { pessoal: "Assuntos pessoais", administrativo: "Assuntos administrativos da igreja" };
export const ASSUNTO_CURTO: Record<Assunto, string> = { pessoal: "Pessoais", administrativo: "Administrativos" };

/** Faixa semanal de atendimento: dia da semana (0 = domingo) e horas "HH:MM". */
export type FaixaAtendimento = { dia: number; inicio: string; fim: string };
/** Dia específico do calendário em que o pastor atende ("AAAA-MM-DD") e a faixa de horas. */
export type DataAtendimento = { data: string; inicio: string; fim: string };
export type Bloqueio = { id: string; de: string; ate: string; motivo?: string };

export type PastorGabinete = {
  id: string;
  nome: string;
  cargo: string;
  foto: string;
  /** usuário do painel que é este pastor (vê a própria agenda ao entrar) */
  usuarioPainel?: string;
  /** cadastro do pastor no aplicativo (recebe os pedidos e responde pelo app) */
  membroId?: string;
  faixas: FaixaAtendimento[];
  /** dias avulsos do calendário (valem além da semana-padrão) */
  datas?: DataAtendimento[];
  /** true: o membro só pode pedir nos dias e horas definidos pelo pastor (semana-padrão + datas) */
  restrito?: boolean;
  /** minutos de cada conversa */
  duracao: number;
  local: string;
  bloqueios: Bloqueio[];
};

export type SituacaoPedido = "aguardando" | "confirmado" | "sugerido" | "recusado" | "cancelado";
export const SITUACAO_PEDIDO: Record<SituacaoPedido, string> = {
  aguardando: "Aguardando o pastor",
  confirmado: "Confirmado",
  sugerido: "Pastor sugeriu outro horário",
  recusado: "Não foi possível",
  cancelado: "Cancelado",
};

export type PedidoGabinete = {
  id: string;
  membroId: string;
  membroNome: string;
  pastorId: string;
  assunto: Assunto;
  /** horário pedido (ou o confirmado) */
  inicio: string;
  fim: string;
  situacao: SituacaoPedido;
  /** horário que o pastor sugeriu no lugar do pedido */
  sugestao?: { inicio: string; fim: string };
  /** recado curto do pastor ao recusar ou sugerir */
  mensagem?: string;
  criadoEm: string;
  respondidoEm?: string;
  canceladoPor?: "membro" | "pastor";
  /** lembretes já enviados ("v" véspera, "2h") */
  lembretes?: string[];
  /** outras pessoas do app que vão junto na conversa (até 4) */
  acompanhantes?: { id: string; nome: string }[];
};

export type HorarioLivre = { inicio: string; fim: string; hora: string; livre: boolean; /** dentro dos horários de atendimento que o pastor costuma ter */ preferido?: boolean };
export type DiaAtendimento = { dia: string; horas: HorarioLivre[] };

const p2 = (n: number) => String(n).padStart(2, "0");
/** Brasília não tem mais horário de verão: −03:00 fixo. */
export const instante = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-03:00`).toISOString();
const minutos = (h: string) => { const [a, b] = h.split(":").map(Number); return (a ?? 0) * 60 + (b ?? 0); };
const hhmm = (m: number) => `${p2(Math.floor(m / 60))}:${p2(m % 60)}`;
function diaMais(dia: string, n: number) {
  const d = new Date(`${dia}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const semanaDe = (dia: string) => new Date(`${dia}T12:00:00Z`).getUTCDay();

/** Pedidos que seguram o horário na agenda. */
export function ocupacoes(pedidos: PedidoGabinete[], pastorId: string, ignorar?: string) {
  const r: { inicio: number; fim: number }[] = [];
  for (const p of pedidos) {
    if (p.pastorId !== pastorId || p.id === ignorar) continue;
    if (p.situacao === "aguardando" || p.situacao === "confirmado") r.push({ inicio: Date.parse(p.inicio), fim: Date.parse(p.fim) });
    if (p.situacao === "sugerido" && p.sugestao) r.push({ inicio: Date.parse(p.sugestao.inicio), fim: Date.parse(p.sugestao.fim) });
  }
  return r;
}

export const bloqueado = (p: PastorGabinete, dia: string) => p.bloqueios.some((b) => dia >= b.de && dia <= b.ate);

/** Horários que o membro pode pedir: qualquer dia, das 8h às 21h, de meia em meia hora. */
export const PRIMEIRA_HORA = 8 * 60;
export const ULTIMA_HORA = 21 * 60;
export const PASSO_MIN = 30;

/** Faixas de atendimento de um dia: as da semana-padrão e as marcadas nesta data do calendário. */
export const faixasDoDia = (p: PastorGabinete, dia: string) => [
  ...p.faixas.filter((f) => f.dia === semanaDe(dia)),
  ...(p.datas ?? []).filter((d) => d.data === dia),
];

/**
 * Agenda do pastor. Por padrão é aberta: o membro escolhe qualquer dia e horário
 * e o pastor aprova ou não; os horários cadastrados só aparecem destacados
 * (`preferido`). Com `p.restrito` e `restringir` ligado (pedidos de membros),
 * só existem os horários que o pastor definiu: a semana-padrão e as datas
 * marcadas no calendário. O pastor, ao sugerir outro horário ou ver a própria
 * agenda, não é limitado (`restringir` desligado).
 * Fica indisponível o que já está pedido ou marcado, o que já passou e o que
 * falta menos de `antecedencia` horas.
 */
export function agendaDoPastor(p: PastorGabinete, pedidos: PedidoGabinete[], hoje: string, agora = Date.now(), dias = 60, antecedencia = 3, ignorar?: string, restringir = false): DiaAtendimento[] {
  const ocup = ocupacoes(pedidos, p.id, ignorar);
  const dur = Math.max(15, p.duracao || 45);
  const fechada = restringir && Boolean(p.restrito);
  const r: DiaAtendimento[] = [];
  for (let i = 0; i < dias; i++) {
    const dia = diaMais(hoje, i);
    if (restringir && bloqueado(p, dia)) continue; // ausência do pastor: ninguém pede
    const faixas = faixasDoDia(p, dia);
    if (fechada && !faixas.length) continue;
    const horas: HorarioLivre[] = [];
    for (let m = PRIMEIRA_HORA; m <= ULTIMA_HORA; m += PASSO_MIN) {
      const preferido = faixas.some((f) => m >= minutos(f.inicio) && m + dur <= minutos(f.fim));
      if (fechada && !preferido) continue;
      const inicio = instante(dia, hhmm(m));
      const t = Date.parse(inicio);
      if (t < agora + antecedencia * 3600e3) continue;
      const fim = new Date(t + dur * 60e3).toISOString();
      const livre = !ocup.some((o) => t < o.fim && o.inicio < t + dur * 60e3);
      horas.push({ inicio, fim, hora: hhmm(m), livre, ...(preferido ? { preferido } : {}) });
    }
    if (horas.length) r.push({ dia, horas });
  }
  return r;
}

export const NOMES_DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
