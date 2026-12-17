/** Inscrições em eventos: tipos e regras puras. */
import type { Evento, PerguntaInscricao } from "./conteudo";

export type Respostas = Record<string, string | string[]>;
/** membroId: a pessoa também usa o app (foi escolhida no rol de membros). */
export type PessoaInscrita = { nome: string; idade?: number; eu?: boolean; membroId?: string; respostas?: Respostas };
export type Inscricao = { id: string; membroId: string; nome: string; celular: string; pessoas: PessoaInscrita[]; criadoEm: string; chegou?: string; respostas?: Respostas };

export const TIPOS_PERGUNTA: Record<PerguntaInscricao["tipo"], string> = {
  curta: "Resposta curta", longa: "Parágrafo", escolha: "Uma opção", varias: "Várias opções", simnao: "Sim ou não", data: "Data", numero: "Número", aceite: "Termo de aceite",
};

/** Confere as respostas de um conjunto de perguntas; devolve só o que vale guardar. */
export function conferirRespostas(perguntas: PerguntaInscricao[], r: Respostas | undefined, quem?: string): Respostas {
  const fora: Respostas = {};
  const de = quem ? ` (${quem})` : "";
  for (const p of perguntas) {
    const v = r?.[p.id];
    const vazio = v === undefined || v === "" || (Array.isArray(v) && !v.length);
    if (vazio) { if (p.obrigatoria) throw new Error(`Responda: ${p.texto}${de}`); continue; }
    if (p.tipo === "varias") {
      const l = (Array.isArray(v) ? v : [v]).map(String).filter((x) => p.opcoes?.includes(x));
      if (!l.length && p.obrigatoria) throw new Error(`Escolha ao menos uma opção: ${p.texto}${de}`);
      if (l.length) fora[p.id] = l;
      continue;
    }
    const t = String(Array.isArray(v) ? v[0] : v).trim();
    if (p.tipo === "escolha" && !p.opcoes?.includes(t)) throw new Error(`Escolha uma opção: ${p.texto}${de}`);
    if (p.tipo === "simnao" && t !== "Sim" && t !== "Não") throw new Error(`Responda sim ou não: ${p.texto}${de}`);
    if (p.tipo === "aceite" && t !== "Sim") { if (p.obrigatoria) throw new Error(`É preciso aceitar: ${p.texto}`); continue; }
    if (p.tipo === "data" && !/^\d{4}-\d{2}-\d{2}$/.test(t)) throw new Error(`Data inválida: ${p.texto}${de}`);
    if (p.tipo === "numero" && !/^-?\d+([.,]\d+)?$/.test(t)) throw new Error(`Número inválido: ${p.texto}${de}`);
    fora[p.id] = t.slice(0, p.tipo === "longa" ? 800 : 200);
  }
  return fora;
}

/** Texto de uma resposta para a lista e a planilha. */
export const textoResposta = (v: string | string[] | undefined) => (v === undefined ? "" : Array.isArray(v) ? v.join(", ") : /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : v);

export function inscricoesAbertas(e: Evento, hoje: string) {
  const c = e.inscricoes;
  return !!c?.ativo && (c.ate ? hoje <= c.ate : hoje <= (e.dataFim || e.data));
}
/** quantos pagam numa inscrição */
export const pagantes = (e: Evento, p: PessoaInscrita[]) => p.filter((x) => !(e.inscricoes?.gratisAte && x.idade !== undefined && x.idade <= e.inscricoes.gratisAte)).length;
