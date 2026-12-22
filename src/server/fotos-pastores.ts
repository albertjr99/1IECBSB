/**
 * Foto de rosto dos pastores (public/fotos/pastores), aplicada sozinha no
 * primeiro acesso: no painel (conta do pastor) e no aplicativo (cadastro de
 * membro ligado ao pastor no Gabinete). Só entra se a pessoa ainda não tem
 * foto, e só uma vez: se ela trocar ou tirar a foto depois, nada volta.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { gravar, ler } from "./armazem";
import type { Membro } from "@/lib/membros";

/** id do pastor na página Liderança → conta do painel e arquivo do rosto. */
export const ROSTOS_PASTORES: Record<string, { usuario: string; arquivo: string }> = {
  "pr-hilario": { usuario: "hilario", arquivo: "pr-hilario-rosto.jpg" },
  "pr-aluizio": { usuario: "aluizio", arquivo: "pr-aluizio-rosto.jpg" },
};

/** Endereço do rosto para o painel (mesma origem, leve). */
export const rostoPorUsuario = (usuario: string) => {
  const r = Object.values(ROSTOS_PASTORES).find((x) => x.usuario === usuario);
  return r ? `/fotos/pastores/${r.arquivo}` : null;
};

const cache = new Map<string, string>();
/** O rosto como data URL (é assim que o app guarda a foto do membro). */
async function rostoDataUrl(arquivo: string): Promise<string | null> {
  const guardado = cache.get(arquivo);
  if (guardado) return guardado;
  const raiz = process.cwd();
  for (const base of [path.join(raiz, "public"), path.join(raiz, ".output", "public"), path.join(raiz, "dist", "client")]) {
    try {
      const bytes = await fs.readFile(path.join(base, "fotos", "pastores", arquivo));
      const url = `data:image/jpeg;base64,${bytes.toString("base64")}`;
      cache.set(arquivo, url);
      return url;
    } catch { /* tenta o próximo lugar */ }
  }
  return null;
}

const CHAVE_MEMBROS = "membros:rostos-pastores";

/** Cadastros do app ligados aos pastores recebem o rosto, se ainda não têm foto. */
export async function aplicarRostosAosMembros(): Promise<void> {
  const { lerPastoresGabinete, gravarConfigPastor } = await import("./gabinete");
  await ligarPastoresPeloNome(lerPastoresGabinete, gravarConfigPastor).catch((e) => console.error("ligar pastores", e));
  const feitos = (await ler<string[]>(CHAVE_MEMBROS)) ?? [];
  const pastores = (await lerPastoresGabinete()).filter((p) => p.membroId && ROSTOS_PASTORES[p.id] && !feitos.includes(p.id));
  if (!pastores.length) return;
  const membros = (await ler<Membro[]>("membros")) ?? [];
  let mudou = false;
  const novos: string[] = [];
  for (const p of pastores) {
    const m = membros.find((x) => x.id === p.membroId);
    if (!m) continue;
    if (!m.foto) {
      const f = await rostoDataUrl(ROSTOS_PASTORES[p.id]!.arquivo);
      if (!f) continue; // arquivo não achado agora: tenta de novo na próxima
      m.foto = f;
      mudou = true;
    }
    novos.push(p.id);
  }
  if (mudou) await gravar("membros", membros);
  if (novos.length) await gravar(CHAVE_MEMBROS, [...feitos, ...novos]);
}

const normal = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const palavras = (t: string) => normal(t).replace(/[^a-z\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !["pr", "pra", "pastor", "pastora", "rev", "bispo", "dos", "das", "de", "da"].includes(w));

/**
 * Pastor ainda não ligado a um cadastro do app: se houver exatamente um membro
 * ativo com o primeiro nome do pastor e mais um nome em comum, liga sozinho
 * (o painel continua podendo trocar em Gabinete › Agenda).
 */
async function ligarPastoresPeloNome(
  lerPastores: () => Promise<{ id: string; nome: string; membroId?: string }[]>,
  gravarConfig: (id: string, d: { membroId: string }) => Promise<void>,
) {
  const sem = (await lerPastores()).filter((p) => !p.membroId && ROSTOS_PASTORES[p.id]);
  if (!sem.length) return;
  const membros = ((await ler<Membro[]>("membros")) ?? []).filter((m) => m.situacao === "ativo");
  for (const p of sem) {
    const [primeiro, ...resto] = palavras(p.nome);
    if (!primeiro) continue;
    const achados = membros.filter((m) => { const w = palavras(m.nome); return w[0] === primeiro && (resto.length === 0 ? w.length >= 1 : resto.some((r) => w.includes(r))); });
    if (achados.length === 1) await gravarConfig(p.id, { membroId: achados[0]!.id });
  }
}
