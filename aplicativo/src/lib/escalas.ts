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
export type MeuMinisterio = { id: string; nome: string; icone: string; lider: boolean; funcoes: string[]; pessoas: number; rascunhos: number; recusas: number };
export type PedidoTroca = { escalaId: string; vagaId: string; de: string; funcao: string; ministerio: string; titulo: string; inicio: string; pedidoEm: string };
export type AvisoEscala = { id: string; tipo: "troca" | "escalado" | "lembrete" | "troca-minha" | "recusa"; titulo: string; sub: string; em: string; novo: boolean; escalaId?: string; vagaId?: string };
export type InicioEscalas = {
  ministerios: MeuMinisterio[]; proximas: EscalaVista[]; recentes: EscalaVista[]; pendentes: number; ausencias: Indisponibilidade[];
  prefs?: Required<PrefsEscala>; conjuge?: string | null; diasCulto?: { dia: string; titulo: string }[];
  pedidosTroca?: PedidoTroca[]; avisos?: AvisoEscala[]; plantao?: boolean;
};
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
};

export const carregarEscalas = () => chamar<InicioEscalas>("escalas");
export const verEscala = (id: string) => chamar<VerEscala>("escala", { id });
export const responderEscala = (id: string, vagaId: string, resposta: Resposta, motivo?: string) => chamar<{ ok: true }>("escalaResponder", { id, vagaId, resposta, motivo });
export const marcarAusencia = (de: string, ate: string, motivo?: string) => chamar<{ ok: true }>("ausencia", { de, ate, motivo });
export const removerAusencia = (id: string) => chamar<{ ok: true }>("ausenciaRemover", { id });
export const carregarMinisterio = (id: string) => chamar<DadosMinisterio>("ministerio", { id });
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
export const carregarPlantao = () => chamar<Plantao>("plantao");
export const avisarLideresPlantao = () => chamar<{ lideres: number }>("plantaoAvisar");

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

// ─── lembrete no aparelho: 2 horas antes de cada escala minha ───
const CHAVE = "lembretes:escalas";
async function mapa(): Promise<Record<string, string>> {
  try { return JSON.parse((await AsyncStorage.getItem(CHAVE)) ?? "{}"); } catch { return {}; }
}

/** Agenda (ou desfaz) os lembretes conforme as escalas atuais. Silencioso: sem permissão, não faz nada. */
export async function sincronizarLembretes(proximas: EscalaVista[]) {
  if (Platform.OS === "web") return;
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") return;
    const m = await mapa();
    const quer = new Map<string, EscalaVista>();
    for (const e of proximas) {
      const minhas = e.vagas.filter((v) => e.minhas.includes(v.id) && v.resposta !== "recusado");
      const t = new Date(e.inicio).getTime() - 2 * 3600e3;
      if (minhas.length && t > Date.now()) quer.set(`${e.id}@${e.inicio}`, e);
    }
    for (const [k, nid] of Object.entries(m)) if (!quer.has(k)) { await Notifications.cancelScheduledNotificationAsync(nid).catch(() => {}); delete m[k]; }
    for (const [k, e] of quer) {
      if (m[k]) continue;
      const funcoes = e.vagas.filter((v) => e.minhas.includes(v.id)).map((v) => v.funcao).join(", ");
      m[k] = await Notifications.scheduleNotificationAsync({
        content: { title: `Daqui a 2 horas: ${e.ministerio}`, body: `${e.titulo} (${funcoes}). Bom serviço!`, data: { tela: "escala", id: e.id }, sound: "default" },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(e.inicio).getTime() - 2 * 3600e3, channelId: "avisos" },
      });
    }
    await AsyncStorage.setItem(CHAVE, JSON.stringify(m));
  } catch { /* lembrete é cortesia: nunca atrapalha a tela */ }
}
