/**
 * Secretaria — tipos e regras compartilhadas (painel, app e servidor).
 *
 * A ficha de cadastro (modelo "Cadastro de Membros e Congregados") fica
 * guardada à parte do cadastro do app: nada dela vai para o celular de outros
 * membros. Certidões de antecedentes do Departamento Infantil e o calendário
 * do próximo ano também moram aqui.
 */

// ─── Ficha de cadastro ──────────────────────────────────────────────────────

export type Sexo = "M" | "F";
export type Vinculo = "membro" | "congregado" | "afastado" | "transferido" | "falecido";
export type EstadoCivil = "solteiro" | "casado" | "uniao" | "divorciado" | "viuvo";
export type Escolaridade = "fundamental" | "medio" | "tecnico" | "superior" | "pos" | "mestrado" | "doutorado";
export type TipoAdmissao = "batismo" | "profissao" | "transferencia" | "aclamacao" | "reconciliacao";
export type Oficio = "membro" | "diacono" | "presbitero" | "evangelista" | "missionario" | "pastor";
/** Cargo na diretoria da igreja (definido pela secretaria). */
export type CargoDiretoria = "presidente" | "vice-presidente" | "secretario" | "segundo-secretario" | "tesoureiro" | "segundo-tesoureiro" | "conselho-fiscal";

export type Pessoa = { nome: string; nascimento?: string; celular?: string };

export type Ficha = {
  membroId: string;
  numero: number;
  vinculo: Vinculo;
  congregaEm: string;
  sexo: Sexo;
  nacionalidade: string;
  naturalidade: string;
  ufNatal: string;
  pai?: string;
  mae?: string;
  endereco: { logradouro: string; bairro: string; cidade: string; uf: string; cep: string };
  telResidencial?: string;
  identidade?: string;
  cpf?: string;
  estadoCivil: EstadoCivil;
  casamento?: string;
  conjuge?: Pessoa;
  filhos: Pessoa[];
  escolaridade?: Escolaridade;
  area?: string;
  profissao?: string;
  localTrabalho?: string;
  telTrabalho?: string;
  procedencia?: string;
  admissao?: { data: string; tipo: TipoAdmissao };
  batismo?: { data?: string; igreja?: string; pastor?: string };
  oficio: Oficio;
  /** cargo na diretoria (presidente, secretário, tesoureiro…) */
  diretoria?: CargoDiretoria;
  consagracao?: string;
  ministeriosAntes?: string;
  interesses: string[];
  observacoes?: string;
  atualizadoEm: string;
  atualizadoPor: string;
  /** a própria pessoa preencheu pelo link (some do aviso quando a secretaria abre) */
  recebidaPeloLink?: string;
  vistaEm?: string;
  /** a secretaria já decidiu o ingresso (pôs a data ou confirmou que é congregado) */
  ingressoConferido?: string;
  /** parabéns já dados: "2026" → quando e por quem */
  parabens?: Record<string, { em: string; por: string; meio: string }>;
  exemplo?: boolean;
};

/**
 * Falta a data de ingresso na 1ª IEC? Só a secretaria preenche (nunca pelo link).
 * Sem ela a pessoa é congregada. Pendente quando: está como membro sem a data,
 * ou mandou a ficha pelo link e a secretaria ainda não decidiu.
 */
export function faltaIngresso(f?: Pick<Ficha, "admissao" | "vinculo" | "recebidaPeloLink" | "ingressoConferido">) {
  if (!f || f.admissao?.data) return false;
  if (f.vinculo === "membro") return true;
  return Boolean(f.vinculo === "congregado" && f.recebidaPeloLink && !f.ingressoConferido);
}

export const VINCULO_ROTULO: Record<Vinculo, string> = { membro: "Membro", congregado: "Congregado", afastado: "Afastado", transferido: "Transferido", falecido: "Falecido" };
export const ESTADO_CIVIL_ROTULO: Record<EstadoCivil, string> = { solteiro: "Solteiro(a)", casado: "Casado(a)", uniao: "União estável", divorciado: "Divorciado(a)", viuvo: "Viúvo(a)" };
export const ESCOLARIDADE_ROTULO: Record<Escolaridade, string> = { fundamental: "Fundamental", medio: "Médio", tecnico: "Técnico", superior: "Superior", pos: "Pós-graduação", mestrado: "Mestrado", doutorado: "Doutorado" };
export const ADMISSAO_ROTULO: Record<TipoAdmissao, string> = { batismo: "Batismo", profissao: "Profissão de fé", transferencia: "Transferência", aclamacao: "Aclamação", reconciliacao: "Reconciliação" };
export const DIRETORIA_ROTULO: Record<CargoDiretoria, string> = { presidente: "Presidente", "vice-presidente": "Vice-presidente", secretario: "Secretário(a)", "segundo-secretario": "2º secretário(a)", tesoureiro: "Tesoureiro(a)", "segundo-tesoureiro": "2º tesoureiro(a)", "conselho-fiscal": "Conselho fiscal" };
export const OFICIO_ROTULO: Record<Oficio, string> = { membro: "Membro", diacono: "Diácono(isa)", presbitero: "Presbítero", evangelista: "Evangelista", missionario: "Missionário(a)", pastor: "Pastor" };
export const SEXO_ROTULO: Record<Sexo, string> = { M: "Masculino", F: "Feminino" };

export const INTERESSES = [
  "Louvor", "Multimídia", "Recepção", "Departamento Infantil", "Adolescentes", "Jovens", "Diaconia", "Intercessão",
  "Missões", "Ação social", "Escola Bíblica", "Aconselhamento", "Casais", "Teatro", "Cantina",
] as const;

export const UFS = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"];

// ─── Idade, faixas e aniversários ───────────────────────────────────────────

/** Idade completa em `hoje` (aaaa-mm-dd). */
export function idade(nascimento: string | undefined, hoje: string): number | null {
  if (!nascimento || !/^\d{4}-\d{2}-\d{2}/.test(nascimento)) return null;
  const [a, m, d] = nascimento.split("-").map(Number) as [number, number, number];
  const [ha, hm, hd] = hoje.split("-").map(Number) as [number, number, number];
  return ha - a - (hm < m || (hm === m && hd < d) ? 1 : 0);
}

export const FAIXAS: { rotulo: string; de: number; ate: number }[] = [
  { rotulo: "0–11", de: 0, ate: 11 },
  { rotulo: "12–17", de: 12, ate: 17 },
  { rotulo: "18–29", de: 18, ate: 29 },
  { rotulo: "30–44", de: 30, ate: 44 },
  { rotulo: "45–59", de: 45, ate: 59 },
  { rotulo: "60–74", de: 60, ate: 74 },
  { rotulo: "75+", de: 75, ate: 200 },
];
export const faixaDe = (i: number | null) => (i === null ? null : FAIXAS.find((f) => i >= f.de && i <= f.ate)?.rotulo ?? null);

export const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Mensagem de parabéns pronta (o nome entra no lugar de {nome}). */
export const MENSAGEM_PARABENS =
  "Querido(a) {nome}, a 1ª Igreja Evangélica Congregacional de Brasília se alegra com a sua vida! Feliz aniversário! " +
  "Que o Senhor continue a abençoar você e sua família. \"Ensina-nos a contar os nossos dias, para que alcancemos coração sábio.\" (Sl 90.12)";
export const MENSAGEM_BODAS =
  "Queridos {nome}, a 1ª IEC Brasília celebra com vocês mais um ano de casamento! Que o Senhor siga edificando o lar de vocês. " +
  "\"O cordão de três dobras não se rebenta com facilidade.\" (Ec 4.12)";

export function linkWhatsApp(celular: string, texto: string) {
  const d = (celular ?? "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  return d.length >= 10 ? `https://wa.me/55${d}?text=${encodeURIComponent(texto)}` : null;
}
export function linkEmail(email: string, assunto: string, texto: string) {
  return email && email.includes("@") ? `mailto:${email}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(texto)}` : null;
}

// ─── Certidões do Departamento Infantil ─────────────────────────────────────

export type TipoCertidao = "pf" | "pcdf";
export const CERTIDOES: { tipo: TipoCertidao; nome: string; curto: string; validadeDias: number; onde: string }[] = [
  { tipo: "pf", nome: "Certidão de Antecedentes Criminais — Polícia Federal", curto: "Polícia Federal", validadeDias: 90, onde: "https://www.gov.br/pf/pt-br/assuntos/antecedentes-criminais" },
  { tipo: "pcdf", nome: "Certidão de Antecedentes Criminais — Polícia Civil do DF", curto: "Polícia Civil do DF", validadeDias: 90, onde: "https://certidaoweb.pcdf.df.gov.br/" },
];
/** Aviso começa esta quantidade de dias antes de vencer. */
export const AVISO_DIAS = 15;

export type Certidao = {
  id: string;
  membroId: string;
  tipo: TipoCertidao;
  /** aaaa-mm-dd */
  emitidaEm: string;
  validaAte: string;
  /** código de autenticação impresso na certidão (para conferir no site do órgão) */
  codigo?: string;
  arquivoNome: string;
  arquivoTamanho: number;
  enviadaEm: string;
  enviadaPor: string;
  exemplo?: boolean;
};

export type SituacaoCertidao = "valida" | "vencendo" | "vencida" | "ausente";
export const SITUACAO_CERTIDAO_ROTULO: Record<SituacaoCertidao, string> = { valida: "Em dia", vencendo: "Vence em breve", vencida: "Vencida", ausente: "Não apresentou" };

export const somarDias = (dia: string, n: number) => {
  const [a, m, d] = dia.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
};
export const diasEntre = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 864e5);

/** Situação de cada tipo exigido e a geral (a pior). `em`: dia de referência. */
export function situacaoCertidoes(certs: Certidao[], membroId: string, em: string) {
  const tipos = CERTIDOES.map((c) => {
    const ult = certs.filter((x) => x.membroId === membroId && x.tipo === c.tipo).sort((a, b) => b.validaAte.localeCompare(a.validaAte))[0];
    let s: SituacaoCertidao = "ausente";
    if (ult) s = ult.validaAte < em ? "vencida" : diasEntre(em, ult.validaAte) <= AVISO_DIAS ? "vencendo" : "valida";
    return { tipo: c.tipo, curto: c.curto, situacao: s, certidao: ult, faltam: ult ? diasEntre(em, ult.validaAte) : null };
  });
  const ordem: SituacaoCertidao[] = ["ausente", "vencida", "vencendo", "valida"];
  const geral = ordem.find((o) => tipos.some((t) => t.situacao === o)) ?? "valida";
  /** pode servir com crianças em `em` */
  const habilitado = tipos.every((t) => t.situacao === "valida" || t.situacao === "vencendo");
  const venceEm = tipos.every((t) => t.certidao) ? tipos.map((t) => t.certidao!.validaAte).sort()[0] : undefined;
  return { tipos, geral, habilitado, venceEm };
}

/** Ministérios que lidam com crianças pedem certidão de quem serve. */
export const exigeCertidao = (m: { nome: string; icone?: string; exigeCertidao?: boolean }) =>
  m.exigeCertidao ?? (m.icone === "crianca" || /infantil|crian|berç|kids|juniores/i.test(m.nome));

// ─── Calendário do próximo ano ──────────────────────────────────────────────

export type TipoEvento = "magna" | "conferencia" | "congresso" | "igreja" | "departamento";
export const TIPO_EVENTO_ROTULO: Record<TipoEvento, string> = {
  magna: "Data magna", conferencia: "Conferência", congresso: "Congresso", igreja: "Compromisso da igreja", departamento: "Departamento",
};

export type EventoAgenda = {
  id: string;
  /** aaaa-mm-dd */
  data: string;
  dataFim?: string;
  hora?: string;
  titulo: string;
  tipo: TipoEvento;
  local?: string;
  /** de onde veio: fixado pelo pastor ou pedido aprovado */
  pedidoId?: string;
  departamento?: string;
  /** dia todo bloqueado para pedidos */
  bloqueia?: boolean;
  exemplo?: boolean;
  /** veio do calendário oficial entregue pelo pastor */
  oficial?: boolean;
  /** Universal, Denominacional, Local, Associação… */
  categoria?: string;
  /** data comemorativa, quando a programação na igreja é em outro dia */
  dataOficial?: string;
  /** ministério responsável */
  responsavel?: string;
  /** inscrições pelo app (retiros, congressos…), com a mesma ficha dos eventos do site */
  inscricoes?: import("./conteudo").InscricoesEvento;
  /** texto que aparece no app na página de inscrição */
  descricao?: string;
  /** equipe de apoio */
  apoio?: string;
  /** ação prevista */
  acao?: string;
  /** "A definir", "Em planejamento", "Confirmado"… */
  situacao?: string;
  /** observações internas (não vão para o app) */
  obs?: string;
};

export const SITUACOES_EVENTO = ["A definir", "Em planejamento", "Confirmado", "Realizado"];

export type SituacaoPedido = "pendente" | "aprovado" | "recusado" | "cancelado";
export const SITUACAO_PEDIDO_ROTULO: Record<SituacaoPedido, string> = { pendente: "Aguardando", aprovado: "Aprovado", recusado: "Não aprovado", cancelado: "Cancelado" };

export type PedidoAgenda = {
  id: string;
  ministerioId: string;
  departamento: string;
  membroId: string;
  solicitante: string;
  data: string;
  dataFim?: string;
  hora?: string;
  titulo: string;
  descricao?: string;
  publico?: string;
  local?: string;
  situacao: SituacaoPedido;
  motivo?: string;
  decididoPor?: string;
  decididoEm?: string;
  criadoEm: string;
  exemplo?: boolean;
};

export type Agenda = {
  ano: number;
  /** líderes podem mandar pedidos até esta data (aaaa-mm-dd); vazio = fechado */
  pedidosAte?: string;
  eventos: EventoAgenda[];
  pedidos: PedidoAgenda[];
};

/** Dias (aaaa-mm-dd) que um evento ocupa. */
export function diasDoEvento(e: { data: string; dataFim?: string }) {
  const fim = e.dataFim && e.dataFim > e.data ? e.dataFim : e.data;
  const out: string[] = [];
  for (let d = e.data; d <= fim && out.length < 40; d = somarDias(d, 1)) out.push(d);
  return out;
}

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
export function pascoa(ano: number) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

/** Semana do dia: 0 = domingo. */
export const diaDaSemana = (dia: string) => new Date(`${dia}T12:00:00Z`).getUTCDay();

/** n-ésimo dia da semana `sem` (0=dom) do mês (1–12). */
export function enesimo(ano: number, mes: number, sem: number, n: number) {
  const primeiro = `${ano}-${String(mes).padStart(2, "0")}-01`;
  const desloc = (sem - diaDaSemana(primeiro) + 7) % 7;
  return somarDias(primeiro, desloc + 7 * (n - 1));
}

// ─── Ficha por link (a própria pessoa preenche) ─────────────────────────────

export type ConviteFicha = {
  id: string;
  /** parte secreta do link (/ficha/<token>) */
  token: string;
  /** link para atualizar a ficha de quem já existe */
  membroId?: string;
  nome?: string;
  celular?: string;
  senhaHash: string;
  criadoPor: string;
  criadoEm: string;
  expiraEm: string;
  usadoEm?: string;
  canceladoEm?: string;
  tentativas: number;
  ultimaTentativa?: string;
};
export const TENTATIVAS_MAX = 6;
export type SituacaoConvite = "aguardando" | "preenchido" | "expirado" | "bloqueado" | "cancelado";
export const SITUACAO_CONVITE_ROTULO: Record<SituacaoConvite, string> = { aguardando: "Aguardando a pessoa", preenchido: "Preenchido", expirado: "Expirou", bloqueado: "Bloqueado (senha errada muitas vezes)", cancelado: "Cancelado" };
export function situacaoConvite(c: ConviteFicha, agora = new Date().toISOString()): SituacaoConvite {
  if (c.usadoEm) return "preenchido";
  if (c.canceladoEm) return "cancelado";
  if (c.tentativas >= TENTATIVAS_MAX) return "bloqueado";
  if (c.expiraEm < agora) return "expirado";
  return "aguardando";
}
