import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { BookOpen, FileDown, Files, Share2 } from "lucide-react";
import { toast } from "sonner";
import { listarBoletinsPublicosCompletos } from "@/lib/api-boletim";
import { dataPorExtenso, type Boletim } from "@/lib/boletim";
import { CapaPagina } from "@/components/site/Layout";
import { FolhasEscaladas } from "@/components/boletim/Folhas";
import { LeituraCelular } from "@/components/boletim/LeituraCelular";
import { LeitorBoletim, type ItemBoletim } from "@/components/site/LeitorBoletim";

export const Route = createFileRoute("/_site/boletins")({
  loader: () => listarBoletinsPublicosCompletos(),
  head: () => ({ meta: [{ title: "Boletins" }, { name: "description", content: "Boletim dominical da 1ª IEC Brasília: leia no site ou baixe em PDF." }] }),
  component: Boletins,
});

const pdfDe = (b: Boletim) => `/api/boletim/${b.data}/pdf?baixar=1&v=${encodeURIComponent(b.atualizadoEm)}`;
const paraItem = (b: Boletim): ItemBoletim => ({ data: b.data, titulo: b.titulo, pdf: pdfDe(b), boletim: b });

/** A primeira página de verdade, em miniatura, com profundidade. */
function Capa({ b }: { b: Boletim }) {
  return (
    <div className="capa-3d relative w-full overflow-hidden bg-white" style={{ aspectRatio: "210 / 297" }}>
      <div className="pointer-events-none absolute inset-0">
        <FolhasEscaladas boletim={b} somentePagina={b.paginas[0]?.id} espaco={0} />
      </div>
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/10 to-transparent" />
    </div>
  );
}

/**
 * Boletim: o boletim da semana já aberto na própria página, em modo leitura
 * (abas por parte, começando na pastoral). Ao lado, baixar o PDF, compartilhar
 * e ver as folhas; embaixo, os boletins anteriores — que abrem no mesmo lugar.
 */
function Boletins() {
  const lista = Route.useLoaderData();
  const itens = useMemo(() => [...lista].sort((a, b) => b.data.localeCompare(a.data)), [lista]);
  const [dataAtual, setDataAtual] = useState(itens[0]?.data ?? "");
  const [folhas, setFolhas] = useState(false);
  const leitura = useRef<HTMLElement>(null);
  const b = itens.find((x) => x.data === dataAtual) ?? itens[0];

  // as abas do boletim grudam logo abaixo do cabeçalho do site
  const artigo = useRef<HTMLElement>(null);
  useEffect(() => {
    const cab = document.querySelector<HTMLElement>("header.sticky");
    if (!cab || !artigo.current) return;
    const f = () => artigo.current?.style.setProperty("--bl-topo", `${cab.offsetHeight}px`);
    f();
    const o = new ResizeObserver(f);
    o.observe(cab);
    return () => o.disconnect();
  }, []);

  // link direto: /boletins?ler=AAAA-MM-DD
  useEffect(() => {
    const ler = new URLSearchParams(window.location.search).get("ler");
    if (ler && itens.some((x) => x.data === ler)) setDataAtual(ler);
  }, [itens]);

  const abrir = (x: Boletim) => {
    setDataAtual(x.data);
    window.history.replaceState(null, "", x.data === itens[0]?.data ? "/boletins" : `/boletins?ler=${x.data}`);
    requestAnimationFrame(() => leitura.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const compartilhar = async () => {
    if (!b) return;
    const url = `${window.location.origin}/boletins?ler=${b.data}`;
    if (navigator.share) { try { await navigator.share({ title: `${b.titulo} – ${dataPorExtenso(b.data)}`, url }); return; } catch { /* cancelado */ } }
    await navigator.clipboard?.writeText(url);
    toast.success("Link do boletim copiado.");
  };

  const anteriores = itens.filter((x) => x.data !== b?.data);
  const ehAtual = b?.data === itens[0]?.data;
  return (
    <>
      <CapaPagina rotulo="Semanal" titulo="Boletim dominical" texto="Pastoral, avisos, escala, agenda e motivos de oração da semana." />
      {!b ? (
        <section className="container-site py-16"><p className="border border-linha bg-white p-10 text-center text-tinta-suave">Nenhum boletim publicado ainda.</p></section>
      ) : (
        <>
          <section ref={leitura} className="scroll-mt-24 border-b border-linha bg-papel">
            <div className="container-site grid gap-6 py-8 sm:py-14 lg:gap-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-12">
              {/* o boletim, na página */}
              <article ref={artigo} aria-label={`Boletim de ${dataPorExtenso(b.data)}`} className="order-2 min-w-0 border border-linha bg-white shadow-[0_30px_60px_-40px_rgba(0,42,71,0.45)] lg:order-1">
                <LeituraCelular key={b.data} boletim={b} comecarNaPrimeiraParte />
              </article>

              {/* ao lado: data, baixar, compartilhar */}
              <aside className="order-1 lg:order-2">
                <div className="lg:sticky lg:top-28">
                  <p className="rotulo-secao">{ehAtual ? "Desta semana" : "Boletim anterior"}</p>
                  <h2 className="mt-2 text-[1.4rem] font-bold leading-tight tracking-[-0.02em] text-marca sm:text-[1.9rem] lg:mt-3">{dataPorExtenso(b.data)}</h2>
                  <div className="mt-5 grid grid-cols-3 gap-2 lg:mt-6 lg:grid-cols-1 lg:gap-2.5">
                    <a href={pdfDe(b)} className="btn-primario justify-center !px-2 max-lg:!h-11 max-lg:!text-[11px] max-lg:!tracking-[0.08em]"><FileDown size={17} /> <span className="lg:hidden">PDF</span><span className="max-lg:hidden">Baixar PDF</span></a>
                    <button type="button" onClick={() => setFolhas(true)} className="btn-contorno justify-center !px-2 max-lg:!h-11 max-lg:!text-[11px] max-lg:!tracking-[0.08em]"><Files size={17} /> <span className="lg:hidden">Folhas</span><span className="max-lg:hidden">Ver as folhas</span></button>
                    <button type="button" onClick={compartilhar} className="btn-contorno justify-center !px-2 max-lg:!h-11 max-lg:!text-[11px] max-lg:!tracking-[0.08em]"><Share2 size={17} /> <span className="max-sm:hidden">Compartilhar</span><span className="sm:hidden">Enviar</span></button>
                  </div>
                  {!ehAtual && itens[0] && (
                    <button type="button" onClick={() => abrir(itens[0]!)} className="mt-5 inline-flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.14em] text-marca hover:text-marca-funda"><BookOpen size={15} /> Voltar ao desta semana</button>
                  )}
                </div>
              </aside>
            </div>
          </section>

          {anteriores.length > 0 && (
            <section className="container-site py-16">
              <p className="rotulo-secao">Arquivo</p>
              <h2 className="titulo-secao mt-3">{ehAtual ? "Boletins anteriores" : "Outros boletins"}</h2>
              <ul className="mt-10 grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-3 lg:grid-cols-4">
                {anteriores.map((x) => (
                  <li key={x.id} className="group">
                    <button type="button" onClick={() => abrir(x)} className="block w-full" aria-label={`Ler o boletim de ${dataPorExtenso(x.data)}`}>
                      <Capa b={x} />
                    </button>
                    <p className="mt-5 text-[15px] font-bold text-marca">{dataPorExtenso(x.data)}</p>
                    <div className="mt-2 flex gap-4 text-[12px] font-bold uppercase tracking-[0.14em]">
                      <button type="button" onClick={() => abrir(x)} className="text-marca hover:text-marca-funda">Ler</button>
                      <a href={pdfDe(x)} className="text-tinta-suave hover:text-marca">PDF</a>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      {folhas && b && <LeitorBoletim item={paraItem(b)} folhas aoFechar={() => setFolhas(false)} />}
    </>
  );
}
