// Treinos dos alunos (06/12/2026, Kaique: "não deixar ele escondido, igual tá… pode colocar separado construa"): a parte Treinos saiu
// do fim da tela Professores e virou tela própria, com item no menu (Manter alunos) só onde a EVO manda treinos — professores pela
// carteira (ou "As duas") e treinos lidos: hoje o Club. O endereço abre sempre (o aviso do Painel leva para cá) e diz quando não há.
// Ordem da tela, como um coordenador leria:
//  1. Precisa da sua atenção: os mesmos avisos do Painel e do WhatsApp das 22h (atencao_lista do banco, só os de treinos e de professor
//     parado), já com a ação — até 5, o resto em "Ver mais"; as respostas sobre professor (Saiu/Férias/Continua) com o Desfazer;
//  2. por unidade, o 1º treino do aluno novo (292–295): da 1ª vinda pela catraca até o 1º treino, por professor, e quem espera hoje;
//  3. por unidade, os treinos por professor (plano E, 02/12): quem monta mais e menos, prazo acima do limite e a faixa (232), sem série
//     (291), a carteira de hoje (em dia / vencido / sem treino) e os alunos ativos sem professor, com "Ver alunos".
// Todo número abre a lista de quem está nele (233/235): código e nome da EVO na hora, com planilha.
import * as dados from '../dados.js?v=20261222232231';
import { esc, vazio, nomeMesCap, dataCurta, toast, erro } from '../ui.js?v=20261222232231';
import { MIN_ALUNOS, FOLGA, SEM_PROFESSOR, avaliarTreinos, linhasTreinoAlunos, COLUNAS_TREINO_ALUNOS, nomeProfessor, temPrazoLongo,
  MIN_TREINOS_PRAZO, faixaPrazo, LISTAS_TREINO, linhasTreinosMontados, resumoLista, linhasComProfessor, textoSemSerie, temSemSerie, avaliarNovos,
  textoMediana, linhasNovos, avisoInativos, COLUNAS_NOVOS, NOVO_RAPIDO_DIAS, NOVO_ESPERA_DIAS, textoSemEntradas, palavrasFora, textoFora, textoCarteiraFora, textoCarteiraVip } from '../professores-regras.js?v=20261222232231';
import { numLista, abrirLista, nomeArquivo } from './_pessoas.js?v=20261222232231';
import { htmlItem, agoraSP, PROF_SIT, diaSP } from '../atencao-item.js?v=20261222232231';
import { cliqueProfessor } from './_atencao.js?v=20261222232231';

let escolhido = null;
const MAX_AVISOS = 5;   // CLAUDE.md: no máximo 5 itens; o resto em "Ver mais"
// os tipos do "Precisa da sua atenção" que esta tela mostra (o resto da lista fica no Painel)
const TIPOS_TREINO = new Set(['treinos_novo_espera', 'treinos_vencer', 'treinos_sem_prof', 'treinos_prazo', 'treinos_sem_serie', 'prof-parado', 'prof-saiu', 'prof-continua']);
const SIT_TREINO = { vence_mais: ['vermelho', 'Deixa vencer mais'], em_dia: ['verde', 'Treinos em dia'], na_media: ['azul', 'Na média'],
  poucos: ['cinza', 'Poucos alunos'], sem_professor: ['laranja', 'Definir na EVO'] };
const pc = (v) => (v == null ? '—' : `${String(v).replace('.', ',')}%`);
const pv = (n, um, varios) => (n === 1 ? um : varios);
const nomeProf = nomeProfessor;
const nomeUni = (ctx, id) => ctx.nomeUnidade(id).replace('Positiva ', '').replace('Acqua ', '');
const mesMinusculo = (mes) => nomeMesCap(+String(mes).slice(0, 4), +String(mes).slice(5, 7)).replace(/\/\d{4}$/, '').toLowerCase();
// listas guardadas só enquanto a tela está aberta (o total do cartão aberto duas vezes não busca na EVO de novo). Resposta com aviso
// (nomes faltando) não fica.
let listas = new Map();
function guardada(chave, buscar) {
  if (!listas.has(chave)) {
    const p = buscar();
    listas.set(chave, p);
    p.then((r) => { if (r?.aviso) listas.delete(chave); }, () => listas.delete(chave));
  }
  return listas.get(chave);
}
const ESPERA_UNIDADE = 'Buscando os alunos na EVO… A unidade inteira pode levar até 1 minuto.';
// 233: cada número abre a lista de quem está nele (zero não abre nada); 235: o total do topo do cartão = a unidade inteira
const numeros = (t) => ({
  nl: (n, lista, prof, conteudo = n) => numLista(n, { lista, unidade: t.unidade, professor: prof }, conteudo),
  nt: (n, lista) => numLista(n, { lista, unidade: t.unidade, todos: 1 }),
});

export async function render(el, ctx) {
  const hoje = ctx.hoje();
  const meses = [];
  for (let k = 0; k < 6; k++) { const d = new Date(`${hoje.slice(0, 7)}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - k); meses.push(d.toISOString().slice(0, 10)); }
  escolhido ||= meses[0];
  listas = new Map();
  const tr = await dados.professoresTreinos(escolhido);
  const todas = tr?.unidades || [];
  const treinos = todas.filter((u) => !ctx.unidade || u.unidade === ctx.unidade);
  const seletor = `<div class="linha-acoes"><label class="campo">Mês<select class="ctrl" id="mes">${meses.map((x) => `<option value="${x}" ${x === escolhido ? 'selected' : ''}>${nomeMesCap(+x.slice(0, 4), +x.slice(5, 7))}</option>`).join('')}</select></label></div>`;
  if (!treinos.length) {
    el.innerHTML = `<div class="cartao">${seletor}${vazio(todas.length
      ? 'A unidade escolhida no topo ainda não tem treinos lidos da EVO. Escolha outra unidade no topo.'
      : `Esta academia ainda não tem treinos lidos da EVO. Os treinos aparecem onde os professores são acompanhados pela carteira (${ctx.ehSuper ? 'Configurações → Professores' : 'quem muda é o gestor da academia'}) e são lidos da EVO toda madrugada.`)}</div>`;
    el.querySelector('#mes').onchange = (e) => { escolhido = e.target.value; render(el, ctx); };
    return;
  }
  const mesNome = nomeMesCap(+tr.mes.slice(0, 4), +tr.mes.slice(5, 7));
  el.innerHTML = `<div class="cartao">${seletor}<div id="atencao-treinos"><h2 style="margin-top:14px">Precisa da sua atenção</h2><p class="dica">Montando os avisos…</p></div></div>
    ${treinos.map((t) => cartaoNovos(t, ctx, tr, mesNome) + cartaoTreinos(t, ctx, tr, mesNome)).join('')}`;
  el.querySelector('#mes').onchange = (e) => { escolhido = e.target.value; render(el, ctx); };
  // os avisos vêm do banco (a mesma lista do Painel); chegam depois do resto da tela para não atrasá-la
  const caixa = el.querySelector('#atencao-treinos');
  const preencher = async () => {
    const at = await dados.atencaoLista(ctx.unidade, dados.SEM_COMERCIAL).catch((e) => ({ erro: e?.message || 'sem resposta do banco' }));
    if (caixa.isConnected) caixa.innerHTML = cartaoAtencao(at, treinos, ctx);
  };
  caixa.addEventListener('click', (e) => cliqueProfessor(e, ctx, preencher));
  preencher();
  el.querySelectorAll('[data-ver-treino]').forEach((b) => b.addEventListener('click', () => verAlunosTreino(tr.mes, b.dataset.unidade, b.dataset.professor, ctx)));
  el.querySelectorAll('[data-lista]').forEach((b) => b.addEventListener('click', () => verLista(tr, b.dataset.unidade, b.dataset.professor, b.dataset.lista, ctx, !!b.dataset.todos)));
  // 297: contratos que não entram na conta do 1º treino (a lista é da academia; só o gestor salva — config_central)
  el.querySelectorAll('[data-fora-salvar]').forEach((b) => b.addEventListener('click', async () => {
    const campo = b.parentElement.querySelector('[data-fora-palavras]');
    b.disabled = true;
    try {
      await dados.salvarConfig('treinos_contratos_fora', palavrasFora(campo.value));
      toast('Lista salva. O 1º treino do aluno novo e a carteira dos professores já usam a lista nova.');
      await render(el, ctx);
    } catch (err) { erro(err); b.disabled = false; }
  }));
  // 299: o VIP conta nos treinos? (escolha da academia; só o gestor salva — config_central; sem a escolha, não conta)
  el.querySelectorAll('[data-vip-salvar]').forEach((b) => b.addEventListener('click', async () => {
    const conta = b.dataset.valor === 'true';
    b.disabled = true;
    try {
      await dados.salvarConfig('treinos_vip', conta);
      toast(conta ? 'Pronto: o VIP agora conta nos treinos e no cartão Professores.' : 'Pronto: o VIP saiu dos treinos e do cartão Professores.');
      await render(el, ctx);
    } catch (err) { erro(err); b.disabled = false; }
  }));
}

// 1. a leitura pronta (problema, causa, ação, quem e até quando): os avisos de treinos e de professor parado da lista do banco (a mesma do
// Painel e do WhatsApp das 22h), das unidades da tela; o "✓ Feito" fica no Painel. Embaixo, as respostas já dadas sobre professores
// (Saiu, Férias, Continua na academia), cada uma com o Desfazer — é aqui que se desfaz o "Férias", que não tem aviso.
function cartaoAtencao(at, treinos, ctx) {
  const uns = new Set(treinos.map((t) => t.unidade));
  const daTela = (a) => TIPOS_TREINO.has(a.tipo) && (!a.unidade || uns.has(a.unidade));
  const itens = at && !at.erro ? (at.abertos || []).filter(daTela) : null;
  const marcados = at && !at.erro ? (at.marcados || []).filter(daTela).length : 0;
  const op = { ...agoraSP(), comFeito: false, rotaAtual: '#/treinos' };
  const li = (a) => htmlItem(a, op);
  const limites = [...new Set(treinos.map((t) => avaliarTreinos(t).limite))];
  const prazo = limites.length === 1 ? `${limites[0]} dias` : 'o prazo limite da unidade';
  const corpo = itens === null
    ? `<p class="dica">Não deu para montar os avisos agora (${esc(at?.erro)}). Recarregue a página em alguns minutos.</p>`
    : itens.length
      ? `<ul class="lista-atencao">${itens.slice(0, MAX_AVISOS).map(li).join('')}</ul>${itens.length > MAX_AVISOS
        ? `<details class="como-ler"><summary>Ver mais (${itens.length - MAX_AVISOS})</summary><ul class="lista-atencao">${itens.slice(MAX_AVISOS).map(li).join('')}</ul></details>` : ''}`
      : `<p class="dica">✓ Nada fora do normal nos treinos: nenhum aluno novo esperando o 1º treino há ${NOVO_ESPERA_DIAS} dias ou mais, nenhum professor deixando vencer mais que a média, todos os alunos ativos com professor, nenhum professor com alunos parado há 3 semanas e nenhum professor com mais da metade dos treinos acima de ${prazo} (entre quem montou ${MIN_TREINOS_PRAZO} ou mais no mês).</p>`;
  // as respostas que já têm aviso na lista (passar os alunos) trazem o Desfazer lá; aqui ficam as outras (Férias, e quem já não tem aluno)
  const comAviso = new Set((itens || []).flatMap((a) => (a.tipo === 'prof-saiu' || a.tipo === 'prof-continua' ? (a.professores || []).map((p) => `${a.unidade}|${p.id_professor}`) : [])));
  // 348: só as respostas que ainda valem (o Férias vencido por um treino novo dele não aparece), da mesma lista
  const respostas = (at && !at.erro ? at.respostas || [] : []).filter((r) => uns.has(r.unidade) && !comAviso.has(`${r.unidade}|${r.id_professor}`));
  const linhaResp = (r) => `${esc(nomeProf(r.professor))}: "${PROF_SIT[r.situacao] || esc(r.situacao)}" em ${dataCurta(diaSP(r.marcado_em))}${uns.size > 1 ? ` (${esc(nomeUni(ctx, r.unidade))})` : ''}
    <button class="btn sec peq" data-prof-desfazer="${esc(r.unidade)}" data-prof="${esc(r.id_professor)}" data-nome="${esc(nomeProf(r.professor))}">Desfazer</button>`;
  return `<h2 style="margin-top:14px">Precisa da sua atenção</h2>${corpo}
    ${respostas.length ? `<p class="dica" style="margin-top:8px"><b>${comAviso.size ? 'Outras respostas' : 'Respostas'} sobre professores</b> (o sistema não pergunta de novo; Férias vale até um treino novo dele): ${respostas.map(linhaResp).join(' · ')}</p>` : ''}
    <p class="dica" style="margin-top:6px">Os avisos olham a situação de hoje e os treinos montados neste mês, qualquer que seja o mês escolhido acima: são os mesmos do Painel e do resumo das 22h.${marcados ? ` ${marcados === 1 ? '1 aviso marcado' : `${marcados} avisos marcados`} como feito no Painel não ${marcados === 1 ? 'aparece' : 'aparecem'} aqui.` : ''}</p>`;
}

// 2. 292–295 (Kaique, 04/12/2026: "gostei desse dias até o primeiro treino do aluno novo. Isso aí mostra quanto tempo o professor
// demora, né? Até montar esse treino"): a velocidade de cada professor com os alunos que entraram no mês (da 1ª vinda pela catraca
// até o 1º treino) e quem está esperando o treino HOJE. O aviso (no topo e no Painel) vem da lista do banco (atencao_lista).
function cartaoNovos(t, ctx, tr, mesNome) {
  const { nl, nt } = numeros(t);
  return `<div class="cartao"><h2>1º treino do aluno novo — ${esc(nomeUni(ctx, t.unidade))} <span class="selo cinza">${esc(mesNome)}</span></h2>
    ${secaoNovos(t, nl, nt, tr.mes, ctx.hoje(), ctx)}</div>`;
}
function secaoNovos(t, nl, nt, mes, hojeIso, ctx) {
  const nv = avaliarNovos(t.novos, t.novos_espera) || { alunos: 0, esperaHoje: 0, linhas: [] };
  const med = textoMediana(nv.dias_mediana);
  // 297 (Kaique, 07/12: "precisa ter um campo para a pessoa falar os contratos que não entram nessa conta igual temos contratos de cross
  // e as pessoas não tem treino"): quem entrou só num contrato da lista sai de todos os números do cartão; o total abre quem saiu
  const f = t.novos_fora || {};
  const tf = textoFora(t.novos_fora);
  const fora = tf ? ` · ${f.fora > 0 ? `${nt(f.fora, 'novo_fora')} ` : ''}${esc(tf)}` : '';
  const palavras = Array.isArray(f.palavras) ? f.palavras : [];
  const campoFora = `<p class="dica" style="margin-top:10px"><b>Contratos que não entram nesta conta</b>: para o aluno que entra num plano sem treino com professor (como o Cross). Escreva uma parte do nome do contrato, separando por vírgula; sem acento e sem maiúscula também vale. Sai da conta quem entrou só em contratos com essas palavras (quem entrou também num plano de academia continua). O nome do contrato de cada aluno novo vem da leitura do Saldo, toda manhã. Vale também no cartão Treinos por professor: lá, o aluno desses contratos só conta se já tem treino (o contrato de cada aluno vem da leitura da carteira, toda madrugada).${(f.contratos || []).length ? ` Em ${esc(mesMinusculo(mes))}, saíram pelos contratos: ${esc(f.contratos.map((k) => k.nome).join(', '))}.` : ''}</p>
    ${ctx.ehSuper ? `<div class="linha-acoes" style="margin-top:6px"><input class="ctrl" data-fora-palavras value="${esc(palavras.join(', '))}" placeholder="domínio, cross" style="max-width:360px"><button class="btn sec peq" data-fora-salvar>Salvar</button></div>`
      : `<p class="dica">${palavras.length ? `Hoje: ${esc(palavras.join(', '))}.` : 'Hoje nenhum contrato fica fora.'} Quem muda é o gestor da academia.</p>`}`;
  const topo = nv.alunos
    ? `${nt(nv.alunos, 'novos')} ${pv(nv.alunos, 'aluno entrou', 'alunos entraram')} (matrícula ou rematrícula) · ${nt(nv.montados, 'novo_montado')} com o 1º treino${nv.montados ? ` (${nt(nv.ate_2_dias, 'novo_rapido')} em até ${NOVO_RAPIDO_DIAS} dias${med ? `; metade ${esc(med)}` : ''})` : ''} · ${nt(nv.esperando, 'novo_esperando')} ${pv(nv.esperando, 'veio e está', 'vieram e estão')} sem treino · ${nt(nv.nao_veio, 'novo_nao_veio')} ainda não ${pv(nv.nao_veio, 'veio', 'vieram')}${nv.ja_tinha ? ` · ${nt(nv.ja_tinha, 'novo_ja_tinha')} ${pv(nv.ja_tinha, 'voltou', 'voltaram')} com o treino de antes valendo` : ''}${nv.nao_lido ? ` · ${nt(nv.nao_lido, 'novo_nao_lido')} com a catraca ainda não lida` : ''}${fora}.`
    : `${textoSemEntradas(mes, hojeIso)}${fora}`;
  const hoje = nv.esperaHoje
    ? `<b style="color:var(--danger)">Hoje: ${nt(nv.esperaHoje, 'novo_espera_hoje')} ${pv(nv.esperaHoje, 'aluno novo já veio e está', 'alunos novos já vieram e estão')} sem treino há ${NOVO_ESPERA_DIAS} dias ou mais.</b>`
    : `✓ Hoje nenhum aluno novo está esperando o 1º treino há ${NOVO_ESPERA_DIAS} dias ou mais.`;
  const linha = (p) => `<tr><td class="nome">${esc(nomeProf(p.professor))}</td>
      <td>${p.montados ? `<b>${nl(p.montados, 'novo_montado', p.professor)}</b>` : '—'}</td>
      <td>${p.montados ? nl(p.ate_2_dias, 'novo_rapido', p.professor) : '—'}</td>
      <td>${textoMediana(p.dias_mediana) ? esc(textoMediana(p.dias_mediana)) : '—'}</td>
      <td>${p.esperaHoje ? `<b style="color:var(--danger)">${nl(p.esperaHoje, 'novo_espera_hoje', p.professor)}</b>` : '0'}</td></tr>`;
  return `<p class="dica">${topo}</p><p class="dica" style="margin-top:4px">${hoje}</p>
    ${nv.linhas.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Professor</th><th>1º treinos montados</th><th>Em até ${NOVO_RAPIDO_DIAS} dias</th><th>Metade dos 1º treinos</th><th>Esperando hoje (${NOVO_ESPERA_DIAS}+ dias)</th></tr></thead><tbody>
    ${nv.linhas.map(linha).join('')}</tbody></table></div>` : ''}
    <details class="como-ler"><summary>Como é contado</summary><p class="dica">Conta quem entrou no mês (matrícula ou rematrícula, como no Saldo; entradas lidas desde novembro de 2026). O relógio começa na 1ª vinda pela catraca a partir do início do plano (entrada barrada não conta): se o aluno some depois da matrícula, não é atraso do professor. Ele para no 1º treino montado na EVO para o aluno a partir de 30 dias antes do início (o treino da aula experimental vale, e conta como 0 dia); treino excluído ou sem nenhuma série não vale. 1º treinos montados = do professor que montou o treino; esperando = do professor da carteira de hoje (sem professor na ficha = "Sem professor responsável"). Metade dos 1º treinos = metade dos alunos novos do professor recebeu o treino em até esse número de dias (a outra metade esperou mais). Rematrícula com um treino de antes ainda valendo = já tinha treino (não precisa de outro). Esperando hoje = quem entrou nos últimos 60 dias, já veio e está sem treino há ${NOVO_ESPERA_DIAS} dias ou mais — o mesmo em qualquer mês escolhido, para o aviso não sumir na virada do mês. A catraca de cada aluno novo é lida toda madrugada; enquanto não é lida, o treino conta os dias desde o início do plano.</p>${campoFora}</details>`;
}

// 3. Treinos por professor (plano E): a tabela como prova dos avisos do topo
function cartaoTreinos(t, ctx, tr, mesNome) {
  const av = avaliarTreinos(t);
  const nome = nomeUni(ctx, t.unidade);
  const desde = av.lidos_desde ? ` (desde ${nomeMesCap(+String(av.lidos_desde).slice(0, 4), +String(av.lidos_desde).slice(5, 7))})` : '';
  const aviso = av.incompleto ? `<p class="dica" style="margin-top:6px">⚠️ Leitura dos treinos ainda incompleta: ${av.meses_lidos ?? 0} de 12 meses lidos da EVO${desde}. Até completar (a leitura continua sozinha toda madrugada), "sem treino" pode estar maior que o real: o aluno pode ter um treino mais antigo.</p>` : '';
  const { nl, nt } = numeros(t);
  // 298 (Kaique, 07/12: "conta os alunos do domínio que já possuem o treino. Agora, aqueles que nem possuem, não conta"): o aluno sem
  // nenhum treino e só com contrato da lista sai de alunos, sem treino e sem professor; o total abre quem saiu
  const cf = t.carteira_fora || {};
  const tcf = textoCarteiraFora(t.carteira_fora);
  const fora = tcf ? ` · ${cf.fora > 0 ? `${nt(cf.fora, 'carteira_fora')} ` : ''}${esc(tcf)}` : '';
  // 299 (Kaique, 07/12: "fazer essa divisão igual a Evo faz, de quem é aluno e de quem é VIP. E aí, o gestor ele escolhe se o VIP ele fica
  // ativado ou não... Por padrão, o VIP vai vir desativado"): o total de VIP abre quem são; o gestor liga ou desliga no "Como é contado"
  const cv = t.carteira_vip || {};
  const tcv = textoCarteiraVip(t.carteira_vip);
  const vip = tcv ? ` · ${cv.vip > 0 ? `${nt(cv.vip, 'carteira_vip')} ` : ''}${esc(tcv)}` : '';
  const campoVip = `<p class="dica" style="margin-top:10px"><b>VIP nos treinos</b>: VIP = aluno com todos os contratos de hoje numa categoria VIP da EVO (a academia marca a categoria de cada contrato na EVO), como o painel da EVO separa aluno e VIP. Quem paga um plano e também tem um contrato VIP continua aluno. ${cv.conta ? 'Hoje o VIP conta: entra em alunos, em dia, vencidos, sem treino e sem professor.' : 'Hoje o VIP não conta (o padrão): fica fora de alunos, em dia, vencidos, sem treino e sem professor, tenha treino ou não.'} A escolha vale para todas as unidades da academia, aqui e também no cartão de cada unidade na tela Professores (alunos, saídas e em risco de cada professor). O VIP de cada aluno vem da leitura da carteira, toda madrugada.</p>
    ${ctx.ehSuper ? `<div class="linha-acoes" style="margin-top:6px"><button class="btn sec peq" data-vip-salvar data-valor="${cv.conta ? 'false' : 'true'}">${cv.conta ? 'Tirar o VIP da conta' : 'Contar o VIP nos cartões dos professores'}</button></div>`
      : '<p class="dica">Quem muda é o gestor da academia.</p>'}`;
  const verBtn = (prof) => `<span class="sub"><button class="btn sec peq" data-ver-treino data-unidade="${esc(t.unidade)}" data-professor="${esc(prof)}">Ver alunos</button></span>`;
  const linha = (p) => { const [cor, rot] = SIT_TREINO[p.status]; return `<tr><td>${p.posicao ? `${p.posicao}º` : '—'}</td>
      <td class="nome">${esc(nomeProf(p.professor))}${p.vencido + p.sem_treino ? verBtn(p.professor) : ''}</td>
      <td>${nl(p.semana, 'montados_semana', p.professor)}</td><td><b>${nl(p.mes, 'montados_mes', p.professor)}</b></td>
      <td>${p.mes ? `<b${temPrazoLongo(p) ? ' style="color:var(--danger)"' : ''}>${nl(p.acima, 'acima', p.professor)}</b> de ${nl(p.mes, 'montados_mes', p.professor)}` : '—'}</td>
      <td>${faixaPrazo(p) ? nl(p.mes, 'prazos', p.professor, esc(faixaPrazo(p).replace(/^metade /, ''))) : '—'}</td>
      <td>${textoSemSerie(p) ? `<b${temSemSerie(p) ? ' style="color:var(--danger)"' : ''}>${nl(p.sem_serie, 'sem_serie', p.professor)}</b> de ${nl(p.mes, 'montados_mes', p.professor)}` : '—'}</td>
      <td>${p.alunos ? nl(p.alunos, 'carteira', p.professor) : '—'}</td><td>${p.alunos ? nl(p.em_dia, 'em_dia', p.professor) : '—'}</td>
      <td>${p.alunos ? `<b>${nl(p.vencido, 'treino_vencido', p.professor)}</b><span class="sub">${pc(p.pctVencido)}</span>` : '—'}</td>
      <td>${p.alunos ? nl(p.sem_treino, 'sem_treino', p.professor) : '—'}</td>
      <td><span class="selo ${cor}">${rot}</span></td></tr>
      <tr><td colspan="12" class="dica" style="padding-top:0">💡 ${esc(p.leitura)}</td></tr>`; };
  const sem = av.semProfessor ? `<tr><td>—</td><td class="nome">Sem professor responsável${verBtn(SEM_PROFESSOR)}</td>
      <td>—</td><td>—</td><td>—</td><td>—</td><td>—</td><td>${nl(av.semProfessor.alunos, 'sem_professor', SEM_PROFESSOR)}</td><td colspan="3" class="dica">sem professor na ficha</td>
      <td><span class="selo ${SIT_TREINO.sem_professor[0]}">${SIT_TREINO.sem_professor[1]}</span></td></tr>
      <tr><td colspan="12" class="dica" style="padding-top:0">💡 ${esc(av.semProfessor.leitura)}</td></tr>` : '';
  return `<div class="cartao"><h2>Treinos por professor — ${esc(nome)} <span class="selo cinza selo-longo">${nt(av.alunos_ativos, 'carteira')} alunos ativos${fora}${vip} · ${nt(av.montados_mes, 'montados_mes')} treinos montados em ${esc(mesNome)}${av.montados_mes ? ` · ${nt(av.acima, 'acima')} de ${nt(av.montados_mes, 'montados_mes')} treinos acima de ${av.limite} dias` : ''}${av.montados_mes && av.series_lidas ? ` · ${nt(av.sem_serie, 'sem_serie')} sem série` : ''}${av.lido_em ? ` · lido da EVO em ${dataCurta(av.lido_em)}` : ''}</span></h2>
    ${aviso}
    <p class="dica" style="margin:10px 0 4px">Clique em qualquer número sublinhado para ver a lista de quem está nele (código e nome da EVO).</p>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Posição</th><th>Professor</th><th>Montados na semana</th><th>No mês</th><th>Acima de ${av.limite} dias</th><th>Metade dos treinos</th><th>Sem série</th><th>Alunos na carteira</th><th>Em dia</th><th>Vencidos</th><th>Sem treino (12 meses)</th><th>Situação</th></tr></thead><tbody>
    ${av.linhas.map(linha).join('')}${sem}${!av.linhas.length && !sem ? `<tr><td colspan="12">${vazio('Nenhum professor com treino ou carteira nesta unidade.')}</td></tr>` : ''}
    </tbody></table></div>
    <details class="como-ler"><summary>Como é contado</summary><p class="dica">Montados = treinos criados na EVO no mês, pelo professor que montou (excluídos não contam); na semana = de ${dataCurta(tr.semana_de)} a ${dataCurta(tr.ate)}. Prazo = validade − início do treino (sem início, a data em que foi montado). Acima = treinos do mês com prazo maior que ${av.limite} dias (${ctx.ehSuper ? 'muda em Configurações → Professores' : 'quem muda é o gestor da academia'}); vira atenção (em vermelho) quando passa da metade dos treinos do professor no mês, e só para quem montou ${MIN_TREINOS_PRAZO} ou mais: com menos, um treino só decide a conta. Metade dos treinos = a faixa onde fica a metade do meio dos treinos do mês (um quarto tem prazo menor e um quarto maior): um treino de 600 dias não puxa a conta, e o professor que usa dois prazos bem diferentes aparece com os dois. Sem série = treino montado no mês que a EVO informa, pela integração, sem nenhuma série (A, B, C…) cadastrada; fica em vermelho a partir de 3 no mês. Abra alguns na EVO para conferir se estão mesmo sem exercícios antes de cobrar o professor. A EVO não informa pela integração quais exercícios cada treino tem, só as séries: por isso não dá para contar quantos exercícios o professor trocou de um treino para o outro. Aparece "—" enquanto a leitura da madrugada não relê o mês com essa contagem. Alunos, em dia, vencidos e sem treino são da carteira de HOJE (professor responsável da ficha na EVO, aba Conexões), mesmo olhando um mês anterior: em dia = o último treino vale até hoje ou depois; vencido = venceu antes de hoje (conta para o professor da carteira, não para quem montou); sem treino = nenhum treino montado nos últimos 12 meses (a plataforma lê 12 meses de treinos da EVO; a ficha pode ter um mais antigo). Aluno sem treino nos últimos 12 meses que só tem contrato da lista "Contratos que não entram nesta conta" (em "Como é contado" do 1º treino do aluno novo; ${(cf.palavras || []).length ? `hoje: ${esc(cf.palavras.join(', '))}` : 'hoje vazia'}) fica fora de alunos, sem treino e sem professor: esse contrato não pede treino com professor. O aluno desse contrato que já tem treino (em dia ou vencido) conta normalmente. O contrato de cada aluno vem da leitura da carteira, toda madrugada. A situação compara o % de vencidos de cada professor com a média da unidade (${pc(av.media)}; folga de ${FOLGA} pontos; só avalia quem tem ${MIN_ALUNOS}+ alunos).</p>${campoVip}</details></div>`;
}

// 233 (Kaique, 03/12/2026: "cada item desse com números tem que ser clicável para mostrar a lista de quem são as pessoas que estão
// ali"): a lista de um número — exatamente quem (ou qual treino) forma o número, com planilha para auditar
// todos (235): o total do topo do cartão — a unidade inteira, com a coluna Professor
function verLista(tr, unidade, professor, lista, ctx, todos = false) {
  const L = LISTAS_TREINO[lista];
  if (!L) return;
  const sem = professor === SEM_PROFESSOR;
  // a lista 'sem_professor' já diz no título; as do aluno novo (292–295) abertas da linha "Sem professor responsável" dizem de quem são
  const titulo = `${todos && L.tituloUnidade ? L.tituloUnidade : L.titulo}${todos || (sem && L.tipo !== 'novo') ? '' : ` — ${nomeProf(professor)}`} — ${nomeUni(ctx, unidade)}`;
  return abrirLista(titulo, async () => {
    const r = await (todos ? guardada([tr.mes, unidade, '*', 'treinos', lista].join('|'), () => dados.professoresAlunos(tr.mes, unidade, null, { lista, todos: true }))
      : dados.professoresAlunos(tr.mes, unidade, professor, { lista }));
    const itens = r.alunos || [];
    const treino = L.tipo === 'treino';
    const novo = L.tipo === 'novo';   // 292–295: 1º treino do aluno novo
    const cab = novo ? COLUNAS_NOVOS : treino ? ['Código EVO', 'Aluno', 'Montado em', 'Prazo', 'Vale até', ...(lista === 'sem_serie' ? ['Sessões feitas'] : []), ...(lista === 'prazos' ? ['Metade do meio'] : [])] : COLUNAS_TREINO_ALUNOS;
    const linhas = novo ? linhasNovos(itens) : treino ? linhasTreinosMontados(itens, { metade: lista === 'prazos', sessoes: lista === 'sem_serie' }) : linhasTreinoAlunos(itens);
    return {
      resumo: resumoLista(lista, itens.length, { mesNome: mesMinusculo(tr.mes), semana_de: tr.semana_de, ate: tr.ate, limite: r.limite, unidade: todos }),
      aviso: [r.aviso, novo ? avisoInativos(itens) : ''].filter(Boolean).join(' '),   // 480: quem já está inativo fica, com o aviso
      cab: todos ? [cab[0], cab[1], 'Professor', ...cab.slice(2)] : cab,
      linhas: todos ? linhasComProfessor(linhas, itens) : linhas,
      arquivo: `${lista.replace(/_/g, '-')}-${todos ? `unidade-${nomeArquivo(nomeUni(ctx, unidade))}` : sem ? 'sem-professor' : nomeArquivo(nomeProf(professor))}-${String(tr.mes).slice(0, 7)}.csv`,
      ...(novo ? { negrito: (c) => c === 'Esperando treino' || String(c).startsWith('esperando há') } : {}),
    };
  }, todos && L.tipo === 'aluno' ? ESPERA_UNIDADE : undefined);
}

// "Ver alunos" da tabela (plano E): do professor, os alunos ativos da carteira de hoje com treino vencido e sem treino;
// na linha "Sem professor responsável", os alunos ativos sem professor na ficha — para o gestor colocar o professor na EVO
function verAlunosTreino(mes, unidade, professor, ctx) {
  const sem = professor === SEM_PROFESSOR;
  const titulo = `${sem ? 'Sem professor responsável' : `Treinos de ${nomeProf(professor)}`} — ${nomeUni(ctx, unidade)}`;
  return abrirLista(titulo, async () => {
    const pedidos = sem ? [{ lista: 'sem_professor' }] : [{ lista: 'treino_vencido' }, { lista: 'sem_treino' }];
    const respostas = await Promise.all(pedidos.map((p) => dados.professoresAlunos(mes, unidade, professor, p)));
    const alunos = respostas.flatMap((x) => x.alunos || []);
    const linhas = linhasTreinoAlunos(alunos);
    const nV = alunos.filter((a) => a.treino === 'vencido').length;
    const nS = alunos.filter((a) => a.treino === 'sem_treino').length;
    return {
      resumo: sem ? `${linhas.length} aluno(s) ativo(s) sem professor responsável na EVO: coloque o professor na ficha de cada um (aba Conexões).`
        : `${nV} com treino vencido · ${nS} sem treino nos últimos 12 meses (alunos ativos da carteira de hoje).`,
      aviso: [...new Set(respostas.map((x) => x.aviso).filter(Boolean))].join(' '),
      cab: COLUNAS_TREINO_ALUNOS, linhas, negrito: (c, i) => i === 2 && !String(c).startsWith('Em dia'), vazio: 'Nenhum aluno nesta lista.',
      arquivo: `alunos-${sem ? 'sem-professor' : `treinos-${nomeArquivo(nomeProf(professor))}`}-${nomeArquivo(nomeUni(ctx, unidade))}.csv`,
    };
  });
}
