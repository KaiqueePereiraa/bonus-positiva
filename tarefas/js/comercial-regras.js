// Desempenho comercial — regras puras (testadas em tests/comercial-regras.test.js).
// Conversão de cada consultora = da CARTEIRA dela no mês (o que ela cadastrou + os contatos da IA que ela assumiu), quantos
// viraram cliente no mesmo mês (não importa quem fechou a venda). Compara com as outras consultoras (dentro / acima / abaixo
// do padrão) e com o mês anterior (melhorou / piorou). A IA não entra nessa comparação: ela só cadastra e manda o pagamento —
// quem agenda e vende são as consultoras; a IA é medida pelo funil da etapa dela (funilIa).

export const MIN_CADASTROS = 5;     // com menos que isso no mês, a % ainda não diz muita coisa
export const MARGEM_PADRAO = 10;    // pontos percentuais acima/abaixo da taxa da equipe para sair do "dentro do padrão"
export const MARGEM_TENDENCIA = 5;  // pontos percentuais para dizer que melhorou ou piorou
export const DIFERENCA_ALERTA = 15; // pontos entre a melhor e a pior conversão de carteira para acender o alerta

const br = (n) => String(n).replace('.', ',');
export const pct = (vendas, base) => (base > 0 ? Math.round((1000 * vendas) / base) / 10 : null);

// Variação entre dois números (para "cresceu x%")
export function variacao(atual, anterior) {
  if (!anterior) return atual ? null : 0;
  return Math.round((1000 * (atual - anterior)) / anterior) / 10;
}

// Direção da seta (01/12/2026): com o anterior em 0 não há % (variacao dá null), mas subiu — "1 vs 0" aparecia "= igual".
// null = sem os dois números; { d: 0 } = igual; { d, sobe } = mudou (d null = sem %).
export function mudanca(atual, anterior, pontos = false) {
  if (atual == null || anterior == null) return null;
  const d = pontos ? Math.round((atual - anterior) * 10) / 10 : variacao(atual, anterior);
  if (d === 0) return { d: 0 };
  return { d, sobe: d == null ? atual > anterior : d > 0 };
}

// Média de cadastros por consultora (só quem cadastrou alguma coisa no mês)
export function mediaCadastros(pessoas) {
  const com = pessoas.filter((p) => p.atual.cadastros > 0);
  return com.length ? com.reduce((a, p) => a + p.atual.cadastros, 0) / com.length : 0;
}

export function tendencia(taxaAtual, taxaAnterior) {
  if (taxaAtual == null || taxaAnterior == null) return null;
  const d = Math.round((taxaAtual - taxaAnterior) * 10) / 10;
  if (d >= MARGEM_TENDENCIA) return { tipo: 'melhorou', pontos: d };
  if (d <= -MARGEM_TENDENCIA) return { tipo: 'piorou', pontos: d };
  return { tipo: 'estavel', pontos: d };
}

// Situação da consultora na equipe + uma frase de diagnóstico para o gestor
// (11/12/2026) taxaEquipeAnt = o padrão da equipe no mesmo período do mês passado: dá a situação dela naquele período (statusAnt),
// que separa um mês ruim de um problema que se repete (fraseMesPassado). Sem ele (chamadas antigas), statusAnt fica null.
const situacao = (taxa, equipe) => (equipe == null ? 'dentro' : taxa >= equipe + MARGEM_PADRAO ? 'acima' : taxa <= equipe - MARGEM_PADRAO ? 'abaixo' : 'dentro');
export function avaliar(p, taxaEquipe, media, taxaEquipeAnt = null) {
  const c = p.atual.cadastros, taxa = pct(p.atual.vendas, c);
  const taxaAnt = pct(p.anterior.vendas, p.anterior.cadastros);
  const tend = p.anterior.cadastros >= MIN_CADASTROS && c >= MIN_CADASTROS ? tendencia(taxa, taxaAnt) : null;
  const statusAnt = taxaEquipeAnt != null && taxaAnt != null && p.anterior.cadastros >= MIN_CADASTROS ? situacao(taxaAnt, taxaEquipeAnt) : null;
  if (c < MIN_CADASTROS) {
    return { taxa, taxaAnt, tend, statusAnt, status: 'poucos', diagnostico: c === 0 ? 'Carteira vazia no período.' : `Só ${c} contato${c > 1 ? 's' : ''} na carteira no período: pouco para avaliar a conversão — o primeiro ponto é ter mais oportunidades (cadastrar ou assumir contatos da IA).` };
  }
  const status = situacao(taxa, taxaEquipe);
  const cadastraPouco = media > 0 && c < 0.6 * media;
  const cadastraBem = media > 0 && c >= media;
  let diagnostico;
  if (status === 'abaixo' && !cadastraPouco) diagnostico = 'Tem carteira, mas converte pouco: revisar o acompanhamento no kanban (retorno rápido, agendar a experimental, proposta no dia).';
  else if (status === 'abaixo') diagnostico = 'Carteira pequena e converte pouco: precisa de acompanhamento de perto nas duas pontas.';
  else if (status === 'acima' && cadastraBem) diagnostico = 'Referência da equipe: carteira cheia e converte acima do padrão.';
  else if (status === 'acima') diagnostico = 'Converte muito bem, mas a carteira é pequena: com mais contatos (cadastrar ou assumir da IA), vende mais.';
  else if (cadastraPouco) diagnostico = 'Conversão no padrão, mas a carteira é pequena: o foco é ter mais oportunidades.';
  else diagnostico = 'Dentro do padrão da equipe.';
  if (tend?.tipo === 'piorou') diagnostico += ` Caiu ${br(Math.abs(tend.pontos))} pontos em relação ao mês anterior.`;
  if (tend?.tipo === 'melhorou') diagnostico += ` Subiu ${br(tend.pontos)} pontos em relação ao mês anterior.`;
  return { taxa, taxaAnt, tend, status, statusAnt, diagnostico };
}

// (11/12/2026, Kaique: "compara tudo") frase a mais só na tabela do gestor (o Meu dia da consultora não muda): a situação dela no
// mesmo período do mês passado, contra o padrão da equipe daquele período. '' = nada a dizer.
export function fraseMesPassado(p) {
  if (!p.statusAnt || p.status === 'poucos') return '';
  if (p.status === 'abaixo' && p.statusAnt === 'abaixo') return 'No mesmo período do mês passado também estava abaixo do padrão: não é um mês ruim, é o jeito de acompanhar — vale sentar com ela e olhar o kanban juntos.';
  if (p.status === 'abaixo') return `No mesmo período do mês passado estava ${p.statusAnt === 'acima' ? 'acima do' : 'no'} padrão: é coisa deste mês, vale perguntar o que mudou.`;
  if (p.status === 'acima' && p.statusAnt === 'acima') return 'Também estava acima do padrão no mesmo período do mês passado: o jeito dela de acompanhar vale virar exemplo para a equipe.';
  if (p.statusAnt === 'abaixo') return 'No mesmo período do mês passado estava abaixo do padrão: neste mês saiu dessa faixa.';
  return '';
}

// Resumo do time: taxa, variação de oportunidades/vendas e uma frase sobre o mês
// Entrada do mês (01/12/2026, Kaique: "as rematrículas são entradas") = vendas + vendas de outro mês + rematrículas (ex-aluno que
// voltou: a mesma conta das entradas do saldo do mês, como a EVO). rematriculas null = sem o número no mesmo corte (o mês anterior
// em andamento ainda não lido por pessoa): aí a entrada não é comparada, para não comparar contas diferentes.
export function entradas(a = {}, b = {}) {
  const soma = (x) => (x.vendas || 0) + (x.outro_mes || 0) + (x.rematriculas || 0);
  const entrada = soma(a);
  const entradaAnt = (a.rematriculas == null) === (b.rematriculas == null) ? soma(b) : null;
  return { entrada, entradaAnt, varEntrada: entradaAnt == null ? null : variacao(entrada, entradaAnt) };
}

export function resumoTime(t) {
  const a = t.atual || {}, b = t.anterior || {};
  const taxa = pct(a.vendas || 0, a.oportunidades || 0), taxaAnt = pct(b.vendas || 0, b.oportunidades || 0);
  return {
    taxa, taxaAnt, tend: tendencia(taxa, taxaAnt),
    varOportunidades: variacao(a.oportunidades || 0, b.oportunidades || 0),
    varVendas: variacao(a.vendas || 0, b.vendas || 0),
    ...entradas(a, b),
  };
}

// Taxa das carteiras das consultoras (o que elas cadastraram + os cadastros da IA de que são donas; fica de fora só o que
// a IA cadastrou e ninguém assumiu): é o "padrão" contra o qual cada uma é comparada
export function taxaConsultoras(t, qual = 'atual') {
  const a = t[qual] || {}, sd = t.sem_dono?.[qual] || {};
  return pct((a.vendas || 0) - (sd.vendas || 0), (a.oportunidades || 0) - (sd.oportunidades || 0));
}

// Funil da IA (a etapa dela): cadastros → assumidos por uma consultora → seguiram para a experimental → viraram cliente
// (pela equipe). Cada etapa em % dos cadastros da IA. Não é comparado com a conversão das consultoras.
export function funilIa(t) {
  const lado = (x) => {
    const c = x?.cadastros || 0;
    return { cadastros: c, assumidos: x?.assumidos || 0, semDona: x?.sem_dona || 0, experimental: x?.experimental || 0, clientes: x?.clientes || 0,
      pAssumidos: pct(x?.assumidos || 0, c), pExperimental: pct(x?.experimental || 0, c), pClientes: pct(x?.clientes || 0, c),
      dias: x?.dias_ate_assumir ?? null, noDia: x?.assumidos_no_dia || 0, comData: x?.com_data || 0, peloKanban: x?.pelo_kanban || 0 };
  };
  return { atual: lado(t.funil_ia?.atual), anterior: lado(t.funil_ia?.anterior) };
}

// Alerta da equipe: a melhor e a pior conversão de carteira (só quem tem carteira para avaliar). Ex.: uma com 25 na carteira
// converte 10 (40%) e outra com 20 converte 2 (10%) → diferença de 30 pontos → alerta.
export function alertaCarteiras(avaliadas) {
  const ok = avaliadas.filter((p) => p.status !== 'poucos' && p.taxa != null && p.ativa !== false);
  if (ok.length < 2) return null;
  const ord = [...ok].sort((a, b) => b.taxa - a.taxa);
  const melhor = ord[0], pior = ord[ord.length - 1];
  const gap = Math.round((melhor.taxa - pior.taxa) * 10) / 10;
  if (gap < DIFERENCA_ALERTA) return null;
  const q = (p) => `${br(p.taxa)}% (${p.atual.vendas} de ${p.atual.cadastros})`;
  return { melhor, pior, gap,
    texto: `${pior.nome} converte ${q(pior)} da carteira e ${melhor.nome} ${q(melhor)} — ${br(gap)} pontos de diferença. Os contatos chegam do mesmo jeito; o que muda é o acompanhamento. Vale olhar o kanban de ${pior.nome} (tempo de retorno, contatos atrasados) e o que ${melhor.nome} faz diferente.` };
}

// Pessoas do time já avaliadas (some quem não cadastrou nada nem neste mês nem no anterior)
export function avaliarTime(t) {
  const padrao = taxaConsultoras(t);
  const pessoas = (t.pessoas || []).filter((p) => p.atual.cadastros > 0 || p.anterior.cadastros > 0);
  // (14/12/2026, 443) a média vem do banco, da equipe inteira: a consultora recebe só a linha dela, e a média da própria lista
  // seria a carteira dela mesma (o diagnóstico nunca diria "carteira pequena")
  const media = t.media_cadastros != null ? Number(t.media_cadastros) : mediaCadastros(pessoas);
  const padraoAnt = taxaConsultoras(t, 'anterior');
  return pessoas.map((p) => ({ ...p, ...avaliar(p, padrao, media, padraoAnt) }));
}

// Unidades do time separadas (o gestor vê qual melhora, qual piora e qual precisa de atenção; a conversão das consultoras
// continua junta). A que mais caiu em conversão (ou, empatando, em vendas) recebe "Precisa de atenção".
export function avaliarUnidades(lista) {
  const us = (lista || []).map((u) => {
    const a = u.atual || {}, b = u.anterior || {};
    const taxa = pct(a.vendas || 0, a.oportunidades || 0), taxaAnt = pct(b.vendas || 0, b.oportunidades || 0);
    const tend = (a.oportunidades || 0) >= MIN_CADASTROS && (b.oportunidades || 0) >= MIN_CADASTROS ? tendencia(taxa, taxaAnt) : null;
    const varOport = variacao(a.oportunidades || 0, b.oportunidades || 0), varVendas = variacao(a.vendas || 0, b.vendas || 0);
    const { entrada, entradaAnt, varEntrada } = entradas(a, b);
    let diagnostico;
    if (tend?.tipo === 'piorou' && varOport > 0) diagnostico = `Mais oportunidades (+${br(varOport)}%), mas converteu menos (${br(tend.pontos)} pts): o acompanhamento não acompanhou o volume.`;
    else if (tend?.tipo === 'piorou') diagnostico = `Conversão caiu ${br(Math.abs(tend.pontos))} pts${varVendas < 0 ? ` e as vendas ${br(Math.abs(varVendas))}%` : ''}.`;
    else if (tend?.tipo === 'melhorou') diagnostico = `Melhorando: conversão subiu ${br(tend.pontos)} pts${varVendas > 0 ? ` e as vendas ${br(varVendas)}%` : ''}.`;
    else if (tend) diagnostico = varOport != null && varOport <= -20 ? `Conversão estável, mas com ${br(Math.abs(varOport))}% menos oportunidades.` : 'Estável em relação ao mês anterior.';
    else diagnostico = 'Poucas oportunidades para comparar.';
    return { ...u, taxa, taxaAnt, tend, varOport, varVendas, entrada, entradaAnt, varEntrada, diagnostico };
  });
  const piores = us.filter((u) => u.tend?.tipo === 'piorou').sort((x, y) => x.tend.pontos - y.tend.pontos || (x.varVendas ?? 0) - (y.varVendas ?? 0));
  if (piores.length) piores[0].atencao = true;
  for (const u of us) u.situacao = u.atencao ? 'atencao' : u.tend?.tipo === 'melhorou' ? 'melhorando' : u.tend?.tipo === 'piorou' ? 'piorando' : 'estavel';
  return us;
}

// De onde vêm e o que converte mais (campo "Como conheceu" da EVO). Ranking pela conversão dos últimos 3 meses (amostra
// maior), só com canais de pelo menos MIN_CANAL oportunidades; a linha dos cadastros da IA (que não registra "Como conheceu")
// fica fora do ranking.
export const MIN_CANAL = 10;
export const ehLinhaIa = (c) => /^Cadastro da IA/.test(c.canal);
export function avaliarCanais(lista) {
  const total = (lista || []).reduce((a, c) => a + (c.oportunidades || 0), 0);
  const cs = (lista || []).map((c) => ({ ...c, ia: ehLinhaIa(c),
    taxa: pct(c.vendas || 0, c.oportunidades || 0), taxaAnt: pct(c.vendas_ant || 0, c.oportunidades_ant || 0),
    taxa3: pct(c.vendas_3m || 0, c.oportunidades_3m || 0), parte: pct(c.oportunidades || 0, total) }));
  const rank = cs.filter((c) => !c.ia && (c.oportunidades_3m || 0) >= MIN_CANAL && c.taxa3 != null).sort((a, b) => b.taxa3 - a.taxa3);
  if (rank.length >= 2) { rank[0].selo = 'melhor'; rank[rank.length - 1].selo = 'pior'; }
  let frase = null;
  if (rank.length >= 2) {
    const m = rank[0], p = rank[rank.length - 1];
    frase = `Nos últimos 3 meses, quem chega por ${m.canal} converte mais (${br(m.taxa3)}% — ${m.vendas_3m} de ${m.oportunidades_3m}); por ${p.canal}, menos (${br(p.taxa3)}% — ${p.vendas_3m} de ${p.oportunidades_3m}).`;
    const maior = [...cs].filter((c) => !c.ia).sort((a, b) => (b.oportunidades_3m || 0) - (a.oportunidades_3m || 0))[0];
    if (maior && maior !== m) frase += ` O canal que mais traz gente é ${maior.canal} (${maior.oportunidades_3m} oportunidades).`;
  }
  return { canais: [...cs.filter((c) => !c.ia), ...cs.filter((c) => c.ia)], frase };
}

// Nota da tabela "Como conheceu" sobre a IA (27/12/2026, documento do Felipe: 26 na linha da IA × 41 no Funil da IA). A linha da IA
// junta só os cadastros da IA sem "Como conheceu"; os que vieram com ele estão no canal informado. iaTotal = cadastros da IA no mês
// (Funil da IA, mesmas unidades) ou null — sem ele, ou se a conta não fechar, a nota sai sem números.
export function notaIaCanais(canais, iaTotal) {
  const sem = (canais || []).filter((c) => c.ia).reduce((s, c) => s + (Number(c.oportunidades) || 0), 0);
  if (!(iaTotal > 0) || sem > iaTotal) return 'A linha da IA junta só os cadastros da IA que vieram sem "Como conheceu"; os que vieram com ele estão no canal informado.';
  const outros = iaTotal - sem;
  const base = `Dos ${iaTotal} ${iaTotal === 1 ? 'cadastro da IA' : 'cadastros da IA'} no mês, ${sem} ${sem === 1 ? 'veio' : 'vieram'} sem "Como conheceu" (a linha da IA, fora do ranking)`;
  return outros ? `${base}; ${outros === 1 ? 'o outro está' : `os outros ${outros} estão`} no canal informado.` : `${base}.`;
}
