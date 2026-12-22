/**
 * Segurança dos acessos: endereço IP de quem fez o pedido e cidade/provedor
 * aproximados por esse IP (serviço público ipwho.is, com memória de 1 dia).
 * Na Hostinger o IP vem em x-forwarded-for; pelo endereço antigo (Vercel), o
 * repasse mantém o IP original no começo da lista.
 */
export const ipDoPedido = (request: Request) =>
  (request.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || request.headers.get("x-real-ip") || "";
const locais = new Map<string, { texto: string; em: number }>();
export async function localDoIp(ip: string): Promise<string> {
  if (!ip || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|fc|fd)/.test(ip)) return "";
  const c = locais.get(ip);
  if (c && Date.now() - c.em < 86_400_000) return c.texto;
  try {
    const r = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=success,city,region_code,country_code,connection`, { signal: AbortSignal.timeout(2500) });
    const j = (await r.json()) as { success?: boolean; city?: string; region_code?: string; country_code?: string; connection?: { org?: string; isp?: string } };
    const texto = j.success ? [[j.city, j.region_code].filter(Boolean).join("/"), j.country_code !== "BR" ? j.country_code : "", j.connection?.org || j.connection?.isp].filter(Boolean).join(" · ") : "";
    locais.set(ip, { texto, em: Date.now() });
    if (locais.size > 500) locais.delete(locais.keys().next().value!);
    return texto;
  } catch { return ""; }
}

/** Mesma coisa a partir dos cabeçalhos do pedido atual (funções do painel). */
export async function origemDosCabecalhos(cab: (nome: string) => string | undefined) {
  const ip = (cab("x-forwarded-for") ?? "").split(",")[0]!.trim() || cab("x-real-ip") || "";
  const local = await localDoIp(ip);
  return [ip && `IP ${ip}`, local].filter(Boolean).join(" · ");
}
