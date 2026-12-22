/**
 * Gera o PDF de uma página do próprio site com um Chrome sem janela.
 * Usa o Chrome indicado em CHROME_PATH ou o instalado no Linux; sem nenhum
 * (Vercel, Hostinger), o Chromium empacotado (@sparticuz/chromium).
 */
let pastaChromium: string | undefined;

/**
 * Na Hostinger a entrada padrão (stdin) do processo não abre ("open EEXIST"),
 * e o primeiro `import "node:process"` das bibliotecas do PDF tenta abri-la.
 * Troca por uma entrada vazia antes de carregar o gerador.
 */
async function protegerStdin() {
  try {
    // lido de verdade (o empacotador apagaria um acesso "solto")
    const entrada = Reflect.get(process, "stdin") as unknown;
    if (!entrada) throw new Error("sem stdin");
  } catch {
    const { PassThrough } = await import("node:stream");
    const vazio = new PassThrough();
    vazio.end();
    Object.defineProperty(process, "stdin", { value: vazio, configurable: true, enumerable: true, writable: true });
  }
}

async function navegador(): Promise<{ executablePath: string; args: string[] }> {
  await protegerStdin();
  const { existsSync } = await import("node:fs");
  const local = process.env.CHROME_PATH || (existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : "");
  if (local && !process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME) return { executablePath: local, args: ["--no-sandbox", "--disable-gpu"] };
  if (!process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
    // Hospedagem compartilhada (Hostinger): o Chromium vai para uma pasta só nossa.
    const { mkdirSync } = await import("node:fs");
    const { join } = await import("node:path");
    const { tmpdir, homedir } = await import("node:os");
    // fora do /tmp: na Hostinger ele não deixa executar programas (noexec)
    pastaChromium ??= process.env.IECB_CHROMIUM_DIR || join(homedir() || tmpdir(), ".iecb-chromium-153");
    mkdirSync(pastaChromium, { recursive: true });
    process.env.TMPDIR = pastaChromium;
  }
  const chromium = (await import("@sparticuz/chromium")).default;
  return { executablePath: await chromium.executablePath(), args: chromium.args };
}
/** Dá nome à etapa que falhou (para o diagnóstico do PDF). */
async function etapa<T>(nome: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof Error) { e.message = `${nome}: ${e.message}`; throw e; }
    const o = e as { constructor?: { name?: string }; type?: string; message?: string; error?: unknown } | null;
    throw new Error(`${nome}: ${o?.constructor?.name ?? typeof e} ${o?.type ?? ""} ${o?.message ?? ""} ${String(o?.error ?? "")}`.trim());
  }
}
export async function gerarPdf(url: string, seletor = ".bol-pagina"): Promise<Uint8Array> {
  const { executablePath, args } = await etapa("preparar", navegador);
  const puppeteer = (await import("puppeteer-core")).default;
  const browser = await etapa("abrir navegador", () => puppeteer.launch({ executablePath, args, headless: true, pipe: true }));
  try {
    const page = await etapa("nova aba", () => browser.newPage());
    await etapa("carregar página", () => page.goto(url, { waitUntil: "networkidle0", timeout: 45_000 }));
    // fontes carregadas e um instante para o preenchimento automático das páginas
    await etapa("fontes", () => page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => setTimeout(() => r(true), 450)))));
    await etapa("esperar boletim", () => page.waitForSelector(seletor, { timeout: 15_000 }));
    return await etapa("gerar pdf", () => page.pdf({ preferCSSPageSize: true, printBackground: true }));
  } finally {
    await browser.close();
  }
}

/** Foto (PNG) de uma página, no tamanho pedido — prévias de link, por exemplo. */
export async function gerarImagem(url: string, seletor: string, largura: number, altura: number): Promise<Uint8Array> {
  const { executablePath, args } = await navegador();
  const puppeteer = (await import("puppeteer-core")).default;
  const browser = await puppeteer.launch({ executablePath, args, headless: true, pipe: true });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: largura, height: altura, deviceScaleFactor: 1 });
    await page.goto(url, { waitUntil: "networkidle0", timeout: 45_000 });
    await page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => setTimeout(() => r(true), 450))));
    const el = await page.waitForSelector(seletor, { timeout: 15_000 });
    return (await el!.screenshot({ type: "png" })) as Uint8Array;
  } finally {
    await browser.close();
  }
}
