/** Gabinete pastoral: pastores (do site + configuração do painel) e pedidos. */
import { ler, gravar } from "./armazem";
import type { PastorGabinete, PedidoGabinete } from "@/lib/gabinete";

const CONFIG = "gabinete:pastores";
const PEDIDOS = "gabinete:pedidos";
/** usuário do painel de cada pastor da equipe (src/server/auth.ts) */
const USUARIOS: Record<string, string> = { "pr-hilario": "hilario", "pr-aluizio": "aluizio" };

type Config = Record<string, Partial<Omit<PastorGabinete, "id" | "nome" | "cargo" | "foto">>>;

/** Os pastores vêm da página Liderança do site (grupo "Pastores"); horários e vínculos, do painel. */
/**
 * Fotos de rosto (quadradas, 600 px, enquadradas no rosto) feitas a partir das
 * fotos da liderança. Valem enquanto a foto do site for a mesma; se a igreja
 * trocar a foto no site, volta a usar a nova automaticamente.
 */
const ROSTOS: Record<string, { original: (foto: string) => boolean; rosto: string }> = {
  "pr-hilario": { original: (f) => f === "/fotos/pr-hilario-jose.jpg", rosto: "/fotos/pastores/pr-hilario-rosto.jpg" },
  "pr-aluizio": { original: (f) => f.length === 423003 && f.endsWith("crla7sugyPwFy1tz2//Z"), rosto: "/fotos/pastores/pr-aluizio-rosto.jpg" },
};
const fotoDoGabinete = (id: string, foto: string) => (ROSTOS[id]?.original(foto) ? ROSTOS[id]!.rosto : foto);

export async function lerPastoresGabinete(): Promise<PastorGabinete[]> {
  const { completarConteudo } = await import("@/lib/conteudo");
  const c = completarConteudo(await ler("conteudo:publicado"));
  const grupo = c.lideranca.grupos.find((g) => g.id === "pastores") ?? c.lideranca.grupos[0];
  const cfg = (await ler<Config>(CONFIG)) ?? {};
  return (grupo?.membros ?? []).map((m) => {
    const x = cfg[m.id] ?? {};
    return {
      id: m.id, nome: m.nome.replace(/\s+(Bispo|da|de|dos|das)\b.*$/i, "").trim() || m.nome, cargo: m.cargo, foto: fotoDoGabinete(m.id, m.foto),
      usuarioPainel: x.usuarioPainel ?? USUARIOS[m.id],
      ...(x.membroId ? { membroId: x.membroId } : {}),
      faixas: x.faixas ?? [], datas: x.datas ?? [], restrito: x.restrito ?? false, duracao: x.duracao ?? 45, local: x.local ?? "Gabinete pastoral", bloqueios: x.bloqueios ?? [],
    };
  });
}

export async function gravarConfigPastor(id: string, dados: Config[string]) {
  const cfg = (await ler<Config>(CONFIG)) ?? {};
  cfg[id] = { ...(cfg[id] ?? {}), ...dados };
  await gravar(CONFIG, cfg);
}

export async function lerPedidosGabinete(): Promise<PedidoGabinete[]> { return (await ler<PedidoGabinete[]>(PEDIDOS)) ?? []; }
export async function gravarPedidosGabinete(l: PedidoGabinete[]) {
  // guarda só o último ano
  const corte = Date.now() - 365 * 864e5;
  await gravar(PEDIDOS, l.filter((p) => Date.parse(p.inicio) > corte));
}
