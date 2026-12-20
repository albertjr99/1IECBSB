import { createServerFn } from "@tanstack/react-start";
import type { Video } from "../server/youtube";

export type CortePublico = { inicio: number; fim: number };

/** Onde está a mensagem em cada culto (para o player do site oferecer "só a mensagem"). */
export const cortesMensagens = createServerFn({ method: "GET" }).handler(async (): Promise<Record<string, CortePublico>> => {
  const { lerCortes, sugerirNovos } = await import("../server/cortes");
  await sugerirNovos();
  return Object.fromEntries(Object.entries(await lerCortes()).map(([id, c]) => [id, { inicio: c.inicio, fim: c.fim }]));
});

export type DadosCortes = {
  videos: Video[];
  cortes: Record<string, { inicio: number; fim: number; origem: "manual" | "capitulos" }>;
};

export const cortesPainel = createServerFn({ method: "GET" }).handler(async (): Promise<DadosCortes> => {
  const { exigirAcesso } = await import("../server/auth");
  const { lerCortes, sugerirNovos, QUANTOS } = await import("../server/cortes");
  const { todosOsVideos } = await import("../server/youtube");
  const { completarConteudo } = await import("./conteudo");
  const { ler } = await import("../server/armazem");
  await exigirAcesso("cortes");
  await sugerirNovos();
  const canal = completarConteudo(await ler("conteudo:publicado")).mensagens.canal;
  const videos = (await todosOsVideos(canal)).filter((v) => v.duracao > 1200).slice(0, QUANTOS);
  return { videos, cortes: await lerCortes() };
});

export const salvarCorte = createServerFn({ method: "POST" })
  .validator((d: { id: string; inicio?: number; fim?: number; remover?: boolean }) => {
    if (!/^[\w-]{11}$/.test(d?.id ?? "")) throw new Error("Vídeo inválido.");
    if (!d.remover) {
      if (!Number.isFinite(d.inicio) || !Number.isFinite(d.fim) || d.inicio! < 0 || d.fim! > 86400) throw new Error("Confira os tempos.");
      if (d.fim! < d.inicio! + 30) throw new Error("O fim precisa ser depois do início (pelo menos 30 segundos).");
    }
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { gravarCorte } = await import("../server/cortes");
    const { registrar } = await import("../server/armazem");
    const s = await exigirAcesso("cortes");
    await gravarCorte(data.id, data.remover ? null : { inicio: Math.round(data.inicio!), fim: Math.round(data.fim!), origem: "manual" });
    await registrar(s.nome, data.remover ? "Removeu o corte da mensagem" : "Marcou o corte da mensagem", data.id);
    return { ok: true };
  });
