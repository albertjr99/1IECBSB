/**
 * Armazenamento do servidor.
 *
 * Em produção usa o Postgres do Neon (variável DATABASE_URL, criada sozinha ao
 * ligar o Neon pelo painel da Vercel). As tabelas são criadas na primeira
 * gravação — não há migração para rodar.
 *
 * Sem DATABASE_URL (desenvolvimento local), grava em arquivos JSON na pasta
 * .dados-locais. Na Vercel sem banco, cai para a memória do servidor e avisa:
 * o site funciona, mas o que for editado se perde.
 */
import { neon } from "@neondatabase/serverless";
import { promises as fs } from "node:fs";
import path from "node:path";

type Sql = ReturnType<typeof neon>;
type Pool = import("mysql2/promise").Pool;

let sqlCache: Sql | null = null;
let tabelasProntas: Promise<void> | null = null;

/**
 * Banco em uso. Fica no Neon até a cópia para o MySQL (Hostinger) ser
 * conferida; depois vira "mysql" (precisa da variável MYSQL_URL na Vercel).
 */
export const BANCO_ATIVO: "neon" | "mysql" = "mysql";
/**
 * MySQL: ou um endereço único (MYSQL_URL) ou quatro campos separados, como a
 * Hostinger mostra (MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE e,
 * se precisar, MYSQL_PORT) — assim a senha com símbolos não atrapalha.
 */
export const urlMysql = () => urlMysqlDe(prefixoAtivo());

/**
 * Troca de banco (do MySQL da conta ACIP para o da conta da igreja): os dados do
 * banco novo ficam em MYSQL_NOVO_HOST, MYSQL_NOVO_USER, MYSQL_NOVO_PASSWORD e
 * MYSQL_NOVO_DATABASE. Com "novo", o site passa a usar esses; o antigo (MYSQL_*)
 * fica só como origem da cópia em /api/migracao, até ser desligado.
 */
export const BANCO_MYSQL = "antigo" as "antigo" | "novo";
export type PrefixoMysql = "MYSQL_" | "MYSQL_NOVO_";
const prefixoAtivo = (): PrefixoMysql => (BANCO_MYSQL === "novo" ? "MYSQL_NOVO_" : "MYSQL_");
/** A hospedagem às vezes guarda as aspas junto do valor. */
const semAspas = (v: string | undefined) => (v ?? "").trim().replace(/^(['"])([\s\S]*)\1$/, "$2");
const env = (n: string) => semAspas(process.env[n]);

export function urlMysqlDe(p: PrefixoMysql) {
  // O banco novo também vale pelo DATABASE_URL que a Hostinger cria ao ligar o banco ao app.
  const daHostinger = p === "MYSQL_NOVO_" && /^mysql:\/\//.test(env("DATABASE_URL")) ? env("DATABASE_URL") : "";
  return env(`${p}URL`) || (env(`${p}HOST`) && env(`${p}USER`) && env(`${p}PASSWORD`) && env(`${p}DATABASE`) ? "campos" : null) || daHostinger || null;
}

const pools = new Map<PrefixoMysql, Pool>();
const tabelasPorBanco = new WeakMap<Pool, Promise<void>>();
/** Conexão com um dos bancos MySQL (o do site, ou o outro durante a troca). */
export async function conexaoMysqlDe(p: PrefixoMysql): Promise<Pool | null> {
  const url = urlMysqlDe(p);
  if (!url) return null;
  let pool = pools.get(p);
  if (!pool) {
    const mysql = (await import("mysql2/promise")).default;
    const comum = { connectionLimit: 4, maxIdle: 2, idleTimeout: 30_000, enableKeepAlive: true, charset: "utf8mb4", timezone: "Z", supportBigNumbers: true, connectTimeout: 15_000 };
    pool = url === "campos"
      ? mysql.createPool({ ...comum, host: env(`${p}HOST`), port: Number(env(`${p}PORT`) || 3306), user: env(`${p}USER`), password: env(`${p}PASSWORD`), database: env(`${p}DATABASE`) })
      : mysql.createPool({ ...comum, uri: url });
    pools.set(p, pool);
  }
  return pool;
}
/** Conexão com o MySQL que o site usa. */
export const conexaoMysql = () => conexaoMysqlDe(prefixoAtivo());
async function mysqlAtivo(): Promise<Pool | null> {
  return BANCO_ATIVO === "mysql" ? conexaoMysql() : null;
}
/** Data ISO → DATETIME(3) do MySQL (UTC). */
export const paraDatetime = (iso: string) => new Date(iso).toISOString().replace("T", " ").replace("Z", "");
export async function prepararMysql(p: Pool) {
  let tabelasMysql = tabelasPorBanco.get(p);
  if (!tabelasMysql) {
    tabelasMysql = (async () => {
      await p.query(`CREATE TABLE IF NOT EXISTS site_kv (
        chave VARCHAR(191) NOT NULL PRIMARY KEY,
        valor LONGTEXT NOT NULL,
        atualizado_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);
      await p.query(`CREATE TABLE IF NOT EXISTS site_versoes (
        id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        criado_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        autor VARCHAR(255) NOT NULL,
        resumo TEXT NOT NULL,
        conteudo LONGTEXT NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
      await p.query(`CREATE TABLE IF NOT EXISTS site_auditoria (
        id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        criado_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        autor VARCHAR(255) NOT NULL,
        acao TEXT NOT NULL,
        detalhe TEXT NOT NULL,
        INDEX (criado_em)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
      await p.query(`CREATE TABLE IF NOT EXISTS site_votacao_presenca (
        votacao_id VARCHAR(100) NOT NULL,
        eleitor_id VARCHAR(100) NOT NULL,
        em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (votacao_id, eleitor_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
      await p.query(`CREATE TABLE IF NOT EXISTS site_votacao_cedulas (
        id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        votacao_id VARCHAR(100) NOT NULL,
        opcao TEXT NOT NULL,
        eleitor_id VARCHAR(100) NULL,
        em DATETIME(3) NULL,
        comprovante VARCHAR(64) NOT NULL,
        INDEX (votacao_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
    })().catch((e) => { tabelasPorBanco.delete(p); throw e; });
    tabelasPorBanco.set(p, tabelasMysql);
  }
  return tabelasMysql;
}
type Linha = Record<string, unknown>;
async function q<T = Linha>(p: Pool, texto: string, params: unknown[] = []): Promise<T[]> {
  await prepararMysql(p);
  const [linhas] = await p.query(texto, params);
  return linhas as T[];
}

/**
 * Encontra a conexão do Postgres. A integração do Neon na Vercel pode criar a
 * variável com outro nome (POSTGRES_URL, NEON_DATABASE_URL ou com um prefixo
 * escolhido na hora de conectar, como STORAGE_DATABASE_URL). Por isso procura
 * pelos nomes conhecidos e, se não achar, por qualquer variável cujo valor seja
 * um endereço postgres://.
 */
export function urlDoBanco(): string | null {
  const env = process.env;
  const conhecidos = [
    "DATABASE_URL",
    "POSTGRES_URL",
    "NEON_DATABASE_URL",
    "DATABASE_URL_UNPOOLED",
    "POSTGRES_URL_NON_POOLING",
    "POSTGRES_PRISMA_URL",
  ];
  for (const nome of conhecidos) {
    const v = env[nome];
    if (v && /^postgres(ql)?:\/\//.test(v)) return v;
  }
  const nomes = Object.keys(env).sort((a, b) => {
    // Prefere as conexões com pool (sem UNPOOLED / NON_POOLING no nome).
    const pa = /UNPOOLED|NON_POOLING/.test(a) ? 1 : 0;
    const pb = /UNPOOLED|NON_POOLING/.test(b) ? 1 : 0;
    return pa - pb;
  });
  for (const nome of nomes) {
    const v = env[nome];
    if (v && /^postgres(ql)?:\/\//.test(v) && /(DATABASE|POSTGRES|NEON)/i.test(nome)) return v;
  }
  return null;
}

/** Token do Vercel Blob, aceitando nomes com prefixo (ex.: STORAGE_BLOB_READ_WRITE_TOKEN). */
export function tokenBlob(): string | null {
  const env = process.env;
  if (env.BLOB_READ_WRITE_TOKEN) return env.BLOB_READ_WRITE_TOKEN;
  for (const nome of Object.keys(env)) {
    if (/BLOB_READ_WRITE_TOKEN$/.test(nome) && env[nome]) return env[nome]!;
  }
  return null;
}

/** Nomes (nunca valores) de variáveis que parecem de banco — para diagnóstico no painel. */
export function variaveisDeBanco(): string[] {
  return Object.keys(process.env).filter((n) => /(DATABASE|POSTGRES|NEON|PG|MYSQL)/i.test(n)).sort();
}

function sql(): Sql | null {
  if (BANCO_ATIVO === "mysql") return null;
  const url = urlDoBanco();
  if (!url) return null;
  if (!sqlCache) sqlCache = neon(url);
  return sqlCache;
}

async function prepararTabelas(db: Sql) {
  if (!tabelasProntas) {
    tabelasProntas = (async () => {
      await db`CREATE TABLE IF NOT EXISTS site_kv (
        chave TEXT PRIMARY KEY,
        valor JSONB NOT NULL,
        atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await db`CREATE TABLE IF NOT EXISTS site_versoes (
        id SERIAL PRIMARY KEY,
        criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
        autor TEXT NOT NULL,
        resumo TEXT NOT NULL,
        conteudo JSONB NOT NULL
      )`;
      await db`CREATE TABLE IF NOT EXISTS site_auditoria (
        id SERIAL PRIMARY KEY,
        criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
        autor TEXT NOT NULL,
        acao TEXT NOT NULL,
        detalhe TEXT NOT NULL DEFAULT ''
      )`;
    })().catch((e) => {
      tabelasProntas = null;
      throw e;
    });
  }
  return tabelasProntas;
}

// ─── Modo local (arquivos / memória) ────────────────────────────────────────

const memoria = new Map<string, unknown>();
const pastaLocal = path.resolve(process.cwd(), ".dados-locais");
const naVercel = !!process.env.VERCEL;

export function modoArmazenamento(): "banco" | "arquivo" | "memoria" {
  if (sql() || (BANCO_ATIVO === "mysql" && urlMysql())) return "banco";
  return naVercel ? "memoria" : "arquivo";
}

async function lerLocal<T>(chave: string): Promise<T | null> {
  if (memoria.has(chave)) return memoria.get(chave) as T;
  if (naVercel) return null;
  try {
    const txt = await fs.readFile(path.join(pastaLocal, `${chave.replace(/[^a-z0-9_-]/gi, "_")}.json`), "utf8");
    const v = JSON.parse(txt) as T;
    memoria.set(chave, v);
    return v;
  } catch {
    return null;
  }
}

async function gravarLocal(chave: string, valor: unknown) {
  memoria.set(chave, valor);
  if (naVercel) return;
  await fs.mkdir(pastaLocal, { recursive: true });
  await fs.writeFile(
    path.join(pastaLocal, `${chave.replace(/[^a-z0-9_-]/gi, "_")}.json`),
    JSON.stringify(valor, null, 2),
  );
}

// ─── API ────────────────────────────────────────────────────────────────────

export async function ler<T>(chave: string): Promise<T | null> {
  const my = await mysqlAtivo();
  if (my) {
    const l = await q<{ valor: string }>(my, "SELECT valor FROM site_kv WHERE chave = ?", [chave]);
    return l[0] ? (JSON.parse(l[0].valor) as T) : null;
  }
  const db = sql();
  if (!db) return lerLocal<T>(chave);
  await prepararTabelas(db);
  const linhas = (await db`SELECT valor FROM site_kv WHERE chave = ${chave}`) as { valor: T }[];
  return linhas[0]?.valor ?? null;
}

export async function gravar(chave: string, valor: unknown) {
  const my = await mysqlAtivo();
  if (my) {
    await q(my, "INSERT INTO site_kv (chave, valor, atualizado_em) VALUES (?, ?, NOW(3)) ON DUPLICATE KEY UPDATE valor = VALUES(valor), atualizado_em = NOW(3)", [chave, JSON.stringify(valor)]);
    return;
  }
  const db = sql();
  if (!db) return gravarLocal(chave, valor);
  await prepararTabelas(db);
  await db`INSERT INTO site_kv (chave, valor, atualizado_em)
           VALUES (${chave}, ${JSON.stringify(valor)}::jsonb, now())
           ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor, atualizado_em = now()`;
}

export async function apagar(chave: string) {
  const my = await mysqlAtivo();
  if (my) { await q(my, "DELETE FROM site_kv WHERE chave = ?", [chave]); return; }
  const db = sql();
  if (!db) {
    memoria.delete(chave);
    if (!naVercel) await fs.rm(path.join(pastaLocal, `${chave.replace(/[^a-z0-9_-]/gi, "_")}.json`), { force: true });
    return;
  }
  await prepararTabelas(db);
  await db`DELETE FROM site_kv WHERE chave = ${chave}`;
}

export type Versao = { id: number; criadoEm: string; autor: string; resumo: string };
type VersaoLocal = Versao & { conteudo: unknown };

const MAX_VERSOES = 30;

export async function criarVersao(autor: string, resumo: string, conteudo: unknown) {
  const my = await mysqlAtivo();
  if (my) {
    await q(my, "INSERT INTO site_versoes (autor, resumo, conteudo) VALUES (?, ?, ?)", [autor, resumo, JSON.stringify(conteudo)]);
    const corte = await q<{ id: number }>(my, "SELECT id FROM site_versoes ORDER BY id DESC LIMIT 1 OFFSET ?", [MAX_VERSOES - 1]);
    if (corte[0]) await q(my, "DELETE FROM site_versoes WHERE id < ?", [corte[0].id]);
    return;
  }
  const db = sql();
  if (!db) {
    const lista = (await lerLocal<VersaoLocal[]>("versoes")) ?? [];
    const id = (lista[0]?.id ?? 0) + 1;
    lista.unshift({ id, criadoEm: new Date().toISOString(), autor, resumo, conteudo });
    await gravarLocal("versoes", lista.slice(0, MAX_VERSOES));
    return;
  }
  await prepararTabelas(db);
  await db`INSERT INTO site_versoes (autor, resumo, conteudo) VALUES (${autor}, ${resumo}, ${JSON.stringify(conteudo)}::jsonb)`;
  await db`DELETE FROM site_versoes WHERE id NOT IN (SELECT id FROM site_versoes ORDER BY id DESC LIMIT ${MAX_VERSOES})`;
}

export async function listarVersoes(): Promise<Versao[]> {
  const my = await mysqlAtivo();
  if (my) {
    const l = await q<{ id: number; criado_em: Date; autor: string; resumo: string }>(my, "SELECT id, criado_em, autor, resumo FROM site_versoes ORDER BY id DESC");
    return l.map((x) => ({ id: x.id, criadoEm: new Date(x.criado_em).toISOString(), autor: x.autor, resumo: x.resumo }));
  }
  const db = sql();
  if (!db) {
    const lista = (await lerLocal<VersaoLocal[]>("versoes")) ?? [];
    return lista.map(({ conteudo: _c, ...v }) => v);
  }
  await prepararTabelas(db);
  const linhas = (await db`SELECT id, criado_em, autor, resumo FROM site_versoes ORDER BY id DESC`) as {
    id: number; criado_em: string | Date; autor: string; resumo: string;
  }[];
  return linhas.map((l) => ({ id: l.id, criadoEm: new Date(l.criado_em).toISOString(), autor: l.autor, resumo: l.resumo }));
}

export async function lerVersao(id: number): Promise<unknown | null> {
  const my = await mysqlAtivo();
  if (my) {
    const l = await q<{ conteudo: string }>(my, "SELECT conteudo FROM site_versoes WHERE id = ?", [id]);
    return l[0] ? JSON.parse(l[0].conteudo) : null;
  }
  const db = sql();
  if (!db) {
    const lista = (await lerLocal<VersaoLocal[]>("versoes")) ?? [];
    return lista.find((v) => v.id === id)?.conteudo ?? null;
  }
  await prepararTabelas(db);
  const linhas = (await db`SELECT conteudo FROM site_versoes WHERE id = ${id}`) as { conteudo: unknown }[];
  return linhas[0]?.conteudo ?? null;
}

export type RegistroAuditoria = { id: number; criadoEm: string; autor: string; acao: string; detalhe: string };

/** `em`: só para registros recuperados com a data original (padrão: agora). */
export async function registrar(autor: string, acao: string, detalhe = "", em?: string) {
  const my = await mysqlAtivo();
  if (my) {
    if (em) await q(my, "INSERT INTO site_auditoria (criado_em, autor, acao, detalhe) VALUES (?, ?, ?, ?)", [paraDatetime(em), autor, acao, detalhe]);
    else await q(my, "INSERT INTO site_auditoria (autor, acao, detalhe) VALUES (?, ?, ?)", [autor, acao, detalhe]);
    return;
  }
  const db = sql();
  if (!db) {
    const lista = (await lerLocal<RegistroAuditoria[]>("auditoria")) ?? [];
    lista.unshift({ id: Math.max(0, ...lista.map((a) => a.id)) + 1, criadoEm: em ?? new Date().toISOString(), autor, acao, detalhe });
    lista.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm) || b.id - a.id);
    await gravarLocal("auditoria", lista.slice(0, 3000));
    return;
  }
  await prepararTabelas(db);
  if (em) await db`INSERT INTO site_auditoria (criado_em, autor, acao, detalhe) VALUES (${em}, ${autor}, ${acao}, ${detalhe})`;
  else await db`INSERT INTO site_auditoria (autor, acao, detalhe) VALUES (${autor}, ${acao}, ${detalhe})`;
}

export async function listarAuditoria(filtro: { desde?: string; ate?: string; limite?: number; semApp?: boolean } = {}): Promise<RegistroAuditoria[]> {
  const db = sql();
  const limite = Math.min(filtro.limite ?? 200, 5000);
  const my = await mysqlAtivo();
  if (my) {
    const desde = paraDatetime(filtro.desde ?? "1970-01-01T00:00:00Z");
    const ate = paraDatetime(filtro.ate ?? "9999-12-31T00:00:00Z");
    const l = await q<{ id: number; criado_em: Date; autor: string; acao: string; detalhe: string }>(my,
      `SELECT id, criado_em, autor, acao, detalhe FROM site_auditoria WHERE criado_em >= ? AND criado_em < ?${filtro.semApp ? " AND acao NOT LIKE '[app] %'" : ""} ORDER BY criado_em DESC, id DESC LIMIT ?`, [desde, ate, limite]);
    return l.map((x) => ({ id: x.id, criadoEm: new Date(x.criado_em).toISOString(), autor: x.autor, acao: x.acao, detalhe: x.detalhe }));
  }
  if (!db) {
    const l = (await lerLocal<RegistroAuditoria[]>("auditoria")) ?? [];
    return l.filter((a) => (!filtro.desde || a.criadoEm >= filtro.desde) && (!filtro.ate || a.criadoEm < filtro.ate) && (!filtro.semApp || !a.acao.startsWith("[app] "))).slice(0, limite);
  }
  await prepararTabelas(db);
  const desde = filtro.desde ?? "1970-01-01T00:00:00Z";
  const ate = filtro.ate ?? "9999-12-31T00:00:00Z";
  // "[app] %": atividades do aplicativo dos membros (ficam fora do histórico do site)
  const linhas = (filtro.semApp
    ? await db`SELECT id, criado_em, autor, acao, detalhe FROM site_auditoria WHERE criado_em >= ${desde} AND criado_em < ${ate} AND acao NOT LIKE '[app] %' ORDER BY criado_em DESC, id DESC LIMIT ${limite}`
    : await db`SELECT id, criado_em, autor, acao, detalhe FROM site_auditoria WHERE criado_em >= ${desde} AND criado_em < ${ate} ORDER BY criado_em DESC, id DESC LIMIT ${limite}`) as {
    id: number; criado_em: string | Date; autor: string; acao: string; detalhe: string;
  }[];
  return linhas.map((l) => ({ id: l.id, criadoEm: new Date(l.criado_em).toISOString(), autor: l.autor, acao: l.acao, detalhe: l.detalhe }));
}
