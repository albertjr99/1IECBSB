/**
 * Cópia do banco Neon (Postgres) para o MySQL (Hostinger), feita aqui no
 * servidor, onde as duas conexões existem. Só responde a quem tem o código da
 * migração (aqui fica apenas o resumo SHA-256 dele). Nada é apagado no Neon:
 * ele continua como cópia de segurança.
 *
 *   estado   conta as linhas de cada tabela nos dois bancos
 *   copiar   copia uma parte de uma tabela (tabela, de, ate) — pode repetir
 *   conferir compara cada chave do site_kv (resumo do conteúdo) nos dois
 */
import { createFileRoute } from "@tanstack/react-router";
import { createHash, timingSafeEqual } from "node:crypto";

const RESUMO = "2a41e1ff1d245f45e7676ee31de00caa8d5ef887086d6448ca05c6f81568b8ae";
const TABELAS = ["site_kv", "site_versoes", "site_auditoria", "site_votacao_presenca", "site_votacao_cedulas"] as const;
type Tabela = (typeof TABELAS)[number];

function autorizado(request: Request) {
  const t = (request.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  if (!t) return false;
  const a = Buffer.from(createHash("sha256").update(t).digest("hex"));
  return a.length === RESUMO.length && timingSafeEqual(a, Buffer.from(RESUMO));
}
const resumo = (t: string) => createHash("sha256").update(t).digest("hex").slice(0, 16);
const iso = (d: unknown) => (d ? new Date(d as string).toISOString() : null);

async function bancos() {
  const { neon } = await import("@neondatabase/serverless");
  const { urlDoBanco, conexaoMysql, prepararMysql } = await import("@/server/armazem");
  const url = urlDoBanco();
  if (!url) throw new Error("Sem conexão do Neon nas variáveis.");
  const my = await conexaoMysql();
  if (!my) throw new Error("Faltam os dados do MySQL na Vercel (MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE ou MYSQL_URL).");
  await prepararMysql(my);
  return { pg: neon(url), my };
}

async function existe(pg: { query: (t: string, p?: unknown[]) => Promise<unknown> }, t: Tabela) {
  const r = (await pg.query("SELECT to_regclass($1) AS t", [t])) as { t: string | null }[];
  return !!r[0]?.t;
}

async function rodar(request: Request) {
  if (!autorizado(request)) return Response.json({ erro: "não autorizado" }, { status: 401 });
  const corpo = (await request.json().catch(() => ({}))) as { acao?: string; tabela?: Tabela; de?: number; ate?: number };
  try {
    if (corpo.acao === "daily") {
      // Conferência do serviço de vídeo: cria uma sala de teste e apaga em seguida.
      const { dailyConfigurado, criarSala, excluirSala } = await import("@/server/daily");
      if (!dailyConfigurado()) return Response.json({ ok: false, erro: "DAILY_API_KEY ausente" });
      const s = await criarSala({ abreMs: Date.now(), fechaMs: Date.now() + 10 * 60000, grupo: false });
      await excluirSala(s.sala);
      return Response.json({ ok: true, salaTeste: s.sala });
    }
    const { pg, my } = await bancos();
    if (corpo.acao === "estado") {
      const r: Record<string, { neon: number | null; mysql: number }> = {};
      for (const t of TABELAS) {
        const n = (await existe(pg, t)) ? Number(((await pg.query(`SELECT count(*)::int AS n FROM ${t}`)) as { n: number }[])[0]!.n) : null;
        const [m] = await my.query(`SELECT COUNT(*) AS n FROM ${t}`);
        r[t] = { neon: n, mysql: Number((m as { n: number }[])[0]!.n) };
      }
      return Response.json({ ok: true, tabelas: r });
    }
    if (corpo.acao === "copiar") {
      const t = corpo.tabela!;
      if (!TABELAS.includes(t)) throw new Error("tabela inválida");
      if (!(await existe(pg, t))) return Response.json({ ok: true, copiadas: 0, fim: true });
      const de = Math.max(0, Number(corpo.de) || 0), qtd = Math.min(500, Math.max(1, (Number(corpo.ate) || de + 200) - de));
      const ordem = t === "site_kv" ? "chave" : t === "site_votacao_presenca" ? "votacao_id, eleitor_id" : "id";
      const linhas = (await pg.query(`SELECT * FROM ${t} ORDER BY ${ordem} LIMIT ${qtd} OFFSET ${de}`)) as Record<string, unknown>[];
      for (const l of linhas) {
        if (t === "site_kv") await my.query("INSERT INTO site_kv (chave, valor, atualizado_em) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor), atualizado_em = VALUES(atualizado_em)", [l.chave, JSON.stringify(l.valor), new Date(l.atualizado_em as string)]);
        else if (t === "site_versoes") await my.query("INSERT INTO site_versoes (id, criado_em, autor, resumo, conteudo) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE conteudo = VALUES(conteudo)", [l.id, new Date(l.criado_em as string), l.autor, l.resumo, JSON.stringify(l.conteudo)]);
        else if (t === "site_auditoria") await my.query("INSERT INTO site_auditoria (id, criado_em, autor, acao, detalhe) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE detalhe = VALUES(detalhe)", [l.id, new Date(l.criado_em as string), l.autor, l.acao, l.detalhe ?? ""]);
        else if (t === "site_votacao_presenca") await my.query("INSERT IGNORE INTO site_votacao_presenca (votacao_id, eleitor_id, em) VALUES (?, ?, ?)", [l.votacao_id, l.eleitor_id, new Date(l.em as string)]);
        else await my.query("INSERT INTO site_votacao_cedulas (id, votacao_id, opcao, eleitor_id, em, comprovante) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE opcao = VALUES(opcao)", [l.id, l.votacao_id, l.opcao, l.eleitor_id ?? null, l.em ? new Date(l.em as string) : null, l.comprovante]);
      }
      return Response.json({ ok: true, copiadas: linhas.length, fim: linhas.length < qtd });
    }
    if (corpo.acao === "conferir") {
      const a = (await pg.query("SELECT chave, valor FROM site_kv ORDER BY chave")) as { chave: string; valor: unknown }[];
      const [b] = await my.query("SELECT chave, valor FROM site_kv");
      const noMy = new Map((b as { chave: string; valor: string }[]).map((x) => [x.chave, resumo(x.valor)]));
      const diferentes = a.filter((x) => noMy.get(x.chave) !== resumo(JSON.stringify(x.valor))).map((x) => x.chave);
      return Response.json({ ok: true, chaves: a.length, iguais: a.length - diferentes.length, diferentes, soNoMysql: [...noMy.keys()].filter((k) => !a.some((x) => x.chave === k)) });
    }
    return Response.json({ erro: "ação desconhecida" }, { status: 400 });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : String(e), quando: iso(Date.now()) }, { status: 500 });
  }
}

export const Route = createFileRoute("/api/migracao")({
  server: { handlers: { POST: ({ request }) => rodar(request) } },
});
