/**
 * No navegador (iPhone com o app na tela de início) o teclado cobre a página
 * sem encolher a tela: nada rola o campo para cima. Aqui, ao focar um campo,
 * damos espaço no fim da rolagem e trazemos o campo para acima do teclado.
 */
const editavel = (el: Element | null): el is HTMLElement =>
  !!el && (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit", "range", "file"].includes(el.type)) || (el as HTMLElement).isContentEditable);

function rolavel(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const s = getComputedStyle(p);
    // mesmo sem sobrar conteúdo: a folga que damos abaixo cria a rolagem
    if (/(auto|scroll)/.test(s.overflowY) && p.clientHeight > 0) return p;
  }
  return null;
}

/**
 * No navegador, elemento posicionado (como um fundo degradê em absolute) pinta
 * por cima de SVG solto: os ícones ficavam escondidos sob o degradê. Com SVG em
 * position: relative, vale a ordem da página (estilo inline continua valendo).
 */
function corrigirSvg() {
  if (typeof document === "undefined" || document.getElementById("iecb-svg")) return;
  const st = document.createElement("style");
  st.id = "iecb-svg";
  st.textContent = "svg{position:relative}";
  document.head.appendChild(st);
}

export function ajustarTecladoWeb(): () => void {
  corrigirSvg();
  if (typeof window === "undefined" || !window.visualViewport) return () => {};
  const vv = window.visualViewport;
  let alvo: HTMLElement | null = null;
  let folga: { el: HTMLElement; antes: string; base: number } | null = null;
  const soltar = () => { if (folga) { folga.el.style.paddingBottom = folga.antes; folga = null; } };

  const ajustar = () => {
    const teclado = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    document.documentElement.style.setProperty("--teclado", `${teclado}px`);
    if (!alvo || document.activeElement !== alvo) return;
    const caixa = rolavel(alvo);
    if (!caixa) return;
    const conteudo = caixa.firstElementChild as HTMLElement | null;
    if (conteudo && teclado > 0) {
      if (!folga || folga.el !== conteudo) { soltar(); folga = { el: conteudo, antes: conteudo.style.paddingBottom, base: parseFloat(getComputedStyle(conteudo).paddingBottom) || 0 }; }
      conteudo.style.paddingBottom = `${folga.base + teclado + (document.querySelector("[data-acima-teclado]")?.getBoundingClientRect().height ?? 0)}px`;
    } else if (teclado === 0) soltar();
    const r = alvo.getBoundingClientRect();
    // barra fixa acima do teclado (ex.: botão Continuar da inscrição)
    const barra = document.querySelector("[data-acima-teclado]")?.getBoundingClientRect().height ?? 0;
    const baixo = vv.offsetTop + vv.height - 24 - barra;
    const cima = vv.offsetTop + 90;
    if (r.bottom > baixo) caixa.scrollTop += Math.min(r.bottom - baixo, r.top - cima);
    else if (r.top < cima) caixa.scrollTop -= cima - r.top;
  };
  const tempos: ReturnType<typeof setTimeout>[] = [];
  const agendar = () => { tempos.splice(0).forEach(clearTimeout); [60, 320, 650].forEach((ms) => tempos.push(setTimeout(ajustar, ms))); };
  const entrou = (e: FocusEvent) => { if (editavel(e.target as Element)) { alvo = e.target as HTMLElement; agendar(); } };
  const saiu = () => setTimeout(() => { if (!editavel(document.activeElement)) { alvo = null; soltar(); } }, 120);
  const digitou = () => { if (alvo) ajustar(); };

  document.addEventListener("focusin", entrou);
  document.addEventListener("focusout", saiu);
  document.addEventListener("input", digitou);
  vv.addEventListener("resize", ajustar);
  vv.addEventListener("scroll", ajustar);
  return () => {
    document.removeEventListener("focusin", entrou);
    document.removeEventListener("focusout", saiu);
    document.removeEventListener("input", digitou);
    vv.removeEventListener("resize", ajustar);
    vv.removeEventListener("scroll", ajustar);
    tempos.forEach(clearTimeout); soltar();
  };
}
