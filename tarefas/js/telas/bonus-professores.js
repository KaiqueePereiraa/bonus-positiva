// Tela "Bônus professores" (07/12/2026, Kaique: "acho que o dos professores tem que ser separado ali da recepção, né? Então talvez ser
// bônus recepção, bônus professores"). O cartão do bônus dos professores saiu do fim da tela Professores e ganhou item próprio em
// Equipe, logo abaixo do Bônus recepção. O cartão é o mesmo (telas/_bonus-professores.js): por professor, experimentais, compras no
// dia, régua e R$; contestações e planos não lidos para decidir (Vale / Não vale); "Ver o painel" e a planilha de pagar.
// Mês: os 6 últimos, como em Professores (o aviso do Painel abre já no mês: #/bonus-professores/AAAA-MM-01). Mês antes do início do
// bônus aparece como simulação ("se valesse"), sem a planilha de pagar: ver não muda o que é pago.
// Três estados, cada um com o que fazer: não carregou (tentar de novo), desligado (onde ligar) e ligado (o cartão).
// 07/12/2026 (331; Kaique: "cadê quem são os alunos? … Tem que ter lá o nome dos alunos, para ele saber quem fechou, quem não fechou,
// para ele poder fazer a auditoria dele. Se baseia ali na questão das meninas da recepção"): embaixo do cartão, os alunos de todas as
// experimentais do mês, com o nome da EVO (buscado agora, não guardado), o professor e a situação — fechou no dia, fechou depois do dia
// (não paga) ou não fechou —, com filtro por professor e por situação e a planilha. Os nomes vêm professor por professor (lista "todas"
// de cada um e a lista "sem professor"), dois de cada vez, e aparecem conforme chegam; uma resposta que chega depois de sair da tela
// não escreve nada.
import * as dados from '../dados.js?v=20261211171622';
import { esc, nomeMesCap, carregando as logoCarregando } from '../ui.js?v=20261211171622';
import { grupoSituacao, GRUPOS_SITUACAO, situacaoTexto } from '../professor-regras.js?v=20261211171622';
import { baixarCsv, nomeArquivo, numLista, mostrarLista } from './_pessoas.js?v=20261211171622';
import * as bonusProf from './_bonus-professores.js?v=20261211171622';

let escolhido = null;
let geracao = 0;
const guardados = new Map();   // mês|unidade → linhas com nome (só nesta aba, até recarregar a página)
const dm = (d) => (d ? `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}` : '');
const hh = (h) => (h ? String(h).slice(0, 5).replace(':', 'h') : '');
const CAB = ['Aluno', 'Código EVO', 'Unidade', 'Dia', 'Hora', 'Professor', 'Situação'];

export async function render(el, ctx, [mesPedido] = []) {
  const hoje = ctx.hoje();
  const meses = [];
  for (let k = 0; k < 6; k++) { const d = new Date(`${hoje.slice(0, 7)}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - k); meses.push(d.toISOString().slice(0, 10)); }
  if (/^\d{4}-\d{2}-01$/.test(mesPedido || '') && mesPedido <= meses[0]) escolhido = mesPedido;
  escolhido ||= meses[0];
  if (!meses.includes(escolhido)) meses.push(escolhido);   // contestação antiga aberta pelo aviso do Painel: o mês dela entra na lista

  let g;
  try {
    g = await dados.professoresBonusGestor(escolhido);
  } catch {
    el.innerHTML = `<div class="cartao"><p>Não foi possível carregar o bônus dos professores. Pode ser a internet ou o servidor demorando.</p>
      <div class="linha-acoes" style="margin-top:12px"><button class="btn" id="bp-tentar">Tentar de novo</button></div></div>`;
    el.querySelector('#bp-tentar').addEventListener('click', () => render(el, ctx));
    return;
  }

  if (!g?.ligado) {
    el.innerHTML = `<div class="cartao"><h2>O bônus dos professores está desligado nesta academia</h2>
      <p class="dica" style="margin-top:6px">Ele paga um valor ao professor por aluno que compra no mesmo dia da aula experimental que ele deu
        (pela agenda da EVO). Os professores conferem e contestam pelo painel deles; você decide aqui.</p>
      <p style="margin-top:10px">${ctx.ehSuper
        ? 'Para ligar: <a href="#/configuracoes/professores">Configurações → Professores</a>, escolha o valor e o mês de início.'
        : 'Para ligar, peça ao gestor da academia: Configurações → Professores.'}</p></div>`;
    return;
  }

  const nome = (x) => nomeMesCap(+x.slice(0, 4), +x.slice(5, 7));
  el.innerHTML = `
    <div class="cartao"><div class="linha-acoes"><label class="campo">Mês<select class="ctrl" id="bp-mes">${meses.map((x) =>
      `<option value="${x}" ${x === escolhido ? 'selected' : ''}>${esc(nome(x))}</option>`).join('')}</select></label></div>
      <p class="dica" style="margin-top:8px">O bônus da equipe de vendas fica em <a href="#/bonus">Bônus recepção</a>. Retenção e aulas
        experimentais de cada professor: <a href="#/professores">Professores</a>.</p></div>
    ${bonusProf.cartao(g, ctx)}
    <div class="cartao" id="bp-alunos"></div>`;
  el.querySelector('#bp-mes').onchange = (e) => { escolhido = e.target.value; render(el, ctx); };
  // depois de uma decisão (Vale / Não vale) a situação dos alunos muda: a lista com nome é buscada de novo
  bonusProf.ligar(el, g, ctx, () => { guardados.clear(); render(el, ctx); });
  alunos(el.querySelector('#bp-alunos'), g, ctx);
}

// ── Alunos das experimentais do mês, com o nome ──
async function alunos(box, g, ctx) {
  const meu = ++geracao;
  const vivo = () => meu === geracao && box.isConnected && document.body.dataset.rota === 'bonus-professores';
  const nomeUni = (id) => ctx.nomeUnidade(id).replace('Positiva ', '');
  const un = ctx.unidade || null;
  const chave = `${g.mes}|${un || ''}`;
  const mes = nomeMesCap(+String(g.mes).slice(0, 4), +String(g.mes).slice(5, 7));
  // quem buscar: cada professor do cartão e, se houver, "sem professor na agenda"
  const semProf = Object.entries(g.sem_professor || {}).some(([u, x]) => (!un || u === un) && Number(x.experimentais) > 0);
  const pedidos = [...(g.professores || []).filter((p) => !un || p.por_unidade?.[un]).map((p) => ({ rotulo: p.professor, lista: 'todas', professor: p.professor })),
    ...(semProf ? [{ rotulo: 'Sem professor na agenda', lista: 'sem_professor', professor: null }] : [])];
  if (!pedidos.length) { box.innerHTML = `<h2>Alunos das experimentais de ${esc(mes)}</h2><div class="vazio">Nenhuma experimental neste mês ainda.</div>`; return; }

  let linhas = guardados.get(chave) || null;
  const falhas = [], avisos = new Set();
  let filtroProf = '', filtroGrupo = '';

  const nb = (n, grupo) => numLista(n, { bpg: grupo });
  const desenhar = (carregando) => {
    if (!vivo()) return;
    const todas = linhas || [];
    const conta = { dia: 0, depois: 0, nao: 0 };
    for (const l of todas) if (l.grupo in conta) conta[l.grupo] += 1;
    const vis = todas.filter((l) => (!filtroProf || (l.professor || '') === filtroProf) && (!filtroGrupo || l.grupo === filtroGrupo));
    const profs = [...new Set(todas.map((l) => l.professor || ''))].sort((a, b) => (!a) - (!b) || a.localeCompare(b));   // "sem professor" por último
    box.innerHTML = `<h2>Alunos das experimentais de ${esc(mes)} <span class="mais">
        <button class="btn sec" style="padding:6px 10px;font-size:12px" id="bp-alunos-csv" ${vis.length ? '' : 'disabled'}>Baixar planilha</button></span></h2>
      <p class="dica" style="margin-bottom:10px">${carregando ? logoCarregando(`Buscando os nomes na EVO… ${carregando}`, 'mini') : `${nb(todas.length, '')} ${todas.length === 1 ? 'experimental' : 'experimentais'}`}
        — fechou no dia: <b>${nb(conta.dia, 'dia')}</b> · fechou depois do dia (não paga): <b>${nb(conta.depois, 'depois')}</b> · não fechou: <b>${nb(conta.nao, 'nao')}</b>.
        Nomes da EVO, buscados agora e não guardados. Gympass/convênio não entra.</p>
      ${falhas.length ? `<div class="faixa" style="display:block;margin-bottom:10px">Não deu para buscar os nomes de: ${esc(falhas.join(', '))}. A EVO pode estar lenta.
        <button class="btn sec" style="padding:4px 10px;font-size:12px;margin-left:6px" id="bp-alunos-de-novo">Tentar de novo</button></div>` : ''}
      ${avisos.size ? `<p class="dica" style="margin-bottom:8px">${esc([...avisos].join(' '))}</p>` : ''}
      <div class="linha-acoes" style="margin-bottom:10px;flex-wrap:wrap">
        <label class="campo">Professor<select class="ctrl" id="bp-f-prof"><option value="">Todos</option>${profs.map((p) =>
          `<option value="${esc(p)}" ${p === filtroProf ? 'selected' : ''}>${esc(p || 'Sem professor na agenda')}</option>`).join('')}</select></label>
        <label class="campo">Situação<select class="ctrl" id="bp-f-grupo"><option value="">Todas</option>${Object.entries(GRUPOS_SITUACAO).map(([k, r]) =>
          `<option value="${k}" ${k === filtroGrupo ? 'selected' : ''}>${esc(r)} (${conta[k]})</option>`).join('')}</select></label></div>
      ${vis.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Aluno</th><th>Dia</th><th>Professor</th><th>Situação</th></tr></thead><tbody>${vis.map((l) => {
        const s = situacaoTexto(l.situacao, l.parte, 0);
        return `<tr><td class="nome">${esc(l.nome || '—')}<span class="sub">código ${esc(l.id_prospect ?? '—')}${ctx.unidade ? '' : ` · ${esc(nomeUni(l.unidade))}`}</span></td>
          <td>${esc(dm(l.data))}<span class="sub">${esc(hh(l.hora))}${l.atividade ? ` · ${esc(l.atividade)}` : ''}</span></td>
          <td>${esc(l.professor || 'sem professor')}${l.era ? `<span class="sub">veio de ${esc(l.era)}</span>` : ''}</td>
          <td><span class="selo ${s.cor}">${esc(s.texto)}</span></td></tr>`;
      }).join('')}</tbody></table></div>` : (carregando ? logoCarregando('Os nomes estão chegando…', 'medio') : '<div class="vazio">Ninguém com este filtro.</div>')}`;
    // (11/12/2026, Kaique: "Todo número de qualquer coisa tem que ser clicável") o total e cada situação abrem quem está nele
    box.querySelectorAll('button.num-lista[data-bpg]').forEach((b) => b.addEventListener('click', () => {
      const ls = todas.filter((l) => !b.dataset.bpg || l.grupo === b.dataset.bpg);
      const titulo = `Experimentais de ${mes}${b.dataset.bpg ? ` — ${GRUPOS_SITUACAO[b.dataset.bpg] || b.dataset.bpg}` : ''}`;
      mostrarLista(titulo, { resumo: `${ls.length} ${ls.length === 1 ? 'experimental' : 'experimentais'} nesta lista.`,
        cab: ['Código', 'Aluno', 'Unidade', 'Dia', 'Professor', 'Situação'],
        linhas: ls.map((l) => [String(l.id_prospect ?? '—'), l.nome || '—', nomeUni(l.unidade), dm(l.data), l.professor || 'sem professor', situacaoTexto(l.situacao, l.parte, 0).texto]),
        arquivo: `${nomeArquivo(titulo)}.csv` });
    }));
    box.querySelector('#bp-f-prof').onchange = (e) => { filtroProf = e.target.value; desenhar(carregando); };
    box.querySelector('#bp-f-grupo').onchange = (e) => { filtroGrupo = e.target.value; desenhar(carregando); };
    box.querySelector('#bp-alunos-de-novo')?.addEventListener('click', () => { guardados.delete(chave); alunos(box, g, ctx); });
    box.querySelector('#bp-alunos-csv')?.addEventListener('click', () => baixarCsv([CAB, ...vis.map((l) => [l.nome || '—', String(l.id_prospect ?? '—'),
      nomeUni(l.unidade), dm(l.data), hh(l.hora), l.professor || 'sem professor', situacaoTexto(l.situacao, l.parte, 0).texto])],
      `${nomeArquivo(`alunos experimentais ${mes}${filtroProf ? ` ${filtroProf}` : ''}`)}.csv`));
  };

  if (linhas) { desenhar(''); return; }
  linhas = [];
  let feitos = 0;
  desenhar(`0 de ${pedidos.length}`);
  const fila = [...pedidos];
  const trabalhar = async () => {
    for (let p = fila.shift(); p; p = fila.shift()) {
      try {
        const r = await dados.professoresBonusNomes({ mes: g.mes, lista: p.lista, professor: p.professor, unidade: un });
        if (r.aviso) avisos.add(r.aviso);
        for (const x of r.interessados || []) {
          const grupo = grupoSituacao(x.situacao);
          if (grupo !== 'fora') linhas.push({ ...x, grupo });
        }
      } catch { falhas.push(p.rotulo); }
      feitos += 1;
      if (!vivo()) return;
      linhas.sort((a, b) => String(a.data).localeCompare(String(b.data)) || String(a.hora || '').localeCompare(String(b.hora || '')));
      desenhar(feitos < pedidos.length ? `${feitos} de ${pedidos.length}` : '');
    }
  };
  await Promise.all([trabalhar(), trabalhar()]);
  if (vivo() && !falhas.length) guardados.set(chave, linhas);
}
