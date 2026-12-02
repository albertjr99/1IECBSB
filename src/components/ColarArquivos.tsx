/**
 * Colar arquivos com Ctrl+V em qualquer lugar que aceite arquivo: um print,
 * uma foto copiada, um PDF copiado no explorador de arquivos.
 *
 * Funciona sozinho em todo o site, painel e app web: ao colar, acha o campo de
 * arquivo certo (o da janela aberta; o que está sob o mouse ou em foco; ou o
 * único da tela) e entrega o arquivo como se a pessoa o tivesse escolhido.
 * Quem quiser marcar um campo como preferido usa data-colar no contêiner.
 */
import { useEffect } from "react";
import { toast } from "sonner";

function aceita(input: HTMLInputElement, f: File) {
  const accept = input.accept.trim();
  if (!accept) return true;
  const tipo = f.type.toLowerCase();
  const nome = f.name.toLowerCase();
  return accept.split(",").map((x) => x.trim().toLowerCase()).some((a) =>
    a.startsWith(".") ? nome.endsWith(a) : a.endsWith("/*") ? tipo.startsWith(a.slice(0, -1)) : tipo === a);
}

/** O campo de arquivo "mora" no elemento visível mais próximo dele (o input em si costuma ser escondido). */
function visivel(input: HTMLInputElement) {
  let el: HTMLElement | null = input;
  while (el && el !== document.body) {
    if (el !== input) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return getComputedStyle(el).visibility !== "hidden";
      if (getComputedStyle(el).display === "none") return false;
    }
    el = el.parentElement;
  }
  return true;
}

/** Sobe a partir de um elemento até achar quem contém um campo de arquivo. */
function campoPerto(el: Element | null, candidatos: HTMLInputElement[]) {
  let a: Element | null = el;
  while (a && a !== document.body) {
    const dentro = candidatos.filter((c) => a!.contains(c));
    if (dentro.length) return dentro[0]!;
    a = a.parentElement;
  }
  return null;
}

let ultimoAlvo: Element | null = null;

/** Print colado onde só entra PDF (ex.: certidão): vira um PDF de uma página A4. */
async function imagemParaPdf(f: File): Promise<File> {
  const img = await createImageBitmap(f);
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0);
  const jpg = new Uint8Array(await (await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!), "image/jpeg", 0.92))).arrayBuffer());
  // página A4 (595×842 pt), imagem centralizada com margem
  const W = 595, H = 842, m = 28;
  const k = Math.min((W - 2 * m) / img.width, (H - 2 * m) / img.height);
  const w = img.width * k, h = img.height * k, x = (W - w) / 2, y = H - m - h;
  const conteudo = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im0 Do Q`;
  const enc = new TextEncoder();
  const partes: Uint8Array[] = [];
  const offs: number[] = [];
  let tam = 0;
  const add = (b: Uint8Array | string) => { const u = typeof b === "string" ? enc.encode(b) : b; partes.push(u); tam += u.length; };
  add("%PDF-1.4\n");
  const obj = (n: number, corpo: string, fluxo?: Uint8Array) => {
    offs[n] = tam;
    add(`${n} 0 obj\n${corpo}\n`);
    if (fluxo) { add("stream\n"); add(fluxo); add("\nendstream\n"); }
    add("endobj\n");
  };
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  obj(4, `<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>`, jpg);
  obj(5, `<< /Length ${conteudo.length} >>`, enc.encode(conteudo));
  const xref = tam;
  add(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map((n) => `${String(offs[n]).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new File(partes as BlobPart[], f.name.replace(/\.[a-z]+$/i, "") + ".pdf", { type: "application/pdf" });
}

const soPdf = (i: HTMLInputElement) => /pdf/i.test(i.accept) && !/image/i.test(i.accept);

function nomeDoPrint(f: File) {
  if (f.name && f.name !== "image.png" && f.name !== "image.jpeg") return f;
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  const ext = (f.type.split("/")[1] ?? "png").replace("jpeg", "jpg");
  return new File([f], `print-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.${ext}`, { type: f.type, lastModified: Date.now() });
}

export function ColarArquivos() {
  useEffect(() => {
    const marcar = (e: Event) => { ultimoAlvo = e.target as Element; };
    const colar = (e: ClipboardEvent) => {
      if (e.defaultPrevented) return;
      const arquivos = [...(e.clipboardData?.files ?? [])];
      if (!arquivos.length) return;
      // colando texto junto (ex.: trecho do Word) num campo de texto: deixa o navegador colar o texto
      const alvo = e.target as HTMLElement | null;
      const editavel = !!alvo && (alvo.isContentEditable || /^(INPUT|TEXTAREA)$/.test(alvo.tagName) && (alvo as HTMLInputElement).type !== "file");
      if (editavel && e.clipboardData?.types.includes("text/plain") && e.clipboardData.getData("text/plain").trim()) return;

      // procura primeiro na janela aberta mais recente; senão na página toda
      const janelas = [...document.querySelectorAll<HTMLElement>('[role="dialog"], [aria-modal="true"]')];
      const escopo: ParentNode = janelas.at(-1) ?? document;
      const todos = [...escopo.querySelectorAll<HTMLInputElement>('input[type="file"]:not(:disabled)')].filter(visivel);
      if (!todos.length) return;
      // onde só entra PDF, um print também serve: vira PDF
      const serve = (c: HTMLInputElement, f: File) => aceita(c, f) || (soPdf(c) && f.type.startsWith("image/"));
      const servem = todos.filter((c) => arquivos.some((f) => serve(c, f)));
      if (!servem.length) {
        e.preventDefault();
        toast.error("Esse tipo de arquivo não serve aqui.");
        return;
      }
      const preferido = servem.find((c) => c.closest("[data-colar]"));
      const escolhido = campoPerto(document.activeElement, servem) ?? campoPerto(ultimoAlvo, servem) ?? preferido ?? (servem.length === 1 ? servem[0]! : null);
      if (!escolhido) {
        e.preventDefault();
        toast("Passe o mouse sobre o campo onde quer colar e aperte Ctrl+V de novo.");
        return;
      }
      e.preventDefault();
      const validos = arquivos.filter((f) => serve(escolhido, f)).map(nomeDoPrint);
      void (async () => {
        const prontos = await Promise.all(validos.map((f) => (aceita(escolhido, f) ? f : imagemParaPdf(f))));
        const dt = new DataTransfer();
        for (const f of escolhido.multiple ? prontos : prontos.slice(0, 1)) dt.items.add(f);
        escolhido.files = dt.files;
        escolhido.dispatchEvent(new Event("change", { bubbles: true }));
        escolhido.dispatchEvent(new Event("input", { bubbles: true }));
        const convertido = prontos.some((f, i) => f !== validos[i]);
        toast.success(convertido ? "Print colado (virou PDF)." : dt.files.length === 1 ? (dt.files[0]!.type.startsWith("image/") ? "Imagem colada." : "Arquivo colado.") : `${dt.files.length} arquivos colados.`);
      })().catch(() => toast.error("Não deu para colar esse arquivo."));
    };
    document.addEventListener("pointerover", marcar, true);
    document.addEventListener("focusin", marcar, true);
    document.addEventListener("paste", colar);
    return () => {
      document.removeEventListener("pointerover", marcar, true);
      document.removeEventListener("focusin", marcar, true);
      document.removeEventListener("paste", colar);
    };
  }, []);
  return null;
}
