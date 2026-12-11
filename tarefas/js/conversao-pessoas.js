// Conversão da equipe — quem forma cada número (240, 03/12/2026 — Kaique: "Todo local que for ter números, poder ser clicáveis para
// olhar quem são essas pessoas dos números"). O botão (numLista com data-cv) vira o pedido à função pessoas-evo (tipo 'conversao' →
// conversao_pessoas no banco, com as mesmas regras de desempenho_comercial); aqui ficam o pedido, as frases e as colunas da lista.
const ddmm = (d) => (d ? `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}` : '—');
const cap = (t) => String(t || '').toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
const lista = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);

// d = dataset do botão: cv (número), per (atual | anterior | 3m), un (unidades), time, dono, origem (ia | propria), canal, sem
export function pedidoConversao(d, mes) {
  const time = lista(d.time);
  return { tipo: 'conversao', mes, unidades: lista(d.un), numero: d.cv, periodo: d.per || 'atual', dono: d.dono || null, origem: d.origem || null,
    canal: d.canal || null, semana: d.sem ? Number(d.sem) : null, time: time.length ? time : null };
}

// o período dos cadastros do número (para a frase): o mês até o corte, o anterior até o mesmo dia, 3 meses, ou a semana
export function janelaConversao(d, r, t) {
  const atual = (d.per || 'atual') !== 'anterior';
  if (d.sem) {
    const w = (atual ? t?.semanas : t?.semanas_anterior)?.find((x) => String(x.n) === String(d.sem));
    if (w) return { de: w.ini, ate: atual && w.fim > r.corte ? r.corte : w.fim };
  }
  if (d.per === 'anterior') return { de: r.anterior.mes, ate: r.anterior.corte };
  if (d.per === '3m') {
    const x = new Date(`${r.mes}T12:00:00Z`);
    x.setUTCMonth(x.getUTCMonth() - 2);
    return { de: x.toISOString().slice(0, 10), ate: r.corte };
  }
  return { de: r.mes, ate: r.corte };
}

const NOMES = {
  oportunidades: ['Oportunidades', 'oportunidade', 'oportunidades'], vendas: ['Vendas', 'venda', 'vendas'],
  outro_mes: ['Vendas de outro mês', 'venda de outro mês', 'vendas de outro mês'], futuras: ['Conversões futuras', 'conversão futura', 'conversões futuras'],
  rematriculas: ['Rematrículas', 'rematrícula', 'rematrículas'], entrada: ['Entrada', 'entrada', 'entradas'],
  ia_assumidos: ['Cadastros da IA assumidos', 'cadastro da IA assumido', 'cadastros da IA assumidos'],
  ia_sem_dona: ['Cadastros da IA sem dona', 'cadastro da IA sem dona', 'cadastros da IA sem dona'],
  ia_experimental: ['Cadastros da IA que foram para a experimental', 'cadastro da IA que foi para a experimental', 'cadastros da IA que foram para a experimental'],
  ia_clientes: ['Cadastros da IA que viraram cliente', 'cadastro da IA que virou cliente', 'cadastros da IA que viraram cliente'],
  // (430) os números do "Tempo até alguém assumir" e o "assumidos pelo kanban"
  ia_no_dia: ['Cadastros da IA assumidos no mesmo dia ou no seguinte', 'cadastro da IA assumido no mesmo dia ou no seguinte', 'cadastros da IA assumidos no mesmo dia ou no seguinte'],
  ia_com_data: ['Cadastros da IA com a data em que foram assumidos', 'cadastro da IA com a data em que foi assumido', 'cadastros da IA com a data em que foram assumidos'],
  ia_pelo_kanban: ['Cadastros da IA assumidos pelo kanban', 'cadastro da IA assumido pelo kanban', 'cadastros da IA assumidos pelo kanban'],
};

// título e frase da lista; quem = a unidade/equipe ou a consultora
export function textosConversao(d, { quem, janela }) {
  const [rot, um, varios] = NOMES[d.cv] || ['Pessoas', 'pessoa', 'pessoas'];
  const A = ddmm(janela.de), B = ddmm(janela.ate);
  const daIa = d.dono === '__ia__';
  const regra = {
    oportunidades: `cadastro entre ${A} e ${B}`,
    vendas: d.per === '3m' ? `cadastrou entre ${A} e ${B} e virou cliente até ${B}`
      : d.sem ? `cadastrou na semana (${A} a ${B}) e virou cliente no mês` : `cadastrou e virou cliente entre ${A} e ${B}`,
    outro_mes: `cadastrou antes de ${A} e virou cliente entre ${A} e ${B}`,
    futuras: `cadastrou entre ${A} e ${B} e virou cliente depois do fim do mês`,
    rematriculas: `ex-aluno que voltou entre ${A} e ${B} (quem voltou por uma venda já está nas vendas)`,
    entrada: `venda do mês, venda de outro mês ou rematrícula entre ${A} e ${B}`,
    ia_assumidos: `cadastro da IA entre ${A} e ${B} que uma consultora assumiu até ${B}`,
    ia_sem_dona: `cadastro da IA entre ${A} e ${B} sem dona até ${B}`,
    ia_experimental: `cadastro da IA entre ${A} e ${B} que foi para a experimental até ${B}`,
    ia_clientes: `cadastro da IA entre ${A} e ${B} que virou cliente até ${B}`,
    ia_no_dia: `cadastro da IA entre ${A} e ${B} que alguém assumiu no mesmo dia do cadastro ou no seguinte`,
    ia_com_data: `cadastro da IA entre ${A} e ${B} em que se sabe o dia em que alguém assumiu (pelo kanban ou pela Central)`,
    ia_pelo_kanban: `cadastro da IA entre ${A} e ${B} cuja dona foi quem mexeu nele no kanban da WasFit perto do cadastro`,
  }[d.cv] || `entre ${A} e ${B}`;
  const extra = [d.origem === 'ia' ? 'assumidos da IA' : d.origem === 'propria' ? 'que ela cadastrou' : '', daIa ? 'da IA' : '',
    d.canal ? `Como conheceu: ${d.canal}` : '', d.sem ? `semana ${d.sem}` : ''].filter(Boolean).join(' · ');
  const per = d.per === 'anterior' ? 'mês anterior até o mesmo dia' : d.per === '3m' ? 'últimos 3 meses' : `${A} a ${B}`;
  return { titulo: `${daIa && d.cv === 'oportunidades' ? 'Cadastros da IA' : rot}${extra && !(daIa && d.cv === 'oportunidades') ? ` (${extra})` : ''} — ${quem} (${per})`,
    um: `${um}: ${regra}`, varios: `${varios}: ${regra}` };
}

const COMO_ENTROU = { venda: 'Venda do mês', outro_mes: 'Venda de outro mês', rematricula: 'Rematrícula' };
export const CAB_CONVERSAO = ['Código EVO', 'Nome', 'Unidade', 'Cadastro', 'Virou cliente', 'Consultora', 'Como conheceu'];
// uma linha por pessoa; quem não tem ficha de interessado (rematrícula) sai pelo código de aluno; a entrada ganha "Como entrou"
export function linhasConversao(pessoas, nomeUnidade = (u) => u) {
  const ps = pessoas || [];
  const comTipo = ps.some((x) => x.tipo);
  return {
    cab: comTipo ? [...CAB_CONVERSAO, 'Como entrou'] : CAB_CONVERSAO,
    linhas: ps.map((x) => {
      const l = [String(x.id_prospect ?? x.id_member ?? '—'), x.nome || '—', x.unidade ? nomeUnidade(x.unidade) : '—', ddmm(x.data_cadastro), ddmm(x.virou_em),
        x.dono ? cap(x.dono) : x.ia ? 'IA (sem dona)' : '—', x.canal || '—'];
      return comTipo ? [...l, COMO_ENTROU[x.tipo] || '—'] : l;
    }),
  };
}
