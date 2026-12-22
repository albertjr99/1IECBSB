/** Acessos e atividades do painel: só para quem é administrador de verdade. */
import { createServerFn } from "@tanstack/react-start";

/** Sinal enviado pelo painel aberto (a cada troca de área e de minuto em minuto). */
export const painelPulso = createServerFn({ method: "POST" })
  .validator((d: { area?: string }) => ({ area: String(d?.area ?? "").slice(0, 60) }))
  .handler(async ({ data }) => {
    const { sessaoAtual } = await import("../server/auth");
    const s = sessaoAtual();
    if (!s) return { ok: false };
    const { pulso } = await import("../server/atividades");
    await pulso(s.usuario, s.nome, data.area);
    return { ok: true };
  });

export const atividadesPainel = createServerFn({ method: "GET" })
  .validator((d: { desde: string; ate?: string }) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d?.desde ?? "")) throw new Error("Data inválida.");
    if (d.ate && !/^\d{4}-\d{2}-\d{2}$/.test(d.ate)) throw new Error("Data inválida.");
    return d;
  })
  .handler(async ({ data }) => {
    const { sessaoFresca, listarUsuarios } = await import("../server/auth");
    const s = await sessaoFresca();
    if (!s || (s.papelReal ?? s.papel) !== "admin") throw new Error("Só a administração vê os acessos ao painel.");
    const { listarAuditoria } = await import("../server/armazem");
    // uma vez: atividades do app desde 06/12, recuperadas do que já tinha data
    await (await import("../server/atividades-app")).recuperarAtividadesApp();
    const { lerPresenca, AUSENTE_MS } = await import("../server/atividades");
    // dias no horário de Brasília (UTC−3)
    const desde = `${data.desde}T03:00:00.000Z`;
    const ate = data.ate ? new Date(Date.parse(`${data.ate}T03:00:00.000Z`) + 86_400_000).toISOString() : undefined;
    const usuarios = await listarUsuarios();
    const agora = Date.now();
    const pessoas = await Promise.all(usuarios.map(async (u) => {
      const p = await lerPresenca(u.usuario).catch(() => null);
      const online = Boolean(p && agora - Date.parse(p.em) < AUSENTE_MS);
      return { usuario: u.usuario, nome: u.nome, papel: u.papel, foto: u.foto ?? null, online, area: online ? p!.area : "", visto: p?.em ?? null, desde: online ? p!.desde : null, dispositivo: p?.dispositivo ?? "" };
    }));
    // quem está usando o aplicativo (últimos 10 minutos)
    const { lerPresencaApp, ONLINE_APP_MS } = await import("../server/atividades-app");
    const noApp = Object.values(await lerPresencaApp())
      .filter((p) => p.area && agora - Date.parse(p.em) < ONLINE_APP_MS)
      .sort((a, b) => b.em.localeCompare(a.em));
    const canais = Object.values(await (await import("../server/atividades-app")).lerCanaisApp()).sort((a, b) => b.em.localeCompare(a.em));
    return { registros: await listarAuditoria({ desde, ate, limite: 5000 }), pessoas, noApp, canais, agora: new Date().toISOString() };
  });
