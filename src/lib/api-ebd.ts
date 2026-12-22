/** Painel: Escola Bíblica Dominical (área "ebd"). */
import { createServerFn } from "@tanstack/react-start";

/** Área EBD do painel; em teste, só a administração e a Coordenação da EBD entram. */
const acesso = async () => {
  const { exigirAcesso } = await import("../server/auth");
  const s = await exigirAcesso("ebd");
  if (s.papel !== "admin" && s.papel !== "ebd") {
    const { lerConfigEbd } = await import("../server/ebd");
    if (!(await lerConfigEbd()).liberada) throw new Error("Esta área ainda está em teste.");
  }
  return s;
};

/** Para o menu do painel: a EBD já foi liberada para todos? */
export const ebdSituacao = createServerFn({ method: "GET" }).handler(async () => {
  const { lerConfigEbd } = await import("../server/ebd");
  return { liberada: (await lerConfigEbd()).liberada };
});

/** Tudo da EBD para o painel: salas, alunos, pessoas do app, ajustes e o link do QR. */
export const ebdPainel = createServerFn({ method: "GET" }).handler(async () => {
  const s = await acesso();
  const { lerConfigEbd, ministerioEbdLideres, idade } = await import("../server/ebd");
  const { versaoDaFoto } = await import("../server/fotos-membros");
  const { lerMembros } = await import("../server/membros");
  const [c, membros, lideres] = await Promise.all([lerConfigEbd(), lerMembros(), ministerioEbdLideres()]);
  return {
    salas: [...c.salas].sort((a, b) => a.ordem - b.ordem),
    alunos: c.alunos, gestores: c.gestores, lideres, local: c.local, janela: c.janela, dias: c.dias, liberada: c.liberada, testadores: c.testadores, souAdmin: s.papel === "admin",
    pessoas: membros.filter((m) => m.situacao === "ativo").map((m) => ({ id: m.id, nome: m.nome, foto: m.foto ? versaoDaFoto(m.foto) : "", idade: idade(m.nascimento) })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
  };
});

export const ebdChamadaPainel = createServerFn({ method: "GET" })
  .validator((d: { domingo?: string }) => ({ domingo: String(d?.domingo ?? "").slice(0, 10) }))
  .handler(async ({ data }) => { await acesso(); const { chamadaDoDomingo } = await import("../server/ebd"); return chamadaDoDomingo(data.domingo); });

export const ebdMarcarPainel = createServerFn({ method: "POST" })
  .validator((d: { domingo: string; membroId: string; presente: boolean; salaId?: string }) => d)
  .handler(async ({ data }) => { const s = await acesso(); const { marcarManual } = await import("../server/ebd"); return marcarManual(s.nome, data); });

export const ebdFrequenciaPainel = createServerFn({ method: "GET" })
  .validator((d: { domingos?: number }) => ({ domingos: Math.min(Math.max(Number(d?.domingos) || 13, 4), 52) }))
  .handler(async ({ data }) => { await acesso(); const { frequencia } = await import("../server/ebd"); return frequencia(data.domingos); });

export const ebdSalvarSalas = createServerFn({ method: "POST" })
  .validator((d: { salas: { id?: string; nome: string; descricao?: string; professores?: string[]; idadeMin?: number | null; idadeMax?: number | null }[] }) => { if (!Array.isArray(d?.salas)) throw new Error("Dados inválidos."); return d; })
  .handler(async ({ data }) => { const s = await acesso(); const { salvarSalas } = await import("../server/ebd"); await salvarSalas(s.nome, data.salas); return { ok: true }; });

export const ebdDefinirAlunos = createServerFn({ method: "POST" })
  .validator((d: { salaId: string; membros: string[] }) => { if (!d?.salaId || !Array.isArray(d.membros)) throw new Error("Dados inválidos."); return d; })
  .handler(async ({ data }) => { const s = await acesso(); const { definirAlunos } = await import("../server/ebd"); await definirAlunos(s.nome, data.salaId, data.membros); return { ok: true }; });

export const ebdTrocarQr = createServerFn({ method: "POST" })
  .validator((d: { salaId: string }) => d)
  .handler(async ({ data }) => { const s = await acesso(); const { trocarQr } = await import("../server/ebd"); await trocarQr(s.nome, data.salaId); return { ok: true }; });

export const ebdSalvarAjustes = createServerFn({ method: "POST" })
  .validator((d: { dias?: number[]; gestores?: string[]; raio?: number; janela?: { ativa: boolean; inicio: string; fim: string }; testadores?: string[]; liberada?: boolean }) => d)
  .handler(async ({ data }) => {
    const s = await acesso();
    // liberar para todos (ou voltar ao teste) e as contas de teste: só a administração
    if ((data.liberada !== undefined || data.testadores) && s.papel !== "admin") throw new Error("Só a administração muda isso.");
    const { salvarAjustes } = await import("../server/ebd");
    await salvarAjustes(s.nome, data);
    return { ok: true };
  });

export const ebdEnquadrar = createServerFn({ method: "POST" }).handler(async () => {
  const s = await acesso(); const { enquadrarPorIdade } = await import("../server/ebd"); return enquadrarPorIdade(s.nome);
});

export const ebdSalvarLicao = createServerFn({ method: "POST" })
  .validator((d: { salaId: string; revista: string; numero?: string; titulo: string; texto?: string; pdf?: { url: string; nome: string } | null }) => { if (!d?.salaId) throw new Error("Escolha a sala."); return d; })
  .handler(async ({ data }) => { const s = await acesso(); const { salvarLicao } = await import("../server/ebd"); return salvarLicao(s.nome, data.salaId, data); });

export const ebdEnviarPdf = createServerFn({ method: "POST" })
  .validator((d: { nome: string; base64: string }) => {
    if (!d?.base64 || !/\.pdf$/i.test(d.nome ?? "")) throw new Error("Envie um arquivo PDF.");
    if (d.base64.length > 14_000_000) throw new Error("PDF grande demais (máx. ~10 MB).");
    return d;
  })
  .handler(async ({ data }) => { await acesso(); const { guardarPdf } = await import("../server/ebd"); return guardarPdf(data.nome, data.base64); });

/** Relatório da chamada de um domingo (página de impressão): com selo assinado ou sessão do painel. */
export const ebdRelatorioChamada = createServerFn({ method: "GET" })
  .validator((d: { domingo: string; t?: string }) => d)
  .handler(async ({ data }) => {
    const { tokenValido } = await import("../server/boletins");
    const domingo = /^\d{4}-\d{2}-\d{2}$/.test(data.domingo) ? data.domingo : "";
    if (!(domingo && tokenValido(`ebd-${domingo}`, data.t))) await acesso();
    const { relatorioChamada } = await import("../server/ebd");
    const { diaBrasilia } = await import("./datas");
    return { ...(await relatorioChamada(domingo)), hoje: diaBrasilia() };
  });
