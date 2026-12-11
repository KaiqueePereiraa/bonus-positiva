// Equipe → Ponto (11/12/2026, Kaique: "criar dentro da central de tarefas um local para as meninas baterem um ponto"; plano
// docs/superpowers/plans/2026-12-11-ponto-e-tempo-no-horario.md). O gestor vê, nesta ordem:
//   1. Para resolver: no máximo 5 itens (o resto em "ver mais"), cada um com problema, causa, o que fazer, quem e até quando, e o botão
//      que resolve (lançar a batida esquecida, "faltou mesmo", "já conversei", conferir a foto, dizer de quem é a batida sem dono);
//   2. Hoje: quem está trabalhando, no intervalo, já saiu, não chegou — cada número abre a lista de quem está nele;
//   3. Semana (418): quem passou ou vai passar do limite (42 h), quem ficou abaixo do horário e quem tem horário que não cabe —
//      cada número abre a lista; a semana passada e as de antes no seletor;
//   4. Espelho do mês de cada pessoa (com correção e planilha).
// Os números vêm do banco (413: ponto_resolver, ponto_hoje, ponto_espelho); regras puras em ponto-gestor-regras.js.
import * as dados from '../dados.js?v=20261211161309';
import { esc, modal, confirmar, toast, erro, vazio, carregando, plural } from '../ui.js?v=20261211161309';
import { numLista, mostrarLista, baixarCsv, nomeArquivo } from './_pessoas.js?v=20261211161309';
import {
  TIPOS, textoTipo, horas, gruposHoje, semCodigo, acoesDoItem, quemResolve, impactoItem, linhasEspelho, csvEspelho,
  mesAtual, mesesParaEscolher, isoDeLocal, textoPrazo, mensagemDoItem, gruposSemana, semanasParaEscolher,
} from '../ponto-gestor-regras.js?v=20261211161309';
import { textoHorario } from '../horario-regras.js?v=20261211161309';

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
    const meta = [`Quem: ${esc(quemResolve(it, nomeUnidade))}`, prazo ? `Até quando: ${prazo}` : '', impactoItem(it) ? `Impacto: ${esc(impactoItem(it))}` : '']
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
        const g = grupos.find((x) => x.status === p.dia?.status);
        return `<tr><td class="nome">${esc(p.nome)}</td>${unidade ? '' : `<td>${esc(nomeUnidade(p.unidade))}</td>`}<td>${esc(p.horario ? textoHorario(p.horario) : '—')}</td>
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
        <td><span class="selo ${g.cor}" ${g.grupo === 'horario' ? `title="${esc(p.horario_jornada.problemas.join('; '))}"` : ''}>${esc(p.situacao.texto)}</span></td></tr>`)).join('')}
      </tbody></table></div>`;
  };
  const semanaHtml = comCodigo.length && sem ? `<div class="cartao" style="margin-top:14px"><h2>Semana</h2>
    <div class="linha-acoes" style="margin-bottom:12px"><select class="ctrl" id="pt-semana" aria-label="Semana">${semanasParaEscolher()
      .map((s) => `<option value="${s.valor}">${esc(s.texto)}</option>`).join('')}</select></div>
    <div id="pt-semana-corpo">${corpoSemana(sem)}</div></div>` : '';

  const espelhoHtml = comCodigo.length ? `<div class="cartao" style="margin-top:14px"><h2>Espelho do mês</h2>
    <div class="linha-acoes" style="margin-bottom:12px">
      <select class="ctrl" id="pt-pessoa" aria-label="Pessoa">${comCodigo.map((p) => `<option value="${p.id}" ${p.id === pessoaSel ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select>
      <select class="ctrl" id="pt-mes" aria-label="Mês">${mesesParaEscolher().map((m) => `<option value="${m.valor}" ${m.valor === mesSel ? 'selected' : ''}>${esc(m.texto)}</option>`).join('')}</select>
      <button class="btn sec peq" id="pt-csv">Baixar planilha (CSV)</button>
    </div><div id="pt-espelho">${carregando('Montando o espelho…', 'medio')}</div></div>` : '';

  el.innerHTML = `<div class="pt-tela">${comecar}${resolver}${hojeHtml}${semanaHtml}${espelhoHtml}</div>`;
  const tela = el.querySelector('.pt-tela');
  const recarregar = () => render(el, ctx, [el.querySelector('#pt-pessoa')?.value || pessoaSel, el.querySelector('#pt-mes')?.value || mesSel]);

  // ── espelho ──
  let esp = null;
  async function desenharEspelho() {
    const box = el.querySelector('#pt-espelho');
    if (!box) return;
    const pessoa = el.querySelector('#pt-pessoa').value, mes = el.querySelector('#pt-mes').value;
    box.innerHTML = carregando('Montando o espelho…', 'medio');
    try { esp = await dados.pontoEspelho(pessoa, mes); } catch (e) { box.innerHTML = vazio('Não consegui montar o espelho.'); erro(e); return; }
    const t = esp.totais || {};
    const linhas = linhasEspelho(esp);
    const porDia = Object.fromEntries((esp.dias || []).map((d) => [d.dia, d]));
    const hojeD = hojeSP();
    const bat = (d, tipo) => (d.batidas || []).filter((b) => b.tipo === tipo)
      .map((b) => `<button class="num-lista" data-reg="${b.id}" data-dia="${d.dia}" title="Ver e corrigir">${esc(b.hora)}${b.corrigido ? '*' : ''}${b.sem_internet ? ' 📶' : ''}${b.sem_rosto ? ' 👤' : ''}</button>`).join(' / ');
    box.innerHTML = `<p class="dica" style="margin-bottom:8px">${esc(esp.pessoa?.horario ? `Horário: ${textoHorario(esp.pessoa.horario)}.` : '')}
        Trabalhado no mês: <b>${horas(t.trabalhado_min)}</b> de ${horas(t.previsto_min)} previstas${t.sem_ponto ? ` · ${plural(t.sem_ponto, 'dia sem ponto', 'dias sem ponto')}` : ''}${t.incompletos ? ` · ${plural(t.incompletos, 'dia aberto', 'dias abertos')}` : ''}${t.atrasos ? ` · ${plural(t.atrasos, 'atraso', 'atrasos')} (${t.atraso_min} min)` : ''}${t.intervalos_longos ? ` · ${plural(t.intervalos_longos, 'intervalo longo', 'intervalos longos')} (${t.intervalo_excesso_min} min a mais)` : ''}.
        Toque numa hora para ver a foto ou corrigir. * corrigido · 📶 sem internet · 👤 foto sem rosto.</p>
      ${linhas.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Dia</th><th>Entrada</th><th>Intervalo</th><th>Volta</th><th>Saída</th><th>Trabalhado</th><th>Situação</th><th></th></tr></thead><tbody>
      ${linhas.map((l) => { const d = porDia[l.dia]; return `<tr><td>${esc(l.data)} <span class="dica">${esc(l.semana)}</span></td>
        <td>${bat(d, 'entrada')}</td><td>${bat(d, 'saida_intervalo')}</td><td>${bat(d, 'volta_intervalo')}</td><td>${bat(d, 'saida')}</td>
        <td>${esc(l.trabalhado)}${l.previsto ? ` <span class="dica">de ${esc(l.previsto)}</span>` : ''}</td><td>${esc(l.situacao)}</td>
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
    sp.value = it.pessoa_id; sm.value = `${String(it.dia).slice(0, 7)}-01`;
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
          linhas: g.pessoas.map((p) => [p.nome, nomeUnidade(p.unidade), p.horario ? textoHorario(p.horario) : '—', (p.dia?.batidas || []).map((x) => `${textoTipo(x.tipo)} ${x.hora}`).join(' · ') || '—']) });
      }
      if (b.dataset.semana) {
        const g = gruposSemana(sem?.pessoas || []).find((x) => x.grupo === b.dataset.semana);
        if (!g) return;
        return mostrarLista(`${g.titulo} — semana de ${String(sem.segunda).slice(8, 10)}/${String(sem.segunda).slice(5, 7)}`, {
          resumo: `${plural(g.pessoas.length, 'pessoa', 'pessoas')}. Limite: ${horas(sem.limite_min)} por semana.`, daEvo: false,
          cab: ['Pessoa', 'Unidade', 'Feitas', 'Do horário', 'Fecha com', 'Situação'], arquivo: `ponto-semana-${nomeArquivo(g.titulo)}.csv`,
          linhas: g.pessoas.map((p) => [p.nome, nomeUnidade(p.unidade) || '—', p.semana ? horas(p.semana.feitas_min) : '—',
            p.semana ? horas(p.semana.previstas_min) : '—', p.semana ? horas(p.semana.projecao_min) : '—',
            g.grupo === 'horario' ? `${p.situacao.texto}: ${p.horario_jornada.problemas.join('; ')}` : p.situacao.texto]) });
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
      if (a === 'resolvi') { await dados.pontoDiaVisto(it.pessoa_id, it.dia, it.assunto, 'resolvido pelo gestor'); toast('Pronto.'); return recarregar(); }
      if (a === 'visto') { await dados.pontoDiaVisto(it.pessoa_id, it.dia, 'incompleto', 'resolvido pelo gestor'); toast('Pronto.'); return recarregar(); }
      if (a === 'faltou') { await dados.pontoDiaVisto(it.pessoa_id, it.dia, 'sem_ponto', 'faltou'); toast('Marcado: faltou.'); return recarregar(); }
      if (a === 'conversei') { await dados.pontoDiaVisto(it.pessoa_id, it.dia, it.tipo === 'intervalo_longo' ? 'intervalo' : 'atraso', 'conversou'); toast('Pronto.'); return recarregar(); }
      if (a === 'conferido') { await dados.pontoConferir(it.registro_id); toast('Conferido.'); return recarregar(); }
    } catch (err) { erro(err); }
  };
  el.querySelector('#pt-semana')?.addEventListener('change', async (e) => {
    const box = el.querySelector('#pt-semana-corpo');
    box.innerHTML = carregando('Somando a semana…', 'medio');
    try { sem = await dados.pontoSemana(e.target.value, unidade); box.innerHTML = corpoSemana(sem); } catch (err) { box.innerHTML = vazio('Não consegui somar a semana.'); erro(err); }
  });
  el.querySelector('#pt-pessoa')?.addEventListener('change', () => { history.replaceState(null, '', `#/ponto/${el.querySelector('#pt-pessoa').value}/${el.querySelector('#pt-mes').value}`); desenharEspelho(); });
  el.querySelector('#pt-mes')?.addEventListener('change', () => { history.replaceState(null, '', `#/ponto/${el.querySelector('#pt-pessoa').value}/${el.querySelector('#pt-mes').value}`); desenharEspelho(); });
  if (comCodigo.length) desenharEspelho();
}
