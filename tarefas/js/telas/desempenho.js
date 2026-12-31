// Desempenho — ranking aberto (todas veem todas): mínimo cumprido, dias com a meta batida, contatos e resultados.
// (21/12/2026, 498) o coordenador pode desligar a comparação na unidade: aí a consultora vê só "Você contra você mesma".
// O gestor também vê as justificativas, o diagnóstico (sobrecarga x individual) e o esforço × resultado: desde 28/12/2026 (620/621)
// os alunos das listas de cada consultora comparados com os das colegas nas mesmas listas e semanas, com o aviso pronto por cima.
import * as dados from '../dados.js?v=20261230220427';
import { esc, dataCurta, vazio, carregando, ehCelular, NOMES_CONTROLE } from '../ui.js?v=20261230220427';
import { somarDias, semanaDe } from '../regras.js?v=20261230220427';
import { diagnostico, resumoAtividade, resumoContatos } from '../painel-regras.js?v=20261230220427';
import { htmlItem, agoraSP } from '../atencao-item.js?v=20261230220427';
import { textosAviso, cabAviso, linhasAviso } from '../atencao-avisos.js?v=20261230220427';
import { linhasPessoas, linhasUnidades } from '../desempenho-listas.js?v=20261230220427';
import { numLista, abrirLista, nomeArquivo } from './_pessoas.js?v=20261230220427';
import { copiarRecado } from './_atencao.js?v=20261230220427';
import { destaques, voceVsVoce } from '../jogo.js?v=20261230220427';
import { animar } from '../jogo-visual.js?v=20261230220427';
import { consultoraVeComparacao } from '../comparacao.js?v=20261230220427';

let periodo = 'semana_passada';

export async function render(el, ctx, params = []) {
  const hoje = ctx.hoje();
  const seg = semanaDe(hoje).inicio;
  const PERIODOS = {
    esta_semana: ['Esta semana', seg, hoje],
    semana_passada: ['Semana passada', somarDias(seg, -7), somarDias(seg, -1)],
    mes: ['Este mês', `${hoje.slice(0, 8)}01`, hoje],
  };
  const [rotulo, de, ate] = PERIODOS[periodo];
  const [deAnt, ateAnt] = periodoAnterior(periodo, de, ate);
  const [todas, painel, antes] = await Promise.all([dados.desempenho(de, ate), ctx.ehAdmin ? dados.painelGestor().catch(() => null) : null,
    dados.desempenho(deAnt, ateAnt).catch(() => [])]);
  const unidade = ctx.ehAdmin ? ctx.unidade : ctx.perfil.unidade;
  const lista = unidade ? todas.filter((c) => c.unidade === unidade) : todas;
  const diag = ctx.ehAdmin ? diagnostico(lista) : null;
  const compara = consultoraVeComparacao(ctx);   // desligada: sem Destaques e sem Ranking (o banco já manda só a linha dela)

  el.innerHTML = `
    <div class="cartao"><div class="linha-acoes">${Object.entries(PERIODOS).map(([k, [r]]) => `<button class="btn ${k === periodo ? '' : 'sec'} peq" data-p="${k}">${r}</button>`).join('')}</div>
      <p class="dica" style="margin-top:8px">${rotulo}: ${dataCurta(de)} a ${dataCurta(ate)}. Mínimo cumprido = contatos feitos ÷ mínimo dos dias trabalhados. Dias de folga, falta ou atestado não contam.</p></div>
    ${diag ? `<div class="faixa ${diag.cor === 'vermelho' ? 'urgente' : ''}" style="display:block"><b>${esc(diag.titulo)}</b>${esc(diag.texto)}</div>` : ''}
    ${compara ? quadroDestaques(lista, antes, ctx) : ''}
    ${ctx.ehAdmin ? '' : quadroVoce(lista.find((c) => c.id === ctx.perfil.id), antes.find((c) => c.id === ctx.perfil.id), deAnt, ateAnt)}
    ${compara ? `<div class="cartao"><h2>Ranking</h2>
      ${lista.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>#</th><th>Consultora</th><th>Mínimo cumprido</th><th>Dias com meta batida</th><th>Contatos</th><th>Deu resultado</th></tr></thead><tbody>
      ${lista.map((c, i) => `<tr class="${c.id === ctx.perfil.id ? 'eu' : ''}"><td>${i + 1}º</td><td class="nome">${esc(c.nome)}<span class="sub">${esc(ctx.nomeUnidade(c.unidade))}</span></td>
        <td>${c.pct == null ? '<span class="dica">—</span>' : `<b>${c.pct}%</b>`}</td>
        <td>${c.dias ? `${c.dias_bateu} de ${c.dias}` : '—'}</td><td>${c.contatos}</td><td>${c.resultados}</td></tr>
        ${ctx.ehAdmin && c.justificativas?.length ? `<tr><td></td><td colspan="5" class="dica">${c.justificativas.map((j) => { const a = resumoAtividade(j.atividade, NOMES_CONTROLE); return `<div style="margin-bottom:8px">📝 ${dataCurta(j.data)} (${j.feitos}/${j.minimo} do mínimo${j.trabalhou ? '' : ', não trabalhou'}): "${esc(j.texto)}"
          ${j.atividade ? `<div style="margin-left:22px">🔎 O que fez nesse dia: ${esc(a.texto)}${a.alerta ? `<div style="color:var(--texto-perigo);font-weight:700">⚠️ ${esc(a.alerta)}</div>` : ''}</div>` : ''}</div>`; }).join('')}</td></tr>` : ''}`).join('')}
      </tbody></table></div>` : vazio('Ainda não há dias fechados neste período. O fechamento acontece todo dia útil às 23h55.')}</div>`
      : `<p class="dica" style="margin:4px 2px 16px">Nesta unidade, cada uma acompanha os próprios números: o período comparado com o anterior.</p>`}
    ${ctx.ehAdmin ? `<div class="cartao" id="esforco-listas">${carregando('Comparando os alunos das listas de cada consultora…', 'medio')}</div>` : ''}`;
  animar(el);
  if (ctx.ehAdmin) ligarEsforco(el.querySelector('#esforco-listas'), ctx, unidade, painel, params[0] || null);
  el.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => { periodo = b.dataset.p; render(el, ctx, params); }));
}

// Período anterior de mesmo tamanho (para "quem mais evoluiu" e "você contra você mesma")
function periodoAnterior(periodo, de, ate) {
  if (periodo !== 'mes') return [somarDias(de, -7), somarDias(ate, -7)];
  const [a, m] = de.split('-').map(Number);
  const ini = m === 1 ? `${a - 1}-12-01` : `${a}-${String(m - 1).padStart(2, '0')}-01`;
  const ultimoDia = new Date(Date.UTC(+ini.slice(0, 4), +ini.slice(5, 7), 0)).getUTCDate();
  return [ini, `${ini.slice(0, 8)}${String(Math.min(+ate.slice(8, 10), ultimoDia)).padStart(2, '0')}`];
}

// Destaques: uma categoria para cada jeito de ir bem (no lugar de pódio, que deixa sempre alguém de fora)
function quadroDestaques(lista, antes, ctx) {
  const ds = destaques(lista, antes);
  if (!ds.length) return '';
  const nome = (c) => `${esc((c.nome || '').split(' ')[0])}${c.id === ctx.perfil.id ? ' <i>(você)</i>' : ''}`;
  return `<div class="cartao"><h2>✨ Destaques do período</h2>
    <div class="destaques">${ds.map((d, k) => `<div class="destaque ${d.quem.some((c) => c.id === ctx.perfil.id) ? 'eu' : ''}" style="--k:${k}">
      <span class="destaque-icone">${d.icone}</span><small>${esc(d.titulo)}</small>
      <b>${((n) => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}`))(d.quem.map(nome))}</b><span>${esc(d.texto)}</span></div>`).join('')}</div>
    <p class="dica" style="margin-top:10px">Cada destaque mede uma coisa diferente: constância, evolução e resultado. A evolução compara com o período anterior de mesmo tamanho.</p></div>`;
}

// Você contra você mesma: o período escolhido comparado com o anterior
function quadroVoce(eu, antes, deAnt, ateAnt) {
  const linhas = voceVsVoce(eu, antes);
  const temDados = (c) => c && (c.dias > 0 || c.resultados > 0);
  if (!linhas || (!temDados(eu) && !temDados(antes))) return '';   // sem dias fechados nos dois períodos: nada a comparar
  const seta = (l) => (l.delta == null ? '<span class="dica">—</span>' : l.delta > 0 ? `<em class="sobe">▲ ${l.delta}${l.sufixo ? ' pontos' : ''}</em>` : l.delta < 0 ? `<em class="desce">▼ ${-l.delta}${l.sufixo ? ' pontos' : ''}</em>` : '<em class="igual">= igual</em>');
  return `<div class="cartao voce"><h2>🪞 Você contra você mesma <span class="selo cinza">antes: ${dataCurta(deAnt)} a ${dataCurta(ateAnt)}</span></h2>
    <div class="voce-grade">${linhas.map((l) => `<div><small>${esc(l.rotulo)}</small><b>${l.agora == null ? '—' : `${l.agora}${l.sufixo}`}</b>${seta(l)}</div>`).join('')}</div>
    <p class="dica" style="margin-top:10px">A única comparação que importa de verdade: com você mesma no período anterior.</p></div>`;
}

// Esforço × resultado (620/621, 28/12/2026): o aviso pronto por cima (o mesmo do Painel, com o recado) e todos os números embaixo.
// Cada consultora é comparada com as colegas nas mesmas listas, unidade e semana de entrada (8 semanas); a unidade, com ela mesma.
// O número de alunos abre a lista de quem entrou na conta (atencao_pessoas, a mesma função do aviso). A linha da consultora do
// "Abrir →" do Painel (#/desempenho/<id>) fica destacada.
async function ligarEsforco(caixa, ctx, unidade, painel, destaque) {
  if (!caixa) return;
  let r;
  try { r = await dados.desempenhoListas(unidade); }
  catch (e) {
    if (caixa.isConnected) caixa.innerHTML = `<h2>Esforço × resultado</h2><p class="dica">Não deu para comparar agora (${esc(e?.message || 'sem resposta do banco')}). Recarregue a página em alguns minutos.</p>`;
    return;
  }
  if (!caixa.isConnected) return;
  const contatos = Object.fromEntries((painel?.unidades || []).flatMap((u) => u.consultoras || []).map((c) => [c.id, c.contatos_30d]));
  caixa.innerHTML = cartaoEsforco(r, contatos, ctx, destaque);
  caixa.addEventListener('click', async (e) => {
    const nb = e.target.closest('[data-av]');
    if (nb) { e.preventDefault(); abrirAlunos(nb, ctx); return; }
    const v = e.target.closest('[data-ver-como]');
    if (v) { try { sessionStorage.setItem('central_ver_como', v.dataset.verComo); } catch { return; } history.replaceState(null, '', '#/meu-dia'); location.reload(); return; }
    await copiarRecado(e);
  });
  const linha = destaque && [...caixa.querySelectorAll('tr[data-perfil]')].find((tr) => tr.dataset.perfil === destaque);
  if (linha) linha.scrollIntoView({ block: 'center' });
}

function abrirAlunos(b, ctx) {
  const chave = b.dataset.av;
  const esperado = Number(b.textContent) || null;
  const tx = textosAviso(chave, ctx.nomeUnidade);
  abrirLista(tx.titulo, async () => {
    const ps = (await dados.atencaoPessoas(chave))?.pessoas || [];
    return { resumo: resumoContatos(ps.length, esperado, tx.um, tx.varios, { repete: false }), cab: cabAviso(chave), linhas: linhasAviso(chave, ps, ctx.nomeUnidade),
      daEvo: false, arquivo: `${nomeArquivo(tx.titulo)}.csv` };
  }, 'Buscando a lista…');
}

const ICONE = { alerta: '⚠️', aviso: '👀', ref: '⭐', neutro: '' };
function cartaoEsforco(r, contatos, ctx, destaque) {
  const ps = linhasPessoas(r, contatos), us = linhasUnidades(r), avisos = r?.avisos || [];
  const op = { ...agoraSP(), comFeito: false, celular: ehCelular() };
  const conclui = (v, extra = '') => `${v ? `${ICONE[v.tom] || ''} ${v.tom === 'neutro' ? esc(v.texto) : `<b>${esc(v.texto)}</b>`}` : '—'}${extra}`;
  const sub = (t) => (t ? `<span class="sub">${esc(t)}</span>` : '');
  return `<h2>Esforço × resultado <span class="selo cinza">alunos das listas · ${dataCurta(r?.inicio)} a ${dataCurta(r?.fim)}</span></h2>
    ${avisos.length ? `<ul class="lista-atencao">${avisos.map((a) => htmlItem(a, { ...op, rotaAtual: a.rota, feito: !!a.feito, nomeDe: ctx.nomeDe || (() => '') })).join('')}</ul>`
      : r?.pausados ? '' : '<p class="dica">Nenhuma consultora abaixo das colegas duas segundas seguidas. 🎉</p>'}
    ${r?.pausados ? `<p class="dica">⏸️ ${r.pausados === 1 ? '1 aviso pausado' : `${r.pausados} avisos pausados`}: a consultora está de férias ou recesso. Volta ao Painel quando ela voltar (a linha dela na tabela mostra até quando).</p>` : ''}
    <p class="dica" style="margin:12px 0">Cada consultora é comparada com as colegas <b>nas mesmas listas, na mesma unidade e na mesma semana</b> em que o aluno entrou
      (não é a conversão de vendas). Conta só o aluno com resultado registrado; folga, falta, atestado e recesso tiram o aluno da conta dela.
      Vira aviso no Painel quando fica abaixo duas segundas seguidas e a diferença não cabe no acaso.</p>
    ${ps.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Consultora</th><th>Contatos (30 dias)</th><th>Alunos das listas</th><th>Deram certo</th><th>Com as colegas seriam</th><th>O que o sistema conclui</th></tr></thead><tbody>
      ${ps.map((p) => `<tr data-perfil="${esc(p.perfil)}" class="${p.perfil === destaque ? 'eu' : ''}"><td class="nome">${esc(p.nome)}${sub(`${ctx.nomeUnidade(p.unidade)}${p.ativa ? '' : ' · inativa'}`)}${p.listas.map(sub).join('')}</td>
        <td>${p.contatos ?? '—'}</td><td>${numLista(p.n, { av: p.chave })}</td><td>${p.deram}${sub(p.taxas)}</td><td>${p.n ? p.seriam : '—'}</td>
        <td>${conclui(p.veredito, `${p.esperando ? sub(`${p.esperando} ainda sem resultado registrado`) : ''}${p.ausentes ? sub(`${p.ausentes} fora da conta (folga, falta, atestado ou recesso)`) : ''}`)}</td></tr>`).join('')}
      </tbody></table></div>` : vazio('Ainda não há alunos das listas com resultado nas últimas 8 semanas.')}
    ${us.length ? `<h3 style="margin-top:18px">A unidade contra ela mesma <span class="selo cinza">últimas 4 semanas × as 8 antes</span></h3>
      <p class="dica" style="margin-bottom:8px">Para a unidade sem colegas para comparar (uma consultora só, ou listas que ninguém mais recebe): as mesmas listas, comparadas com o ritmo das 8 semanas anteriores. Onde dá para comparar as consultoras, vale a tabela de cima: o antes × depois pega a época do ano.</p>
      <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Unidade</th><th>Alunos das listas</th><th>Deram certo</th><th>No ritmo de antes seriam</th><th>O que o sistema conclui</th></tr></thead><tbody>
      ${us.map((u) => `<tr><td class="nome">${esc(ctx.nomeUnidade(u.unidade))}</td><td>${numLista(u.n, { av: u.chave })}</td><td>${u.deram}</td><td>${u.n ? u.seriam : '—'}</td><td>${conclui(u.veredito)}</td></tr>`).join('')}
      </tbody></table></div>` : ''}`;
}
