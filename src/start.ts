/** Configuração global do TanStack Start: aqui entra o modo de manutenção. */
import { createMiddleware, createStart } from "@tanstack/react-start";
import { MANUTENCAO, mensagemManutencao } from "@/lib/manutencao";

const PAGINA = () => `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="robots" content="noindex" /><meta name="theme-color" content="#002A47" />
<title>${MANUTENCAO.titulo} · Primeira Igreja Evangélica Congregacional de Brasília</title>
<link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700&display=swap" rel="stylesheet" />
<style>
  *{box-sizing:border-box}html,body{margin:0;height:100%}
  body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;padding:32px 24px;text-align:center;
    font-family:Montserrat,system-ui,sans-serif;color:#fff;background:linear-gradient(180deg,#002A47 0%,#003559 60%,#00436F 100%);-webkit-font-smoothing:antialiased;overflow:hidden;position:relative}
  .grafismo{position:absolute;left:50%;bottom:-8vw;width:170vw;max-width:2400px;transform:translateX(-50%);opacity:.12;pointer-events:none}
  img.logo{width:min(300px,72vw);height:auto;position:relative}
  .cart{position:relative;max-width:440px}
  .rot{font-size:11px;font-weight:700;letter-spacing:.22em;color:#D9E6EF;margin:0 0 12px}
  h1{margin:0;font-size:clamp(26px,6vw,34px);font-weight:700;letter-spacing:-.01em}
  p.t{margin:14px 0 0;font-size:16px;line-height:1.6;font-weight:500;color:#D9E6EF}
  .linha{width:44px;height:3px;border-radius:2px;background:#CC2127;margin:22px auto 0}
</style></head>
<body>
  <img class="grafismo" src="/marca/grafismo-monte-transparente-branco.svg" alt="" />
  <img class="logo" src="/marca/logo-horizontal-negativo-branco-cruz-vermelha.svg" alt="Primeira Igreja Evangélica Congregacional de Brasília" />
  <div class="cart"><p class="rot">AVISO</p><h1>${MANUTENCAO.titulo}</h1><p class="t">${MANUTENCAO.texto}</p><div class="linha"></div></div>
</body></html>`;

/**
 * Mudança de endereço: as páginas do endereço antigo (Vercel) levam ao oficial.
 * A API, o app web (/app) e os arquivos continuam respondendo no antigo, para
 * os apps já instalados funcionarem até atualizarem.
 */
const enderecoOficial = createMiddleware({ type: "request" }).server(async ({ request, next }) => {
  const u = new URL(request.url);
  // A API do endereço antigo repassa tudo ao servidor oficial: os apps antigos
  // continuam funcionando e só a Hostinger escreve no banco.
  if (u.hostname.endsWith(".vercel.app") && (u.pathname.startsWith("/api/") || u.pathname.startsWith("/_serverFn")) && u.pathname !== "/api/migracao.env") {
    const cab = new Headers(request.headers);
    for (const h of ["host", "connection", "content-length", "accept-encoding"]) cab.delete(h);
    cab.set("x-forwarded-host", u.host);
    cab.set("x-iecb-via", "vercel");
    const corpo = request.method === "GET" || request.method === "HEAD" ? undefined : await request.arrayBuffer();
    const r = await fetch(`https://1iecbsb.org${u.pathname}${u.search}`, { method: request.method, headers: cab, body: corpo, redirect: "manual" });
    const volta = new Headers(r.headers);
    for (const h of ["content-encoding", "content-length", "transfer-encoding", "connection"]) volta.delete(h);
    return new Response(r.body, { status: r.status, headers: volta });
  }
  if (u.hostname.endsWith(".vercel.app") && request.method === "GET" && !/^\/(api|_serverFn|app|assets|_build)(\/|$)/.test(u.pathname) && !/\.[a-z0-9]{2,5}$/i.test(u.pathname)) {
    return new Response(null, { status: 301, headers: { location: `https://1iecbsb.org${u.pathname}${u.search}` } });
  }
  return next();
});

const manutencao = createMiddleware({ type: "request" }).server(async ({ request, next }) => {
  if (!MANUTENCAO.ativa) return next();
  const caminho = new URL(request.url).pathname;
  // o app pela tela de início carrega normalmente e mostra a tela de ajustes ele mesmo
  if (caminho === "/app" || caminho.startsWith("/app/")) return next();
  // cópia do banco (protegida pelo código da migração)
  if (caminho === "/api/migracao") return next();
  const cabecalhos = { "cache-control": "no-store", "retry-after": "3600" };
  if (caminho.startsWith("/api/") || caminho.startsWith("/_serverFn")) {
    // o app nativo e o da tela de início chamam /api/m com estes cabeçalhos
    const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type, authorization, x-iecb-plataforma" };
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    return Response.json({ ok: false, erro: mensagemManutencao(), manutencao: true, titulo: MANUTENCAO.titulo, texto: MANUTENCAO.texto }, { status: 503, headers: { ...cabecalhos, ...cors } });
  }
  return new Response(PAGINA(), { status: 503, headers: { ...cabecalhos, "content-type": "text/html; charset=utf-8" } });
});

export const startInstance = createStart(() => ({ requestMiddleware: [enderecoOficial, manutencao] }));
