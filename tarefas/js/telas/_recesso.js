// Configurações → Férias e recesso (602, 27/12/2026). Kaique: "eu quero pausar os dados durante X tempo porque a gente vai estar de
// recesso, não vai ter gente para poder fazer". O gestor (ou o coordenador, só com a equipe das unidades dele) marca quem sai e de
// quando a quando. Quem está fora não tem mínimo do dia nem lista nova, o ponto não conta falta e os avisos sobre a pessoa ficam
// pausados; as listas vão para quem está trabalhando. Volta tudo sozinho no dia seguinte ao último. Regras: recesso-regras.js.
import * as dados from '../dados.js?v=20261227231456';
import { esc, toast, erro, vazio, modal, confirmar, carregando } from '../ui.js?v=20261227231456';
import { OPCOES_LISTAS, textoPeriodo, resumoPessoas, lerFormRecesso, gruposPessoas } from '../recesso-regras.js?v=20261227231456';

const GRUPOS = [['consultora', 'Consultoras'], ['professor', 'Professores'], ['admin', 'Gestão']];
const SITUACAO = { agora: 'acontecendo agora', futuro: 'ainda vai começar', terminou: 'terminou' };

export async function montarRecesso(el) {
  el.innerHTML = carregando('Lendo férias e recessos…', 'medio');
  let d;
  try { d = await dados.recessosDaConta(); } catch (err) { el.innerHTML = ''; erro(err); return; }
  const { recessos = [], pessoas = [], hoje } = d || {};
  el.innerHTML = `<p class="dica" style="margin-bottom:12px">Quem está de férias ou recesso não tem mínimo do dia nem recebe lista nova,
      o ponto não conta falta e os avisos sobre a pessoa ficam pausados. As listas vão para quem está trabalhando.
      No dia seguinte ao último dia, tudo volta sozinho.</p>
    <button class="btn" data-acao="novo" style="margin-bottom:16px">+ Marcar férias ou recesso</button>
    ${recessos.length ? recessos.map((r) => `<div class="cartao" data-id="${esc(r.id)}" style="margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-start">
          <div><b>🏖️ ${esc(r.nome)}</b> <span class="dica">· ${esc(SITUACAO[r.situacao] || '')}</span>
            <div>${esc(textoPeriodo(r))}</div>
            <details><summary class="dica" style="cursor:pointer">Fora: ${esc(resumoPessoas(r.pessoas))} · <u>ver quem</u></summary>
              ${gruposPessoas(r.pessoas).map((g) => `<p class="dica" style="margin:4px 0 0 14px"><b>${esc(g.titulo)}:</b> ${esc(g.nomes.join(', '))}</p>`).join('')}</details>
            <div class="dica">Listas abertas: ${esc((OPCOES_LISTAS.find((o) => o.id === r.listas) || OPCOES_LISTAS[0]).rotulo.replace(' (recomendado)', ''))}</div></div>
          ${r.pode_editar && r.situacao !== 'terminou' ? `<div class="acoes"><button class="btn sec peq" data-acao="editar">Editar</button>
            <button class="btn perigo peq" data-acao="apagar">Apagar</button></div>` : ''}
        </div></div>`).join('') : vazio('Nenhum recesso marcado.')}`;

  el.onclick = async (e) => {
    const b = e.target.closest('[data-acao]');
    if (!b) return;
    const r = recessos.find((x) => x.id === b.closest('[data-id]')?.dataset.id);
    if (b.dataset.acao === 'apagar' && r) {
      const ok = await confirmar('Apagar o recesso?', `"${r.nome}" deixa de valer de hoje em diante: quem estava fora volta a ter mínimo do dia e a receber listas novas. Os dias que já passaram, os contatos que já foram para outras pessoas e os prazos que andaram ficam como estão.`, 'Apagar');
      if (!ok) return;
      try { await dados.apagarRecesso(r.id); toast('Recesso apagado.'); montarRecesso(el); } catch (err) { erro(err); }
      return;
    }
    if (b.dataset.acao === 'novo' || (b.dataset.acao === 'editar' && r)) await abrirForm(el, r || null, pessoas, hoje);
  };
}

async function abrirForm(el, r, pessoas, hoje) {
  const marcadas = new Set((r?.pessoas || []).map((p) => p.id));
  // quem já saiu do cadastro mas está no recesso continua marcado (e some se desmarcar)
  const todas = [...pessoas, ...(r?.pessoas || []).filter((p) => !pessoas.some((x) => x.id === p.id))];
  const comecou = r && r.situacao === 'agora';
  const grupos = GRUPOS.map(([papel, titulo]) => [papel, titulo, todas.filter((p) => (papel === 'admin' ? !['consultora', 'professor'].includes(p.papel) : p.papel === papel))])
    .filter(([, , lista]) => lista.length);
  const corpo = `<label class="campo">Nome<input id="r-nome" maxlength="80" value="${esc(r?.nome || 'Recesso')}"></label>
    <div style="display:flex;gap:12px;flex-wrap:wrap">
      <label class="campo">Primeiro dia fora<input type="date" id="r-inicio" value="${esc(r?.inicio || hoje || '')}" ${comecou ? 'disabled' : ''}></label>
      <label class="campo">Último dia fora<input type="date" id="r-fim" value="${esc(r?.fim || '')}"></label></div>
    ${comecou ? '<p class="dica">O recesso já começou: o primeiro dia não muda. Para encerrar antes, ponha ontem como último dia (os contatos que já passaram para outras pessoas ficam com elas).</p>' : '<p class="dica">A equipe volta no dia seguinte ao último dia.</p>'}
    <label class="campo">Contatos abertos de quem sai<select id="r-listas">${OPCOES_LISTAS.map((o) => `<option value="${o.id}" ${(r?.listas || 'urgentes') === o.id ? 'selected' : ''}>${esc(o.rotulo)}</option>`).join('')}</select></label>
    <p class="dica" id="r-listas-explica">${esc((OPCOES_LISTAS.find((o) => o.id === (r?.listas || 'urgentes')) || OPCOES_LISTAS[0]).explica)}</p>
    <p style="margin:12px 0 4px"><b>Quem vai estar fora</b></p>
    ${grupos.map(([papel, titulo, lista]) => `<div style="margin:8px 0">
      <label style="display:flex;gap:8px;align-items:center;font-weight:700"><input type="checkbox" id="g-${papel}" data-grupo="${papel}"> ${esc(titulo)} (marcar todos)</label>
      ${lista.map((p) => `<label style="display:flex;gap:8px;align-items:center;margin:4px 0 0 22px"><input type="checkbox" id="p-${esc(p.id)}" data-de="${papel}" ${marcadas.has(p.id) ? 'checked' : ''}>
        ${esc(p.nome || '')}${p.unidade_nome ? ` <span class="dica">${esc(p.unidade_nome)}</span>` : ''}</label>`).join('')}</div>`).join('')}`;
  const aberta = modal(r ? 'Editar férias ou recesso' : 'Marcar férias ou recesso', corpo, {
    ler: true,
    validar: (c, valor) => {
      if (valor !== 'ok') return true;
      const lido = lerFormRecesso(c, todas);
      if (lido.erro) { toast(lido.erro, 'erro'); return false; }
      return true;
    },
    acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Salvar', valor: 'ok' }],
  });
  const fundo = [...document.querySelectorAll('.modal-fundo')].pop();
  const marcarGrupo = (papel) => {
    const g = fundo.querySelector(`[data-grupo="${papel}"]`); const itens = [...fundo.querySelectorAll(`[data-de="${papel}"]`)];
    if (g) g.checked = itens.length > 0 && itens.every((x) => x.checked);
  };
  grupos.forEach(([papel]) => marcarGrupo(papel));
  fundo.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.grupo) fundo.querySelectorAll(`[data-de="${t.dataset.grupo}"]`).forEach((x) => { x.checked = t.checked; });
    else if (t.dataset.de) marcarGrupo(t.dataset.de);
    else if (t.id === 'r-listas') fundo.querySelector('#r-listas-explica').textContent = (OPCOES_LISTAS.find((o) => o.id === t.value) || OPCOES_LISTAS[0]).explica;
  });
  const res = await aberta;
  if (res?.valor !== 'ok') return;
  const lido = lerFormRecesso(res.campos, todas);
  if (lido.erro) return toast(lido.erro, 'erro');
  try {
    const feito = await dados.salvarRecesso({ id: r?.id, ...lido.recesso });
    const passados = feito?.aplicado?.contatos_passados || 0;
    toast(passados ? `Recesso salvo. ${passados} contato${passados === 1 ? '' : 's'} passaram para quem está trabalhando.` : 'Recesso salvo.');
    montarRecesso(el);
  } catch (err) { erro(err); }
}
