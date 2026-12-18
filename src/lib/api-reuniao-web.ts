/** Reunião online pela web: a página pública do link (/sala/:id?c=…). */
import { createServerFn } from "@tanstack/react-start";

export const reuniaoPeloLink = createServerFn({ method: "GET" })
  .validator((d: { id: string; c: string }) => ({ id: String(d?.id ?? "").slice(0, 60), c: String(d?.c ?? "").slice(0, 40) }))
  .handler(async ({ data }) => {
    const { infoPeloLink } = await import("../server/reunioes");
    return infoPeloLink(data.id, data.c);
  });

export const entrarReuniaoWeb = createServerFn({ method: "POST" })
  .validator((d: { id: string; c: string; nome: string }) => ({ id: String(d?.id ?? "").slice(0, 60), c: String(d?.c ?? "").slice(0, 40), nome: String(d?.nome ?? "").slice(0, 80) }))
  .handler(async ({ data }) => {
    const { entrarPeloLink } = await import("../server/reunioes");
    try { return { ok: true as const, ...(await entrarPeloLink(data.id, data.c, data.nome)) }; }
    catch (e) { return { ok: false as const, erro: e instanceof Error ? e.message : "Não foi possível entrar." }; }
  });
