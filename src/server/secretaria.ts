/**
 * Secretaria — armazenamento. Fichas, certidões e agenda ficam em chaves
 * próprias, separadas do cadastro do app, e só saem por funções que exigem a
 * área "secretaria" (ou a liderança do ministério, no caso das certidões).
 * O PDF de cada certidão fica numa chave só dele: a lista nunca carrega arquivos.
 */
import { apagar, gravar, ler } from "./armazem";
import { situacaoCertidoes, type Agenda, type Certidao, type ConviteFicha, type Ficha } from "@/lib/secretaria";

export const ANO_AGENDA = 2027;

export async function lerFichas(): Promise<Ficha[]> { return (await ler<Ficha[]>("secretaria:fichas")) ?? []; }
export async function gravarFichas(l: Ficha[]) { await gravar("secretaria:fichas", l); }

export async function lerCertidoes(): Promise<Certidao[]> { return (await ler<Certidao[]>("secretaria:certidoes")) ?? []; }
export async function gravarCertidoes(l: Certidao[]) { await gravar("secretaria:certidoes", l); }

const chaveArquivo = (id: string) => `secretaria:certidao-arq:${id}`;
export async function lerArquivoCertidao(id: string) { return ler<{ tipo: string; base64: string }>(chaveArquivo(id)); }
export async function gravarArquivoCertidao(id: string, a: { tipo: string; base64: string }) { await gravar(chaveArquivo(id), a); }
export async function apagarArquivoCertidao(id: string) { await apagar(chaveArquivo(id)); }

let oficialConferida = false;
export async function lerAgenda(ano = ANO_AGENDA): Promise<Agenda> {
  const a = (await ler<Agenda>(`secretaria:agenda:${ano}`)) ?? { ano, eventos: [], pedidos: [] };
  // uma vez só: o calendário oficial do pastor entra no lugar dos fictícios
  if (ano === 2027 && !oficialConferida) {
    const { VERSAO_AGENDA_OFICIAL, aplicarAgendaOficial } = await import("./agenda-oficial-2027");
    const chave = "secretaria:agenda:oficial";
    if ((await ler<string>(chave)) !== VERSAO_AGENDA_OFICIAL) {
      const nova = aplicarAgendaOficial(a);
      await gravarAgenda(nova);
      await gravar(chave, VERSAO_AGENDA_OFICIAL);
      oficialConferida = true;
      return nova;
    }
    oficialConferida = true;
  }
  return a;
}
export async function gravarAgenda(a: Agenda) { await gravar(`secretaria:agenda:${a.ano}`, a); }

/** Quem não pode servir com crianças no dia `dia` (aaaa-mm-dd), entre `ids`. */
export async function semCertidaoValida(ids: string[], dia: string): Promise<Set<string>> {
  const certs = await lerCertidoes();
  return new Set(ids.filter((id) => !situacaoCertidoes(certs, id, dia).habilitado));
}

export async function lerConvites(): Promise<ConviteFicha[]> { return (await ler<ConviteFicha[]>("secretaria:convites")) ?? []; }
export async function gravarConvites(l: ConviteFicha[]) { await gravar("secretaria:convites", l.slice(-500)); }
