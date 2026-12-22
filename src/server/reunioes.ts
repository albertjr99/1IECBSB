/**
 * Reuniões online da igreja (vídeo em grupo pelo Daily, dentro do app).
 *
 * Privacidade: quem não é convidado não vê a reunião, não é avisado e não
 * consegue entrar (sala privada no Daily, com token individual gerado aqui
 * só para quem está na lista). Nada disso vai para o registro de atividades
 * do painel.
 *
 * Quem pode marcar: pastores (vínculo do Gabinete), administradores do app,
 * líderes de qualquer ministério e as pessoas escolhidas no painel.
 */
import { gravar, ler } from "./armazem";

const CHAVE = "reunioes:lista";
const ORGANIZADORES = "reunioes:organizadores";
const ANTES_DONO_MIN = 30; // quem marcou abre a sala 30 min antes
const ANTES_MIN = 15; // convidados entram 15 min antes
const DEPOIS_MIN = 30; // tolerância depois do fim

export type Reuniao = {
  id: string;
  titulo: string;
  descricao?: string;
  inicio: string; // ISO
  duracaoMin: number;
  criadorId: string;
  publico: boolean; // toda a igreja (todos os membros ativos do app)
  convidados: string[]; // quando não é pública
  sala?: string;
  url?: string;
  criadaEm: string;
  cancelada?: boolean;
  /** código do link para entrar pela web (quem tiver o link entra, com o nome que digitar) */
  convite?: string;
};

const lerTodas = async () => (await ler<Reuniao[]>(CHAVE)) ?? [];
async function gravarTodas(l: Reuniao[]) {
  const corte = Date.now() - 90 * 864e5;
  await gravar(CHAVE, l.filter((r) => Date.parse(r.inicio) > corte).slice(0, 500));
}
export const lerOrganizadores = async () => (await ler<string[]>(ORGANIZADORES)) ?? [];
export async function gravarOrganizadores(ids: string[]) { await gravar(ORGANIZADORES, [...new Set(ids)].slice(0, 80)); }

/**
 * Quem marca reuniões online: pastores, administradores, líderes de
 * ministérios e departamentos, oficiais (diáconos, diaconisas, presbíteros e
 * pastores na ficha da secretaria), a diretoria da igreja e quem a secretaria liberar.
 */
export async function podeCriarReuniao(membroId: string) {
  const [{ ehAprovador }, { lerPastoresGabinete }, { lerMinisterios, ehAdminApp }, { lerFichas }] = await Promise.all([import("./cadastros"), import("./gabinete"), import("./escalas"), import("./secretaria")]);
  if (await ehAdminApp(membroId)) return true;
  if (await ehAprovador(membroId)) return true;
  if ((await lerOrganizadores()).includes(membroId)) return true;
  if ((await lerPastoresGabinete().catch(() => [])).some((p) => p.membroId === membroId)) return true;
  if ((await lerMinisterios()).some((m) => m.membros.some((x) => x.membroId === membroId && x.lider))) return true;
  const ficha = (await lerFichas().catch(() => [])).find((f) => f.membroId === membroId);
  return !!ficha && (["diacono", "presbitero", "pastor"].includes(ficha.oficio) || !!ficha.diretoria);
}

const fimMs = (r: Reuniao) => Date.parse(r.inicio) + r.duracaoMin * 60000;
const participa = (r: Reuniao, id: string) => r.criadorId === id || r.publico || r.convidados.includes(id);

export async function listarReunioes(euId: string) {
  const { lerMembros } = await import("./membros");
  const { versaoDaFoto } = await import("./fotos-membros");
  const { dailyConfigurado } = await import("./daily");
  const membros = new Map((await lerMembros()).map((m) => [m.id, m]));
  const pessoa = (id: string) => { const m = membros.get(id); return m ? { id, nome: m.nome, ...(m.foto ? { foto: versaoDaFoto(m.foto) } : {}) } : null; };
  const corte = Date.now() - 30 * 864e5;
  const reunioes = (await lerTodas())
    .filter((r) => participa(r, euId) && fimMs(r) > corte)
    .sort((a, b) => a.inicio.localeCompare(b.inicio))
    .map((r) => ({
      id: r.id, titulo: r.titulo, descricao: r.descricao ?? "", inicio: r.inicio, fim: new Date(fimMs(r)).toISOString(), duracaoMin: r.duracaoMin,
      criador: pessoa(r.criadorId) ?? { id: r.criadorId, nome: "—" }, souCriador: r.criadorId === euId, publico: r.publico,
      convidados: r.publico ? [] : r.convidados.map(pessoa).filter(Boolean), cancelada: !!r.cancelada,
      ...(r.criadorId === euId && r.convite ? { convite: r.convite } : {}),
    }));
  return { reunioes, podeCriar: await podeCriarReuniao(euId), configurado: dailyConfigurado(), agora: new Date().toISOString() };
}

export async function criarReuniao(eu: { id: string; nome: string }, d: { titulo: string; descricao?: string; inicio: string; duracaoMin: number; publico: boolean; convidados: string[] }) {
  if (!(await podeCriarReuniao(eu.id))) throw new Error("Marcam reuniões: pastores, administração, líderes de ministérios e departamentos, oficiais e diretoria da igreja.");
  const titulo = d.titulo.trim().slice(0, 80);
  if (titulo.length < 3) throw new Error("Dê um nome à reunião.");
  const ini = Date.parse(d.inicio);
  if (!Number.isFinite(ini)) throw new Error("Horário inválido.");
  if (ini < Date.now() - 10 * 60000) throw new Error("Escolha um horário a partir de agora.");
  if (ini > Date.now() + 400 * 864e5) throw new Error("Escolha uma data dentro do próximo ano.");
  const duracaoMin = Math.max(15, Math.min(240, Math.round(d.duracaoMin)));
  const { lerMembros } = await import("./membros");
  const ativos = new Set((await lerMembros()).filter((m) => m.situacao === "ativo").map((m) => m.id));
  const convidados = d.publico ? [] : [...new Set(d.convidados)].filter((id) => id !== eu.id && ativos.has(id)).slice(0, 99);
  if (!d.publico && !convidados.length) throw new Error("Escolha quem vai participar.");
  const { criarSala } = await import("./daily");
  const r: Reuniao = {
    id: `reu-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    titulo, ...(d.descricao?.trim() ? { descricao: d.descricao.trim().slice(0, 600) } : {}),
    inicio: new Date(ini).toISOString(), duracaoMin, criadorId: eu.id, publico: !!d.publico, convidados, criadaEm: new Date().toISOString(),
  };
  const sala = await criarSala({ abreMs: ini - ANTES_DONO_MIN * 60000, fechaMs: fimMs(r) + DEPOIS_MIN * 60000, grupo: r.publico || convidados.length > 1 });
  r.sala = sala.sala; r.url = sala.url;
  await gravarTodas([r, ...(await lerTodas())]);
  // aviso só para quem participa
  const { enviarPush } = await import("./push");
  const { quandoReuniao } = await import("@/lib/reunioes");
  const msg = { titulo: `Reunião online: ${titulo}`, texto: `${eu.nome.split(" ")[0]} convidou você · ${quandoReuniao(r.inicio)}. Toque para ver.`, dados: { tela: "reuniao", id: r.id } };
  if (r.publico) await enviarPush("todos", msg, { exceto: [eu.id] }).catch(() => null);
  else await enviarPush(convidados, msg).catch(() => null);
  return { id: r.id };
}

export async function cancelarReuniao(eu: { id: string; nome: string }, id: string) {
  const l = await lerTodas();
  const r = l.find((x) => x.id === id);
  if (!r || r.criadorId !== eu.id) throw new Error("Só quem marcou pode cancelar.");
  if (r.cancelada) return { ok: true };
  r.cancelada = true;
  await gravarTodas(l);
  if (r.sala) { const { excluirSala } = await import("./daily"); await excluirSala(r.sala); }
  if (fimMs(r) > Date.now()) {
    const { enviarPush } = await import("./push");
    const { quandoReuniao } = await import("@/lib/reunioes");
    const msg = { titulo: "Reunião cancelada", texto: `${r.titulo} (${quandoReuniao(r.inicio)}) foi cancelada.`, dados: { tela: "reunioes" } };
    if (r.publico) await enviarPush("todos", msg, { exceto: [eu.id] }).catch(() => null);
    else await enviarPush(r.convidados, msg).catch(() => null);
  }
  return { ok: true };
}

/** Link individual para entrar, só para quem participa e no horário. */
export async function entrarNaReuniao(eu: { id: string; nome: string }, id: string) {
  const r = (await lerTodas()).find((x) => x.id === id);
  if (!r || !participa(r, eu.id)) throw new Error("Reunião não encontrada.");
  if (r.cancelada) throw new Error("Esta reunião foi cancelada.");
  if (!r.sala || !r.url) throw new Error("A sala desta reunião não está disponível.");
  const dono = r.criadorId === eu.id;
  const abre = Date.parse(r.inicio) - (dono ? ANTES_DONO_MIN : ANTES_MIN) * 60000;
  const fecha = fimMs(r) + DEPOIS_MIN * 60000;
  if (Date.now() < abre) return { cedo: true as const, liberaEm: new Date(abre).toISOString() };
  if (Date.now() > fecha) throw new Error("Esta reunião já terminou.");
  const { linkDaPessoa } = await import("./daily");
  const url = await linkDaPessoa({ sala: r.sala, url: r.url, nome: eu.nome, id: eu.id, dono, abreMs: abre, fechaMs: fecha });
  return { url, dominios: ["daily.co"], titulo: r.titulo };
}

/** Lembrete de 15 a 45 min antes (a rotina roda de 30 em 30 minutos). */
export async function lembretesReunioes() {
  const { avisarUmaVez } = await import("./push");
  const agora = Date.now();
  let n = 0;
  for (const r of await lerTodas()) {
    if (r.cancelada) continue;
    const falta = Date.parse(r.inicio) - agora;
    if (falta <= 0 || falta > 45 * 60000) continue;
    const msg = { titulo: "Reunião online em instantes", texto: `${r.titulo} começa às ${new Date(r.inicio).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}. Toque para entrar.`, dados: { tela: "reuniao", id: r.id } };
    await avisarUmaVez(`reuniao-lembrete:${r.id}`, r.publico ? "todos" : [r.criadorId, ...r.convidados], msg).catch(() => null);
    n++;
  }
  return n;
}

// ---- ações do app ----
export const appReunioes = async () => { const { exigirMembro } = await import("./membros"); const eu = await exigirMembro(); return listarReunioes(eu.id); };
export const appReuniaoCriar = async (d: { titulo: string; descricao?: string; inicio: string; duracaoMin: number; publico: boolean; convidados: string[] }) => {
  if (!d || typeof d.titulo !== "string" || typeof d.inicio !== "string" || !Array.isArray(d.convidados ?? [])) throw new Error("Dados inválidos.");
  const { exigirMembro } = await import("./membros"); const eu = await exigirMembro();
  return criarReuniao(eu, { ...d, convidados: (d.convidados ?? []).filter((x) => typeof x === "string") });
};
export const appReuniaoCancelar = async (d: { id: string }) => { const { exigirMembro } = await import("./membros"); return cancelarReuniao(await exigirMembro(), String(d?.id ?? "")); };
export const appReuniaoLink = async (d: { id: string; ativar: boolean }) => { const { exigirMembro } = await import("./membros"); return linkWebReuniao(await exigirMembro(), String(d?.id ?? ""), !!d?.ativar); };
export const appReuniaoEntrar = async (d: { id: string }) => { const { exigirMembro } = await import("./membros"); return entrarNaReuniao(await exigirMembro(), String(d?.id ?? "")); };

/** Para o Início: a reunião acontecendo agora ou nas próximas 24 horas. */
export async function proximaReuniao(euId: string) {
  const agora = Date.now();
  const r = (await lerTodas()).filter((x) => !x.cancelada && participa(x, euId) && fimMs(x) + DEPOIS_MIN * 60000 > agora && Date.parse(x.inicio) - agora < 24 * 3600_000)
    .sort((a, b) => a.inicio.localeCompare(b.inicio))[0];
  return r ? { id: r.id, titulo: r.titulo, inicio: r.inicio, fim: new Date(fimMs(r)).toISOString(), souCriador: r.criadorId === euId, publico: r.publico } : null;
}

/** Quem marcou liga ou desliga o link para entrar pela web (sem o app). */
export async function linkWebReuniao(eu: { id: string }, id: string, ativar: boolean) {
  const l = await lerTodas();
  const r = l.find((x) => x.id === id);
  if (!r || r.criadorId !== eu.id) throw new Error("Só quem marcou pode gerar o link.");
  if (r.cancelada) throw new Error("Esta reunião foi cancelada.");
  if (ativar) { if (!r.convite) { const { randomBytes } = await import("node:crypto"); r.convite = randomBytes(9).toString("base64url"); } }
  else delete r.convite;
  await gravarTodas(l);
  return { convite: r.convite ?? null };
}

const peloLink = async (id: string, codigo: string) => {
  const r = (await lerTodas()).find((x) => x.id === id);
  if (!r || !r.convite || !codigo) return null;
  const { timingSafeEqual } = await import("node:crypto");
  const a = Buffer.from(r.convite), b = Buffer.from(codigo);
  return a.length === b.length && timingSafeEqual(a, b) ? r : null;
};

/** Página pública do link: o que mostrar antes de pedir o nome. */
export async function infoPeloLink(id: string, codigo: string) {
  const r = await peloLink(id, codigo);
  if (!r) return { encontrada: false as const };
  return { encontrada: true as const, titulo: r.titulo, descricao: r.descricao ?? "", inicio: r.inicio, fim: new Date(fimMs(r)).toISOString(), cancelada: !!r.cancelada,
    abre: new Date(Date.parse(r.inicio) - ANTES_MIN * 60000).toISOString(), fecha: new Date(fimMs(r) + DEPOIS_MIN * 60000).toISOString() };
}

/** Entrar pelo link: nome digitado, sem dono, no horário. */
export async function entrarPeloLink(id: string, codigo: string, nome: string) {
  const r = await peloLink(id, codigo);
  if (!r) throw new Error("Este link não vale mais. Peça um novo a quem marcou a reunião.");
  if (r.cancelada) throw new Error("Esta reunião foi cancelada.");
  if (!r.sala || !r.url) throw new Error("A sala desta reunião não está disponível.");
  const n = nome.replace(/\s+/g, " ").trim().slice(0, 50);
  if (n.length < 2) throw new Error("Escreva o seu nome.");
  const abre = Date.parse(r.inicio) - ANTES_MIN * 60000;
  const fecha = fimMs(r) + DEPOIS_MIN * 60000;
  if (Date.now() < abre) return { cedo: true as const, liberaEm: new Date(abre).toISOString() };
  if (Date.now() > fecha) throw new Error("Esta reunião já terminou.");
  const { randomBytes } = await import("node:crypto");
  const { linkDaPessoa } = await import("./daily");
  const url = await linkDaPessoa({ sala: r.sala, url: r.url, nome: n, id: `web-${randomBytes(6).toString("hex")}`, dono: false, abreMs: abre, fechaMs: fecha });
  return { url, titulo: r.titulo };
}
