// Página do link da justificativa de falta (tarefas/justificar.html, 16/12/2026). Fala só com a função "ponto-justificar" (sem login);
// quem vale é o código depois do "#". Regras puras em justificar-regras.js. A foto é reduzida aqui (até 1600 px, JPEG) antes de subir;
// PDF sobe como está (até 5 MB). Cada arquivo sobe em "arquivo" e depois a resposta vai em "enviar". Nada fica guardado no celular.
import { SUPABASE_URL, SUPABASE_KEY } from '../../shared/config.js?v=20261225125842';
import { carregando, esc } from './ui.js?v=20261225125842';
import { lerToken, TIPOS_DOC, textoDias, textoPrazo, validarEnvio, aceitaArquivo, reduzirOuErro, MAX_ARQUIVOS, hora } from './justificar-regras.js?v=20261225125842';

const URL_FUNCAO = `${SUPABASE_URL}/functions/v1/ponto-justificar`;
const SEM_INTERNET = 'Sem internet. Confira a conexão e tente de novo.';
const FALHOU = 'Não consegui enviar agora. Tente de novo em instantes.';
const RECEBIDO = {
  documento: 'Recebido. A coordenação vai ver e você recebe a resposta por aqui no WhatsApp.',
  sem_documento: 'Recebido. A falta ficou registrada e a coordenação foi avisada. Se conseguir um documento, mande por aqui.',
  esqueci: 'Recebido. O pedido de correção foi para a coordenação aprovar.',
};
const RUINS = ['Não aceito', 'Falta registrada', 'O prazo passou: ficou como falta'];

const $ = (id) => document.getElementById(id);
const TELAS = ['tela-inicio', 'tela-erro', 'tela-escolha', 'tela-doc', 'tela-sem', 'tela-esqueci', 'tela-situacao'];
function mostrar(id) { for (const t of TELAS) $(t).hidden = t !== id; window.scrollTo(0, 0); }

const token = lerToken(location.hash);
let estado = null;
let novos = [];   // arquivos escolhidos agora: { id, nome, mime, blob, tamanho, enviado }
let seq = 0;
let fotos = 0;
let enviando = false;

// ── servidor ──
async function chamar(corpo, ms = 20000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  let r;
  try {
    r = await fetch(URL_FUNCAO, { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY }, body: JSON.stringify(corpo) });
  } catch {
    clearTimeout(t);
    return { ok: false, erro: 'rede', mensagem: SEM_INTERNET };
  }
  clearTimeout(t);
  let j = null;
  try { j = await r.json(); } catch { j = null; }
  return j && typeof j === 'object' ? j : { ok: false, erro: 'servidor', mensagem: FALHOU };
}

function base64(blob) {
  return new Promise((ok, erro) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => erro(r.error);
    r.readAsDataURL(blob);
  });
}

// foto → { w, h, desenhar(w, h) → JPEG 0,8 } (a orientação da câmera é respeitada; os dados da foto, como local, não vão junto)
async function lerImagem(f) {
  let src;
  let url = null;
  try {
    src = await createImageBitmap(f, { imageOrientation: 'from-image' });
  } catch {
    url = URL.createObjectURL(f);
    src = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error('foto')); i.src = url; });
  }
  const w = src.naturalWidth || src.width;
  const h = src.naturalHeight || src.height;
  if (!w || !h) throw new Error('foto vazia');
  return {
    w, h,
    desenhar: (w2, h2) => new Promise((ok) => {
      const c = document.createElement('canvas');
      c.width = w2; c.height = h2;
      c.getContext('2d').drawImage(src, 0, 0, w2, h2);
      c.toBlob((b) => { if (url) URL.revokeObjectURL(url); ok(b); }, 'image/jpeg', 0.8);
    }),
  };
}

// ── telas ──
function mostrarErro(texto, titulo = 'Link fechado', tentar = false) {
  $('erro-titulo').textContent = titulo;
  $('erro-texto').textContent = texto;
  $('erro-tentar').hidden = !tentar;
  mostrar('tela-erro');
}

function recado(onde, texto, erro = false) {
  const el = $(`${onde}-recado`);
  el.textContent = texto || '';
  el.classList.toggle('erro', !!erro);
}

function travar(sim) {
  enviando = sim;
  for (const el of document.querySelectorAll('button, input, textarea')) el.disabled = sim;
  if (!sim) listar();
}

const aberta = () => ['aguardando', 'pausada'].includes(estado.situacao);
function voltar() { if (aberta()) mostrarEscolha(); else mostrarSituacao(); }

function mostrarEscolha() {
  $('esc-ola').textContent = `Oi, ${estado.nome}!`;
  $('esc-dias').innerHTML = `Não achamos batida no seu ponto: <b>${esc(textoDias(estado.dias))}</b>.`;
  const p = $('esc-prazo');
  const vence = estado.prazo ? new Date(estado.prazo) : null;
  p.classList.toggle('passou', !!vence && vence <= new Date());
  p.textContent = !vence ? 'Responda assim que puder.'
    : vence > new Date() ? `Responda até ${textoPrazo(estado.prazo)}.` : 'O prazo passou, mas você ainda pode mandar o documento.';
  mostrar('tela-escolha');
}

function mostrarSituacao(recebido = null) {
  const txt = estado.situacao_txt || '';
  const ruim = RUINS.includes(txt);
  $('sit-selo').className = `selo${ruim ? ' atencao' : ''}`;
  $('sit-selo').innerHTML = ruim
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 7v6M12 17h.01"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  $('sit-titulo').textContent = txt;
  const ate = estado.vale_ate && estado.vale_ate > estado.dia_ini ? ` · o documento vale até ${estado.vale_ate.slice(8, 10)}/${estado.vale_ate.slice(5, 7)}` : '';
  $('sit-dias').textContent = `Falta de ${textoDias(estado.dias)}${ate}`;
  $('sit-texto').textContent = recebido ? RECEBIDO[recebido]
    : estado.motivo ? `Motivo: ${estado.motivo}`
    : estado.situacao === 'respondida' ? 'A coordenação vai ver e você recebe a resposta por aqui no WhatsApp.' : '';
  $('sit-mais').hidden = !(estado.pode_enviar && estado.situacao === 'respondida' && Number(estado.arquivos) < MAX_ARQUIVOS);
  $('sit-doc').hidden = !(estado.pode_enviar && estado.situacao === 'decidida');
  mostrar('tela-situacao');
}

function maisDias(dia, n) {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function listar() {
  const ja = Number(estado?.arquivos) || 0;
  const pend = novos.filter((a) => !a.enviado);
  $('doc-lista').innerHTML = (ja > 0 ? `<li class="foi"><span>${ja === 1 ? '1 arquivo já enviado' : `${ja} arquivos já enviados`}</span></li>` : '')
    + pend.map((a) => `<li><span>${esc(a.nome)} · ${Math.max(1, Math.round(a.tamanho / 1024))} KB</span><button type="button" data-tirar="${a.id}">Remover</button></li>`).join('');
  const resta = MAX_ARQUIVOS - ja - pend.length;
  for (const id of ['doc-foto', 'doc-arquivo']) {
    $(id).disabled = enviando || resta <= 0;
    $(`${id}-btn`).classList.toggle('desligado', resta <= 0);
  }
  $('doc-limite').textContent = resta <= 0 ? 'Até 3 arquivos.' : `Pode mandar ${resta === 1 ? 'mais 1 arquivo' : `até ${resta} arquivos`}.`;
}

function abrirDoc() {
  novos = novos.filter((a) => !a.enviado);
  if (estado.tipo_doc) { const r = document.querySelector(`input[name="tipo"][value="${estado.tipo_doc}"]`); if (r) r.checked = true; }
  const ate = $('doc-ate');
  ate.min = estado.dia_ini;
  ate.max = maisDias(estado.dia_ini, 30);
  if (!ate.value) ate.value = estado.vale_ate || estado.dia_ini;
  recado('doc', '');
  listar();
  mostrar('tela-doc');
}

function turnosDoEstado() {
  return (estado.dias || []).flatMap((d) => (d.turnos || []).map((t) => ({ dia: d.dia, turno: t.turno, inicio: t.inicio, fim: t.fim })));
}

function abrirEsqueci() {
  $('esq-turnos').innerHTML = turnosDoEstado().map((t) => `
    <div class="turno">
      <b>${esc(t.dia.slice(8, 10))}/${esc(t.dia.slice(5, 7))} · turno das ${esc(hora(t.inicio))} às ${esc(hora(t.fim))}</b>
      <div class="horas">
        <label class="campo">Cheguei<input type="time" data-dia="${esc(t.dia)}" data-turno="${t.turno}" data-q="chegou"></label>
        <label class="campo">Saí<input type="time" data-dia="${esc(t.dia)}" data-turno="${t.turno}" data-q="saiu"></label>
      </div>
    </div>`).join('');
  recado('esq', '');
  mostrar('tela-esqueci');
}

async function recarregar(texto) {
  const r = await chamar({ acao: 'ver', token });
  if (!r.ok) return mostrarErro(r.mensagem || FALHOU, r.erro === 'link' ? 'Link fechado' : 'Não abriu', r.erro !== 'link');
  estado = r;
  mostrarSituacao();
  if (texto) $('sit-texto').textContent = texto;
}

function falhou(onde, r) {
  if (r.erro === 'link') return mostrarErro(r.mensagem);
  if (r.erro === 'decidida') return recarregar(r.mensagem);
  recado(onde, r.mensagem || FALHOU, true);
}

// ── escolher arquivos ──
async function pegar(input) {
  const lista = [...input.files];
  input.value = '';
  for (const f of lista) {
    if (MAX_ARQUIVOS - (Number(estado.arquivos) || 0) - novos.filter((a) => !a.enviado).length <= 0) { recado('doc', 'Até 3 arquivos.', true); break; }
    const ac = aceitaArquivo(f);
    if (!ac.ok) { recado('doc', ac.erro, true); continue; }
    if (ac.tipo === 'pdf') {
      novos.push({ id: ++seq, nome: f.name || 'Documento.pdf', mime: 'application/pdf', blob: f, tamanho: f.size, enviado: false });
      recado('doc', '');
      continue;
    }
    recado('doc', 'Preparando a foto…');
    const r = await reduzirOuErro(lerImagem, f);
    if (!r.ok) { recado('doc', r.erro, true); continue; }
    novos.push({ id: ++seq, nome: `Foto ${++fotos}`, mime: 'image/jpeg', blob: r.blob, tamanho: r.blob.size, enviado: false });
    recado('doc', '');
  }
  listar();
}

// ── enviar ──
async function enviarDoc() {
  if (enviando) return;
  const tipo_doc = document.querySelector('input[name="tipo"]:checked')?.value || null;
  const vale_ate = $('doc-ate').value || null;
  const pend = novos.filter((a) => !a.enviado);
  const v = validarEnvio({ resposta: 'documento', tipo_doc, arquivos: (Number(estado.arquivos) || 0) + pend.length, vale_ate, dia_ini: estado.dia_ini });
  if (!v.ok) return recado('doc', v.erro, true);
  travar(true);
  try {
    for (let i = 0; i < pend.length; i++) {
      recado('doc', pend.length > 1 ? `Enviando o arquivo ${i + 1} de ${pend.length}…` : 'Enviando o arquivo…');
      let dados;
      try { dados = await base64(pend[i].blob); } catch { return recado('doc', 'Não consegui ler este arquivo. Escolha de novo.', true); }
      const r = await chamar({ acao: 'arquivo', token, tipo: pend[i].mime, dados }, 120000);
      if (!r.ok) return falhou('doc', r);
      pend[i].enviado = true;
      estado.arquivos = r.arquivos;
    }
    recado('doc', 'Enviando…');
    const r = await chamar({ acao: 'enviar', token, resposta: 'documento', tipo_doc, vale_ate, texto: $('doc-texto').value.trim() || null });
    if (!r.ok) return falhou('doc', r);
    estado = r;
    novos = [];
    mostrarSituacao('documento');
  } finally {
    travar(false);
  }
}

async function enviarSem() {
  if (enviando) return;
  travar(true);
  recado('sem', 'Enviando…');
  try {
    const r = await chamar({ acao: 'enviar', token, resposta: 'sem_documento', texto: $('sem-texto').value.trim() || null });
    if (!r.ok) return falhou('sem', r);
    estado = r;
    mostrarSituacao('sem_documento');
  } finally {
    travar(false);
  }
}

async function enviarEsqueci() {
  if (enviando) return;
  const turnos = turnosDoEstado();
  const horas = turnos.map((t) => {
    const val = (q) => document.querySelector(`#esq-turnos input[data-dia="${t.dia}"][data-turno="${t.turno}"][data-q="${q}"]`)?.value.slice(0, 5) || '';
    return { dia: t.dia, turno: t.turno, chegou: val('chegou'), saiu: val('saiu') };
  });
  const v = validarEnvio({ resposta: 'esqueci', turnos, horas });
  if (!v.ok) return recado('esq', v.erro, true);
  travar(true);
  recado('esq', 'Enviando…');
  try {
    const r = await chamar({ acao: 'enviar', token, resposta: 'esqueci', horas, texto: $('esq-texto').value.trim() || null });
    if (!r.ok) return falhou('esq', r);
    estado = r;
    mostrarSituacao('esqueci');
  } finally {
    travar(false);
  }
}

// ── começo ──
async function abrir() {
  if (!token) return mostrarErro('Este link não vale mais. Fale com a coordenação.');
  mostrar('tela-inicio');
  $('inicio-carregando').innerHTML = carregando('Abrindo…', 'medio');
  const r = await chamar({ acao: 'ver', token });
  if (!r.ok) return mostrarErro(r.mensagem || FALHOU, r.erro === 'link' ? 'Link fechado' : 'Não abriu', r.erro !== 'link');
  estado = r;
  for (const el of document.querySelectorAll('.academia')) el.textContent = estado.academia || '';
  if (aberta()) mostrarEscolha(); else mostrarSituacao();
}

$('doc-tipos').insertAdjacentHTML('beforeend',
  TIPOS_DOC.map((t) => `<label><input type="radio" name="tipo" value="${t.valor}">${esc(t.rotulo)}</label>`).join(''));
for (const b of document.querySelectorAll('[data-ir]')) {
  b.addEventListener('click', () => {
    if (b.dataset.ir === 'tela-doc') abrirDoc();
    else if (b.dataset.ir === 'tela-esqueci') abrirEsqueci();
    else { recado('sem', ''); mostrar('tela-sem'); }
  });
}
for (const b of document.querySelectorAll('[data-voltar]')) b.addEventListener('click', () => { if (!enviando) voltar(); });
$('doc-foto').addEventListener('change', (e) => pegar(e.target));
$('doc-arquivo').addEventListener('change', (e) => pegar(e.target));
$('doc-lista').addEventListener('click', (e) => {
  const id = Number(e.target.closest('[data-tirar]')?.dataset.tirar);
  if (!id || enviando) return;
  novos = novos.filter((a) => a.id !== id);
  listar();
});
$('doc-enviar').addEventListener('click', enviarDoc);
$('sem-enviar').addEventListener('click', enviarSem);
$('esq-enviar').addEventListener('click', enviarEsqueci);
$('sit-mais').addEventListener('click', abrirDoc);
$('sit-doc').addEventListener('click', abrirDoc);
$('erro-tentar').addEventListener('click', abrir);
window.addEventListener('hashchange', () => window.location.reload());
abrir();
