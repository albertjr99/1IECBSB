/** Reuniões online (vídeo em grupo dentro do app). */
import { API, chamar } from "./api";

export type PessoaReuniao = { id: string; nome: string; foto?: string };
export type ReuniaoApp = {
  id: string; titulo: string; descricao: string; inicio: string; fim: string; duracaoMin: number;
  criador: PessoaReuniao; souCriador: boolean; publico: boolean; convidados: PessoaReuniao[]; cancelada: boolean;
  /** só para quem marcou: código do link para entrar pela web */
  convite?: string;
};
export type ListaReunioes = { reunioes: ReuniaoApp[]; podeCriar: boolean; configurado: boolean; agora: string };

export const carregarReunioes = () => chamar<ListaReunioes>("reunioes");
export const criarReuniao = (d: { titulo: string; descricao?: string; inicio: string; duracaoMin: number; publico: boolean; convidados: string[] }) => chamar<{ id: string }>("reuniaoCriar", d);
export const cancelarReuniao = (id: string) => chamar<{ ok: true }>("reuniaoCancelar", { id });
export const linkReuniao = (id: string, ativar: boolean) => chamar<{ convite: string | null }>("reuniaoLink", { id, ativar });
/** Link para entrar pelo navegador (quem tiver o link entra com o nome que digitar). */
export const linkWeb = (id: string, convite: string) => `${API}/sala/${id}?c=${encodeURIComponent(convite)}`;
export type Entrada = { url: string; dominios: string[]; titulo: string } | { cedo: true; liberaEm: string };
export const entrarReuniao = (id: string) => chamar<Entrada>("reuniaoEntrar", { id });

/** Página da sala com a identidade da igreja; o link individual vai no fragmento (#), que não sai do aparelho. */
export function paginaDaSala(url: string, titulo: string) {
  const [sala, q] = url.split("?");
  const token = new URLSearchParams(q ?? "").get("t") ?? "";
  return `${API}/reuniao-sala.html#${new URLSearchParams({ u: sala!, t: token, n: titulo }).toString()}`;
}

const SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const br = (iso: string) => new Date(new Date(iso).getTime() - 3 * 3600_000);
export const horaReuniao = (iso: string) => { const d = br(iso); return `${d.getUTCHours()}h${d.getUTCMinutes() ? String(d.getUTCMinutes()).padStart(2, "0") : ""}`; };
export const diaReuniao = (iso: string) => { const d = br(iso); return `${SEMANA[d.getUTCDay()]}, ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`; };

/** "agora" (sala aberta), "breve" (abre em até 15 min), "futura" ou "passou". */
export function situacaoReuniao(r: ReuniaoApp, agora = Date.now()): "agora" | "breve" | "futura" | "passou" {
  const ini = Date.parse(r.inicio), fim = Date.parse(r.fim);
  if (agora > fim + 30 * 60000) return "passou";
  if (agora >= ini - (r.souCriador ? 30 : 15) * 60000) return "agora";
  if (ini - agora <= 60 * 60000) return "breve";
  return "futura";
}
