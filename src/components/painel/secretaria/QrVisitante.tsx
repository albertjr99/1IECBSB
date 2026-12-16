/**
 * QR do culto: o código que leva à página /visitante. Sai como imagem para o
 * telão (1920 × 1080, nas cores da marca) e como cartaz A4 para imprimir.
 */
import { useEffect, useState } from "react";
import { Download, Loader2, Printer, QrCode, X } from "lucide-react";
import QR from "qrcode";
import { Camada } from "../Camada";

const LOGO_NEG = "/marca/logo-horizontal-negativo-branco-cruz-vermelha.svg";
const LOGO_COR = "/marca/logo-horizontal-colorida.svg";
const endereco = () => `${window.location.origin}/visitante`;
const imagem = (src: string) => new Promise<HTMLImageElement>((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = src; });

async function gerarTelao() {
  await Promise.all([document.fonts.load("700 96px Montserrat"), document.fonts.load("500 36px Montserrat")]).catch(() => {});
  const W = 1920, H = 1080;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const x = cv.getContext("2d")!;
  x.fillStyle = "#002A47"; x.fillRect(0, 0, W, H);
  const logo = await imagem(LOGO_NEG);
  const lw = 480; x.drawImage(logo, 120, 150, lw, (logo.height / logo.width) * lw || 130);
  // sobretítulo com a cruzinha vermelha
  x.fillStyle = "#CC2127"; x.fillRect(128, 392, 6, 34); x.fillRect(119, 401, 24, 6);
  x.fillStyle = "#D9E6EF"; x.font = "700 26px Montserrat"; x.letterSpacing = "6px"; x.fillText("PRIMEIRA VEZ AQUI?", 160, 420);
  x.letterSpacing = "-2px"; x.fillStyle = "#FFFFFF"; x.font = "700 104px Montserrat";
  x.fillText("Seja muito", 116, 560); x.fillText("bem-vindo!", 116, 680);
  x.letterSpacing = "0px"; x.fillStyle = "rgba(217,230,239,0.92)"; x.font = "500 36px Montserrat";
  x.fillText("Aponte a câmera do celular para o código", 120, 780); x.fillText("e deixe o seu contato. Leva menos de um minuto.", 120, 832);
  x.fillStyle = "rgba(217,230,239,0.75)"; x.font = "500 26px Montserrat";
  x.fillText(`ou acesse ${endereco().replace(/^https?:\/\//, "")}`, 120, 900);
  const lado = 560;
  x.fillStyle = "#FFFFFF"; x.fillRect(W - 120 - lado - 40, 220, lado + 80, lado + 80);
  const qr = await imagem(await QR.toDataURL(endereco(), { margin: 0, width: lado, color: { dark: "#002A47", light: "#FFFFFF" }, errorCorrectionLevel: "M" }));
  x.drawImage(qr, W - 120 - lado, 260, lado, lado);
  x.fillStyle = "#D9E6EF"; x.font = "600 26px Montserrat"; x.textAlign = "center";
  x.fillText("Abra a câmera e aponte", W - 120 - lado / 2, 260 + lado + 110);
  x.fillStyle = "rgba(255,255,255,0.18)"; x.fillRect(120, H - 80, W - 240, 2);
  return cv.toDataURL("image/png");
}

async function imprimirCartaz() {
  const qr = await QR.toDataURL(endereco(), { margin: 0, width: 900, color: { dark: "#002A47", light: "#FFFFFF" }, errorCorrectionLevel: "M" });
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Cartão do visitante</title>
<style>@page{size:A4;margin:0}body{margin:0;font-family:Montserrat,Arial,sans-serif;color:#1D2B36}
.f{width:210mm;height:297mm;box-sizing:border-box;padding:22mm 20mm;display:flex;flex-direction:column;align-items:center;text-align:center}
.s{display:flex;align-items:center;gap:10px;margin-top:22mm;font-size:13pt;font-weight:700;letter-spacing:.24em;color:#00436F}
.c{width:3mm;height:6mm;position:relative}.c:before,.c:after{content:"";position:absolute;background:#CC2127}.c:before{left:1mm;top:0;width:1mm;height:6mm}.c:after{left:0;top:1.6mm;width:3mm;height:1mm}
h1{font-size:40pt;line-height:1.05;margin:6mm 0 0;color:#00436F;letter-spacing:-.02em}
p{font-size:14pt;line-height:1.5;color:#4E7189;max-width:150mm;margin:6mm 0 0}
.q{margin-top:12mm;padding:8mm;border:1px solid #D9E6EF}.q img{width:95mm;height:95mm;display:block}
.u{margin-top:6mm;font-size:12pt;font-weight:600;color:#00436F}.h{margin-top:auto;width:100%;height:1px;background:#D9E6EF}</style></head>
<body><div class="f"><img src="${LOGO_COR}" style="width:90mm" alt="Primeira Igreja Evangélica Congregacional de Brasília">
<div class="s"><span class="c"></span>PRIMEIRA VEZ AQUI?</div><h1>Seja muito bem-vindo!</h1>
<p>Aponte a câmera do celular para o código e deixe o seu contato. Leva menos de um minuto.</p>
<div class="q"><img src="${qr}" alt="QR Code"></div><div class="u">${endereco().replace(/^https?:\/\//, "")}</div><div class="h"></div></div>
<script>window.onload=()=>setTimeout(()=>window.print(),300)</script></body></html>`);
  w.document.close();
}

export function JanelaQrVisitante({ aoFechar }: { aoFechar: () => void }) {
  const [qr, setQr] = useState("");
  const [gerando, setGerando] = useState(false);
  useEffect(() => { QR.toDataURL(endereco(), { margin: 0, width: 360, color: { dark: "#002A47", light: "#FFFFFF" } }).then(setQr).catch(() => {}); }, []);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") aoFechar(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [aoFechar]);
  const baixar = async () => {
    setGerando(true);
    try { const a = document.createElement("a"); a.href = await gerarTelao(); a.download = "qr-visitante-telao.png"; a.click(); } finally { setGerando(false); }
  };
  return (
    <Camada>
      <div className="sec sec-veu fixed inset-0 z-[70] grid place-items-center p-4" onClick={aoFechar}>
        <div className="ef sec-janela grid w-full max-w-[520px] overflow-hidden" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="QR do culto">
          <header className="flex items-center gap-3 border-b border-p-borda px-6 py-4">
            <span className="sec-icone-3d grid size-11 place-items-center"><QrCode size={20} /></span>
            <div className="flex-1"><h2 className="text-[18px] font-bold text-p-texto">QR do culto</h2><p className="text-[12.5px] text-p-suave">Sempre o mesmo código. Quem escaneia aparece aqui como “QR do culto”.</p></div>
            <button onClick={aoFechar} className="sec-fechar grid size-9 place-items-center text-p-suave" aria-label="Fechar"><X size={18} /></button>
          </header>
          <div className="grid justify-items-center gap-4 p-6">
            <div className="rounded-2xl bg-white p-4 ring-1 ring-p-borda">{qr ? <img src={qr} alt="QR Code da página do visitante" className="size-[220px]" /> : <Loader2 className="m-20 animate-spin text-p-suave" />}</div>
            <a href="/visitante" target="_blank" rel="noopener" className="text-[13px] font-semibold text-p-acento underline underline-offset-2">{endereco().replace(/^https?:\/\//, "")}</a>
            <div className="grid w-full gap-2 sm:grid-cols-2">
              <button disabled={gerando} onClick={baixar} className="ef-btn ef-btn-pri !h-11 !rounded-full">{gerando ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} Imagem para o telão</button>
              <button onClick={() => void imprimirCartaz()} className="ef-btn ef-btn-sec !h-11 !rounded-full"><Printer size={15} /> Cartaz para imprimir</button>
            </div>
            <p className="text-center text-[12px] text-p-suave">A imagem do telão sai em 1920 × 1080, nas cores da igreja. O cartaz sai em A4.</p>
          </div>
        </div>
      </div>
    </Camada>
  );
}
