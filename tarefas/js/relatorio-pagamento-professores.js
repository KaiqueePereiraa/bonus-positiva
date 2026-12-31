// Relatório de pagamento do bônus dos professores (14/12/2026, Kaique: "o baixar planilha para pagamento dos professores ... está
// muito simples, muito feia ... Algo parecido com os relatórios que a gente tinha de pagamento das meninas da recepção"). Mesmo
// padrão do relatório da recepção (exportPaymentReport em bonus.html): documento A4 numa janela nova, com "Imprimir / Salvar PDF".
// Cabeçalho (logo da academia, unidade, mês, fechado ou PRÉVIA, quem gerou), resumo por professor com o TOTAL GERAL, detalhe de cada
// professor (só as aulas que pagam e as pendentes, com o subtotal), as regras da configuração do mês e as assinaturas.
// O dinheiro é o do banco: resumo, subtotais e total vêm de linhasGestor (professor-regras.js), a mesma conta da tela. Os nomes dos
// alunos não ficam guardados: vêm da EVO na hora (função professores-bonus-nomes); se ela falhar, o banco dá os códigos EVO
// (professores_bonus_lista) e o relatório avisa que os nomes não vieram. Vale para todas as academias.
// Sem dados.js aqui (ele não carrega no node): quem chama passa as funções de busca. Testado em
// tests/relatorio-pagamento-professores.test.js.
import { esc, carregando, unidadeCurta } from './ui.js?v=20261230220427';
import { linhasGestor, mesNome } from './professor-regras.js?v=20261230220427';

const num = (v) => Number(v) || 0;
const r2 = (v) => Math.round(num(v) * 100) / 100;
export const reais = (v) => `R$ ${r2(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fracao = (v, casas = 2) => num(v).toLocaleString('pt-BR', { maximumFractionDigits: casas });
const dia = (d) => String(d || '').slice(0, 10);
const dma = (d) => (d ? `${dia(d).slice(8, 10)}/${dia(d).slice(5, 7)}/${dia(d).slice(0, 4)}` : '');
const dm = (d) => (d ? `${dia(d).slice(8, 10)}/${dia(d).slice(5, 7)}` : '');
const hh = (h) => (h ? String(h).slice(0, 5) : '');
const plural = (n, um, varios) => `${fracao(n)} ${num(n) === 1 ? um : varios}`;
const mesCap = (mes) => { const n = mesNome(mes); return n ? `${n[0].toUpperCase()}${n.slice(1)}/${String(mes).slice(0, 4)}` : ''; };
const chaveLinha = (l) => `${l.unidade}|${l.id_prospect ?? ''}|${dia(l.data)}`;
const mesmoProf = (a, b) => String(a || '').trim().toUpperCase() === String(b || '').trim().toUpperCase();
const SEM_NOME = /^\(.*\)$/;   // "(não encontrado na EVO)" e "(sem código EVO)" da função dos nomes
const TIPO = { nao_foi_minha: 'Esta não foi minha', faltou: 'Faltou uma experimental minha' };
// o mês fecha no dia 11 do mês seguinte (foto do mês; os professores contestam do dia 1º ao 10)
const fechaEm = (mes) => { const d = new Date(`${dia(mes).slice(0, 7)}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(11); return d.toISOString().slice(0, 10); };

// quais listas buscar: as compras que pagam (só de quem recebe) e as pendentes de cada professor
export function pedidosDoRelatorio(v = {}, ativo = false) {
  return (v.professores || []).flatMap((p) => [
    ...(ativo && p.passa && !p.perdeu_ponto && num(p.pagas) > 0 ? [{ professor: p.professor, lista: 'pagas' }] : []),   // 485: quem perdeu no ponto não recebe
    ...(num(p.pendentes) > 0 ? [{ professor: p.professor, lista: 'pendentes' }] : []),
  ]);
}

// as linhas de cada pedido, dois de cada vez (como a tela): nomes pela EVO; se a função falhar, só os códigos pelo banco; se o banco
// também falhar, a lista fica como "falhou" (o relatório diz isso, nunca some com as linhas calado)
export async function buscarLinhas({ mes, unidade = '', pedidos = [], buscarNomes, buscarCodigos, aoAvancar, paralelo = 2 } = {}) {
  const porPedido = new Map(), avisos = new Set();
  let feitos = 0;
  const fila = [...pedidos];
  const um = async (p) => {
    const pedido = { mes, lista: p.lista, professor: p.professor, unidade: unidade || null };
    try {
      const r = await buscarNomes(pedido);
      if (r?.aviso) avisos.add(String(r.aviso));
      return { linhas: r?.interessados || [], semNomes: false };
    } catch { /* a EVO (ou a função) não respondeu: os códigos pelo banco */ }
    try {
      if (buscarCodigos) return { linhas: (await buscarCodigos(pedido))?.interessados || [], semNomes: true };
    } catch { /* o banco também não respondeu */ }
    return { linhas: [], semNomes: true, falhou: true };
  };
  const trabalhar = async () => {
    for (let p = fila.shift(); p; p = fila.shift()) {
      porPedido.set(`${p.professor}|${p.lista}`, await um(p));
      feitos += 1;
      aoAvancar?.(feitos, pedidos.length);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(paralelo, pedidos.length)) }, trabalhar));
  return { porPedido, avisos: [...avisos] };
}

// % de fechamento no dia da academia toda (a régua soma as unidades): com uma casa quando precisa, para "64,6%" não virar "65%"
// os números da linha são só de parte das unidades (unidade escolhida ou coordenador de unidade), mas a % é da academia toda
const somaOutras = (p) => p.experimentais_conta != null && (num(p.experimentais_conta) !== num(p.experimentais) || num(p.compras_conta) !== num(p.compras));
const pctConta = (p) => {
  const e = num(p.experimentais_conta ?? p.experimentais), c = num(p.compras_conta ?? p.compras);
  return e ? Math.round((1000 * c) / e) / 10 : (p.pct == null ? 0 : num(p.pct));
};

// o modelo do documento (tudo o que vai no papel, já calculado). g = professores_bonus_gestor do mês; unidade = a escolhida na tela
// ('' = todas); porPedido/avisos = buscarLinhas; conta = { nome, logo } (logo já em endereço completo); quem = quem gerou.
export function montarRelatorio({ g = {}, unidade = '', nomeUnidade = (id) => id, porPedido = new Map(), avisos = [], conta = {}, quem = '', agora = new Date() } = {}) {
  const v = linhasGestor(g, unidade);
  const cfg = g.cfg || {};
  const valor = num(cfg.valor), regua = !!cfg.regua_ligada, alvo = num(cfg.regua_pct), ativo = !!g.ativo;
  const uniCurta = (id) => unidadeCurta(nomeUnidade(id));
  const contestacoes = (g.contestacoes || []).filter((c) => c.status === 'aberta' && (!unidade || c.unidade === unidade));
  const professores = [...v.professores].sort((a, b) => num(b.total) - num(a.total) || num(b.pendentes) - num(a.pendentes)
    || String(a.professor).localeCompare(String(b.professor), 'pt-BR'));
  let semNomeEvo = 0, mudou = false;
  const listasSemNome = [];

  const aluno = (l, semNomes) => {
    const temCodigo = l.id_prospect != null && l.id_prospect !== '';
    const nome = semNomes || !l.nome || SEM_NOME.test(String(l.nome)) ? '' : String(l.nome);
    if (!nome && temCodigo) semNomeEvo += 1;
    return { aluno: nome, codigo: temCodigo ? String(l.id_prospect) : '', semNome: !nome };
  };
  const base = (l, semNomes) => ({ ...aluno(l, semNomes), data: dia(l.data), aula: `${dm(l.data)}${l.hora ? ` ${hh(l.hora)}` : ''}`,
    atividade: l.atividade || '', unidade: l.unidade ? uniCurta(l.unidade) : '' });

  const secoes = professores.map((p) => {
    const pg = porPedido.get(`${p.professor}|pagas`), pe = porPedido.get(`${p.professor}|pendentes`);
    const paga = ativo && p.passa && !p.perdeu_ponto;   // 485: perdeu todos os prêmios do regulamento no ponto = sem o bônus do mês
    const linhas = [], notas = [];
    let motivo = '';
    if (p.perdeu_ponto) motivo = 'Perdeu todos os prêmios do regulamento no ponto do mês (3 atrasos ou 3 esquecimentos): sem o bônus do mês.';
    else if (!p.passa) {
      motivo = regua
        ? `Não chegou à régua: fez ${fracao(pctConta(p), 1)}% de fechamento no dia (${num(p.compras_conta ?? p.compras)} de ${plural(num(p.experimentais_conta ?? p.experimentais), 'experimental', 'experimentais')}${somaOutras(p) ? ', somando as unidades' : ''}); a régua é pelo menos ${fracao(alvo, 1)}%.`
        : 'Nenhuma experimental que conta neste mês (só Gympass/convênio).';
    }

    // pendentes: da lista (com o nome); se ela não veio, do que a tela já tem (códigos, sem nome)
    let pend = pe && !pe.falhou ? pe.linhas : null;
    let pendSemNome = !!pe?.semNomes;
    if (num(p.pendentes) > 0 && !pend) {
      pendSemNome = true;
      pend = [...(g.planos || []).filter((x) => !x.decidido && mesmoProf(x.professor, p.professor) && (!unidade || x.unidade === unidade))
        .map((x) => ({ ...x, situacao: 'sem_plano' })),
      ...contestacoes.filter((c) => mesmoProf(c.professor, p.professor))
        .map((c) => ({ unidade: c.unidade, id_prospect: c.id_prospect, data: c.data, hora: c.hora, situacao: 'contestacao_aberta', tipo: c.tipo, contestacao: c.id }))];
    }
    pend = pend || [];
    if (pendSemNome && pend.length) listasSemNome.push(p.professor);
    const contestada = new Set(pend.filter((l) => l.situacao === 'contestacao_aberta' && l.tipo === 'nao_foi_minha').map(chaveLinha));

    // as aulas que pagam: valor × parte (dividida quando a pessoa fez aula com mais de um professor no dia)
    if (paga) {
      if (pg && !pg.falhou) {
        if (pg.semNomes && pg.linhas.length) listasSemNome.push(p.professor);
        for (const l of pg.linhas) {
          const parte = num(l.parte) || 1;
          const extras = [parte < 0.999 ? `dividida entre ${Math.round(1 / parte)} professores` : '',
            l.era ? `veio de ${l.era} (contestação aceita)` : '',
            contestada.has(chaveLinha(l)) ? 'tem contestação "Esta não foi minha" aberta' : ''].filter(Boolean);
          linhas.push({ ...base(l, pg.semNomes), tipo: 'paga', situacao: `Comprou no dia da aula${extras.length ? ` · ${extras.join(' · ')}` : ''}`,
            valor: r2(valor * parte) });
        }
        // os centavos das divisões (ex.: R$ 25 ÷ 3): a soma das linhas fecha com o total do professor
        const soma = r2(linhas.reduce((s, l) => s + l.valor, 0)), dif = r2(num(p.total) - soma);
        const somaPartes = pg.linhas.reduce((s, l) => s + (num(l.parte) || 1), 0);
        if (Math.abs(somaPartes - num(p.pagas)) > 0.01) {
          mudou = true;
          notas.push(`As compras mudaram enquanto o relatório era gerado (a lista tem ${fracao(somaPartes)}, o resumo ${fracao(p.pagas)}): gere de novo.`);
        } else if (dif && Math.abs(dif) <= 0.05 && linhas.length) {
          linhas[linhas.length - 1].valor = r2(linhas[linhas.length - 1].valor + dif);
        }
      } else if (num(p.pagas) > 0) {
        linhas.push({ tipo: 'falhou', situacao: `A lista das ${plural(num(p.pagas), 'compra que paga', 'compras que pagam')} não veio (a EVO e o banco não responderam). O valor está certo; gere o relatório de novo para ver os alunos.`,
          valor: r2(p.total) });
      }
    }
    for (const l of pend) {
      const c = l.contestacao ? (g.contestacoes || []).find((x) => x.id === l.contestacao) : null;
      const situacao = l.situacao === 'contestacao_aberta'
        ? `Pendente: contestação "${TIPO[l.tipo] || l.tipo || 'do professor'}" espera o coordenador${c?.texto ? ` ("${String(c.texto).slice(0, 90)}")` : ''}`
        : 'Pendente: plano ainda não lido da EVO; o coordenador decide Vale ou Não vale';
      linhas.push({ ...base(l, pendSemNome), tipo: 'pendente', situacao, valor: 0 });
    }
    if (pe && !pe.falhou && pe.linhas.length !== num(p.pendentes)) {
      mudou = true;
      notas.push(`As pendentes mudaram enquanto o relatório era gerado (a lista tem ${pe.linhas.length}, o resumo ${num(p.pendentes)}): gere de novo.`);
    }
    const resumo = [plural(num(p.experimentais), 'experimental', 'experimentais'),
      `${num(p.compras)} ${num(p.compras) === 1 ? 'fechou' : 'fecharam'} no dia (${fracao(pctConta(p), 1)}%${somaOutras(p) ? ' somando as unidades' : ''})`,
      paga ? plural(num(p.pagas), 'paga', 'pagas') : '', num(p.pendentes) ? plural(num(p.pendentes), 'pendente', 'pendentes') : ''].filter(Boolean).join(' · ');
    return { professor: p.professor, total: r2(p.total), passa: !!p.passa, motivo, resumo, linhas, notas };
  });

  const resumo = professores.map((p) => ({ professor: p.professor, experimentais: num(p.experimentais), compras: num(p.compras), pct: pctConta(p),
    pagas: ativo && p.passa && !p.perdeu_ponto ? num(p.pagas) : 0, pendentes: num(p.pendentes), total: r2(p.total), abaixo: !p.passa, perdeu: !!p.perdeu_ponto }));

  // unidade: a escolhida ou as que aparecem no mês (o coordenador de unidade vê só as dele)
  const ids = [...new Set([...v.professores.flatMap((p) => (p.unidades || []).map((x) => x.u)),
    ...Object.keys(g.sem_professor || {}).filter((u) => !unidade || u === unidade)])];
  const unidadeTexto = unidade ? uniCurta(unidade)
    : ids.length === 1 ? uniCurta(ids[0]) : `Todas as unidades${ids.length ? ` (${ids.map(uniCurta).join(', ')})` : ''}`;

  const outras = contestacoes.filter((c) => !v.professores.some((p) => mesmoProf(p.professor, c.professor)));
  const avisosTopo = [];
  if (semNomeEvo) {
    avisosTopo.push(`${plural(semNomeEvo, 'aluno ficou', 'alunos ficaram')} sem o nome da EVO e ${semNomeEvo === 1 ? 'aparece' : 'aparecem'} só com o código EVO${listasSemNome.length ? ` (a EVO não respondeu nas listas de ${[...new Set(listasSemNome)].join(', ')})` : ''}. Gere de novo em alguns minutos para ver os nomes.${avisos.length ? ` ${avisos.join(' ')}` : ''}`);
  }
  if (mudou) avisosTopo.push('Alguns números mudaram enquanto o relatório era gerado (a EVO atualizou): gere de novo antes de pagar.');
  if (outras.length) {
    avisosTopo.push(`${plural(outras.length, 'contestação aberta', 'contestações abertas')} de ${outras.length === 1 ? 'professor' : 'professores'} sem experimental no mês (${[...new Set(outras.map((c) => c.professor))].join(', ')}): decida na tela Bônus professores antes de pagar.`);
  }

  const agoraSP = new Date(agora);
  const geradoEm = `${agoraSP.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })} às ${agoraSP.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })}`;
  const regras = [
    `Paga ${reais(valor)} por aluno que fez a aula experimental com o professor (agenda da EVO) e comprou um plano no mesmo dia da aula.`,
    regua ? `Só recebe quem faz pelo menos ${fracao(alvo, 1)}% de fechamento no dia no mês (compras no dia ÷ experimentais), somando todas as unidades da academia.`
      : 'Sem régua: toda compra no mesmo dia da aula paga.',
    ...(g.corte_ponto ? ['Quem perde todos os prêmios do regulamento no ponto do mês (3 atrasos ou 3 esquecimentos) fica sem o bônus do mês.'] : []),   // 485
    'Se a pessoa fez aula com mais de um professor no mesmo dia, o valor é dividido entre eles. Gympass/convênio não conta; quem comprou e cancelou no mesmo mês não paga.',
    'Pendente = espera a decisão do coordenador (contestação do professor ou plano ainda não lido da EVO): fica em R$ 0 até a decisão; se valer, entra no mês da aula.',
    'Os professores conferem e contestam do dia 1º ao 10 do mês seguinte; no dia 11 o mês fecha e não muda mais.',
    'Os nomes dos alunos vêm da EVO na hora em que o relatório é gerado e não ficam guardados na plataforma.',
  ];
  return {
    academia: conta.nome || '', logo: conta.logo || '', unidadeTexto, pctSomaUnidades: professores.some(somaOutras), mes: dia(g.mes), mesTexto: mesCap(g.mes),
    fechado: !!g.fechado_em, fechadoEm: g.fechado_em ? dma(g.fechado_em) : '', fechaEm: dma(fechaEm(g.mes)), geradoEm, quem: quem || '',
    resumo, total: r2(v.total), sem: v.sem, secoes, regras, avisos: avisosTopo,
  };
}

const CSS = `
  @page { size: A4; margin: 14mm; }
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family:'Avenir Next','Avenir','Montserrat','Work Sans',sans-serif; color:#212B37; font-size:12px; padding:24px;
    -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  .doc-head { display:flex; align-items:center; gap:16px; border-bottom:3px solid #BEF575; padding-bottom:14px; margin-bottom:18px; }
  .doc-head img { height:52px; max-width:180px; object-fit:contain; }
  .doc-head .academia { font-size:18px; font-weight:800; white-space:nowrap; }
  .doc-head h1 { font-size:19px; font-weight:800; }
  .doc-head .meta { font-size:12px; color:#788192; margin-top:3px; }
  .selo { display:inline-block; padding:2px 8px; border-radius:6px; font-size:11px; font-weight:800; letter-spacing:.3px; vertical-align:middle; }
  .selo.previa { background:#FFF3D6; color:#8A5A00; border:1px solid #F2C14E; }
  .selo.fechado { background:#E8F7E1; color:#2E6B12; border:1px solid #9CD67A; }
  .faixa { margin:0 0 12px; padding:9px 12px; border-radius:8px; font-size:11.5px; line-height:1.45; }
  .faixa.previa { background:#FFF8E6; border:1px solid #F2C14E; color:#5C4300; }
  .faixa.aviso { background:#FDEEEE; border:1px solid #E7A1A1; color:#7A1F1F; }
  h2 { font-size:14px; font-weight:800; margin:20px 0 8px; }
  table { width:100%; border-collapse:collapse; }
  th { background:#EEF1F4; text-align:left; font-size:10.5px; text-transform:uppercase; letter-spacing:.4px; color:#34425C; padding:6px 8px; }
  td { padding:5px 8px; border-bottom:1px solid #EEF1F4; vertical-align:top; }
  .num { text-align:right; white-space:nowrap; }
  .strong { font-weight:800; }
  .sub { display:block; font-size:10.5px; color:#788192; }
  .grand td { background:#212B37; color:#fff; font-weight:800; border:none; }
  .nota-sem { font-size:11px; color:#788192; margin-top:6px; }
  .person { margin-top:18px; break-inside:avoid; }
  .person-head { display:flex; justify-content:space-between; align-items:center; gap:12px; background:#34425C; color:#fff; border-radius:8px 8px 0 0; padding:9px 12px; }
  .person-head h3 { font-size:13.5px; font-weight:800; }
  .person-head p { font-size:11px; color:#BBC0C9; margin-top:2px; }
  .person-total { font-size:15px; font-weight:800; color:#BEF575; white-space:nowrap; }
  .pendente td { color:#8A5A00; background:#FFFBF0; }
  .motivo td { color:#7A1F1F; background:#FDF4F4; }
  .falhou td { color:#7A1F1F; }
  .sem-nome { color:#788192; font-style:italic; }
  .subtotal td { background:#F4F8EC; font-weight:800; border:none; }
  .notas { font-size:11px; color:#7A1F1F; padding:6px 8px; }
  .rules { margin-top:26px; font-size:11px; color:#788192; border-top:1px solid #BBC0C9; padding-top:10px; line-height:1.5; }
  .rules li { margin-left:16px; }
  .signatures { display:flex; gap:40px; margin-top:44px; }
  .signatures div { flex:1; border-top:1px solid #212B37; padding-top:6px; font-size:11px; text-align:center; color:#34425C; }
  .nw { white-space:nowrap; }
  .print-btn { position:fixed; top:14px; right:14px; padding:10px 18px; background:#212B37; color:#fff; border:none; border-radius:8px; font-family:inherit; font-size:13px; font-weight:800; cursor:pointer; }
  @media screen { .doc-head { padding-right:220px; } }
  @media print { body { padding:0; } .print-btn { display:none; } }`;

// o documento inteiro (tudo escapado: a janela é do mesmo site da Central)
export function htmlRelatorio(m) {
  const titulo = 'Relatório de Pagamento — Bônus dos professores';
  const estado = m.fechado ? `<span class="selo fechado">Fechado em ${esc(m.fechadoEm)}</span>` : '<span class="selo previa">PRÉVIA</span>';
  const linhaResumo = (r) => `<tr>
      <td>${esc(r.professor)}${r.perdeu ? '<span class="sub">perdeu os prêmios no ponto</span>' : r.abaixo ? '<span class="sub">abaixo da régua</span>' : ''}</td>
      <td class="num">${r.experimentais}</td><td class="num">${r.compras}</td><td class="num">${esc(fracao(r.pct, 1))}%</td>
      <td class="num">${esc(fracao(r.pagas))}</td><td class="num">${r.pendentes || '—'}</td><td class="num strong">${esc(reais(r.total))}</td></tr>`;
  const celAluno = (l) => (l.semNome ? `<span class="sem-nome">${l.codigo ? 'nome não veio da EVO' : 'sem código EVO'}</span>` : esc(l.aluno));
  const linhaDetalhe = (l) => (l.tipo === 'falhou'
    ? `<tr class="falhou"><td colspan="6">${esc(l.situacao)}</td><td class="num">${esc(reais(l.valor))}</td></tr>`
    : `<tr class="${l.tipo === 'pendente' ? 'pendente' : ''}"><td>${celAluno(l)}</td><td class="nw">${esc(l.codigo || '—')}</td><td class="nw">${esc(l.aula)}</td>
      <td>${esc(l.atividade || '—')}</td><td>${esc(l.unidade || '—')}</td><td>${esc(l.situacao)}</td><td class="num">${esc(reais(l.valor))}</td></tr>`);
  const secao = (s) => `
    <section class="person">
      <div class="person-head"><div><h3>${esc(s.professor)}</h3><p>${esc(s.resumo)}</p></div><div class="person-total">${esc(reais(s.total))}</div></div>
      <table>
        <thead><tr><th>Aluno</th><th>Código EVO</th><th>Aula</th><th>Atividade</th><th>Unidade</th><th>Situação</th><th class="num">Valor</th></tr></thead>
        <tbody>
          ${s.motivo ? `<tr class="motivo"><td colspan="6">${esc(s.motivo)}</td><td class="num">${esc(reais(0))}</td></tr>` : ''}
          ${s.linhas.map(linhaDetalhe).join('')}
          <tr class="subtotal"><td colspan="6">Total a pagar — ${esc(s.professor)}</td><td class="num">${esc(reais(s.total))}</td></tr>
        </tbody>
      </table>
      ${s.notas.length ? `<div class="notas">${s.notas.map(esc).join('<br>')}</div>` : ''}
    </section>`;
  // professor sem compra no dia e sem pendente (R$ 0, nada para conferir): só o nome, numa linha no fim do detalhe
  const temDetalhe = (s) => s.linhas.length || s.motivo || s.notas.length;
  const semNada = m.secoes.filter((s) => !temDetalhe(s));
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<title>${esc(`Relatório de Pagamento — Bônus dos professores — ${m.mesTexto} — ${m.unidadeTexto}`)}</title>
<style>${CSS}</style>
</head>
<body>
<button class="print-btn" onclick="window.print()">🖨 Imprimir / Salvar PDF</button>

<div class="doc-head">
  ${m.logo ? `<img src="${esc(m.logo)}" alt="${esc(m.academia)}">` : (m.academia ? `<div class="academia">${esc(m.academia)}</div>` : '')}
  <div>
    <h1>${esc(titulo)} ${estado}</h1>
    <div class="meta">${m.logo && m.academia ? `${esc(m.academia)} · ` : ''}${esc(m.unidadeTexto)} · Referência: ${esc(m.mesTexto)} · Gerado em ${esc(m.geradoEm)}${m.quem ? ` por ${esc(m.quem)}` : ''}</div>
  </div>
</div>

${m.fechado ? '' : `<div class="faixa previa"><strong>Prévia: ${esc(m.mesTexto)} ainda não fechou.</strong> O mês fecha em ${esc(m.fechaEm)}; até lá os valores podem mudar (contestações dos professores, planos lidos da EVO e compras novas). Pague pelo relatório depois do fechamento.</div>`}
${m.avisos.map((a) => `<div class="faixa aviso">${esc(a)}</div>`).join('')}

<h2>Resumo — quanto pagar a cada professor</h2>
<table>
  <thead><tr><th>Professor</th><th class="num">Experimentais</th><th class="num">Fechou no dia</th><th class="num">% no dia${m.pctSomaUnidades ? ' (todas as unidades)' : ''}</th><th class="num">Pagas</th><th class="num">Pendentes</th><th class="num">Valor</th></tr></thead>
  <tbody>
    ${m.resumo.map(linhaResumo).join('') || '<tr><td colspan="7" class="sem-nome">Nenhum professor com experimental neste mês.</td></tr>'}
    <tr class="grand"><td colspan="6">TOTAL GERAL — ${esc(m.mesTexto)}</td><td class="num">${esc(reais(m.total))}</td></tr>
  </tbody>
</table>
${m.sem?.experimentais ? `<p class="nota-sem">Sem professor na agenda: ${esc(plural(m.sem.experimentais, 'experimental', 'experimentais'))} e ${esc(plural(m.sem.compras, 'compra', 'compras'))} no dia. Não entram no bônus de ninguém.</p>` : ''}

<h2>Detalhamento por professor</h2>
${m.secoes.filter(temDetalhe).map(secao).join('') || '<p class="nota-sem">Nada para detalhar.</p>'}
${semNada.length ? `<p class="nota-sem">Sem compra no dia neste mês (${esc(reais(0))}): ${esc(semNada.map((s) => s.professor).join(', '))}.</p>` : ''}

<div class="rules">
  <strong>Regras do bônus dos professores (${esc(m.mesTexto)}):</strong>
  <ul>${m.regras.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
</div>

<div class="signatures">
  <div>Coordenação</div>
  <div>Financeiro</div>
</div>
</body>
</html>`;
}

// a janela enquanto os nomes chegam: a logo da WasFit girando (carregando() de ui.js), com os endereços completos
export function paginaCarregando(base, texto) {
  const abs = (u) => new URL(u, base).href;
  const anel = carregando(texto, '').replace('src="../assets/', `src="${abs('../assets/')}`).replace(/<span>([^<]*)<\/span>(\s*<\/div>)$/, '<span id="progresso">$1</span>$2');
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Gerando o relatório de pagamento…</title>
<link rel="stylesheet" href="${esc(abs('../shared/marca.css'))}"><style>body{margin:0;font-family:'Work Sans',sans-serif;background:#fff}</style></head>
<body>${anel}</body></html>`;
}

// o clique no botão: abre a janela JÁ (antes de esperar a EVO, senão o navegador bloqueia), mostra o carregando, relê o mês no banco
// (resumo e detalhe do mesmo momento), busca os nomes e escreve o documento. Devolve o modelo (ou null se não deu).
export async function gerarRelatorioPagamento({ g, ctx = {}, buscarGestor, buscarNomes, buscarCodigos, buscarConta, avisar = () => {},
  abrir = () => window.open('', '_blank'), base = (typeof location !== 'undefined' ? location.href : 'https://wasfit.com.br/gestao/tarefas/'), agora } = {}) {
  const w = abrir();
  if (!w) { avisar('O navegador bloqueou a janela do relatório. Permita pop-ups para este site e tente de novo.'); return null; }
  const escrever = (html) => { w.document.open(); w.document.write(html); w.document.close(); };
  escrever(paginaCarregando(base, 'Buscando os nomes dos alunos na EVO…'));
  const progresso = (t) => { try { const el = w.document.getElementById('progresso'); if (el) el.textContent = t; } catch { /* janela fechada */ } };
  const unidade = ctx.unidade || '';
  const [gNovo, conta] = await Promise.all([
    buscarGestor ? buscarGestor(g.mes).catch(() => null) : null,
    buscarConta ? buscarConta().catch(() => null) : null,
  ]);
  const gm = gNovo?.ligado && dia(gNovo.mes) === dia(g.mes) ? gNovo : g;
  if (!gm.ativo) {
    if (!w.closed) escrever(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Relatório de pagamento</title></head><body style="font-family:sans-serif;padding:24px">
      <p>${esc(mesCap(gm.mes))} não é pago (o bônus dos professores não vale neste mês). Não há relatório de pagamento.</p></body></html>`);
    return null;
  }
  const v = linhasGestor(gm, unidade);
  const pedidos = pedidosDoRelatorio(v, true);
  if (pedidos.length) progresso(`Buscando os nomes dos alunos na EVO… 0 de ${pedidos.length}`);
  const { porPedido, avisos } = await buscarLinhas({ mes: dia(gm.mes), unidade, pedidos, buscarNomes, buscarCodigos,
    aoAvancar: (f, n) => progresso(`Buscando os nomes dos alunos na EVO… ${f} de ${n}`) });
  if (w.closed) return null;
  const logo = conta?.logo_escuro || conta?.logo_claro || '';
  const modelo = montarRelatorio({ g: gm, unidade, nomeUnidade: ctx.nomeUnidade || ((id) => id), porPedido, avisos,
    conta: { nome: conta?.nome || '', logo: logo ? (/^https?:/.test(logo) ? logo : new URL(`../${logo}`, base).href) : '' },
    quem: ctx.perfil?.nome || '', agora: agora || new Date() });
  escrever(htmlRelatorio(modelo));
  try { w.focus(); } catch { /* sem foco */ }
  return modelo;
}
