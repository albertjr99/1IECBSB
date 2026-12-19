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
  return { texto: c?.texto ?? null, cores: c?.cores, paleta: c?.paleta, pdf: pdf ? urlVer(pdf) : undefined, tom: m.tom, titulo: m.titulo, artista: m.artista };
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
