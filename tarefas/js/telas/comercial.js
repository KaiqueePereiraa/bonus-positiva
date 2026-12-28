// Desempenho comercial — o "coordenador comercial": conversão da carteira de cada consultora (o que ela cadastrou + os
// contatos da IA que ela assumiu; não importa quem fechou), comparada entre as consultoras e com o mês anterior; o funil da
// IA à parte (a IA só cadastra e manda o pagamento — não é comparada com as meninas); números do time e as semanas do mês.
// Regra do antigo Dashboard Positiva: venda = cadastrou e converteu no mesmo mês. Dados lidos da EVO todo dia (evo-desempenho).
import * as dados from '../dados.js?v=20261227232622';
import { esc, vazio, nomeMesCap, dataCurta, dataHora } from '../ui.js?v=20261227232622';
import { pct, resumoTime, avaliarTime, mudanca, taxaConsultoras, funilIa, alertaCarteiras, avaliarUnidades, avaliarCanais, fraseMesPassado, MIN_CANAL, MIN_CADASTROS, notaIaCanais } from '../comercial-regras.js?v=20261227232622';
import { numLista, abrirLista, nomeArquivo, mostrarLista } from './_pessoas.js?v=20261227232622';
import { resumoContatos } from '../painel-regras.js?v=20261227232622';
import { pedidoConversao, janelaConversao, textosConversao, linhasConversao } from '../conversao-pessoas.js?v=20261227232622';
import { contarPorPessoa, ligarTabela, linhasRemRen, resumoRemRen, ateODia, tipoDaLinha, CAB_REM_REN } from '../bonus-rem-ren.js?v=20261227232622';

let escolhido = null;

const num = (v) => (v == null ? '—' : String(v).replace('.', ','));
const pctTxt = (v) => (v == null ? '—' : `${num(v)}%`);
function seta(atual, anterior, { pontos = false, invertido = false, unidade = null } = {}) {
  const m = mudanca(atual, anterior, pontos);
  if (!m) return '';
  if (m.d === 0) return '<span class="dica">= igual</span>';
  const bom = invertido ? !m.sobe : m.sobe;
  return `<span style="color:${bom ? 'var(--texto-sucesso)' : 'var(--texto-perigo)'};font-weight:800">${m.sobe ? '▲' : '▼'}${m.d == null ? '' : ` ${num(Math.abs(m.d))}${unidade || (pontos ? ' pts' : '%')}`}</span>`;
}
const SELO = { acima: ['verde', 'Acima do padrão'], dentro: ['azul', 'Dentro do padrão'], abaixo: ['vermelho', 'Abaixo do padrão'], poucos: ['cinza', 'Poucos cadastros'] };
const TEND = { melhorou: '▲ melhorou', piorou: '▼ piorou', estavel: '= estável' };

export async function render(el, ctx) {
  const hoje = ctx.hoje();
  const meses = [];
  for (let k = 0; k < 12; k++) {
    const d = new Date(`${hoje.slice(0, 7)}-01T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - k);
    meses.push(d.toISOString().slice(0, 10));
  }
  escolhido ||= meses[0];
  // (11/12/2026) rematrículas e renovações do Bônus de cada consultora: só o gestor recebe (o banco devolve null para os outros)
  // (11/12/2026, Kaique: "compara tudo") e o Bônus do mês passado, cortado no mesmo dia, para o "vs" das rematrículas e renovações
  const mesAnt = new Date(`${escolhido.slice(0, 7)}-01T12:00:00Z`);
  mesAnt.setUTCMonth(mesAnt.getUTCMonth() - 1);
  const [r, rr, rrAntBruto] = await Promise.all([dados.desempenhoComercial(escolhido), dados.bonusRemRen(escolhido).catch(() => ({ erro: true })),   // erro ≠ sem Bônus: a tela avisa
    dados.bonusRemRen(mesAnt.toISOString().slice(0, 10)).catch(() => ({ erro: true }))]);
  // rrAnt: null = o mês passado não tem Bônus publicado (sem "vs"); { erro } = não deu para ler agora
  const rrAnt = rrAntBruto?.erro ? rrAntBruto : rrAntBruto?.publicado_em ? ateODia(rrAntBruto, r.anterior.corte, r.fechado) : null;
  const prof = null;   // 27/11/2026: experimentais por professor foram para Análises → Professores
  const [a, m] = [+r.mes.slice(0, 4), +r.mes.slice(5, 7)];
  const [aa, ma] = [+r.anterior.mes.slice(0, 4), +r.anterior.mes.slice(5, 7)];
  // (14/12/2026, 443) o corte é o último dia lido da EVO (ontem); no dia 1 ainda não há dia do mês lido e o corte fica antes dele
  const rotuloAnt = r.fechado ? nomeMesCap(aa, ma)
    : r.corte < r.mes ? `${nomeMesCap(aa, ma)} (a EVO ainda não trouxe nenhum dia deste mês)`
    : `${nomeMesCap(aa, ma)} até o dia ${r.anterior.corte.slice(8, 10)}`;
  const times = (ctx.unidade && r.admin) ? r.times.filter((t) => t.unidades.includes(ctx.unidade)) : r.times;

  el.innerHTML = `
    <div class="cartao"><div class="linha-acoes">
      <label class="campo">Mês<select class="ctrl" id="mes">${meses.map((x) => `<option value="${x}" ${x === escolhido ? 'selected' : ''}>${nomeMesCap(+x.slice(0, 4), +x.slice(5, 7))}</option>`).join('')}</select></label></div>
      <p class="dica" style="margin-top:8px">Conversão da consultora = da carteira dela no mês (o que ela cadastrou + os contatos da IA que ela assumiu), quantos viraram cliente no mesmo mês — não importa quem fechou a venda.
      Quem cadastrou no mês e fechou depois aparece como "conversão futura". Não contam: contratos Gympass, diária, convidado, permuta, Kids e VIP, nem quem chegou por Gympass, TotalPass ou convênio ("Como conheceu" — lista em Configurações → Comercial e kanban).
      ${r.fechado ? '' : `Mês em andamento: a comparação é com ${esc(rotuloAnt)}.`}
      ${r.sincronizado_em ? `Dados da EVO atualizados em ${esc(dataHora(r.sincronizado_em))}.` : ''}</p></div>
    ${times.length ? times.map((t) => time(t, r, ctx, rotuloAnt, prof?.times?.find((x) => x.id === t.id), rr, rrAnt)).join('') : `<div class="cartao">${vazio('Ainda não há cadastros lidos da EVO para este mês.')}</div>`}`;

  el.querySelector('#mes').onchange = (e) => { escolhido = e.target.value; render(el, ctx); };
  // números clicáveis (240): ligados botão a botão (o #conteudo é o mesmo em todas as telas; um ouvinte nele se acumularia)
  el.querySelectorAll('[data-cv]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); abrirConversao(b, r); }));
  el.querySelectorAll('[data-rr]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); abrirRemRen(b, b.dataset.rra ? rrAnt : rr, r); }));
}

// a janela de quem está no número: códigos do banco (conversao_pessoas) + nomes da EVO na hora (função pessoas-evo)
function abrirConversao(b, r) {
  const d = b.dataset;
  const esperado = Number(b.textContent) || null;
  const t = r.times.find((x) => x.unidades.join(',') === d.time) || r.times[0];
  const nomes = new Map(r.times.flatMap((x) => (x.por_unidade?.length ? x.por_unidade.map((u) => [u.id, curtoU(u.nome)]) : x.unidades.map((u) => [u, x.nome]))));
  const nomeU = (u) => nomes.get(u) || u;
  const pnome = (n) => String(n || '').toLowerCase().split(' ')[0].replace(/^./, (c) => c.toUpperCase());
  const quem = d.dono && !d.dono.startsWith('__') ? pnome(d.dono) : String(d.un || '').split(',').map(nomeU).join(' + ');
  const tx = textosConversao(d, { quem, janela: janelaConversao(d, r, t) });
  abrirLista(tx.titulo, async () => {
    const x = await dados.pessoasEvo(pedidoConversao(d, r.mes));
    const ps = x?.pessoas || [];
    const { cab, linhas } = linhasConversao(ps, nomeU);
    return { resumo: resumoContatos(ps.length, esperado, tx.um, tx.varios, { repete: false }), aviso: x?.aviso || '', cab, linhas, arquivo: `${nomeArquivo(tx.titulo)}.csv` };
  }, 'Buscando os nomes na EVO…');
}
const curtoU = (n) => String(n).replace('Positiva ', '').replace('Acqua ', '');

function time(t, r, ctx, rotuloAnt, prof, rr, rrAnt) {
  // Filtro de unidade (revisão 26/11, decisão do Kaique): os números da empresa obedecem à unidade escolhida; consultoras,
  // canais, funil da IA e semanas continuam da equipe junta (as meninas atendem nas unidades unidas), com aviso na tela.
  const daUnidade = ctx.unidade && t.por_unidade?.length > 1 ? t.por_unidade.find((u) => u.id === ctx.unidade) : null;
  const base = daUnidade ? { ...t, atual: daUnidade.atual, anterior: daUnidade.anterior } : t;
  const a = base.atual || {}, b = base.anterior || {};
  const s = resumoTime(base);
  const pessoas = avaliarTime(t);
  const padrao = taxaConsultoras(t);
  const fi = funilIa(daUnidade?.funil_ia ? { ...t, funil_ia: daUnidade.funil_ia } : t);   // funil da unidade escolhida (146)
  const alerta = r.admin ? alertaCarteiras(pessoas) : null;
  const eu = !r.admin ? pessoas.find((p) => p.eu) : null;
  const curto = (n) => String(n).replace('Positiva ', '').replace('Acqua ', '');
  // com uma unidade escolhida, canais e funil da IA são da unidade e ficam antes do bloco da equipe
  // (240) número de pessoas → botão da lista (só o gestor; a consultora e o "ver como" veem o número); un = as unidades do número
  const unBase = daUnidade ? [daUnidade.id] : t.unidades;
  const unFunil = daUnidade?.funil_ia ? [daUnidade.id] : t.unidades;
  const unCanal = daUnidade?.canais ? [daUnidade.id] : t.unidades;
  const nv = (n, cv, un, extra = {}) => (r.admin && n > 0 ? numLista(n, { cv, per: 'atual', un: un.join(','), time: t.unidades.join(','), ...extra }) : n ?? 0);
  const canaisHtml = r.admin && (daUnidade?.canais ?? t.canais)?.length ? quadroCanais(daUnidade?.canais ?? t.canais, rotuloAnt, nv, unCanal,
    unFunil.join() === unCanal.join() ? fi.atual.cadastros : null) : '';
  const funilHtml = quadroFunilIa(fi, rotuloAnt, nv, unFunil);
  return `<div class="cartao">
    <h2>${esc(daUnidade ? curto(daUnidade.nome) : t.nome)}</h2>
    ${daUnidade ? `<p class="aviso-equipe">Números da empresa, canais e funil da IA: só ${esc(curto(daUnidade.nome))}. Consultoras e semanas: <b>equipe ${esc(t.nome)}</b> — as consultoras atendem nas unidades unidas.</p>` : ''}
    <div class="numeros" style="margin:12px 0">
      <div class="numero azul"><small>Oportunidades</small><b>${nv(a.oportunidades, 'oportunidades', unBase)}</b><span>${seta(a.oportunidades, b.oportunidades)} vs ${nv(b.oportunidades, 'oportunidades', unBase, { per: 'anterior' })}</span></div>
      <div class="numero verde"><small>Vendas no mês</small><b>${nv(a.vendas, 'vendas', unBase)}</b><span>${seta(a.vendas, b.vendas)} vs ${nv(b.vendas, 'vendas', unBase, { per: 'anterior' })}</span></div>
      <div class="numero escuro"><small>Conversão</small><b>${pctTxt(s.taxa)}</b><span>${seta(s.taxa, s.taxaAnt, { pontos: true })} vs ${pctTxt(s.taxaAnt)}</span></div>
      <div class="numero"><small>Vendas de outro mês</small><b>${nv(a.outro_mes, 'outro_mes', unBase)}</b><span>cadastrou antes, fechou agora</span></div>
      <div class="numero"><small>Rematrículas</small><b>${a.rematriculas == null ? '—' : nv(a.rematriculas, 'rematriculas', unBase)}</b><span>${a.rematriculas == null ? 'ainda não lidas da EVO' : b.rematriculas == null ? 'ex-aluno que voltou' : `${seta(a.rematriculas, b.rematriculas)} vs ${nv(b.rematriculas, 'rematriculas', unBase, { per: 'anterior' })}`}</span></div>
      <div class="numero"><small>Entrada (vendas + outro mês + rematrículas)</small><b>${nv(s.entrada, 'entrada', unBase)}</b><span>${s.entradaAnt == null ? 'sem comparação no mesmo dia' : `${seta(s.entrada, s.entradaAnt)} vs ${nv(s.entradaAnt, 'entrada', unBase, { per: 'anterior' })}`}</span></div>
      <div class="numero"><small>Tempo médio de fechamento</small><b>${a.tempo_medio == null ? '—' : `${num(a.tempo_medio)} d`}</b><span>${b.tempo_medio == null ? '' : `${seta(a.tempo_medio, b.tempo_medio, { pontos: true, invertido: true, unidade: ' d' })} vs ${num(b.tempo_medio)} d`}</span></div>
    </div>
    <p class="dica">Comparação com ${esc(rotuloAnt)}. Rematrícula = ex-aluno que voltou no mês (a mesma conta das entradas do saldo do mês, como a EVO); quem voltou por uma oportunidade cadastrada já está nas vendas e não conta duas vezes.${r.fechado && a.futuras ? ` ${nv(a.futuras, 'futuras', unBase)} ${a.futuras === 1 ? 'cadastro deste mês fechou' : 'cadastros deste mês fecharam'} no mês seguinte (conversões futuras).` : ''}</p>
    ${r.admin && t.por_unidade?.length > 1 ? porUnidade(t, rotuloAnt, nv) : ''}
    ${daUnidade ? `${canaisHtml}${funilHtml}<h3 class="titulo-equipe">Equipe ${esc(t.nome)}</h3>` : ''}
    ${alerta ? `<div class="faixa urgente" style="display:block;margin:12px 0"><b>⚠️ Conversão muito diferente entre as consultoras</b><div style="margin-top:4px">${esc(alerta.texto)}</div></div>` : ''}
    ${eu ? quadroEu(eu, padrao, (n, cv, extra = {}) => (n > 0 ? numLista(n, { cv, per: 'atual', un: t.unidades.join(','), time: t.unidades.join(','), dono: eu.evo, ...extra }) : n ?? 0)) : ''}
    ${r.admin ? tabelaPessoas(pessoas, padrao, nv, t, rr, rrAnt, rotuloAnt) : ''}
    ${daUnidade ? '' : `${canaisHtml}${funilHtml}`}
    ${r.admin ? '<p class="dica" style="margin-top:14px">Aula experimental e retenção por professor: <a href="#/professores">Professores e treinos →</a></p>' : ''}
    ${semanas(t, nv)}
  </div>`;
}

// Funil da IA: a etapa dela (cadastrar e mandar o pagamento) e o que a equipe fez com esses contatos. Sem comparar com as meninas.
function quadroFunilIa(fi, rotuloAnt, nv, unFunil) {
  const x = fi.atual, y = fi.anterior;
  if (!x.cadastros && !y.cadastros) return '';
  const etapa = (rot, n, p, pAnt, sub) => `<div class="numero"><small>${rot}</small><b>${n}</b><span>${p == null ? '' : `${num(p)}% dos cadastros`}${pAnt == null ? '' : ` · antes ${num(pAnt)}%`}${sub ? `<br>${sub}` : ''}</span></div>`;
  return `<h3 style="margin:18px 0 8px">🤖 Funil da IA — a etapa dela</h3>
    <p class="dica" style="margin-bottom:8px">A IA pega os dados, faz o cadastro e manda o pagamento; quem agenda a experimental e vende são as consultoras.
      Por isso a IA não é comparada com elas: as vendas desses contatos contam na carteira de quem assumiu.</p>
    <div class="numeros" style="margin:0 0 8px">
      <div class="numero azul"><small>Cadastros da IA</small><b>${nv(x.cadastros, 'oportunidades', unFunil, { dono: '__ia__' })}</b><span>${seta(x.cadastros, y.cadastros)} vs ${nv(y.cadastros, 'oportunidades', unFunil, { dono: '__ia__', per: 'anterior' })}</span></div>
      ${etapa('Assumidos por uma consultora', nv(x.assumidos, 'ia_assumidos', unFunil), x.pAssumidos, y.pAssumidos, x.semDona ? `<b style="color:var(--texto-perigo)">${nv(x.semDona, 'ia_sem_dona', unFunil)} sem dona</b>` : 'todos com dona')}
      ${etapa('Seguiram para a experimental', nv(x.experimental, 'ia_experimental', unFunil), x.pExperimental, y.pExperimental)}
      ${etapa('Viraram cliente (pela equipe)', nv(x.clientes, 'ia_clientes', unFunil), x.pClientes, y.pClientes)}
      <div class="numero"><small>Tempo até alguém assumir</small><b>${x.dias == null ? '—' : `${num(x.dias)} d`}</b><span>${x.comData ? `${nv(x.noDia, 'ia_no_dia', unFunil)} de ${nv(x.comData, 'ia_com_data', unFunil)} no mesmo dia ou no seguinte` : 'sem data ainda'}${y.dias == null ? '' : ` · antes ${num(y.dias)} d`}</span></div>
    </div>
    <p class="dica">"Antes" = ${esc(rotuloAnt)}. Dona do contato da IA: quem mexeu nele no kanban da WasFit perto do cadastro; se não houver, quem vendeu a experimental; depois, quem fechou a venda; por último, quem recebeu o contato nas listas da Central.${x.peloKanban ? ` ${nv(x.peloKanban, 'ia_pelo_kanban', unFunil)} assumido(s) pelo kanban.` : ''}${x.semDona ? ` Contatos sem dona não entram na carteira de ninguém — vale distribuir.` : ''}</p>`;
}

// De onde vêm e o que converte mais ("Como conheceu" da EVO), só o gestor. No mês e nos últimos 3 meses (amostra maior).
// iaTotal = cadastros da IA no mês (Funil da IA, mesmas unidades) ou null — 27/12/2026 (Felipe): a linha da IA aqui é só a parte sem
// "Como conheceu"; os cadastros da IA com "Como conheceu" estão no canal informado (por isso 26 aqui × 41 no Funil da IA)
function quadroCanais(lista, rotuloAnt, nv, unCanal, iaTotal = null) {
  const { canais, frase } = avaliarCanais(lista);
  const notaIa = notaIaCanais(canais, iaTotal);
  const selo = (c) => (c.selo === 'melhor' ? '<span class="selo verde">▲ Converte mais</span>' : c.selo === 'pior' ? '<span class="selo laranja">▼ Converte menos</span>' : '');
  return `<h3 style="margin:18px 0 8px">De onde vêm e o que converte mais ("Como conheceu")</h3>
    ${frase ? `<p style="margin:0 0 8px">💡 ${esc(frase)}</p>` : ''}
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Como conheceu</th><th>Oportunidades no mês</th><th>Vendas no mês</th><th>Conversão no mês</th><th>Últimos 3 meses</th><th></th></tr></thead><tbody>
    ${canais.map((c) => `<tr${c.ia ? ' style="opacity:.75"' : ''}><td class="nome">${esc(c.canal)}</td>
      <td>${nv(c.oportunidades, 'oportunidades', unCanal, { canal: c.canal })}${c.parte != null ? `<span class="sub">${num(c.parte)}% do total</span>` : ''}</td>
      <td>${nv(c.vendas, 'vendas', unCanal, { canal: c.canal })}</td>
      <td><b>${pctTxt(c.taxa)}</b>${c.oportunidades_ant ? `<span class="sub">antes ${pctTxt(c.taxaAnt)}</span>` : ''}</td>
      <td>${nv(c.oportunidades_3m, 'oportunidades', unCanal, { canal: c.canal, per: '3m' })} oport. · ${nv(c.vendas_3m, 'vendas', unCanal, { canal: c.canal, per: '3m' })} vendas · <b>${pctTxt(c.taxa3)}</b></td>
      <td>${c.ia ? '<span class="dica">fora do ranking</span>' : selo(c)}</td></tr>`).join('')}
    </tbody></table></div>
    <p class="dica">Grafias parecidas são juntadas (AMIGO, Amigo e AMIGO/FAMILIAR viram "Amigo / família"). Gympass, TotalPass e convênios não entram.
      O ranking usa os últimos 3 meses (cadastrou nos 3 meses e virou cliente até hoje), só com canais de ${MIN_CANAL}+ oportunidades.
      ${notaIa} "Antes" = ${esc(rotuloAnt)}.</p>`;
}

// Unidades separadas (só o gestor): números da empresa de cada unidade, qual melhora, qual piora, qual precisa de atenção.
// A conversão das consultoras continua junta logo abaixo (elas atendem nas unidades unidas).
const SIT = { atencao: ['vermelho', '⚠️ Precisa de atenção'], piorando: ['laranja', '▼ Piorando'], melhorando: ['verde', '▲ Melhorando'], estavel: ['azul', '= Estável'] };
function porUnidade(t, rotuloAnt, nv) {
  const us = avaliarUnidades(t.por_unidade);
  const linha = (u) => {
    const a = u.atual || {}, b = u.anterior || {};
    const [cor, rot] = SIT[u.situacao];
    return `<tr><td class="nome">${esc(String(u.nome).replace('Positiva ', '').replace('Acqua ', ''))}</td>
      <td>${nv(a.oportunidades, 'oportunidades', [u.id])}<span class="sub">${seta(a.oportunidades, b.oportunidades)} vs ${nv(b.oportunidades, 'oportunidades', [u.id], { per: 'anterior' })}</span></td>
      <td>${nv(a.vendas, 'vendas', [u.id])}<span class="sub">${seta(a.vendas, b.vendas)} vs ${nv(b.vendas, 'vendas', [u.id], { per: 'anterior' })}</span></td>
      <td><b>${pctTxt(u.taxa)}</b><span class="sub">${seta(u.taxa, u.taxaAnt, { pontos: true })} vs ${pctTxt(u.taxaAnt)}</span></td>
      <td>${nv(a.outro_mes, 'outro_mes', [u.id])}</td>
      <td>${a.rematriculas == null ? '—' : nv(a.rematriculas, 'rematriculas', [u.id])}${a.rematriculas == null || b.rematriculas == null ? '' : `<span class="sub">${seta(a.rematriculas, b.rematriculas)} vs ${nv(b.rematriculas, 'rematriculas', [u.id], { per: 'anterior' })}</span>`}</td>
      <td>${nv(u.entrada, 'entrada', [u.id])}<span class="sub">${u.entradaAnt == null ? 'sem comparação' : `${seta(u.entrada, u.entradaAnt)} vs ${nv(u.entradaAnt, 'entrada', [u.id], { per: 'anterior' })}`}</span></td>
      <td><span class="selo ${cor}">${rot}</span></td></tr>
      <tr><td colspan="8" class="dica" style="padding-top:0">💡 ${esc(u.diagnostico)}</td></tr>`;
  };
  return `<h3 style="margin:18px 0 8px">Por unidade — qual melhora, qual piora</h3>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Unidade</th><th>Oportunidades</th><th>Vendas no mês</th><th>Conversão</th><th>Vendas de outro mês</th><th>Rematrículas</th><th>Entrada</th><th>Situação</th></tr></thead><tbody>
      ${us.map(linha).join('')}
    </tbody></table></div>
    <p class="dica">Cada unidade com os próprios cadastros (onde a oportunidade foi cadastrada na EVO), comparada com ${esc(rotuloAnt)}. A conversão das consultoras, abaixo, é da equipe junta.</p>`;
}

// (11/12/2026, Kaique: "pode fazer") a consultora clica nos números da própria carteira e vê só os contatos dela (431: o banco só
// deixa ela abrir oportunidades e vendas em que ela é a dona, nas unidades da equipe dela)
function quadroEu(p, padrao, nvEu) {
  const [cor, rot] = SELO[p.status];
  return `<div class="faixa" style="display:block;margin:12px 0;background:#F4F7FB;border-color:#D8E1EC;color:var(--navy)">
    <b>Sua carteira: ${nvEu(p.atual.cadastros, 'oportunidades')} ${p.atual.cadastros === 1 ? 'contato' : 'contatos'} — ${nvEu(p.atual.cadastros - (p.atual.da_ia || 0), 'oportunidades', { origem: 'propria' })} que você cadastrou${p.atual.da_ia ? ` + ${nvEu(p.atual.da_ia, 'oportunidades', { origem: 'ia' })} da IA que você assumiu` : ''} · ${nvEu(p.atual.vendas, 'vendas')} viraram cliente — ${pctTxt(p.taxa)}</b>
    Consultoras da equipe: ${pctTxt(padrao)} · Seu mês anterior: ${pctTxt(p.taxaAnt)} ${p.tend ? `(${TEND[p.tend.tipo]})` : ''} · <span class="selo ${cor}">${rot}</span>
    <div style="margin-top:6px">${esc(p.diagnostico)}</div></div>`;
}

function tabelaPessoas(todas, padrao, nv, t, rr, rrAnt, rotuloAnt) {
  // (11/12/2026) rematrículas e renovações do Bônus de cada uma: duas colunas no fim (as de conversão não mudam). rr = bonus_rem_ren
  // (só o gestor e só academia com o Bônus ligado; sem isso as colunas não aparecem)
  const bonus = rr && !rr.erro ? contarPorPessoa(rr, t.unidades) : null;
  const lig = bonus ? ligarTabela(todas, bonus) : null;
  const doBonus = new Map(todas.map((p, i) => [p, lig?.porLinha[i] || null]));
  const sobrando = lig?.sobrando || [];
  // (11/12/2026) o "vs" das duas colunas: o Bônus do mês passado até o mesmo dia, ligado às mesmas linhas da tabela
  const bonusAnt = bonus && rrAnt && !rrAnt.erro ? contarPorPessoa(rrAnt, t.unidades) : null;
  const ligAnt = bonusAnt ? ligarTabela(todas, bonusAnt) : null;
  const doBonusAnt = new Map(todas.map((p, i) => [p, ligAnt?.porLinha[i] || null]));
  const antDe = (p) => (bonusAnt ? { p: doBonusAnt.get(p) } : null);
  const antSobrando = (b) => (bonusAnt ? { p: ligAnt.sobrando.find((x) => x.chave === b.chave) || null } : null);
  if (!todas.length && !sobrando.length) return vazio('Nenhum cadastro na carteira das consultoras neste mês.');
  // quem não tem carteira neste mês (ou saiu da equipe) fica recolhido embaixo — não some, só não disputa atenção
  const pessoas = todas.filter((p) => p.ativa !== false && p.atual.cadastros > 0);
  const outras = todas.filter((p) => !pessoas.includes(p));
  const cab = `<thead><tr><th>Consultora</th><th>Cadastrou</th><th>Assumiu da IA</th><th>Carteira</th><th>Viraram cliente</th><th>Conversão da carteira</th><th>Tempo médio</th><th>Situação</th>${bonus ? '<th>Rematrículas<span class="sub">no Bônus</span></th><th>Renovações<span class="sub">no Bônus</span></th>' : ''}</tr></thead>`;
  const cols = bonus ? 10 : 8;
  const extra = (p) => (bonus ? `<td>${celRemRen(doBonus.get(p), 'rematriculas', rr, t, antDe(p))}</td><td>${celRemRen(doBonus.get(p), 'renovacoes', rr, t, antDe(p))}</td>` : '');
  const soBonus = sobrando.map((b) => `<tr><td class="nome">${esc(b.nome)}<span class="sub">sem carteira neste mês</span></td><td colspan="7" class="dica">—</td>
    <td>${celRemRen(b, 'rematriculas', rr, t, antSobrando(b))}</td><td>${celRemRen(b, 'renovacoes', rr, t, antSobrando(b))}</td></tr>`).join('');
  return `<h3 style="margin:18px 0 8px">Consultoras — conversão da carteira de cada uma</h3>
    ${pessoas.length ? `<div class="tabela-wrap"><table class="tabela">${cab}<tbody>${linhasPessoas(pessoas, nv, t, extra, cols)}</tbody></table></div>` : ''}
    ${outras.length || soBonus ? `<details class="como-ler"><summary>Sem carteira neste mês ou fora da equipe (${outras.length + sobrando.length})</summary>
      <div class="tabela-wrap"><table class="tabela">${cab}<tbody>${linhasPessoas(outras, nv, t, extra, cols)}${soBonus}</tbody></table></div></details>` : ''}
    <p class="dica">Carteira = o que ela cadastrou + os contatos da IA que ela assumiu. Padrão = conversão das carteiras de todas juntas (${pctTxt(padrao)}), com 10 pontos de folga para cima ou para baixo. Com menos de ${MIN_CADASTROS} cadastros no mês a % ainda não é avaliada.
      Embaixo de cada número, "vs" = o mesmo número em ${esc(rotuloAnt)}; a seta da conversão (em pontos) só aparece com ${MIN_CADASTROS} cadastros ou mais nos dois meses.</p>
    ${bonus ? notaRemRen(rr, bonus.semDona, t, rrAnt) : rr?.erro ? '<p class="dica">⚠️ Rematrículas e renovações no Bônus: não consegui ler o Bônus agora, por isso as duas colunas não aparecem. Abra a tela de novo daqui a pouco.</p>' : ''}`;
}

// Célula de rematrículas/renovações do Bônus: o número abre a lista dos alunos (N linhas para o número N); embaixo, os upgrades
// que entram nas renovações e os contratos de valor zerado que esperam a decisão do coordenador
function celRemRen(b, grupo, rr, t, ant = null) {
  if (!rr.publicado_em) return '<span class="dica">—</span>';
  const n = b ? b[grupo].length : 0, esp = b ? b.esperando[grupo].length : 0;
  const d = { rr: grupo, rrp: b?.chave ?? '', rrt: t.unidades.join(',') };
  const subs = [];
  if (grupo === 'renovacoes' && b?.upgrades) subs.push(`inclui ${numLista(b.upgrades, { ...d, rru: '1' })} upgrade${b.upgrades === 1 ? '' : 's'}`);   // (11/12) abre só os upgrades
  if (esp) subs.push(`+${numLista(esp, { ...d, rre: '1' })} esperando decisão`);
  // (11/12/2026) o mesmo número no Bônus do mês passado até o mesmo dia (rra = abre a lista do mês passado)
  if (ant) subs.push(`vs ${numLista(ant.p ? ant.p[grupo].length : 0, { rr: grupo, rrp: ant.p?.chave ?? '', rrt: t.unidades.join(','), rra: '1' })}`);
  return `<b>${numLista(n, d)}</b>${subs.map((s) => `<span class="sub">${s}</span>`).join('')}`;
}

function notaRemRen(rr, semDona, t, rrAnt = null) {
  if (!rr.publicado_em) return `<p class="dica">Rematrículas e renovações no Bônus: o Bônus de ${esc(rr.mes)} não foi publicado, então não há o que mostrar neste mês.</p>`;
  const nr = semDona.rematriculas.length, nv = semDona.renovacoes.length;
  const d = { rrp: '', rrs: '1', rrt: t.unidades.join(',') };
  const sem = nr || nv ? ` <b>Sem dona no Bônus:</b> ${[nr ? `${numLista(nr, { ...d, rr: 'rematriculas' })} rematrícula${nr === 1 ? '' : 's'}` : '', nv ? `${numLista(nv, { ...d, rr: 'renovacoes' })} renovaç${nv === 1 ? 'ão' : 'ões'}` : ''].filter(Boolean).join(' e ')} — ficam fora da conta de todas até ter uma dona. <a href="#/bonus">Abrir o Bônus →</a>` : '';
  return `<p class="dica">Rematrículas e renovações no Bônus: as que valem no Bônus de cada uma, as mesmas da página do Bônus. Renovação que o Bônus não paga (como a automática do DCC) não entra; upgrade entra nas renovações; contrato com valor zerado só conta depois do "vale" do coordenador no Bônus.
    É uma conta diferente do quadro Rematrículas lá em cima, que soma todo ex-aluno que voltou na EVO. Bônus atualizado em ${esc(dataHora(rr.publicado_em).replace(', ', ' às '))} (toda madrugada): a venda de hoje aparece amanhã.
    ${rrAnt?.erro ? 'Não consegui ler o Bônus do mês passado agora: as duas colunas ficam sem o "vs".' : rrAnt ? `"vs" = o Bônus de ${esc(String(rrAnt.mes).split('/')[0].toLowerCase())}${rrAnt.ate ? ` até o dia ${esc(rrAnt.ate)}` : ''}.` : 'O mês passado não tem Bônus publicado: as duas colunas ficam sem o "vs".'}${sem}</p>`;
}

// a janela de quem está no número de rematrículas/renovações (já veio com a tela: nada a buscar)
function abrirRemRen(b, rr, r) {
  const d = b.dataset;
  const unidades = String(d.rrt || '').split(',').filter(Boolean);
  const contagem = contarPorPessoa(rr, unidades.length ? unidades : null);
  const p = d.rrs ? contagem.semDona : contagem.pessoas.find((x) => x.chave === d.rrp);
  if (!p) return;
  const linhas = d.rre ? p.esperando[d.rr] : d.rru ? p[d.rr].filter((l) => tipoDaLinha(l) === 'upgrade') : p[d.rr];
  const nomes = new Map(r.times.flatMap((x) => (x.por_unidade?.length ? x.por_unidade.map((u) => [u.id, curtoU(u.nome)]) : x.unidades.map((u) => [u, x.nome]))));
  const quem = d.rrs ? 'sem dona' : String(p.nome).split(' ')[0];
  const ate = rr.ate ? ` até o dia ${rr.ate}` : '';   // o mês passado cortado no mesmo dia (o "vs")
  const mes = `${String(rr.mes || '').split('/')[0].toLowerCase()}${ate}`;
  const titulo = `${d.rru ? 'Upgrades (entram nas renovações)' : d.rr === 'rematriculas' ? 'Rematrículas' : 'Renovações'}${d.rre ? ' esperando decisão' : ''} — ${quem} (${rr.mes}${ate})`;
  mostrarLista(titulo, {
    resumo: d.rru ? `${linhas.length} upgrade${linhas.length === 1 ? '' : 's'} de ${quem} em ${mes}: o Bônus conta junto com as renovações dela (as mesmas da página do Bônus).`
      : resumoRemRen(linhas.length, d.rr, { quem, mes, esperando: !!d.rre, semDona: !!d.rrs, upgrades: d.rre || d.rrs || d.rr !== 'renovacoes' ? 0 : p.upgrades }),
    cab: CAB_REM_REN, linhas: linhasRemRen(linhas, (u) => nomes.get(u) || u), arquivo: `${nomeArquivo(titulo)}.csv`, daEvo: false,
  });
}

// (11/12/2026, Kaique: "compara tudo") embaixo de cada número, o mesmo número no mesmo período do mês passado: "vs N" sem % (por
// consultora os números são pequenos e a % assusta à toa) e clicável como o de cima; seta (em pontos) só na conversão e só com
// MIN_CADASTROS ou mais nos dois meses (p.tend). A coluna "Mês anterior" virou o "vs" da conversão. O 💡 ganha a frase do mês passado.
function linhasPessoas(pessoas, nv, t, extra = () => '', cols = 8) {
  const vs = (n, cv, filtro) => `<span class="sub">vs ${nv(n || 0, cv, t.unidades, { ...filtro, per: 'anterior' })}</span>`;
  return `${pessoas.map((p) => {
      const [cor, rot] = SELO[p.status];
      const b = p.anterior || {};
      const frase = fraseMesPassado(p);
      return `<tr><td class="nome">${esc(p.nome)}${p.ativa ? '' : '<span class="sub">fora da equipe</span>'}</td>
        <td>${nv(p.atual.cadastros - (p.atual.da_ia || 0), 'oportunidades', t.unidades, { dono: p.evo, origem: 'propria' })}${vs((b.cadastros || 0) - (b.da_ia || 0), 'oportunidades', { dono: p.evo, origem: 'propria' })}</td><td>${nv(p.atual.da_ia, 'oportunidades', t.unidades, { dono: p.evo, origem: 'ia' })}${p.atual.da_ia ? `<span class="sub">${nv(p.atual.da_ia_vendas, 'vendas', t.unidades, { dono: p.evo, origem: 'ia' })} ${p.atual.da_ia_vendas === 1 ? 'virou' : 'viraram'} cliente</span>` : ''}${vs(b.da_ia, 'oportunidades', { dono: p.evo, origem: 'ia' })}</td>
        <td><b>${nv(p.atual.cadastros, 'oportunidades', t.unidades, { dono: p.evo })}</b>${vs(b.cadastros, 'oportunidades', { dono: p.evo })}</td><td>${nv(p.atual.vendas, 'vendas', t.unidades, { dono: p.evo })}${p.atual.futuras ? `<span class="sub">+${nv(p.atual.futuras, 'futuras', t.unidades, { dono: p.evo })} depois</span>` : ''}${vs(b.vendas, 'vendas', { dono: p.evo })}</td>
        <td><b>${pctTxt(p.taxa)}</b><span class="sub">${p.tend ? `${seta(p.taxa, p.taxaAnt, { pontos: true })} ` : ''}vs ${pctTxt(p.taxaAnt)}</span></td>
        <td>${p.atual.tempo_medio == null ? '—' : `${num(p.atual.tempo_medio)} d`}${b.tempo_medio == null ? '' : `<span class="sub">vs ${num(b.tempo_medio)} d</span>`}</td>
        <td><span class="selo ${cor}">${rot}</span></td>${extra(p)}</tr>
        <tr><td colspan="${cols}" class="dica" style="padding-top:0">💡 ${esc(p.diagnostico)}${frase ? ` ${esc(frase)}` : ''}</td></tr>`;
    }).join('')}`;
}

// Aulas experimentais por professor: quantos interessados fizeram a experimental com ele e quantos viraram cliente (até 30 dias)
function professores(p) {
  if (!p.professores?.length) return p.lido_desde ? '' : '<p class="dica">Experimentais por professor: carregando a agenda da EVO.</p>';
  return `<h3 style="margin:18px 0 8px">Experimentais por professor</h3>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Professor</th><th>Experimentais</th><th>Viraram cliente</th><th>Conversão</th><th>Mês anterior</th><th>Dias até fechar</th></tr></thead><tbody>
    ${p.professores.map((x) => {
      const taxa = pct(x.convertidas, x.experimentais), ant = x.anterior ? pct(x.anterior.convertidas, x.anterior.experimentais) : null;
      return `<tr><td class="nome">${esc(x.nome)}</td><td>${x.experimentais}</td><td>${x.convertidas}</td><td><b>${pctTxt(taxa)}</b></td>
        <td>${x.anterior ? `${x.anterior.experimentais} exp. · ${pctTxt(ant)}` : '—'}</td><td>${x.dias_ate_fechar == null ? '—' : `${num(x.dias_ate_fechar)} d`}</td></tr>`;
    }).join('')}
    </tbody></table></div>
    <p class="dica">Experimental = interessado inscrito numa aula experimental da agenda da EVO; virou cliente = matrícula em até 30 dias depois da aula. Agenda lida desde ${dataCurta(p.lido_desde)}.</p>`;
}

function semanas(t, nv) {
  if (!t.semanas?.length) return '';
  const ant = t.semanas_anterior || [];
  return `<h3 style="margin:18px 0 8px">Semanas do mês</h3>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Semana</th><th>Oportunidades</th><th>Vendas</th><th>Conversão</th><th>Mesmos dias do mês anterior</th></tr></thead><tbody>
    ${t.semanas.map((w) => {
      const x = ant.find((y) => y.n === w.n);
      return `<tr><td>${w.n}ª · ${dataCurta(w.ini)} a ${dataCurta(w.fim)}</td><td>${nv(w.oportunidades, 'oportunidades', t.unidades, { sem: w.n })}</td><td>${nv(w.vendas, 'vendas', t.unidades, { sem: w.n })}</td><td><b>${pctTxt(pct(w.vendas, w.oportunidades))}</b></td>
        <td>${x ? `${dataCurta(x.ini)} a ${dataCurta(x.fim)}: ${nv(x.oportunidades, 'oportunidades', t.unidades, { sem: x.n, per: 'anterior' })} oport. · ${nv(x.vendas, 'vendas', t.unidades, { sem: x.n, per: 'anterior' })} vendas · <b>${pctTxt(pct(x.vendas, x.oportunidades))}</b>` : '—'}</td></tr>`;
    }).join('')}
    </tbody></table></div>
    <p class="dica">As 4 semanas do Bônus: os dias soltos do começo do mês entram na 1ª semana e os do fim, na 4ª. Por isso a 1ª e a 4ª podem ter
      mais ou menos dias que as outras — compare a conversão (%), não a quantidade.</p>`;
}
