// Celular do ponto (tarefas/ponto.html) — a página abre mesmo sem internet (11/12/2026).
// Registrado só para ponto.html (a Central não passa por aqui). Rede primeiro: com internet vem sempre a versão nova e fica
// uma cópia; sem internet, a cópia. Só o que é do próprio site (página, js, css, imagens, detector de rosto); Supabase e fontes
// passam direto (a página já guarda as batidas sem internet e envia depois).
// Versão nova deste arquivo (ou do CACHE) só entra quando a aba do celular fecha ou o celular reinicia (recarregar não basta):
// assim nunca troca no meio de uma batida. Para desligar de vez: publicar este arquivo só com self.skipWaiting() no 'install'
// e self.registration.unregister() no 'activate' (sem o skipWaiting, o desligamento também espera a aba fechar).
const CACHE = 'wasfit-ponto-v1';   // trocar o MediaPipe de versão = trocar para v2 (ver vendor/mediapipe/LEIA.txt)

// ao trocar o nome acima, as cópias antigas saem
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('wasfit-ponto-') && k !== CACHE).map((k) => caches.delete(k)))));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(new URL(req.url).pathname.includes('/vendor/') ? guardadoPrimeiro(req) : redePrimeiro(req));
});

// a página manda a lista do que ela já carregou (na 1ª abertura nada passou por aqui ainda)
self.addEventListener('message', (e) => {
  const urls = (e.data && e.data.guardar) || [];
  e.waitUntil(caches.open(CACHE).then((cache) => Promise.all(urls.map(async (u) => {
    try {
      if (new URL(u).origin !== self.location.origin || (await cache.match(u))) return;
      const resp = await fetch(u);
      if (resp.status === 200) await cache.put(u, resp);
    } catch { /* sem internet agora: fica para a próxima */ }
  }))));
});

async function redePrimeiro(req) {
  const cache = await caches.open(CACHE);
  try {
    const resp = await fetch(req);
    if (resp.status === 200 && resp.type === 'basic') cache.put(req, resp.clone()).then(() => limparVersoes(cache, req.url)).catch(() => {});
    return resp;
  } catch (erro) {
    const copia = (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true }));
    if (copia) return copia;
    throw erro;
  }
}

// detector de rosto (vendor/, 15 MB): guardado uma vez e usado daí em diante. O endereço não tem versão: quem trocar
// os arquivos precisa trocar o nome do CACHE acima, senão os celulares continuam com a cópia velha.
async function guardadoPrimeiro(req) {
  const cache = await caches.open(CACHE);
  const copia = await cache.match(req);
  if (copia) return copia;
  const resp = await fetch(req);
  if (resp.status === 200 && resp.type === 'basic') cache.put(req, resp.clone()).catch(() => {});
  return resp;
}

// cada publicação muda o ?v= dos arquivos: fica só a cópia mais nova de cada um
async function limparVersoes(cache, url) {
  const u = new URL(url);
  if (!u.search) return;
  for (const k of await cache.keys()) {
    const x = new URL(k.url);
    if (x.pathname === u.pathname && x.search !== u.search) await cache.delete(k);
  }
}
