// Cartão "Bônus dos professores — <mês>" na tela Professores (07/12/2026; desenho docs/specs/2026-12-03-bonus-professores-design.md,
// seções 6 e 7). Só com o bônus ligado na academia. Por professor: se tem usuário, experimentais, compras no dia, %, régua e R$;
// a linha "Sem professor na agenda" e o total. Todo número de pessoas abre a lista com exatamente N linhas (nomes da EVO na hora).
// Logo abaixo, o que espera o coordenador: contestações dos professores e contratos ainda não lidos (Vale / Não vale). "Ver o painel"
// abre a tela do professor só para olhar; a planilha é a de pagar (professor, compras e R$).
// Dados: professores_bonus_gestor (312) e a função professores-bonus-nomes. Textos: professor-regras.js.
// 07/12/2026 (Kaique: "acho que o dos professores tem que ser separado ali da recepção, né? Então talvez ser bônus recepção, bônus professores"): o cartão saiu da tela Professores e mora na tela Bônus professores (telas/bonus-professores.js).
// Mês antes do início do bônus: simulação — o R$ "se valesse" por professor e no total, sem a planilha de pagar.
// 14/12/2026 (Kaique: "o baixar planilha para pagamento dos professores ... está muito simples, muito feia ... Algo parecido com os
// relatórios que a gente tinha de pagamento das meninas da recepção"): o botão principal virou o Relatório de pagamento (documento
// A4 com os nomes da EVO; relatorio-pagamento-professores.js); a planilha de antes continua no segundo botão.
import * as dados from '../dados.js?v=20261224223836';
import { esc, modal, toast, erro, carregando } from '../ui.js?v=20261224223836';
import { gerarRelatorioPagamento } from '../relatorio-pagamento-professores.js?v=20261224223836';
import { brl, mesNome, situacaoTexto, linhasGestor, linhasPlanilha, bonusValeNoMes, grupoSituacao } from '../professor-regras.js?v=20261224223836';
import { numLista, abrirLista, baixarCsv, nomeArquivo } from './_pessoas.js?v=20261224223836';

const dm = (d) => (d ? `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}` : '');
const hh = (h) => (h ? String(h).slice(0, 5).replace(':', 'h') : '');
const plural = (n, um, varios) => `${n} ${Number(n) === 1 ? um : varios}`;
const CAB = ['Código EVO', 'Nome', 'Unidade', 'Data', 'Hora', 'Atividade', 'Professor', 'Situação'];
const TITULOS = { experimentais: 'Experimentais', compras: 'Compras no mesmo dia', pendentes: 'Pendentes', sem_professor: 'Experimentais sem professor na agenda',
  sem_professor_compras: 'Compras no dia sem professor na agenda', depois: 'Fecharam depois do dia (não pagam)',
  nao: 'Não fecharam (ou fecharam e cancelaram no mês)', candidatos: 'Quem teve aula, presença, cadastro ou compra no dia' };
const TIPO = { nao_foi_minha: 'Esta não foi minha', faltou: 'Faltou uma experimental minha' };

export async function carregar(mes) {
  try { return await dados.professoresBonusGestor(mes); } catch { return null; }
}

// HTML do cartão (vazio = o bônus não está ligado nesta academia, ou o banco não respondeu)
export function cartao(g, ctx) {
  if (!g?.ligado) return '';
  const nomeUni = (id) => ctx.nomeUnidade(id).replace('Positiva ', '');
  const v = linhasGestor(g, ctx.unidade || '');
  const regua = !!g.cfg?.regua_ligada;
  const mes = mesNome(g.mes);
  const status = !g.ativo ? `simulação: o bônus começa em ${mesNome(g.cfg?.inicio)}`
    : g.fechado_em ? `fechado em ${dm(String(g.fechado_em).slice(0, 10))}` : 'prévia até o fechamento (dia 11)';
  const n = (num, lista, extra = {}) => numLista(num, { bl: lista, ...extra });
  const linhas = v.professores.map((p) => {
    const u = p.usuario;
    const porUnidade = !ctx.unidade && p.unidades.length > 1 ? `<span class="sub">${p.unidades.map((x) =>
      `${esc(nomeUni(x.u))}: ${n(x.experimentais, 'experimentais', { prof: p.professor, un: x.u })} exp. · ${n(x.compras, 'compras', { prof: p.professor, un: x.u })} no dia`).join(' · ')}</span>` : '';
    return `<tr>
      <td class="nome">${esc(p.professor)}<span class="sub">${u ? (u.ativo ? 'tem usuário' : 'usuário desativado') : 'sem usuário'}</span>${porUnidade}</td>
      <td>${n(p.experimentais, 'experimentais', { prof: p.professor, un: ctx.unidade || '' })}</td>
      <td>${n(p.compras, 'compras', { prof: p.professor, un: ctx.unidade || '' })}</td>
      <td>${n(p.depois || 0, 'depois', { prof: p.professor, un: ctx.unidade || '' })}</td>
      <td>${n(p.nao || 0, 'nao', { prof: p.professor, un: ctx.unidade || '' })}</td>
      <td>${p.pct == null ? '—' : `${p.pct}%`}${regua || p.perdeu_ponto ? `<span class="sub">${p.perdeu_ponto ? 'perdeu os prêmios no ponto' : p.passa ? '✓ bateu a régua' : 'abaixo da régua'}</span>` : ''}</td>
      <td>${g.ativo ? `<b>${esc(brl(p.total))}</b>` : `<b style="color:var(--mid)">${esc(brl(p.seria))}</b><span class="sub">se valesse</span>`}${p.pendentes ? `<span class="sub">pendente: ${n(p.pendentes, 'pendentes', { prof: p.professor, un: ctx.unidade || '' })}</span>` : ''}</td>
      <td class="acoes"><button class="btn sec" style="padding:6px 10px;font-size:12px" data-ver-prof="${esc(p.professor)}">Ver o painel</button></td>
    </tr>`;
  }).join('');
  const sem = v.sem.experimentais ? `<tr><td class="nome">Sem professor na agenda<span class="sub">não entra no bônus de ninguém</span></td>
      <td>${n(v.sem.experimentais, 'sem_professor', { un: ctx.unidade || '' })}</td><td>${n(v.sem.compras, 'sem_professor_compras', { un: ctx.unidade || '' })}</td><td></td><td></td>
      <td></td><td>—</td><td></td></tr>` : '';
  const abertas = (g.contestacoes || []).filter((c) => c.status === 'aberta' && (!ctx.unidade || c.unidade === ctx.unidade));
  const decididas = (g.contestacoes || []).filter((c) => c.status !== 'aberta' && (!ctx.unidade || c.unidade === ctx.unidade));
  const planos = (g.planos || []).filter((x) => !ctx.unidade || x.unidade === ctx.unidade);
  const planosAbertos = planos.filter((x) => !x.decidido);
  const contestacao = (c) => `<div class="linha-info" style="align-items:flex-start"><span style="color:var(--dark)">
      <b style="display:inline">${esc(c.professor)}</b> · ${esc(TIPO[c.tipo] || c.tipo)} · ${esc(nomeUni(c.unidade))} ${esc(dm(c.data))}${c.hora ? ` ${esc(hh(c.hora))}` : ''}${c.id_prospect ? ` · código ${esc(c.id_prospect)}` : ''}
      ${c.texto ? `<small style="display:block;color:var(--mid);font-weight:500">"${esc(c.texto)}"</small>` : ''}${c.professor_certo ? `<small style="display:block;color:var(--mid);font-weight:500">Quem deu a aula, segundo ele: ${esc(c.professor_certo)}</small>` : ''}
      ${c.status !== 'aberta' ? `<small style="display:block;color:var(--mid);font-weight:500">${c.status === 'vale' ? `Vale${c.decisao_professor ? ` · foi para ${esc(c.decisao_professor)}` : ''}${c.decisao_id_prospect ? ` · código ${esc(c.decisao_id_prospect)}` : ''}` : `Não vale: ${esc(c.motivo || '')}`}</small>` : ''}</span>
      ${c.status === 'aberta' ? (c.pode_decidir ? `<span class="linha-acoes" style="flex:none"><button class="btn verde" style="padding:6px 12px;font-size:12px" data-decidir="${esc(c.id)}" data-vale="1">Vale</button>
        <button class="btn sec" style="padding:6px 12px;font-size:12px" data-decidir="${esc(c.id)}" data-vale="0">Não vale</button></span>` : '<span class="dica">o coordenador da unidade decide</span>')
        : `<span class="selo ${c.status === 'vale' ? 'verde' : 'cinza'}">${c.status === 'vale' ? 'Vale' : 'Não vale'}</span>`}</div>`;
  const plano = (x) => `<div class="linha-info"><span style="color:var(--dark)"><b style="display:inline">${esc(x.professor || 'sem professor')}</b> · ${esc(nomeUni(x.unidade))} ${esc(dm(x.data))}${x.hora ? ` ${esc(hh(x.hora))}` : ''} · código ${esc(x.id_prospect)}
      <small style="display:block;color:var(--mid);font-weight:500">Comprou no dia, mas o plano ainda não foi lido da EVO: Vale = paga; Não vale = fica fora (ex.: Gympass/convênio).</small></span>
      <span class="linha-acoes" style="flex:none"><button class="btn verde" style="padding:6px 12px;font-size:12px" data-plano="${esc(x.unidade)}|${esc(x.id_prospect)}|${esc(String(x.data).slice(0, 10))}" data-vale="1">Vale</button>
      <button class="btn sec" style="padding:6px 12px;font-size:12px" data-plano="${esc(x.unidade)}|${esc(x.id_prospect)}|${esc(String(x.data).slice(0, 10))}" data-vale="0">Não vale</button></span></div>`;

  // 331: a conferência do mês (dia 1º ao 10): cada professor contesta pelo painel dele, e só com login
  const janelaAberta = !!(g.ativo && g.janela?.aberta && g.janela.mes === g.mes);
  const semLogin = v.professores.filter((p) => !p.usuario?.ativo).length;
  return `<div class="cartao" id="bonus-prof">
    <h2>Bônus dos professores — ${esc(mes)} <span class="selo ${g.fechado_em ? 'verde' : 'azul'}" style="text-transform:none;letter-spacing:0">${esc(status)}</span>
      ${g.ativo ? `<span class="mais"><button class="btn" style="padding:6px 10px;font-size:12px" id="bp-relatorio" ${v.professores.length ? '' : 'disabled'}>📄 Relatório de pagamento</button>
        <button class="btn sec" style="padding:6px 10px;font-size:12px" id="bp-planilha" ${v.professores.length ? '' : 'disabled'}>Baixar planilha</button></span>` : ''}</h2>
    ${g.ativo ? '' : `<div class="faixa" style="display:block;margin-bottom:12px"><b>Simulação: ${esc(mes)} não é pago.</b> O bônus dos professores começa em ${esc(mesNome(g.cfg?.inicio))}.
      Se valesse em ${esc(mes)}, seriam <b style="display:inline">${esc(brl(v.seria))}</b> (abaixo, por professor).${g.janela?.aberta && g.janela.mes === g.mes ? ` Para pagar ${esc(mes)} também, ${ctx.ehSuper
        ? 'mude "Vale a partir de" em <a href="#/configuracoes/professores">Configurações → Professores</a>'
        : 'o gestor da academia muda "Vale a partir de" em Configurações → Professores'}: o mês passa a valer, os professores contestam até ${esc(dm(g.janela.ate))} e o valor fecha no dia 11.` : ''}</div>`}
    ${janelaAberta ? `<div class="faixa" style="display:block;margin-bottom:12px;background:#F4F7FB;border-color:#D8E1EC;color:var(--dark)"><b>Conferência de ${esc(mes)}: aberta até ${esc(dm(g.janela.ate))}.</b>
      Cada professor confere os alunos dele e contesta pelo painel dele ("Esta não foi minha" e "Faltou uma experimental minha"); você decide aqui embaixo.
      ${semLogin ? `${semLogin === v.professores.length ? 'Nenhum professor tem login ainda' : `${plural(semLogin, 'professor ainda não tem', 'professores ainda não têm')} login`}: sem login, ele não consegue contestar.
        ${ctx.ehSuper ? '<a href="#/configuracoes/usuarios">Criar o login em Configurações → Usuários</a> (papel Professor).' : 'Peça ao gestor da academia para criar o login (Configurações → Usuários, papel Professor).'}` : 'Todos os professores têm login.'}</div>` : ''}
    ${abertas.length || planosAbertos.length ? `<div class="faixa" style="display:block;margin-bottom:12px"><b>Esperando você: ${[abertas.length ? plural(abertas.length, 'contestação', 'contestações') : '', planosAbertos.length ? plural(planosAbertos.length, 'plano não lido', 'planos não lidos') : ''].filter(Boolean).join(' e ')}</b>
      Enquanto você não decide, fica em R$ 0 e aparece como "pendente" no relatório de pagamento; o professor vê a resposta no painel dele.</div>` : ''}
    <p class="dica" style="margin-bottom:10px">Paga ${esc(brl(g.cfg?.valor))} por compra no mesmo dia da aula experimental${regua ? `, para quem faz pelo menos ${esc(g.cfg?.regua_pct)}% de fechamento no dia (somando as unidades)` : ''}.${g.corte_ponto ? ' Quem perde todos os prêmios do regulamento no ponto do mês (3 atrasos ou 3 esquecimentos) fica sem o bônus do mês.' : ''}
      ${g.janela?.aberta && bonusValeNoMes(g.cfg, g.janela.mes) ? `Os professores conferem ${esc(mesNome(g.janela.mes))} e contestam pelo painel deles até ${esc(dm(g.janela.ate))}.` : ''}</p>
    ${linhas || sem ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Professor</th><th>Experimentais</th><th>Fechou no dia</th><th>Fechou depois</th><th>Não fechou</th><th>% no dia</th><th>${g.ativo ? 'Bônus' : 'Se valesse'}</th><th></th></tr></thead>
      <tbody>${linhas}${sem}<tr><td class="nome">Total do mês</td><td></td><td></td><td></td><td></td><td></td><td><b>${esc(brl(g.ativo ? v.total : v.seria))}</b>${g.ativo ? '' : '<span class="sub">se valesse</span>'}</td><td></td></tr></tbody></table></div>`
      : '<div class="vazio">Nenhuma experimental com professor neste mês ainda.</div>'}
    ${abertas.length || planosAbertos.length || decididas.length ? `<h2 style="margin-top:18px">Contestações e planos não lidos</h2>
      ${abertas.map(contestacao).join('')}${planosAbertos.map(plano).join('')}${decididas.map(contestacao).join('')}` : ''}
    ${g.abertas_outros_meses ? `<p class="dica" style="margin-top:8px">${plural(g.abertas_outros_meses, 'contestação aberta', 'contestações abertas')} de outro mês: escolha o mês acima.</p>` : ''}
  </div>`;
}

// liga os botões do cartão; depois de uma decisão, recarrega a tela (de novo()).
export function ligar(el, g, ctx, deNovo) {
  const box = el.querySelector('#bonus-prof');
  if (!box) return;
  const nomeUni = (id) => ctx.nomeUnidade(id).replace('Positiva ', '');
  box.querySelectorAll('.num-lista[data-bl]').forEach((b) => b.addEventListener('click', () => {
    const { bl: lista, prof, un } = b.dataset;
    const titulo = `${TITULOS[lista] || 'Lista'}${prof ? ` · ${prof}` : ''}${un ? ` · ${nomeUni(un)}` : ''} · ${mesNome(g.mes)}`;
    abrirLista(titulo, async () => {
      // 331: fechou depois / não fechou saem da lista "todas" do professor, separadas aqui pela situação (mesmo filtro das contagens)
      const separar = { depois: 'depois', nao: 'nao' }[lista];
      const r = await dados.professoresBonusNomes({ mes: g.mes, lista: separar ? 'todas' : lista, professor: prof || null, unidade: un || null });
      const ls = (r.interessados || []).filter((x) => !separar || grupoSituacao(x.situacao) === separar);
      return { resumo: `${plural(ls.length, 'pessoa', 'pessoas')} nesta lista.`, aviso: r.aviso || '', cab: CAB,
        linhas: ls.map((x) => [String(x.id_prospect ?? '—'), x.nome || '—', nomeUni(x.unidade), dm(x.data), hh(x.hora), x.atividade || '—',
          x.professor || '—', situacaoTexto(x.situacao, x.parte, 0).texto]),
        arquivo: `${nomeArquivo(titulo)}.csv` };
    }, 'Buscando os nomes na EVO…');
  }));
  box.querySelectorAll('[data-ver-prof]').forEach((b) => b.addEventListener('click', () => ctx.verComoProfessor?.(b.dataset.verProf)));
  // o relatório abre numa janela nova já no clique (senão o navegador bloqueia) e busca os nomes na EVO lá dentro
  box.querySelector('#bp-relatorio')?.addEventListener('click', async (e) => {
    const b = e.currentTarget;
    if (b.dataset.gerando) return;
    b.dataset.gerando = '1';
    const antes = b.innerHTML;
    b.innerHTML = carregando('Gerando o relatório…', 'mini');
    try {
      await gerarRelatorioPagamento({ g, ctx, buscarGestor: dados.professoresBonusGestor, buscarNomes: dados.professoresBonusNomes,
        buscarCodigos: dados.professoresBonusLista, buscarConta: dados.minhaConta, avisar: (t) => toast(t, 'erro') });
    } catch (er) { erro(er); } finally { delete b.dataset.gerando; b.innerHTML = antes; }
  });
  box.querySelector('#bp-planilha')?.addEventListener('click', () => {
    const v = linhasGestor(g, ctx.unidade || '');
    baixarCsv(linhasPlanilha({ professores: v.professores, total: v.total }), `${nomeArquivo(`bonus professores ${mesNome(g.mes)} ${String(g.mes).slice(0, 4)}${ctx.unidade ? ` ${nomeUni(ctx.unidade)}` : ''}`)}.csv`);
  });
  box.querySelectorAll('[data-decidir]').forEach((b) => b.addEventListener('click', async () => {
    const c = (g.contestacoes || []).find((x) => x.id === b.dataset.decidir);
    if (c && await decidir(c, b.dataset.vale === '1', g, ctx)) deNovo();
  }));
  box.querySelectorAll('[data-plano]').forEach((b) => b.addEventListener('click', async () => {
    const [unidade, idProspect, data] = b.dataset.plano.split('|');
    if (await decidirPlano({ mes: g.mes, unidade, idProspect, data }, b.dataset.vale === '1')) deNovo();
  }));
}

async function decidir(c, vale, g, ctx) {
  const nomeUni = (id) => ctx.nomeUnidade(id).replace('Positiva ', '');
  const cab = `<p><b>${esc(c.professor)}</b> · ${esc(TIPO[c.tipo] || c.tipo)} · ${esc(nomeUni(c.unidade))} ${esc(dm(c.data))}${c.hora ? ` ${esc(hh(c.hora))}` : ''}</p>
    ${c.texto ? `<p class="dica" style="margin-top:4px">"${esc(c.texto)}"</p>` : ''}`;
  if (!vale) {
    const r = await modal('Não vale', `${cab}<label class="campo" style="margin-top:10px">Motivo (o professor vai ler)<input class="ctrl" id="d-motivo" maxlength="300" placeholder="Ex.: a aula foi sua na agenda da EVO"></label>`,
      { acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Não vale', valor: 'ok' }], ler: true });
    if (r?.valor !== 'ok') return false;
    if (!String(r.campos['d-motivo'] || '').trim()) { toast('Escreva o motivo: o professor vai ler.', 'erro'); return false; }
    return enviar(() => dados.professoresBonusDecidir(c.id, false, { motivo: r.campos['d-motivo'] }));
  }
  if (c.tipo === 'nao_foi_minha') {
    let nomes = [];
    try { nomes = (await dados.professoresDaAgenda()).map((x) => x.professor).filter((x) => x.toUpperCase() !== String(c.professor).toUpperCase()); } catch { /* sem a lista: fica sem professor */ }
    const r = await modal('Vale: a experimental sai da conta dele', `${cab}
      <label class="campo" style="margin-top:10px">Para quem vai (quem deu a aula)<select class="ctrl" id="d-prof"><option value="">Ninguém (fica sem professor)</option>
        ${nomes.map((x) => `<option value="${esc(x)}" ${String(c.professor_certo || '').toUpperCase() === x.toUpperCase() ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
      <label class="campo" style="margin-top:10px">Observação (opcional)<input class="ctrl" id="d-motivo" maxlength="300"></label>`,
    { acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Vale', classe: 'verde', valor: 'ok' }], ler: true });
    if (r?.valor !== 'ok') return false;
    return enviar(() => dados.professoresBonusDecidir(c.id, true, { professor: r.campos['d-prof'] || null, motivo: r.campos['d-motivo'] }));
  }
  // "Faltou": o coordenador confirma quem foi pela EVO; a lista do dia ajuda (aula, presença, cadastro ou compra naquele dia)
  for (;;) {
    const r = await modal('Vale: a experimental entra na conta dele', `${cab}
      <label class="campo" style="margin-top:10px">Código EVO da pessoa que fez a aula<input class="ctrl" id="d-codigo" inputmode="numeric" maxlength="12" value="${esc(c.id_prospect || '')}"></label>
      <p class="dica" style="margin-top:6px">Se pagar no mesmo dia, entra no bônus dele. Não sabe o código? Veja quem esteve na unidade nesse dia.</p>
      <label class="campo" style="margin-top:10px">Observação (opcional)<input class="ctrl" id="d-motivo" maxlength="300"></label>`,
    { acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Ver quem esteve no dia', classe: 'sec', valor: 'lista' }, { rotulo: 'Vale', classe: 'verde', valor: 'ok' }], ler: true });
    if (r?.valor === 'lista') {
      const titulo = `${TITULOS.candidatos} · ${nomeUni(c.unidade)} ${dm(c.data)}`;
      await abrirLista(titulo, async () => {
        const x = await dados.professoresBonusNomes({ mes: g.mes, lista: 'candidatos', unidade: c.unidade, data: String(c.data).slice(0, 10) });
        const ls = x.interessados || [];
        return { resumo: `${plural(ls.length, 'pessoa', 'pessoas')} nesse dia. Copie o código de quem fez a aula.`, aviso: x.aviso || '',
          cab: ['Código EVO', 'Nome', 'Hora', 'Atividade', 'Professor', 'O que houve'],
          linhas: ls.map((y) => [String(y.id_prospect ?? '—'), y.nome || '—', hh(y.hora), y.atividade || '—', y.professor || '—', y.situacao || '—']),
          arquivo: `${nomeArquivo(titulo)}.csv` };
      }, 'Buscando os nomes na EVO…');
      continue;
    }
    if (r?.valor !== 'ok') return false;
    const codigo = String(r.campos['d-codigo'] || '').replace(/\D/g, '');
    if (!codigo) { toast('Informe o código EVO de quem fez a aula.', 'erro'); continue; }
    return enviar(() => dados.professoresBonusDecidir(c.id, true, { idProspect: codigo, motivo: r.campos['d-motivo'] }));
  }
}

async function decidirPlano(x, vale) {
  let motivo = null;
  if (!vale) {
    const r = await modal('Não vale', `<p>Código ${esc(x.idProspect)} · ${esc(dm(x.data))}</p>
      <label class="campo" style="margin-top:10px">Motivo (opcional)<input class="ctrl" id="d-motivo" maxlength="300" placeholder="Ex.: plano Gympass"></label>`,
    { acoes: [{ rotulo: 'Cancelar', classe: 'sec', valor: null }, { rotulo: 'Não vale', valor: 'ok' }], ler: true });
    if (r?.valor !== 'ok') return false;
    motivo = r.campos['d-motivo'];
  }
  return enviar(() => dados.professoresBonusDecidirPlano({ ...x, vale, motivo }));
}

async function enviar(fn) {
  try { await fn(); toast('Decisão salva. O professor vê no painel dele.'); return true; } catch (e) { erro(e); return false; }
}
