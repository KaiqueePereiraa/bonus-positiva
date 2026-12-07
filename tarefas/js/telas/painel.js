// Painel do gestor — a página única que o gestor abre todo dia (26/11/2026): o que pede ação (listas, comercial e kanban
// juntos, cada item com "o que fazer"), como está o mês por unidade e a equipe numa tabela só (contatos de hoje, carteira
// do mês e kanban). O detalhe de cada assunto fica na tela própria (Conversão da equipe, Kanban, Contatos da equipe, O que cada lista trouxe).
import { abrirResumo, linkResumo, ligarLinkResumo } from './_resumo-semana.js?v=20261207183106';
import * as dados from '../dados.js?v=20261207183106';
import { esc, vazio, barra, pct, dataHora, erro, NOMES_CONTROLE, ROTA_CONTROLE } from '../ui.js?v=20261207183106';
import { somarDias, semanaDe } from '../regras.js?v=20261207183106';

// rotinas novas que começam desligadas e precisam ser simuladas antes de ligar
const ROTINAS_NOVAS = { renovacao: 'Renovação', relacionamento: 'Relacionamento' };
import { sinais, atencao, reais, itensBonus, pendentesPorConsultora, andamentoListas, pedidoPainel, textosPainel, resumoContatos, linhasContatos, CAB_CONTATOS,
  partesDoNumero } from '../painel-regras.js?v=20261207183106';
import { separarFeitos } from '../atencao-feitos.js?v=20261207183106';
import { ordenarAtencao, dividirAtencao, MAX_ATENCAO } from '../painel-ordem.js?v=20261207183106';
import { listaVitorias, ligarPalmas, faltaAplaudir } from './_vitorias.js?v=20261207183106';
import { itensComercial, linhasMes, carteiraDe, kanbanDe, linhasSaldo, alertasDe, linhasKanban, CAB_KANBAN, CAB_COMERCIAL, linhasComercial, textosComercial,
  CAB_SALDO, linhasSaldoPessoas, textosSaldo, contatosKanbanDe, CAB_KANBAN_TODOS, linhasKanbanTodos, alertasTodos, CAB_ESPERA, linhasEspera } from '../painel-comercial.js?v=20261207183106';
import { numLista, abrirLista, mostrarLista, nomeArquivo } from './_pessoas.js?v=20261207183106';
import { avaliarUnidade, alertasProfessores, itensTreinos, chaveUM, unidadesDuas } from '../professores-regras.js?v=20261207183106';
import { itensBonusProfessores, itemPainelContato } from '../professor-regras.js?v=20261207183106';

export async function render(el, ctx) {
  const hojeIso = ctx.hoje();
  const seg = semanaDe(hojeIso).inicio;
  const [p, cfg, tarefas, hojeContatos, semana, todasVitorias, com, kb] = await Promise.all([dados.painelGestor(), dados.config().catch(() => ({})),
    dados.tarefas({ desde: somarDias(hojeIso, -21), unidade: ctx.unidade || undefined }).catch(() => []),
    dados.contatosHoje(hojeIso).catch(() => ({})),
    hojeIso > seg ? dados.desempenho(seg, somarDias(hojeIso, -1)).catch(() => []) : Promise.resolve([]),
    dados.vitoriasEquipe(7).catch(() => []),
    dados.desempenhoComercial(`${hojeIso.slice(0, 8)}01`).catch(() => null), dados.kanbanWasfit().catch(() => null)]);
  const ini3 = (() => { const d = new Date(`${hojeIso.slice(0, 7)}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - 3); return d.toISOString().slice(0, 10); })();
  const saldo = linhasSaldo(await dados.saldoMes(ini3).catch(() => []), ctx.unidade, hojeIso);   // leitura da IA de segunda (some quando não há)
  const vitorias = ctx.unidade ? todasVitorias.filter((v) => v.unidade === ctx.unidade) : todasVitorias;
  const pendentes = pendentesPorConsultora(tarefas, hojeIso);
  const semanaDe_ = Object.fromEntries(semana.map((c) => [c.id, c]));
  const desligadas = Object.entries(ROTINAS_NOVAS).filter(([id]) => cfg[`evo_auto_${id}`] !== true).map(([, nome]) => nome);
  const ativaDe = (id) => ctx.unidades.find((x) => x.id === id)?.automacao_ativa;
  const unidades = (ctx.unidade ? p.unidades.filter((u) => u.id === ctx.unidade) : p.unidades).map((u) => ({ ...u, automacao_ativa: ativaDe(u.id) }));
  const ativas = unidades.filter((u) => u.consultoras.length);
  const hora = +new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hour12: false }).format(new Date());
  const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  // professor que perde bem mais alunos que a média da unidade (Análises → Professores); 02/12/2026: e os treinos (plano E) —
  // deixa vencer, sem professor e prazo longo, um aviso por unidade e assunto
  const [prof, trein] = await Promise.all([dados.professoresPainel(`${hojeIso.slice(0, 8)}01`).catch(() => null),
    dados.professoresTreinos(`${hojeIso.slice(0, 8)}01`).catch(() => null)]);
  // "As duas": a unidade vem pela grade e pela carteira — comparação e aviso separados pelo modo (a chave antiga fica nas outras)
  const antesProf = new Map((prof?.antes || []).map((u) => [chaveUM(u), u]));
  const atualProf = (prof?.atual || []).filter((u) => !ctx.unidade || u.unidade === ctx.unidade);
  const duasProf = unidadesDuas(atualProf);
  const nomeP = (n) => String(n || '').toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
  const nomeU = (id) => ctx.nomeUnidade(id).replace('Positiva ', '').replace('Acqua ', '');
  const itensProf = alertasProfessores(atualProf.map((u) => avaliarUnidade(u, antesProf.get(chaveUM(u)))))
    .map((a) => ({ texto: `${nomeP(a.professor)} perdeu ${String(a.taxa).replace('.', ',')}% dos alunos neste mês (${nomeU(a.unidade)}${duasProf.has(a.unidade) ? (a.modo === 'grade' ? ' · natação' : ' · academia') : ''}: média ${String(a.media).replace('.', ',')}%).`,
      acao: 'Converse com o professor e veja com quem saiu o motivo da saída.', rota: '#/professores',
      chave: duasProf.has(a.unidade) ? `professor:${a.unidade}:${a.modo}:${a.professor}` : `professor:${a.unidade}:${a.professor}`, periodo: 'mes', valor: a.taxa }));
  const itensTrein = itensTreinos((trein?.unidades || []).filter((u) => !ctx.unidade || u.unidade === ctx.unidade), nomeU, trein?.mes);
  // (01/12/2026) Bônus: avisos de "minha venda não apareceu" e contratos com valor zerado esperando o coordenador
  // (07/12/2026) e as contestações dos professores e compras com o plano não lido no bônus dos professores
  // (314) e os alunos de 15 dias sem a mensagem do professor depois do prazo (lista de 15 dias do professor)
  const [pendBonus, pendProf, contProf] = await Promise.all([dados.bonusPendencias().catch(() => []), dados.professoresBonusPendencias().catch(() => []),
    dados.professoresContatoGestor().catch(() => null)]);
  const lista = [...atencao(p, unidades, hora, desligadas, ctx.ehSuper), ...itensComercial(com, kb, ctx.unidade), ...itensProf, ...itensTrein, ...(pendBonus || []).flatMap(itensBonus),
    ...itensBonusProfessores(pendProf), ...itemPainelContato(contProf)];
  const feitos = await dados.atencaoFeitos().catch(() => []);
  const mes = linhasMes(com, ctx.unidade);
  const SIT = { atencao: ['vermelho', '⚠️ Precisa de atenção'], piorando: ['laranja', '▼ Piorando'], melhorando: ['verde', '▲ Melhorando'], estavel: ['azul', '= Estável'] };
  const SEL = { acima: ['verde', 'acima'], dentro: ['azul', 'no padrão'], abaixo: ['vermelho', 'abaixo'], poucos: ['cinza', 'poucos'] };
  const pc = (v) => (v == null ? '—' : `${String(v).replace('.', ',')}%`);
  // (03/12/2026) números clicáveis: cada número de pessoas abre os contatos que formam ele (painel_pessoas; kanban do que já carregou)
  const unAtivas = ativas.map((u) => u.id).join(',');
  const cards = sinais(unidades, (n, chave) => numLista(n, { pp: chave, un: unAtivas }));
  // números da EVO (238): oportunidades/vendas (unidades da linha; dono = a chave da consultora no Comercial)
  const nc = (n, com, per, un, dono) => numLista(n, { com, per, un: (un || []).join(','), ...(dono ? { dono } : {}) });
  const todas = ativas.flatMap((u) => u.consultoras.map((c) => ({ ...c, unidade: u.nome })));

  el.innerHTML = `
    <h2 style="font-size:18px;font-weight:800">${saudacao}, ${esc((ctx.perfil.nome || '').split(' ')[0])}! <span class="dica" style="font-weight:600">${esc(ctx.unidade ? ctx.nomeUnidade(ctx.unidade) : 'Todas as unidades')}</span></h2>

    <div class="sinais">${cards.map((s) => `<div class="sinal ${s.cor}" data-rota="${s.rota}">
      <small>${esc(s.area)}</small><b>${s.titulo}</b><p>${s.texto}</p>${s.acao ? `<span class="acao">O que fazer: ${esc(s.acao)}</span>` : ''}<a class="ir" href="${s.rota}">Ver o andamento da equipe →</a></div>`).join('')}</div>

    <div class="cartao" id="atencao">${cartaoAtencao(lista, feitos, hojeIso, ctx)}</div>


    ${mes.length ? `<div class="cartao"><h2>Como está o mês <span class="selo cinza">vs mês anterior até o mesmo dia</span></h2>
      <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Unidade</th><th>Oportunidades</th><th>Vendas</th><th>Conversão</th><th>Situação</th></tr></thead><tbody>
      ${mes.map((u) => { const [cor, rot] = SIT[u.situacao]; return `<tr><td class="nome">${esc(u.nome)}</td>
        <td>${nc(u.atual?.oportunidades ?? 0, 'oportunidades', 'atual', u.unidades)}<span class="sub">antes ${nc(u.anterior?.oportunidades ?? 0, 'oportunidades', 'anterior', u.unidades)}</span></td>
        <td>${nc(u.atual?.vendas ?? 0, 'vendas', 'atual', u.unidades)}<span class="sub">antes ${nc(u.anterior?.vendas ?? 0, 'vendas', 'anterior', u.unidades)}</span></td>
        <td><b>${pc(u.taxa)}</b><span class="sub">antes ${pc(u.taxaAnt)}</span></td>
        <td><span class="selo ${cor}">${rot}</span><span class="sub">${esc(u.diagnostico)}</span></td></tr>`; }).join('')}
      </tbody></table></div>
      <p class="dica" style="margin-top:8px">Venda = cadastrou e virou cliente no mês. Detalhe por consultora, canais e funil da IA: <a href="#/comercial">Conversão da equipe →</a></p></div>` : ''}

    ${saldo.length ? quadroSaldo(saldo, ctx) : ''}

    <div class="cartao"><h2>Equipe hoje</h2>
      ${todas.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Consultora</th><th>Hoje</th><th>Pendentes</th><th>Atrasados</th><th>Último contato</th><th>Semana</th><th>Carteira do mês</th><th>Kanban</th><th></th></tr></thead><tbody>
        ${todas.map((c) => {
          const cor = !c.minimo ? 'cinza' : c.feitos_hoje >= c.minimo ? 'verde' : c.feitos_hoje * 2 >= c.minimo ? 'laranja' : 'vermelho';
          const pend = pendentes[c.id] || 0;
          const ult = hojeContatos[c.id]?.ultimo;
          const sem = semanaDe_[c.id];
          return `<tr><td class="nome">${esc(c.nome)}<span class="sub">${esc(c.unidade)}</span></td>
            <td><span class="selo ${cor}">${(() => { const h = numLista(c.feitos_hoje, { pp: 'feitos_hoje', cons: c.id }); return c.minimo ? `${h} de ${c.minimo}` : `${h} · sem mínimo`; })()}</span></td>
            <td>${pend ? numLista(pend, { pp: 'pend_cons', cons: c.id }) : '<span class="selo azul" title="Não tem nada pendente: tem tempo para uma lista extra">livre</span>'}</td>
            <td>${c.atrasados ? `<b style="color:var(--danger)">${numLista(c.atrasados, { pp: 'atrasados', cons: c.id })}</b>` : '—'}</td>
            <td>${ult ? dataHora(ult).slice(-5) : '<span class="dica">nenhum hoje</span>'}</td>
            <td>${sem?.pct != null ? `${sem.pct}% <span class="sub">mínimo em ${sem.dias_bateu} de ${sem.dias === 1 ? '1 dia' : `${sem.dias} dias`}</span>` : '<span class="dica">—</span>'}</td>
            ${(() => { const ca = carteiraDe(com, c.nome); return `<td>${ca ? `<b>${pc(ca.taxa)}</b> <span class="selo ${SEL[ca.status][0]}">${SEL[ca.status][1]}</span><span class="sub">${nc(ca.vendas, 'vendas', 'atual', ca.unidades, ca.evo)} de ${nc(ca.contatos, 'oportunidades', 'atual', ca.unidades, ca.evo)} viraram cliente</span>` : '<span class="dica">—</span>'}</td>`; })()}
            ${(() => { const k = kanbanDe(kb, c.nome); return `<td>${k ? `${k.critico ? `<span class="selo vermelho">${numLista(k.critico, { kb: 'critico', dona: c.nome })} crít.</span> ` : ''}${k.atrasado ? `<span class="selo laranja">${numLista(k.atrasado, { kb: 'urgente', dona: c.nome })} atras.</span> ` : ''}<span class="sub">${numLista(k.contatos, { kb: 'todos', dona: c.nome })} no kanban</span>` : '<span class="dica">—</span>'}</td>`; })()}
            <td class="acoes"><button class="btn sec peq" data-ver-como="${c.id}" title="Ver a Central como ${esc(c.nome)} vê (só para olhar)">👁 Ver tela</button></td></tr>`;
        }).join('')}</tbody></table></div>
        <details class="como-ler"><summary>Como ler esta tabela</summary><p class="dica">Pendentes = contatos em aberto em todas as listas dela. "Livre" = zerou as listas: dá para passar uma Lista a fazer. Semana = mínimo cumprido nos dias já fechados desta semana. Carteira do mês = o que ela cadastrou + o que assumiu da IA, quantos viraram cliente (comparado com a equipe). Kanban = contatos dela na WasFit, críticos e atrasados.</p></details>
          <p class="dica" style="margin-top:8px">Mais detalhes: <a href="#/desempenho">Contatos da equipe</a> · <a href="#/comercial">Conversão da equipe</a> · <a href="#/kanban">Kanban</a></p>` : vazio('Nenhuma consultora cadastrada nas unidades escolhidas.')}
    </div>

    <div class="cartao" id="vitorias"><h2>🎉 Vitórias da equipe <span class="selo cinza">últimos 7 dias</span>${vitorias.length ? `<span class="selo verde">${vitorias.length} resultados</span>` : ''}${faltaAplaudir(vitorias, ctx.perfil.id) ? `<span class="selo laranja">${faltaAplaudir(vitorias, ctx.perfil.id)} para aplaudir</span>` : ''}</h2>
      <p class="dica" style="margin-bottom:8px">Uma linha por consultora por dia (a EVO confere os resultados de madrugada). Um 👏 vale para todos os resultados do dia dela; ele chega para a consultora como "${esc((ctx.perfil.nome || '').split(' ')[0])} te aplaudiu" — reconhecimento do coordenador pesa mais que qualquer medalha.</p>
      ${listaVitorias(vitorias, ctx.perfil.id)}</div>

    ${listasDaSemana(tarefas, hojeIso)}

    ${(() => { const t = somar(ativas, 'semana'); const pn = (k, um, varios) => `${numLista(t[k], { pp: `semana:${k}`, un: unAtivas })} ${t[k] === 1 ? um : varios}`;
      return `<p class="dica" style="text-align:center">Nesta semana: ${pn('pagou', 'pagou', 'pagaram')}${t.valor ? ` (${reais(t.valor)})` : ''} · ${pn('voltou', 'voltou', 'voltaram')} a treinar · ${pn('matriculou', 'matrícula', 'matrículas')} · ${pn('renovou', 'renovação', 'renovações')}.
      <a href="#/indicadores">O que cada lista trouxe →</a> · <a href="#/retorno">Retorno em R$ →</a></p>`; })()}
    ${linkResumo()}`;
  ligarLinkResumo(el, ctx);
  abrirResumo(ctx);   // 1º acesso da semana: resumo do gestor por cima do Painel
  const caixaVit = el.querySelector('#vitorias');
  if (caixaVit) ligarPalmas(caixaVit, vitorias, ctx.perfil.id);
  ligarAtencao(el.querySelector('#atencao'), lista, feitos, hojeIso, ctx, (b) => abrirNumero(b, { tarefas, hoje: hojeIso, kb, nomeU, ctx }));
  // números clicáveis: ligados botão a botão (o #conteudo é o mesmo em todas as telas; um ouvinte nele se acumularia a cada visita);
  // os da caixa "Precisa da sua atenção" ficam com o ouvinte da própria caixa, que se redesenha (✓ Feito / Ver mais)
  el.querySelectorAll('[data-pp],[data-kb],[data-com],[data-sd]').forEach((b) => !b.closest('#atencao') && b.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    abrirNumero(b, { tarefas, hoje: hojeIso, kb, nomeU, ctx });
  }));
  // o cartão do topo continua levando à tela do assunto (clicar no número abre a lista; o resto do cartão, a tela)
  el.querySelectorAll('.sinal[data-rota]').forEach((c) => c.addEventListener('click', (e) => {
    if (!e.target.closest('a,button')) location.hash = c.dataset.rota;
  }));
  // "👁 Ver tela": entra no modo ver como consultora (mesma chave do app.js; só nesta aba)
  el.querySelectorAll('[data-ver-como]').forEach((b) => !b.closest('#atencao') && b.addEventListener('click', () => {
    try { sessionStorage.setItem('central_ver_como', b.dataset.verComo); } catch { return; }
    history.replaceState(null, '', '#/meu-dia');
    location.reload();
  }));
}

// a janela de quem está no número: contatos das listas (banco, painel_pessoas) ou contatos do kanban (o que a tela já carregou)
function abrirNumero(b, { tarefas, hoje, kb, nomeU, ctx }) {
  const d = b.dataset;
  const esperado = Number(b.textContent) || null;
  const nomeLista = (c) => NOMES_CONTROLE[c] || c;
  const pnome = (n) => String(n || '').split(' ')[0];
  const cap = (t) => String(t || '').toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
  if (d.com || d.sd) {   // da EVO (238): códigos do banco + nomes da EVO na hora (função pessoas-evo)
    const un = String(d.un || '').split(',').filter(Boolean);
    const quem = d.dono && !d.dono.startsWith('__') ? pnome(cap(d.dono)) : un.map(nomeU).join(' + ');
    const mes = d.sd ? d.mes : `${hoje.slice(0, 8)}01`;
    const tx = d.com ? textosComercial(d, { quem, mes, hoje }) : textosSaldo(d, { quem: nomeU(d.un), mes });
    const pedido = d.com ? { tipo: 'comercial', mes, unidades: un, lista: d.com, periodo: d.per, dono: d.dono || null }
      : { tipo: 'saldo', mes: `${String(d.mes).slice(0, 7)}-01`, unidade: d.un, lista: d.sd };
    abrirLista(tx.titulo, async () => {
      const r = await dados.pessoasEvo(pedido);
      let ps = r?.pessoas || [];
      ps = d.ia ? ps.filter((x) => x.ia) : ps;   // (239) "cadastros da IA sem dona": dos sem dona, só os que a IA cadastrou
      const semTipo = d.sd === 'entradas' && ps.some((x) => !x.tipo) ? 'Neste mês a leitura guardou só quem entrou, sem dizer se foi matrícula ou rematrícula nem a data.' : '';
      return { resumo: resumoContatos(ps.length, esperado, tx.um, tx.varios, { repete: false }), aviso: [r?.aviso, semTipo].filter(Boolean).join(' '),
        cab: d.com ? CAB_COMERCIAL : CAB_SALDO, linhas: d.com ? linhasComercial(ps, nomeU) : linhasSaldoPessoas(ps, nomeU), arquivo: `${nomeArquivo(tx.titulo)}.csv` };
    }, 'Buscando os nomes na EVO…');
    return;
  }
  if (d.kb === 'espera') {   // (239) a fila de espera inteira (lida na hora; a tela recebia só os 30 mais antigos), da unidade da frase ou de todas
    const titulo = `Fila de espera do kanban${d.un ? ` — ${nomeU(d.un)}` : ''}`;
    abrirLista(titulo, async () => {
      const ls = ((await dados.kanbanEspera()) || []).filter((x) => !d.un || x.unidade === d.un);
      return { resumo: resumoContatos(ls.length, esperado, 'contato esperando na fila', 'contatos esperando na fila', { repete: false }),
        cab: CAB_ESPERA, linhas: linhasEspera(ls, nomeU), daEvo: false, arquivo: `${nomeArquivo(titulo)}.csv` };
    }, 'Buscando a fila de espera…');
    return;
  }
  if (d.kb === 'todos') {   // todos os contatos dela no kanban (lidos na hora; o número é de quando a página abriu)
    const titulo = `Kanban — contatos de ${pnome(d.dona)}`;
    abrirLista(titulo, async () => {
      const ls = contatosKanbanDe(await dados.kanbanContatos(), d.dona);
      return { resumo: resumoContatos(ls.length, esperado, 'contato no kanban da WasFit', 'contatos no kanban da WasFit', { repete: false }),
        cab: CAB_KANBAN_TODOS, linhas: linhasKanbanTodos(ls, nomeU), daEvo: false, arquivo: `${nomeArquivo(titulo)}.csv` };
    }, 'Buscando os contatos do kanban…');
    return;
  }
  if (d.kb) {
    const al = d.dona ? alertasDe(kb, d.dona, d.kb) : alertasTodos(kb, d.kb);   // sem dona: o total da frase de "Precisa da sua atenção"
    const [um, varios, tit] = d.kb === 'critico' ? ['contato crítico', 'contatos críticos', 'críticos'] : ['contato atrasado', 'contatos atrasados', 'atrasados'];
    const titulo = `Kanban — ${tit}${d.dona ? ` de ${pnome(d.dona)}` : ' (todas as consultoras)'}`;
    mostrarLista(titulo, { resumo: `${al.length} ${al.length === 1 ? um : varios} no kanban da WasFit (passaram do limite sem ação). Os mesmos do "Para cobrar" da tela Kanban.`,
      cab: d.dona ? CAB_KANBAN : [...CAB_KANBAN, 'Consultora'], linhas: linhasKanban(al, nomeU).map((l, i) => (d.dona ? l : [...l, al[i].dona || '—'])),
      daEvo: false, arquivo: `${nomeArquivo(titulo)}.csv` });
    return;
  }
  const pedido = pedidoPainel(d, { tarefas, hoje });
  if (!pedido) return;
  const tx = textosPainel(d, nomeLista);
  const titulo = d.cons ? `${tx.titulo} — ${pnome(ctx.nomeDe(d.cons))}` : tx.titulo;
  abrirLista(titulo, async () => {
    const itens = await dados.painelPessoas(pedido);
    return { resumo: resumoContatos(itens.length, esperado, tx.um, tx.varios), cab: CAB_CONTATOS,
      linhas: linhasContatos(itens, { lista: nomeLista, unidade: nomeU, hoje }), daEvo: false, arquivo: `${nomeArquivo(titulo)}.csv` };
  }, 'Buscando os contatos…');
}

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// "Precisa da sua atenção" com ✓ Feito: o aviso some e só volta se o padrão continuar (próximo dia/semana/mês ou piorar).
// 03/12/2026 (Kaique): ordenado por impacto, os 5 primeiros na tela e o resto no botão "Ver mais" (painel-ordem.js)
let verFeitos = false;
let verMais = false;
function cartaoAtencao(lista, feitos, hoje, ctx) {
  const { abertos, marcados } = separarFeitos(lista, feitos, hoje);
  const { primeiros, resto } = dividirAtencao(ordenarAtencao(abertos));
  // (239) o número da frase vira o botão da lista de quem está nele (só no aviso aberto; o marcado como feito fica texto)
  const frase = (a, feito) => { const p = !feito && partesDoNumero(a.texto, a.num); return p ? `${esc(p.antes)}${numLista(p.n, a.num.dados)}${esc(p.depois)}` : esc(a.texto); };
  const item = (a, feito) => `<li class="${feito ? 'feito' : ''}"><b>${frase(a, feito)}</b>${a.acao && !feito ? `<span>${esc(a.acao)}</span>` : ''}
    ${feito ? `<span>✓ Marcado como feito por ${esc(ctx.nomeDe(a.feito.feito_por))} em ${dataHora(a.feito.feito_em)}. Volta ${a.periodo === 'semana' ? 'na próxima semana' : a.periodo === 'mes' ? 'no próximo mês' : 'amanhã'} se continuar${a.valor != null ? ', ou antes se piorar' : ''}.</span>` : ''}
    ${a.rota && !feito ? ` <a href="${a.rota}">Abrir →</a>` : ''}${a.verComo && !feito ? ` <button class="btn sec peq" data-ver-como="${a.verComo}">👁 Ver a tela dela</button>` : ''}
    ${a.chave ? (feito ? ` <button class="btn sec peq" data-desfazer="${esc(a.chave)}" data-ref="${esc(a.ref)}">Desfazer</button>`
      : ` <button class="btn sec peq" data-feito="${esc(a.chave)}" data-ref="${esc(a.ref)}" title="Já cuidei disso: some até o padrão se repetir">✓ Feito</button>`) : ''}</li>`;
  return `<h2>Precisa da sua atenção ${abertos.length ? `<span class="selo vermelho">${abertos.length}</span>` : '<span class="selo verde">tudo em dia</span>'}</h2>
    ${abertos.length ? `<ul class="lista-atencao">${[...primeiros, ...(verMais ? resto : [])].map((a) => item(a, false)).join('')}</ul>
      ${resto.length ? `<p class="dica" style="margin-top:8px"><button class="btn sec peq" data-ver-mais>${verMais ? `Mostrar só os ${MAX_ATENCAO} mais importantes`
        : `Ver mais ${resto.length === 1 ? '1 aviso' : `${resto.length} avisos`}`}</button> os ${MAX_ATENCAO} de cima são os de maior impacto</p>` : ''}`
      : `<p class="dica">${marcados.length ? 'Tudo o que apareceu já foi cuidado. 🎉' : 'Nada fora do normal agora. 🎉'}</p>`}
    ${marcados.length ? `<p class="dica" style="margin-top:10px"><button class="btn sec peq" data-ver-feitos>${verFeitos ? 'Esconder' : 'Ver'} ${marcados.length === 1 ? 'o 1 marcado' : `os ${marcados.length} marcados`} como feito</button></p>
      ${verFeitos ? `<ul class="lista-atencao feitos">${marcados.map((a) => item(a, true)).join('')}</ul>` : ''}` : ''}`;
}
function ligarAtencao(caixa, lista, feitos, hoje, ctx, abrir) {
  if (!caixa) return;
  const redesenhar = () => { caixa.innerHTML = cartaoAtencao(lista, feitos, hoje, ctx); };
  caixa.addEventListener('click', async (e) => {
    const nb = e.target.closest('[data-pp],[data-kb],[data-com],[data-sd]');
    if (nb) { e.preventDefault(); abrir(nb); return; }
    const v = e.target.closest('[data-ver-como]');
    if (v) { try { sessionStorage.setItem('central_ver_como', v.dataset.verComo); } catch { return; } history.replaceState(null, '', '#/meu-dia'); location.reload(); return; }
    const b = e.target.closest('[data-feito],[data-desfazer],[data-ver-feitos],[data-ver-mais]');
    if (!b) return;
    if (b.hasAttribute('data-ver-feitos')) { verFeitos = !verFeitos; redesenhar(); return; }
    if (b.hasAttribute('data-ver-mais')) { verMais = !verMais; redesenhar(); return; }
    b.disabled = true;
    try {
      if (b.dataset.feito) {
        const a = lista.find((x) => x.chave === b.dataset.feito);
        await dados.marcarAtencaoFeito(b.dataset.feito, b.dataset.ref, a?.valor);
        feitos.splice(0, feitos.length, ...feitos.filter((f) => !(f.chave === b.dataset.feito && f.ref === b.dataset.ref)),
          { chave: b.dataset.feito, ref: b.dataset.ref, valor: a?.valor ?? null, feito_por: ctx.perfil.id, feito_em: new Date().toISOString() });
      } else {
        await dados.desfazerAtencaoFeito(b.dataset.desfazer, b.dataset.ref);
        feitos.splice(0, feitos.length, ...feitos.filter((f) => !(f.chave === b.dataset.desfazer && f.ref === b.dataset.ref)));
      }
      redesenhar();
    } catch (err) { b.disabled = false; erro(err); }
  });
}

function somar(unidades, per) {
  const t = { pagou: 0, valor: 0, voltou: 0, matriculou: 0, renovou: 0, sozinhos: 0 };
  for (const u of unidades) for (const k of Object.keys(t)) t[k] += Number(u[per]?.[k]) || 0;
  return t;
}

// Andamento de cada lista: as abertas e as que venceram nesta semana, somando todas as consultoras (conta em painel-regras.js;
// pendentes de cada consultora também: pendentesPorConsultora). Cada número abre os contatos dessas tarefas.
function listasDaSemana(tarefas, hoje) {
  const linhas = andamentoListas(tarefas, hoje);
  if (!linhas.length) return '';
  return `<div class="cartao"><h2>Listas desta semana</h2>
    <div class="tabela-wrap"><table class="tabela responsiva"><thead><tr><th>Lista</th><th>Andamento da equipe</th><th>Atrasados</th><th></th></tr></thead><tbody>
    ${linhas.map(([c, x]) => `<tr><td class="nome">${esc(NOMES_CONTROLE[c] || c)}<span class="sub">${x.total - x.feitos ? `faltam ${numLista(x.total - x.feitos, { pp: 'lista', ctrl: c, sit: 'pendentes' })}` : 'tudo feito ✓'}</span></td>
      <td style="min-width:220px"><div class="progresso">${barra(x.feitos, x.total, { rotulo: false })}<span class="barra-num">${numLista(x.feitos, { pp: 'lista', ctrl: c, sit: 'feitos' })}/${numLista(x.total, { pp: 'lista', ctrl: c, sit: 'todos' })} · ${pct(x.feitos, x.total)}%</span></div></td>
      <td class="oculta-cel">${x.atrasadas ? `<b style="color:var(--danger)">${numLista(x.atrasadas, { pp: 'lista', ctrl: c, sit: 'atrasadas' })}</b>` : '—'}</td>
      <td class="acoes"><a class="btn sec peq" href="#/${ROTA_CONTROLE[c]}">Abrir</a></td></tr>`).join('')}
    </tbody></table></div></div>`;
}

// Entradas × saídas de alunos (EVO, pessoas): este mês até hoje e o saldo dos 3 meses fechados
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
function quadroSaldo(linhas, ctx) {
  // (238) quem entrou e quem saiu abre a lista (códigos guardados na leitura + nomes da EVO na hora); o saldo é diferença: não abre
  const ns = (n, sd, un, mes) => numLista(n, { sd, un, mes });
  const sinal = (n) => (n == null ? '—' : n > 0 ? `+${n}` : String(n));
  const cor = (n) => (n == null ? '' : n < 0 ? 'vermelho' : n > 0 ? 'verde' : 'cinza');
  const meses = [...new Set(linhas.flatMap((l) => l.antes.map((a) => a.mes)))].sort().reverse().slice(0, 3);
  return `<div class="cartao"><h2>Entradas × saídas de alunos <span class="selo cinza">EVO · pessoas</span></h2>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Unidade</th><th>Entraram este mês</th><th>Saíram este mês</th><th>Saldo do mês</th>${meses.map((m) => `<th>${MESES_CURTOS[+m.slice(5, 7) - 1]}</th>`).join('')}</tr></thead><tbody>
    ${linhas.map((l) => `<tr><td class="nome">${esc(ctx.nomeUnidade(l.unidade).replace('Positiva ', '').replace('Acqua ', ''))}${l.aviso ? `<span class="sub">⚠️ ${esc(l.aviso)}</span>` : ''}</td>
      <td>${l.atual ? `<b>${ns(l.atual.entradas, 'entradas', l.unidade, l.atual.mes)}</b><span class="sub">${ns(l.atual.matriculas, 'matriculas', l.unidade, l.atual.mes)} matrículas · ${ns(l.atual.rematriculas, 'rematriculas', l.unidade, l.atual.mes)} rematrículas</span>` : '—'}</td>
      <td>${l.atual ? `<b>${ns(l.atual.saidas, 'saidas', l.unidade, l.atual.mes)}</b><span class="sub">${ns(l.atual.cancelados, 'cancelados', l.unidade, l.atual.mes)} cancelaram · ${ns(l.atual.vencidos, 'vencidos', l.unidade, l.atual.mes)} venceram sem renovar</span>` : '—'}</td>
      <td>${l.atual ? `<span class="selo ${cor(l.saldo)}">${sinal(l.saldo)}</span>` : '—'}</td>
      ${meses.map((m) => { const a = l.antes.find((x) => x.mes === m); return `<td>${a ? `<span class="selo ${cor(a.saldo)}">${sinal(a.saldo)}</span><span class="sub">${ns(a.entradas, 'entradas', l.unidade, a.mes)} entraram · ${ns(a.saidas, 'saidas', l.unidade, a.mes)} saíram</span>` : '—'}</td>`; }).join('')}</tr>`).join('')}
    </tbody></table></div>
    <details class="como-ler"><summary>Como é contado</summary><p class="dica">Conta pessoas, lidas da EVO todo dia cedo, pelos contratos de cada ficha. Entrou = começou um contrato no mês: aluno novo ou ex-aluno que voltou (renovação e troca de plano não contam; quem já foi Gympass entra quando compra um plano da academia e está ativo). Saiu = cancelou ou o contrato venceu sem renovar e não voltou em até 15 dias. Ficam fora os planos da lista "Planos que não contam como aluno nem como venda" (Configurações → EVO) e os planos com categoria na EVO diferente de "Nenhuma" (VIP, colaborador e semelhantes). No mês atual, quem venceu e ainda vai renovar conta como saída até renovar; o mês que acabou de fechar pode mudar até o dia 16, quando a EVO é relida com os 15 dias completos.</p></details></div>`;
}
