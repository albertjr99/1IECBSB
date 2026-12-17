/**
 * Daily.co (vídeo em grupo, Daily Prebuilt): salas privadas e token por pessoa.
 * A chave fica só no servidor, na variável de ambiente DAILY_API_KEY (Vercel).
 * Referência: docs.daily.co › REST API › Rooms e Meeting tokens.
 */
import { randomBytes } from "node:crypto";

const base = () => process.env.DAILY_API_BASE || "https://api.daily.co/v1";
export const dailyConfigurado = () => !!process.env.DAILY_API_KEY;

async function dailyApi<T = Record<string, unknown>>(caminho: string, metodo = "GET", corpo?: unknown): Promise<T> {
  if (!dailyConfigurado()) throw new Error("As reuniões online ainda não foram ligadas pela secretaria.");
  const r = await fetch(`${base()}${caminho}`, {
    method: metodo,
    headers: { authorization: `Bearer ${process.env.DAILY_API_KEY}`, "content-type": "application/json" },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const json = (await r.json().catch(() => ({}))) as T;
  if (!r.ok) {
    console.error("[reuniões] Daily respondeu", r.status, caminho, JSON.stringify(json).slice(0, 300));
    throw new Error("O serviço de vídeo não respondeu agora. Tente de novo em instantes.");
  }
  return json;
}

/**
 * Sala privada (só entra quem tem token), com janela de horário e sem
 * gravação (a propriedade de gravação não é enviada). Interface em português.
 */
export async function criarSala(o: { abreMs: number; fechaMs: number; grupo: boolean }) {
  const nome = `iecb-${randomBytes(12).toString("hex")}`;
  const sala = await dailyApi<{ name: string; url: string }>("/rooms", "POST", {
    name: nome,
    privacy: "private",
    properties: {
      nbf: Math.floor(o.abreMs / 1000),
      exp: Math.floor(o.fechaMs / 1000),
      eject_at_room_exp: true,
      max_participants: 100,
      enable_prejoin_ui: true,
      enable_chat: true,
      enable_advanced_chat: false,
      enable_people_ui: true,
      enable_hand_raising: o.grupo,
      enable_screenshare: true,
      enable_emoji_reactions: true,
      enable_pip_ui: false,
      enable_breakout_rooms: false,
      enable_live_captions_ui: false,
      enable_video_processing_ui: true,
      enable_noise_cancellation_ui: true,
      enable_network_ui: true,
      lang: "pt-BR",
    },
  });
  return { sala: sala.name, url: sala.url };
}

export async function excluirSala(nome: string) {
  await dailyApi(`/rooms/${encodeURIComponent(nome)}`, "DELETE").catch(() => null);
}

/** Link individual: nome fixo (a pessoa não digita), dono só para quem marcou. */
export async function linkDaPessoa(o: { sala: string; url: string; nome: string; id: string; dono: boolean; abreMs: number; fechaMs: number }) {
  const { token } = await dailyApi<{ token: string }>("/meeting-tokens", "POST", {
    properties: {
      room_name: o.sala,
      user_name: o.nome.slice(0, 60),
      user_id: o.id.slice(0, 36),
      is_owner: o.dono,
      nbf: Math.floor(o.abreMs / 1000),
      exp: Math.floor(o.fechaMs / 1000),
      eject_at_token_exp: true,
      enable_recording_ui: false,
      enable_prejoin_ui: true,
      lang: "pt-BR",
    },
  });
  return `${o.url}?t=${encodeURIComponent(token)}`;
}
