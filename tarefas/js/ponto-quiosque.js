// Ponto no celular da recepção (tarefas/ponto.html, 11/12/2026). Fala só com a função "ponto" (sem login); quem vale é o celular
// ativado (chave guardada aqui; no banco só o hash). Regras puras em ponto-regras.js. A hora da batida é a do servidor; sem internet,
// a batida fica numa fila (IndexedDB) com a foto e a hora do celular e sobe sozinha quando a internet volta.
import { SUPABASE_URL, SUPABASE_KEY } from '../../shared/config.js?v=20261227150346';
import { carregando, esc } from './ui.js?v=20261227150346';
import {
  TIPOS, textoTipo, digitar, codigoAtivacao, chaveDeBytes, decidirFoto, itemFila, pedidoSincronizar, respostaDaFila, podeTentarDetector,
  mensagemErro, textoRelogio, textoData, textoFila, TAM_CODIGO, textoVolta, telaDoEstado,
} from './ponto-regras.js?v=20261227150346';

const URL_FUNCAO = `${SUPABASE_URL}/functions/v1/ponto`;
const GUARDA = 'wasfit_ponto';   // { id, chave, unidade, academia } — o celular ativado
// detector de rosto (MediaPipe 1.3.0): a cópia guardada no próprio site (11/12/2026, autorizado pelo Kaique) e, se ela não carregar
// (ex.: celular antigo sem SIMD, que pede outra versão do wasm), a de fora como reserva
const FONTES_ROSTO = [
  { mp: new URL('../vendor/mediapipe', import.meta.url).href, modelo: new URL('../vendor/mediapipe/blaze_face_short_range.tflite', import.meta.url).href },
  { mp: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0',
    modelo: 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite' },
];

const $ = (id) => document.getElementById(id);
const telas = ['tela-inicio', 'tela-ativar', 'tela-teclado', 'tela-tipo', 'tela-foto', 'tela-enviando', 'tela-ok', 'tela-suspensa'];
function mostrar(id) { for (const t of telas) $(t).hidden = t !== id; }

let quiosque = null;
try { quiosque = JSON.parse(localStorage.getItem(GUARDA) || 'null'); } catch { quiosque = null; }
let codigo = '';
let travadoAte = 0;
let voltar = null;   // timer de voltar ao teclado

// ── servidor ──
class SemInternet extends Error {}
async function chamar(corpo) {
  if (!navigator.onLine) throw new SemInternet();
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15000);
  let r;
  try {
    r = await fetch(URL_FUNCAO, { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY }, body: JSON.stringify(corpo) });
  } catch { throw new SemInternet(); } finally { clearTimeout(t); }
  let j = null;
  try { j = await r.json(); } catch { j = null; }
  if (r.status >= 500 || !j) throw new SemInternet();   // servidor fora: guarda na fila, o ponto nunca se perde
  return j;
}

// ── fila sem internet (IndexedDB) ──
let banco = null;
function abrirFila() {
  if (banco) return banco;
  banco = new Promise((ok, erro) => {
    const r = indexedDB.open('wasfit-ponto', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('fila', { keyPath: 'id_local' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
  return banco;
}
async function fila(modo, fn) {
  const db = await abrirFila();
  return new Promise((ok, erro) => {
    const tx = db.transaction('fila', modo);
    const req = fn(tx.objectStore('fila'));
    tx.oncomplete = () => ok(req && req.result);
    tx.onerror = () => erro(tx.error);
  });
}
const filaTodos = () => fila('readonly', (s) => s.getAll()).then((l) => (l || []).sort((a, b) => a.hora_batida.localeCompare(b.hora_batida)));
const filaGuardar = (item) => fila('readwrite', (s) => s.put(item));
const filaTirar = (id) => fila('readwrite', (s) => s.delete(id));

let sincronizando = false;
async function sincronizar() {
  if (sincronizando || !quiosque || !navigator.onLine) return mostrarFila();
  sincronizando = true;
  try {
    for (const item of await filaTodos()) {
      let r;
      try { r = await chamar(pedidoSincronizar(item, quiosque, new Date(), { sessao: performance.timeOrigin, mono: performance.now() })); } catch { break; }
      const o = respostaDaFila(r);
      if (o === 'remover') { await filaTirar(item.id_local); continue; }
      if (o === 'parar') { desativado(); break; }
      break;   // tenta depois, na ordem
    }
  } finally { sincronizando = false; }
  return mostrarFila();
}
async function mostrarFila() {
  let n = 0;
  try { n = (await filaTodos()).length; } catch { n = 0; }
  $('status').textContent = !navigator.onLine ? `Sem internet. ${textoFila(n) || 'O ponto continua funcionando e será conferido quando a internet voltar.'}` : textoFila(n);
}

// ── ativação ──
// 27/12/2026 (Asaas): academia suspensa → aviso em tela cheia, sem teclado; o pagamento caiu → volta ao teclado sozinho.
// A fila de batidas feitas sem internet continua subindo (sincronizar), e o banco aceita as feitas antes da suspensão.
function aplicarEstado(r) {
  const t = telaDoEstado(r);
  if (t?.tela === 'suspensa') { $('suspensa-texto').textContent = t.texto; mostrar('tela-suspensa'); }
  else if (t?.tela === 'teclado' && !$('tela-suspensa').hidden) aoTeclado();
}
function desativado() {
  localStorage.removeItem(GUARDA);
  quiosque = null;
  mostrar('tela-ativar');
  $('ativar-recado').className = 'recado erro';
  $('ativar-recado').textContent = 'Este celular foi desativado. Peça ao gestor um novo código de ativação.';
}
async function ativar() {
  const c = codigoAtivacao($('ativar-codigo').value);
  const rec = $('ativar-recado');
  rec.className = 'recado erro';
  if (!c.ok) { rec.textContent = 'O código tem 8 letras e números, como ABCD-EFGH.'; return; }
  const bytes = new Uint8Array(32); crypto.getRandomValues(bytes);
  const chave = chaveDeBytes(bytes);
  $('ativar-ok').disabled = true; rec.className = 'recado'; rec.textContent = 'Ativando…';
  try {
    const r = await chamar({ acao: 'ativar', codigo: c.codigo, chave });
    if (!r.ok) { rec.className = 'recado erro'; rec.textContent = r.mensagem || 'Código errado ou vencido.'; return; }
    quiosque = { id: r.quiosque, chave, unidade: r.unidade || '', academia: r.academia || '' };
    localStorage.setItem(GUARDA, JSON.stringify(quiosque));
    $('ativar-codigo').value = '';
    // pede a câmera agora, com o gestor ao lado, para a permissão não aparecer para a primeira pessoa que bater o ponto
    try { const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }); s.getTracks().forEach((t) => t.stop()); } catch { /* sem câmera: registra sem foto */ }
    entrar();
  } catch {
    rec.className = 'recado erro'; rec.textContent = 'Sem internet. Para ativar, o celular precisa estar conectado.';
  } finally { $('ativar-ok').disabled = false; }
}

// ── teclado ──
function recado(texto, tipo = '') { const r = $('recado'); r.textContent = texto || ''; r.className = `recado ${tipo}`; }
function desenharCodigo() {
  [...$('digitado').children].forEach((s, i) => s.classList.toggle('cheio', i < codigo.length));
  $('t-ok').disabled = codigo.length !== TAM_CODIGO || Date.now() < travadoAte;
}
function tecla(t) {
  if (t === 'ok') return confirmarCodigo();
  codigo = digitar(codigo, t);
  if (codigo.length && Date.now() >= travadoAte) recado('');
  desenharCodigo();
}
function travar(r) {
  travadoAte = r.travado_ate ? Date.parse(r.travado_ate) : Date.now() + 60000;
  const tic = () => {
    if (Date.now() >= travadoAte) { recado(''); desenharCodigo(); return; }
    recado(mensagemErro({ erro: 'travado', travado_ate: new Date(travadoAte).toISOString() }), 'erro');
    setTimeout(tic, 1000);
  };
  tic();
}
function aoTeclado(msg = '', tipo = '') {
  clearTimeout(voltar);
  pararCamera();
  codigo = ''; desenharCodigo();
  mostrar('tela-teclado');
  recado(msg, tipo);
  mostrarFila();
}

let pessoa = null;   // { nome, sugestao, hoje } — só com internet
async function confirmarCodigo() {
  if (codigo.length !== TAM_CODIGO || Date.now() < travadoAte) return;
  $('t-ok').disabled = true;
  recado('Conferindo…');
  let r;
  try {
    r = await chamar({ acao: 'identificar', quiosque: quiosque.id, chave: quiosque.chave, codigo });
  } catch (e) {
    if (!(e instanceof SemInternet)) { aoTeclado('Algo deu errado. Digite o código de novo.', 'erro'); return; }
    // sem internet: não confere o código nem mostra nome; tira a foto e guarda
    pessoa = null;
    tirarFoto({ tipo: null, semInternet: true });
    return;
  }
  if (!r.ok) {
    if (r.erro === 'aparelho') return desativado();
    if (r.erro === 'travado') { codigo = ''; desenharCodigo(); return travar(r); }
    codigo = ''; desenharCodigo();
    return recado(mensagemErro(r), 'erro');
  }
  pessoa = r;
  escolherTipo();
}

function escolherTipo() {
  const sug = pessoa.sugestao || 'entrada';
  $('tipo-ola').textContent = `Olá, ${pessoa.nome}!`;
  $('tipo-hoje').textContent = pessoa.hoje && pessoa.hoje.length
    ? `Hoje: ${pessoa.hoje.map((b) => `${textoTipo(b.tipo)} ${b.hora}`).join(' · ')}`
    : 'Você ainda não bateu ponto hoje.';
  $('tipo-sugerido').innerHTML = `<small>Bater ponto</small>${esc(textoTipo(sug))}`;
  $('tipo-sugerido').onclick = () => tirarFoto({ tipo: sug });
  $('tipo-outras').innerHTML = Object.keys(TIPOS).filter((t) => t !== sug)
    .map((t) => `<button class="btn" type="button" data-tipo="${t}">${esc(textoTipo(t))}</button>`).join('');
  mostrar('tela-tipo');
  clearTimeout(voltar);
  voltar = setTimeout(() => aoTeclado(), 30000);
}

// ── câmera e detecção de rosto (MediaPipe, roda no celular) ──
let detector = null, detectorFalhouEm = null, carregandoDetector = false;
async function carregarDetector() {
  if (detector || carregandoDetector || !podeTentarDetector(detectorFalhouEm, Date.now())) return;
  carregandoDetector = true;
  try {
    for (const fonte of FONTES_ROSTO) {
      try { detector = await criarDetector(fonte); break; } catch { detector = null; }
    }
    detectorFalhouEm = detector ? null : Date.now();
    if (detector && FONTES_ROSTO[0].mp.startsWith(location.origin)) {   // guarda o detector para abrir sem internet
      const { mp, modelo } = FONTES_ROSTO[0];
      guardarCopia([`${mp}/vision_bundle.mjs`, `${mp}/wasm/vision_wasm_internal.js`, `${mp}/wasm/vision_wasm_internal.wasm`, modelo]);
    }
  } finally { carregandoDetector = false; }
}
async function criarDetector({ mp, modelo }) {
  const { FaceDetector, FilesetResolver } = await import(`${mp}/vision_bundle.mjs`);
  const vision = await FilesetResolver.forVisionTasks(`${mp}/wasm`);
  const criar = (delegate) => FaceDetector.createFromOptions(vision, {
    baseOptions: { modelAssetPath: modelo, delegate }, runningMode: 'VIDEO', minDetectionConfidence: 0.6,
  });
  try { return await criar('GPU'); } catch { return await criar('CPU'); }
}

let fluxo = null;
function pararCamera() {
  if (fluxo) { fluxo.getTracks().forEach((t) => t.stop()); fluxo = null; }
  const v = $('video'); if (v) v.srcObject = null;
  $('camera').classList.remove('achou');
}

function fotoDoVideo(v) {
  const larg = Math.min(480, v.videoWidth || 480);
  const alt = Math.round(larg * ((v.videoHeight || 640) / (v.videoWidth || 480)));
  const c = document.createElement('canvas');
  c.width = larg; c.height = alt;
  c.getContext('2d').drawImage(v, 0, 0, larg, alt);
  return c.toDataURL('image/jpeg', 0.72).replace(/^data:image\/jpeg;base64,/, '');
}

async function tirarFoto({ tipo, semInternet = false }) {
  clearTimeout(voltar);
  const idLocal = crypto.randomUUID();
  const agora = new Date(), mono = performance.now();   // a hora do celular e o relógio próprio da página, no mesmo instante
  $('foto-titulo').textContent = semInternet ? 'Sem internet' : `${pessoa.nome}: ${textoTipo(tipo)}`;
  $('foto-sub').textContent = semInternet ? 'Sem internet: o ponto será conferido quando a internet voltar. Olhe para a câmera.' : 'Olhe para a câmera';
  $('foto-recado').textContent = '';
  mostrar('tela-foto');
  let cancelado = false;
  $('foto-cancelar').onclick = () => { cancelado = true; aoTeclado(); };

  let cameraOk = false;
  try {
    fluxo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    const v = $('video'); v.srcObject = fluxo; await v.play();
    cameraOk = true;
  } catch { cameraOk = false; }
  if (cancelado) return;

  let foto = null, semRosto = false;
  if (cameraOk) {
    const v = $('video');
    const ini = performance.now();
    let seguidos = 0;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      if (cancelado) return;
      await new Promise((r) => requestAnimationFrame(r));
      let rosto = false;
      if (detector && v.readyState >= 2) {
        try {
          const d = detector.detectForVideo(v, performance.now()).detections || [];
          // rosto de verdade na frente do celular (não um rosto pequeno lá atrás)
          rosto = d.some((x) => x.boundingBox && x.boundingBox.width >= (v.videoWidth || 480) * 0.18);
        } catch { rosto = false; }
      }
      seguidos = rosto ? seguidos + 1 : 0;
      $('camera').classList.toggle('achou', rosto);
      const s = (performance.now() - ini) / 1000;
      const d = decidirFoto({ cameraOk, semDetector: !detector, rosto: seguidos >= 3, segundos: s });
      if (d === 'tirar' || d === 'sem_rosto') {
        foto = fotoDoVideo(v);
        semRosto = d === 'sem_rosto';
        $('flash').classList.remove('vai'); void $('flash').offsetWidth; $('flash').classList.add('vai');
        break;
      }
      if (s > 3 && !rosto && detector) $('foto-recado').textContent = 'Aproxime o rosto da câmera';
    }
  } else {
    semRosto = true;
    $('foto-recado').textContent = 'A câmera não abriu. O ponto será registrado sem foto.';
  }
  pararCamera();
  if (cancelado) return;
  await registrar({ idLocal, agora, mono, tipo, foto, semRosto, semInternet });
}

async function registrar({ idLocal, agora, mono, tipo, foto, semRosto, semInternet }) {
  const cod = codigo;
  codigo = ''; desenharCodigo();
  const guardar = async () => {
    await filaGuardar(itemFila({ id: idLocal, codigo: cod, foto, semRosto, agora, mono, sessao: performance.timeOrigin }));
    comprovanteGuardado(agora);
  };
  if (semInternet) return guardar();
  $('enviando').innerHTML = carregando('Registrando o ponto…');
  mostrar('tela-enviando');
  try {
    const r = await chamar({ acao: 'registrar', quiosque: quiosque.id, chave: quiosque.chave, codigo: cod, tipo, id_local: idLocal, foto, sem_rosto: semRosto });
    if (!r.ok) {
      if (r.erro === 'aparelho') return desativado();
      if (r.erro === 'travado') { aoTeclado(); return travar(r); }
      return aoTeclado(mensagemErro(r), 'erro');
    }
    comprovante(r, semRosto, !foto);
    sincronizar();
  } catch (e) {
    if (e instanceof SemInternet) return guardar();
    console.error(e);
    aoTeclado('Algo deu errado. Bata o ponto de novo.', 'erro');
  }
}

function linhas(l) { return l.map(([a, b]) => `<div><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join(''); }
function fimComprovante() {
  $('ok-pronto').onclick = () => aoTeclado();
  mostrar('tela-ok');
  clearTimeout(voltar);
  voltar = setTimeout(() => aoTeclado(), 7000);
}
function comprovante(r, semRosto, semFoto) {
  $('ok-selo').classList.remove('guardado');
  $('ok-titulo').textContent = r.repetido ? 'Este ponto já estava registrado' : 'Ponto registrado';
  $('ok-sub').textContent = semFoto ? 'Sem foto: a câmera não abriu. O gestor vai conferir.' : semRosto ? 'A foto saiu sem rosto: o gestor vai conferir.' : '';
  // descanso de 11 h (418): na saída, se o horário de amanhã começa antes, diz a partir de quando pode voltar
  const volta = textoVolta(r.volta_a_partir, new Date());
  $('ok-comprovante').innerHTML = linhas([['Nome', r.nome], ['Batida', textoTipo(r.tipo)], ['Data e hora', r.hora], ['Comprovante', `nº ${r.numero}`],
    ...(volta ? [['Descanso de 11 h', `volte ${volta}`]] : [])]);
  fimComprovante();
}
function comprovanteGuardado(agora) {
  $('ok-selo').classList.add('guardado');
  $('ok-titulo').textContent = 'Ponto guardado';
  $('ok-sub').textContent = 'Sem internet: o ponto será conferido quando a internet voltar.';
  $('ok-comprovante').innerHTML = linhas([['Hora no celular', `${textoData(agora)}, ${textoRelogio(agora)}`]]);
  mostrarFila();
  fimComprovante();
}

// ── relógio, tela acesa e começo ──
function relogio() {
  const d = new Date();
  $('relogio').textContent = textoRelogio(d);
  $('data').textContent = textoData(d);
}
let trava = null;
async function telaAcesa() {
  try { if ('wakeLock' in navigator && !trava) { trava = await navigator.wakeLock.request('screen'); trava.addEventListener('release', () => { trava = null; }); } } catch { trava = null; }
}

async function entrar() {
  $('onde-unidade').textContent = quiosque.unidade || '';
  $('onde-academia').textContent = quiosque.academia || '';
  aoTeclado();
  telaAcesa();
  carregarDetector();
  try {
    const r = await chamar({ acao: 'estado', quiosque: quiosque.id, chave: quiosque.chave });
    if (!r.ok && r.erro === 'aparelho') return desativado();
    aplicarEstado(r);   // 27/12/2026: academia suspensa → aviso no lugar do teclado
    if (r.ok) {
      quiosque.unidade = r.unidade || quiosque.unidade; quiosque.academia = r.academia || quiosque.academia;
      localStorage.setItem(GUARDA, JSON.stringify(quiosque));
      $('onde-unidade').textContent = quiosque.unidade; $('onde-academia').textContent = quiosque.academia;
      if (r.travado_ate) travar(r);
    }
  } catch { /* sem internet: segue funcionando */ }
  sincronizar();
}

$('teclado').addEventListener('click', (e) => { const b = e.target.closest('button[data-t]'); if (b) tecla(b.dataset.t); });
$('tipo-outras').addEventListener('click', (e) => { const b = e.target.closest('button[data-tipo]'); if (b) tirarFoto({ tipo: b.dataset.tipo }); });
$('tipo-cancelar').addEventListener('click', () => aoTeclado());
$('ativar-ok').addEventListener('click', ativar);
$('ativar-codigo').addEventListener('keydown', (e) => { if (e.key === 'Enter') ativar(); });
document.addEventListener('keydown', (e) => {
  if ($('tela-teclado').hidden) return;
  if (/^\d$/.test(e.key)) tecla(e.key);
  else if (e.key === 'Backspace') tecla('apagar');
  else if (e.key === 'Enter') tecla('ok');
});
window.addEventListener('online', () => { sincronizar(); carregarDetector(); });
window.addEventListener('offline', () => mostrarFila());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { telaAcesa(); if (quiosque) sincronizar(); } });
setInterval(relogio, 1000);
setInterval(() => { if (quiosque) sincronizar(); }, 60000);
// a cada 5 min confere se o celular ainda está ativado (o gestor pode desativar) e se a academia está suspensa (27/12/2026, Asaas)
setInterval(async () => {
  if (!quiosque || ($('tela-teclado').hidden && $('tela-suspensa').hidden)) return;   // só com o teclado ou o aviso na tela (nunca no meio de uma batida)
  try { const r = await chamar({ acao: 'estado', quiosque: quiosque.id, chave: quiosque.chave }); if (!r.ok && r.erro === 'aparelho') desativado(); else aplicarEstado(r); } catch { /* sem internet */ }
}, 300000);

// 11/12/2026: cópia desta página para abrir mesmo sem internet (sw-ponto.js vale só para ponto.html; a Central não muda).
// Na 1ª abertura nada passou pela cópia ainda: a página manda a lista do que já carregou para ela guardar.
function guardarCopia(extra = []) {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.ready.then((reg) => {
    const daqui = performance.getEntriesByType('resource').map((r) => r.name);
    const urls = [location.href.split('#')[0], ...daqui, ...extra].filter((u) => u.startsWith(location.origin));
    reg.active?.postMessage({ guardar: [...new Set(urls)] });
  }).catch(() => {});
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw-ponto.js', { scope: './ponto.html' }).then(() => guardarCopia()).catch(() => {});

relogio();
$('inicio-carregando').innerHTML = carregando('Abrindo o ponto…');
if (quiosque && quiosque.id && quiosque.chave) entrar(); else mostrar('tela-ativar');
