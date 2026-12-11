// Cartão "Contato pelo professor" na tela Professores (07/12/2026, migração 314; desenho docs/specs/2026-12-03-bonus-professores-design.md,
// seção 11). Aparece quando a academia ligou a opção (começa desligada) ou quando algum professor ainda tem aluno/contato do mês.
// Problema primeiro: quantos alunos estão sem a mensagem do professor depois do prazo e de quem cobrar; depois os números por
// professor (cada número abre a lista que forma ele). Dados: professores_contato_gestor (só o gestor, só as unidades dele).
import * as dados from '../dados.js?v=20261211171622';
import { esc } from '../ui.js?v=20261211171622';
import { mesNome } from '../professor-regras.js?v=20261211171622';
import { numLista, mostrarLista, nomeArquivo } from './_pessoas.js?v=20261211171622';

const dm = (d) => (d ? `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}` : '');
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

export const carregar = () => dados.professoresContatoGestor().catch(() => null);

// os números de um professor (as listas vêm junto: número = tamanho da lista)
const contas = (p) => {
  const lista = p.lista || [], feitos = p.feitos || [];
  return { lista, feitos, enviadas: lista.filter((x) => x.feito_em), atrasados: lista.filter((x) => x.atrasado),
    voltaram: feitos.filter((x) => x.resultado === 'voltou') };
};

export function cartao(g, ctx) {
  if (!g) return '';
  const profs = (g.professores || []).map((p) => ({ ...p, c: contas(p) }));
  const algum = profs.some((p) => p.c.lista.length || p.c.feitos.length);
  if (!g.ligado && !algum) return '';
  const atr = profs.filter((p) => p.c.atrasados.length).sort((a, b) => b.c.atrasados.length - a.c.atrasados.length);
  const totAtr = atr.reduce((s, p) => s + p.c.atrasados.length, 0);
  const n = (num, qual, prof) => numLista(num, { ct: qual, ctp: prof });
  const linhas = profs.filter((p) => p.ativo || p.c.lista.length || p.c.feitos.length).map((p) => `<tr>
      <td class="nome">${esc(p.professor || p.nome || '—')}<span class="sub">${p.ativo ? 'tem usuário' : 'usuário desativado'}</span></td>
      <td>${n(p.c.lista.length, 'lista', p.usuario_id)}</td>
      <td>${n(p.c.enviadas.length, 'enviadas', p.usuario_id)}</td>
      <td>${p.c.atrasados.length ? `<b style="color:var(--danger)">${n(p.c.atrasados.length, 'atrasados', p.usuario_id)}</b>` : '0'}</td>
      <td>${n(p.c.feitos.length, 'feitos', p.usuario_id)}</td>
      <td>${n(p.c.voltaram.length, 'voltaram', p.usuario_id)}</td>
    </tr>`).join('');
  // (11/12/2026, Kaique: "Todo número de qualquer coisa tem que ser clicável") o total e o (N) de cada professor abrem os alunos
  const topo = totAtr
    ? `<div class="faixa" style="display:block;margin-bottom:10px">${n(totAtr, 'atrasados', '')} ${esc(`${totAtr === 1 ? 'aluno que parou de vir está' : 'alunos que pararam de vir estão'} sem a mensagem do professor, e o prazo passou.`)}
        <small style="display:block;margin-top:4px">Cobre ${atr.map((p) => `${esc(p.professor || p.nome)} (${n(p.c.atrasados.length, 'atrasados', p.usuario_id)})`).join(', ')}: ${esc('a lista e o botão do WhatsApp estão no painel dele. Nesta semana o aluno não volta para a recepção.')}</small></div>`
    : '';
  return `<div class="cartao">
    <h2>Contato pelo professor <span class="selo ${g.ligado ? 'verde' : 'cinza'}" style="vertical-align:middle">${g.ligado ? 'ligado' : 'desligado'}</span></h2>
    <p class="dica" style="margin-bottom:10px">O aluno do professor que parou de vir (1º contato da lista de risco) vai para o painel dele, no lugar da recepção, quando ele tem usuário na Central.${g.ligado ? '' : ' A opção está desligada: as próximas listas vão inteiras para a recepção.'}</p>
    ${topo}
    ${linhas ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Professor</th><th>Na lista da semana</th><th>Mensagem enviada</th><th>Prazo passou</th><th>Contatos em ${esc(mesNome(g.mes))}</th><th>Voltaram</th></tr></thead>
      <tbody>${linhas}</tbody></table></div>
      <p class="dica" style="margin-top:6px">Voltou = veio à academia até 7 dias depois da mensagem.</p>`
      : '<div class="vazio">Nenhum professor com usuário ainda. Crie em Configurações → Usuários (papel Professor).</div>'}
  </div>`;
}

export function ligar(el, g, ctx) {
  if (!g) return;
  const nomeUni = (id) => ctx.nomeUnidade(id).replace('Positiva ', '');
  const TIT = { lista: 'Na lista da semana', enviadas: 'Mensagem enviada', atrasados: 'Prazo passou', feitos: `Contatos em ${mesNome(g.mes)}`, voltaram: 'Voltaram' };
  const res = { voltou: 'Voltou', nao_voltou: 'Não voltou' };
  el.querySelectorAll('.num-lista[data-ct]').forEach((b) => b.addEventListener('click', () => {
    // sem professor (data-ctp vazio) = o total do aviso de cima: os alunos de todos os professores, com a coluna Professor
    const todos = !b.dataset.ctp;
    const ps = (g.professores || []).filter((x) => todos || x.usuario_id === b.dataset.ctp);
    if (!ps.length) return;
    const ls = ps.flatMap((p) => (contas(p)[b.dataset.ct] || []).map((x) => ({ ...x, prof: p.professor || p.nome || '—' })));
    const doMes = b.dataset.ct === 'feitos' || b.dataset.ct === 'voltaram';
    const quem = todos ? 'todos os professores' : ps[0].professor || ps[0].nome;
    const linha = (x) => (doMes
      ? [x.nome || '—', nomeUni(x.unidade), dm(String(x.feito_em || '').slice(0, 10)), res[x.resultado] || (x.resultado ? '—' : 'ainda medindo (7 dias)')]
      : [x.nome || '—', nomeUni(x.unidade), dm(x.prazo), x.feito_em ? `enviada ${dm(String(x.feito_em).slice(0, 10))}` : x.atrasado ? 'prazo passou' : 'esperando']);
    const cab = doMes ? ['Nome', 'Unidade', 'Mensagem', 'Resultado'] : ['Nome', 'Unidade', 'Prazo', 'Situação'];
    mostrarLista(`${TIT[b.dataset.ct]} · ${quem}`, {
      resumo: `${plural(ls.length, 'aluno', 'alunos')} nesta lista.`, daEvo: false,
      cab: todos ? [...cab, 'Professor'] : cab,
      linhas: ls.map((x) => (todos ? [...linha(x), x.prof] : linha(x))),
      arquivo: `${nomeArquivo(`${TIT[b.dataset.ct]} ${quem}`)}.csv` });
  }));
}
