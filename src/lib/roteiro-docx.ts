/**
 * Importa o documento do Word (.docx) do pastor para o formato do esboço
 * completo (roteiro-sermao.ts). Roda só no navegador do painel.
 */
export type Importado = { titulo?: string; referencias: string[]; roteiro: string };

function inline(el: Element): string {
  let s = "";
  el.childNodes.forEach((n) => {
    if (n.nodeType === 3) s += n.textContent ?? "";
    else if (n instanceof Element) {
      if (n.tagName === "BR") s += " ";
      else if (n.tagName === "STRONG" || n.tagName === "B") { const t = inline(n); s += t.trim() ? `**${t.trim()}**${/\s$/.test(t) ? " " : ""}` : t; }
      else if (n.tagName === "UL" || n.tagName === "OL") { /* listas internas tratadas à parte */ }
      else s += inline(n);
    }
  });
  return s.replace(/\s+/g, " ").replace(/\*\*\s*\*\*/g, "").trim();
}
const todoNegrito = (t: string) => /^\*\*[^*]+\*\*:?$/.test(t);
const tirar = (t: string) => t.replace(/\*\*/g, "").trim();

export async function importarDocx(arquivo: File): Promise<Importado> {
  const mammoth = await import("mammoth");
  const { value: html } = await mammoth.convertToHtml({ arrayBuffer: await arquivo.arrayBuffer() });
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const linhas: string[] = [];
  const referencias: string[] = [];
  let titulo: string | undefined;
  let emTopico = false;

  const lista = (el: Element, numerada: boolean) => {
    let n = 0;
    for (const li of Array.from(el.children)) {
      if (li.tagName !== "LI") continue;
      n++;
      const t = inline(li);
      if (t) linhas.push(numerada ? `${n}. ${t}` : `- ${t}`);
      for (const sub of Array.from(li.children)) {
        if (sub.tagName === "UL" || sub.tagName === "OL") lista(sub, sub.tagName === "OL");
      }
    }
    emTopico = !numerada;
  };

  for (const el of Array.from(doc.body.firstElementChild!.children)) {
    const tag = el.tagName;
    if (tag === "H1") { const t = tirar(inline(el)); if (!titulo) titulo = t; else linhas.push(`## ${t}`); emTopico = false; continue; }
    if (/^H[2-6]$/.test(tag)) { linhas.push("", `## ${tirar(inline(el))}`); emTopico = false; continue; }
    if (tag === "UL" || tag === "OL") { lista(el, tag === "OL"); continue; }
    if (tag !== "P" && tag !== "TABLE") continue;
    const t = inline(el);
    if (!t) continue;
    const limpo = tirar(t);
    const ref = limpo.match(/^texto(?:\s+base)?:\s*(.+)$/i);
    if (ref && !linhas.length) { referencias.push(...ref[1]!.split(/[;,]\s*/).map((x) => x.trim()).filter(Boolean)); continue; }
    if (/^transição:/i.test(limpo)) { linhas.push(`> ${limpo.replace(/^transição:\s*/i, "")}`); emTopico = false; continue; }
    if (todoNegrito(t) && /^\d{1,2}[.)]\s/.test(limpo)) { linhas.push("", limpo); emTopico = false; continue; }
    if (todoNegrito(t) && limpo === limpo.toUpperCase() && limpo.length < 90) { linhas.push("", `## ${limpo.replace(/:$/, "")}`); emTopico = false; continue; }
    linhas.push(emTopico ? `  ${t}` : t);
  }
  return { titulo, referencias, roteiro: linhas.join("\n").replace(/\n{3,}/g, "\n\n").trim() };
}
