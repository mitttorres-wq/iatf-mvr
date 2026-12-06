// Guarda o app no aparelho para abrir sem sinal.
// Ao publicar uma versão nova do app, aumente o número abaixo para os celulares baixarem a atualização.
const VERSAO = "iatf-v22";
const ARQUIVOS = ["./", "index.html", "manifest.webmanifest", "logo_mvr.png", "icone-192.png", "icone-512.png"];
const EXTERNOS = ["https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js"];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSAO);
    await c.addAll(ARQUIVOS);
    for (const u of EXTERNOS) { try { await c.add(new Request(u, { mode: "no-cors" })); } catch (_) {} }
    self.skipWaiting();
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSAO) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  if (url.hostname.endsWith("google.com") || url.hostname.endsWith("googleusercontent.com")) return; // planilha: sempre pela rede
  // Páginas do app: tenta a rede (pega versão nova), sem sinal usa a cópia guardada
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(VERSAO).then(k => k.put("index.html", c)); return r; })
      .catch(() => caches.match("index.html")));
    return;
  }
  // Demais arquivos (logo, ícones, biblioteca do Excel, fontes): usa a cópia e guarda o que vier da rede
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok || r.type === "opaque") { const c = r.clone(); caches.open(VERSAO).then(k => k.put(req, c)); }
    return r;
  }).catch(() => hit)));
});
