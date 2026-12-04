// Professores e treinos (era Análises → Professores; tela própria no menu desde 03/12/2026) (27/11/2026, pedido do Kaique): por unidade e professor,
//  • retenção: dos alunos das turmas dele, quantos saíram no mês (cancelou ou venceu sem renovar), comparado com a média da
//    unidade e com o mesmo período do mês anterior; quantos entraram na lista de risco de abandono;
//  • aula experimental: quantos interessados fizeram a experimental com ele e quantos viraram cliente em até 30 dias.
// Turmas vêm da agenda da EVO (lida todo dia, desde agosto/2026; dia com a agenda vazia é avisado no rodapé da experimental, 227);
// saídas, da leitura de saldo do mês. Experimental com falta não conta (227).
// 02/12/2026 (plano E, professores × treinos): na academia ("carteira" ou "As duas") com treinos lidos da EVO, um cartão Treinos
// por unidade — leitura pronta no topo (problema, causa e ação, os mesmos avisos do Painel) e a tabela como prova: quem monta mais
// e menos, quantos treinos de cada professor passam do prazo limite e a faixa dos prazos (232), quem deixa vencer (pela carteira de hoje) e os alunos ativos sem professor, com
// "Ver alunos". Em "As duas" a unidade aparece pela grade (natação) e pela carteira (academia), cada professor na parte do seu tipo.
import * as dados from '../dados.js?v=20261204191245';
import { esc, vazio, nomeMesCap, dataCurta } from '../ui.js?v=20261204191245';
import { avaliarUnidade, MIN_ALUNOS, FOLGA, SEM_PROFESSOR, textoModo, semCarteiraNoMes, linhasAlunos, avaliarTreinos, itensTreinos,
  linhasTreinoAlunos, COLUNAS_TREINO_ALUNOS, chaveUM, unidadesDuas, nomeProfessor, temPrazoLongo, MIN_TREINOS_PRAZO, avisoAgenda, funilExperimental,
  faixaPrazo, LISTAS_TREINO, linhasTreinosMontados, resumoLista, LISTAS_RETENCAO, filtrarRetencao, resumoRetencao, linhasComProfessor,
  LISTAS_EXPERIMENTAL, resumoExperimental, linhasExperimental, CAB_EXPERIMENTAL, textoSemSerie, temSemSerie, avaliarNovos, textoMediana, linhasNovos,
  COLUNAS_NOVOS, NOVO_RAPIDO_DIAS, NOVO_ESPERA_DIAS, textoSemEntradas } from '../professores-regras.js?v=20261204191245';
import { numLista, abrirLista, nomeArquivo } from './_pessoas.js?v=20261204191245';

let escolhido = null;
const SIT = { perde_mais: ['vermelho', 'Perde mais'], perde_menos: ['verde', 'Segura bem'], na_media: ['azul', 'Na média'], poucos: ['cinza', 'Poucos alunos'],
  sem_professor: ['laranja', 'Definir na EVO'] };
const SIT_TREINO = { vence_mais: ['vermelho', 'Deixa vencer mais'], em_dia: ['verde', 'Treinos em dia'], na_media: ['azul', 'Na média'],
  poucos: ['cinza', 'Poucos alunos'], sem_professor: ['laranja', 'Definir na EVO'] };
const pc = (v) => (v == null ? '—' : `${String(v).replace('.', ',')}%`);
const nomeProf = nomeProfessor;
const nomeUni = (ctx, id) => ctx.nomeUnidade(id).replace('Positiva ', '').replace('Acqua ', '');
const mesMinusculo = (mes) => nomeMesCap(+String(mes).slice(0, 4), +String(mes).slice(5, 7)).replace(/\/\d{4}$/, '').toLowerCase();
// listas guardadas só enquanto a tela está aberta: os números da mesma linha (alunos, saíram, cancelaram…) abrem partes da lista do
// professor sem buscar na EVO de novo, e o total do cartão aberto duas vezes também. Resposta com aviso (nomes faltando) não fica.
let listas = new Map();
function guardada(chave, buscar) {
  if (!listas.has(chave)) {
    const p = buscar();
    listas.set(chave, p);
    p.then((r) => { if (r?.aviso) listas.delete(chave); }, () => listas.delete(chave));
  }
  return listas.get(chave);
}
const alunosDoProfessor = (mes, unidade, professor, modo) => guardada([mes, unidade, professor, modo].join('|'), () => dados.professoresAlunos(mes, unidade, professor, { modo }));
// a unidade inteira (235): o total do topo do cartão; 'sairam' vem filtrado do banco (não busca 700 nomes para mostrar 14)
const alunosDaUnidade = (mes, unidade, modo, lista) => guardada([mes, unidade, '*', modo, lista].join('|'),
  () => dados.professoresAlunos(mes, unidade, null, { modo, lista, todos: true }));
const ESPERA_UNIDADE = 'Buscando os alunos na EVO… A unidade inteira pode levar até 1 minuto.';
// aula experimental (236): os interessados de um professor (exp_*) ou da unidade (funil_* e a soma "Na unidade"), lista a lista
const interessadosDe = (mes, unidade, professor, modo, lista) => guardada([mes, unidade, professor ?? '*', modo, lista].join('|'),
  () => dados.professoresAlunos(mes, unidade, professor, { modo, lista, todos: !professor }));

export async function render(el, ctx) {
  const hoje = ctx.hoje();
  const meses = [];
  for (let k = 0; k < 6; k++) { const d = new Date(`${hoje.slice(0, 7)}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - k); meses.push(d.toISOString().slice(0, 10)); }
  escolhido ||= meses[0];
  listas = new Map();
  const [r, tr] = await Promise.all([dados.professoresPainel(escolhido), dados.professoresTreinos(escolhido).catch(() => null)]);
  const [a, m] = [+r.mes.slice(0, 4), +r.mes.slice(5, 7)];
  const [a2, m2] = [+r.anterior.mes.slice(0, 4), +r.anterior.mes.slice(5, 7)];
  const fechado = r.ate.slice(8, 10) === new Date(Date.UTC(a, m, 0)).toISOString().slice(8, 10);
  const rotuloAnt = fechado ? nomeMesCap(a2, m2) : `${nomeMesCap(a2, m2)} até o dia ${r.anterior.ate.slice(8, 10)}`;
  // "As duas" (02/12/2026): a mesma unidade vem pela grade e pela carteira — a comparação com o mês anterior é do mesmo modo
  const antes = new Map((r.antes || []).map((u) => [chaveUM(u), u]));
  const visiveis = (r.atual || []).filter((u) => !ctx.unidade || u.unidade === ctx.unidade);
  const duas = unidadesDuas(visiveis);
  // 01/12/2026: grade de aulas (Acqua) ou carteira do professor (professor responsável do cadastro na EVO) — escolhido nas Configurações
  const modo = duas.size ? 'ambos' : visiveis[0]?.modo || 'carteira';
  const unidades = visiveis.map((u) => ({ ...avaliarUnidade(u, antes.get(chaveUM(u))), modo: u.modo, carteira_desde: u.carteira_desde,
    semDados: semCarteiraNoMes(u, r.mes), duas: duas.has(u.unidade) }));
  // cartão Treinos logo depois do cartão da carteira da mesma unidade (sem ele, no fim)
  const treinos = (tr?.unidades || []).filter((u) => !ctx.unidade || u.unidade === ctx.unidade);
  const usados = new Set();
  const blocos = unidades.map((u) => {
    const t = u.modo !== 'grade' && !usados.has(u.unidade) ? treinos.find((x) => x.unidade === u.unidade) : null;
    if (t) usados.add(t.unidade);
    return cartaoUnidade(u, ctx, rotuloAnt, r.agenda?.[u.unidade], r.funil?.[u.unidade]) + (t ? cartaoTreinos(t, ctx, tr) : '');
  }).concat(treinos.filter((t) => !usados.has(t.unidade)).map((t) => cartaoSemCarteira(t, ctx) + cartaoTreinos(t, ctx, tr)));
  const txtGrade = `${r.turmas_lidas_desde ? `Agenda das turmas lida desde ${dataCurta(r.turmas_lidas_desde)} (${r.turmas_dias} dias)` : 'A agenda das turmas está sendo lida agora'} — enquanto o histórico desde agosto não termina de carregar, os meses anteriores podem vir incompletos.`;
  const txtCarteira = 'A EVO guarda só o professor responsável de hoje: a carteira começa no mês antes da 1ª leitura da EVO, e os meses anteriores ficam sem dados. A aula experimental conta para o professor da aula na grade.';
  el.innerHTML = `
    <div class="cartao"><div class="linha-acoes"><label class="campo">Mês<select class="ctrl" id="mes">${meses.map((x) => `<option value="${x}" ${x === escolhido ? 'selected' : ''}>${nomeMesCap(+x.slice(0, 4), +x.slice(5, 7))}</option>`).join('')}</select></label></div>
      <p class="dica" style="margin-top:8px">${esc(textoModo(modo))}
        Saíram = cancelaram ou o contrato venceu sem renovar no mês. A comparação é com a média da unidade (folga de ${FOLGA} pontos; só avalia quem tem ${MIN_ALUNOS}+ alunos) e com ${esc(rotuloAnt)}.
        ${modo === 'grade' ? txtGrade : modo === 'ambos' ? `${txtGrade} ${txtCarteira}` : txtCarteira}
        Para mudar o que a academia tem (natação, academia ou as duas): ${ctx.ehSuper ? 'Configurações → Professores' : 'peça ao gestor da academia'}.</p></div>
    ${blocos.length ? blocos.join('') : `<div class="cartao">${vazio(modo === 'grade' ? 'Ainda não há turmas lidas da EVO para este mês. A leitura roda sozinha; volte em algumas horas.' : 'Sem dados da carteira neste mês: a carteira dos professores começa no mês antes da 1ª leitura da EVO (lida toda madrugada).')}</div>`}`;
  el.querySelector('#mes').onchange = (e) => { escolhido = e.target.value; render(el, ctx); };
  el.querySelectorAll('[data-ver-alunos]').forEach((b) => b.addEventListener('click', () => verAlunos(r.mes, b.dataset.unidade, b.dataset.professor, ctx, b.dataset.modo)));
  el.querySelectorAll('[data-ret]').forEach((b) => b.addEventListener('click', () => verRetencao(r.mes, b.dataset, ctx)));
  el.querySelectorAll('[data-exp]').forEach((b) => b.addEventListener('click', () => verExperimental(r.mes, b.dataset, ctx)));
  el.querySelectorAll('[data-ver-treino]').forEach((b) => b.addEventListener('click', () => verAlunosTreino(tr.mes, b.dataset.unidade, b.dataset.professor, ctx)));
  el.querySelectorAll('[data-lista]').forEach((b) => b.addEventListener('click', () => verLista(tr, b.dataset.unidade, b.dataset.professor, b.dataset.lista, ctx, !!b.dataset.todos)));
}

// mês sem carteira lida (o cartão Treinos fica sozinho, ex.: Club antes de novembro): diz por que a retenção não aparece
function cartaoSemCarteira(t, ctx) {
  return `<div class="cartao"><h2>${esc(nomeUni(ctx, t.unidade))}</h2>${vazio('Sem dados da carteira neste mês: a carteira dos professores começa no mês antes da 1ª leitura da EVO (lida toda madrugada).')}</div>`;
}

// funil (230): agendadas → vieram → viraram cliente, da unidade inteira; em "As duas" só no cartão da natação (não repete)
function cartaoUnidade(u, ctx, rotuloAnt, agenda, funil) {
  // 236: cada número do funil abre os interessados dele (o texto leva os botões: não escapar de novo)
  const txtFunil = !u.duas || u.modo === 'grade' ? funilExperimental(funil, (n, lista) => numLista(n, { exp: lista, unidade: u.unidade, modo: u.modo || 'carteira', todos: 1 })) : '';
  const nome =`${nomeUni(ctx, u.unidade)}${u.duas ? ` · ${u.modo === 'grade' ? 'natação' : 'academia'}` : ''}`;
  if (u.semDados) {
    const desde = u.carteira_desde ? nomeMesCap(+String(u.carteira_desde).slice(0, 4), +String(u.carteira_desde).slice(5, 7)) : null;
    return `<div class="cartao"><h2>${esc(nome)}</h2>${vazio(desde ? `Sem dados da carteira neste mês: a carteira dos professores começa em ${desde}.` : 'A carteira dos professores ainda não foi lida da EVO. A leitura roda sozinha toda madrugada.')}</div>`;
  }
  // números clicáveis (03/12/2026): cada número da linha abre a parte da lista do professor que forma ele
  const nr = (n, lista, p) => numLista(n, { ret: lista, unidade: u.unidade, professor: p.professor, modo: u.modo || 'carteira' });
  const ne = (n, lista, p) => numLista(n, { exp: lista, unidade: u.unidade, professor: p.professor, modo: u.modo || 'carteira' });
  // 235: os totais do topo abrem a lista da unidade inteira
  return `<div class="cartao"><h2>${esc(nome)} <span class="selo cinza">${numLista(u.alunos, { ret: 'alunos', unidade: u.unidade, modo: u.modo || 'carteira', todos: 1 })} alunos ${u.modo === 'grade' ? 'nas turmas' : 'na carteira'} · ${numLista(u.sairam, { ret: 'sairam', unidade: u.unidade, modo: u.modo || 'carteira', todos: 1 })} saíram · média ${pc(u.media)}</span></h2>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Professor</th><th>Alunos</th><th>Saíram no mês</th><th>% de saída</th><th>${esc(rotuloAnt)}</th><th>Em risco</th><th>Aula experimental</th><th>Situação</th></tr></thead><tbody>
    ${u.linhas.map((p) => { const [cor, rot] = SIT[p.status]; return `<tr><td class="nome">${esc(nomeProf(p.professor))}${p.alunos
      ? `<span class="sub"><button class="btn sec peq" data-ver-alunos data-unidade="${esc(u.unidade)}" data-modo="${esc(u.modo || 'carteira')}" data-professor="${esc(p.professor)}">Ver alunos</button></span>` : ''}</td>
      <td>${p.alunos ? nr(p.alunos, 'alunos', p) : '—'}</td>
      <td>${p.alunos ? `<b>${nr(p.sairam, 'sairam', p)}</b><span class="sub">${nr(p.cancelaram, 'cancelaram', p)} cancelaram · ${nr(p.venceram, 'venceram', p)} venceram</span>` : '—'}</td>
      <td><b>${pc(p.taxa)}</b></td>
      <td>${pc(p.taxaAnt)}</td>
      <td>${p.alunos ? nr(p.em_risco, 'em_risco', p) : '—'}</td>
      <td>${p.experimentais ? `${ne(p.viraram_cliente, 'exp_viraram', p)} de ${ne(p.experimentais, 'exp_fizeram', p)} viraram cliente<span class="sub">${pc(p.conversao)}</span>` : '<span class="dica">nenhuma</span>'}</td>
      <td><span class="selo ${cor}">${rot}</span></td></tr>
      <tr><td colspan="8" class="dica" style="padding-top:0">💡 ${esc(p.leitura)}</td></tr>`; }).join('') || `<tr><td colspan="8">${vazio('Sem professores com turmas lidas neste mês.')}</td></tr>`}
    </tbody></table></div>
    <p class="dica">Clique em qualquer número sublinhado para ver a lista de quem está nele (código e nome da EVO).
    Aula experimental: cada interessado que agenda entra numa turma, e a turma tem um professor — é assim que a experimental fica com ele. Só conta quem veio à aula (falta não conta). ${txtFunil ? `<b>${txtFunil}</b>` : u.experimentais ? `Na unidade, ${numLista(u.experimentais, { exp: 'exp_fizeram', unidade: u.unidade, modo: u.modo || 'carteira', todos: 1 })} no mês e ${pc(u.conversaoUnidade)} viraram cliente.` : 'Nenhuma registrada neste mês ainda.'} Vem da agenda da EVO (o interessado fica inscrito na aula).${avisoAgenda(agenda) ? ` <b>${esc(avisoAgenda(agenda))}</b>` : ''}</p></div>`;
}

// Cartão Treinos (plano E): a leitura pronta (os mesmos avisos do Painel) e a tabela como prova
function cartaoTreinos(t, ctx, tr) {
  const av = avaliarTreinos(t);
  const nome = nomeUni(ctx, t.unidade);
  const mesNome = nomeMesCap(+tr.mes.slice(0, 4), +tr.mes.slice(5, 7));
  const itens = itensTreinos([t], () => nome, tr.mes);
  const leitura = itens.length
    ? `<ul class="lista-atencao">${itens.map((i) => `<li><b>⚠️ ${esc(i.texto)}</b><span>O que fazer: ${esc(i.acao)}</span></li>`).join('')}</ul>`
    : `<p class="dica">✓ Nada fora do normal nos treinos: nenhum professor com mais da metade dos treinos acima de ${av.limite} dias (entre quem montou ${MIN_TREINOS_PRAZO} ou mais no mês), nenhum deixando vencer mais que a média, todos os alunos ativos com professor e nenhum aluno novo esperando o 1º treino há ${NOVO_ESPERA_DIAS} dias ou mais.</p>`;
  const desde = av.lidos_desde ? ` (desde ${nomeMesCap(+String(av.lidos_desde).slice(0, 4), +String(av.lidos_desde).slice(5, 7))})` : '';
  const aviso = av.incompleto ? `<p class="dica" style="margin-top:6px">⚠️ Leitura dos treinos ainda incompleta: ${av.meses_lidos ?? 0} de 12 meses lidos da EVO${desde}. Até completar (a leitura continua sozinha toda madrugada), "sem treino" pode estar maior que o real: o aluno pode ter um treino mais antigo.</p>` : '';
  // 233: cada número abre a lista de quem está nele (zero não abre nada)
  const nl = (n, lista, prof, conteudo = n) => numLista(n, { lista, unidade: t.unidade, professor: prof }, conteudo);
  const nt = (n, lista) => numLista(n, { lista, unidade: t.unidade, todos: 1 });   // 235: total do topo = a unidade inteira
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
  return `<div class="cartao"><h2>Treinos — ${esc(nome)} <span class="selo cinza">${nt(av.alunos_ativos, 'carteira')} alunos ativos · ${nt(av.montados_mes, 'montados_mes')} treinos montados em ${esc(mesNome)}${av.montados_mes ? ` · ${nt(av.acima, 'acima')} de ${nt(av.montados_mes, 'montados_mes')} treinos acima de ${av.limite} dias` : ''}${av.montados_mes && av.series_lidas ? ` · ${nt(av.sem_serie, 'sem_serie')} sem série` : ''}${av.lido_em ? ` · lido da EVO em ${dataCurta(av.lido_em)}` : ''}</span></h2>
    ${leitura}${aviso}
    <p class="dica" style="margin:10px 0 4px">Clique em qualquer número sublinhado para ver a lista de quem está nele (código e nome da EVO).</p>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Posição</th><th>Professor</th><th>Montados na semana</th><th>No mês</th><th>Acima de ${av.limite} dias</th><th>Metade dos treinos</th><th>Sem série</th><th>Alunos na carteira</th><th>Em dia</th><th>Vencidos</th><th>Sem treino (12 meses)</th><th>Situação</th></tr></thead><tbody>
    ${av.linhas.map(linha).join('')}${sem}${!av.linhas.length && !sem ? `<tr><td colspan="12">${vazio('Nenhum professor com treino ou carteira nesta unidade.')}</td></tr>` : ''}
    </tbody></table></div>
    <details class="como-ler"><summary>Como é contado</summary><p class="dica">Montados = treinos criados na EVO no mês, pelo professor que montou (excluídos não contam); na semana = de ${dataCurta(tr.semana_de)} a ${dataCurta(tr.ate)}. Prazo = validade − início do treino (sem início, a data em que foi montado). Acima = treinos do mês com prazo maior que ${av.limite} dias (${ctx.ehSuper ? 'muda em Configurações → Professores' : 'quem muda é o gestor da academia'}); vira atenção (em vermelho) quando passa da metade dos treinos do professor no mês, e só para quem montou ${MIN_TREINOS_PRAZO} ou mais: com menos, um treino só decide a conta. Metade dos treinos = a faixa onde fica a metade do meio dos treinos do mês (um quarto tem prazo menor e um quarto maior): um treino de 600 dias não puxa a conta, e o professor que usa dois prazos bem diferentes aparece com os dois. Sem série = treino montado no mês que a EVO informa, pela integração, sem nenhuma série (A, B, C…) cadastrada; fica em vermelho a partir de 3 no mês. Abra alguns na EVO para conferir se estão mesmo sem exercícios antes de cobrar o professor. A EVO não informa pela integração quais exercícios cada treino tem, só as séries: por isso não dá para contar quantos exercícios o professor trocou de um treino para o outro. Aparece "—" enquanto a leitura da madrugada não relê o mês com essa contagem. Alunos, em dia, vencidos e sem treino são da carteira de HOJE (professor responsável da ficha na EVO, aba Conexões), mesmo olhando um mês anterior: em dia = o último treino vale até hoje ou depois; vencido = venceu antes de hoje (conta para o professor da carteira, não para quem montou); sem treino = nenhum treino montado nos últimos 12 meses (a plataforma lê 12 meses de treinos da EVO; a ficha pode ter um mais antigo). A situação compara o % de vencidos de cada professor com a média da unidade (${pc(av.media)}; folga de ${FOLGA} pontos; só avalia quem tem ${MIN_ALUNOS}+ alunos).</p></details>${secaoNovos(t, nl, nt, mesNome, tr.mes, ctx.hoje())}</div>`;
}

// 292–295 (Kaique, 04/12/2026: "gostei desse dias até o primeiro treino do aluno novo. Isso aí mostra quanto tempo o professor demora,
// né? Até montar esse treino"): dentro do cartão Treinos, a velocidade de cada professor com os alunos que entraram no mês (da 1ª vinda
// pela catraca até o 1º treino) e quem está esperando o treino HOJE. O aviso (⚠️ no topo do cartão e no Painel) vem de itensTreinos.
const pv = (n, um, varios) => (n === 1 ? um : varios);
function secaoNovos(t, nl, nt, mesNome, mes, hojeIso) {
  const nv = avaliarNovos(t.novos, t.novos_espera);
  if (!nv) return '';
  const med = textoMediana(nv.dias_mediana);
  const topo = nv.alunos
    ? `${nt(nv.alunos, 'novos')} ${pv(nv.alunos, 'aluno entrou', 'alunos entraram')} (matrícula ou rematrícula) · ${nt(nv.montados, 'novo_montado')} com o 1º treino${nv.montados ? ` (${nt(nv.ate_2_dias, 'novo_rapido')} em até ${NOVO_RAPIDO_DIAS} dias${med ? `; metade ${esc(med)}` : ''})` : ''} · ${nt(nv.esperando, 'novo_esperando')} ${pv(nv.esperando, 'veio e está', 'vieram e estão')} sem treino · ${nt(nv.nao_veio, 'novo_nao_veio')} ainda não ${pv(nv.nao_veio, 'veio', 'vieram')}${nv.ja_tinha ? ` · ${nt(nv.ja_tinha, 'novo_ja_tinha')} ${pv(nv.ja_tinha, 'voltou', 'voltaram')} com o treino de antes valendo` : ''}${nv.nao_lido ? ` · ${nt(nv.nao_lido, 'novo_nao_lido')} com a catraca ainda não lida` : ''}.`
    : textoSemEntradas(mes, hojeIso);
  const hoje = nv.esperaHoje
    ? `<b style="color:var(--danger)">Hoje: ${nt(nv.esperaHoje, 'novo_espera_hoje')} ${pv(nv.esperaHoje, 'aluno novo já veio e está', 'alunos novos já vieram e estão')} sem treino há ${NOVO_ESPERA_DIAS} dias ou mais.</b>`
    : `✓ Hoje nenhum aluno novo está esperando o 1º treino há ${NOVO_ESPERA_DIAS} dias ou mais.`;
  const linha = (p) => `<tr><td class="nome">${esc(nomeProf(p.professor))}</td>
      <td>${p.montados ? `<b>${nl(p.montados, 'novo_montado', p.professor)}</b>` : '—'}</td>
      <td>${p.montados ? nl(p.ate_2_dias, 'novo_rapido', p.professor) : '—'}</td>
      <td>${textoMediana(p.dias_mediana) ? esc(textoMediana(p.dias_mediana)) : '—'}</td>
      <td>${p.esperaHoje ? `<b style="color:var(--danger)">${nl(p.esperaHoje, 'novo_espera_hoje', p.professor)}</b>` : '0'}</td></tr>`;
  return `<h3 style="margin:22px 0 6px">1º treino do aluno novo — ${esc(mesNome)}</h3>
    <p class="dica">${topo}</p><p class="dica" style="margin-top:4px">${hoje}</p>
    ${nv.linhas.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Professor</th><th>1º treinos montados</th><th>Em até ${NOVO_RAPIDO_DIAS} dias</th><th>Metade dos 1º treinos</th><th>Esperando hoje (${NOVO_ESPERA_DIAS}+ dias)</th></tr></thead><tbody>
    ${nv.linhas.map(linha).join('')}</tbody></table></div>` : ''}
    <details class="como-ler"><summary>Como é contado</summary><p class="dica">Conta quem entrou no mês (matrícula ou rematrícula, como no Saldo; entradas lidas desde novembro de 2026). O relógio começa na 1ª vinda pela catraca a partir do início do plano (entrada barrada não conta): se o aluno some depois da matrícula, não é atraso do professor. Ele para no 1º treino montado na EVO para o aluno a partir de 30 dias antes do início (o treino da aula experimental vale, e conta como 0 dia); treino excluído ou sem nenhuma série não vale. 1º treinos montados = do professor que montou o treino; esperando = do professor da carteira de hoje (sem professor na ficha = "Sem professor responsável"). Metade dos 1º treinos = metade dos alunos novos do professor recebeu o treino em até esse número de dias (a outra metade esperou mais). Rematrícula com um treino de antes ainda valendo = já tinha treino (não precisa de outro). Esperando hoje = quem entrou nos últimos 60 dias, já veio e está sem treino há ${NOVO_ESPERA_DIAS} dias ou mais — o mesmo em qualquer mês escolhido, para o aviso não sumir na virada do mês. A catraca de cada aluno novo é lida toda madrugada; enquanto não é lida, o treino conta os dias desde o início do plano.</p></details>`;
}

// 233 (Kaique, 03/12/2026: "cada item desse com números tem que ser clicável para mostrar a lista de quem são as pessoas que estão
// ali"): a lista de um número da tabela Treinos — exatamente quem (ou qual treino) forma o número, com planilha para auditar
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
      aviso: r.aviso,
      cab: todos ? [cab[0], cab[1], 'Professor', ...cab.slice(2)] : cab,
      linhas: todos ? linhasComProfessor(linhas, itens) : linhas,
      arquivo: `${lista.replace(/_/g, '-')}-${todos ? `unidade-${nomeArquivo(nomeUni(ctx, unidade))}` : sem ? 'sem-professor' : nomeArquivo(nomeProf(professor))}-${String(tr.mes).slice(0, 7)}.csv`,
      ...(novo ? { negrito: (c) => c === 'Esperando treino' || String(c).startsWith('esperando há') } : {}),
    };
  }, todos && L.tipo === 'aluno' ? ESPERA_UNIDADE : undefined);
}

// Números da retenção (03/12/2026, números clicáveis): Alunos, Saíram, cancelaram, venceram e Em risco de um professor abrem a parte
// da lista dele que forma o número (a mesma lista do "Ver alunos", filtrada aqui)
// todos (235): o total do topo do cartão (alunos, saíram) — a unidade inteira, com a coluna Professor
function verRetencao(mes, { ret, unidade, professor, modo, todos }, ctx) {
  const L = LISTAS_RETENCAO[ret];
  const daUnidade = !!todos;
  if (!L || (daUnidade && !L.tituloUnidade)) return;
  const titulo = daUnidade ? `${L.tituloUnidade} — ${nomeUni(ctx, unidade)}` : `${L.titulo} — ${nomeProf(professor)} — ${nomeUni(ctx, unidade)}`;
  return abrirLista(titulo, async () => {
    const r = await (daUnidade ? alunosDaUnidade(mes, unidade, modo, ret === 'sairam' ? 'sairam' : null) : alunosDoProfessor(mes, unidade, professor, modo));
    const itens = filtrarRetencao(r.alunos, ret);
    const linhas = linhasAlunos(itens);
    // "As duas": o cartão soma por professor, então o aluno com dois professores aparece uma vez para cada um
    const repetido = daUnidade && new Set(itens.map((a) => a.id_member)).size < itens.length;
    return {
      resumo: `${resumoRetencao(ret, itens.length, { mesNome: mesMinusculo(mes), modo: r.modo || modo, unidade: daUnidade })}${repetido ? ' O aluno com dois professores aparece uma vez para cada um, como no número do cartão.' : ''}`,
      aviso: r.aviso,
      cab: daUnidade ? ['Código EVO', 'Aluno', 'Professor', 'No mês', 'Em risco'] : ['Código EVO', 'Aluno', 'No mês', 'Em risco'],
      linhas: daUnidade ? linhasComProfessor(linhas, itens) : linhas, negrito: (c, i) => i === (daUnidade ? 3 : 2) && c !== 'Ativo',
      arquivo: `${ret.replace(/_/g, '-')}-${daUnidade ? `unidade-${nomeArquivo(nomeUni(ctx, unidade))}` : nomeArquivo(nomeProf(professor))}-${String(mes).slice(0, 7)}.csv`,
    };
  }, daUnidade && ret === 'alunos' ? ESPERA_UNIDADE : undefined);
}

// aula experimental (236): o número abre os interessados que formam ele (mesmas regras do número no banco); o nome vem da ficha do
// interessado na EVO, na hora. todos = da unidade (funil e a soma "Na unidade"), senão do professor da linha.
function verExperimental(mes, { exp, unidade, professor, modo, todos }, ctx) {
  const L = LISTAS_EXPERIMENTAL[exp];
  if (!L) return;
  const daUnidade = !!todos;
  const titulo = daUnidade ? `${L.tituloUnidade || L.titulo} — ${nomeUni(ctx, unidade)}` : `${L.titulo} — ${nomeProf(professor)} — ${nomeUni(ctx, unidade)}`;
  return abrirLista(titulo, async () => {
    const r = await interessadosDe(mes, unidade, daUnidade ? null : professor, modo, exp);
    const itens = r.interessados || [];
    return {
      resumo: resumoExperimental(exp, itens.length, { mesNome: mesMinusculo(mes), unidade: daUnidade }),
      aviso: r.aviso, cab: CAB_EXPERIMENTAL, linhas: linhasExperimental(itens),
      negrito: (c, i) => (i === 5 && c !== 'Não') || (i === 4 && c === 'Faltou'),
      arquivo: `experimental-${exp.replace(/_/g, '-')}-${daUnidade ? `unidade-${nomeArquivo(nomeUni(ctx, unidade))}` : nomeArquivo(nomeProf(professor))}-${String(mes).slice(0, 7)}.csv`,
    };
  }, daUnidade ? 'Buscando os interessados na EVO… Pode levar até meio minuto.' : 'Buscando os interessados na EVO…');
}

// "Ver alunos" (Kaique, 01/12/2026): a lista do professor no mês — códigos do banco, nomes da EVO na hora (não ficam guardados).
// Em "As duas", o modo do cartão (grade ou carteira) decide de onde vêm os alunos.
function verAlunos(mes, unidade, professor, ctx, modo) {
  return abrirLista(`${nomeProf(professor)} — ${ctx.nomeUnidade(unidade).replace('Positiva ', '')}`, async () => {
    const r = await alunosDoProfessor(mes, unidade, professor, modo);
    const linhas = linhasAlunos(r.alunos);
    const sairam = filtrarRetencao(r.alunos, 'sairam').length;
    return { resumo: `${linhas.length} aluno(s) no mês · ${sairam} saíram.`, aviso: r.aviso, cab: ['Código EVO', 'Aluno', 'No mês', 'Em risco'], linhas,
      negrito: (c, i) => i === 2 && c !== 'Ativo', vazio: 'Nenhum aluno neste mês.', arquivo: `alunos-${nomeArquivo(nomeProf(professor))}-${String(mes).slice(0, 7)}.csv` };
  });
}

// "Ver alunos" do cartão Treinos (plano E): do professor, os alunos ativos da carteira de hoje com treino vencido e sem treino;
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
