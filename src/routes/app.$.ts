/**
 * App dos membros pela tela de início (iPhone): é o mesmo app do Android,
 * exportado para a web em public/app (scripts/app-web.sh). Os arquivos com
 * nome próprio saem direto de public/app; qualquer tela (/app/escala/…)
 * recebe o index.html e o app abre na tela certa.
 */
import { createFileRoute } from "@tanstack/react-router";

let html: string | null = null;

async function pagina(request: Request) {
  // arquivo que não existe (tem extensão) não vira a página do app
  if (/\.[a-z0-9]{2,5}$/i.test(new URL(request.url).pathname)) return new Response("Não encontrado", { status: 404 });
  if (!html) {
    const r = await fetch(new URL("/app/index.html", request.url));
    if (!r.ok) return new Response("Aplicativo indisponível", { status: 503 });
    html = await r.text();
  }
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" } });
}

export const Route = createFileRoute("/app/$")({
  server: { handlers: { GET: ({ request }) => pagina(request) } },
});
