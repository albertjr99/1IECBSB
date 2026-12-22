/**
 * Notificações no celular.
 * - Apps das lojas: direto pelo Firebase (Android, "fcm:…") e pela Apple (iPhone,
 *   "apns:…"), em push-nativo.ts. Códigos antigos da Expo seguem pelo serviço da Expo.
 * - App pela tela de início (iPhone, iOS 16.4+): Web Push padrão, com chaves VAPID
 *   geradas uma vez e guardadas no banco (nunca no código).
 * Falha de envio nunca derruba a ação que a disparou.
 */
import { lerMembros, gravarMembros } from "./membros";

const WEB = "web:";

/** Chaves VAPID: das variáveis de ambiente, ou geradas na primeira vez e guardadas. */
export async function chavesWebPush() {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  const { ler, gravar } = await import("./armazem");
  const salvas = await ler<{ publicKey: string; privateKey: string }>("push-vapid");
  if (salvas?.publicKey) return salvas;
  const webpush = (await import("web-push")).default;
  const novas = webpush.generateVAPIDKeys();
  await gravar("push-vapid", novas);
  return novas;
}

async function enviarWeb(tokens: string[], msg: Mensagem, invalidos: Set<string>) {
  if (!tokens.length) return;
  const webpush = (await import("web-push")).default;
  const k = await chavesWebPush();
  webpush.setVapidDetails("mailto:secretaria@iecbrasilia.org.br", k.publicKey, k.privateKey);
  const corpo = JSON.stringify({ titulo: msg.titulo, texto: msg.texto, dados: msg.dados ?? {} });
  await Promise.all(tokens.map(async (t) => {
    try { await webpush.sendNotification(JSON.parse(t.slice(WEB.length)), corpo, { TTL: 86_400, timeout: 10_000 }); }
    catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410 || c === 403) invalidos.add(t); }
  }));
}

export type Destino = "todos" | string[];

type Mensagem = { titulo: string; texto: string; dados?: Record<string, string> };

/** `soWeb`: só o app pela tela de início (o APK agenda os próprios lembretes de escala). */
export async function enviarPush(destino: Destino, msg: Mensagem, opcoes: { soWeb?: boolean; exceto?: string[]; prefixos?: string[]; pendentes?: boolean } = {}): Promise<{ aparelhos: number; membros: number; falhou?: boolean }> {
  try {
    const membros = (await lerMembros()).filter((m) => (m.situacao === "ativo" || (opcoes.pendentes && m.situacao === "pendente")) && (destino === "todos" || destino.includes(m.id)) && !opcoes.exceto?.includes(m.id));
    const todos = membros.flatMap((m) => (m.aparelhos ?? []).map((a) => a.token)).filter((t) => !opcoes.soWeb || t.startsWith(WEB)).filter((t) => !opcoes.prefixos || opcoes.prefixos.some((p) => t.startsWith(p)));
    if (!todos.length) return { aparelhos: 0, membros: 0 };
    const invalidos = new Set<string>();
    await enviarWeb(todos.filter((t) => t.startsWith(WEB)), msg, invalidos);
    const { enviarFcm, enviarApns } = await import("./push-nativo");
    await Promise.all([
      enviarFcm(todos.filter((t) => t.startsWith("fcm:")), msg, invalidos).catch((e) => console.error("push fcm", e)),
      enviarApns(todos.filter((t) => t.startsWith("apns:")), msg, invalidos).catch((e) => console.error("push apns", e)),
    ]);
    const tokens = todos.filter((t) => t.startsWith("ExponentPushToken"));
    for (let i = 0; i < tokens.length; i += 100) {
      const lote = tokens.slice(i, i + 100);
      const r = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(lote.map((to) => ({ to, title: msg.titulo, body: msg.texto, data: msg.dados ?? {}, sound: "default", channelId: "avisos" }))),
        signal: AbortSignal.timeout(10_000),
      }).catch(() => null);
      const j = (await r?.json().catch(() => null)) as { data?: { status: string; details?: { error?: string } }[] } | null;
      j?.data?.forEach((d, k) => { if (d.details?.error === "DeviceNotRegistered") invalidos.add(lote[k]!); });
    }
    if (invalidos.size) {
      const l = await lerMembros();
      for (const m of l) if (m.aparelhos) m.aparelhos = m.aparelhos.filter((a) => !invalidos.has(a.token));
      await gravarMembros(l);
    }
    return { aparelhos: todos.length - invalidos.size, membros: membros.length };
  } catch (e) {
    console.error("push", e);
    return { aparelhos: 0, membros: 0, falhou: true };
  }
}

/** Envia só na primeira vez para cada chave (ex.: o mesmo boletim republicado não avisa de novo). */
export async function avisarUmaVez(chave: string, destino: Destino, msg: Mensagem, opcoes: { soWeb?: boolean; exceto?: string[] } = {}) {
  const { ler, gravar } = await import("./armazem");
  const feitos = (await ler<string[]>("push-enviados")) ?? [];
  if (feitos.includes(chave)) return;
  await gravar("push-enviados", [chave, ...feitos].slice(0, 3000));
  const r = await enviarPush(destino, msg, opcoes);
  // falhou (ex.: banco fora do ar): desmarca para tentar de novo na próxima rodada
  if (r.falhou) {
    const agora = (await ler<string[]>("push-enviados").catch(() => null)) ?? [];
    await gravar("push-enviados", agora.filter((k) => k !== chave)).catch(() => null);
  }
}
