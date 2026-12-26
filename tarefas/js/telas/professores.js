// Professores (era Análises → Professores; tela própria no menu desde 03/12/2026) (27/11/2026, pedido do Kaique): por unidade e professor,
//  • retenção: dos alunos das turmas dele, quantos saíram no mês (cancelou ou venceu sem renovar), comparado com a média da
//    unidade e com o mesmo período do mês anterior; quantos entraram na lista de risco de abandono;
//  • aula experimental: quantos interessados fizeram a experimental com ele e quantos viraram cliente em até 30 dias.
// Turmas vêm da agenda da EVO (lida todo dia, desde agosto/2026; dia com a agenda vazia é avisado no rodapé da experimental, 227);
// saídas, da leitura de saldo do mês. Experimental com falta não conta (227).
// 06/12/2026 (Kaique: "não deixar ele escondido… pode colocar separado construa"): os treinos (cartão Treinos e o 1º treino do aluno
// novo) saíram do fim desta tela e viraram a tela Treinos dos alunos (telas/treinos.js, item próprio no menu). Aqui ficam a retenção e
// a aula experimental; onde a academia tem treinos, o topo aponta para lá.
import * as dados from '../dados.js?v=20261226060112';
import { esc, vazio, nomeMesCap, dataCurta } from '../ui.js?v=20261226060112';
import { avaliarUnidade, MIN_ALUNOS, FOLGA, textoModo, semCarteiraNoMes, linhasAlunos, chaveUM, unidadesDuas, nomeProfessor, avisoAgenda,
  funilExperimental, LISTAS_RETENCAO, filtrarRetencao, resumoRetencao, linhasComProfessor, LISTAS_EXPERIMENTAL, resumoExperimental,
  linhasExperimental, CAB_EXPERIMENTAL, textoVipProfessores } from '../professores-regras.js?v=20261226060112';
import { numLista, abrirLista, nomeArquivo } from './_pessoas.js?v=20261226060112';
// 07/12/2026 (noite): o cartão do bônus dos professores saiu daqui para a tela Bônus professores (telas/bonus-professores.js)
import * as contatoProf from './_contato-professores.js?v=20261226060112';   // 07/12/2026 (314): lista de 15 dias do professor (só com a opção ligada)

let escolhido = null;
const SIT = { perde_mais: ['vermelho', 'Perde mais'], perde_menos: ['verde', 'Segura bem'], na_media: ['azul', 'Na média'], poucos: ['cinza', 'Poucos alunos'],
  sem_professor: ['laranja', 'Definir na EVO'] };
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

export async function render(el, ctx, [mesPedido] = []) {
  const hoje = ctx.hoje();
  if (/^\d{4}-\d{2}-01$/.test(mesPedido || '')) escolhido = mesPedido;   // 07/12/2026: aviso do Painel abre já no mês (#/professores/AAAA-MM-01)
  const meses = [];
  for (let k = 0; k < 6; k++) { const d = new Date(`${hoje.slice(0, 7)}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - k); meses.push(d.toISOString().slice(0, 10)); }
  escolhido ||= meses[0];
  listas = new Map();
  const [r, ct] = await Promise.all([dados.professoresPainel(escolhido), ctx.ehAdmin ? contatoProf.carregar() : null]);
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
  const blocos = unidades.map((u) => cartaoUnidade(u, ctx, rotuloAnt, r.agenda?.[u.unidade], r.funil?.[u.unidade]));
  const txtGrade = `${r.turmas_lidas_desde ? `Agenda das turmas lida desde ${dataCurta(r.turmas_lidas_desde)} (${r.turmas_dias} dias)` : 'A agenda das turmas está sendo lida agora'} — enquanto o histórico desde agosto não termina de carregar, os meses anteriores podem vir incompletos.`;
  // 340: o VIP segue a escolha da academia (a mesma dos treinos); o banco diz por unidade (só carteira)
  const txtVip = textoVipProfessores(visiveis.find((u) => u.modo !== 'grade' && u.vip_conta != null)?.vip_conta);
  const txtCarteira = `A EVO guarda só o professor responsável de hoje: a carteira começa no mês antes da 1ª leitura da EVO, e os meses anteriores ficam sem dados. A aula experimental conta para o professor da aula na grade.${txtVip ? ` ${txtVip}` : ''}`;
  el.innerHTML = `
    <div class="cartao"><div class="linha-acoes"><label class="campo">Mês<select class="ctrl" id="mes">${meses.map((x) => `<option value="${x}" ${x === escolhido ? 'selected' : ''}>${nomeMesCap(+x.slice(0, 4), +x.slice(5, 7))}</option>`).join('')}</select></label></div>
      <p class="dica" style="margin-top:8px">${esc(textoModo(modo))}
        Saíram = cancelaram ou o contrato venceu sem renovar no mês. A comparação é com a média da unidade (folga de ${FOLGA} pontos; só avalia quem tem ${MIN_ALUNOS}+ alunos) e com ${esc(rotuloAnt)}.
        ${modo === 'grade' ? txtGrade : modo === 'ambos' ? `${txtGrade} ${txtCarteira}` : txtCarteira}
        Para mudar o que a academia tem (natação, academia ou as duas): ${ctx.ehSuper ? 'Configurações → Professores' : 'peça ao gestor da academia'}.</p>
      ${ctx.temTreinos ? '<p class="dica" style="margin-top:6px">🏋️ Os treinos dos alunos (quem espera o 1º treino, treino vencido, aluno sem professor e prazo) estão na tela <a href="#/treinos">Treinos dos alunos →</a></p>' : ''}</div>
    ${ctx.ehAdmin ? `<p class="dica" style="margin:0 0 14px">🏆 O bônus dos professores (R$ por compra no dia da aula experimental) agora tem tela própria: <a href="#/bonus-professores/${escolhido}">Equipe → Bônus professores →</a></p>` : ''}
    ${contatoProf.cartao(ct, ctx)}
    ${blocos.length ? blocos.join('') : `<div class="cartao">${vazio(modo === 'grade' ? 'Ainda não há turmas lidas da EVO para este mês. A leitura roda sozinha; volte em algumas horas.' : 'Sem dados da carteira neste mês: a carteira dos professores começa no mês antes da 1ª leitura da EVO (lida toda madrugada).')}</div>`}`;
  el.querySelector('#mes').onchange = (e) => { escolhido = e.target.value; render(el, ctx); };
  contatoProf.ligar(el, ct, ctx);
  el.querySelectorAll('[data-ver-alunos]').forEach((b) => b.addEventListener('click', () => verAlunos(r.mes, b.dataset.unidade, b.dataset.professor, ctx, b.dataset.modo)));
  el.querySelectorAll('[data-ret]').forEach((b) => b.addEventListener('click', () => verRetencao(r.mes, b.dataset, ctx)));
  el.querySelectorAll('[data-exp]').forEach((b) => b.addEventListener('click', () => verExperimental(r.mes, b.dataset, ctx)));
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
  return `<div class="cartao"><h2>${esc(nome)} <span class="selo cinza selo-longo">${numLista(u.alunos, { ret: 'alunos', unidade: u.unidade, modo: u.modo || 'carteira', todos: 1 })} alunos ${u.modo === 'grade' ? 'nas turmas' : 'na carteira'} · ${numLista(u.sairam, { ret: 'sairam', unidade: u.unidade, modo: u.modo || 'carteira', todos: 1 })} saíram · média ${pc(u.media)}</span></h2>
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
export function verExperimental(mes, { exp, unidade, professor, modo, todos }, ctx) {   // exportada: o Painel abre a lista do aviso (532)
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
