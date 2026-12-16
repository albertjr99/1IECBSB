/**
 * Visitas registradas pela recepcionista do site. Ficam na Secretaria
 * (secretaria e pastores) e avisam no app quem estiver marcado para receber.
 */
import { ler, gravar, registrar } from "./armazem";
import type { Visita } from "@/lib/visitas";

const CHAVE = "visitas:lista";
const CHAVE_AVISAR = "visitas:avisar";

export async function lerVisitas(): Promise<Visita[]> {
  return (await ler<Visita[]>(CHAVE)) ?? [];
}
export async function gravarVisitas(l: Visita[]) {
  await gravar(CHAVE, l.slice(0, 3000));
}

/** Membros do app que recebem o aviso. Sem escolha salva: quem tem o mesmo nome de um pastor ou da secretaria no painel. */
export async function quemAvisar(): Promise<{ ids: string[]; automatico: boolean }> {
  const salvo = await ler<string[]>(CHAVE_AVISAR);
  if (salvo) return { ids: salvo, automatico: false };
  const { listarUsuarios } = await import("./auth");
  const { lerMembros } = await import("./membros");
  const sem = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/^(pr|pb|dc|dca|rev)\.?\s+/, "").split(/\s+/).filter(Boolean);
  const alvos = (await listarUsuarios()).filter((u) => u.papel === "pastor" || u.papel === "secretaria").map((u) => sem(u.nome));
  const ids = (await lerMembros()).filter((m) => m.situacao === "ativo" && !m.exemplo).filter((m) => {
    const n = sem(m.nome);
    return alvos.some((a) => a.length >= 2 && n[0] === a[0] && n.at(-1) === a.at(-1));
  }).map((m) => m.id);
  return { ids, automatico: true };
}
export async function definirQuemAvisar(ids: string[] | null) {
  await gravar(CHAVE_AVISAR, ids);
}

const limitar = (t: unknown, n: number) => (typeof t === "string" ? t.replace(/[<>]/g, "").trim().slice(0, n) : "");

export async function novaVisita(d: Partial<Visita>): Promise<Visita> {
  const v: Visita = {
    id: `vis-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    tipo: d.tipo === "contato" ? "contato" : "visita",
    nome: limitar(d.nome, 80),
    celular: limitar(d.celular, 30),
    email: limitar(d.email, 120),
    data: /^\d{4}-\d{2}-\d{2}$/.test(d.data ?? "") ? d.data! : "",
    culto: limitar(d.culto, 80),
    pessoas: Math.min(20, Math.max(1, Math.round(Number(d.pessoas) || 1))),
    criancas: Boolean(d.criancas),
    mensagem: limitar(d.mensagem, 1200),
    para: limitar(d.para, 60) || undefined,
    forma: limitar(d.forma, 60) || undefined,
    assunto: limitar(d.assunto, 80) || undefined,
    origem: d.origem === "contato" ? "contato" : d.origem === "qr" ? "qr" : "recepcao",
    ...(d.origem === "qr" ? { primeiraVez: Boolean(d.primeiraVez), oracao: Boolean(d.oracao), querMensagem: d.querMensagem !== false } : {}),
    situacao: "nova",
    obs: "",
    criadoEm: new Date().toISOString(),
  };
  if (v.nome.length < 2) throw new Error("Informe o seu nome.");
  if (!v.celular.replace(/\D/g, "").match(/^\d{10,13}$/) && !/^\S+@\S+\.\S+$/.test(v.email)) throw new Error("Informe um celular ou e-mail para contato.");
  const l = await lerVisitas();
  // o mesmo pedido enviado duas vezes seguidas não duplica
  if (l.some((x) => x.nome === v.nome && x.celular === v.celular && x.tipo === v.tipo && Date.now() - Date.parse(x.criadoEm) < 10 * 60_000)) return l.find((x) => x.nome === v.nome)!;
  await gravarVisitas([v, ...l]);
  await registrar(v.origem === "qr" ? "Cartão do visitante (QR)" : "Recepcionista do site", v.tipo === "visita" ? "Visita registrada" : "Pedido de contato", v.nome).catch(() => {});
  try {
    const { enviarPush } = await import("./push");
    const { ids } = await quemAvisar();
    if (ids.length) {
      const quando = v.data ? ` para ${v.data.slice(8, 10)}/${v.data.slice(5, 7)}${v.culto ? ` (${v.culto})` : ""}` : "";
      await enviarPush(ids, v.origem === "qr"
        ? { titulo: v.primeiraVez ? "Visitante no culto (primeira vez)" : "Visitante no culto", texto: `${v.nome} deixou o contato pelo QR do culto${v.oracao ? " e pediu oração" : ""}.`, dados: { tipo: "visita", tela: "painel", url: "https://1iecbsb.vercel.app/admin?ir=visitantes", id: v.id } }
        : v.tipo === "visita"
        ? { titulo: "Nova visita pelo site", texto: `${v.nome} quer visitar a igreja${quando}${v.pessoas > 1 ? `, com ${v.pessoas} pessoas` : ""}.`, dados: { tipo: "visita", tela: "painel", url: "https://1iecbsb.vercel.app/admin?ir=visitantes", id: v.id } }
        : { titulo: v.para ? `Pedido de atendimento: ${v.para}` : "Pedido de contato pelo site", texto: `${v.nome}${v.para ? ` quer falar com: ${v.para}` : " pediu que alguém da igreja entre em contato"}${v.forma ? ` (${v.forma.toLowerCase()})` : ""}${v.assunto ? ` · ${v.assunto}` : ""}.`, dados: { tipo: "visita", tela: "painel", url: "https://1iecbsb.vercel.app/admin?ir=visitantes", id: v.id } });
    }
  } catch (e) { console.error("[visitas] push", e); }
  return v;
}
