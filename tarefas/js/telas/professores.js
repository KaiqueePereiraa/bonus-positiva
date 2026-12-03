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
import * as dados from '../dados.js?v=20261203104822';
import { esc, vazio, nomeMesCap, dataCurta, modal, erro } from '../ui.js?v=20261203104822';
import { avaliarUnidade, MIN_ALUNOS, FOLGA, SEM_PROFESSOR, textoModo, semCarteiraNoMes, linhasAlunos, avaliarTreinos, itensTreinos,
  linhasTreinoAlunos, chaveUM, unidadesDuas, nomeProfessor, temPrazoLongo, MIN_TREINOS_PRAZO, avisoAgenda, funilExperimental,
  faixaPrazo, LISTAS_TREINO, linhasTreinosMontados, resumoLista } from '../professores-regras.js?v=20261203104822';
import { semFormula } from '../planilha-segura.js?v=20261203104822';

let escolhido = null;
const SIT = { perde_mais: ['vermelho', 'Perde mais'], perde_menos: ['verde', 'Segura bem'], na_media: ['azul', 'Na média'], poucos: ['cinza', 'Poucos alunos'],
  sem_professor: ['laranja', 'Definir na EVO'] };
const SIT_TREINO = { vence_mais: ['vermelho', 'Deixa vencer mais'], em_dia: ['verde', 'Treinos em dia'], na_media: ['azul', 'Na média'],
  poucos: ['cinza', 'Poucos alunos'], sem_professor: ['laranja', 'Definir na EVO'] };
const pc = (v) => (v == null ? '—' : `${String(v).replace('.', ',')}%`);
const nomeProf = nomeProfessor;
const nomeUni = (ctx, id) => ctx.nomeUnidade(id).replace('Positiva ', '').replace('Acqua ', '');

export async function render(el, ctx) {
  const hoje = ctx.hoje();
  const meses = [];
  for (let k = 0; k < 6; k++) { const d = new Date(`${hoje.slice(0, 7)}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - k); meses.push(d.toISOString().slice(0, 10)); }
  escolhido ||= meses[0];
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
  el.querySelectorAll('[data-ver-treino]').forEach((b) => b.addEventListener('click', () => verAlunosTreino(tr.mes, b.dataset.unidade, b.dataset.professor, ctx)));
  el.querySelectorAll('[data-lista]').forEach((b) => b.addEventListener('click', () => verLista(tr, b.dataset.unidade, b.dataset.professor, b.dataset.lista, ctx)));
}

// mês sem carteira lida (o cartão Treinos fica sozinho, ex.: Club antes de novembro): diz por que a retenção não aparece
function cartaoSemCarteira(t, ctx) {
  return `<div class="cartao"><h2>${esc(nomeUni(ctx, t.unidade))}</h2>${vazio('Sem dados da carteira neste mês: a carteira dos professores começa no mês antes da 1ª leitura da EVO (lida toda madrugada).')}</div>`;
}

// funil (230): agendadas → vieram → viraram cliente, da unidade inteira; em "As duas" só no cartão da natação (não repete)
function cartaoUnidade(u, ctx, rotuloAnt, agenda, funil) {
  const txtFunil = !u.duas || u.modo === 'grade' ? funilExperimental(funil) : '';
  const nome =`${nomeUni(ctx, u.unidade)}${u.duas ? ` · ${u.modo === 'grade' ? 'natação' : 'academia'}` : ''}`;
  if (u.semDados) {
    const desde = u.carteira_desde ? nomeMesCap(+String(u.carteira_desde).slice(0, 4), +String(u.carteira_desde).slice(5, 7)) : null;
    return `<div class="cartao"><h2>${esc(nome)}</h2>${vazio(desde ? `Sem dados da carteira neste mês: a carteira dos professores começa em ${desde}.` : 'A carteira dos professores ainda não foi lida da EVO. A leitura roda sozinha toda madrugada.')}</div>`;
  }
  return `<div class="cartao"><h2>${esc(nome)} <span class="selo cinza">${u.alunos} alunos ${u.modo === 'grade' ? 'nas turmas' : 'na carteira'} · ${u.sairam} saíram · média ${pc(u.media)}</span></h2>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Professor</th><th>Alunos</th><th>Saíram no mês</th><th>% de saída</th><th>${esc(rotuloAnt)}</th><th>Em risco</th><th>Aula experimental</th><th>Situação</th></tr></thead><tbody>
    ${u.linhas.map((p) => { const [cor, rot] = SIT[p.status]; return `<tr><td class="nome">${esc(nomeProf(p.professor))}${p.alunos
      ? `<span class="sub"><button class="btn sec peq" data-ver-alunos data-unidade="${esc(u.unidade)}" data-modo="${esc(u.modo || 'carteira')}" data-professor="${esc(p.professor)}">Ver alunos</button></span>` : ''}</td>
      <td>${p.alunos || '—'}</td>
      <td>${p.alunos ? `<b>${p.sairam}</b><span class="sub">${p.cancelaram} cancelaram · ${p.venceram} venceram</span>` : '—'}</td>
      <td><b>${pc(p.taxa)}</b></td>
      <td>${pc(p.taxaAnt)}</td>
      <td>${p.alunos ? p.em_risco : '—'}</td>
      <td>${p.experimentais ? `${p.viraram_cliente} de ${p.experimentais} viraram cliente<span class="sub">${pc(p.conversao)}</span>` : '<span class="dica">nenhuma</span>'}</td>
      <td><span class="selo ${cor}">${rot}</span></td></tr>
      <tr><td colspan="8" class="dica" style="padding-top:0">💡 ${esc(p.leitura)}</td></tr>`; }).join('') || `<tr><td colspan="8">${vazio('Sem professores com turmas lidas neste mês.')}</td></tr>`}
    </tbody></table></div>
    <p class="dica">Aula experimental: cada interessado que agenda entra numa turma, e a turma tem um professor — é assim que a experimental fica com ele. Só conta quem veio à aula (falta não conta). ${txtFunil ? `<b>${esc(txtFunil)}</b>` : u.experimentais ? `Na unidade, ${u.experimentais} no mês e ${pc(u.conversaoUnidade)} viraram cliente.` : 'Nenhuma registrada neste mês ainda.'} Vem da agenda da EVO (o interessado fica inscrito na aula).${avisoAgenda(agenda) ? ` <b>${esc(avisoAgenda(agenda))}</b>` : ''}</p></div>`;
}

// Cartão Treinos (plano E): a leitura pronta (os mesmos avisos do Painel) e a tabela como prova
function cartaoTreinos(t, ctx, tr) {
  const av = avaliarTreinos(t);
  const nome = nomeUni(ctx, t.unidade);
  const mesNome = nomeMesCap(+tr.mes.slice(0, 4), +tr.mes.slice(5, 7));
  const itens = itensTreinos([t], () => nome, tr.mes);
  const leitura = itens.length
    ? `<ul class="lista-atencao">${itens.map((i) => `<li><b>⚠️ ${esc(i.texto)}</b><span>O que fazer: ${esc(i.acao)}</span></li>`).join('')}</ul>`
    : `<p class="dica">✓ Nada fora do normal nos treinos: nenhum professor com mais da metade dos treinos acima de ${av.limite} dias (entre quem montou ${MIN_TREINOS_PRAZO} ou mais no mês), nenhum deixando vencer mais que a média e todos os alunos ativos com professor.</p>`;
  const desde = av.lidos_desde ? ` (desde ${nomeMesCap(+String(av.lidos_desde).slice(0, 4), +String(av.lidos_desde).slice(5, 7))})` : '';
  const aviso = av.incompleto ? `<p class="dica" style="margin-top:6px">⚠️ Leitura dos treinos ainda incompleta: ${av.meses_lidos ?? 0} de 12 meses lidos da EVO${desde}. Até completar (a leitura continua sozinha toda madrugada), "sem treino" pode estar maior que o real: o aluno pode ter um treino mais antigo.</p>` : '';
  // 233: cada número abre a lista de quem está nele (zero não abre nada)
  const nl = (n, lista, prof, conteudo = n) => (n ? `<button class="num-lista" data-lista="${lista}" data-unidade="${esc(t.unidade)}" data-professor="${esc(prof)}" title="Ver a lista">${conteudo}</button>` : conteudo);
  const verBtn = (prof) => `<span class="sub"><button class="btn sec peq" data-ver-treino data-unidade="${esc(t.unidade)}" data-professor="${esc(prof)}">Ver alunos</button></span>`;
  const linha = (p) => { const [cor, rot] = SIT_TREINO[p.status]; return `<tr><td>${p.posicao ? `${p.posicao}º` : '—'}</td>
      <td class="nome">${esc(nomeProf(p.professor))}${p.vencido + p.sem_treino ? verBtn(p.professor) : ''}</td>
      <td>${nl(p.semana, 'montados_semana', p.professor)}</td><td><b>${nl(p.mes, 'montados_mes', p.professor)}</b></td>
      <td>${p.mes ? `<b${temPrazoLongo(p) ? ' style="color:var(--danger)"' : ''}>${nl(p.acima, 'acima', p.professor)}</b> de ${p.mes}` : '—'}</td>
      <td>${faixaPrazo(p) ? nl(p.mes, 'prazos', p.professor, esc(faixaPrazo(p).replace(/^metade /, ''))) : '—'}</td>
      <td>${p.alunos ? nl(p.alunos, 'carteira', p.professor) : '—'}</td><td>${p.alunos ? nl(p.em_dia, 'em_dia', p.professor) : '—'}</td>
      <td>${p.alunos ? `<b>${nl(p.vencido, 'treino_vencido', p.professor)}</b><span class="sub">${pc(p.pctVencido)}</span>` : '—'}</td>
      <td>${p.alunos ? nl(p.sem_treino, 'sem_treino', p.professor) : '—'}</td>
      <td><span class="selo ${cor}">${rot}</span></td></tr>
      <tr><td colspan="11" class="dica" style="padding-top:0">💡 ${esc(p.leitura)}</td></tr>`; };
  const sem = av.semProfessor ? `<tr><td>—</td><td class="nome">Sem professor responsável${verBtn(SEM_PROFESSOR)}</td>
      <td>—</td><td>—</td><td>—</td><td>—</td><td>${nl(av.semProfessor.alunos, 'sem_professor', SEM_PROFESSOR)}</td><td colspan="3" class="dica">sem professor na ficha</td>
      <td><span class="selo ${SIT_TREINO.sem_professor[0]}">${SIT_TREINO.sem_professor[1]}</span></td></tr>
      <tr><td colspan="11" class="dica" style="padding-top:0">💡 ${esc(av.semProfessor.leitura)}</td></tr>` : '';
  return `<div class="cartao"><h2>Treinos — ${esc(nome)} <span class="selo cinza">${av.alunos_ativos} alunos ativos · ${av.montados_mes} treinos montados em ${esc(mesNome)}${av.montados_mes ? ` · ${av.acima} de ${av.montados_mes} treinos acima de ${av.limite} dias` : ''}${av.lido_em ? ` · lido da EVO em ${dataCurta(av.lido_em)}` : ''}</span></h2>
    ${leitura}${aviso}
    <p class="dica" style="margin:10px 0 4px">Clique em qualquer número sublinhado para ver a lista de quem está nele (código e nome da EVO).</p>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Posição</th><th>Professor</th><th>Montados na semana</th><th>No mês</th><th>Acima de ${av.limite} dias</th><th>Metade dos treinos</th><th>Alunos na carteira</th><th>Em dia</th><th>Vencidos</th><th>Sem treino (12 meses)</th><th>Situação</th></tr></thead><tbody>
    ${av.linhas.map(linha).join('')}${sem}${!av.linhas.length && !sem ? `<tr><td colspan="11">${vazio('Nenhum professor com treino ou carteira nesta unidade.')}</td></tr>` : ''}
    </tbody></table></div>
    <details class="como-ler"><summary>Como é contado</summary><p class="dica">Montados = treinos criados na EVO no mês, pelo professor que montou (excluídos não contam); na semana = de ${dataCurta(tr.semana_de)} a ${dataCurta(tr.ate)}. Prazo = validade − início do treino (sem início, a data em que foi montado). Acima = treinos do mês com prazo maior que ${av.limite} dias (${ctx.ehSuper ? 'muda em Configurações → Professores' : 'quem muda é o gestor da academia'}); vira atenção (em vermelho) quando passa da metade dos treinos do professor no mês, e só para quem montou ${MIN_TREINOS_PRAZO} ou mais: com menos, um treino só decide a conta. Metade dos treinos = a faixa onde fica a metade do meio dos treinos do mês (um quarto tem prazo menor e um quarto maior): um treino de 600 dias não puxa a conta, e o professor que usa dois prazos bem diferentes aparece com os dois. Alunos, em dia, vencidos e sem treino são da carteira de HOJE (professor responsável da ficha na EVO, aba Conexões), mesmo olhando um mês anterior: em dia = o último treino vale até hoje ou depois; vencido = venceu antes de hoje (conta para o professor da carteira, não para quem montou); sem treino = nenhum treino montado nos últimos 12 meses (a plataforma lê 12 meses de treinos da EVO; a ficha pode ter um mais antigo). A situação compara o % de vencidos de cada professor com a média da unidade (${pc(av.media)}; folga de ${FOLGA} pontos; só avalia quem tem ${MIN_ALUNOS}+ alunos).</p></details></div>`;
}

// 233 (Kaique, 03/12/2026: "cada item desse com números tem que ser clicável para mostrar a lista de quem são as pessoas que estão
// ali"): a lista de um número da tabela Treinos — exatamente quem (ou qual treino) forma o número, com planilha para auditar
async function verLista(tr, unidade, professor, lista, ctx) {
  const L = LISTAS_TREINO[lista];
  if (!L) return;
  const sem = professor === SEM_PROFESSOR;
  const titulo = `${L.titulo}${sem ? '' : ` — ${nomeProf(professor)}`} — ${nomeUni(ctx, unidade)}`;
  const espera = esperar(titulo);
  let r;
  try { r = await dados.professoresAlunos(tr.mes, unidade, professor, { lista }); } catch (e) { espera.fechar(); erro(e); return; }
  if (espera.fechou) return;
  espera.fechar();
  const itens = r.alunos || [];
  const treino = L.tipo === 'treino';
  const cab = treino ? ['Código EVO', 'Aluno', 'Montado em', 'Prazo', 'Vale até', ...(lista === 'prazos' ? ['Metade do meio'] : [])] : ['Código EVO', 'Aluno', 'Treino'];
  const linhas = treino ? linhasTreinosMontados(itens, { metade: lista === 'prazos' }) : linhasTreinoAlunos(itens);
  const mesNome = nomeMesCap(+tr.mes.slice(0, 4), +tr.mes.slice(5, 7)).replace(/\/\d{4}$/, '').toLowerCase();
  const resumo = resumoLista(lista, itens.length, { mesNome, semana_de: tr.semana_de, ate: tr.ate, limite: r.limite });
  const corpo = `<p class="dica" style="margin-bottom:8px">${esc(resumo)}${r.aviso ? ` ${esc(r.aviso)}` : ''}
      Os nomes vêm da EVO agora e não ficam guardados na plataforma.</p>
    <div class="tabela-wrap" style="max-height:60vh;overflow:auto"><table class="tabela"><thead><tr>${cab.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>
    ${linhas.map((l) => `<tr>${l.map((c, i) => `<td${i === 1 ? ' class="nome"' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('')
      || `<tr><td colspan="${cab.length}" class="dica">Ninguém nesta lista.</td></tr>`}
    </tbody></table></div>`;
  const v = await modal(titulo, corpo, { acoes: [{ rotulo: 'Baixar planilha (CSV)', classe: 'sec', valor: 'csv' }, { rotulo: 'Fechar', valor: 'fechar' }] });
  if (v !== 'csv') return;
  baixarCsv([cab, ...linhas], `${lista.replace(/_/g, '-')}-${sem ? 'sem-professor' : arquivo(nomeProf(professor))}-${String(tr.mes).slice(0, 7)}.csv`);
}

// espera enquanto a EVO responde: devolve como fechar a janela de espera e se a pessoa já fechou
function esperar(titulo) {
  const estado = { fechou: false };
  modal(titulo, '<p class="dica">Buscando os alunos na EVO…</p>', { acoes: [{ rotulo: 'Fechar', valor: 'fechar' }] }).then(() => { estado.fechou = true; });
  estado.fechar = () => { if (!estado.fechou) document.querySelector('.modal-fundo .modal-acoes [data-i="0"]')?.click(); };
  return estado;
}
function baixarCsv(linhas, nome) {
  const cel = (t) => `"${semFormula(t).replace(/"/g, '""')}"`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + linhas.map((l) => l.map(cel).join(';')).join('\n')], { type: 'text/csv;charset=utf-8' }));
  a.download = nome;
  a.click();
}
const arquivo = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/gi, '-');

// "Ver alunos" (Kaique, 01/12/2026): a lista do professor no mês — códigos do banco, nomes da EVO na hora (não ficam guardados).
// Em "As duas", o modo do cartão (grade ou carteira) decide de onde vêm os alunos.
async function verAlunos(mes, unidade, professor, ctx, modo) {
  const titulo = `${nomeProf(professor)} — ${ctx.nomeUnidade(unidade).replace('Positiva ', '')}`;
  const espera = esperar(titulo);
  let r;
  try { r = await dados.professoresAlunos(mes, unidade, professor, { modo }); } catch (e) { espera.fechar(); erro(e); return; }
  if (espera.fechou) return;   // a pessoa fechou antes de chegar
  espera.fechar();
  const linhas = linhasAlunos(r.alunos);
  const sairam = (r.alunos || []).filter((a) => a.situacao !== 'ativo').length;
  const corpo = `<p class="dica" style="margin-bottom:8px">${linhas.length} aluno(s) no mês · ${sairam} saíram${r.aviso ? ` · ${esc(r.aviso)}` : ''}.
      Os nomes vêm da EVO agora e não ficam guardados na plataforma.</p>
    <div class="tabela-wrap" style="max-height:60vh;overflow:auto"><table class="tabela"><thead><tr><th>Código EVO</th><th>Aluno</th><th>No mês</th><th>Em risco</th></tr></thead><tbody>
    ${linhas.map(([cod, nome, sit, risco]) => `<tr><td>${esc(cod)}</td><td class="nome">${esc(nome)}</td><td>${sit === 'Ativo' ? esc(sit) : `<b>${esc(sit)}</b>`}</td><td>${esc(risco)}</td></tr>`).join('')
      || '<tr><td colspan="4" class="dica">Nenhum aluno neste mês.</td></tr>'}
    </tbody></table></div>`;
  const v = await modal(titulo, corpo, { acoes: [{ rotulo: 'Baixar planilha (CSV)', classe: 'sec', valor: 'csv' }, { rotulo: 'Fechar', valor: 'fechar' }] });
  if (v !== 'csv') return;
  baixarCsv([['Código EVO', 'Aluno', 'No mês', 'Em risco'], ...linhas], `alunos-${arquivo(nomeProf(professor))}-${String(mes).slice(0, 7)}.csv`);
}

// "Ver alunos" do cartão Treinos (plano E): do professor, os alunos ativos da carteira de hoje com treino vencido e sem treino;
// na linha "Sem professor responsável", os alunos ativos sem professor na ficha — para o gestor colocar o professor na EVO
async function verAlunosTreino(mes, unidade, professor, ctx) {
  const sem = professor === SEM_PROFESSOR;
  const titulo = `${sem ? 'Sem professor responsável' : `Treinos de ${nomeProf(professor)}`} — ${nomeUni(ctx, unidade)}`;
  const espera = esperar(titulo);
  const pedidos = sem ? [{ lista: 'sem_professor' }] : [{ lista: 'treino_vencido' }, { lista: 'sem_treino' }];
  let respostas;
  try { respostas = await Promise.all(pedidos.map((p) => dados.professoresAlunos(mes, unidade, professor, p))); }
  catch (e) { espera.fechar(); erro(e); return; }
  if (espera.fechou) return;
  espera.fechar();
  const alunos = respostas.flatMap((x) => x.alunos || []);
  const avisos = [...new Set(respostas.map((x) => x.aviso).filter(Boolean))].join(' ');
  const linhas = linhasTreinoAlunos(alunos);
  const nV = alunos.filter((a) => a.treino === 'vencido').length;
  const nS = alunos.filter((a) => a.treino === 'sem_treino').length;
  const corpo = `<p class="dica" style="margin-bottom:8px">${sem
      ? `${linhas.length} aluno(s) ativo(s) sem professor responsável na EVO: coloque o professor na ficha de cada um (aba Conexões).`
      : `${nV} com treino vencido · ${nS} sem treino nos últimos 12 meses (alunos ativos da carteira de hoje).`}${avisos ? ` ${esc(avisos)}` : ''}
      Os nomes vêm da EVO agora e não ficam guardados na plataforma.</p>
    <div class="tabela-wrap" style="max-height:60vh;overflow:auto"><table class="tabela"><thead><tr><th>Código EVO</th><th>Aluno</th><th>Treino</th></tr></thead><tbody>
    ${linhas.map(([cod, nome, sit]) => `<tr><td>${esc(cod)}</td><td class="nome">${esc(nome)}</td><td>${sit.startsWith('Em dia') ? esc(sit) : `<b>${esc(sit)}</b>`}</td></tr>`).join('')
      || '<tr><td colspan="3" class="dica">Nenhum aluno nesta lista.</td></tr>'}
    </tbody></table></div>`;
  const v = await modal(titulo, corpo, { acoes: [{ rotulo: 'Baixar planilha (CSV)', classe: 'sec', valor: 'csv' }, { rotulo: 'Fechar', valor: 'fechar' }] });
  if (v !== 'csv') return;
  baixarCsv([['Código EVO', 'Aluno', 'Treino'], ...linhas], `alunos-${sem ? 'sem-professor' : `treinos-${arquivo(nomeProf(professor))}`}-${nomeUni(ctx, unidade).toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.csv`);
}
