/**
 * Notificações dos apps das lojas, enviadas direto pelo servidor:
 * - Android: Firebase Cloud Messaging (API HTTP v1), com a conta de serviço do
 *   projeto Firebase da igreja.
 * - iPhone: serviço de notificações da Apple (APNs), com a chave .p8 de notificações.
 * As chaves ficam só nas variáveis de ambiente da hospedagem (nunca no código):
 *   FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY
 *     (ou FIREBASE_SERVICE_ACCOUNT com o arquivo .json inteiro)
 *   APNS_KEY_ID, APNS_KEY_P8, APPLE_TEAM_ID
 * O formato do payload segue o que o expo-notifications entende (title, message,
 * body com os dados), para o toque no aviso abrir a tela certa.
 */
import { createSign } from "node:crypto";

export type MsgNativa = { titulo: string; texto: string; dados?: Record<string, string> };

const APP_ID = "br.org.iecbrasilia.membros";

/** Tira aspas que a hospedagem às vezes mantém e reconstrói a chave PEM, mesmo colada numa linha só. */
function limpar(v: string | undefined) {
  return (v ?? "").trim().replace(/^(['"])([\s\S]*)\1$/, "$2").trim();
}
function pem(v: string, tipo: string) {
  const corpo = limpar(v).replace(/\\n/g, "\n").replace(/-----(BEGIN|END)[^-]*-----/g, "").replace(/\s+/g, "");
  if (!corpo) return "";
  return `-----BEGIN ${tipo}-----\n${corpo.match(/.{1,64}/g)!.join("\n")}\n-----END ${tipo}-----\n`;
}
const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64url");

// ─── Firebase (Android) ──────────────────────────────────────────────────────

function contaFirebase(): { projectId: string; email: string; chave: string } | null {
  let projectId = limpar(process.env.FIREBASE_PROJECT_ID);
  let email = limpar(process.env.FIREBASE_CLIENT_EMAIL);
  let chave = process.env.FIREBASE_PRIVATE_KEY ?? "";
  const inteira = limpar(process.env.FIREBASE_SERVICE_ACCOUNT);
  if (inteira) {
    try {
      const j = JSON.parse(inteira) as { project_id?: string; client_email?: string; private_key?: string };
      projectId ||= j.project_id ?? ""; email ||= j.client_email ?? ""; chave ||= j.private_key ?? "";
    } catch { /* usa as variáveis separadas */ }
  }
  const k = pem(chave, "PRIVATE KEY");
  return projectId && email && k ? { projectId, email, chave: k } : null;
}

let tokenGoogle: { valor: string; ate: number } | null = null;

async function acessoGoogle(c: { email: string; chave: string }) {
  if (tokenGoogle && tokenGoogle.ate > Date.now() + 60_000) return tokenGoogle.valor;
  const agora = Math.floor(Date.now() / 1000);
  const cab = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const corpo = b64url(JSON.stringify({ iss: c.email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: agora, exp: agora + 3600 }));
  const ass = createSign("RSA-SHA256").update(`${cab}.${corpo}`).sign(c.chave).toString("base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${cab}.${corpo}.${ass}` }),
    signal: AbortSignal.timeout(10_000),
  });
  const j = (await r.json()) as { access_token?: string; expires_in?: number; error_description?: string };
  if (!j.access_token) throw new Error(`Firebase: ${j.error_description ?? r.status}`);
  tokenGoogle = { valor: j.access_token, ate: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return j.access_token;
}

/** Envia para códigos "fcm:…". Devolve os códigos que o Firebase disse não existirem mais. */
export async function enviarFcm(tokens: string[], msg: MsgNativa, invalidos: Set<string>) {
  if (!tokens.length) return;
  const c = contaFirebase();
  if (!c) { console.warn("push: Firebase não configurado (FIREBASE_*)"); return; }
  const acesso = await acessoGoogle(c);
  const url = `https://fcm.googleapis.com/v1/projects/${c.projectId}/messages:send`;
  const dados = msg.dados ?? {};
  for (let i = 0; i < tokens.length; i += 20) {
    await Promise.all(tokens.slice(i, i + 20).map(async (t) => {
      const r = await fetch(url, {
        method: "POST",
        headers: { authorization: `Bearer ${acesso}`, "content-type": "application/json" },
        body: JSON.stringify({ message: {
          token: t.slice(4),
          data: { title: msg.titulo, message: msg.texto, body: JSON.stringify(dados), channelId: "avisos", color: "#00436F" },
          android: { priority: "HIGH", ttl: "86400s" },
        } }),
        signal: AbortSignal.timeout(10_000),
      }).catch(() => null);
      if (!r || r.ok) return;
      const j = (await r.json().catch(() => null)) as { error?: { status?: string; details?: { errorCode?: string }[] } } | null;
      const codigo = j?.error?.details?.find((d) => d.errorCode)?.errorCode ?? j?.error?.status;
      if (r.status === 404 || codigo === "UNREGISTERED" || (r.status === 400 && codigo === "INVALID_ARGUMENT")) invalidos.add(t);
      else console.warn("push fcm", r.status, codigo);
    }));
  }
}

// ─── Apple (iPhone) ──────────────────────────────────────────────────────────

let tokenApple: { valor: string; ate: number } | null = null;

function acessoApple(): string | null {
  const kid = limpar(process.env.APNS_KEY_ID);
  const time = limpar(process.env.APPLE_TEAM_ID);
  const chave = pem(process.env.APNS_KEY_P8 ?? "", "PRIVATE KEY");
  if (!kid || !time || !chave) return null;
  if (tokenApple && tokenApple.ate > Date.now()) return tokenApple.valor;
  const cab = b64url(JSON.stringify({ alg: "ES256", kid }));
  const corpo = b64url(JSON.stringify({ iss: time, iat: Math.floor(Date.now() / 1000) }));
  const ass = createSign("SHA256").update(`${cab}.${corpo}`).sign({ key: chave, dsaEncoding: "ieee-p1363" }).toString("base64url");
  tokenApple = { valor: `${cab}.${corpo}.${ass}`, ate: Date.now() + 40 * 60_000 };
  return tokenApple.valor;
}

/** Envia para códigos "apns:…" (app da App Store, ambiente de produção). */
export async function enviarApns(tokens: string[], msg: MsgNativa, invalidos: Set<string>) {
  if (!tokens.length) return;
  const jwt = acessoApple();
  if (!jwt) { console.warn("push: Apple não configurada (APNS_KEY_ID, APNS_KEY_P8, APPLE_TEAM_ID)"); return; }
  const http2 = await import("node:http2");
  const sessao = http2.connect(process.env.APNS_HOST || "https://api.push.apple.com");
  sessao.on("error", (e) => console.warn("push apns", e.message));
  const corpo = JSON.stringify({ aps: { alert: { title: msg.titulo, body: msg.texto }, sound: "default" }, body: msg.dados ?? {} });
  try {
    await Promise.all(tokens.map((t) => new Promise<void>((pronto) => {
      const req = sessao.request({
        ":method": "POST", ":path": `/3/device/${t.slice(5)}`,
        authorization: `bearer ${jwt}`, "apns-topic": APP_ID, "apns-push-type": "alert", "apns-priority": "10", "apns-expiration": String(Math.floor(Date.now() / 1000) + 86_400),
        "content-type": "application/json",
      });
      let status = 0; let resp = "";
      req.setTimeout(10_000, () => { req.close(); pronto(); });
      req.on("response", (h) => { status = Number(h[":status"]); });
      req.on("data", (d) => { resp += d; });
      req.on("end", () => {
        if (status === 410 || (status === 400 && /BadDeviceToken|DeviceTokenNotForTopic/.test(resp))) invalidos.add(t);
        else if (status && status !== 200) console.warn("push apns", status, resp.slice(0, 120));
        pronto();
      });
      req.on("error", () => pronto());
      req.end(corpo);
    })));
  } finally {
    sessao.close();
  }
}

/** Conferência das chaves (sem enviar notificação): o Google aceita a conta? a chave da Apple está completa? */
export async function conferirChaves() {
  const c = contaFirebase();
  let firebase = "não configurado";
  if (c) {
    try { await acessoGoogle(c); firebase = `ok (${c.projectId})`; }
    catch (e) { firebase = `erro: ${e instanceof Error ? e.message : String(e)}`; }
  }
  let apple = "não configurada";
  try { if (acessoApple()) apple = "ok (chave lida)"; } catch (e) { apple = `erro: ${e instanceof Error ? e.message : String(e)}`; }
  return { firebase, apple };
}
