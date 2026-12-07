/**
 * Biometria no app instalado pela tela de início (iPhone, ou Android pelo navegador).
 * Usa uma chave de acesso do próprio aparelho (WebAuthn, autenticador da plataforma):
 * o sistema pede o Face ID / Touch ID / digital e só então o app abre.
 * Mesma ideia do app nativo: é uma tranca local, a sessão continua no aparelho.
 */
const LIGADA = "iecb.bio.ligada";
const COPIA = "iecb.bio.sessao";
const NOME = "iecb.bio.nome";
const CHAVE = "iecb.bio.chave";

export type Biometria = { ok: boolean; nome: string; tipo: "rosto" | "digital" | "iris" | "outra" };

const ls = () => globalThis.localStorage;
const iOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const aleatorio = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export async function biometriaDoAparelho(): Promise<Biometria> {
  try {
    const ok = typeof PublicKeyCredential !== "undefined" && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
    const rosto = iOS();
    return { ok, nome: rosto ? "Face ID" : "biometria", tipo: rosto ? "rosto" : "digital" };
  } catch { return { ok: false, nome: "", tipo: "outra" }; }
}

export async function biometriaLigada() {
  return ls()?.getItem(LIGADA) === "1" && !!ls()?.getItem(CHAVE);
}

/** Pede a biometria ao sistema com a chave de acesso guardada. */
export async function confirmarBiometria(_motivo?: string) {
  const id = ls()?.getItem(CHAVE);
  if (!id) return false;
  try {
    const r = await navigator.credentials.get({
      publicKey: { challenge: aleatorio(32), rpId: location.hostname, allowCredentials: [{ type: "public-key", id: deB64(id) }], userVerification: "required", timeout: 60_000 },
    });
    return !!r;
  } catch { return false; }
}

export async function ligarBiometria(token: string, nome: string) {
  try {
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge: aleatorio(32),
        rp: { name: "1ª IEC Brasília", id: location.hostname },
        user: { id: aleatorio(16), name: nome, displayName: nome },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
        timeout: 60_000,
        attestation: "none",
      },
    })) as PublicKeyCredential | null;
    if (!cred) return false;
    ls()?.setItem(CHAVE, b64(cred.rawId));
    ls()?.setItem(COPIA, token);
    ls()?.setItem(NOME, nome);
    ls()?.setItem(LIGADA, "1");
    return true;
  } catch { return false; }
}

export async function desligarBiometria() {
  for (const k of [LIGADA, COPIA, NOME, CHAVE]) ls()?.removeItem(k);
}

export async function renovarCopia(token: string) {
  if (await biometriaLigada()) ls()?.setItem(COPIA, token);
}

export const nomeGuardado = () => Promise.resolve(ls()?.getItem(NOME) ?? null);

export async function entrarComBiometria(): Promise<string | null> {
  if (!(await biometriaLigada())) return null;
  if (!(await confirmarBiometria())) return null;
  return ls()?.getItem(COPIA) ?? null;
}
