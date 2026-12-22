/**
 * Troca de banco: cópia do MySQL da conta ACIP (MYSQL_*) para o MySQL da conta
 * da igreja (MYSQL_NOVO_*), feita aqui no servidor, onde as duas conexões
 * existem. Só responde a quem tem o código da migração (aqui fica apenas o
 * resumo SHA-256 dele). Nada é apagado no banco antigo: ele continua como cópia
 * de segurança até a troca ser conferida.
 *
 *   estado    conta as linhas de cada tabela nos dois bancos
 *   copiar    copia uma parte de uma tabela (tabela, de, ate) — pode repetir
 *   conferir  compara cada chave do site_kv e as tabelas de registro nos dois
 *   delta     depois da troca: traz do antigo o que mudou nele desde `desde`
 *   push      confere as chaves do Firebase e da Apple (sem enviar nada)
 *   daily     confere o serviço de vídeo
 */
import { createFileRoute } from "@tanstack/react-router";
import { createHash, timingSafeEqual } from "node:crypto";
import type { Pool } from "mysql2/promise";

const RESUMO = "2a41e1ff1d245f45e7676ee31de00caa8d5ef887086d6448ca05c6f81568b8ae";
const TABELAS = ["site_kv", "site_versoes", "site_auditoria", "site_votacao_presenca", "site_votacao_cedulas"] as const;
type Tabela = (typeof TABELAS)[number];
const ORDEM: Record<Tabela, string> = { site_kv: "chave", site_versoes: "id", site_auditoria: "id", site_votacao_presenca: "votacao_id, eleitor_id", site_votacao_cedulas: "id" };

function autorizado(request: Request) {
  const t = (request.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  if (!t) return false;
  const a = Buffer.from(createHash("sha256").update(t).digest("hex"));
  return a.length === RESUMO.length && timingSafeEqual(a, Buffer.from(RESUMO));
}
const resumo = (t: string) => createHash("sha256").update(t).digest("hex").slice(0, 16);
type L = Record<string, unknown>;
async function linhas(p: Pool, sql: string, params: unknown[] = []) {
  const [r] = await p.query(sql, params);
  return r as L[];
}

/** origem = o banco antigo (ACIP); destino = o novo (conta da igreja), seja qual for o ativo. */
async function bancos() {
  const { conexaoMysqlDe, prepararMysql } = await import("@/server/armazem");
  const origem = await conexaoMysqlDe("MYSQL_");
  if (!origem) throw new Error("Faltam os dados do banco antigo (MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE).");
  const destino = await conexaoMysqlDe("MYSQL_NOVO_");
  if (!destino) throw new Error("Faltam os dados do banco novo (MYSQL_NOVO_HOST, MYSQL_NOVO_USER, MYSQL_NOVO_PASSWORD, MYSQL_NOVO_DATABASE).");
  await prepararMysql(origem);
  await prepararMysql(destino);
  return { origem, destino };
}

async function gravarLinha(d: Pool, t: Tabela, l: L) {
  if (t === "site_kv") await d.query("INSERT INTO site_kv (chave, valor, atualizado_em) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor), atualizado_em = VALUES(atualizado_em)", [l.chave, l.valor, l.atualizado_em]);
  else if (t === "site_versoes") await d.query("INSERT INTO site_versoes (id, criado_em, autor, resumo, conteudo) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE conteudo = VALUES(conteudo)", [l.id, l.criado_em, l.autor, l.resumo, l.conteudo]);
  else if (t === "site_auditoria") await d.query("INSERT INTO site_auditoria (id, criado_em, autor, acao, detalhe) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE detalhe = VALUES(detalhe)", [l.id, l.criado_em, l.autor, l.acao, l.detalhe ?? ""]);
  else if (t === "site_votacao_presenca") await d.query("INSERT IGNORE INTO site_votacao_presenca (votacao_id, eleitor_id, em) VALUES (?, ?, ?)", [l.votacao_id, l.eleitor_id, l.em]);
  else await d.query("INSERT INTO site_votacao_cedulas (id, votacao_id, opcao, eleitor_id, em, comprovante) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE opcao = VALUES(opcao)", [l.id, l.votacao_id, l.opcao, l.eleitor_id ?? null, l.em ?? null, l.comprovante]);
}

async function rodar(request: Request) {
  if (!autorizado(request)) return Response.json({ erro: "não autorizado" }, { status: 401 });
  const corpo = (await request.json().catch(() => ({}))) as { acao?: string; tabela?: Tabela; de?: number; ate?: number; desde?: string };
  try {
    if (corpo.acao === "daily") {
      const { dailyConfigurado, criarSala, excluirSala } = await import("@/server/daily");
      if (!dailyConfigurado()) return Response.json({ ok: false, erro: "DAILY_API_KEY ausente" });
      const s = await criarSala({ abreMs: Date.now(), fechaMs: Date.now() + 10 * 60000, grupo: false });
      await excluirSala(s.sala);
      return Response.json({ ok: true, salaTeste: s.sala });
    }
    if (corpo.acao === "push") {
      const { conferirChaves } = await import("@/server/push-nativo");
      return Response.json({ ok: true, ...(await conferirChaves()) });
    }
    const { BANCO_MYSQL } = await import("@/server/armazem");
    const { origem, destino } = await bancos();
    if (corpo.acao === "estado") {
      const r: Record<string, { antigo: number; novo: number }> = {};
      for (const t of TABELAS) {
        const [a] = await linhas(origem, `SELECT COUNT(*) AS n FROM ${t}`);
        const [b] = await linhas(destino, `SELECT COUNT(*) AS n FROM ${t}`);
        r[t] = { antigo: Number(a!.n), novo: Number(b!.n) };
      }
      return Response.json({ ok: true, siteUsa: BANCO_MYSQL, tabelas: r });
    }
    if (corpo.acao === "copiar") {
      const t = corpo.tabela!;
      if (!TABELAS.includes(t)) throw new Error("tabela inválida");
      const de = Math.max(0, Number(corpo.de) || 0), qtd = Math.min(500, Math.max(1, (Number(corpo.ate) || de + 200) - de));
      const ls = await linhas(origem, `SELECT * FROM ${t} ORDER BY ${ORDEM[t]} LIMIT ${qtd} OFFSET ${de}`);
      for (const l of ls) await gravarLinha(destino, t, l);
      return Response.json({ ok: true, copiadas: ls.length, fim: ls.length < qtd });
    }
    if (corpo.acao === "conferir") {
      const a = await linhas(origem, "SELECT chave, valor FROM site_kv");
      const b = await linhas(destino, "SELECT chave, valor FROM site_kv");
      const noNovo = new Map(b.map((x) => [String(x.chave), resumo(String(x.valor))]));
      const diferentes = a.filter((x) => noNovo.get(String(x.chave)) !== resumo(String(x.valor))).map((x) => x.chave);
      const outras: Record<string, { antigo: string; novo: string }> = {};
      for (const t of TABELAS.filter((x) => x !== "site_kv")) {
        const assinatura = async (p: Pool) => {
          const ls = await linhas(p, `SELECT * FROM ${t} ORDER BY ${ORDEM[t]}`);
          return `${ls.length}:${resumo(JSON.stringify(ls))}`;
        };
        outras[t] = { antigo: await assinatura(origem), novo: await assinatura(destino) };
      }
      return Response.json({ ok: true, chaves: a.length, iguais: a.length - diferentes.length, diferentes, soNoNovo: [...noNovo.keys()].filter((k) => !a.some((x) => x.chave === k)), outras });
    }
    if (corpo.acao === "delta") {
      // Depois da troca: o que o banco antigo recebeu desde `desde` (ex.: durante a publicação).
      const desde = new Date(corpo.desde ?? Date.now() - 3600e3);
      let kv = 0, registros = 0;
      for (const l of await linhas(origem, "SELECT * FROM site_kv WHERE atualizado_em > ?", [desde])) {
        const [atual] = await linhas(destino, "SELECT atualizado_em FROM site_kv WHERE chave = ?", [l.chave]);
        if (!atual || new Date(atual.atualizado_em as string) < new Date(l.atualizado_em as string)) { await gravarLinha(destino, "site_kv", l); kv++; }
      }
      for (const l of await linhas(origem, "SELECT * FROM site_auditoria WHERE criado_em > ?", [desde])) {
        const [ja] = await linhas(destino, "SELECT id FROM site_auditoria WHERE criado_em = ? AND autor = ? AND acao = ? LIMIT 1", [l.criado_em, l.autor, l.acao]);
        if (!ja) { await destino.query("INSERT INTO site_auditoria (criado_em, autor, acao, detalhe) VALUES (?, ?, ?, ?)", [l.criado_em, l.autor, l.acao, l.detalhe ?? ""]); registros++; }
      }
      return Response.json({ ok: true, kv, registros });
    }
    return Response.json({ erro: "ação desconhecida" }, { status: 400 });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : String(e), quando: new Date().toISOString() }, { status: 500 });
  }
}

export const Route = createFileRoute("/api/migracao")({
  server: { handlers: { POST: ({ request }) => rodar(request) } },
});
