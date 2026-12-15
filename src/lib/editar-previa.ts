/**
 * Dentro da prévia do painel em modo "Editar o site" (?previa=1&editar=1):
 * o site funciona como de costume (links, botões, carrosséis). Ao passar o
 * mouse, cada bloco editável ([data-editar]) ganha um contorno e uma
 * etiqueta; dois cliques abrem a edição daquele bloco no painel.
 */
const ROTULOS: Record<string, string> = {
  geral: "Dados da igreja", inicio: "Página inicial", programacao: "Agenda semanal", eventos: "Eventos", sobre: "A Igreja",
  lideranca: "Liderança", ministerios: "Ministérios", mensagens: "Mensagens", contribua: "Contribua", contato: "Contato e rodapé", galeria: "Galeria",
};

export function instalarEditarPrevia(canal: string) {
  const caixa = document.createElement("div");
  caixa.setAttribute("data-editar-moldura", "");
  caixa.innerHTML = '<span style="position:absolute;left:-2px;top:-30px;height:28px;display:inline-flex;align-items:center;gap:8px;padding:0 12px;background:#00436f;color:#fff;font:700 11px/1 Montserrat,sans-serif;letter-spacing:.12em;text-transform:uppercase;white-space:nowrap;box-shadow:0 10px 24px -10px rgba(0,42,71,.8)"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg><b style="font-weight:700"></b><em style="font-style:normal;opacity:.75;letter-spacing:.06em;text-transform:none;font-weight:600">· dois cliques para editar</em></span>';
  Object.assign(caixa.style, {
    position: "absolute", zIndex: "2147483001", pointerEvents: "none", opacity: "0",
    outline: "2px dashed rgba(0,67,111,.85)", outlineOffset: "-2px", background: "rgba(0,67,111,.03)",
    transition: "top .18s ease, left .18s ease, width .18s ease, height .18s ease, opacity .15s",
  } satisfies Partial<CSSStyleDeclaration>);
  document.body.appendChild(caixa);
  const etiqueta = caixa.querySelector("b")!;
  let atual: HTMLElement | null = null;

  const mostrar = (el: HTMLElement | null) => {
    atual = el;
    if (!el) { caixa.style.opacity = "0"; return; }
    const r = el.getBoundingClientRect();
    etiqueta.textContent = el.dataset.editarRotulo ?? ROTULOS[el.dataset.editar ?? ""] ?? "Editar";
    Object.assign(caixa.style, { top: `${Math.max(30, r.top + window.scrollY)}px`, left: `${r.left + window.scrollX}px`, width: `${r.width}px`, height: `${r.height}px`, opacity: "1" });
  };
  const sobre = (e: MouseEvent) => mostrar((e.target as HTMLElement | null)?.closest?.("[data-editar]") as HTMLElement | null);
  const editar = (el: HTMLElement) => window.parent.postMessage({ tipo: `${canal}-editar`, secao: el.dataset.editar }, window.location.origin);
  // um clique num link espera um instante: se vier o segundo clique, é para editar
  let espera = 0;
  const clique = (e: MouseEvent) => {
    const alvo = e.target as HTMLElement | null;
    const link = alvo?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!link || link.dataset.passa === "1") return;
    if (e.detail > 1) { e.preventDefault(); e.stopPropagation(); return; }
    e.preventDefault(); e.stopPropagation();
    clearTimeout(espera);
    espera = window.setTimeout(() => {
      if (link.target === "_blank" || !link.href.startsWith(window.location.origin)) { window.open(link.href, "_blank", "noopener"); return; }
      link.dataset.passa = "1"; link.click(); delete link.dataset.passa;
    }, 280);
  };
  const duplo = (e: MouseEvent) => {
    const el = (e.target as HTMLElement | null)?.closest?.("[data-editar]") as HTMLElement | null;
    if (!el) return;
    clearTimeout(espera);
    e.preventDefault(); e.stopPropagation();
    window.getSelection()?.removeAllRanges();
    editar(el);
  };
  const rolar = () => mostrar(atual);
  // conta ao painel em que página o site está (para a aba acompanhar)
  let caminho = "";
  const vigia = window.setInterval(() => { if (location.pathname !== caminho) { caminho = location.pathname; window.parent.postMessage({ tipo: `${canal}-pagina`, caminho }, window.location.origin); } }, 400);
  document.addEventListener("mouseover", sobre, true);
  document.addEventListener("click", clique, true);
  document.addEventListener("dblclick", duplo, true);
  const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") window.parent.postMessage({ tipo: `${canal}-esc` }, window.location.origin); };
  document.addEventListener("keydown", tecla);
  window.addEventListener("scroll", rolar, { passive: true });
  return () => {
    document.removeEventListener("mouseover", sobre, true);
    document.removeEventListener("click", clique, true);
    document.removeEventListener("dblclick", duplo, true);
    document.removeEventListener("keydown", tecla);
    window.removeEventListener("scroll", rolar);
    clearInterval(vigia);
    clearTimeout(espera);
    caixa.remove();
  };
}
