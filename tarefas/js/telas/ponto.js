// Equipe → Ponto (11/12/2026, Kaique: "criar dentro da central de tarefas um local para as meninas baterem um ponto"; plano
// docs/superpowers/plans/2026-12-11-ponto-e-tempo-no-horario.md). O gestor vê, nesta ordem:
//   1. Para resolver: no máximo 5 itens (o resto em "ver mais"), cada um com problema, causa, o que fazer, quem e até quando, e o botão
//      que resolve (lançar a batida esquecida, "faltou mesmo", "já conversei", conferir a foto, dizer de quem é a batida sem dono);
//      os pedidos de correção da equipe (421) vêm no topo, um por pessoa e dia, com "Aprovar" e "Recusar";
//   2. Hoje: quem está trabalhando, no intervalo, já saiu, não chegou — cada número abre a lista de quem está nele;
//   3. Semana (418): quem passou ou vai passar do limite (42 h), quem ficou abaixo do horário e quem tem horário que não cabe —
//      cada número abre a lista; a semana passada e as de antes no seletor;
//   4. Atrasos do mês (420): a conclusão pronta, uma linha por pessoa (de quem perdeu mais tempo), os dias de cada uma e as
//      planilhas (relatório do mês e espelho de todos, para o DP);
//   5. Banco de horas (419): quem a empresa deve, quem deve, o que vence — cada número abre a lista, cada saldo abre os dias; lançar
//      (paguei, dei folga, descontei, ajuste), salário (só o administrador geral) e a planilha do mês para o contador;
//   6. Espelho do mês de cada pessoa (com correção e planilha).
//   Com a regra de prêmios ligada (484): "Prêmios do mês (professores)" — a conclusão, uma linha por professor (de quem perdeu mais),
//   os números abrem os dias com "Desconsiderar"; o turno sem batida entra no Para resolver ("Veio e esqueceu" ou "Decidir a falta").
//   Justificativa de falta (492): o documento que a pessoa mandou pelo link do WhatsApp, a falta que ficou sem aviso e as faltas
//   pausadas entram no Para resolver ("Ver o documento", "Decidir", "Anexar documento", "Mandar o link de novo", "Férias ou afastamento",
//   "Faltou"); no espelho, o dia com justificativa tem o botão da situação, que abre a decisão. As janelas ficam em _ponto-justificativa.js.
// Os números vêm do banco (413: ponto_resolver, ponto_hoje, ponto_espelho); regras puras em ponto-gestor-regras.js.
import * as dados from '../dados.js?v=20261225145809';
import { esc, modal, confirmar, toast, erro, vazio, carregando, plural } from '../ui.js?v=20261225145809';
import { numLista, mostrarLista, baixarCsv, nomeArquivo } from './_pessoas.js?v=20261225145809';
import {
  TIPOS, textoTipo, horas, gruposHoje, statusHoje, motivoHorario, semCodigo, acoesDoItem, quemResolve, impactoItem, linhasEspelho, csvEspelho,
  mesAtual, mesesParaEscolher, mesesComEscolhido, textoMesEscolha, respostaVariosDias, textoVariosDias, isoDeLocal, textoPrazo, mensagemDoItem, gruposSemana, semanasParaEscolher,
  gruposBanco, conclusaoBanco, numerosBanco, linhasDiasBanco, csvBanco, textoAcordo, horasComSinal, TIPOS_LANCAMENTO, minutosDoLancamento, emReais,
  conclusaoAtrasos, linhasAtrasos, linhasDiasAtraso, csvAtrasos, csvEspelhoTodos, textoConferido,
} from '../ponto-gestor-regras.js?v=20261225145809';
import { textoHorario } from '../horario-regras.js?v=20261225145809';
import { linhasPremios, linhasOcorrencias, textoOcorrencia, csvPremios, conclusaoPremios } from '../ponto-premios-regras.js?v=20261225145809';
import { abrirDecisao, verDocumentos, anexar, perguntarAfastamento } from './_ponto-justificativa.js?v=20261225145809';

const MAX = 5;
const hojeSP = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

export async function render(el, ctx, params = []) {
  el.innerHTML = carregando('Carregando o ponto…');
  const unidade = ctx.unidade || '';
  const [res, hoje, cfg, semana0] = await Promise.all([dados.pontoResolver(), dados.pontoHoje(unidade), dados.pontoConfig(),
    dados.pontoSemana(null, unidade).catch((e) => { console.error(e); return null; })]);
  const nomeUnidade = (u) => (u && ctx.nomeUnidade ? ctx.nomeUnidade(u) : '');
  const daUnidade = (x) => !unidade || x.unidade === unidade;
  const itens = [...(res.itens || []), ...(res.mais || [])].filter(daUnidade);
  const celulares = (cfg.celulares || []).filter(daUnidade);
  const pessoasCfg = (cfg.pessoas || []).filter(daUnidade);
  const comCodigo = pessoasCfg.filter((p) => p.tem_codigo);
  const faltaCodigo = semCodigo(pessoasCfg, unidade);
  const grupos = gruposHoje(hoje.pessoas || []);
  const pessoaSel = comCodigo.some((p) => p.id === params[0]) ? params[0] : comCodigo[0]?.id || '';
  const mesSel = /^\d{4}-\d{2}-01$/.test(params[1] || '') ? params[1] : mesAtual();

  // começo: sem celular ativado ou ninguém com código, a tela diz o que fazer (e não mostra "não chegou" para quem nem tem como bater)
  const comecar = !celulares.length || !comCodigo.length ? `<div class="cartao" style="margin-bottom:14px">
      <h2>Para começar o ponto</h2>
      <ol style="margin:0 0 12px 18px;line-height:1.8;font-size:14px">
        <li>${celulares.length ? '✓ Celular da recepção ativado.' : '<b>Ative o celular da recepção</b>: em Configurações → Horários e ponto, toque em "Ativar um celular" e digite o código no celular.'}</li>
        <li>${comCodigo.length ? `✓ ${plural(comCodigo.length, 'pessoa tem', 'pessoas têm')} código de ponto.` : '<b>Gere o código de ponto de cada pessoa</b> (4 números) na mesma tela e passe para ela.'}</li>
        <li>Deixe o celular na tomada, na recepção, com o endereço do ponto aberto.</li>
      </ol>
      <a class="btn" href="#/configuracoes/horarios">Abrir Horários e ponto</a></div>` : '';

  const item = (it, i) => {
    const prazo = textoPrazo(it.prazo);
    const meta = [`Quem: ${esc(quemResolve(it, nomeUnidade))}`, prazo ? `Até quando: ${esc(prazo)}` : '', impactoItem(it) ? `Impacto: ${esc(impactoItem(it))}` : '']
      .filter(Boolean).join(' · ');
    return `<li data-i="${i}"><b>${esc(it.problema)}</b><span>${esc(it.causa)}</span><span>O que fazer: ${esc(it.acao)}</span>
      <span class="meta-atencao">${meta}</span>
      <div class="linha-acoes" style="margin-top:8px">${acoesDoItem(it).map((a) => `<button class="btn sec peq" data-acao="${a.acao}">${esc(a.rotulo)}</button>`).join('')}</div></li>`;
  };
  const resolver = `<div class="cartao"><h2>Para resolver${itens.length ? ` <span class="selo laranja">${itens.length}</span>` : ''}</h2>
    ${itens.length ? `<ul class="lista-atencao" id="pt-itens">${itens.slice(0, MAX).map(item).join('')}</ul>
      ${itens.length > MAX ? `<details style="margin-top:8px"><summary class="dica" style="cursor:pointer">Ver mais (${itens.length - MAX})</summary>
        <ul class="lista-atencao" id="pt-mais">${itens.slice(MAX).map((it, j) => item(it, MAX + j)).join('')}</ul></details>` : ''}`
    : vazio(comCodigo.length ? 'Nada para resolver no ponto. ✓' : 'Quando a equipe começar a bater o ponto, o que precisar de você aparece aqui.')}</div>`;

  const hojeHtml = `<div class="cartao" style="margin-top:14px"><h2>Hoje</h2>
    ${(hoje.pessoas || []).length ? `<div class="numeros">${grupos.filter((g) => g.pessoas.length || ['trabalhando', 'nao_chegou'].includes(g.status))
      .map((g) => `<div class="numero ${g.cor}"><small>${esc(g.titulo)}</small><b>${numLista(g.pessoas.length, { hoje: g.status })}</b></div>`).join('')}</div>
      <div class="tabela-wrap" style="margin-top:14px"><table class="tabela"><thead><tr><th>Pessoa</th>${unidade ? '' : '<th>Unidade</th>'}<th>Horário</th><th>Batidas de hoje</th><th>Agora</th></tr></thead><tbody>
      ${(hoje.pessoas || []).map((p) => {
        const g = grupos.find((x) => x.status === statusHoje(p));   // 426: sem horário próprio ≠ folga
        return `<tr><td class="nome">${esc(p.nome)}</td>${unidade ? '' : `<td>${esc(nomeUnidade(p.unidade))}</td>`}<td>${esc(p.horario ? textoHorario(p.horario) : 'Sem horário próprio')}</td>
          <td>${(p.dia?.batidas || []).map((b) => `${esc(textoTipo(b.tipo))} ${esc(b.hora)}`).join(' · ') || '—'}</td>
          <td>${g ? `<span class="selo ${g.cor}">${esc(g.titulo)}</span>` : ''}</td></tr>`;
      }).join('')}</tbody></table></div>`
    : vazio('Ninguém com código de ponto ainda.')}
    ${faltaCodigo.length ? `<p class="dica" style="margin-top:10px">${numLista(faltaCodigo.length, { semcodigo: '1' })} ${faltaCodigo.length === 1 ? 'pessoa ainda não tem' : 'pessoas ainda não têm'} código de ponto:
      <a href="#/configuracoes/horarios">gerar em Horários e ponto</a>.</p>` : ''}</div>`;

  // ── semana (418): limite de horas, quem passou / vai passar / ficou abaixo ──
  let sem = semana0;
  const corpoSemana = (s) => {
    if (!(s?.pessoas || []).length) return vazio('Ninguém com código de ponto ainda.');
    const gs = gruposSemana(s.pessoas);
    return `<p class="dica" style="margin-bottom:8px">Limite: <b>${horas(s.limite_min)}</b> por semana (segunda a domingo). "Fecha com" = o que já fez mais o horário dos dias que faltam.</p>
      <div class="numeros">${gs.filter((g) => g.pessoas.length || ['passou', 'vai_passar'].includes(g.grupo))
        .map((g) => `<div class="numero ${g.cor}"><small>${esc(g.titulo)}</small><b>${numLista(g.pessoas.length, { semana: g.grupo })}</b></div>`).join('')}</div>
      <div class="tabela-wrap" style="margin-top:14px"><table class="tabela"><thead><tr><th>Pessoa</th>${unidade ? '' : '<th>Unidade</th>'}<th>Feitas</th><th>Do horário</th><th>Fecha com</th><th>Situação</th></tr></thead><tbody>
      ${gs.flatMap((g) => g.pessoas.map((p) => `<tr><td class="nome">${esc(p.nome)}</td>${unidade ? '' : `<td>${esc(nomeUnidade(p.unidade))}</td>`}
        <td>${p.semana ? esc(horas(p.semana.feitas_min)) : '—'}</td><td>${p.semana ? esc(horas(p.semana.previstas_min)) : '—'}</td>
        <td>${p.semana ? esc(horas(p.semana.projecao_min)) : '—'}</td>
        <td><span class="selo ${g.cor}" ${g.grupo === 'horario' ? `title="${esc(motivoHorario(p))}"` : ''}>${esc(p.situacao.texto)}</span></td></tr>`)).join('')}
      </tbody></table></div>`;
  };
  const semanaHtml = comCodigo.length && sem ? `<div class="cartao" style="margin-top:14px"><h2>Semana</h2>
    <div class="linha-acoes" style="margin-bottom:12px"><select class="ctrl" id="pt-semana" aria-label="Semana">${semanasParaEscolher()
      .map((s) => `<option value="${s.valor}">${esc(s.texto)}</option>`).join('')}</select></div>
    <div id="pt-semana-corpo">${corpoSemana(sem)}</div></div>` : '';

  // ── atrasos do mês (420): carrega depois do resto (um mês por pessoa, mais o mês passado) ──
  let atr = null;
  const atrDaUnidade = (r) => ({ ...r, pessoas: (r?.pessoas || []).filter(daUnidade) });
  const corpoAtrasos = (r0) => {
    const r = atrDaUnidade(r0);
    if (!r.pessoas.length) return vazio('Ninguém bateu ponto neste mês.');
    const dias = (id, txt) => `<button class="num-lista" data-atrdias="${id}" title="Ver os dias">${esc(String(txt))}</button>`;
    return `<p style="margin-bottom:6px"><b>${esc(conclusaoAtrasos(r))}</b></p>
      <p class="dica" style="margin-bottom:10px">Atraso conta quando a entrada passa de ${Number(r.tolerancia?.por_batida ?? 5)} min do horário. Toque no número para ver os dias.</p>
      <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Pessoa</th>${unidade ? '' : '<th>Unidade</th>'}<th>Atrasos</th><th>Média por atraso</th>
        <th>Média por dia trabalhado</th><th>Total no mês</th><th>Maior atraso</th><th>Mês passado</th><th>Saiu antes</th><th>Voltou tarde do intervalo</th><th>Saldo do mês</th></tr></thead><tbody>
      ${linhasAtrasos(r).map((l) => `<tr><td class="nome">${esc(l.nome)}</td>${unidade ? '' : `<td>${esc(nomeUnidade(l.unidade))}</td>`}
        <td>${l.atrasos ? dias(l.id, l.atrasos) : '0'}</td><td>${esc(l.media)}</td><td>${esc(l.mediaDia)}</td><td>${esc(l.total)}</td><td>${esc(l.maior)}</td>
        <td class="dica">${esc(l.anterior)}</td><td>${l.saidas !== '—' ? dias(l.id, l.saidas) : '—'}</td>
        <td>${l.intervalo !== '—' ? dias(l.id, l.intervalo) : '—'}</td><td>${esc(l.saldo)}</td></tr>`).join('')}
      </tbody></table></div>`;
  };
  const atrasosHtml = comCodigo.length ? `<div class="cartao" style="margin-top:14px"><h2>Atrasos do mês</h2>
    <div class="linha-acoes" style="margin-bottom:12px"><select class="ctrl" id="pt-atr-mes" aria-label="Mês">${mesesParaEscolher()
      .map((m) => `<option value="${m.valor}">${esc(m.texto)}</option>`).join('')}</select>
      <button class="btn sec peq" id="pt-atr-csv">Baixar relatório do mês</button>
      <button class="btn sec peq" id="pt-atr-todos">Baixar espelho de todos</button></div>
    <div id="pt-atr-corpo">${carregando('Somando os atrasos…', 'medio')}</div></div>` : '';
  async function carregarAtrasos(mes) {
    const box = el.querySelector('#pt-atr-corpo');
    if (!box) return;
    box.innerHTML = carregando('Somando os atrasos…', 'medio');
    try { atr = await dados.pontoAtrasos(mes, unidade); box.innerHTML = corpoAtrasos(atr); } catch (err) { box.innerHTML = vazio('Não consegui somar os atrasos.'); console.error(err); }
  }
  // r: o mês já carregado no cartão ou o do item ("Ver os atrasos" de outro mês não troca o mês do cartão)
  function abrirDiasAtraso(pessoaId, r = atr) {
    const p = (r?.pessoas || []).find((x) => x.id === pessoaId);
    if (!p) return toast('Sem atrasos desta pessoa no mês.');
    const [a, m] = String(r.mes).split('-');
    return mostrarLista(`Atrasos — ${p.nome}, ${m}/${a}`, {
      resumo: `${[p.atrasos ? plural(p.atrasos, 'atraso', 'atrasos') : '', p.saidas_antes ? plural(p.saidas_antes, 'saída antes', 'saídas antes') : '',
        p.intervalos_longos ? plural(p.intervalos_longos, 'volta tarde do intervalo', 'voltas tarde do intervalo') : ''].filter(Boolean).join(', ') || 'Nada'} no mês.`,
      daEvo: false, cab: ['Dia', 'O que foi', 'Como foi', 'Minutos'], linhas: linhasDiasAtraso(p), arquivo: `atrasos-${nomeArquivo(p.nome)}-${r.mes}.csv`,
      vazio: 'Nenhum atraso, saída antes ou intervalo a mais neste mês.' });
  }

  // ── prêmios dos professores (484): só com a regra ligada; carrega depois do resto ──
  let prem = null;
  const premLigado = !!cfg.premios?.ligado;
  const premDaUnidade = (r) => ({ ...r, pessoas: (r?.pessoas || []).filter(daUnidade) });
  const TIPO_PREM = { atraso: ['Atrasos', 'atraso', 'atrasos', 'atrasos'], esquecimento: ['Esquecimentos', 'esquecimento', 'esquecimentos', 'esquecimentos'],
    falta: ['Faltas', 'falta', 'faltas', 'faltas'] };
  const dataBR = (iso) => String(iso || '').split('-').reverse().join('/');
  const corpoPremios = (r0) => {
    const r = premDaUnidade(r0);
    const fora = linhasPremios(r.pessoas).filter((l) => l.falta);
    if (r.desde && String(r.mes).slice(0, 7) < String(r.desde).slice(0, 7)) {
      return `<p style="margin-bottom:6px"><b>A regra começa em ${esc(dataBR(r.desde))}.</b></p>
        <p class="dica">${fora.length ? `Antes disso, ${numLista(fora.length, { premfora: '1' })} ${fora.length === 1 ? 'professor precisa' : 'professores precisam'}
          de código do ponto ou de horário próprio (com os dois turnos, se for o caso): <a href="#/configuracoes/horarios">cadastrar em Horários e ponto</a>.`
          : 'Todos os professores já têm código do ponto e horário próprio.'}</p>`;
    }
    if (!r.pessoas.length) return vazio('Nenhum professor com acesso à Central nesta unidade.');
    const num = (l, tipo) => (l[TIPO_PREM[tipo][3]]
      ? `<button class="num-lista" data-prem="${esc(l.id)}" data-premtipo="${tipo}" title="Ver os dias">${l[TIPO_PREM[tipo][3]]}</button>` : '0');
    return `<p style="margin-bottom:6px"><b>${esc(conclusaoPremios(r))}</b></p>
      <p class="dica" style="margin-bottom:10px">Regulamento de prêmios${r.desde ? ` (vale desde ${esc(dataBR(r.desde))})` : ''}: atraso = entrada 1 min depois do início
        do turno. Perde o Prêmio de Assiduidade e Pontualidade com 1 falta, o 2º atraso ou o 2º esquecimento; com 3 atrasos ou 3 esquecimentos, perde todos
        os prêmios do mês. Toque no número para ver os dias e desconsiderar.</p>
      <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Professor</th>${unidade ? '' : '<th>Unidade</th>'}<th>Atrasos</th><th>Esquecimentos</th><th>Faltas</th><th>Situação</th></tr></thead><tbody>
      ${linhasPremios(r.pessoas).map((l) => `<tr><td class="nome">${esc(l.nome)}</td>${unidade ? '' : `<td>${esc(nomeUnidade(l.unidade))}</td>`}
        <td>${num(l, 'atraso')}</td><td>${num(l, 'esquecimento')}</td><td>${num(l, 'falta')}</td><td><span class="selo ${l.cor}">${esc(l.situacao)}</span></td></tr>`).join('')}
      </tbody></table></div>`;
  };
  const premiosHtml = premLigado ? `<div class="cartao" style="margin-top:14px"><h2>Prêmios do mês (professores)</h2>
    <div class="linha-acoes" style="margin-bottom:12px"><select class="ctrl" id="pt-prem-mes" aria-label="Mês">${mesesParaEscolher()
      .map((m) => `<option value="${m.valor}">${esc(m.texto)}</option>`).join('')}</select>
      <button class="btn sec peq" id="pt-prem-csv">Baixar a planilha dos prêmios</button></div>
    <div id="pt-prem-corpo">${carregando('Somando os prêmios…', 'medio')}</div></div>` : '';
  async function carregarPremios(mes) {
    const box = el.querySelector('#pt-prem-corpo');
    if (!box) return;
    box.innerHTML = carregando('Somando os prêmios…', 'medio');
    try { prem = await dados.pontoPremios(mes, unidade); box.innerHTML = corpoPremios(prem); } catch (err) { box.innerHTML = vazio('Não consegui somar os prêmios.'); console.error(err); }
  }
  // os dias de um número (N linhas para N), cada um com "Desconsiderar"; a janela fecha e abre a do motivo
  async function abrirPremio(pessoaId, tipo) {
    const p = (prem?.pessoas || []).find((x) => x.id === pessoaId);
    if (!p || !TIPO_PREM[tipo]) return;
    const [titulo, um, varios] = TIPO_PREM[tipo];
    const os = (p.ocorrencias || []).filter((o) => o.tipo === tipo && o.situacao === 'valendo');
    const desc = (p.ocorrencias || []).filter((o) => o.tipo === tipo && o.situacao === 'desconsiderada').length;
    const linhas = linhasOcorrencias(os);
    const [a, m] = String(prem.mes).split('-');
    let escolhido = null;
    const aberto = modal(`${titulo} — ${p.nome}, ${m}/${a}`, `<p class="dica" style="margin-bottom:8px">${esc(plural(os.length, um, varios))} no mês${desc
      ? ` (mais ${desc} desconsiderad${tipo === 'falta' ? 'a' : 'o'}${desc > 1 ? 's' : ''})` : ''}. "Desconsiderar" tira do mês e avisa ${esc(String(p.nome).split(' ')[0])} no WhatsApp, com o motivo.</p>
      <div class="tabela-wrap" style="max-height:60vh;overflow:auto"><table class="tabela"><thead><tr><th>Dia</th><th>O que foi</th><th></th></tr></thead><tbody>
      ${os.map((o, i) => `<tr><td>${esc(linhas[i][0])}</td><td>${esc(linhas[i][1])}</td><td><button class="btn sec peq" data-pdesc="${esc(o.id)}">Desconsiderar</button></td></tr>`).join('')}
      </tbody></table></div>`, { acoes: [{ rotulo: 'Baixar planilha (CSV)', classe: 'sec', valor: 'csv' }, { rotulo: 'Fechar', valor: null }] });
    const fundo = [...document.querySelectorAll('.modal-fundo')].pop();   // o modal entra na página na hora (antes do await)
    fundo?.addEventListener('click', (e) => {
      const bt = e.target.closest('[data-pdesc]');
      if (!bt) return;
      escolhido = os.find((o) => o.id === bt.dataset.pdesc) || null;
      fundo.querySelector('.modal-acoes [data-i="1"]')?.click();
    });
    const v = await aberto;
    if (v === 'csv') return baixarCsv([['Dia', 'O que foi', 'Situação'], ...linhas], `${nomeArquivo(titulo)}-${nomeArquivo(p.nome)}-${String(prem.mes).slice(0, 7)}.csv`);
    if (escolhido) return desconsiderar(p, escolhido);
  }
  async function desconsiderar(p, o) {
    const nome = String(p.nome).split(' ')[0];
    const r = await modal(`Desconsiderar — ${p.nome}, ${ddmm(o.dia)}`, `<p>${esc(textoOcorrencia(o))}.</p>
      <p class="dica">Sai da conta do mês e ${esc(nome)} recebe a mensagem no WhatsApp com o motivo. Use para atestado entregue depois, erro do celular da recepção
        ou o que foi combinado.</p>
      <label class="campo">Motivo<input class="ctrl" id="pd-motivo" maxlength="150" placeholder="Ex.: atestado entregue; celular da recepção sem internet"></label>`,
    { ler: true, acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Desconsiderar', valor: 'ok' }] });
    if (r?.valor !== 'ok') return;
    const motivo = String(r.campos['pd-motivo'] || '').trim();
    if (motivo.length < 3) { toast('Escreva o motivo (ele vai na mensagem).', 'erro'); return; }
    await dados.pontoPremioDesconsiderar(o.id, motivo);
    toast(`Desconsiderado. ${nome} recebe o aviso no WhatsApp.`);
    carregarPremios(el.querySelector('#pt-prem-mes')?.value || null);
  }
  // Para resolver: turno sem batida → esquecimento, falta ou abonado (a resposta apura o dia e avisa a pessoa na hora)
  async function responderTurno(it, resp) {
    const nome = String(it.pessoa).split(' ')[0];
    let motivo = null;
    if (resp === 'abonado') {
      const r = await modal(`Abonado — ${it.pessoa}, ${ddmm(it.dia)}`, `<p class="dica">Atestado ou falta prevista em lei: o turno não conta como falta nem como esquecimento.</p>
        <label class="campo">Motivo<input class="ctrl" id="pa-motivo" maxlength="150" placeholder="Ex.: atestado médico"></label>`,
      { ler: true, acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Abonar', valor: 'ok' }] });
      if (r?.valor !== 'ok') return false;
      motivo = String(r.campos['pa-motivo'] || '').trim();
      if (motivo.length < 3) { toast('Diga o motivo (ex.: atestado médico).', 'erro'); return false; }
    } else {
      const faltou = resp === 'faltou';
      if (!(await confirmar(faltou ? `${nome} faltou no turno?` : `${nome} veio e esqueceu de bater?`,
        `${faltou ? 'Conta como falta: perde o Prêmio de Assiduidade e Pontualidade do mês.' : 'Conta como esquecimento de bater o ponto.'} ${nome} recebe a mensagem no WhatsApp.`,
        faltou ? 'Faltou' : 'Veio e esqueceu'))) return false;
    }
    await dados.pontoPremioResponder(it.pessoa_id, it.dia, it.turno, resp, motivo);
    toast(resp === 'abonado' ? 'Abonado: o turno não conta no mês.' : `Pronto: ${nome} recebe a mensagem no WhatsApp.`);
    return true;
  }

  // ── banco de horas (419): carrega depois do resto (a conta é dia a dia, até 13 meses por pessoa) ──
  let bco = null;
  const ddmm = (iso) => `${String(iso).slice(8, 10)}/${String(iso).slice(5, 7)}`;
  const pessoasBanco = () => (bco?.pessoas || []).filter(daUnidade);
  const hz = (m) => (m ? horas(m) : '—');
  const deveTxt = (n, nome) => [n.empresaDeve ? `a empresa deve ${horas(n.empresaDeve)}` : '', n.elaDeve ? `${String(nome).split(' ')[0]} deve ${horas(n.elaDeve)}` : '']
    .filter(Boolean).join('; ') || 'banco zerado';
  const corpoBanco = (r) => {
    const ps = pessoasBanco();
    if (!ps.length) return vazio('Ninguém com código de ponto ainda.');
    const semAcordo = ['nenhum', 'repor'].includes(r.acordo);   // sem prazo de vencimento (425: o padrão também)
    const mesPassado = mesesParaEscolher()[1]?.valor;
    return `<p style="margin-bottom:6px"><b>${esc(conclusaoBanco(ps))}</b></p>
      <p class="dica" style="margin-bottom:10px">${esc(textoAcordo(r.acordo))}. Conta até ontem. <a href="#/configuracoes/horarios">Trocar o acordo</a></p>
      <div class="numeros">${gruposBanco(ps).filter((g) => g.pessoas.length || ['empresa', 'ela'].includes(g.grupo))
        .map((g) => `<div class="numero ${g.cor}"><small>${esc(g.titulo)}</small><b>${numLista(g.pessoas.length, { banco: g.grupo })}</b></div>`).join('')}</div>
      <div class="tabela-wrap" style="margin-top:14px"><table class="tabela"><thead><tr><th>Pessoa</th>${unidade ? '' : '<th>Unidade</th>'}<th>A empresa deve</th><th>Deve à empresa</th>
        <th>Para pagar já</th>${semAcordo ? '' : '<th>Vence logo</th>'}<th>A conferir</th>${r.pode_salario ? '<th>Valor da hora</th>' : ''}<th></th></tr></thead><tbody>
      ${ps.map((p) => {
        const n = numerosBanco(p.banco);
        const valor = p.valor_hora && n.empresaDeve ? ` <span class="dica">≈ ${esc(emReais(n.empresaDeve / 60 * p.valor_hora * 1.5))}</span>` : '';
        return `<tr><td class="nome">${esc(p.nome)}</td>${unidade ? '' : `<td>${esc(nomeUnidade(p.unidade))}</td>`}
          <td>${n.empresaDeve ? `<button class="num-lista" data-bdias="${p.id}" title="Ver os dias">${esc(horas(n.empresaDeve))}</button>${valor}` : '—'}</td>
          <td>${n.elaDeve ? `<button class="num-lista" data-bdias="${p.id}" title="Ver os dias">${esc(horas(n.elaDeve))}</button>` : '—'}</td>
          <td>${n.pagarAgora ? esc(horas(n.pagarAgora)) : '—'}</td>${semAcordo ? '' : `<td>${n.vence ? `${esc(horas(n.vence.min))} em ${ddmm(n.vence.ate)}` : '—'}</td>`}
          <td>${n.horario ? 'Ajustar o horário' : n.conferir ? esc(plural(n.conferir, 'dia', 'dias')) : '—'}</td>
          ${r.pode_salario ? `<td>${p.valor_hora ? esc(emReais(p.valor_hora)) : '—'} <button class="btn sec peq" data-bsal="${p.id}">Salário</button></td>` : ''}
          <td><button class="btn sec peq" data-blancar="${p.id}">Lançar</button></td></tr>`;
      }).join('')}</tbody></table></div>
      ${ps.some((p) => numerosBanco(p.banco).conferir) ? '<p class="dica" style="margin-top:8px">"A conferir": dia sem ponto ou que ficou aberto, ainda sem resposta no "Para resolver". Só entra na conta depois.</p>' : ''}
      ${ps.some((p) => numerosBanco(p.banco).horario) ? '<p class="dica" style="margin-top:8px">"Ajustar o horário": a pessoa ainda não tem horário próprio, ou o dela passa do limite da semana. O banco começa a contar quando o horário for cadastrado ou ajustado em Configurações → Horários e ponto.</p>' : ''}
      <div class="linha-acoes" style="margin-top:12px"><select class="ctrl" id="pt-banco-mes" aria-label="Mês da planilha">${mesesParaEscolher()
        .map((m) => `<option value="${m.valor}" ${m.valor === mesPassado ? 'selected' : ''}>${esc(m.texto)}</option>`).join('')}</select>
        <button class="btn sec peq" id="pt-banco-csv">Baixar banco de horas (CSV)</button></div>`;
  };
  const bancoHtml = comCodigo.length ? `<div class="cartao" style="margin-top:14px"><h2>Banco de horas</h2>
    <div id="pt-banco-corpo">${carregando('Somando o banco de horas…', 'medio')}</div></div>` : '';
  async function carregarBanco() {
    const box = el.querySelector('#pt-banco-corpo');
    if (!box) return;
    try { bco = await dados.pontoBanco(unidade); box.innerHTML = corpoBanco(bco); } catch (err) { box.innerHTML = vazio('Não consegui somar o banco de horas.'); console.error(err); }
  }

  const espelhoHtml = comCodigo.length ? `<div class="cartao" style="margin-top:14px"><h2>Espelho do mês</h2>
    <div class="linha-acoes" style="margin-bottom:12px">
      <select class="ctrl" id="pt-pessoa" aria-label="Pessoa">${comCodigo.map((p) => `<option value="${p.id}" ${p.id === pessoaSel ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select>
      <select class="ctrl" id="pt-mes" aria-label="Mês">${mesesComEscolhido(mesSel).map((m) => `<option value="${m.valor}" ${m.valor === mesSel ? 'selected' : ''}>${esc(m.texto)}</option>`).join('')}</select>
      <button class="btn sec peq" id="pt-csv">Baixar planilha (CSV)</button>
    </div><div id="pt-espelho">${carregando('Montando o espelho…', 'medio')}</div></div>` : '';

  el.innerHTML = `<div class="pt-tela">${comecar}${resolver}${hojeHtml}${semanaHtml}${atrasosHtml}${premiosHtml}${bancoHtml}${espelhoHtml}</div>`;
  const tela = el.querySelector('.pt-tela');
  const recarregar = () => render(el, ctx, [el.querySelector('#pt-pessoa')?.value || pessoaSel, el.querySelector('#pt-mes')?.value || mesSel]);
  const jctx = { dados, modal, confirmar, toast, carregando, erro, eu: ctx.perfil?.id };   // janelas da justificativa de falta (492)

  // ── espelho ──
  let esp = null;
  async function desenharEspelho() {
    const box = el.querySelector('#pt-espelho');
    if (!box) return;
    const pessoa = el.querySelector('#pt-pessoa').value, mes = el.querySelector('#pt-mes').value;
    box.innerHTML = carregando('Montando o espelho…', 'medio');
    let justs = [];
    try {
      [esp, justs] = await Promise.all([dados.pontoEspelho(pessoa, mes), dados.pontoJustificativasPessoa(pessoa, mes).catch((e) => { console.error(e); return []; })]);
    } catch (e) { box.innerHTML = vazio('Não consegui montar o espelho.'); erro(e); return; }
    if (!esp) { box.innerHTML = vazio('Não há espelho desta pessoa neste mês.'); return; }
    const t = esp.totais || {};
    // 492: o dia com justificativa de falta mostra a situação dela (abre a decisão)
    const justDia = {};
    for (const j of justs || []) for (const d of j.dias || []) justDia[d] = j;
    const btJust = (dia) => (justDia[dia] ? ` <button class="num-lista" data-just="${esc(justDia[dia].id)}" title="Ver a justificativa">${esc(justDia[dia].situacao_txt || 'Justificativa')}</button>` : '');
    const linhas = linhasEspelho(esp);
    const porDia = Object.fromEntries((esp.dias || []).map((d) => [d.dia, d]));
    const hojeD = hojeSP();
    const bat = (d, tipo) => (d.batidas || []).filter((b) => b.tipo === tipo)
      .map((b) => `<button class="num-lista" data-reg="${b.id}" data-dia="${d.dia}" title="Ver e corrigir">${esc(b.hora)}${b.corrigido ? '*' : ''}${b.sem_internet ? ' 📶' : ''}${b.sem_rosto ? ' 👤' : ''}</button>`).join(' / ');
    box.innerHTML = `<p class="dica" style="margin-bottom:8px">${esc(esp.pessoa?.horario ? `Horário: ${textoHorario(esp.pessoa.horario)}.` : esp.pessoa ? 'Sem horário próprio: o ponto não conta atraso, falta nem banco de horas até o horário dela ser cadastrado em Configurações → Horários e ponto.' : '')}
        Trabalhado no mês: <b>${horas(t.trabalhado_min)}</b> de ${horas(t.previsto_min)} previstas${t.sem_ponto ? ` · ${plural(t.sem_ponto, 'dia sem ponto', 'dias sem ponto')}` : ''}${t.faltas ? ` · ${plural(t.faltas, 'falta', 'faltas')}` : ''}${t.abonados ? ` · ${plural(t.abonados, 'falta abonada', 'faltas abonadas')}` : ''}${t.incompletos ? ` · ${plural(t.incompletos, 'dia aberto', 'dias abertos')}` : ''}${t.atrasos ? ` · ${plural(t.atrasos, 'atraso', 'atrasos')} (${t.atraso_min} min)` : ''}${t.intervalos_longos ? ` · ${plural(t.intervalos_longos, 'intervalo longo', 'intervalos longos')} (${t.intervalo_excesso_min} min a mais)` : ''}.
        Toque numa hora para ver a foto ou corrigir. * corrigido · 📶 sem internet · 👤 foto sem rosto.</p>
      ${esp.conferido ? `<p style="margin-bottom:8px"><b>${esc(textoConferido(esp.conferido, esp.pessoa?.nome))}.</b>${esp.conferido.em ? '' : ' <span class="dica">A pessoa confere o mês no Meu ponto, do dia 1 em diante.</span>'}</p>` : ''}
      ${linhas.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Dia</th><th>Entrada</th><th>Intervalo</th><th>Volta</th><th>Saída</th><th>Trabalhado</th><th>Situação</th><th></th></tr></thead><tbody>
      ${linhas.map((l) => { const d = porDia[l.dia]; return `<tr><td>${esc(l.data)} <span class="dica">${esc(l.semana)}</span></td>
        <td>${bat(d, 'entrada')}</td><td>${bat(d, 'saida_intervalo')}</td><td>${bat(d, 'volta_intervalo')}</td><td>${bat(d, 'saida')}</td>
        <td>${esc(l.trabalhado)}${l.previsto ? ` <span class="dica">de ${esc(l.previsto)}</span>` : ''}</td><td>${esc(l.situacao)}${btJust(l.dia)}</td>
        <td>${l.dia <= hojeD ? `<button class="btn sec peq" data-lancar="${l.dia}">+ Lançar</button>` : ''}</td></tr>`; }).join('')}
      </tbody></table></div>` : vazio('Nenhum dia de trabalho neste mês ainda.')}`;
  }

  // ── janelas ──
  const opcoesTipo = (sel) => Object.entries(TIPOS).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(v)}</option>`).join('');
  async function lancar(pessoa, nome, dia, tipoSugerido) {
    const r = await modal(`Lançar batida — ${nome}, ${dia.slice(8, 10)}/${dia.slice(5, 7)}`, `
      <p class="dica">Para a batida que ela esqueceu. Fica marcada como corrigida, com o seu nome e o motivo.</p>
      <div class="linha-acoes" style="margin:10px 0">
        <label class="campo">Batida<select id="c-tipo">${opcoesTipo(tipoSugerido)}</select></label>
        <label class="campo">Hora<input id="c-hora" type="time" required></label></div>
      <label class="campo">Motivo<input id="c-motivo" maxlength="200" placeholder="Ex.: esqueceu de bater a saída; confirmou que saiu às 16h"></label>`,
    { ler: true, acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Lançar', valor: 'ok' }] });
    if (r?.valor !== 'ok') return false;
    if (!/^\d{2}:\d{2}$/.test(r.campos['c-hora'] || '')) { toast('Escolha a hora.', 'erro'); return false; }
    await dados.pontoCorrigir({ pessoa, tipo: r.campos['c-tipo'], hora: isoDeLocal(dia, r.campos['c-hora']), motivo: r.campos['c-motivo'] });
    toast('Batida lançada.');
    return true;
  }

  // banco de horas: o lançamento já vem preenchido pelo item (o gestor confere e confirma). A data é a do toque: o mês fechado
  // fica com o total dele (a planilha do contador não muda depois do pagamento). 423: só o ajuste aceita outra data.
  async function lancarBanco(pessoaId, pre = {}) {
    const p = (bco?.pessoas || []).find((x) => x.id === pessoaId);
    const nome = p?.nome || pre.nome || '';
    const semAcordo = ['nenhum', 'repor'].includes(bco?.acordo || 'repor');   // 425: no padrão a hora a mais é paga (folga não compensa)
    const tipos = Object.entries(TIPOS_LANCAMENTO).filter(([k]) => k !== 'folga' || !semAcordo);
    const n = p ? numerosBanco(p.banco) : null;
    const min = Math.max(0, Math.round(Number(pre.minutos) || 0));
    const r = await modal(`Banco de horas — ${nome}`, `
      ${n ? `<p class="dica">Hoje: ${esc(deveTxt(n, nome))}. Fica marcado com o seu nome e o motivo.</p>` : ''}
      <div class="linha-acoes" style="margin:10px 0;align-items:flex-end">
        <label class="campo">O que foi<select class="ctrl" id="b-tipo">${tipos.map(([k, v]) => `<option value="${k}" ${k === (pre.tipo || 'pago') ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
        <label class="campo">Horas<input class="ctrl" id="b-h" type="number" min="0" max="100" value="${Math.floor(min / 60)}" style="width:80px"></label>
        <label class="campo">Minutos<input class="ctrl" id="b-m" type="number" min="0" max="59" value="${min % 60}" style="width:80px"></label>
        <label class="campo">Dia (só no ajuste)<input class="ctrl" id="b-dia" type="date" max="${hojeSP()}" value="${hojeSP()}"></label></div>
      <label class="campo">Só no ajuste<select class="ctrl" id="b-lado"><option value="favor">A favor dela (horas a mais)</option><option value="contra">Contra ela (horas a menos)</option></select></label>
      <label class="campo">Motivo<input class="ctrl" id="b-motivo" maxlength="200" value="${esc(pre.motivo || '')}" placeholder="Ex.: hora extra paga na folha de novembro"></label>
      ${semAcordo ? '<p class="dica" style="margin-top:8px">Neste acordo a hora a mais é paga no mês, então folga não compensa hora extra: por isso não aparece "Dei folga".</p>' : ''}`,
    { ler: true, acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Lançar', valor: 'ok' }] });
    if (r?.valor !== 'ok') return false;
    const c = r.campos;
    const minutos = minutosDoLancamento(c['b-tipo'], c['b-h'], c['b-m'], c['b-lado']);
    if (!minutos) { toast('Diga quantas horas.', 'erro'); return false; }
    if (String(c['b-motivo'] || '').trim().length < 3) { toast('Diga o motivo.', 'erro'); return false; }
    await dados.pontoBancoLancar(pessoaId, c['b-tipo'] === 'ajuste' ? (c['b-dia'] || hojeSP()) : hojeSP(), minutos, c['b-tipo'], String(c['b-motivo']).trim());
    toast('Lançado no banco de horas.');
    return true;
  }

  async function salario(pessoaId) {
    const p = (bco?.pessoas || []).find((x) => x.id === pessoaId);
    if (!p) return false;
    const r = await modal(`Salário — ${p.nome}`, `<p class="dica">Opcional. Só o administrador geral vê. Serve para mostrar quanto vale a hora extra
      (salário ÷ 5 ÷ horas da semana, +50%). Deixe em branco para apagar.</p>
      <label class="campo">Salário (R$)<input class="ctrl" id="b-sal" type="number" min="0" step="0.01" value="${p.salario ?? ''}" style="width:160px"></label>`,
    { ler: true, acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Salvar', valor: 'ok' }] });
    if (r?.valor !== 'ok') return false;
    const v = Number(String(r.campos['b-sal'] || '').replace(',', '.')) || 0;
    if (v && (v < 100 || v > 100000)) { toast('Salário inválido.', 'erro'); return false; }
    await dados.pontoSalarioSalvar(pessoaId, v || null);
    toast(v ? 'Salário salvo.' : 'Salário apagado.');
    return true;
  }

  // falta abonada (atestado, declaração): não conta como falta nem no banco; o motivo fica guardado
  // pedido de correção (421): o item junta os pedidos da pessoa no dia; com mais de um, o gestor marca quais aprova ou recusa.
  // Aprovar: a batida é corrigida com o nome dele e a original fica guardada (comentário opcional). Recusar: o porquê é obrigatório.
  async function decidirPedidos(it, aprovar) {
    const ps = it.pedidos || [];
    if (!ps.length) return false;
    const um = (p) => `${esc(p.txt)} <span class="dica">(${esc(p.motivo)}: "${esc(p.texto)}")</span>`;
    const r = await modal(`${aprovar ? 'Aprovar' : 'Recusar'} — ${it.pessoa}, ${String(it.dia).slice(8, 10)}/${String(it.dia).slice(5, 7)}`, `
      ${ps.length > 1 ? ps.map((p) => `<label style="display:flex;gap:8px;align-items:flex-start;margin:6px 0"><input type="checkbox" id="pp-${Number(p.id)}" checked><span>${um(p)}</span></label>`).join('')
        : `<p>${um(ps[0])}</p>`}
      <p class="dica" style="margin:8px 0">${aprovar ? 'A batida é corrigida com o seu nome; a original fica guardada.' : 'Ela vê o porquê no Meu ponto.'}</p>
      <label class="campo">${aprovar ? 'Comentário (opcional)' : 'Por que recusou (ela lê)'}<textarea id="pp-texto" rows="3" maxlength="300"></textarea></label>`,
    { ler: true, acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: aprovar ? 'Aprovar' : 'Recusar', valor: 'ok' }] });
    if (r?.valor !== 'ok') return false;
    const ids = ps.length > 1 ? ps.filter((p) => r.campos[`pp-${Number(p.id)}`]).map((p) => p.id) : [ps[0].id];
    if (!ids.length) { toast('Marque ao menos um pedido.', 'erro'); return false; }
    const texto = String(r.campos['pp-texto'] || '').trim();
    if (!aprovar && texto.length < 3) { toast('Escreva o porquê da recusa (ela vê no Meu ponto).', 'erro'); return false; }
    let feitos = 0;
    try { for (const id of ids) { await dados.pontoPedidoDecidir(id, aprovar, texto || null); feitos += 1; } } catch (e) { erro(e); return feitos > 0; }
    toast(aprovar ? `${plural(ids.length, 'correção aprovada', 'correções aprovadas')}. A original fica guardada.`
      : `${plural(ids.length, 'pedido recusado', 'pedidos recusados')}. Ela vê o porquê no Meu ponto.`);
    return true;
  }

  async function abonar(it) {
    const r = await modal(`Falta abonada — ${it.pessoa}, ${ddmm(it.dia)}`, `<p class="dica">Use quando ela trouxe atestado ou outra justificativa aceita.
      O dia não conta como falta nem desconta do banco de horas.</p>
      <label class="campo">Motivo<input class="ctrl" id="b-abono" maxlength="150" placeholder="Ex.: atestado médico"></label>`,
    { ler: true, acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Abonar', valor: 'ok' }] });
    if (r?.valor !== 'ok') return false;
    const motivo = String(r.campos['b-abono'] || '').trim();
    if (motivo.length < 3) { toast('Diga o motivo (ex.: atestado médico).', 'erro'); return false; }
    await dados.pontoDiaVisto(it.pessoa_id, it.dia, 'sem_ponto', 'abonado: ' + motivo);
    toast('Falta abonada.');
    return true;
  }

  // 429: vários dias sem ponto de uma vez (atestado longo, férias): prévia dos dias, confirmação e só então grava
  async function variosDias(it) {
    const ontem = new Date(Date.parse(`${hojeSP()}T12:00:00Z`) - 864e5).toISOString().slice(0, 10);   // o servidor só aceita até ontem
    const r = await modal(`Vários dias de uma vez — ${it.pessoa}`, `<p class="dica">Para atestado de vários dias, férias ou faltas seguidas.
      Só entram os dias sem ponto e ainda sem resposta; antes de gravar, você vê a lista.</p>
      <div class="linha-acoes"><label class="campo">Do dia<input class="ctrl" id="v-de" type="date" value="${esc(String(it.dia).slice(0, 10))}" max="${ontem}" required></label>
        <label class="campo">Até o dia<input class="ctrl" id="v-ate" type="date" value="${ontem}" max="${ontem}" required></label></div>
      <label class="campo">Resposta<select class="ctrl" id="v-tipo"><option value="abonado">Falta abonada (atestado, férias…)</option><option value="faltou">Faltou mesmo</option></select></label>
      <label class="campo">Motivo (na falta abonada)<input class="ctrl" id="v-motivo" maxlength="150" placeholder="Ex.: atestado médico, férias"></label>`,
    { ler: true, acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Ver os dias', valor: 'ok' }] });
    if (r?.valor !== 'ok') return false;
    const de = r.campos['v-de'], ate = r.campos['v-ate'];
    const nota = respostaVariosDias(r.campos['v-tipo'], r.campos['v-motivo']);
    if (!de || !ate) { toast('Escolha o período.', 'erro'); return false; }
    if (!nota) { toast('Diga o motivo da falta abonada (ex.: atestado médico).', 'erro'); return false; }
    const previa = await dados.pontoDiasResponder(it.pessoa_id, de, ate, nota, false);
    const t = textoVariosDias(previa, it.pessoa, nota);
    if (t.vazio) { await modal(t.titulo, `<p>${esc(t.texto)}</p>`, { ler: true, acoes: [{ rotulo: 'Fechar', valor: null }] }); return false; }
    if (!(await confirmar(t.titulo, t.texto, 'Marcar'))) return false;
    const feito = await dados.pontoDiasResponder(it.pessoa_id, de, ate, nota, true);
    toast(`Pronto: ${plural((feito?.dias || []).length, 'dia respondido', 'dias respondidos')}.`);
    return true;
  }

  function mostrarFoto(boxSel, busca) {
    const box = document.querySelector(boxSel);
    if (!box) return;
    box.innerHTML = carregando('Carregando a foto…', 'mini');
    dados.pontoFotoUrl(busca).then((url) => {
      box.innerHTML = url ? '<img alt="Foto do ponto" style="max-width:100%;max-height:50vh;border-radius:12px;display:block">' : '<p class="dica">Sem foto (a câmera não abriu ou a foto já foi apagada: fica 3 meses).</p>';
      if (url) box.querySelector('img').src = url;   // o link vale 1 minuto e não aparece em lugar nenhum
    }).catch(() => { box.innerHTML = '<p class="dica">Não consegui abrir a foto.</p>'; });
  }

  async function abrirBatida(id, dia) {
    const d = (esp?.dias || []).find((x) => x.dia === dia);
    const b = d?.batidas.find((x) => String(x.id) === String(id));
    if (!b) return;
    const nome = esp.pessoa?.nome || '';
    const p = modal(`${textoTipo(b.tipo)} de ${nome} — ${dia.slice(8, 10)}/${dia.slice(5, 7)} às ${b.hora}`, `
      ${b.corrigido ? `<p class="dica">Corrigida${b.motivo ? `: ${esc(b.motivo)}` : ''}.</p>` : ''}
      ${b.sem_internet ? '<p class="dica">Registrada sem internet: a hora foi calculada pelo próprio celular.</p>' : ''}
      <div id="pt-foto" style="margin:8px 0 12px"></div>
      <p class="dica">Para corrigir, mude a batida ou a hora e escreva o motivo. O original fica guardado.</p>
      <div class="linha-acoes" style="margin:8px 0">
        <label class="campo">Batida<select id="c-tipo">${opcoesTipo(b.tipo)}</select></label>
        <label class="campo">Hora<input id="c-hora" type="time" value="${esc(b.hora)}"></label></div>
      <label class="campo">Motivo<input id="c-motivo" maxlength="200"></label>`,
    { ler: true, acoes: [{ rotulo: 'Fechar', classe: 'sec', valor: null }, ...(b.conferido || !(b.sem_internet || b.sem_rosto) ? [] : [{ rotulo: 'Conferido', classe: 'sec', valor: 'conferir' }]),
      { rotulo: 'Tirar esta batida', classe: 'sec', valor: 'tirar' }, { rotulo: 'Salvar a correção', valor: 'salvar' }] });
    if (b.tem_foto) mostrarFoto('#pt-foto', { registro: b.id });
    const r = await p;
    try {
      if (r?.valor === 'conferir') { await dados.pontoConferir(b.id); toast('Conferido.'); return recarregar(); }
      if (r?.valor === 'tirar') {
        if (!(await confirmar('Tirar esta batida?', `${textoTipo(b.tipo)} às ${b.hora} deixa de contar. Ela fica guardada como removida, com o motivo.`, 'Tirar'))) return;
        await dados.pontoCorrigir({ registro: b.id, motivo: r.campos['c-motivo'], remover: true }); toast('Batida tirada.'); return recarregar();
      }
      if (r?.valor === 'salvar') {
        await dados.pontoCorrigir({ registro: b.id, tipo: r.campos['c-tipo'], hora: isoDeLocal(dia, r.campos['c-hora']), motivo: r.campos['c-motivo'] });
        toast('Correção salva.'); return recarregar();
      }
    } catch (e) { erro(e); }
  }

  async function deQuem(it) {
    const pessoas = pessoasCfg.filter((p) => !it.unidade || p.unidade === it.unidade);
    // hora não conferida (o celular ficou sem internet tempo demais ou marcava uma hora impossível): o gestor diz a hora certa
    const semHora = it.motivo === 'hora';
    const cel = it.hora_celular || '';
    const p = modal('De quem é esta batida?', `<p class="dica">${esc(it.causa)} Veja a foto e escolha a pessoa.</p>
      <div id="pt-foto" style="margin:8px 0 12px"></div>
      <div class="linha-acoes"><label class="campo">Pessoa<select id="c-pessoa"><option value="">Escolha…</option>${pessoas.map((x) => `<option value="${x.id}">${esc(x.nome)}</option>`).join('')}</select></label>
      <label class="campo">Batida<select id="c-tipo"><option value="">Pela ordem do dia</option>${opcoesTipo('')}</select></label></div>
      ${semHora ? `<p class="dica" style="margin-top:10px">Pergunte a ela a hora certa da batida.</p>
      <div class="linha-acoes"><label class="campo">Dia<input id="c-dia" type="date" value="${esc(cel.slice(0, 10))}" max="${hojeSP()}" required></label>
      <label class="campo">Hora<input id="c-hora" type="time" value="${esc(cel.slice(11, 16))}" required></label></div>` : ''}`,
    { ler: true, acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Salvar', valor: 'ok' }] });
    if (it.tem_foto) mostrarFoto('#pt-foto', { pendente: it.pendente_id });
    const r = await p;
    if (r?.valor !== 'ok') return;
    if (!r.campos['c-pessoa']) return toast('Escolha a pessoa.', 'erro');
    let hora = null;
    if (semHora) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.campos['c-dia'] || '') || !/^\d{2}:\d{2}$/.test(r.campos['c-hora'] || '')) return toast('Escolha o dia e a hora.', 'erro');
      hora = isoDeLocal(r.campos['c-dia'], r.campos['c-hora']);
    }
    await dados.pontoPendenteResolver(it.pendente_id, r.campos['c-pessoa'], r.campos['c-tipo'] || null, hora);
    toast('Batida registrada para a pessoa.');
    recarregar();
  }

  // abre o dia no espelho (pessoa e mês do item) para tirar a batida repetida ou lançar a que falta
  async function verDia(it) {
    const sp = el.querySelector('#pt-pessoa'), sm = el.querySelector('#pt-mes');
    if (!sp || !sm) return;
    const mes = `${String(it.dia).slice(0, 7)}-01`;
    // 428: dia antigo pode ser de um mês que não está na lista (ela mostra os últimos 6)
    if (![...sm.options].some((o) => o.value === mes)) sm.add(new Option(textoMesEscolha(mes), mes));
    sp.value = it.pessoa_id; sm.value = mes;
    history.replaceState(null, '', `#/ponto/${sp.value}/${sm.value}`);
    await desenharEspelho();
    el.querySelector('#pt-espelho')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function verFoto(it) {
    const p = modal(it.problema, '<div id="pt-foto"></div>', { acoes: [{ rotulo: 'Fechar', valor: null }] });
    mostrarFoto('#pt-foto', it.tipo === 'pendente' ? { pendente: it.pendente_id } : { registro: it.registro_id });
    await p;
  }

  // ── cliques (no bloco da tela: o #conteudo é de todas as telas) ──
  tela.onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b || !tela.contains(b)) return;
    try {
      if (b.dataset.hoje) {
        const g = grupos.find((x) => x.status === b.dataset.hoje);
        return mostrarLista(`${g.titulo} — hoje`, { resumo: `${plural(g.pessoas.length, 'pessoa', 'pessoas')} agora.`, daEvo: false,
          cab: ['Pessoa', 'Unidade', 'Horário', 'Batidas de hoje'], arquivo: `ponto-${nomeArquivo(g.titulo)}.csv`,
          linhas: g.pessoas.map((p) => [p.nome, nomeUnidade(p.unidade), p.horario ? textoHorario(p.horario) : 'Sem horário próprio', (p.dia?.batidas || []).map((x) => `${textoTipo(x.tipo)} ${x.hora}`).join(' · ') || '—']) });
      }
      if (b.dataset.semana) {
        const g = gruposSemana(sem?.pessoas || []).find((x) => x.grupo === b.dataset.semana);
        if (!g) return;
        return mostrarLista(`${g.titulo} — semana de ${String(sem.segunda).slice(8, 10)}/${String(sem.segunda).slice(5, 7)}`, {
          resumo: `${plural(g.pessoas.length, 'pessoa', 'pessoas')}. Limite: ${horas(sem.limite_min)} por semana.`, daEvo: false,
          cab: ['Pessoa', 'Unidade', 'Feitas', 'Do horário', 'Fecha com', 'Situação'], arquivo: `ponto-semana-${nomeArquivo(g.titulo)}.csv`,
          linhas: g.pessoas.map((p) => [p.nome, nomeUnidade(p.unidade) || '—', p.semana ? horas(p.semana.feitas_min) : '—',
            p.semana ? horas(p.semana.previstas_min) : '—', p.semana ? horas(p.semana.projecao_min) : '—',
            g.grupo === 'horario' ? `${p.situacao.texto}: ${motivoHorario(p)}` : p.situacao.texto]) });
      }
      if (b.dataset.banco) {
        const g = gruposBanco(pessoasBanco()).find((x) => x.grupo === b.dataset.banco);
        if (!g) return;
        return mostrarLista(`${g.titulo} — banco de horas`, { resumo: `${plural(g.pessoas.length, 'pessoa', 'pessoas')}. ${textoAcordo(bco.acordo)}. Conta até ontem.`, daEvo: false,
          cab: ['Pessoa', 'Unidade', 'A empresa deve', 'Deve à empresa', 'Para pagar já', 'Vence logo', 'Dias a conferir'], arquivo: `banco-de-horas-${nomeArquivo(g.titulo)}.csv`,
          linhas: g.pessoas.map((p) => [p.nome, nomeUnidade(p.unidade) || '—', hz(p.numeros.empresaDeve), hz(p.numeros.elaDeve), hz(p.numeros.pagarAgora),
            p.numeros.vence ? `${horas(p.numeros.vence.min)} em ${ddmm(p.numeros.vence.ate)}` : '—', p.numeros.conferir ? String(p.numeros.conferir) : '—']) });
      }
      if (b.dataset.bdias) {
        const p = pessoasBanco().find((x) => x.id === b.dataset.bdias);
        if (!p) return;
        const n = numerosBanco(p.banco);
        return mostrarLista(`Banco de horas — ${p.nome}`, {
          resumo: `${deveTxt(n, p.nome).replace(/^./, (c) => c.toUpperCase())}${bco.acordo === 'nenhum' ? '' : ` (saldo ${horasComSinal(p.banco.saldo_min)})`}. Os dias que mexeram no banco e os lançamentos, do mais novo para o mais velho.`,
          daEvo: false, cab: ['Dia', 'O que foi', 'Horas'], arquivo: `banco-de-horas-${nomeArquivo(p.nome)}.csv`, linhas: linhasDiasBanco(p.banco),
          vazio: 'Nenhum dia mexeu no banco ainda.' });
      }
      if (b.dataset.atrdias) return abrirDiasAtraso(b.dataset.atrdias);
      // prêmios dos professores (484)
      if (b.dataset.prem) return await abrirPremio(b.dataset.prem, b.dataset.premtipo);
      if (b.dataset.premfora) {
        const fora = linhasPremios(premDaUnidade(prem).pessoas).filter((l) => l.falta);
        return mostrarLista('Professores fora da conta dos prêmios', { resumo: `${plural(fora.length, 'professor', 'professores')}. Sem código do ponto ou sem horário próprio, o ponto não conta atraso nem esquecimento.`,
          daEvo: false, cab: ['Professor', 'Unidade', 'O que falta'], arquivo: 'premios-fora-da-conta.csv', linhas: fora.map((l) => [l.nome, nomeUnidade(l.unidade) || '—', l.falta]) });
      }
      if (b.id === 'pt-prem-csv') { if (!prem) return; return baixarCsv(csvPremios(premDaUnidade(prem), nomeUnidade), `premios-professores-${String(prem.mes).slice(0, 7)}.csv`); }
      if (b.id === 'pt-atr-csv') { if (!atr) return; return baixarCsv(csvAtrasos(atrDaUnidade(atr), nomeUnidade), `atrasos-${atr.mes}.csv`); }
      if (b.id === 'pt-atr-todos') {
        const r = await dados.pontoEspelhoTodos(el.querySelector('#pt-atr-mes').value, unidade);
        return baixarCsv(csvEspelhoTodos({ ...r, pessoas: (r.pessoas || []).filter((p) => daUnidade(p.pessoa || {})) }, nomeUnidade), `espelho-de-todos-${r.mes}.csv`);
      }
      if (b.dataset.blancar) { if (await lancarBanco(b.dataset.blancar)) recarregar(); return; }
      if (b.dataset.bsal) { if (await salario(b.dataset.bsal)) recarregar(); return; }
      if (b.id === 'pt-banco-csv') {
        const mes = el.querySelector('#pt-banco-mes').value;
        const r = await dados.pontoBanco(unidade, mes);
        return baixarCsv(csvBanco(r, nomeUnidade), `banco-de-horas-${String(r.mes || mes).slice(0, 7)}.csv`);
      }
      if (b.dataset.semcodigo) {
        return mostrarLista('Sem código de ponto', { resumo: 'Gere o código em Configurações → Horários e ponto e passe para a pessoa.', daEvo: false,
          cab: ['Pessoa', 'Unidade'], arquivo: 'ponto-sem-codigo.csv', linhas: faltaCodigo.map((p) => [p.nome, nomeUnidade(p.unidade) || '—']) });
      }
      if (b.id === 'pt-csv') {
        if (!esp) return;
        return baixarCsv(csvEspelho(esp), `ponto-${nomeArquivo(esp.pessoa?.nome || 'pessoa')}-${esp.mes}.csv`);
      }
      if (b.dataset.reg) return await abrirBatida(b.dataset.reg, b.dataset.dia);
      if (b.dataset.just) { if (await abrirDecisao(await dados.pontoJustificativaItem(b.dataset.just), jctx)) recarregar(); return; }
      if (b.dataset.lancar) {
        const pessoa = el.querySelector('#pt-pessoa').value;
        if (await lancar(pessoa, esp?.pessoa?.nome || '', b.dataset.lancar, 'entrada')) recarregar();
        return;
      }
      const li = b.closest('li[data-i]');
      const it = li ? itens[Number(li.dataset.i)] : null;
      if (!it || !b.dataset.acao) return;
      const a = b.dataset.acao;
      if (a === 'foto') return await verFoto(it);
      if (a === 'de_quem') return await deQuem(it);
      if (a === 'ver_dia') return await verDia(it);
      if (a === 'ir_config') { location.hash = '#/configuracoes/horarios'; return; }
      if (a === 'descartar') {
        if (!(await confirmar('Descartar esta batida?', 'Ela não conta para ninguém. Use quando a batida foi engano (ex.: alguém testando).', 'Descartar'))) return;
        await dados.pontoPendenteResolver(it.pendente_id, null); toast('Descartada.'); return recarregar();
      }
      if (a === 'corrigir') {
        if (await lancar(it.pessoa_id, it.pessoa, it.dia, it.tipo === 'incompleto' ? 'saida' : 'entrada')) recarregar();
        return;
      }
      if (a === 'copiar') {
        const m = mensagemDoItem(it);
        try { await navigator.clipboard.writeText(m); toast('Mensagem copiada: cole no WhatsApp dela.'); } catch {
          await modal('Mensagem para enviar', `<p class="dica">Copie e envie no WhatsApp dela.</p><textarea class="ctrl" rows="5" style="width:100%" readonly>${esc(m)}</textarea>`,
            { acoes: [{ rotulo: 'Fechar', valor: null }] });
        }
        return;
      }
      // banco de horas (419): o "Já combinei" de quem deve vale para o mês (visto_dia = dia 1)
      if (a === 'resolvi') { await dados.pontoDiaVisto(it.pessoa_id, it.visto_dia || it.dia, it.assunto, 'resolvido pelo gestor'); toast('Pronto.'); return recarregar(); }
      if (a === 'paguei') { if (await lancarBanco(it.pessoa_id, { nome: it.pessoa, tipo: 'pago', minutos: it.minutos, motivo: 'Hora extra paga na folha' })) recarregar(); return; }
      if (a === 'deifolga') { if (await lancarBanco(it.pessoa_id, { nome: it.pessoa, tipo: 'folga', minutos: it.minutos, motivo: 'Folga para compensar as horas do banco' })) recarregar(); return; }
      if (a === 'naodescontar') { if (await lancarBanco(it.pessoa_id, { nome: it.pessoa, tipo: 'nao_descontar', minutos: it.minutos, motivo: 'Decidi não descontar' })) recarregar(); return; }
      if (a === 'descontei') { if (await lancarBanco(it.pessoa_id, { nome: it.pessoa, tipo: 'desconto', minutos: it.minutos, motivo: 'Descontado na folha' })) recarregar(); return; }
      if (a === 'abonar') { if (await abonar(it)) recarregar(); return; }
      if (a === 'varios') { if (await variosDias(it)) recarregar(); return; }
      // pedido de correção (421)
      if (a === 'aprovar_pedido' || a === 'recusar_pedido') { if (await decidirPedidos(it, a === 'aprovar_pedido')) recarregar(); return; }
      if (a === 'visto') { await dados.pontoDiaVisto(it.pessoa_id, it.dia, 'incompleto', 'resolvido pelo gestor'); toast('Pronto.'); return recarregar(); }
      if (a === 'faltou') { await dados.pontoDiaVisto(it.pessoa_id, it.dia, 'sem_ponto', 'faltou'); toast('Marcado: faltou.'); return recarregar(); }
      // o atraso repetido (420) traz o assunto do mês e o dia 1
      if (a === 'conversei') { await dados.pontoDiaVisto(it.pessoa_id, it.visto_dia || it.dia, it.assunto || (it.tipo === 'intervalo_longo' ? 'intervalo' : 'atraso'), 'conversou'); toast('Pronto.'); return recarregar(); }
      if (a === 'ver_atrasos') {
        const mes = `${String(it.visto_dia || it.dia).slice(0, 7)}-01`;
        return abrirDiasAtraso(it.pessoa_id, atr?.mes === mes.slice(0, 7) ? atr : await dados.pontoAtrasos(mes, unidade));
      }
      if (a === 'conferido') { await dados.pontoConferir(it.registro_id); toast('Conferido.'); return recarregar(); }
      // prêmios dos professores (484): turno sem batida
      if (a === 'premio_esqueceu' || a === 'premio_faltou' || a === 'premio_abonado') { if (await responderTurno(it, a.slice(7))) recarregar(); return; }
      // justificativa de falta (492)
      if (a === 'ver_doc') return await verDocumentos(it, jctx);
      if (a === 'decidir') { if (await abrirDecisao(it, jctx)) recarregar(); return; }
      if (a === 'anexar') {
        const novo = await anexar(it, jctx);
        if (!novo) return;
        await abrirDecisao(novo, jctx);   // com o documento, a falta já fica pronta para decidir
        return recarregar();
      }
      if (a === 'reenviar') {
        const nome = String(it.pessoa).split(' ')[0];
        if (!(await confirmar('Mandar o link de novo?', `${nome} recebe no WhatsApp um link novo para mandar o atestado ou dizer o que aconteceu, com 48 h para responder.${it.tipo === 'justificativa_pausada' ? ` Os dias ${it.dias_txt} vão juntos.` : ''}`, 'Mandar'))) return;
        await dados.pontoJustificativaReenviar(it.tipo === 'justificativa_pausada' ? it.ids?.[0] : it.id);
        toast(`Link mandado. ${nome} tem 48 h para responder.`); return recarregar();
      }
      if (a === 'afastado') { if (await perguntarAfastamento(it, jctx)) recarregar(); return; }
      if (a === 'faltou_pausa') {
        const nome = String(it.pessoa).split(' ')[0];
        if (!(await confirmar(`${nome} faltou?`, `Os dias ${it.dias_txt} contam como falta (descontam). ${nome} recebe a mensagem no WhatsApp.`, 'Faltou'))) return;
        await dados.pontoJustificativaFaltou(it.pessoa_id); toast('Marcado: faltou.'); return recarregar();
      }
      if (a === 'just_criar') {
        const id = await dados.pontoJustificativaCriar(it.pessoa_id, it.dia, it.turno ?? null);
        await abrirDecisao(await dados.pontoJustificativaItem(id), jctx);
        return recarregar();   // a falta saiu do "sem ponto": decidida ou esperando no Para resolver
      }
    } catch (err) { erro(err); }
  };
  el.querySelector('#pt-atr-mes')?.addEventListener('change', (e) => carregarAtrasos(e.target.value));
  el.querySelector('#pt-prem-mes')?.addEventListener('change', (e) => carregarPremios(e.target.value));
  el.querySelector('#pt-semana')?.addEventListener('change', async (e) => {
    const box = el.querySelector('#pt-semana-corpo');
    box.innerHTML = carregando('Somando a semana…', 'medio');
    try { sem = await dados.pontoSemana(e.target.value, unidade); box.innerHTML = corpoSemana(sem); } catch (err) { box.innerHTML = vazio('Não consegui somar a semana.'); erro(err); }
  });
  el.querySelector('#pt-pessoa')?.addEventListener('change', () => { history.replaceState(null, '', `#/ponto/${el.querySelector('#pt-pessoa').value}/${el.querySelector('#pt-mes').value}`); desenharEspelho(); });
  el.querySelector('#pt-mes')?.addEventListener('change', () => { history.replaceState(null, '', `#/ponto/${el.querySelector('#pt-pessoa').value}/${el.querySelector('#pt-mes').value}`); desenharEspelho(); });
  if (comCodigo.length) { desenharEspelho(); carregarAtrasos(null); carregarBanco(); }
  if (premLigado) carregarPremios(null);
}
