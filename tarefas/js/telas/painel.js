// Painel do gestor — a página única que o gestor abre todo dia (26/11/2026): o que pede ação (listas, comercial e kanban
// juntos, cada item com "o que fazer"), como está o mês por unidade e a equipe numa tabela só (contatos de hoje, carteira
// do mês e kanban). O detalhe de cada assunto fica na tela própria (Conversão da equipe, Kanban, Contatos da equipe, O que cada lista trouxe).
import { abrirResumo, linkResumo, ligarLinkResumo } from './_resumo-semana.js?v=20261228162350';
import * as dados from '../dados.js?v=20261228162350';
import { esc, vazio, barra, pct, dataHora, erro, carregando, ehCelular, NOMES_CONTROLE, ROTA_CONTROLE } from '../ui.js?v=20261228162350';
import { somarDias, semanaDe } from '../regras.js?v=20261228162350';

import { sinais, reais, pendentesPorConsultora, andamentoListas, pedidoPainel, textosPainel, resumoContatos, linhasContatos, CAB_CONTATOS } from '../painel-regras.js?v=20261228162350';
import { ordenarAtencao, dividirAtencao, MAX_ATENCAO } from '../painel-ordem.js?v=20261228162350';
// (07/12/2026, resumo da Central novo) o "Precisa da sua atenção" vem pronto do banco (atencao_lista: a mesma lista do WhatsApp das 22h)
import { htmlItem, agoraSP, textoResolvidos, NUMERO_ATENCAO, htmlContinuam } from '../atencao-item.js?v=20261228162350';
import { cliqueProfessor, copiarRecado } from './_atencao.js?v=20261228162350';
import { listaVitorias, ligarPalmas, faltaAplaudir } from './_vitorias.js?v=20261228162350';
import { linhasMes, carteiraDe, kanbanDe, linhasSaldo, alertasDe, linhasKanban, CAB_KANBAN, CAB_COMERCIAL, linhasComercial, textosComercial,
  CAB_SALDO, linhasSaldoPessoas, textosSaldo, contatosKanbanDe, CAB_KANBAN_TODOS, linhasKanbanTodos, alertasTodos, CAB_ESPERA, linhasEspera,
  CAB_META_SEMANA, linhasMetaSemana, textosMetaSemana } from '../painel-comercial.js?v=20261228162350';
import { numLista, abrirLista, mostrarLista, nomeArquivo } from './_pessoas.js?v=20261228162350';
import { textosAviso, cabAviso, linhasAviso } from '../atencao-avisos.js?v=20261228162350';
import { faixaPainel, pausasDoRecesso } from '../recesso-regras.js?v=20261228162350';

export async function render(el, ctx) {
  const hojeIso = ctx.hoje();
  const seg = semanaDe(hojeIso).inicio;
  const minhaTela = ctx.versaoTela;
  const ini3 = (() => { const d = new Date(`${hojeIso.slice(0, 7)}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - 3); return d.toISOString().slice(0, 10); })();
  // 09/12/2026 (velocidade): a conversão da EVO (~6 s na Acqua) não segura mais o Painel. Ela começa junto com o resto, a tela
  // aparece sem ela e "Como está o mês", "Carteira do mês" e os avisos da conversão entram quando ela chega (completarComercial).
  const pCom = dados.desempenhoComercial(`${hojeIso.slice(0, 8)}01`).catch(() => null);
  const pRecesso = dados.recessosAgora().catch(() => []);   // 602: férias e recesso de agora e dos próximos 7 dias (não segura a tela)
  // (07/12/2026) o "Precisa da sua atenção" vem do banco (a mesma lista do WhatsApp das 22h). 1ª leitura sem a conversão
  // ({pular}: o banco não lê a conversão nem grava o histórico do dia); a 2ª, com a conversão que a tela leu (347: o banco não lê de novo)
  const [p, tarefas, hojeContatos, semana, todasVitorias, kb, saldoBruto, at] = await Promise.all([dados.painelGestor(),
    dados.tarefas({ desde: somarDias(hojeIso, -21), unidade: ctx.unidade || undefined }).catch(() => []),
    dados.contatosHoje(hojeIso).catch(() => ({})),
    hojeIso > seg ? dados.desempenho(seg, somarDias(hojeIso, -1)).catch(() => []) : Promise.resolve([]),
    dados.vitoriasEquipe(7).catch(() => []),
    dados.kanbanWasfit().catch(() => null),
    dados.saldoMes(ini3).catch(() => []),
    dados.atencaoLista(ctx.unidade, dados.SEM_COMERCIAL).catch((e) => ({ erro: e?.message || 'sem resposta do banco' }))]);
  let com;   // undefined = ainda chegando; null = não deu para ler
  let comLista = dados.SEM_COMERCIAL;
  if (!at.erro) at.esperandoComercial = true;
  const saldo = linhasSaldo(saldoBruto, ctx.unidade, hojeIso);   // leitura da IA de segunda (some quando não há)
  const vitorias = ctx.unidade ? todasVitorias.filter((v) => v.unidade === ctx.unidade) : todasVitorias;
  const pendentes = pendentesPorConsultora(tarefas, hojeIso);
  const semanaDe_ = Object.fromEntries(semana.map((c) => [c.id, c]));
  const ativaDe = (id) => ctx.unidades.find((x) => x.id === id)?.automacao_ativa;
  const unidades = (ctx.unidade ? p.unidades.filter((u) => u.id === ctx.unidade) : p.unidades).map((u) => ({ ...u, automacao_ativa: ativaDe(u.id) }));
  const ativas = unidades.filter((u) => u.consultoras.length);
  const hora = +new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hour12: false }).format(new Date());
  const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  const nomeU = (id) => ctx.nomeUnidade(id).replace('Positiva ', '').replace('Acqua ', '');
  const SIT = { atencao: ['vermelho', '⚠️ Precisa de atenção'], piorando: ['laranja', '▼ Piorando'], melhorando: ['verde', '▲ Melhorando'], estavel: ['azul', '= Estável'] };
  const SEL = { acima: ['verde', 'acima'], dentro: ['azul', 'no padrão'], abaixo: ['vermelho', 'abaixo'], poucos: ['cinza', 'poucos'] };
  const pc = (v) => (v == null ? '—' : `${String(v).replace('.', ',')}%`);
  // (03/12/2026) números clicáveis: cada número de pessoas abre os contatos que formam ele (painel_pessoas; kanban do que já carregou)
  const unAtivas = ativas.map((u) => u.id).join(',');
  const cards = sinais(unidades, (n, chave) => numLista(n, { pp: chave, un: unAtivas }));
  // números da EVO (238): oportunidades/vendas (unidades da linha; dono = a chave da consultora no Comercial)
  const nc = (n, com, per, un, dono) => numLista(n, { com, per, un: (un || []).join(','), ...(dono ? { dono } : {}) });
  const todas = ativas.flatMap((u) => u.consultoras.map((c) => ({ ...c, unidade: u.nome })));
  // as partes que dependem da conversão (redesenhadas quando ela chega)
  const cartaoMes = () => {
    if (com === undefined) return `<div class="cartao" id="painel-mes"><h2>Como está o mês</h2>${carregando('Lendo a conversão da EVO…', 'medio')}</div>`;
    const mes = linhasMes(com, ctx.unidade);
    return mes.length ? `<div class="cartao" id="painel-mes"><h2>Como está o mês <span class="selo cinza">vs mês anterior até o mesmo dia</span></h2>
      <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Unidade</th><th>Oportunidades</th><th>Vendas</th><th>Conversão</th><th>Situação</th></tr></thead><tbody>
      ${mes.map((u) => { const [cor, rot] = SIT[u.situacao]; return `<tr><td class="nome">${esc(u.nome)}</td>
        <td>${nc(u.atual?.oportunidades ?? 0, 'oportunidades', 'atual', u.unidades)}<span class="sub">antes ${nc(u.anterior?.oportunidades ?? 0, 'oportunidades', 'anterior', u.unidades)}</span></td>
        <td${(u.atual?.vendas ?? 0) ? '' : ` data-pausa-un="${esc((u.unidades || []).join(','))}"`}>${nc(u.atual?.vendas ?? 0, 'vendas', 'atual', u.unidades)}<span class="sub">antes ${nc(u.anterior?.vendas ?? 0, 'vendas', 'anterior', u.unidades)}</span></td>
        <td><b>${pc(u.taxa)}</b><span class="sub">antes ${pc(u.taxaAnt)}</span></td>
        <td><span class="selo ${cor}">${rot}</span><span class="sub">${esc(u.diagnostico)}</span></td></tr>`; }).join('')}
      </tbody></table></div>
      <p class="dica" style="margin-top:8px">Venda = cadastrou e virou cliente no mês. Detalhe por consultora, canais e funil da IA: <a href="#/comercial">Conversão da equipe →</a></p></div>` : '';
  };
  const celCarteira = (c) => {
    if (com === undefined) return carregando('', 'mini');
    const ca = carteiraDe(com, c.nome);
    return ca ? `<b>${pc(ca.taxa)}</b> <span class="selo ${SEL[ca.status][0]}">${SEL[ca.status][1]}</span><span class="sub">${nc(ca.vendas, 'vendas', 'atual', ca.unidades, ca.evo)} de ${nc(ca.contatos, 'oportunidades', 'atual', ca.unidades, ca.evo)} viraram cliente</span>` : '<span class="dica">—</span>';
  };

  el.innerHTML = `
    <h2 style="font-size:18px;font-weight:800">${saudacao}, ${esc((ctx.perfil.nome || '').split(' ')[0])}! <span class="dica" style="font-weight:600">${esc(ctx.unidade ? ctx.nomeUnidade(ctx.unidade) : 'Todas as unidades')}</span></h2>
    <div id="painel-recesso"></div>

    <!-- 28/12/2026 (Rodada 2 do Felipe, visual novo): o que pede ação vem primeiro, como o "Precisa de você" da aba Hoje do app;
         os 3 cartões das áreas e os números do mês continuam logo abaixo, todos à vista e clicáveis (Kaique, 27/12) -->
    <div class="cartao" id="atencao">${cartaoAtencao(at, ctx)}</div>

    <div class="sinais">${cards.map((s) => `<div class="sinal ${s.cor}" data-rota="${s.rota}">
      <small>${esc(s.area)}</small><b>${s.titulo}</b><p>${s.texto}</p>${s.acao ? `<span class="acao">O que fazer: ${esc(s.acao)}</span>` : ''}<a class="ir" href="${s.rota}">Ver o andamento da equipe →</a></div>`).join('')}</div>


    ${cartaoMes()}

    ${saldo.length ? quadroSaldo(saldo, ctx) : ''}

    <div class="cartao"><h2>Equipe hoje</h2>
      ${todas.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Consultora</th><th>Hoje</th><th>Pendentes</th><th>Atrasados</th><th>Último contato</th><th>Semana</th><th>Carteira do mês</th><th>Kanban</th><th></th></tr></thead><tbody>
        ${todas.map((c, i) => {
          const cor = !c.minimo ? 'cinza' : c.feitos_hoje >= c.minimo ? 'verde' : c.feitos_hoje * 2 >= c.minimo ? 'laranja' : 'vermelho';
          // 27/12/2026: Pendentes vem do banco com a mesma base dos Atrasados (todas as listas dela); o cálculo da tela fica de reserva
          const doBanco = c.pendentes != null;
          const pend = doBanco ? Number(c.pendentes) || 0 : pendentes[c.id] || 0;
          const ult = hojeContatos[c.id]?.ultimo;
          const sem = semanaDe_[c.id];
          return `<tr><td class="nome">${esc(c.nome)}<span class="sub">${esc(c.unidade)}</span></td>
            <td${c.feitos_hoje ? '' : ` data-pausa-cons="${esc(c.id)}"`}><span class="selo ${cor}">${(() => { const h = numLista(c.feitos_hoje, { pp: 'feitos_hoje', cons: c.id }); return c.minimo ? `${h} de ${c.minimo}` : `${h} · sem mínimo`; })()}</span></td>
            <td>${pend ? numLista(pend, doBanco ? { pp: 'pend_cons', cons: c.id, banco: '1' } : { pp: 'pend_cons', cons: c.id }) : '<span class="selo azul" title="Não tem nada pendente: tem tempo para uma lista extra">livre</span>'}</td>
            <td>${c.atrasados ? `<b style="color:var(--danger)">${numLista(c.atrasados, { pp: 'atrasados', cons: c.id })}</b>` : '—'}</td>
            <td>${ult ? dataHora(ult).slice(-5) : '<span class="dica">nenhum hoje</span>'}</td>
            <td>${sem?.pct != null ? `${sem.pct}% <span class="sub">mínimo em ${sem.dias_bateu} de ${sem.dias === 1 ? '1 dia' : `${sem.dias} dias`}</span>` : '<span class="dica">—</span>'}</td>
            <td data-carteira="${i}">${celCarteira(c)}</td>
            ${(() => { const k = kanbanDe(kb, c.nome); return `<td>${k ? `${k.critico ? `<span class="selo vermelho">${numLista(k.critico, { kb: 'critico', dona: c.nome })} crít.</span> ` : ''}${k.atrasado ? `<span class="selo laranja">${numLista(k.atrasado, { kb: 'urgente', dona: c.nome })} atras.</span> ` : ''}<span class="sub">${numLista(k.contatos, { kb: 'todos', dona: c.nome })} no kanban</span>` : '<span class="dica">—</span>'}</td>`; })()}
            <td class="acoes"><button class="btn sec peq" data-ver-como="${c.id}" title="Ver a Central como ${esc(c.nome)} vê (só para olhar)">👁 Ver tela</button></td></tr>`;
        }).join('')}</tbody></table></div>
        <details class="como-ler"><summary>Como ler esta tabela</summary><p class="dica">Pendentes = contatos em aberto em todas as listas dela (qualquer unidade). Atrasados = a parte dos pendentes cujo prazo já passou. "Livre" = zerou as listas: dá para passar uma Lista a fazer. Semana = mínimo cumprido nos dias já fechados desta semana. Carteira do mês = o que ela cadastrou + o que assumiu da IA, quantos viraram cliente (comparado com a equipe). Kanban = contatos dela na WasFit, críticos e atrasados.</p></details>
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
  // 28/12/2026 (Rodada 2 do Felipe, 642): número zerado de quem está fora ganha "pausado no recesso · volta DD/MM" (o número
  // continua lá e clicável); a unidade só quando a equipe inteira dela está fora
  let pausas = null;
  const marcarPausas = (raiz) => {
    if (!pausas || !raiz) return;
    raiz.querySelectorAll('[data-pausa-cons],[data-pausa-un]').forEach((td) => {
      if (td.querySelector('.pausa')) return;
      const txt = td.dataset.pausaCons ? pausas.consultora(td.dataset.pausaCons) : pausas.unidade(td.dataset.pausaUn.split(',').filter(Boolean));
      if (txt) td.insertAdjacentHTML('beforeend', `<span class="sub pausa">🏖️ ${esc(txt)}</span>`);
    });
  };
  pRecesso.then((rs) => {
    if (ctx.versaoTela !== minhaTela) return;
    pausas = pausasDoRecesso(rs);
    marcarPausas(el);
    const caixa = el.querySelector('#painel-recesso');
    if (caixa) caixa.innerHTML = faixaPainel(rs).map((f) => `<div class="faixa" style="margin:8px 0 12px"><div><b>${esc(f.titulo)}</b>${esc(f.texto)}
      <a href="#/configuracoes/recesso">Ver quem está fora →</a></div></div>`).join('');
  });
  const caixaVit = el.querySelector('#vitorias');
  if (caixaVit) ligarPalmas(caixaVit, vitorias, ctx.perfil.id);
  const trocarAtencao = ligarAtencao(el.querySelector('#atencao'), at, ctx, () => comLista, (b) => abrirNumero(b, { tarefas, hoje: hojeIso, kb, nomeU, ctx }));
  // números clicáveis: ligados botão a botão (o #conteudo é o mesmo em todas as telas; um ouvinte nele se acumularia a cada visita);
  // os da caixa "Precisa da sua atenção" ficam com o ouvinte da própria caixa, que se redesenha (✓ Feito / Ver mais)
  const ligarNumeros = (raiz) => raiz.querySelectorAll('[data-pp],[data-kb],[data-com],[data-sd]').forEach((b) => !b.closest('#atencao') && b.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    abrirNumero(b, { tarefas, hoje: hojeIso, kb, nomeU, ctx });
  }));
  ligarNumeros(el);
  // a conversão chegou: completa o mês, a carteira e os avisos dela (só se o Painel ainda é a tela da frente)
  pCom.then(async (r) => {
    if (ctx.versaoTela !== minhaTela) return;
    com = r ?? null;
    comLista = com ?? { faltou: true };
    const m = el.querySelector('#painel-mes');
    if (m) {
      const html = cartaoMes();
      if (html) { m.outerHTML = html; ligarNumeros(el.querySelector('#painel-mes')); marcarPausas(el.querySelector('#painel-mes')); } else m.remove();
    }
    el.querySelectorAll('td[data-carteira]').forEach((td) => { td.innerHTML = celCarteira(todas[+td.dataset.carteira]); ligarNumeros(td); });
    const novo = await dados.atencaoLista(ctx.unidade, comLista).catch(() => null);
    if (ctx.versaoTela !== minhaTela) return;
    trocarAtencao(novo || { ...at, esperandoComercial: false, faltou: [...new Set([...(at.faltou || []), 'comercial'])] });
  }).catch((e) => console.error(e));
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
  if (d.av) {   // (554) os cinco avisos da auditoria: quem está no número (atencao_pessoas, as mesmas funções que contaram)
    const tx = textosAviso(d.av, nomeU);
    abrirLista(tx.titulo, async () => {
      const ps = (await dados.atencaoPessoas(d.av))?.pessoas || [];
      return { resumo: resumoContatos(ps.length, esperado, tx.um, tx.varios, { repete: false }), cab: cabAviso(d.av), linhas: linhasAviso(d.av, ps, nomeU),
        daEvo: false, arquivo: `${nomeArquivo(tx.titulo)}.csv` };
    }, 'Buscando a lista…');
    return;
  }
  if (d.meta) {   // (532) "não chega à Meta real": os contratos de meta da semana dela, os mesmos que o aviso contou
    abrirLista('Contratos de meta da semana', async () => {
      const r = await dados.metaSemanaContratos(d.meta);
      if (!r) return { resumo: 'O Bônus desta academia está desligado: não há meta da semana.', cab: CAB_META_SEMANA, linhas: [], daEvo: false };
      const tx = textosMetaSemana(r);
      const n = (r.contratos || []).length;
      return { resumo: `${tx.resumo}${esperado != null && n !== esperado ? ` O número na tela era ${esperado}: a lista mudou desde que a página abriu.` : ''}`,
        cab: CAB_META_SEMANA, linhas: linhasMetaSemana(r.contratos, nomeU), daEvo: false, arquivo: `${nomeArquivo(tx.titulo)}.csv` };
    }, 'Buscando os contratos da semana…');
    return;
  }
  if (d.exp) {   // (532) professor que fecha menos experimentais: as atendidas dele no mês (a mesma lista da tela Professores)
    import('./professores.js?v=20261228162350').then((m) => m.verExperimental(`${hoje.slice(0, 8)}01`, d, ctx));
    return;
  }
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
// 07/12/2026 (resumo da Central novo): a lista vem do banco já ordenada e com o Feito aplicado (atencao_lista, a mesma do WhatsApp das
// 22h); cada item diz Quem, Até quando e "aberto há N dias"; "Resolvido desde ontem" e o que o banco não conseguiu ler ("faltou")
// 25/12/2026 (555, M1): o que continua aberto há 3+ dias úteis sem piorar fica numa linha no fim ("Continuam abertos"), fora dos 5
let verFeitos = false;
let verMais = false;
let verContinuam = false;
const FALTOU = { painel: 'operação e consultoras', comercial: 'conversão da EVO', kanban: 'kanban da WasFit', professores: 'professores',
  treinos: 'treinos', bonus: 'Bônus', bonus_professores: 'Bônus dos professores', contato_professores: 'lista de 15 dias dos professores',
  professores_situacao: 'professor parado', feedbacks: 'retornos dos alunos', equipe: 'meta, conversão e experimentais da equipe',
  fila_lenta: 'tempo da fila "Em espera"', retorno_listas: 'resultado das listas', saidas: 'saídas acima do normal', alunos_novos: 'vinda dos alunos novos',
  saidas_listas: 'saídas fora das listas', insights: 'fila, listas e saídas', lista_ref: 'resultado das listas por consultora' };
function cartaoAtencao(at, ctx) {
  if (!at || at.erro) {
    return `<h2>Precisa da sua atenção</h2><p class="dica">Não deu para montar a lista agora (${esc(at?.erro || 'sem resposta do banco')}). Recarregue a página em alguns minutos.</p>`;
  }
  const abertos = at.abertos || [], marcados = at.marcados || [];
  const { primeiros, resto, continuam } = dividirAtencao(abertos);
  const novos = primeiros.length + resto.length;
  const op = { nomeDe: ctx.nomeDe, ...agoraSP(), celular: ehCelular() };
  const item = (a, feito) => htmlItem(a, { ...op, feito });
  const faltou = (at.faltou || []).map((f) => FALTOU[f] || f);
  const resolvidos = textoResolvidos(at.resolvidos);
  return `<h2>Precisa da sua atenção ${novos ? `<span class="selo vermelho">${novos}</span>` : continuam.length ? '<span class="selo cinza">nada novo</span>' : '<span class="selo verde">tudo em dia</span>'}</h2>
    ${at.esperandoComercial ? `<p class="dica" style="margin-bottom:6px">${carregando('Lendo a conversão da EVO: os avisos dela entram aqui em instantes.', 'mini')}</p>` : ''}
    ${faltou.length ? `<p class="dica" style="margin-bottom:6px">⚠️ Sem leitura agora: ${esc(faltou.join(', '))}. Os avisos dessa parte ficaram de fora; o resto da lista está certo.</p>` : ''}
    ${novos ? `<ul class="lista-atencao">${[...primeiros, ...(verMais ? resto : [])].map((a) => item(a, false)).join('')}</ul>
      ${resto.length ? `<p class="dica" style="margin-top:8px"><button class="btn sec peq" data-ver-mais>${verMais ? `Mostrar só os ${MAX_ATENCAO} mais importantes`
        : `Ver mais ${resto.length === 1 ? '1 aviso' : `${resto.length} avisos`}`}</button> os ${MAX_ATENCAO} de cima são os de maior impacto</p>` : ''}`
      : continuam.length ? '<p class="dica">Nada novo nem piorou desde ontem.</p>'
      : `<p class="dica">${marcados.length ? 'Tudo o que apareceu já foi cuidado. 🎉' : 'Nada fora do normal agora. 🎉'}</p>`}
    ${htmlContinuam(continuam, { aberto: verContinuam })}
    ${verContinuam && continuam.length ? `<ul class="lista-atencao continuam">${continuam.map((a) => item(a, false)).join('')}</ul>` : ''}
    ${resolvidos ? `<p class="dica" style="margin-top:10px">✅ Resolvido desde ontem: ${resolvidos}.</p>` : ''}
    ${marcados.length ? `<p class="dica" style="margin-top:10px"><button class="btn sec peq" data-ver-feitos>${verFeitos ? 'Esconder' : 'Ver'} ${marcados.length === 1 ? 'o 1 marcado' : `os ${marcados.length} marcados`} como feito</button></p>
      ${verFeitos ? `<ul class="lista-atencao feitos">${marcados.map((a) => item(a, true)).join('')}</ul>` : ''}` : ''}`;
}
function ligarAtencao(caixa, at, ctx, comListaDe, abrir) {
  if (!caixa) return () => {};
  const redesenhar = () => { caixa.innerHTML = cartaoAtencao(at, ctx); };
  // a resposta sobre um professor muda os avisos: busca a lista de novo
  const recarregar = async () => { Object.assign(at, { erro: null }, await dados.atencaoLista(ctx.unidade, comListaDe())); redesenhar(); };
  caixa.addEventListener('click', async (e) => {
    if (await cliqueProfessor(e, ctx, recarregar)) return;
    const nb = e.target.closest(NUMERO_ATENCAO);
    if (nb) { e.preventDefault(); abrir(nb); return; }
    const v = e.target.closest('[data-ver-como]');
    if (v) { try { sessionStorage.setItem('central_ver_como', v.dataset.verComo); } catch { return; } history.replaceState(null, '', '#/meu-dia'); location.reload(); return; }
    if (await copiarRecado(e)) return;
    const b = e.target.closest('[data-feito],[data-desfazer],[data-ver-feitos],[data-ver-mais],[data-ver-continuam]');
    if (!b) return;
    if (b.hasAttribute('data-ver-feitos')) { verFeitos = !verFeitos; redesenhar(); return; }
    if (b.hasAttribute('data-ver-mais')) { verMais = !verMais; redesenhar(); return; }
    if (b.hasAttribute('data-ver-continuam')) { verContinuam = !verContinuam; redesenhar(); return; }
    b.disabled = true;
    try {
      if (b.dataset.feito) {
        const a = at.abertos.find((x) => x.chave === b.dataset.feito && x.ref === b.dataset.ref);
        await dados.marcarAtencaoFeito(b.dataset.feito, b.dataset.ref, a?.valor);
        at.abertos = at.abertos.filter((x) => x !== a);
        if (a) at.marcados = [...at.marcados, { ...a, feito: { feito_por: ctx.perfil.id, feito_em: new Date().toISOString() } }];
      } else {
        const m = at.marcados.find((x) => x.chave === b.dataset.desfazer && x.ref === b.dataset.ref);
        await dados.desfazerAtencaoFeito(b.dataset.desfazer, b.dataset.ref);
        at.marcados = at.marcados.filter((x) => x !== m);
        if (m) { const { feito, ...a } = m; at.abertos = ordenarAtencao([...at.abertos, a]); }
      }
      redesenhar();
    } catch (err) { b.disabled = false; erro(err); }
  });
  // troca a lista inteira (a 2ª leitura, já com a conversão): o que estava na caixa sai e entra o novo
  return (novo) => { for (const k of Object.keys(at)) delete at[k]; Object.assign(at, novo); redesenhar(); };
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
