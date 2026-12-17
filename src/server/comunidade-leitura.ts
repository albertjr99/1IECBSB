/**
 * Comunidade da leitura anual: quem entrar aparece para os outros com a foto,
 * se já leu hoje e os dias seguidos. Dá para lembrar quem ainda não leu (uma
 * notificação por pessoa, por dia, de cada um).
 */
import { ler, gravar } from "./armazem";

type Comunidade = { membros: { id: string; desde: string }[]; lembretes: { de: string; para: string; dia: string }[] };
const CHAVE = "leitura:comunidade";
type Guardada = { planoId: string; diasFeitos: string[]; resumo?: { plano: string; dia: number; data?: string; hojeFeito?: boolean } };

async function lerComunidade(): Promise<Comunidade> { return (await ler<Comunidade>(CHAVE)) ?? { membros: [], lembretes: [] }; }

function diaAntes(dia: string) { const t = new Date(`${dia}T12:00:00Z`); t.setUTCDate(t.getUTCDate() - 1); return t.toISOString().slice(0, 10); }
export function leuHoje(g: Guardada | undefined, hoje: string) {
  if (!g) return false;
  return g.resumo?.data ? g.resumo.data === hoje && Boolean(g.resumo.hojeFeito) : g.diasFeitos.includes(hoje);
}
function seguidos(g: Guardada | undefined, hoje: string) {
  if (!g) return 0;
  const d = new Set(g.diasFeitos);
  let n = 0; let x = d.has(hoje) ? hoje : diaAntes(hoje);
  while (d.has(x)) { n++; x = diaAntes(x); }
  return n;
}

export async function verComunidade(euId: string) {
  const { lerMembros } = await import("./membros");
  const { versaoDaFoto } = await import("./fotos-membros");
  const { diaBrasilia } = await import("@/lib/datas");
  const hoje = diaBrasilia();
  const c = await lerComunidade();
  const planos = (await ler<Record<string, Guardada>>("leitura-planos")) ?? {};
  const membros = new Map((await lerMembros()).filter((m) => m.situacao === "ativo").map((m) => [m.id, m]));
  const lembradosPorMim = new Set(c.lembretes.filter((l) => l.de === euId && l.dia === hoje).map((l) => l.para));
  const pessoas = c.membros.filter((x) => membros.has(x.id)).map((x) => {
    const m = membros.get(x.id)!;
    const g = planos[x.id];
    return {
      id: x.id, nome: m.nome, foto: m.foto ? versaoDaFoto(m.foto) : undefined, eu: x.id === euId,
      leu: leuHoje(g, hoje), seguidos: seguidos(g, hoje), temPlano: Boolean(g),
      plano: g?.resumo?.plano ?? null, dia: g?.resumo?.dia ?? null,
      lembrado: lembradosPorMim.has(x.id),
      vezesLembrado: c.lembretes.filter((l) => l.para === x.id && l.dia === hoje).length,
    };
  }).sort((a, b) => Number(b.eu) - Number(a.eu) || Number(a.leu) - Number(b.leu) || b.seguidos - a.seguidos || a.nome.localeCompare(b.nome, "pt-BR"));
  return { participo: c.membros.some((x) => x.id === euId), hoje, pessoas, leram: pessoas.filter((p) => p.leu).length };
}

export async function entrarNaComunidade(euId: string, entrar: boolean) {
  const c = await lerComunidade();
  c.membros = c.membros.filter((x) => x.id !== euId);
  if (entrar) c.membros.push({ id: euId, desde: new Date().toISOString() });
  await gravar(CHAVE, c);
}

export async function lembrarLeitura(eu: { id: string; nome: string }, paraId: string) {
  const { diaBrasilia } = await import("@/lib/datas");
  const { enviarPush } = await import("./push");
  const hoje = diaBrasilia();
  const c = await lerComunidade();
  if (!c.membros.some((x) => x.id === eu.id)) throw new Error("Entre na comunidade para lembrar as pessoas.");
  if (!c.membros.some((x) => x.id === paraId)) throw new Error("Esta pessoa não está na comunidade.");
  if (paraId === eu.id) throw new Error("Esta é você.");
  const planos = (await ler<Record<string, Guardada>>("leitura-planos")) ?? {};
  if (leuHoje(planos[paraId], hoje)) throw new Error("Esta pessoa já fez a leitura de hoje.");
  if (c.lembretes.some((l) => l.de === eu.id && l.para === paraId && l.dia === hoje)) throw new Error("Você já lembrou esta pessoa hoje.");
  if (c.lembretes.filter((l) => l.de === eu.id && l.dia === hoje).length >= 30) throw new Error("Você já mandou muitos lembretes hoje.");
  c.lembretes = [...c.lembretes.filter((l) => l.dia >= diaAntes(diaAntes(hoje))), { de: eu.id, para: paraId, dia: hoje }];
  await gravar(CHAVE, c);
  const nome = eu.nome.split(" ")[0];
  await enviarPush([paraId], { titulo: "Leitura de hoje", texto: `${nome} lembrou você de fazer a leitura da Bíblia de hoje. Bora ler junto?`, dados: { tela: "leitura" } });
  return { ok: true };
}
