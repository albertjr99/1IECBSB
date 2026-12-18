/** Sermão de domingo: painel (Boletim › Sermão do domingo) e app (/api/m). */
import { createServerFn } from "@tanstack/react-start";
import type { Sermao } from "./sermao";

const CHAVE = "sermoes";
const DATA = /^\d{4}-\d{2}-\d{2}$/;

export const sermaoObter = createServerFn({ method: "GET" })
  .validator((d: { data: string }) => { if (!DATA.test(d?.data ?? "")) throw new Error("Data inválida."); return d; })
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { ler } = await import("../server/armazem");
    const { completarConteudo } = await import("./conteudo");
    await exigirAcesso("boletim");
    const { semearSermoes } = await import("../server/sermao");
    await semearSermoes().catch(() => {});
    const todos = (await ler<Record<string, Sermao>>(CHAVE)) ?? {};
    const c = completarConteudo(await ler("conteudo:publicado"));
    const pastores = (c.lideranca.grupos.find((g) => g.id === "pastores")?.membros ?? []).map((m) => m.nome.replace(/\s+(Bispo|da|de|dos|das)\b.*$/i, "").trim());
    return { sermao: todos[data.data] ?? null, pastores };
  });

export const sermaoSalvar = createServerFn({ method: "POST" })
  .validator((d: Omit<Sermao, "atualizadoEm" | "atualizadoPor">) => {
    if (!DATA.test(d?.data ?? "")) throw new Error("Data inválida.");
    if ((d.titulo ?? "").length > 120 || (d.pregador ?? "").length > 80 || (d.culto ?? "").length > 60) throw new Error("Texto longo demais.");
    if (!Array.isArray(d.referencias) || d.referencias.length > 12 || !Array.isArray(d.esboco) || d.esboco.length > 12) throw new Error("Muitos itens.");
    if (d.roteiro != null && (typeof d.roteiro !== "string" || d.roteiro.length > 40000)) throw new Error("O esboço completo está longo demais.");
    if (d.mostrar && !d.titulo.trim()) throw new Error("Escreva o título da mensagem para mostrar no app.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { ler, gravar, registrar } = await import("../server/armazem");
    const s = await exigirAcesso("boletim");
    const todos = (await ler<Record<string, Sermao>>(CHAVE)) ?? {};
    todos[data.data] = {
      data: data.data, culto: data.culto.trim(), titulo: data.titulo.trim(), pregador: data.pregador.trim(),
      referencias: data.referencias.map((r) => r.trim().slice(0, 40)).filter(Boolean),
      esboco: data.esboco.map((p, i) => ({ id: p.id || `p${i}${Date.now().toString(36)}`, texto: p.texto.trim().slice(0, 160), ...(p.ref?.trim() ? { ref: p.ref.trim().slice(0, 40) } : {}) })).filter((p) => p.texto),
      ...(data.roteiro?.trim() ? { roteiro: data.roteiro.replace(/\r/g, "").trim() } : {}),
      mostrar: !!data.mostrar, soNoDia: !!data.soNoDia, atualizadoEm: new Date().toISOString(), atualizadoPor: s.nome,
    };
    // guarda só os do último ano
    const corte = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);
    for (const k of Object.keys(todos)) if (k < corte) delete todos[k];
    await gravar(CHAVE, todos);
    await registrar(s.nome, "Salvou o sermão do domingo", data.data);
    return { ok: true };
  });

