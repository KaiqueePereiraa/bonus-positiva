// Feedback dos alunos (09/12/2026) nas linhas de TODAS as listas da consultora: o "Enviado" continua sendo o que conta o contato;
// o botão "Avisar o coordenador" (era "Feedback" até 31/12/2026) é opcional e manda ao coordenador o que o aluno (ou o responsável) contou.
// Anotação que é só para registrar vai na coluna "Observação" da própria lista (não vai a ninguém). Depois a linha mostra o andamento
// ("Retorno com o coordenador" → "Pedida explicação" → "Resposta enviada em dd/mm" ou "Coordenador leu").
// Uma chamada por lista, logo depois de montar a tabela: ligarFeedback(el, ctx, itens, { podeEscrever }).
// As linhas que a lista troca depois (marcar, salvar, desmarcar) são refeitas sozinhas (observador no tbody).
// Desenho: docs/specs/2026-12-09-feedback-alunos-design.md.
import * as dados from '../dados.js?v=20261231171449';
import { esc, modal, toast, erro } from '../ui.js?v=20261231171449';
import { seloFeedback, podeEditarFeedback } from '../feedback-regras.js?v=20261231171449';

function decorar(el, tr) {
  const est = el.__feedback;
  if (!est || !tr?.dataset?.id) return;
  tr.querySelector('.fb-celula')?.remove();
  const fb = est.mapa.get(tr.dataset.id);
  const selo = seloFeedback(fb);
  if (!selo && !est.podeEscrever) return;
  const td = tr.querySelector('td.acoes') || tr.lastElementChild;
  if (!td) return;
  const span = document.createElement('span');
  span.className = 'fb-celula';
  span.style.cssText = 'display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap;margin-left:4px';
  span.innerHTML = selo
    ? `<span class="selo ${selo.cor}">${esc(selo.texto)}</span><button type="button" class="btn sec peq" data-fb>${est.podeEscrever && podeEditarFeedback(fb) ? 'Corrigir retorno' : 'Ver retorno'}</button>`
    : '<button type="button" class="btn sec peq" data-fb title="Mandar ao coordenador o que o aluno contou">Avisar o coordenador</button>';
  td.append(span);
}

async function abrir(el, itemId) {
  const est = el.__feedback;
  if (!est) return;
  const fb = est.mapa.get(itemId);
  if (!(est.podeEscrever && podeEditarFeedback(fb))) {
    const selo = seloFeedback(fb);
    await modal('Retorno do aluno', `${selo ? `<p><span class="selo ${selo.cor}">${esc(selo.texto)}</span></p>` : ''}
      <p style="white-space:pre-wrap;margin-top:10px">${esc(fb?.texto || '')}</p>
      ${fb?.mensagem_final ? `<p style="margin-top:14px"><b>Resposta enviada ao aluno</b></p><p style="white-space:pre-wrap">${esc(fb.mensagem_final)}</p>` : ''}`,
    { acoes: [{ rotulo: 'Fechar', valor: null }] });
    return;
  }
  if (dados.vendoComo()) { toast(dados.MSG_SO_OLHAR, 'erro'); return; }
  const r = await modal(fb ? 'Corrigir o retorno' : 'Retorno do aluno para o coordenador',
    `<p>O que o aluno (ou o responsável) contou? O coordenador da unidade recebe e decide: guardar ou pedir explicação a alguém da equipe.
      A resposta volta ao aluno pelo WhatsApp da unidade.</p>
     <textarea class="ctrl" id="fb-texto" rows="5" maxlength="1000" style="width:100%;margin-top:10px"
       placeholder="Ex.: a mãe disse que a aula de terça ficou sem professor.">${esc(fb?.texto || '')}</textarea>
     <p class="dica" style="margin-top:6px">É só uma anotação? Escreva na coluna "Observação" da lista: ela fica só ali e não vai para o coordenador.</p>
     <p class="dica" style="margin-top:4px">O contato continua contando pelo "Enviado"; o retorno é só um recado a mais.</p>`,
  { ler: true, acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: false }, { rotulo: 'Mandar ao coordenador', valor: true }] });
  if (!r?.valor) return;
  const texto = String(r.campos['fb-texto'] || '').trim();
  if (texto.length < 3) { toast('Escreva o que o aluno contou.', 'erro'); return; }
  try {
    await dados.feedbackRegistrar(itemId, texto);
    const [novo] = await dados.feedbacksDosItens([itemId]);
    if (novo) est.mapa.set(itemId, novo);
    decorar(el, el.querySelector(`tr[data-id="${itemId}"]`));
    toast(fb ? 'Retorno corrigido.' : 'Retorno enviado ao coordenador.');
  } catch (e) { erro(e); }
}

export async function ligarFeedback(el, ctx, itens, { podeEscrever = false } = {}) {
  const tbody = el.querySelector('tbody');
  if (!tbody || !itens?.length) return;
  const est = { mapa: new Map(), podeEscrever: !!podeEscrever };
  el.__feedback = est;
  try {
    for (const f of (await dados.feedbacksDosItens(itens.map((i) => i.id))) || []) est.mapa.set(f.item_id, f);
  } catch { if (!est.podeEscrever) return; }   // sem resposta: só o botão (sem selo)
  if (el.__feedback !== est || !el.contains(tbody)) return;   // a lista foi refeita enquanto lia
  tbody.querySelectorAll('tr[data-id]').forEach((tr) => decorar(el, tr));
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
    if (n.nodeType === 1 && n.matches('tr[data-id]')) decorar(el, n);
  }))).observe(tbody, { childList: true });
  if (!el.__feedbackClique) {
    el.__feedbackClique = true;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fb]');
      if (b && el.contains(b)) abrir(el, b.closest('tr')?.dataset.id);
    });
  }
}
