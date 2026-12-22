/** Escola Bíblica Dominical no app: presença, sala, lição e (coordenação) a chamada. */
import { chamar } from "./api";

export type SalaEbdApp = { id: string; nome: string; descricao: string; faixa: string; licao: { revista: string; numero: string; titulo: string; texto: string; pdf: string; em: string } | null };
export type DadosEbd = {
  salas: SalaEbdApp[];
  minhaSala: string | null;
  sugerida: string | null;
  hoje: { domingo: boolean; aberta: boolean; data: string; dias: string; janela: { inicio: string; fim: string } | null; presenca: { em: string; via: "local" | "qr" | "manual"; sala: string } | null };
  historico: { data: string; presente: boolean }[];
  coordena: boolean;
  professorDe: string[];
  raio: number;
};
export type ChamadaApp = {
  domingo: string; anterior: string; proxima: string | null; total: number; semSala: number;
  salas: { id: string; nome: string; faixa: string; professores: string[]; presentes: number; alunos: { id: string; nome: string; foto: string; presente: boolean; em: string | null; via: "local" | "qr" | "manual" | null; por: string | null; visitante: boolean }[] }[];
};

export const carregarEbd = () => chamar<DadosEbd>("ebd");
export const presencaPorLocal = (lat: number, lng: number, precisao: number | null, salaId?: string) =>
  chamar<{ ok: true; em: string; sala: string }>("ebdPresenca", { via: "local", lat, lng, precisao: precisao ?? undefined, salaId });
export const presencaPorQr = (codigo: string) => chamar<{ ok: true; em: string; sala: string }>("ebdPresenca", { via: "qr", codigo });
export const carregarChamada = (domingo = "") => chamar<ChamadaApp>("ebdChamada", { domingo });
export const pdfChamada = (domingo: string) => chamar<{ url: string }>("ebdChamadaPdf", { domingo });
export const marcarPresenca = (domingo: string, membroId: string, presente: boolean, salaId?: string) => chamar<{ ok: true }>("ebdMarcar", { domingo, membroId, presente, salaId });
export const salvarLicao = (salaId: string, d: { revista: string; numero: string; titulo: string; texto: string }) => chamar<{ ok: true }>("ebdLicao", { salaId, ...d });

/** O código que vem no QR Code da sala (endereço …/ebd?c=CODIGO, ou só o código). */
export function codigoDoQr(t: string) {
  const m = t.match(/[?&]c=([A-Za-z0-9_-]{8,40})/);
  if (m) return decodeURIComponent(m[1]!);
  return /^[A-Za-z0-9_-]{8,40}$/.test(t.trim()) ? t.trim() : null;
}
export const horaEbd = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
export const dataCurtaEbd = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const nomeDiaEbd = (dia: string) => DIAS[new Date(`${dia}T12:00:00Z`).getUTCDay()]!;
