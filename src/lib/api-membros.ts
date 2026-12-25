/** Funções do painel para o app dos membros. */
import { createServerFn } from "@tanstack/react-start";
import type { SituacaoMembro } from "./membros";

// ─── Membros ────────────────────────────────────────────────────────────────

export const listarMembrosPainel = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirAcesso } = await import("../server/auth");
  const { lerMembros, publico } = await import("../server/membros");
  await exigirAcesso("membros");
  return (await lerMembros()).map(publico).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
});

export const salvarMembroPainel = createServerFn({ method: "POST" })
  .validator((d: { id?: string; nome: string; celular: string; email: string; nascimento: string }) => {
    if ((d.nome ?? "").trim().length < 3) throw new Error("Informe o nome.");
    if ((d.celular ?? "").replace(/\D/g, "").length < 10) throw new Error("Informe o celular com DDD.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { lerMembros, gravarMembros, acharPorLogin, novoId } = await import("../server/membros");
    const { registrar } = await import("../server/armazem");
    const { PREFS_PADRAO, formatarCelular } = await import("./membros");
    const s = await exigirAcesso("membros");
    const l = await lerMembros();
    const outro = acharPorLogin(l, data.celular);
    if (outro && outro.id !== data.id) throw new Error(`O celular já está no cadastro de ${outro.nome}.`);
    if (data.id) {
      const m = l.find((x) => x.id === data.id);
      if (!m) throw new Error("Membro não encontrado.");
      Object.assign(m, { nome: data.nome.trim(), celular: formatarCelular(data.celular), email: data.email.trim().toLowerCase(), nascimento: data.nascimento });
    } else {
      l.push({ id: novoId("m"), nome: data.nome.trim(), celular: formatarCelular(data.celular), email: data.email.trim().toLowerCase(), nascimento: data.nascimento, situacao: "ativo", hash: "", trocarSenha: true, criadoEm: new Date().toISOString(), aprovadoEm: new Date().toISOString(), aprovadoPor: s.nome, prefs: { ...PREFS_PADRAO }, favoritos: { versos: [], hinos: [] } });
    }
    await gravarMembros(l);
    await registrar(s.nome, data.id ? "Alterou membro do app" : "Cadastrou membro no app", data.nome);
    return { ok: true };
  });

export const situacaoMembroPainel = createServerFn({ method: "POST" })
  .validator((d: { id: string; situacao: SituacaoMembro }) => d)
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { lerMembros, gravarMembros } = await import("../server/membros");
    const { registrar } = await import("../server/armazem");
    const s = await exigirAcesso("membros");
    const l = await lerMembros();
    const m = l.find((x) => x.id === data.id);
    if (!m) throw new Error("Membro não encontrado.");
    const eraPendente = m.situacao === "pendente";
    m.situacao = data.situacao;
    if (data.situacao === "ativo" && !m.aprovadoEm) { m.aprovadoEm = new Date().toISOString(); m.aprovadoPor = s.nome; }
    await gravarMembros(l);
    await registrar(s.nome, data.situacao === "ativo" ? "Aprovou membro no app" : "Desativou membro no app", m.nome);
    if (eraPendente && data.situacao === "ativo") {
      const { avisarAprovado } = await import("../server/cadastros");
      await avisarAprovado(m.id);
    }
    return { ok: true };
  });

export const senhaProvisoriaMembro = createServerFn({ method: "POST" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const { exigirAcesso, gerarHash } = await import("../server/auth");
    const { lerMembros, gravarMembros } = await import("../server/membros");
    const { registrar } = await import("../server/armazem");
    const { randomInt } = await import("node:crypto");
    const s = await exigirAcesso("membros");
    const l = await lerMembros();
    const m = l.find((x) => x.id === data.id);
    if (!m) throw new Error("Membro não encontrado.");
    const palavras = ["Monte", "Cruz", "Graca", "Rocha", "Farol", "Aurora", "Sinai", "Jordao", "Oliveira", "Videira"];
    const senha = `${palavras[randomInt(palavras.length)]}-${String(randomInt(1_000_000)).padStart(6, "0")}`;
    m.hash = gerarHash(senha);
    m.trocarSenha = true;
    if (m.situacao === "pendente") { m.situacao = "ativo"; m.aprovadoEm = new Date().toISOString(); m.aprovadoPor = s.nome; }
    await gravarMembros(l);
    await registrar(s.nome, "Gerou senha provisória do app", m.nome);
    return { senha, celular: m.celular, nome: m.nome };
  });

export const removerMembroPainel = createServerFn({ method: "POST" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { lerMembros, gravarMembros } = await import("../server/membros");
    const { registrar } = await import("../server/armazem");
    const s = await exigirAcesso("membros");
    const l = await lerMembros();
    const m = l.find((x) => x.id === data.id);
    // pedido de acesso recusado: a pessoa recebe um aviso respeitoso
    if (m?.situacao === "pendente") { const { avisarRecusado } = await import("../server/cadastros"); await avisarRecusado(m.id); }
    await gravarMembros(l.filter((x) => x.id !== data.id));
    await registrar(s.nome, m?.situacao === "pendente" ? "Recusou pedido de acesso ao app" : "Removeu membro do app", m?.nome ?? data.id);
    return { ok: true };
  });

// ─── Reuniões online ────────────────────────────────────────────────────────

export const listarReunioesPainel = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirAcesso } = await import("../server/auth");
  const { lerReunioes } = await import("../server/membros");
  await exigirAcesso("deliberacao");
  return lerReunioes();
});

export const salvarReuniaoPainel = createServerFn({ method: "POST" })
  .validator((d: { id?: string; titulo: string; descricao: string; inicio: string; duracaoMin: number }) => {
    if (!d.titulo?.trim()) throw new Error("Dê um título à reunião.");
    if (!d.inicio || Number.isNaN(new Date(d.inicio).getTime())) throw new Error("Informe a data e o horário.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { lerReunioes, gravarReunioes, novoId } = await import("../server/membros");
    const { registrar } = await import("../server/armazem");
    const { randomBytes } = await import("node:crypto");
    const s = await exigirAcesso("deliberacao");
    const l = await lerReunioes();
    const existente = data.id ? l.find((x) => x.id === data.id) : undefined;
    if (existente) Object.assign(existente, { titulo: data.titulo.trim(), descricao: data.descricao.trim(), inicio: data.inicio, duracaoMin: Math.max(15, data.duracaoMin || 90) });
    else l.push({ id: novoId("r"), titulo: data.titulo.trim(), descricao: data.descricao.trim(), inicio: data.inicio, duracaoMin: Math.max(15, data.duracaoMin || 90), sala: `IECB-${randomBytes(9).toString("base64url")}`, criadaPor: s.nome, criadaEm: new Date().toISOString(), presencas: [] });
    await gravarReunioes(l);
    await registrar(s.nome, existente ? "Alterou reunião online" : "Agendou reunião online", data.titulo);
    if (!existente) {
      const { enviarPush } = await import("../server/push");
      const { quandoLongo } = await import("./datas");
      const quando = quandoLongo(data.inicio);
      await enviarPush("todos", { titulo: "Reunião online", texto: `${data.titulo.trim()} — ${quando}.`, dados: { tela: "inicio" } });
    }
    return { ok: true };
  });

export const cancelarReuniaoPainel = createServerFn({ method: "POST" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { lerReunioes, gravarReunioes } = await import("../server/membros");
    const s = await exigirAcesso("deliberacao");
    const l = await lerReunioes();
    const r = l.find((x) => x.id === data.id);
    if (r) { r.cancelada = true; await gravarReunioes(l); }
    const { registrar } = await import("../server/armazem");
    await registrar(s.nome, "Cancelou reunião online", r?.titulo ?? "");
    return { ok: true };
  });

/** Aviso no celular de todos os membros (ou de alguns). */
export const enviarNotificacaoPainel = createServerFn({ method: "POST" })
  .validator((d: { titulo: string; texto: string; membros?: string[] }) => {
    if (!d.titulo?.trim() || !d.texto?.trim()) throw new Error("Escreva o título e a mensagem.");
    if (d.titulo.length > 60 || d.texto.length > 240) throw new Error("Mensagem longa demais para notificação.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { registrar } = await import("../server/armazem");
    const { enviarPush } = await import("../server/push");
    const s = await exigirAcesso("membros");
    const r = await enviarPush(data.membros?.length ? data.membros : "todos", { titulo: data.titulo.trim(), texto: data.texto.trim(), dados: { tela: "inicio" } });
    await registrar(s.nome, "Enviou notificação aos membros", data.titulo);
    return r;
  });

/** Quantos membros já têm o app das lojas com notificações ligadas. */
export const resumoAparelhosPainel = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirAcesso } = await import("../server/auth");
  const { lerMembros } = await import("../server/membros");
  await exigirAcesso("membros");
  const l = (await lerMembros()).filter((m) => m.situacao === "ativo");
  return { ativos: l.length, comApp: l.filter((m) => m.aparelhos?.length).length };
});

/**
 * Quem está com as notificações ligadas e quem não está, para a liderança
 * cobrar pessoalmente (WhatsApp). "Ligadas" = há ao menos um aparelho
 * registrado (Play Store, App Store ou o app pela tela de início).
 */
export const notificacoesPainel = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirAcesso } = await import("../server/auth");
  const { lerMembros } = await import("../server/membros");
  const { lerCanaisApp } = await import("../server/atividades-app");
  await exigirAcesso("membros");
  const canais = await lerCanaisApp();
  const tipo = (t: string) => (t.startsWith("fcm:") ? "Android" : t.startsWith("apns:") ? "iPhone" : t.startsWith("web:") ? "Tela de início" : "Outro");
  const l = (await lerMembros()).filter((m) => m.situacao === "ativo" && !/\bteste\b|demonstra/i.test(m.nome));
  return l.map((m) => ({
    id: m.id, nome: m.nome, celular: m.celular,
    ligadas: [...new Set((m.aparelhos ?? []).map((a) => tipo(a.token)))],
    canal: canais[m.id]?.canal ?? null,
    visto: canais[m.id]?.em ?? null,
  })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
});

// ─── Fotos de perfil achatadas (iPhone/navegador, antes de 14/12/2026 22h42) ─
// O app pela tela inicial do iPhone não recortava a foto: a imagem retangular
// era espremida num quadrado de 320×320. Aqui o painel lista quem parece ter
// sido afetado; a correção é feita no navegador de quem revisa (canvas) e só
// é gravada depois de conferida. A foto antiga fica guardada para desfazer.

const CORRECAO_FOTO = "2026-12-15T01:42:19.000Z";
const BACKUP_FOTOS = "backup-fotos-achatadas";

/** Largura e altura de um JPEG (lendo o cabeçalho). */
function tamanhoJpeg(dataUrl: string): { w: number; h: number } | null {
  const b = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const marca = b[i + 1]!;
    const tam = b.readUInt16BE(i + 2);
    if (marca >= 0xc0 && marca <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marca)) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + tam;
  }
  return null;
}

async function acessoFotos() {
  const { exigirAcesso } = await import("../server/auth");
  try { return await exigirAcesso("membros"); } catch { return exigirAcesso("secretaria"); }
}

export const fotosAchatadas = createServerFn({ method: "GET" }).handler(async () => {
  await acessoFotos();
  const { lerMembros } = await import("../server/membros");
  const { ler, listarAuditoria } = await import("../server/armazem");
  const { lerPresencaApp } = await import("../server/atividades-app");
  const { lerFichas } = await import("../server/secretaria");
  const backup = (await ler<Record<string, { foto: string; em: string }>>(BACKUP_FOTOS)) ?? {};
  const presenca = await lerPresencaApp();
  const fichas = new Map((await lerFichas()).map((f) => [f.membroId, f]));
  const app = (await listarAuditoria({ desde: "2026-11-01T00:00:00Z", limite: 5000 })).filter((a) => a.acao.startsWith("[app] "));
  const candidatos: { id: string; nome: string; foto: string; onde: string }[] = [];
  const todos = await lerMembros();
  for (const m of todos) {
    if (!m.foto?.startsWith("data:image/jpeg") || backup[m.id]) continue;
    const t = tamanhoJpeg(m.foto);
    if (!t || t.w !== 320 || t.h !== 320) continue; // foto do app (o painel grava 480×480)
    const meus = app.filter((a) => a.autor === m.nome);
    const plataformas = new Set<string>([presenca[m.id]?.plataforma ?? "", ...(m.aparelhos ?? []).map((a) => a.plataforma), ...meus.filter((a) => /Entrou no app/.test(a.acao)).map((a) => a.detalhe)].filter(Boolean));
    const apple = [...plataformas].some((p) => /iphone|ios|navegador|web/i.test(p));
    if (!apple) continue; // no Android o recorte quadrado sempre funcionou
    // mudou o perfil depois da correção: a foto já deve estar certa
    if (meus.some((a) => /Atualizou o perfil/.test(a.acao) && a.criadoEm > CORRECAO_FOTO)) continue;
    // foto que veio da ficha por link (já recortada) e nunca trocada pelo app
    const f = fichas.get(m.id);
    if (f?.recebidaPeloLink && !meus.some((a) => /Atualizou o perfil/.test(a.acao) && a.criadoEm > f.recebidaPeloLink!)) continue;
    candidatos.push({ id: m.id, nome: m.nome, foto: m.foto, onde: [...plataformas].filter((p) => /iphone|ios|navegador|web/i.test(p)).join(", ") });
  }
  const nomes = new Map(todos.map((m) => [m.id, m.nome]));
  return {
    candidatos: candidatos.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    ajustadas: Object.entries(backup).map(([id, b]) => ({ id, nome: nomes.get(id) ?? "Membro removido", em: b.em, original: b.foto, atual: todos.find((m) => m.id === id)?.foto ?? "" })),
  };
});

export const ajustarFotosAchatadas = createServerFn({ method: "POST" })
  .validator((d: { itens: { id: string; foto: string }[] }) => {
    if (!Array.isArray(d?.itens) || !d.itens.length) throw new Error("Nada para ajustar.");
    for (const x of d.itens) if (!/^data:image\/jpeg;base64,/.test(x.foto) || x.foto.length > 400_000) throw new Error("Foto inválida.");
    return d;
  })
  .handler(async ({ data }) => {
    const s = await acessoFotos();
    const { lerMembros, gravarMembros } = await import("../server/membros");
    const { ler, gravar, registrar } = await import("../server/armazem");
    const backup = (await ler<Record<string, { foto: string; em: string }>>(BACKUP_FOTOS)) ?? {};
    const l = await lerMembros();
    const agora = new Date().toISOString();
    const nomes: string[] = [];
    for (const x of data.itens) {
      const m = l.find((y) => y.id === x.id);
      if (!m?.foto) continue;
      backup[m.id] ??= { foto: m.foto, em: agora };
      m.foto = x.foto;
      nomes.push(m.nome);
    }
    await gravar(BACKUP_FOTOS, backup);
    await gravarMembros(l);
    await registrar(s.nome, "Ajustou fotos de perfil achatadas", nomes.join(", ").slice(0, 300));
    return { ajustadas: nomes.length };
  });

export const desfazerAjusteFoto = createServerFn({ method: "POST" })
  .validator((d: { id: string }) => d)
  .handler(async ({ data }) => {
    const s = await acessoFotos();
    const { lerMembros, gravarMembros } = await import("../server/membros");
    const { ler, gravar, registrar } = await import("../server/armazem");
    const backup = (await ler<Record<string, { foto: string; em: string }>>(BACKUP_FOTOS)) ?? {};
    const b = backup[data.id];
    if (!b) throw new Error("Não há foto anterior guardada.");
    const l = await lerMembros();
    const m = l.find((y) => y.id === data.id);
    if (!m) throw new Error("Membro não encontrado.");
    m.foto = b.foto;
    delete backup[data.id];
    await gravarMembros(l);
    await gravar(BACKUP_FOTOS, backup);
    await registrar(s.nome, "Desfez o ajuste da foto", m.nome);
    return { ok: true };
  });

/** Painel: quem aprova cadastros pelo app (recebe aviso a cada novo cadastro). */
export const aprovadoresPainel = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirAcesso } = await import("../server/auth");
  const { lerAprovadores } = await import("../server/cadastros");
  await exigirAcesso("membros");
  return { ids: await lerAprovadores() };
});

export const aprovadoresSalvar = createServerFn({ method: "POST" })
  .validator((d: { ids: string[] }) => {
    if (!Array.isArray(d?.ids) || d.ids.length > 12) throw new Error("Escolha até 12 pessoas.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { gravarAprovadores } = await import("../server/cadastros");
    const { lerMembros } = await import("../server/membros");
    const { registrar } = await import("../server/armazem");
    const s = await exigirAcesso("membros");
    const l = await lerMembros();
    const ids = data.ids.filter((id) => l.some((m) => m.id === id && m.situacao === "ativo"));
    await gravarAprovadores(ids);
    await registrar(s.nome, "Definiu quem aprova cadastros pelo app", ids.map((id) => l.find((m) => m.id === id)?.nome).join(", ") || "ninguém");
    return { ids };
  });

/** Quem pode marcar reuniões online pelo app, além de pastores, administradores e líderes. */
export const organizadoresReuniaoPainel = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirAcesso } = await import("../server/auth");
  const { lerOrganizadores } = await import("../server/reunioes");
  const { dailyConfigurado } = await import("../server/daily");
  await exigirAcesso("membros");
  return { ids: await lerOrganizadores(), configurado: dailyConfigurado() };
});

export const organizadoresReuniaoSalvar = createServerFn({ method: "POST" })
  .validator((d: { ids: string[] }) => {
    if (!Array.isArray(d?.ids) || d.ids.length > 80) throw new Error("Escolha até 80 pessoas.");
    return d;
  })
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { gravarOrganizadores } = await import("../server/reunioes");
    const { lerMembros } = await import("../server/membros");
    const { registrar } = await import("../server/armazem");
    const s = await exigirAcesso("membros");
    const l = await lerMembros();
    const ids = data.ids.filter((id) => l.some((m) => m.id === id && m.situacao === "ativo"));
    await gravarOrganizadores(ids);
    await registrar(s.nome, "Definiu quem marca reuniões online pelo app", `${ids.length} pessoa(s)`);
    return { ids };
  });

/** Versão mínima do app (abaixo dela, o app mostra "Atualize o aplicativo") e aviso de versão nova. */
export const versaoAppPainel = createServerFn({ method: "GET" }).handler(async () => {
  const { exigirAcesso } = await import("../server/auth");
  const { lerVersaoMinima } = await import("../server/versao-app");
  await exigirAcesso("membros");
  return lerVersaoMinima();
});

export const versaoAppSalvar = createServerFn({ method: "POST" })
  .validator((d: { android: string; ios: string; avisar: boolean; bloquearApk?: boolean }) => d)
  .handler(async ({ data }) => {
    const { exigirAcesso } = await import("../server/auth");
    const { gravarVersaoMinima, lerVersaoMinima, versaoValida, compararVersao } = await import("../server/versao-app");
    const { registrar } = await import("../server/armazem");
    const s = await exigirAcesso("membros");
    const android = data.android.trim(), ios = data.ios.trim();
    if ((android && !versaoValida(android)) || (ios && !versaoValida(ios))) throw new Error("Use o número da versão, por exemplo 1.39.0.");
    const antes = await lerVersaoMinima();
    await gravarVersaoMinima({ ...(android ? { android } : {}), ...(ios ? { ios } : {}), bloquearApk: data.bloquearApk ?? antes.bloquearApk ?? true, em: new Date().toISOString(), por: s.nome });
    await registrar(s.nome, "Mudou a versão mínima do app", `Android ${android || "—"} · iPhone ${ios || "—"}`);
    let avisados = 0;
    const subiu = (n: string, a?: string) => !!n && (!a || compararVersao(n, a) > 0);
    if (data.avisar && (subiu(android, antes.android) || subiu(ios, antes.ios))) {
      const { enviarPush } = await import("../server/push");
      // só os aparelhos da loja que tem versão nova (Android: Firebase; iPhone: Apple)
      const prefixos = [...(subiu(android, antes.android) ? ["fcm:"] : []), ...(subiu(ios, antes.ios) ? ["apns:"] : [])];
      const r = await enviarPush("todos", { titulo: "Nova versão do app", texto: "Saiu uma versão nova do aplicativo da igreja. Toque para atualizar e ver as novidades.", dados: { tela: "inicio" } }, { prefixos });
      avisados = r.membros;
    }
    return { ok: true, avisados };
  });
