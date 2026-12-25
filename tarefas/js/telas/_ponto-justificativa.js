// Justificativa de falta na Central (492/493, 16/12/2026; plano docs/superpowers/plans/2026-12-16-ponto-justificativa-falta.md, Task 7):
// as janelas do Ponto → Para resolver e do espelho. ctx = { dados, modal, confirmar, toast, carregando, erro, eu }.
//   • abrirDecisao: o que a pessoa mandou, os documentos (abrem só no toque, link de 5 minutos), as opções do regulamento com o efeito de
//     cada uma, o motivo (vai na mensagem para a pessoa) e a confirmação da conduta no Crédito de Saúde;
//   • verDocumentos: só os documentos (o banco registra quem abriu);
//   • anexar: foto (vira JPEG de até 1600 px) ou PDF de até 5 MB; sem resposta ainda, pergunta o tipo do documento;
//   • perguntarAfastamento: as faltas pausadas viram férias/afastamento até uma data (no máximo 120 dias).
// Quem confere permissão e regra é o banco; aqui só se mostra e se confere antes de mandar.
import { esc } from '../ui.js?v=20261224223836';
import { podeConfirmar, textoSemAcesso, textoMinhaFalta, acoesNaJanela } from '../ponto-justificativa-regras.js?v=20261224223836';
import { TIPOS_DOC, aceitaArquivo, reduzirOuErro, MAX_ARQUIVOS } from '../justificar-regras.js?v=20261224223836';

const primeiro = (n) => String(n || '').trim().split(/\s+/)[0] || '';
const dataBR = (iso) => String(iso || '').slice(0, 10).split('-').reverse().join('/');
const quando = (ts) => (ts ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  .format(new Date(ts)) : '');
const hojeSP = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const somaDias = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const ultimoFundo = () => [...document.querySelectorAll('.modal-fundo')].pop();   // o modal entra na página na hora (antes do await)

function resumo(it) {
  return `<p style="margin:0 0 4px"><b>${esc(it.problema)}</b></p>
    <p class="dica" style="margin:0 0 4px">${esc(it.causa)}</p>
    ${it.situacao_txt ? `<p class="dica" style="margin:0 0 10px">Situação: ${esc(it.situacao_txt)}</p>` : ''}`;
}

function htmlArquivos(it) {
  if (it.sem_acesso) return `<p class="dica">${esc(textoSemAcesso(it))}</p>`;
  const as = it.arquivos || [];
  if (!as.length) return '<p class="dica">Nenhum documento ainda.</p>';
  return `<div class="linha-acoes">${as.map((a, i) => `<button type="button" class="btn sec peq" data-jarq="${esc(a.id)}">Documento ${i + 1} · ${a.mime === 'application/pdf' ? 'PDF' : 'foto'}
      · ${a.de === 'coordenador' ? 'anexado pela coordenação' : `mandado por ${esc(primeiro(it.pessoa))}`}${a.em ? ` em ${esc(quando(a.em))}` : ''}</button>`).join('')}</div>
    <div data-jver style="margin-top:10px"></div>`;
}

// o documento só é pedido ao banco no toque (fica registrado quem abriu); o link vale 5 minutos e não aparece em lugar nenhum
function ligarArquivos(fundo, it, ctx) {
  fundo?.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-jarq]');
    if (!b) return;
    const box = fundo.querySelector('[data-jver]');
    const a = (it.arquivos || []).find((x) => String(x.id) === b.dataset.jarq);
    if (!box || !a) return;
    box.innerHTML = ctx.carregando('Abrindo o documento…', 'medio');
    try {
      const url = await ctx.dados.pontoJustificativaArquivoUrl(a.id);
      if (!url) { box.innerHTML = '<p class="dica">Este documento não está mais guardado.</p>'; return; }
      if (a.mime === 'application/pdf') {
        box.innerHTML = `<iframe title="Documento" style="width:100%;height:60vh;border:1px solid var(--borda, #e5e7eb);border-radius:10px"></iframe>
          <p style="margin-top:6px"><a target="_blank" rel="noopener noreferrer">Abrir o PDF</a> <span class="dica">(o link vale 5 minutos)</span></p>`;
        box.querySelector('iframe').src = url;
        box.querySelector('a').href = url;
      } else {
        box.innerHTML = '<img alt="Documento" style="max-width:100%;max-height:60vh;border-radius:12px;display:block">';
        box.querySelector('img').src = url;
      }
    } catch (err) { box.innerHTML = '<p class="dica">Não consegui abrir o documento.</p>'; ctx.erro?.(err); }
  });
}

// por que não dá para decidir (a tela só abre a janela para olhar)
function porQueNao(it, ctx) {
  if (it.situacao === 'cancelada') return 'Achamos a batida: não precisa decidir.';
  if (it.decisao === 'esqueci') return 'Virou pedido de correção: aprove ou recuse o pedido no Para resolver.';
  if (ctx.eu && it.pessoa_id === ctx.eu) return textoMinhaFalta();
  return 'Quem decide é o coordenador da unidade ou o gestor da academia.';
}

export async function verDocumentos(it, ctx) {
  const p = ctx.modal(`Documento — ${it.pessoa}`, `${resumo(it)}${htmlArquivos(it)}`, { acoes: [{ rotulo: 'Fechar', valor: null }] });
  ligarArquivos(ultimoFundo(), it, ctx);
  await p;
}

// devolve true se decidiu (a tela recarrega). pre: o que já estava marcado (a janela abre de novo se faltar algo)
export async function abrirDecisao(it, ctx, pre = {}) {
  const { modal, toast, dados } = ctx;
  const nome = primeiro(it.pessoa);
  if (!it.pode_decidir) {
    const p = modal(`Falta — ${it.pessoa}`, `${resumo(it)}${htmlArquivos(it)}<p style="margin-top:10px"><b>${esc(porQueNao(it, ctx))}</b></p>`,
      { acoes: [{ rotulo: 'Fechar', valor: null }] });
    ligarArquivos(ultimoFundo(), it, ctx);
    await p;
    return false;
  }
  const ops = it.opcoes || [];
  const sel = pre.decisao || '';
  const temConduta = ops.some((o) => o.pede_conduta && o.pode !== false);
  const temMotivo = ops.some((o) => o.pede_motivo);
  const corpo = `${resumo(it)}${it.decisao_txt ? `<p class="dica" style="margin:0 0 10px">Decisão de agora: ${esc(it.decisao_txt)}. Decidir de novo troca a decisão e avisa ${esc(nome)}.</p>` : ''}
    ${htmlArquivos(it)}
    <p style="margin:14px 0 6px"><b>O que fazer com a falta</b>${it.premio ? ' <span class="dica">(regulamento de prêmios)</span>' : ''}</p>
    <div>${ops.map((o) => `<label style="display:flex;gap:8px;align-items:flex-start;margin:8px 0;${o.pode === false ? 'opacity:.55' : ''}">
        <input type="radio" name="jd-op" value="${esc(o.decisao)}" ${o.pode === false ? 'disabled' : ''} ${o.decisao === sel ? 'checked' : ''} style="margin-top:4px">
        <span><b>${esc(o.rotulo)}</b><br><span class="dica">${esc(o.efeito || '')}${o.pode === false && o.motivo ? ` ${esc(o.motivo)}` : ''}</span></span></label>`).join('')}</div>
    <input type="hidden" id="jd-decisao" value="${esc(sel)}">
    ${temConduta ? `<div data-jcond style="${ops.some((o) => o.pede_conduta && o.decisao === sel) ? '' : 'display:none'}">
        <label style="display:flex;gap:8px;align-items:flex-start;margin:10px 0"><input type="checkbox" id="jd-conduta" ${pre.conduta ? 'checked' : ''} style="margin-top:4px">
        <span>Confirmo: 3 meses de empresa, no máximo 1 RNC em 3 meses e nenhuma advertência em 12 meses.</span></label></div>` : ''}
    ${temMotivo ? `<div data-jmot style="margin-top:8px;${ops.some((o) => o.pede_motivo && o.decisao === sel) ? '' : 'display:none'}"><label class="campo">Motivo (vai na mensagem para a pessoa)
        <input class="ctrl" id="jd-motivo" maxlength="300" value="${esc(pre.motivo || '')}" placeholder="Ex.: o documento não tem a data da falta"></label></div>` : ''}
    <p class="dica" style="margin-top:10px">${it.tem_whatsapp ? `${esc(nome)} recebe a decisão no WhatsApp.` : `${esc(nome)} não tem WhatsApp no cadastro: avise pessoalmente.`}</p>`;
  // 494: anexar o atestado entregue no papel e mandar o link de novo também daqui (pelo espelho a falta que espera não tem item)
  const extras = acoesNaJanela(it).map((x) => ({ rotulo: x.rotulo, classe: 'sec', valor: x.acao }));
  const aberto = modal(`Decidir a falta — ${it.pessoa}`, corpo,
    { ler: true, acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, ...extras, { rotulo: 'Confirmar', valor: 'ok' }] });
  const fundo = ultimoFundo();
  ligarArquivos(fundo, it, ctx);
  fundo?.addEventListener('change', (e) => {
    if (e.target.name !== 'jd-op') return;
    const d = e.target.value;
    fundo.querySelector('#jd-decisao').value = d;
    const o = ops.find((x) => x.decisao === d);
    const c = fundo.querySelector('[data-jcond]'); if (c) c.style.display = o?.pede_conduta ? '' : 'none';
    const m = fundo.querySelector('[data-jmot]'); if (m) m.style.display = o?.pede_motivo ? '' : 'none';
  });
  const r = await aberto;
  if (r?.valor === 'anexar') {   // depois de anexar a janela volta com o documento; a lista recarrega mesmo se não decidir
    const novo = await anexar(it, ctx);
    if (!novo) return abrirDecisao(it, ctx, pre);
    await abrirDecisao(novo, ctx);
    return true;
  }
  if (r?.valor === 'reenviar') {
    if (!(await ctx.confirmar(`Mandar o link de novo para ${nome}?`,
      `${nome} recebe no WhatsApp um link novo para mandar o atestado ou dizer o que aconteceu, com 48 h para responder.`, 'Mandar'))) return abrirDecisao(it, ctx, pre);
    try { await dados.pontoJustificativaReenviar(it.id); } catch (err) { ctx.erro?.(err); return false; }
    toast(`Link mandado. ${nome} tem 48 h para responder.`);
    return true;
  }
  if (r?.valor !== 'ok') return false;
  const v = { decisao: r.campos['jd-decisao'] || '', motivo: String(r.campos['jd-motivo'] || '').trim(), conduta: !!r.campos['jd-conduta'] };
  const op = ops.find((o) => o.decisao === v.decisao);
  const conf = podeConfirmar(op, v);
  if (!conf.ok) { toast(conf.erro, 'erro'); return abrirDecisao(it, ctx, v); }
  try {
    await dados.pontoJustificativaDecidir(it.id, v.decisao, op.pede_motivo ? v.motivo : (v.motivo || null), op.pede_conduta ? v.conduta : false);
  } catch (err) { ctx.erro?.(err); return abrirDecisao(it, ctx, v); }
  toast(it.tem_whatsapp ? `Pronto: ${nome} recebe a decisão no WhatsApp.` : 'Pronto: decidido.');
  return true;
}

// foto → { w, h, desenhar(w, h) → JPEG 0,8 } (a mesma da página do link: respeita a orientação e não leva os dados da foto)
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

// a coordenação anexa (papel entregue na mão, ou a pessoa sem WhatsApp). Devolve o item novo (ou null se não anexou).
export async function anexar(it, ctx) {
  const { modal, toast, dados } = ctx;
  const daCoord = (it.arquivos || []).filter((a) => a.de === 'coordenador').length;
  if (daCoord >= MAX_ARQUIVOS) { toast('Até 3 arquivos da coordenação.', 'erro'); return null; }
  const semResposta = ['aguardando', 'pausada'].includes(it.situacao);
  const aberto = modal(`Anexar documento — ${it.pessoa}`, `${resumo(it)}
    <label class="campo">Foto ou PDF<input class="ctrl" id="ja-arq" type="file" accept="image/*,application/pdf"></label>
    <label class="campo" style="margin-top:8px">Tipo do documento<select class="ctrl" id="ja-tipo">${semResposta ? '<option value="">Escolha…</option>' : '<option value="">Manter o tipo de agora</option>'}
      ${TIPOS_DOC.map((t) => `<option value="${esc(t.valor)}">${esc(t.rotulo)}</option>`).join('')}</select></label>
    <p class="dica" style="margin-top:8px">Foto (fica menor antes de subir) ou PDF de até 5 MB. Depois de anexar, a falta fica pronta para você decidir.</p>`,
  { ler: true, acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Anexar', valor: 'ok' }] });
  const entrada = ultimoFundo()?.querySelector('#ja-arq');   // guardado antes de fechar: o arquivo continua no campo depois
  const r = await aberto;
  if (r?.valor !== 'ok') return null;
  const f = entrada?.files?.[0] || null;
  if (!f) { toast('Escolha a foto ou o PDF.', 'erro'); return null; }
  const tipo = r.campos['ja-tipo'] || null;
  if (semResposta && !tipo) { toast('Escolha o tipo do documento.', 'erro'); return null; }
  const ac = aceitaArquivo(f);
  if (!ac.ok) { toast(ac.erro, 'erro'); return null; }
  let arquivo = { blob: f, mime: 'application/pdf' };
  if (ac.tipo === 'imagem') {
    const red = await reduzirOuErro(lerImagem, f);
    if (!red.ok) { toast(red.erro, 'erro'); return null; }
    arquivo = { blob: red.blob, mime: 'image/jpeg' };
  }
  const novo = await dados.pontoJustificativaAnexar(it, arquivo, tipo);
  toast('Documento anexado.');
  return novo;
}

// faltas pausadas → férias ou afastamento até uma data (os dias ficam abonados; a pessoa recebe uma mensagem)
export async function perguntarAfastamento(it, ctx) {
  const { modal, toast, dados, confirmar } = ctx;
  const nome = primeiro(it.pessoa);
  const ultimo = [...(it.dias || [])].sort().pop() || hojeSP();
  const max = somaDias(hojeSP(), 120);
  const r = await modal(`Férias ou afastamento — ${it.pessoa}`, `<p class="dica">Dias sem batida: ${esc(it.dias_txt || '')}. Os dias ficam abonados (não descontam)
      e, até a data escolhida, ${esc(nome)} não recebe o link de falta.</p>
    <div class="linha-acoes" style="margin-top:10px"><label class="campo">Até quando<input class="ctrl" id="jf-ate" type="date" min="${esc(ultimo)}" max="${esc(max)}" value="${esc(ultimo)}"></label></div>
    <label class="campo" style="margin-top:8px">O que é (opcional)<input class="ctrl" id="jf-motivo" maxlength="300" placeholder="Ex.: férias; licença médica"></label>`,
  { ler: true, acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Salvar', valor: 'ok' }] });
  if (r?.valor !== 'ok') return false;
  const ate = r.campos['jf-ate'];
  if (!ate || ate < ultimo || ate > max) { toast('Escolha até quando (no máximo 120 dias).', 'erro'); return false; }
  if (!(await confirmar(`Férias/afastamento de ${nome} até ${dataBR(ate)}?`, `Os dias ${it.dias_txt || ''} ficam abonados. ${nome} recebe a mensagem no WhatsApp.`, 'Salvar'))) return false;
  await dados.pontoJustificativaAfastamento(it.pessoa_id, ate, String(r.campos['jf-motivo'] || '').trim() || null);
  toast(`Pronto: férias/afastamento até ${dataBR(ate)}.`);
  return true;
}
