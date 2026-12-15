import { cn } from "@/lib/utils";

/** Iniciais sem os títulos (Pr., Pb., Dca., Sem.). */
export function iniciais(nome: string) {
  return nome.split(/\s+/).filter((p) => p && !/^(pr|pb|dc|dca|sem|cas)\.?$/i.test(p)).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "?";
}

/** Foto da pessoa, ou as iniciais num círculo azul. */
export function Avatar({ nome, foto, tamanho = 32, className }: { nome: string; foto?: string | null; tamanho?: number; className?: string }) {
  return foto ? (
    <img src={foto} alt="" width={tamanho} height={tamanho} className={cn("shrink-0 rounded-full object-cover ring-1 ring-black/5", className)} style={{ width: tamanho, height: tamanho }} />
  ) : (
    <span className={cn("grid shrink-0 place-items-center rounded-full bg-[#00436f] font-bold text-white", className)} style={{ width: tamanho, height: tamanho, fontSize: Math.round(tamanho * 0.36) }} aria-hidden>
      {iniciais(nome)}
    </span>
  );
}

/** Reduz uma foto no navegador (quadrada, JPEG) antes de enviar. */
export async function fotoQuadrada(arquivo: File, lado = 320): Promise<string> {
  const bmp = await createImageBitmap(arquivo);
  const menor = Math.min(bmp.width, bmp.height);
  const cv = document.createElement("canvas");
  cv.width = lado;
  cv.height = lado;
  cv.getContext("2d")!.drawImage(bmp, (bmp.width - menor) / 2, (bmp.height - menor) / 2, menor, menor, 0, 0, lado, lado);
  return cv.toDataURL("image/jpeg", 0.85);
}

/** Abre uma imagem (data: ou URL) para desenhar num canvas. */
export function carregarImagem(url: string): Promise<HTMLImageElement> {
  return new Promise((ok, erro) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => erro(new Error("Não deu para abrir a foto.")); i.src = url; });
}

/**
 * Redesenha uma foto quadrada mudando a proporção. fator > 1 estica na altura
 * (a foto original era em pé e foi espremida no quadrado); fator < 1 estica na
 * largura (era deitada). posY escolhe que faixa da altura fica (0 = topo).
 */
export function desenharProporcao(img: HTMLImageElement, fator: number, posY = 0.5, lado = 320): string {
  const w = img.naturalWidth, h = img.naturalHeight;
  const cv = document.createElement("canvas");
  cv.width = lado; cv.height = lado;
  const ctx = cv.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  if (fator >= 1) { const sh = h / fator; ctx.drawImage(img, 0, (h - sh) * posY, w, sh, 0, 0, lado, lado); }
  else { const sw = w * fator; ctx.drawImage(img, (w - sw) / 2, 0, sw, h, 0, 0, lado, lado); }
  return cv.toDataURL("image/jpeg", 0.9);
}

/**
 * Desfaz o achatado das fotos de perfil enviadas pelo app antes da correção de
 * 14/12/2026 com a proporção mais comum (3:4). Para acertar à mão, use AjusteProporcao.
 */
export async function desachatar(url: string, direcao: "altura" | "largura", lado = 480): Promise<string> {
  return desenharProporcao(await carregarImagem(url), direcao === "altura" ? 4 / 3 : 3 / 4, 0.5, lado);
}
