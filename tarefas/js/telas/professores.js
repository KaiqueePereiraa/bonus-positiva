// Análises → Professores (27/11/2026, pedido do Kaique): por unidade e professor,
//  • retenção: dos alunos das turmas dele, quantos saíram no mês (cancelou ou venceu sem renovar), comparado com a média da
//    unidade e com o mesmo período do mês anterior; quantos entraram na lista de risco de abandono;
//  • aula experimental: quantos interessados fizeram a experimental com ele e quantos viraram cliente em até 30 dias.
// Turmas vêm da agenda da EVO (lida todo dia; histórico desde 01/08/2026); saídas, da leitura de saldo do mês.
import * as dados from '../dados.js?v=20261202210109';
import { esc, vazio, nomeMesCap, dataCurta, modal, erro } from '../ui.js?v=20261202210109';
import { avaliarUnidade, MIN_ALUNOS, FOLGA, SEM_PROFESSOR, textoModo, semCarteiraNoMes, linhasAlunos } from '../professores-regras.js?v=20261202210109';
import { semFormula } from '../planilha-segura.js?v=20261202210109';

let escolhido = null;
const SIT = { perde_mais: ['vermelho', 'Perde mais'], perde_menos: ['verde', 'Segura bem'], na_media: ['azul', 'Na média'], poucos: ['cinza', 'Poucos alunos'],
  sem_professor: ['laranja', 'Definir na EVO'] };
const pc = (v) => (v == null ? '—' : `${String(v).replace('.', ',')}%`);
const nomeProf = (n) => n === SEM_PROFESSOR ? 'Sem professor responsável' : String(n || '').toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()).replace(/ (De|Da|Do|Dos|Das|E) /g, (m) => m.toLowerCase());

export async function render(el, ctx) {
  const hoje = ctx.hoje();
  const meses = [];
  for (let k = 0; k < 6; k++) { const d = new Date(`${hoje.slice(0, 7)}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - k); meses.push(d.toISOString().slice(0, 10)); }
  escolhido ||= meses[0];
  const r = await dados.professoresPainel(escolhido);
  const [a, m] = [+r.mes.slice(0, 4), +r.mes.slice(5, 7)];
  const [a2, m2] = [+r.anterior.mes.slice(0, 4), +r.anterior.mes.slice(5, 7)];
  const fechado = r.ate.slice(8, 10) === new Date(Date.UTC(a, m, 0)).toISOString().slice(8, 10);
  const rotuloAnt = fechado ? nomeMesCap(a2, m2) : `${nomeMesCap(a2, m2)} até o dia ${r.anterior.ate.slice(8, 10)}`;
  const antes = new Map((r.antes || []).map((u) => [u.unidade, u]));
  const visiveis = (r.atual || []).filter((u) => !ctx.unidade || u.unidade === ctx.unidade);
  // 01/12/2026: grade de aulas (Acqua) ou carteira do professor (professor responsável do cadastro na EVO) — escolhido nas Configurações
  const modo = visiveis[0]?.modo || 'carteira';
  const unidades = visiveis.map((u) => ({ ...avaliarUnidade(u, antes.get(u.unidade)), modo: u.modo, carteira_desde: u.carteira_desde, semDados: semCarteiraNoMes(u, r.mes) }));
  el.innerHTML = `
    <div class="cartao"><div class="linha-acoes"><label class="campo">Mês<select class="ctrl" id="mes">${meses.map((x) => `<option value="${x}" ${x === escolhido ? 'selected' : ''}>${nomeMesCap(+x.slice(0, 4), +x.slice(5, 7))}</option>`).join('')}</select></label></div>
      <p class="dica" style="margin-top:8px">${esc(textoModo(modo))}
        Saíram = cancelaram ou o contrato venceu sem renovar no mês. A comparação é com a média da unidade (folga de ${FOLGA} pontos; só avalia quem tem ${MIN_ALUNOS}+ alunos) e com ${esc(rotuloAnt)}.
        ${modo === 'grade' ? `${r.turmas_lidas_desde ? `Agenda das turmas lida desde ${dataCurta(r.turmas_lidas_desde)} (${r.turmas_dias} dias)` : 'A agenda das turmas está sendo lida agora'} — enquanto o histórico desde agosto não termina de carregar, os meses anteriores podem vir incompletos.`
          : 'A EVO guarda só o professor responsável de hoje: a carteira começa no mês antes da 1ª leitura da EVO, e os meses anteriores ficam sem dados. A aula experimental conta para o professor da aula na grade.'}
        Para mudar entre grade e carteira: Configurações → Professores.</p></div>
    ${unidades.length ? unidades.map((u) => cartaoUnidade(u, ctx, rotuloAnt)).join('') : `<div class="cartao">${vazio(modo === 'grade' ? 'Ainda não há turmas lidas da EVO para este mês. A leitura roda sozinha; volte em algumas horas.' : 'Sem dados da carteira neste mês: a carteira dos professores começa no mês antes da 1ª leitura da EVO (lida toda madrugada).')}</div>`}`;
  el.querySelector('#mes').onchange = (e) => { escolhido = e.target.value; render(el, ctx); };
  el.querySelectorAll('[data-ver-alunos]').forEach((b) => b.addEventListener('click', () => verAlunos(r.mes, b.dataset.unidade, b.dataset.professor, ctx)));
}

function cartaoUnidade(u, ctx, rotuloAnt) {
  const nome = ctx.nomeUnidade(u.unidade).replace('Positiva ', '').replace('Acqua ', '');
  if (u.semDados) {
    const desde = u.carteira_desde ? nomeMesCap(+String(u.carteira_desde).slice(0, 4), +String(u.carteira_desde).slice(5, 7)) : null;
    return `<div class="cartao"><h2>${esc(nome)}</h2>${vazio(desde ? `Sem dados da carteira neste mês: a carteira dos professores começa em ${desde}.` : 'A carteira dos professores ainda não foi lida da EVO. A leitura roda sozinha toda madrugada.')}</div>`;
  }
  return `<div class="cartao"><h2>${esc(nome)} <span class="selo cinza">${u.alunos} alunos ${u.modo === 'grade' ? 'nas turmas' : 'na carteira'} · ${u.sairam} saíram · média ${pc(u.media)}</span></h2>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Professor</th><th>Alunos</th><th>Saíram no mês</th><th>% de saída</th><th>${esc(rotuloAnt)}</th><th>Em risco</th><th>Aula experimental</th><th>Situação</th></tr></thead><tbody>
    ${u.linhas.map((p) => { const [cor, rot] = SIT[p.status]; return `<tr><td class="nome">${esc(nomeProf(p.professor))}${p.alunos
      ? `<span class="sub"><button class="btn sec peq" data-ver-alunos data-unidade="${esc(u.unidade)}" data-professor="${esc(p.professor)}">Ver alunos</button></span>` : ''}</td>
      <td>${p.alunos || '—'}</td>
      <td>${p.alunos ? `<b>${p.sairam}</b><span class="sub">${p.cancelaram} cancelaram · ${p.venceram} venceram</span>` : '—'}</td>
      <td><b>${pc(p.taxa)}</b></td>
      <td>${pc(p.taxaAnt)}</td>
      <td>${p.alunos ? p.em_risco : '—'}</td>
      <td>${p.experimentais ? `${p.viraram_cliente} de ${p.experimentais} viraram cliente<span class="sub">${pc(p.conversao)}</span>` : '<span class="dica">nenhuma</span>'}</td>
      <td><span class="selo ${cor}">${rot}</span></td></tr>
      <tr><td colspan="8" class="dica" style="padding-top:0">💡 ${esc(p.leitura)}</td></tr>`; }).join('') || `<tr><td colspan="8">${vazio('Sem professores com turmas lidas neste mês.')}</td></tr>`}
    </tbody></table></div>
    <p class="dica">Aula experimental: cada interessado que agenda entra numa turma, e a turma tem um professor — é assim que a experimental fica com ele. ${u.experimentais ? `Na unidade, ${u.experimentais} no mês e ${pc(u.conversaoUnidade)} viraram cliente.` : 'Nenhuma registrada neste mês ainda.'} Vem da agenda da EVO (o interessado fica inscrito na aula), com histórico desde 01/08/2026.</p></div>`;
}

// "Ver alunos" (Kaique, 01/12/2026): a lista do professor no mês — códigos do banco, nomes da EVO na hora (não ficam guardados)
async function verAlunos(mes, unidade, professor, ctx) {
  const titulo = `${nomeProf(professor)} — ${ctx.nomeUnidade(unidade).replace('Positiva ', '')}`;
  let fechou = false;
  modal(titulo, '<p class="dica">Buscando os alunos na EVO…</p>', { acoes: [{ rotulo: 'Fechar', valor: 'fechar' }] }).then(() => { fechou = true; });
  const fecharEspera = () => { if (!fechou) document.querySelector('.modal-fundo .modal-acoes [data-i="0"]')?.click(); };
  let r;
  try { r = await dados.professoresAlunos(mes, unidade, professor); } catch (e) { fecharEspera(); erro(e); return; }
  if (fechou) return;   // a pessoa fechou antes de chegar
  fecharEspera();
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
  const cel = (t) => `"${semFormula(t).replace(/"/g, '""')}"`;
  const csv = [['Código EVO', 'Aluno', 'No mês', 'Em risco'].map(cel).join(';'), ...linhas.map((l) => l.map(cel).join(';'))];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv.join('\n')], { type: 'text/csv;charset=utf-8' }));
  a.download = `alunos-${String(nomeProf(professor)).toLowerCase().replace(/[^a-z0-9]+/gi, '-')}-${String(mes).slice(0, 7)}.csv`;
  a.click();
}
