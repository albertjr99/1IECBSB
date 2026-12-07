/**
 * Notificações no app da tela de início (iPhone com iOS 16.4+, ou navegador).
 * O iPhone só permite pedir a permissão depois de um toque da pessoa, por isso
 * `pedirNotificacoes` é chamado por um botão; `registrarAparelho` só renova
 * a assinatura quando a permissão já foi dada.
 */
import { chamar } from "./api";

let tokenAparelho: string | null = null;
export const aparelhoAtual = () => tokenAparelho;

const suporta = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** O app está aberto pela tela de início (e não numa aba do Safari)? */
export const instalado = () =>
  typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true);

export const iPhone = () =>
  typeof navigator !== "undefined" && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

/** "pedir": pode mostrar o botão · "ativas" · "bloqueadas" · "instalar": no iPhone, só depois de pôr na tela de início · "sem": não há como */
export function estadoNotificacoes(): "pedir" | "ativas" | "bloqueadas" | "instalar" | "sem" {
  if (!suporta()) return iPhone() && !instalado() ? "instalar" : "sem";
  if (Notification.permission === "granted") return "ativas";
  if (Notification.permission === "denied") return "bloqueadas";
  return "pedir";
}

export async function registrarSW() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  return navigator.serviceWorker.register("/app-sw.js", { scope: "/app" }).catch(() => null);
}

const b64ParaBytes = (s: string) => {
  const t = (s + "=".repeat((4 - (s.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
};

async function assinar() {
  const reg = (await registrarSW()) ?? (await navigator.serviceWorker.ready);
  if (!reg) return;
  const { chave } = await chamar<{ chave: string }>("pushChave");
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ParaBytes(chave) });
  tokenAparelho = "web:" + JSON.stringify(sub.toJSON());
  await chamar("aparelho", { token: tokenAparelho, plataforma: "web" });
}

/** Chamado ao entrar: só renova se a pessoa já permitiu. */
export async function registrarAparelho() {
  registrarSW();
  if (!suporta() || Notification.permission !== "granted") return;
  await assinar().catch(() => {});
}

/** Chamado pelo botão "Ativar notificações". */
export async function pedirNotificacoes() {
  if (!suporta()) return false;
  const p = await Notification.requestPermission();
  if (p !== "granted") return false;
  await assinar();
  return true;
}
