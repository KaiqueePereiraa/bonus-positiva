// Bônus dos professores (07/12/2026; desenho docs/specs/2026-12-03-bonus-professores-design.md, seções 5 e 6): os textos do painel do
// professor (telas/meu-painel.js) e do cartão do gestor (telas/_bonus-professores.js). Funções puras; testadas em
// tests/professor-regras.test.js. O que fazer vem antes dos números; o número é a prova (CLAUDE.md).

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const mesNome = (mes) => MESES[+String(mes).slice(5, 7) - 1] || '';
const dm = (d) => (d ? `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}` : '');
const num = (v) => Number(v) || 0;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const diaSemana = (d) => (d ? DIAS[new Date(`${String(d).slice(0, 10)}T12:00:00Z`).getUTCDay()] : '');

// R$ 30 · R$ 7,50 · R$ 1.230 (centavos só quando há)
export function brl(v) {
  const n = num(v);
  const inteiro = Math.abs(n - Math.round(n)) < 0.005;
  return `R$ ${n.toLocaleString('pt-BR', { minimumFractionDigits: inteiro ? 0 : 2, maximumFractionDigits: inteiro ? 0 : 2 })}`;
}
const decimal = (v, casas = 2) => num(v).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
const fracao = (v) => num(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 });

// a situação de cada experimental da lista (cat vem do banco: paga | depois | nao | cancelou | sem_plano | fora; na lista de pendentes
// também contestacao_aberta)
export function situacaoTexto(cat, parte, valor) {
  const v = num(valor), p = num(parte);
  if (cat === 'paga') {
    if (p > 0 && p < 0.999) return { texto: v > 0 ? `Fechou no dia (${brl(v)}, dividido)` : 'Fechou no dia (dividido)', cor: 'verde' };
    return { texto: v > 0 ? `Fechou no dia ✓ ${brl(v)}` : 'Fechou no dia ✓', cor: 'verde' };
  }
  return ({
    depois: { texto: 'Fechou depois (não paga)', cor: 'azul' },
    nao: { texto: 'Não fechou', cor: 'cinza' },
    cancelou: { texto: 'Cancelou no mês (não paga)', cor: 'laranja' },
    sem_plano: { texto: 'Plano ainda não lido', cor: 'laranja' },
    fora: { texto: 'Gympass/convênio (fora)', cor: 'cinza' },
    contestacao_aberta: { texto: 'Contestação esperando o coordenador', cor: 'laranja' },
  })[cat] || { texto: String(cat || '—'), cor: 'cinza' };
}

// o topo do painel: o valor do mês (até agora ou fechado), quanto vale a próxima compra no dia e a % do mês; com a régua ligada, a barra
export function topoPainel(eu = {}, cfg = {}, { ativo, fechado_em, mes } = {}) {
  const valor = num(cfg.valor);
  const exp = num(eu.experimentais_conta ?? eu.experimentais), compras = num(eu.compras_conta ?? eu.compras);
  const pct = eu.pct == null ? (exp ? Math.round((100 * compras) / exp) : 0) : num(eu.pct);
  const linha3 = exp ? `Fechou no dia: ${compras} de ${plural(exp, 'experimental', 'experimentais')} (${pct}%)` : 'Nenhuma experimental com você neste mês ainda.';
  if (!ativo) {
    const titulo = !cfg.ligado ? 'O bônus dos professores não está ligado nesta academia'
      : cfg.inicio && mes && String(mes) < String(cfg.inicio) ? `O bônus dos professores começa em ${mesNome(cfg.inicio)}` : 'O bônus dos professores não vale neste mês';
    return { titulo, linha2: '', linha3, regua: null, ativo: false };
  }
  const regua = cfg.regua_ligada ? {
    passa: !!eu.passa, pct, alvo: num(cfg.regua_pct),
    texto: eu.passa ? `${compras} de ${exp} = ${pct}% · acima da régua de ${num(cfg.regua_pct)}%`
      : `${compras} de ${exp} = ${pct}% · ${num(eu.falta_regua) === 1 ? 'falta 1 compra' : `faltam ${num(eu.falta_regua)} compras`} no dia para passar dos ${num(cfg.regua_pct)}%`,
  } : null;
  const total = regua && !regua.passa ? num(eu.pagas) * valor : num(eu.total);
  const titulo = fechado_em ? `Seu bônus de ${mesNome(mes)}: ${brl(total)} (fechado em ${dm(String(fechado_em).slice(0, 10))})`
    : regua && !regua.passa ? `Seu bônus de ${mesNome(mes)} se passar da régua: ${brl(total)}`
      : `Seu bônus de ${mesNome(mes)} até agora: ${brl(total)}`;
  const linha2 = `${plural(num(eu.compras), 'compra', 'compras')} no mesmo dia${fechado_em ? '' : ` · próxima compra no dia: +${brl(valor)}`}`;
  return { titulo, linha2, linha3, regua, ativo: true };
}

// o bônus vale no mês? (ligado e a partir do início) — a conferência de um mês sem bônus não aparece
export const bonusValeNoMes = (cfg = {}, mes) => !!cfg.ligado && !!mes && (!cfg.inicio || String(mes) >= String(cfg.inicio).slice(0, 10));

// ── Lista de 15 dias do professor (314, desenho seção 11; "Contato pelo professor", começa desligada) ──
// quantos dias sem vir abrem o 1º contato (a cadência da academia; sem cadência válida, 15)
export function diasPrimeiroContato(cadencia) {
  const d = Array.isArray(cadencia) && cadencia[0] && Number.isInteger(cadencia[0].dias) ? cadencia[0].dias : 15;
  return d >= 7 && d <= 365 ? d : 15;
}

// o item do "O que fazer agora" (vem antes do bônus: é um aluno que pode sair); null quando não há aluno esperando mensagem
export function itemContato(l = {}) {
  const pend = num(l.pendentes), atr = num(l.atrasados);
  if (!pend) return null;
  const dias = diasPrimeiroContato(l.cadencia);
  if (atr) {
    return { texto: `${plural(atr, 'aluno seu está', 'alunos seus estão')} há mais de ${dias} dias sem vir e sem a sua mensagem: o prazo passou, mande hoje.`,
      nivel: 'acao', contato: true };
  }
  return { texto: `${plural(pend, 'aluno seu não vem', 'alunos seus não vêm')} há mais de ${dias} dias: mande a mensagem até ${diaSemana(l.prazo)}${l.prazo ? ` (${dm(l.prazo)})` : ''}.`,
    nivel: 'acao', contato: true };
}

// situação de um aluno da lista: "Mensagem enviada 08/12" · "Prazo passou (11/12)" · "Até sexta (11/12)"
export function situacaoContato(a = {}) {
  if (a.feito_em) return { texto: `Mensagem enviada ${dm(String(a.feito_em).slice(0, 10))}`, cor: 'verde' };
  if (a.atrasado) return { texto: `Prazo passou (${dm(a.prazo)})`, cor: 'vermelho' };
  return { texto: `Até ${diaSemana(a.prazo)} (${dm(a.prazo)})`, cor: 'azul' };
}

// aviso do Painel do gestor: alunos de 15 dias sem a mensagem do professor depois do prazo, com quem cobrar (maior atraso primeiro)
export function itemPainelContato(g = {}) {
  const atr = num(g?.atrasados);
  if (!atr) return [];
  const quem = (g.professores || []).map((p) => ({ nome: p.professor || p.nome || 'professor', n: (p.lista || []).filter((x) => x.atrasado).length }))
    .filter((x) => x.n).sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, 'pt-BR'));
  return [{ texto: `${plural(atr, 'aluno que parou de vir está', 'alunos que pararam de vir estão')} sem a mensagem do professor, e o prazo passou.`,
    acao: `Cobre ${quem.map((q) => `${q.nome} (${q.n})`).join(', ')}: a lista e o botão do WhatsApp estão no painel dele. Nesta semana o aluno não volta para a recepção (não recebe duas mensagens).`,
    rota: '#/professores', chave: `prof-contato:${String(g.hoje || '').slice(0, 10)}`, periodo: 'dia', valor: atr }];
}

// "O que fazer agora": no máximo 3, nesta ordem — alunos para chamar (lista de 15 dias), contestação decidida, janela aberta, régua,
// quem não fechou.
// (A agenda vazia saiu daqui: na Acqua os dias marcados são fim de semana sem aula, um alarme falso todo mês; virou nota da lista, agendaNota.)
export function oQueFazer({ eu = {}, cfg = {}, ativo, janela = {}, contestacoes = [], contato = null } = {}) {
  const itens = [];
  const ic = contato ? itemContato(contato) : null;
  if (ic) itens.push(ic);
  for (const c of contestacoes.filter((x) => x.status === 'vale' || x.status === 'nao_vale')) {
    itens.push(c.status === 'vale'
      ? { texto: `Sua contestação de ${dm(c.data)} foi aceita${num(c.valor) > 0 ? `: +${brl(c.valor)}` : ''}.`, nivel: 'ok' }
      : { texto: `Sua contestação de ${dm(c.data)} não foi aceita${c.motivo ? `: ${String(c.motivo).replace(/[.\s]+$/, '')}` : ''}.`, nivel: 'aviso' });
  }
  if (janela.aberta && bonusValeNoMes(cfg, janela.mes)) {
    itens.push({ texto: `Confira ${mesNome(janela.mes)} até o dia 10: se faltou uma experimental sua ou se alguma não foi sua, conteste.`,
      nivel: 'acao', mes: janela.mes });
  }
  if (ativo && cfg.regua_ligada && !eu.passa && num(eu.falta_regua) > 0) {
    itens.push({ texto: `${num(eu.falta_regua) === 1 ? 'Falta 1 compra' : `Faltam ${num(eu.falta_regua)} compras`} no dia para passar dos ${num(cfg.regua_pct)}%.`, nivel: 'acao' });
  }
  const nf = num(eu.nao_fecharam);
  if (nf > 0) {
    itens.push({ texto: `${nf === 1 ? '1 pessoa veio e não fechou' : `${nf} pessoas vieram e não fecharam`} no dia este mês. Na próxima experimental, leve a pessoa até a consultora antes de ela ir embora.`, nivel: 'acao' });
  }
  return itens.slice(0, 3);
}

// nota embaixo da lista: dias do mês em que a agenda da EVO veio vazia nas unidades das aulas dele (o pior entre elas, sem somar a
// mesma data duas vezes); pode ser dia sem aula, por isso é nota e não pedido
export function agendaNota(agenda = {}, unidades = []) {
  const doProf = Object.entries(agenda || {}).filter(([u]) => !unidades.length || unidades.includes(u));
  const vazios = doProf.reduce((m, [, a]) => Math.max(m, num(a?.dias_sem_agenda)), 0);
  if (!vazios) return '';
  return `Em ${plural(vazios, 'dia', 'dias')} deste mês a agenda da EVO veio vazia (pode ser dia sem aula). Se você deu uma experimental num desses dias e ela não está aqui, conteste do dia 1º ao 10 do mês seguinte.`;
}

// você × equipe: sem nome de colega; a média é dos professores com pelo menos 1 experimental no mês
export function vsEquipe(eu = {}, equipe = {}) {
  if (!num(equipe.n) || !num(eu.experimentais_conta)) return null;
  return { pct: `você ${num(eu.pct)}% · média dos professores ${num(equipe.media_pct)}%`,
    exp: `você ${num(eu.experimentais_conta)} · média ${fracao(equipe.media_exp)}` };
}

// marcos: melhor mês (compras no dia) e este mês × mês passado (sem pontos nem moeda)
export function marcos(m = {}, eu = {}) {
  const out = [];
  if (m.melhor && num(m.melhor.compras) > 0) out.push(`Melhor mês: ${plural(num(m.melhor.compras), 'compra', 'compras')} no dia (${mesNome(m.melhor.mes)})`);
  if (m.anterior && (num(m.anterior.compras) > 0 || num(eu.compras) > 0)) out.push(`Este mês × mês passado: ${num(eu.compras)} × ${num(m.anterior.compras)} compras no dia`);
  return out;
}

export function janelaTexto(j = {}) {
  if (j.aberta) return `Conferência de ${mesNome(j.mes)} aberta até ${dm(j.ate)}: se faltou uma experimental sua ou se alguma não foi sua, conteste aqui.`;
  return `A conferência de ${mesNome(j.mes)} abre no dia 1º e vai até ${dm(j.ate)}. Depois do dia 10, o mês não muda mais.`;
}

// cartão do gestor: uma linha por professor com as unidades dele (todas as que o gestor vê). Com uma unidade escolhida no topo, os números
// e o R$ são só os daquela unidade (a régua continua sendo a da academia toda); professor sem aula nela sai da lista.
export function linhasGestor(g = {}, unidade = '') {
  const valor = num(g.cfg?.valor), ativo = !!g.ativo;
  // seria: o R$ "se valesse" (mês antes do início do bônus, 07/12/2026): a mesma conta, sem olhar se o mês vale; não vai para a planilha
  const seria = (p, pagas) => (p.passa ? Math.round(num(pagas) * valor * 100) / 100 : 0);
  // 331: fechou depois e não fechou (inclui quem cancelou no mês), da unidade escolhida ou de todas; com as compras no dia somam as experimentais
  const sit = (prof, k) => (g.situacoes || []).filter((s) => s.professor === prof && (!unidade || s.unidade === unidade)).reduce((t, s) => t + num(s[k]), 0);
  const professores = (g.professores || []).map((p) => {
    const unidades = Object.entries(p.por_unidade || {}).map(([u, x]) => ({ u, experimentais: num(x.experimentais), compras: num(x.compras),
      pagas: num(x.pagas), pendentes: num(x.sem_plano) + num(x.abertas) }));
    if (!unidade) return { ...p, unidades, seria: seria(p, p.pagas), depois: sit(p.professor, 'depois'), nao: sit(p.professor, 'nao') };
    const x = unidades.find((y) => y.u === unidade);
    if (!x) return null;
    return { ...p, unidades: [x], experimentais: x.experimentais, compras: x.compras, pagas: x.pagas, pendentes: x.pendentes,
      total: ativo && p.passa ? Math.round(x.pagas * valor * 100) / 100 : 0, seria: seria(p, x.pagas),
      depois: sit(p.professor, 'depois'), nao: sit(p.professor, 'nao') };
  }).filter(Boolean);
  const sem = Object.entries(g.sem_professor || {}).filter(([u]) => !unidade || u === unidade)
    .reduce((s, [, x]) => ({ experimentais: s.experimentais + num(x.experimentais), compras: s.compras + num(x.compras) }), { experimentais: 0, compras: 0 });
  return { professores, sem, total: unidade ? professores.reduce((s, p) => s + num(p.total), 0) : num(g.total),
    seria: Math.round(professores.reduce((s, p) => s + num(p.seria), 0) * 100) / 100 };
}

// 07/12/2026 (331; Kaique: "cadê quem são os alunos? … Quantas pessoas que fecharam depois de um dia, para ele saber quem ele perdeu"): cada experimental em um de 3 grupos que somam as experimentais — fechou no dia (paga ou plano
// ainda não lido), fechou depois do dia (comprou, mas não no dia da aula: não paga; é quem o professor "perdeu") e não fechou (inclui
// quem fechou e cancelou no mês). Gympass/convênio fica fora da conta.
export function grupoSituacao(cat) {
  if (cat === 'paga' || cat === 'sem_plano') return 'dia';
  if (cat === 'depois') return 'depois';
  if (cat === 'nao' || cat === 'cancelou') return 'nao';
  return cat === 'fora' ? 'fora' : 'outro';
}
export const GRUPOS_SITUACAO = { dia: 'Fechou no dia', depois: 'Fechou depois do dia', nao: 'Não fechou' };
export function contarGrupos(linhas = []) {
  const c = { dia: 0, depois: 0, nao: 0 };
  for (const l of linhas || []) { const k = grupoSituacao(l?.cat ?? l?.situacao); if (k in c) c[k] += 1; }
  return c;
}

// planilha para pagar (cartão do gestor): professor, compras e R$; a última linha é o total
export function linhasPlanilha(g = {}) {
  const ps = g.professores || [];
  const soma = (k) => ps.reduce((s, p) => s + num(p[k]), 0);
  return [
    ['Professor', 'Experimentais', 'Compras no dia', 'Compras pagas', 'Bônus (R$)', 'Pendentes'],
    ...ps.map((p) => [p.professor, String(num(p.experimentais)), String(num(p.compras)), fracao(p.pagas), decimal(p.total), String(num(p.pendentes))]),
    ['Total', String(soma('experimentais')), String(soma('compras')), fracao(soma('pagas')), decimal(g.total ?? soma('total')), String(soma('pendentes'))],
  ];
}

// avisos do Painel do gestor ("Precisa da sua atenção", grupo das decisões de dinheiro): contestações abertas e planos não lidos de
// cada mês (professores_bonus_pendencias); o link abre a tela Bônus professores já no mês (antes, a tela Professores; 07/12/2026)
export function itensBonusProfessores(p = []) {
  return (p || []).filter((x) => num(x.contestacoes) || num(x.planos)).map((x) => {
    const c = num(x.contestacoes), pl = num(x.planos);
    const partes = [c ? plural(c, 'contestação de professor', 'contestações de professores') : '', pl ? plural(pl, 'compra com o plano ainda não lido', 'compras com o plano ainda não lido') : ''].filter(Boolean);
    return { texto: `${partes.join(' e ')} ${c + pl === 1 ? 'espera' : 'esperam'} sua decisão no bônus dos professores de ${mesNome(x.mes)}.`,
      acao: 'Em Bônus professores, decida Vale ou Não vale. Até lá fica em R$ 0 para o professor.',
      rota: `#/bonus-professores/${String(x.mes).slice(0, 10)}`, chave: `prof-contestacoes:${String(x.mes).slice(0, 7)}`, periodo: 'dia', valor: c + pl };
  });
}
