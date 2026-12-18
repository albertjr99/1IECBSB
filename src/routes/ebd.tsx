/**
 * Endereço do QR Code das salas da EBD (/ebd?c=…). Quem lê com a câmera do
 * celular cai aqui: a presença é marcada pelo aplicativo da igreja.
 */
import { createFileRoute } from "@tanstack/react-router";
import { GraduationCap, Smartphone } from "lucide-react";
import { useConteudo } from "@/lib/contexto";

export const Route = createFileRoute("/ebd")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>) => ({ c: typeof s.c === "string" ? s.c : "" }),
  head: () => ({ meta: [{ title: "Escola Bíblica Dominical" }, { name: "robots", content: "noindex" }] }),
  component: Pagina,
});

function Pagina() {
  const { geral } = useConteudo();
  const { c } = Route.useSearch();
  return (
    <div className="relative min-h-screen overflow-hidden bg-marca-funda px-4 py-10 sm:py-16">
      <div className="relative mx-auto max-w-xl">
        <div className="mb-6 flex items-center justify-center gap-3 text-white">
          <img src="/simbolo-negativo.svg" alt="" className="w-12" />
          <span className="text-[11px] font-semibold uppercase leading-tight tracking-[0.08em] text-white/85">{geral.nome}</span>
        </div>
        <div className="rounded-lg bg-white p-6 text-center sm:p-9">
          <GraduationCap className="mx-auto text-marca" size={36} />
          <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.18em] text-destaque">Escola Bíblica Dominical</p>
          <h1 className="mt-2 text-2xl font-bold text-marca-funda">Marque a presença pelo app</h1>
          <p className="mt-3 text-[15.5px] text-tinta-suave">Abra o aplicativo da igreja, toque em <b>EBD</b> e depois em <b>Ler QR Code</b>, e aponte para este mesmo código.</p>
          <a href={`/app/ebd${c ? `?c=${encodeURIComponent(c)}` : ""}`} className="mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-md bg-marca px-6 text-[14px] font-bold uppercase tracking-[0.12em] text-white">
            <Smartphone size={17} /> Abrir o app no navegador
          </a>
          <p className="mt-3 text-[12.5px] text-tinta-suave">Use este botão se você usa o app pelo navegador ou pela tela de início do celular.</p>
        </div>
      </div>
    </div>
  );
}
