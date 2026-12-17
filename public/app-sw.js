/*
 * Service worker do aplicativo dos membros pela tela de início (/app).
 * - Arquivos do app (com hash no nome), Bíblia, fontes e marca: guardados no aparelho.
 * - Telas do app: busca na rede; sem internet, usa a última versão guardada.
 * - Dados (/api): sempre da rede.
 * - Notificações (Web Push, iPhone com iOS 16.4+): mostra o aviso e, ao tocar,
 *   abre a tela certa (mesmas regras do app nativo).
 */
const VERSAO = "iecb-app-v6";
const ESSENCIAIS = ["/app", "/app/manifest.webmanifest", "/app/icone-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ESSENCIAIS)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO && !k.startsWith("iecb-biblia")).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

async function primeiroCache(req) {
  const c = await caches.match(req);
  if (c) return c;
  const r = await fetch(req);
  if (r.ok) (await caches.open(VERSAO)).put(req, r.clone());
  return r;
}
async function primeiroRede(req) {
  try {
    const r = await fetch(req);
    if (r.ok) (await caches.open(VERSAO)).put("/app", r.clone());
    return r;
  } catch {
    return (await caches.match("/app")) || Response.error();
  }
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/_serverFn")) return;
  if (req.mode === "navigate") { if (url.pathname === "/app" || url.pathname.startsWith("/app/")) e.respondWith(primeiroRede(req)); return; }
  if (/^\/(app\/_expo|app\/assets|biblia|fontes|marca)\//.test(url.pathname)) e.respondWith(primeiroCache(req));
});

// ─── notificações ───

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { titulo: "1ª IEC Brasília", texto: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.titulo || "1ª IEC Brasília", {
    body: d.texto || "",
    icon: "/app/icone-192.png",
    badge: "/app/notificacao.png",
    data: d.dados || {},
    tag: d.dados && d.dados.id ? "iecb-" + d.dados.tela + "-" + d.dados.id : undefined,
    renotify: true,
    vibrate: [120, 60, 120],
    timestamp: Date.now(),
    lang: "pt-BR",
  }));
});

function destino(d) {
  if (d.tela === "boletim" && d.data) return "/app/boletim/" + encodeURIComponent(d.data);
  if (d.tela === "escala" && d.id) return "/app/escala/" + encodeURIComponent(d.id);
  if (d.tela === "escala" || d.tela === "escalas") return "/app/participar?aba=escalas";
  if (d.tela === "votacao") return "/app/votacoes";
  if (d.tela === "participar") return "/app/participar";
  if (d.tela === "escalas-avisos") return "/app/participar?aba=avisos";
  if (d.tela === "cadastros") return "/app/cadastros";
  if (d.tela === "inicio") return "/app";
  if (d.tela === "calendario") return "/app/calendario";
  if (d.tela === "gabinete") return "/app/gabinete";
  if (d.tela === "gabinete-pastor") return "/app/gabinete/pastor";
  if (d.tela === "leitura") return "/app/leitura";
  if (d.tela === "sermao") return "/app/sermao";
  if (d.tela === "ao-vivo") return "/app/ao-vivo";
  if (d.tela === "evento" && d.id) return "/app/evento/" + encodeURIComponent(d.id);
  if (d.tela === "reuniao" && d.id) return "/app/reuniao/" + encodeURIComponent(d.id);
  if (d.tela === "reunioes") return "/app/reunioes";
  if (d.tela === "ministerio" && d.id) return "/app/ministerio/" + encodeURIComponent(d.id);
  if (d.tela === "painel" && typeof d.url === "string" && d.url.startsWith("https://")) return d.url;
  return "/app";
}

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const alvo = new URL(destino(e.notification.data || {}), self.location.origin).href;
  e.waitUntil((async () => {
    const abertas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of abertas) {
      if (c.url.startsWith(self.location.origin + "/app") && "navigate" in c) { await c.focus(); return c.navigate(alvo).catch(() => {}); }
    }
    return self.clients.openWindow(alvo);
  })());
});
