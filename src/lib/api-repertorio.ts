/**
 * Repertório do Louvor para o aplicativo (POST /api/m): lista, cifra e músicas
 * novas da equipe. Só para quem faz parte de um ministério com repertório.
 */
import { limparCifra } from "./cifra-texto";
import { arquivoCifra, chaveTexto, urlBaixar, urlVer, type MusicaRep, type MusicaRepLista } from "./repertorio";

async function acesso() {
  const { exigirMembro } = await import("../server/membros");
  const { lerMinisterios } = await import("../server/escalas");
  const eu = await exigirMembro();
  const meus = (await lerMinisterios()).filter((m) => m.repertorio && m.membros.some((x) => x.membroId === eu.id));
  if (!meus.length) throw new Error("O repertório é da equipe de louvor. Peça ao líder para incluir você no ministério.");
  const lider = meus.some((m) => m.membros.some((x) => x.membroId === eu.id && x.lider));
  return { eu, lider };
}

function paraLista(m: MusicaRep, euId: string, lider: boolean): MusicaRepLista {
  const { texto, pdf } = arquivoCifra(m);
  const audios = (m.arquivos ?? []).filter((a) => a.tipo === "audio");
  const contagem: Record<string, number> = {};
  audios.forEach((a) => { contagem[a.rotulo ?? "Gravação"] = (contagem[a.rotulo ?? "Gravação"] ?? 0) + 1; });
  const visto: Record<string, number> = {};
  return {
    id: m.id, titulo: m.titulo, artista: m.artista, tom: m.tom, origem: m.origem,
    temCifra: m.origem === "igreja" ? !!m.cifra?.trim() : !!texto,
    pdf: pdf ? urlVer(pdf) : undefined,
    audios: audios.map((a) => { const r = a.rotulo ?? "Gravação"; visto[r] = (visto[r] ?? 0) + 1; return { rotulo: contagem[r]! > 1 ? `${r} ${visto[r]}` : r, url: urlBaixar(a) }; }),
    link: m.link,
    podeEditar: m.origem === "igreja" && (lider || m.criadoPor === euId),
  };
}

export async function repLista() {
  const { eu, lider } = await acesso();
  const { sincronizarRepertorio, lerRepertorio } = await import("../server/repertorio");
  let l = await lerRepertorio();
  // primeira vez espera o Drive; depois atualiza a cada 12 h sem fazer ninguém esperar
  if (!l.some((m) => m.origem === "drive")) { await sincronizarRepertorio(true); l = await lerRepertorio(); }
  else sincronizarRepertorio().catch(() => {});
  return { musicas: l.map((m) => paraLista(m, eu.id, lider)), lider };
}

export async function repCifra(d: { id: string }) {
  await acesso();
  const { lerRepertorio, cifraDaMusica } = await import("../server/repertorio");
  const m = (await lerRepertorio()).find((x) => x.id === d?.id);
  if (!m) throw new Error("Esta música não está mais no repertório.");
  const c = await cifraDaMusica(m);
  const { pdf } = arquivoCifra(m);
  return { texto: c?.texto ?? null, cores: c?.cores, paleta: c?.paleta, pdf: pdf ? urlVer(pdf) : undefined, tom: m.tom, titulo: m.titulo, artista: m.artista, corrigida: m.cifraPor ?? null };
}

type Entrada = { id?: string; titulo: string; artista?: string; tom?: string; cifra?: string; link?: string };

export async function repSalvar(d: Entrada) {
  const { eu, lider } = await acesso();
  const titulo = (d?.titulo ?? "").trim().slice(0, 120);
  if (titulo.length < 2) throw new Error("Escreva o nome da música.");
  const tom = (d.tom ?? "").trim().replace(/^([a-g])/, (c) => c.toUpperCase()).slice(0, 6) || undefined;
  if (tom && !/^[A-G](#|b)?m?$/.test(tom)) throw new Error("Tom inválido. Use, por exemplo: G, Bb, F#m.");
  const link = (d.link ?? "").trim();
  if (link && !/^https?:\/\/\S+$/i.test(link)) throw new Error("O link precisa começar com https://");
  const cifra = limparCifra(d.cifra ?? "").replace(/\r\n?/g, "\n").replace(/\t/g, "    ").trimEnd().slice(0, 20000) || undefined;
  const { lerRepertorio, gravarRepertorio } = await import("../server/repertorio");
  const { novoId } = await import("../server/membros");
  const { registrar } = await import("../server/armazem");
  const l = await lerRepertorio();
  const agora = new Date().toISOString();
  if (d.id) {
    const m = l.find((x) => x.id === d.id);
    if (!m) throw new Error("Esta música não está mais no repertório.");
    if (m.origem !== "igreja" || !(lider || m.criadoPor === eu.id)) throw new Error("Só quem adicionou (ou o líder) pode mudar esta música.");
    Object.assign(m, { titulo, artista: d.artista?.trim().slice(0, 80) || undefined, tom, cifra, link: link || undefined, alteradoEm: agora });
    await gravarRepertorio(l);
    return { id: m.id };
  }
  const igual = l.find((x) => chaveTexto(x.titulo) === chaveTexto(titulo) && chaveTexto(x.artista ?? "") === chaveTexto(d.artista ?? ""));
  if (igual) throw new Error(`"${igual.titulo}" já está no repertório.`);
  const m: MusicaRep = { id: novoId("rep"), titulo, artista: d.artista?.trim().slice(0, 80) || undefined, tom, cifra, link: link || undefined, origem: "igreja", criadoPor: eu.id, criadoPorNome: eu.nome, criadoEm: agora };
  l.push(m);
  await gravarRepertorio(l);
  await registrar(`[app] ${eu.nome}`, "Adicionou música ao repertório", titulo);
  return { id: m.id };
}

export async function repExcluir(d: { id: string }) {
  const { eu, lider } = await acesso();
  const { lerRepertorio, gravarRepertorio } = await import("../server/repertorio");
  const l = await lerRepertorio();
  const m = l.find((x) => x.id === d?.id);
  if (!m) return { ok: true };
  if (m.origem !== "igreja" || !(lider || m.criadoPor === eu.id)) throw new Error("Só quem adicionou (ou o líder) pode tirar esta música.");
  await gravarRepertorio(l.filter((x) => x.id !== m.id));
  return { ok: true };
}

// ─── Correção da cifra pela equipe, com histórico ───────────────────────────

/** Uma correção da cifra: quem, quando, o resumo e as linhas que mudaram. */
export type MudancaCifra = { id: string; em: string; por: string; porId: string; mais: number; menos: number; linhas: { t: "+" | "-"; l: string }[]; antes: string; restaurou?: string };
const HIST = (id: string) => `repertorio-historico:${id}`;

/** Diferença linha a linha (maior subsequência comum), só com o que entrou e saiu. */
function diferenca(a: string[], b: string[]) {
  const n = a.length, m = b.length;
  if (n * m > 400_000) return [...a.map((l) => ({ t: "-" as const, l })), ...b.map((l) => ({ t: "+" as const, l }))];
  const t = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i]![j] = a[i] === b[j] ? t[i + 1]![j + 1]! + 1 : Math.max(t[i + 1]![j]!, t[i]![j + 1]!);
  const out: { t: "+" | "-"; l: string }[] = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { i++; j++; }
    else if (t[i + 1]![j]! >= t[i]![j + 1]!) out.push({ t: "-", l: a[i++]! });
    else out.push({ t: "+", l: b[j++]! });
  }
  while (i < n) out.push({ t: "-", l: a[i++]! });
  while (j < m) out.push({ t: "+", l: b[j++]! });
  return out;
}

/** Quem é da equipe de louvor corrige a cifra (fica registrado quem, quando e o que mudou). */
export async function repCifraSalvar(d: { id: string; texto: string; restaurar?: string }) {
  const { eu } = await acesso();
  const { lerRepertorio, gravarRepertorio, cifraDaMusica } = await import("../server/repertorio");
  const { ler, gravar, registrar } = await import("../server/armazem");
  const { novoId } = await import("../server/membros");
  const l = await lerRepertorio();
  const m = l.find((x) => x.id === d?.id);
  if (!m) throw new Error("Esta música não está mais no repertório.");
  const novo = limparCifra(String(d.texto ?? "")).replace(/\r\n?/g, "\n").replace(/\t/g, "    ").trimEnd().slice(0, 20000);
  if (novo.trim().length < 2) throw new Error("A cifra ficou vazia.");
  const atual = await cifraDaMusica(m);
  const antes = atual?.texto ?? "";
  if (antes === novo) return { ok: true as const, mudou: false };
  const linhas = diferenca(antes.split("\n"), novo.split("\n"));
  const agora = new Date().toISOString();
  if (m.origem === "igreja") m.cifra = novo;
  else {
    // as cores do Word continuam nas linhas que não mudaram
    const sobra = new Map<string, string[]>();
    antes.split("\n").forEach((t, i) => { const c = atual?.cores?.[i]; if (c) sobra.set(t, [...(sobra.get(t) ?? []), c]); });
    const cores = atual?.cores ? novo.split("\n").map((t) => sobra.get(t)?.shift() ?? "0".repeat(t.length)) : undefined;
    m.edicao = { texto: novo, ...(cores ? { cores, paleta: atual?.paleta } : {}) };
  }
  m.cifraPor = { nome: eu.nome, em: agora };
  m.alteradoEm = agora;
  await gravarRepertorio(l);
  const h = (await ler<MudancaCifra[]>(HIST(m.id))) ?? [];
  const mais = linhas.filter((x) => x.t === "+").length, menos = linhas.length - mais;
  h.unshift({ id: novoId("cif"), em: agora, por: eu.nome, porId: eu.id, mais, menos, linhas: linhas.slice(0, 80), antes, ...(d.restaurar ? { restaurou: d.restaurar } : {}) });
  await gravar(HIST(m.id), h.slice(0, 25));
  await registrar(`[app] ${eu.nome}`, d.restaurar ? "Restaurou versão de cifra" : "Corrigiu cifra do repertório", `${m.titulo} (+${mais} −${menos} linhas)`);
  return { ok: true as const, mudou: true };
}

/** Histórico de correções da cifra (as mais recentes primeiro). */
export async function repCifraHistorico(d: { id: string }) {
  await acesso();
  const { lerRepertorio } = await import("../server/repertorio");
  const { ler } = await import("../server/armazem");
  const m = (await lerRepertorio()).find((x) => x.id === d?.id);
  if (!m) throw new Error("Esta música não está mais no repertório.");
  const h = (await ler<MudancaCifra[]>(HIST(m.id))) ?? [];
  return { titulo: m.titulo, mudancas: h.map((x) => ({ id: x.id, em: x.em, por: x.por, mais: x.mais, menos: x.menos, linhas: x.linhas, restaurou: x.restaurou ?? null })) };
}

/** Volta a cifra para como estava antes de uma correção (também fica no histórico). */
export async function repCifraRestaurar(d: { id: string; mudanca: string }) {
  await acesso();
  const { ler } = await import("../server/armazem");
  const h = (await ler<MudancaCifra[]>(HIST(String(d?.id ?? "")))) ?? [];
  const x = h.find((y) => y.id === d?.mudanca);
  if (!x?.antes.trim()) throw new Error("Essa versão não pode ser restaurada.");
  return repCifraSalvar({ id: d.id, texto: x.antes, restaurar: `${x.por}, ${x.em.slice(8, 10)}/${x.em.slice(5, 7)}/${x.em.slice(0, 4)}` });
}
