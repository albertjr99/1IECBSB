/** Escalas dos ministérios: chamadas ao servidor, tipos das telas e lembretes no aparelho. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { chamar } from "./api";
import type { Funcao, Indisponibilidade, ItemRoteiro, MinisterioApp, Musica, PrefsEscala, Resposta, Serie, TemaEscala } from "./escalas-regras";

export * from "./escalas-regras";

export type VagaVista = {
  id: string; funcaoId: string; funcao: string; membroId?: string; nome?: string; foto?: string; resposta: Resposta; motivo?: string; respondidoEm?: string;
  troca?: { para: string; paraNome: string; pedidoEm: string }; sugerida?: boolean;
};
export type EscalaVista = {
  id: string; ministerioId: string; ministerio: string; icone: string; titulo: string; inicio: string; local?: string; observacoes?: string;
  situacao: "rascunho" | "publicada"; serieId?: string; vagas: VagaVista[]; roteiro: ItemRoteiro[]; musicas: Musica[]; traje?: string; tema?: TemaEscala;
  minhas: string[]; confirmados: number; preenchidas: number; total: number; historico?: { em: string; quem: string; o: string }[];
  /** pode editar as músicas: líder, ou o(a) ministro(a) escalado(a) */
  podeRepertorio?: boolean;
};
export type MeuMinisterio = { id: string; nome: string; icone: string; lider: boolean; repertorio?: boolean; funcoes: string[]; pessoas: number; rascunhos: number; recusas: number };
export type PedidoTroca = { escalaId: string; vagaId: string; de: string; funcao: string; ministerio: string; titulo: string; inicio: string; pedidoEm: string };
export type AvisoEscala = { id: string; tipo: "troca" | "escalado" | "lembrete" | "troca-minha" | "recusa" | "lider"; titulo: string; sub: string; em: string; novo: boolean; escalaId?: string; vagaId?: string };
export type InicioEscalas = {
  ministerios: MeuMinisterio[]; proximas: EscalaVista[]; recentes: EscalaVista[]; pendentes: number; ausencias: Indisponibilidade[];
  prefs?: Required<PrefsEscala>; conjuge?: string | null; diasCulto?: { dia: string; titulo: string }[];
  pedidosTroca?: PedidoTroca[]; avisos?: AvisoEscala[]; plantao?: boolean;
  /** ministérios que a pessoa lidera: pendências e preenchimento do mês (área do líder) */
  lideranca?: Lideranca[];
};
export type PendenciaLider = { tipo: "recusa" | "vazia" | "troca" | "rascunho"; escalaId: string; titulo: string; inicio: string; funcao: string; nome: string };
export type Lideranca = {
  id: string; nome: string; icone: string; repertorio: boolean; pessoas: number;
  mes: { escalas: number; preenchidas: number; total: number; confirmadas: number };
  pendencias: PendenciaLider[];
  naoConfirmaram?: { escalaId: string; titulo: string; inicio: string; funcao: string; membroId: string; nome: string; foto?: string }[];
  equipe?: { membroId: string; nome: string; foto?: string; lider: boolean }[];
  enviadas?: { id: string; texto: string; em: string; deNome: string; pessoas: number }[];
};
export const notificarEquipe = (ministerioId: string, para: string[] | "todos", texto: string) =>
  chamar<{ pessoas: number; aparelhos: number }>("escalaNotificar", { ministerioId, para, texto });
export type Candidato = { membroId: string; nome: string; foto?: string; ok: boolean; motivo: string; vezesMes: number; melhor?: boolean };
export type PessoaPlantao = { vagaId: string; funcao: string; membroId?: string; nome?: string; foto?: string; resposta: Resposta };
export type Plantao = {
  dia: string; ehHoje: boolean; cultos: { inicio: string; titulo: string }[];
  grupos: { escalaId: string; ministerio: string; icone: string; titulo: string; inicio: string; pessoas: PessoaPlantao[] }[];
  total: number; confirmados: number; avisadoEm: string | null;
};
export type VerEscala = { escala: EscalaVista; ministerio: { id: string; nome: string; icone: string; repertorio: boolean; funcoes: Funcao[] }; lider: boolean; alertas: Record<string, string[]>; repetidas?: { id: string; titulo: string; situacao: "rascunho" | "publicada" }[] };
export type PessoaEquipe = { membroId: string; nome: string; foto?: string; lider: boolean; funcoes: string[]; funcoesNomes: string[]; vezes90: number; ultima?: string; faltas: number };
export type DadosMinisterio = {
  ministerio: MinisterioApp; equipe: PessoaEquipe[]; escalas: EscalaVista[]; series: Serie[];
  ausencias: (Indisponibilidade & { nome: string })[]; membrosIgreja: { id: string; nome: string; foto?: string }[]; musicasUsadas: (Musica & { vezes: number })[];
  /** ministério com crianças: quem está sem certidão válida a partir de `desde` não pode ser escalado */
  exigeCertidao?: boolean; bloqueios?: { membroId: string; desde: string; motivo: string }[];
  /** administrador do app (Albert e Renan): também muda a liderança */
  souAdmin?: boolean;
};
export type MinisterioAdmin = { id: string; nome: string; icone: string; pessoas: number; funcoes: number; lideres: string[]; semFuncao: number; rascunhos: number; vagasAbertas: number; proxima: { id: string; titulo: string; inicio: string } | null };
export const carregarMinisteriosAdmin = () => chamar<{ ministerios: MinisterioAdmin[] }>("ministeriosAdmin");

export const carregarEscalas = () => chamar<InicioEscalas>("escalas");
export const verEscala = (id: string) => chamar<VerEscala>("escala", { id });
export const responderEscala = (id: string, vagaId: string, resposta: Resposta, motivo?: string) => chamar<{ ok: true }>("escalaResponder", { id, vagaId, resposta, motivo });
export const marcarAusencia = (de: string, ate: string, motivo?: string) => chamar<{ ok: true }>("ausencia", { de, ate, motivo });
export const removerAusencia = (id: string) => chamar<{ ok: true }>("ausenciaRemover", { id });
export const carregarMinisterio = (id: string) => chamar<DadosMinisterio>("ministerio", { id });
export type EquipeVer = { ministerio: { id: string; nome: string; icone: string }; funcoes: string[]; pessoas: { membroId: string; nome: string; foto?: string; lider: boolean; eu: boolean; funcoes: string[] }[]; souLider: boolean };
export const carregarEquipeVer = (id: string) => chamar<EquipeVer>("equipeVer", { id });
export const salvarEscala = (d: unknown) => chamar<{ id: string; situacao: "rascunho" | "publicada" }>("escalaSalvar", d);
export const excluirEscala = (id: string) => chamar<{ ok: true }>("escalaExcluir", { id });
export const salvarSerie = (d: unknown) => chamar<{ id: string }>("serieSalvar", d);
export const excluirSerie = (id: string) => chamar<{ ok: true }>("serieExcluir", { id });
export const salvarEquipe = (d: unknown) => chamar<{ ok: true }>("equipe", d);
export const salvarPrefs = (d: PrefsEscala) => chamar<{ ok: true }>("escalaPrefs", d);
export const salvarDias = (mes: string, dias: string[]) => chamar<{ ok: true }>("escalaDias", { mes, dias });
export const trocaCandidatos = (id: string, vagaId: string) => chamar<{ candidatos: Candidato[] }>("trocaCandidatos", { id, vagaId });
export const pedirTroca = (id: string, vagaId: string, para: string) => chamar<{ ok: true }>("trocaPedir", { id, vagaId, para });
export const cancelarTroca = (id: string, vagaId: string) => chamar<{ ok: true }>("trocaCancelar", { id, vagaId });
export const responderTroca = (id: string, vagaId: string, aceitar: boolean) => chamar<{ ok: true }>("trocaResponder", { id, vagaId, aceitar });
export const candidatosVaga = (id: string, vagaId: string) => chamar<{ candidatos: Candidato[] }>("candidatos", { id, vagaId });
export const gradeVaga = (id: string, vagaId: string, membroId: string | null) => chamar<{ ok: true }>("gradeVaga", { id, vagaId, membroId });
export const sugerirMes = (ministerioId: string, mes: string) => chamar<{ preenchidas: number }>("sugerirMes", { ministerioId, mes });
export const publicarMes = (ministerioId: string, mes: string) => chamar<{ escalas: number; pessoas: number }>("publicarMes", { ministerioId, mes });
export const salvarPreparo = (d: { id: string; musicas?: Musica[]; traje?: string; tema?: TemaEscala | null }) => chamar<{ ok: true }>("preparo", d);

// ─── datas digitadas (dd/mm/aaaa e hh:mm) ───
export function mascaraData(t: string) {
  const d = t.replace(/\D/g, "").slice(0, 8);
  return d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}
export function mascaraHora(t: string) {
  const d = t.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d;
}
/** "dd/mm/aaaa" → "aaaa-mm-dd" (ou "" se inválida). */
export function dataDigitada(t: string) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t.trim());
  if (!m) return "";
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(`${iso}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : "";
}
export const horaValida = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

// ─── lembretes no aparelho: 6 dias, 2 dias e 2 horas antes de cada escala minha ───
// Agendados no próprio celular (funcionam no APK mesmo sem o serviço de push).
// Mesmos horários do servidor (src/server/lembretes-escala.ts): D-6 e D-2 às 9h
// de Brasília, e 2h antes do culto. As contas usam o instante absoluto, então o
// aviso sai na hora certa mesmo com o celular em outro fuso.
const CHAVE = "lembretes:escalas:v2";
const H = 3600e3;
async function mapa(): Promise<Record<string, string>> {
  try { return JSON.parse((await AsyncStorage.getItem(CHAVE)) ?? "{}"); } catch { return {}; }
}
/** Partes de um instante no horário de Brasília (UTC−3, sem horário de verão). */
const brt = (t: number) => { const d = new Date(t - 3 * H); return { dia: d.getUTCDate(), mes: d.getUTCMonth() + 1, sem: d.getUTCDay(), h: d.getUTCHours(), min: d.getUTCMinutes(), iso: d.toISOString().slice(0, 10) }; };
const DIAS_SEM = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const p2 = (n: number) => String(n).padStart(2, "0");
const horaCurta = (t: number) => { const b = brt(t); return `${b.h}h${b.min ? p2(b.min) : ""}`; };
/** 9h de Brasília do dia do culto menos n dias. */
const noveHoras = (inicio: number, n: number) => { const [a, m, d] = brt(inicio).iso.split("-").map(Number); return Date.UTC(a!, m! - 1, d! - n, 12, 0); };

function lembretes(e: EscalaVista, funcoes: string, pendente: boolean) {
  const t = new Date(e.inicio).getTime();
  const b = brt(t);
  const quando = `${DIAS_SEM[b.sem]}, ${p2(b.dia)}/${p2(b.mes)}, às ${horaCurta(t)}`;
  const conf = pendente ? " Falta confirmar no app." : "";
  return [
    { marco: "6d", em: noveHoras(t, 6), title: `Faltam 6 dias · ${e.ministerio}`, body: `Você serve ${quando}: ${funcoes} no ${e.titulo}.${conf}` },
    { marco: "2d", em: noveHoras(t, 2), title: `Depois de amanhã você serve · ${e.ministerio}`, body: `${quando[0]!.toUpperCase()}${quando.slice(1)}: ${funcoes} no ${e.titulo}.${conf || " Contamos com você!"}` },
    { marco: "2h", em: t - 2 * H, title: `Daqui a 2 horas · ${e.ministerio}`, body: `Às ${horaCurta(t)}: ${funcoes} no ${e.titulo}${e.local ? ` (${e.local})` : ""}. Até já!${pendente ? " Você ainda não confirmou." : ""}` },
  ];
}

/** Agenda (ou desfaz) os lembretes conforme as escalas atuais. Silencioso: sem permissão, não faz nada. */
export async function sincronizarLembretes(proximas: EscalaVista[]) {
  if (Platform.OS === "web") return; // no iPhone (tela de início) quem avisa é o servidor
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") return;
    // lembretes da versão anterior (só 2h antes): troca pelos novos
    const antigos = JSON.parse((await AsyncStorage.getItem("lembretes:escalas")) ?? "{}") as Record<string, string>;
    for (const nid of Object.values(antigos)) await Notifications.cancelScheduledNotificationAsync(nid).catch(() => {});
    await AsyncStorage.removeItem("lembretes:escalas");

    const m = await mapa();
    const agora = Date.now();
    const quer = new Map<string, { em: number; title: string; body: string; id: string }>();
    for (const e of proximas) {
      const minhas = e.vagas.filter((v) => e.minhas.includes(v.id) && v.resposta !== "recusado");
      if (!minhas.length) continue;
      const pend = minhas.some((v) => v.resposta === "pendente");
      for (const l of lembretes(e, minhas.map((v) => v.funcao).join(" e "), pend)) {
        // a chave muda se mudar data, função ou a resposta: aí o aviso é refeito
        if (l.em > agora + 60e3) quer.set(`${e.id}@${e.inicio}#${l.marco}#${pend ? "p" : "c"}#${minhas.map((v) => v.funcaoId).join(",")}`, { ...l, id: e.id });
      }
    }
    for (const [k, nid] of Object.entries(m)) if (!quer.has(k)) { await Notifications.cancelScheduledNotificationAsync(nid).catch(() => {}); delete m[k]; }
    for (const [k, l] of quer) {
      if (m[k]) continue;
      m[k] = await Notifications.scheduleNotificationAsync({
        content: { title: l.title, body: l.body, data: { tela: "escala", id: l.id }, sound: "default", color: "#00436F" },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: l.em, channelId: "avisos" },
      });
    }
    await AsyncStorage.setItem(CHAVE, JSON.stringify(m));
  } catch { /* lembrete é cortesia: nunca atrapalha a tela */ }
}

/** Ao abrir o app (e ao voltar para ele), atualiza os lembretes do aparelho. No máximo a cada 15 min. */
let ultimaSincronia = 0;
export async function sincronizarLembretesAgora() {
  if (Platform.OS === "web" || Date.now() - ultimaSincronia < 15 * 60e3) return;
  ultimaSincronia = Date.now();
  try { const r = await carregarEscalas(); await sincronizarLembretes(r.proximas); } catch { ultimaSincronia = 0; }
}
