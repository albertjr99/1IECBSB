/**
 * Administradores escolhem como querem ver o painel: como administrador, pastor,
 * comunicação ou secretaria. As permissões do perfil escolhido valem de verdade
 * (dá para ver e editar como aquele perfil), até trocar de novo.
 */
import { useEffect, useState, type ComponentType, type PointerEvent } from "react";
import { BookUser, Church, Loader2, Megaphone, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { trocarVisao } from "@/lib/api";
import { cn } from "@/lib/utils";

export type Visao = "admin" | "pastor" | "comunicacao" | "secretaria";

const OPCOES: { id: Visao; titulo: string; texto: string; Icone: ComponentType<{ size?: number; strokeWidth?: number }> }[] = [
  { id: "pastor", titulo: "Ver como pastores", texto: "Boletim, Secretaria, escalas, votação e alterações.", Icone: Church },
  { id: "comunicacao", titulo: "Ver como Comunicação", texto: "Conteúdo do site e suporte.", Icone: Megaphone },
  { id: "admin", titulo: "Ver como administradores", texto: "Tudo, inclusive usuários e identidade visual.", Icone: ShieldCheck },
  { id: "secretaria", titulo: "Ver como secretária", texto: "Só a área da Secretaria.", Icone: BookUser },
];

export const ROTULO_VISAO: Record<Visao, string> = { admin: "Administrador", pastor: "Pastor", comunicacao: "Comunicação", secretaria: "Secretaria" };

export function EscolherVisao({ nome, atual, aoEscolher, aoFechar }: { nome: string; atual: Visao; aoEscolher: (v: Visao) => void; aoFechar?: () => void }) {
  const [visivel, setVisivel] = useState(false);
  const [indo, setIndo] = useState<Visao | null>(null);
  useEffect(() => { const t = setTimeout(() => setVisivel(true), 30); return () => clearTimeout(t); }, []);

  const escolher = async (v: Visao) => {
    setIndo(v);
    try { await trocarVisao({ data: { papel: v } }); aoEscolher(v); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro"); setIndo(null); }
  };

  return (
    <div className={cn("fixed inset-0 z-[80] grid place-items-center overflow-y-auto p-4 transition-all duration-500", visivel ? "bg-[#001426]/55 backdrop-blur-xl" : "bg-transparent backdrop-blur-0")}>
      {/* brilhos de fundo */}
      <div aria-hidden className="pointer-events-none absolute -left-32 -top-32 size-[520px] rounded-full bg-[#1a6597]/40 blur-[120px]" />
      <div aria-hidden className="pointer-events-none absolute -bottom-40 -right-24 size-[560px] rounded-full bg-[#00436f]/50 blur-[130px]" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Como você quer ver o painel?"
        className={cn(
          "relative w-full max-w-[860px] border border-white/20 bg-white/[0.12] p-6 text-white shadow-[0_50px_120px_-40px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.35)] backdrop-blur-2xl transition-all duration-700 sm:p-10",
          visivel ? "translate-y-0 scale-100 opacity-100" : "translate-y-8 scale-95 opacity-0",
        )}
        style={{ transitionTimingFunction: "cubic-bezier(0.2, 0.8, 0.2, 1)" }}
      >
        {aoFechar && <button onClick={aoFechar} className="absolute right-4 top-4 grid size-10 place-items-center text-white/70 hover:bg-white/10 hover:text-white" aria-label="Fechar"><X size={20} /></button>}
        <div className="flex items-center gap-3">
          <img src="/simbolo-negativo.svg" alt="" className="w-11" />
          <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-white/70">Painel · 1ª IEC Brasília</p>
        </div>
        <h2 className="mt-5 text-[28px] font-bold leading-tight tracking-[-0.02em] sm:text-[34px]">Olá, {nome.split(" ")[0]}! Como quer ver o painel hoje?</h2>
        <p className="mt-2 max-w-[60ch] text-[15.5px] text-white/75">Você entra com as permissões do perfil escolhido: vê e edita exatamente como essa pessoa. Dá para trocar a qualquer momento no topo do painel.</p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2" style={{ perspective: "1200px" }}>
          {OPCOES.map((o, i) => <Cartao3D key={o.id} o={o} atual={atual === o.id} indo={indo === o.id} atraso={visivel ? 140 + i * 90 : 0} visivel={visivel} onClick={() => !indo && escolher(o.id)} />)}
        </div>
      </div>
    </div>
  );
}

function Cartao3D({ o, atual, indo, atraso, visivel, onClick }: { o: (typeof OPCOES)[number]; atual: boolean; indo: boolean; atraso: number; visivel: boolean; onClick: () => void }) {
  const [giro, setGiro] = useState({ x: 0, y: 0, luz: 50 });
  const mover = (e: PointerEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    setGiro({ x: (0.5 - py) * 12, y: (px - 0.5) * 14, luz: px * 100 });
  };
  return (
    <button
      onClick={onClick}
      onPointerMove={mover}
      onPointerLeave={() => setGiro({ x: 0, y: 0, luz: 50 })}
      className={cn(
        "group relative flex items-start gap-4 overflow-hidden border p-5 text-left transition-[opacity,translate,border-color,background-color] duration-500",
        atual ? "border-white/70 bg-white/[0.22]" : "border-white/20 bg-white/[0.08] hover:border-white/50 hover:bg-white/[0.14]",
        visivel ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0",
      )}
      style={{
        transitionDelay: `${atraso}ms`,
        transform: `rotateX(${giro.x}deg) rotateY(${giro.y}deg)`,
        transformStyle: "preserve-3d",
        boxShadow: "0 30px 60px -30px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.25)",
      }}
    >
      {/* reflexo que acompanha o mouse */}
      <span aria-hidden className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ background: `radial-gradient(400px circle at ${giro.luz}% 0%, rgba(255,255,255,0.22), transparent 60%)` }} />
      <span className="relative grid size-14 shrink-0 place-items-center bg-white text-[#00436f] shadow-[0_14px_30px_-12px_rgba(0,0,0,0.6)]" style={{ transform: "translateZ(40px)" }}>
        {indo ? <Loader2 size={24} className="animate-spin" /> : <o.Icone size={26} strokeWidth={1.8} />}
      </span>
      <span className="relative" style={{ transform: "translateZ(24px)" }}>
        <span className="flex items-center gap-2 text-[17px] font-bold">{o.titulo}{atual && <span className="bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#00436f]">Atual</span>}</span>
        <span className="mt-1 block text-[13.5px] leading-snug text-white/75">{o.texto}</span>
      </span>
    </button>
  );
}
