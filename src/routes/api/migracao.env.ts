import { createFileRoute } from "@tanstack/react-router";

/**
 * TEMPORÁRIO — mudança da Vercel para a Hostinger.
 *
 * Gera o arquivo .env com as variáveis de ambiente do site, para importar no
 * painel da Hostinger ("arraste e solte um arquivo .env"). Na Vercel, parte
 * das variáveis é "Sensitive" e o painel não deixa copiar; o próprio servidor
 * em execução é quem as conhece.
 *
 * Travas: só responde na Vercel, só para a administração do painel com sessão
 * válida (abrir no navegador já logado no painel), só até o fim do prazo e só
 * com a lista fechada de variáveis do site (nenhuma da plataforma). Apagar
 * depois da mudança.
 */
const PRAZO = "2026-12-23T23:59:59-03:00";

const VARIAVEIS = [
  "SESSION_SECRET", "ADMIN_USUARIO", "ADMIN_SENHA", "ADMIN_EMAIL",
  "MYSQL_HOST", "MYSQL_PORT", "MYSQL_USER", "MYSQL_PASSWORD", "MYSQL_DATABASE", "MYSQL_URL",
  "BLOB_READ_WRITE_TOKEN", "DAILY_API_KEY", "VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY",
  "YOUTUBE_API_KEY", "ANTHROPIC_API_KEY", "VITE_GOOGLE_MAPS_KEY", "RECEPCAO_MODELO",
  "GRATIA_HUB_URL", "GRATIA_HUB_TOKEN", "GRATIA_HUB_ORIGEM", "GRATIA_HUB_SEGREDO_RETORNO", "CRON_SECRET",
];

function linha(nome: string, valor: string): string {
  if (/[\r\n]/.test(valor)) return `# ${nome}: valor com várias linhas — adicione à mão no painel da Hostinger`;
  return /[\s#"'=]/.test(valor) ? `${nome}="${valor.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"` : `${nome}=${valor}`;
}

export const Route = createFileRoute("/api/migracao/env")({
  server: {
    handlers: {
      GET: async () => {
        if (!process.env.VERCEL || Date.now() > new Date(PRAZO).getTime()) return new Response("Indisponível.", { status: 404 });
        const { sessaoFresca } = await import("@/server/auth");
        const s = await sessaoFresca().catch(() => null);
        if (!s || s.papel !== "admin") return new Response("Entre no painel (/admin) com a conta de administrador e abra este endereço de novo.", { status: 401 });
        const presentes = VARIAVEIS.filter((n) => process.env[n]);
        const faltando = VARIAVEIS.filter((n) => !process.env[n]);
        console.info(`[migracao] .env gerado para ${s.nome} (${presentes.length} variáveis).`);
        const corpo = [
          "# Variáveis do site da 1ª IEC Brasília para a Hostinger. APAGUE este arquivo depois de importar.",
          "NITRO_PRESET=node-server",
          "NODE_ENV=production",
          "IECB_LIMPEZA=1",
          ...presentes.map((n) => linha(n, process.env[n]!)),
          "",
          `# Não configuradas na Vercel (normal se o recurso não é usado): ${faltando.join(", ") || "nenhuma"}`,
          "",
        ].join("\n");
        return new Response(corpo, { headers: { "content-type": "text/plain; charset=utf-8", "content-disposition": 'attachment; filename="iecb.env"', "cache-control": "no-store" } });
      },
    },
  },
});
