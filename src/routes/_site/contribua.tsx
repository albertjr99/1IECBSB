import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Copy, QrCode, Smartphone } from "lucide-react";
import { brCode, normalizarChave } from "@/lib/pix";
import { useConteudo } from "@/lib/contexto";
import { CapaPagina } from "@/components/site/Layout";

export const Route = createFileRoute("/_site/contribua")({ component: Contribua, head: () => ({ meta: [{ title: "Contribua" }] }) });

function Copiar({ valor, rotulo = "Copiar", className = "btn-contorno !h-10" }: { valor: string; rotulo?: string; className?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      onClick={() => navigator.clipboard?.writeText(valor).then(() => { setOk(true); setTimeout(() => setOk(false), 2200); })}
      className={className}
    >
      {ok ? <Check size={16} /> : <Copy size={16} />} {ok ? "Copiado!" : rotulo}
    </button>
  );
}

/** QR Code do Pix, desenhado no navegador (SVG nítido em qualquer tela). */
function QrPix({ codigo }: { codigo: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let vivo = true;
    void import("qrcode").then((q) => q.toString(codigo, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#002a47", light: "#ffffff" } })).then((x) => { if (vivo) setSvg(x); });
    return () => { vivo = false; };
  }, [codigo]);
  return (
    <div className="relative aspect-square w-full bg-white p-3 ring-1 ring-linha">
      {svg ? <div className="size-full [&>svg]:size-full" role="img" aria-label="QR Code do Pix" dangerouslySetInnerHTML={{ __html: svg }} /> : <div className="grid size-full place-items-center text-tinta-suave"><QrCode size={40} /></div>}
    </div>
  );
}

function Contribua() {
  const { contribua: c } = useConteudo();
  const semDados = !c.pixChave && !c.contas.length;
  const pix = useMemo(() => (c.pixChave ? brCode({ chave: normalizarChave(c.pixChave, c.pixTipo), nome: "PRIMEIRA IEC BRASILIA" }) : ""), [c.pixChave, c.pixTipo, c.pixFavorecido]);
  return (
    <>
      <CapaPagina rotulo="Dízimos e ofertas" titulo={c.titulo} texto={c.texto} foto="contribua" />
      <section className="container-site grid gap-10 py-20 lg:grid-cols-[1fr_1.1fr]">
        <div>
          {c.versiculo && (
            <figure className="border-l-[3px] border-destaque pl-6">
              <blockquote className="escritura text-[1.65rem] leading-snug text-marca-funda">{c.versiculo}</blockquote>
              {c.referencia && <figcaption className="referencia mt-5 text-tinta-suave">{c.referencia}</figcaption>}
            </figure>
          )}
        </div>
        <div className="grid content-start gap-5">
          {c.pixChave && pix && (
            <div className="border border-linha border-t-[3px] border-t-marca bg-white p-6 sm:p-8">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-marca">Pix</h2>
                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-tinta-suave">Chave {c.pixTipo}</span>
              </div>
              <div className="mt-5 grid items-center gap-6 sm:grid-cols-[200px_1fr]">
                <div className="mx-auto w-[180px] sm:w-full">
                  <QrPix codigo={pix} />
                  <p className="mt-2 text-center text-[12px] text-tinta-suave">Aponte a câmera do app do banco</p>
                </div>
                <div className="grid gap-4">
                  <div>
                    <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-tinta-suave">Chave</p>
                    <p className="mt-1 break-all text-[1.45rem] font-bold leading-tight text-marca tabular-nums">{c.pixChave}</p>
                  </div>
                  <div className="grid gap-2">
                    <Copiar valor={pix} rotulo="Pix copia e cola" className="btn-primario w-full justify-center" />
                    <Copiar valor={c.pixChave} rotulo="Copiar só a chave" className="btn-contorno !h-11 w-full justify-center" />
                  </div>
                  <p className="flex items-start gap-2 text-[13px] leading-snug text-tinta-suave"><Smartphone size={15} className="mt-0.5 shrink-0 text-marca" /><span>No celular: copie o código, abra o app do banco em <b className="text-tinta">Pix › Copia e cola</b> e digite o valor.</span></p>
                </div>
              </div>
              {c.pixFavorecido && <p className="mt-5 border-t border-linha pt-4 text-sm text-tinta-suave">Favorecido: <strong className="text-tinta">{c.pixFavorecido}</strong></p>}
            </div>
          )}
          {c.contas.map((k) => (
            <div key={k.id} data-tilt="4" className="flex gap-5 border border-linha bg-white p-8">
              <dl className="grid flex-1 grid-cols-2 gap-x-6 gap-y-2 text-[15px]">
                <dt className="col-span-2 text-lg font-bold text-marca">{k.banco}</dt>
                {k.agencia && <><dt className="text-tinta-suave">Agência</dt><dd className="font-semibold">{k.agencia}</dd></>}
                {k.conta && <><dt className="text-tinta-suave">Conta</dt><dd className="font-semibold">{k.conta}</dd></>}
                {k.favorecido && <><dt className="text-tinta-suave">Favorecido</dt><dd className="font-semibold">{k.favorecido}</dd></>}
                {k.documento && <><dt className="text-tinta-suave">CNPJ</dt><dd className="font-semibold">{k.documento}</dd></>}
              </dl>
            </div>
          ))}
          {semDados && (
            <p className="rounded-lg bg-white p-8 text-tinta-suave border border-linha">Os dados para contribuição serão publicados em breve. Fale com a secretaria da igreja.</p>
          )}
        </div>
      </section>
    </>
  );
}
