/** Ao vivo: transmissões do canal da igreja no YouTube (os dados vêm do servidor, que guarda a chave). */
import { chamar } from "@/lib/api";

export type VideoYt = { id: string; titulo: string; publicado: string; thumb: string; duracao: number };
export type AoVivoApp = {
  aoVivo: VideoYt | null;
  agendado: (VideoYt & { inicio: string }) | null;
  recentes: VideoYt[];
  /** onde começa e termina a mensagem de cada culto (marcado no painel) */
  cortes?: Record<string, { inicio: number; fim: number }>;
  canal: string;
  verificadoEm: string;
};

export const carregarAoVivo = () => chamar<AoVivoApp>("aoVivo");
export const linkYoutube = (id: string) => `https://www.youtube.com/watch?v=${id}`;
/** "Hoje, 19h30", "Domingo, 18h", "20/12, 9h" */
export function quandoComeca(iso: string) {
  const d = new Date(iso);
  const b = new Date(d.getTime() - 3 * 3600_000);
  const hoje = new Date(Date.now() - 3 * 3600_000);
  const dias = Math.round((Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate()) - Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate())) / 864e5);
  const h = `${b.getUTCHours()}h${b.getUTCMinutes() ? String(b.getUTCMinutes()).padStart(2, "0") : ""}`;
  const sem = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"][b.getUTCDay()];
  if (dias === 0) return `Hoje, ${h}`;
  if (dias === 1) return `Amanhã, ${h}`;
  if (dias > 1 && dias < 7) return `${sem}, ${h}`;
  return `${String(b.getUTCDate()).padStart(2, "0")}/${String(b.getUTCMonth() + 1).padStart(2, "0")}, ${h}`;
}
export function duracaoTexto(s: number) {
  if (!s) return "";
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}h${String(m).padStart(2, "0")}` : `${m} min`;
}
