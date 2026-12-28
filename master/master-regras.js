// Regras do Painel master da WasFit (puras; testadas em tests/master-regras.test.js).
// Recebem a lista de academias de master_painel() e devolvem resumo, saúde de cada academia e filtros.
// Saúde = o que um dono de SaaS olha primeiro: está pagando (licença), está usando (contatos e acessos) e está ativa.
import { hojeSP } from '../tarefas/js/regras.js?v=20261228164817';

export const DIAS_ALERTA_LICENCA = 15;   // igual ao selo do topo da Central (laranja até 15 dias)
export const DIAS_SEM_ACESSO_ALERTA = 7;
export const DIAS_SEM_ACESSO_CRITICO = 14;

const diasDesde = (ts, agora) => (ts ? Math.floor((agora - Date.parse(ts)) / 864e5) : null);

// Saúde de uma academia: inativa | vermelho | amarelo | verde, com os motivos em português
export function saude(c, agora = Date.now()) {
  if (c.ativa === false) return { nivel: 'inativa', motivos: ['Academia inativa'] };
  const vermelho = [], amarelo = [];
  const dl = c.dias_licenca;
  if (dl != null && dl < 0) vermelho.push(`Licença vencida há ${-dl} ${-dl === 1 ? 'dia' : 'dias'}`);
  else if (dl != null && dl <= DIAS_ALERTA_LICENCA) amarelo.push(dl === 0 ? 'Licença vence hoje' : `Licença vence em ${dl} ${dl === 1 ? 'dia' : 'dias'}`);
  if (!(c.contatos_30d > 0)) vermelho.push('Nenhum contato feito em 30 dias');
  else if (!(c.contatos_7d > 0)) amarelo.push('Nenhum contato feito nesta semana');
  const sem = diasDesde(c.ultimo_login, agora);
  if (sem == null) vermelho.push('Ninguém entrou ainda');
  else if (sem >= DIAS_SEM_ACESSO_CRITICO) vermelho.push(`Ninguém entra há ${sem} dias`);
  else if (sem >= DIAS_SEM_ACESSO_ALERTA) amarelo.push(`Ninguém entra há ${sem} dias`);
  if (!(c.usuarios > 0)) vermelho.push('Sem usuários ativos');
  if (vermelho.length) return { nivel: 'vermelho', motivos: [...vermelho, ...amarelo] };
  if (amarelo.length) return { nivel: 'amarelo', motivos: amarelo };
  return { nivel: 'verde', motivos: ['Em dia e em uso'] };
}

// Números do topo
export function resumo(contas, agora = Date.now()) {
  const ativas = contas.filter((c) => c.ativa !== false);
  const s = ativas.map((c) => saude(c, agora).nivel);
  return {
    total: contas.length,
    ativas: ativas.length,
    inativas: contas.length - ativas.length,
    emUso: ativas.filter((c) => c.contatos_7d > 0).length,
    paradas: ativas.filter((c) => !(c.contatos_7d > 0)).length,
    emRisco: s.filter((n) => n === 'vermelho' || n === 'amarelo').length,
    licencaVencendo: ativas.filter((c) => c.dias_licenca != null && c.dias_licenca >= 0 && c.dias_licenca <= DIAS_ALERTA_LICENCA).length,
    licencaVencida: ativas.filter((c) => c.dias_licenca != null && c.dias_licenca < 0).length,
    semLicenca: ativas.filter((c) => c.licenca_vence == null).length,
    receitaMensal: ativas.reduce((t, c) => t + (Number(c.valor_mensal) || 0), 0),
    semValor: ativas.filter((c) => !(Number(c.valor_mensal) > 0)).length,
    unidades: ativas.reduce((t, c) => t + (c.unidades || 0), 0),
    usuarios: ativas.reduce((t, c) => t + (c.usuarios || 0), 0),
    contatos7d: ativas.reduce((t, c) => t + (c.contatos_7d || 0), 0),
  };
}

export const FILTROS = [
  ['todas', 'Todas'], ['ativas', 'Ativas'], ['inativas', 'Inativas'], ['risco', 'Precisam de atenção'], ['licenca', 'Licença vencendo ou vencida'],
];
// 591 (27/12/2026): plano do WasFit Hub de cada academia (master_painel.plano_hub). Sem plano conhecido = 'sem'.
export const FILTROS_PLANO = [['plano:coordenador', 'Coordenador'], ['plano:estudio', 'Estúdio'], ['plano:os_dois', 'Coordenador + Estúdio'],
  ['plano:a_mao', 'Cobrada à mão'], ['plano:sem', 'Sem plano']];
const planoDe = (c) => (['coordenador', 'estudio', 'os_dois', 'a_mao'].includes(c?.plano_hub) ? c.plano_hub : 'sem');
export function contarPlanos(contas) {
  const r = { coordenador: 0, estudio: 0, os_dois: 0, a_mao: 0, sem: 0 };
  for (const c of contas || []) r[planoDe(c)] += 1;
  return r;
}

export function filtrar(contas, filtro, agora = Date.now()) {
  if (String(filtro).startsWith('plano:')) return contas.filter((c) => planoDe(c) === filtro.slice(6));
  if (filtro === 'ativas') return contas.filter((c) => c.ativa !== false);
  if (filtro === 'inativas') return contas.filter((c) => c.ativa === false);
  if (filtro === 'risco') return contas.filter((c) => ['vermelho', 'amarelo'].includes(saude(c, agora).nivel));
  if (filtro === 'licenca') return contas.filter((c) => c.ativa !== false && c.dias_licenca != null && c.dias_licenca <= DIAS_ALERTA_LICENCA);
  return contas;
}

// "há 5 min", "há 3 h", "ontem", "há 12 dias", "nunca"
export function haQuanto(ts, agora = Date.now()) {
  if (!ts) return 'nunca';
  const min = Math.round((agora - Date.parse(ts)) / 60000);
  if (min < 2) return 'agora';
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'ontem' : `há ${d} dias`;
}

export const reais = (v) => `R$ ${(Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Histórico por mês (master_historico): mais recente primeiro, com saldo de academias e variação da receita contratada
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export function linhasHistorico(lista) {
  const ord = [...(lista || [])].sort((a, b) => a.mes.localeCompare(b.mes));
  const maxReceita = Math.max(0, ...ord.map((m) => Number(m.receita_mensal) || 0));
  const linhas = ord.map((m, i) => {
    const ant = ord[i - 1];
    const receita = Number(m.receita_mensal) || 0;
    const [a, mm] = m.mes.split('-');
    return {
      mes: m.mes,
      rotulo: `${MESES[+mm - 1]}/${a}`,
      novas: m.novas || 0,
      encerradas: m.encerradas || 0,
      reabertas: m.reabertas || 0,
      saldo: (m.novas || 0) + (m.reabertas || 0) - (m.encerradas || 0),
      ativas: m.ativas || 0,
      receita,
      variacao: ant ? receita - (Number(ant.receita_mensal) || 0) : null,
      recebido: Number(m.recebido) || 0,
      barra: maxReceita > 0 ? Math.round((100 * receita) / maxReceita) : 0,
      estimado: !!m.estimado,
    };
  });
  return linhas.reverse();
}

// Mês que já vem marcado na "Nova cobrança": o mês de hoje em São Paulo.
// 25/12/2026 (auditoria ver mais #9): antes vinha do relógio em UTC (toISOString) e, das 21h do último dia em diante, já vinha o mês seguinte.
export function mesDaCobranca(agora = new Date()) {
  return hojeSP(agora).slice(0, 7);
}

// 27/12/2026 (Asaas): situação de uma assinatura ligada (item de master_painel().asaas, 586) — hoje = 'AAAA-MM-DD' em São Paulo.
// Em dia → verde; vencida dentro dos dias de tolerância → laranja com o dia em que suspende (vencimento + tolerância + 1, como no
// banco); suspensa → vermelho; cancelada no Asaas → cinza, usando até a véspera do próximo vencimento (depois, só "Cancelada").
const diaUTC = (d) => new Date(`${String(d).slice(0, 10)}T12:00:00Z`);
const ddmm = (d) => diaUTC(d).toLocaleDateString('pt-BR', { timeZone: 'UTC', day: '2-digit', month: '2-digit' });
const somarDias = (d, n) => { const x = diaUTC(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const diasEntre = (a, b) => Math.round((diaUTC(b) - diaUTC(a)) / 86400000);
export function situacaoAsaas(item, hoje) {
  if (item.suspensa_desde) {   // o painel manda o dia (AAAA-MM-DD); um horário completo vira o dia em São Paulo
    const d = String(item.suspensa_desde).length === 10 ? item.suspensa_desde : new Date(item.suspensa_desde).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
    return { texto: `Suspensa desde ${ddmm(d)}`, cor: 'vermelho' };
  }
  if (item.situacao && item.situacao !== 'ACTIVE') {
    // revisão final (589): até o fim do último mês pago (pago_ate do painel); painel antigo, sem o campo, pelo próximo vencimento
    const fim = 'pago_ate' in item ? item.pago_ate : item.proximo_vencimento;
    return fim && fim > hoje
      ? { texto: `Cancelada — usa até ${ddmm(somarDias(fim, -1))}`, cor: 'cinza' }
      : { texto: 'Cancelada', cor: 'cinza' };
  }
  if (item.vencida_desde) {
    const n = diasEntre(item.vencida_desde, hoje);
    return { texto: `Vencida há ${n} ${n === 1 ? 'dia' : 'dias'} — suspende ${ddmm(somarDias(item.vencida_desde, (item.dias_tolerancia ?? 3) + 1))}`, cor: 'laranja' };
  }
  return { texto: item.proximo_vencimento ? `Em dia até ${ddmm(item.proximo_vencimento)}` : 'Em dia', cor: 'verde' };
}

// Revisão final (27/12/2026, 589): o master sabe o que acontece antes de ligar ou desligar uma assinatura do Asaas.
// Com ao menos uma assinatura do Hub ligada, o Asaas manda nas duas divisões: a que nenhuma assinatura cobre fica desligada.
// Sem nenhuma ligada, a academia volta ao modo à mão (Coordenador ligado, acesso de volta).
const NOME_DIVISAO = { coordenador: 'Coordenador', estudio: 'Estúdio' };

/** Aviso antes de ligar uma assinatura sem o Coordenador (a academia fica só com o Estúdio); null = liga sem perguntar. */
export function textoLigarAsaas(nome, divisoes, ligadas) {
  const cobre = new Set([...(divisoes || []), ...(ligadas || []).flatMap((s) => s.divisoes || [])]);
  if (cobre.has('coordenador')) return null;
  return `Esta assinatura é só do Estúdio. Sem assinatura do Coordenador no Asaas, ${nome} fica só com o Estúdio: listas, Bônus e ponto desligados. Ligar mesmo assim?`;
}

/** Texto da confirmação de "Desligar do Asaas" (ligadas = assinaturas do Hub ligadas a esta academia, do painel). */
export function textoDesligarAsaas(nome, id, ligadas) {
  const lista = ligadas || [];
  const sai = lista.find((s) => s.id === id);
  const outras = lista.filter((s) => s.id !== id);
  if (!outras.length) {
    return `Desligar esta assinatura do Asaas de ${nome}? Sem nenhuma assinatura ligada, a academia volta a ser cobrada à mão: o Coordenador fica ligado e o acesso volta se estava suspenso.`;
  }
  const saem = (sai?.divisoes || []).filter((d) => !outras.some((o) => (o.divisoes || []).includes(d))).map((d) => `o ${NOME_DIVISAO[d] || d}`);
  return `Desligar esta assinatura do Asaas de ${nome}? A academia continua cobrada pelo Asaas pelas outras assinaturas${saem.length ? `, e ${saem.join(' e ')} fica desligado` : ''}.`;
}

// 592 (27/12/2026): uma linha por pedido de troca de plano que a WasFit faz à mão (ou que deu erro no Asaas)
const ROTULO = { coordenador: 'Coordenador', estudio: 'Estúdio', os_dois: 'Coordenador + Estúdio', a_mao: 'Cobrada à mão', sem: 'Sem plano' };
const diaMesSP = (ts) => (ts ? new Date(ts).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' }) : '');
export function linhaPedido(t) {
  const de = ROTULO[t.plano_de] || t.plano_de || '?';
  let mudanca;
  if (t.tipo === 'cancelar') mudanca = `${de} → cancelar`;
  else if (t.tipo === 'unidade_mais' || t.tipo === 'unidade_menos') {
    const nova = t.tipo === 'unidade_mais' && t.unidade_nome ? ` (nova: ${t.unidade_nome})` : t.unidade_nome ? ` (sai: ${t.unidade_nome})` : '';
    mudanca = `${de}, ${t.unidades_de} → ${t.unidades_para} unidades${nova}`;
  } else mudanca = `${de} → ${ROTULO[t.plano_para] || t.plano_para || '?'}`;
  const porque = t.erro ? ` — erro: ${t.erro}` : t.motivo_pedido ? ` — motivo: ${t.motivo_pedido}` : '';
  const vale = (t.direcao === 'descer' || t.direcao === 'cancelar') && t.vale_em ? ` · vale em ${diaMesData(t.vale_em)}` : '';
  return `${t.academia}: ${mudanca} (pedido em ${diaMesSP(t.criada_em)})${porque}${vale}`;
}

const diaMesData = (d) => `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}`;

// 610: o Feito muda o Hub na hora (unidade a mais entra; unidade a menos para): a pergunta diz isso antes do clique
// 611: pedido para terminar uma troca com a troca automática desligada (pedido_fazer = valer | desfazer | reverter)
export function textoFeito(t) {
  const pergunta = 'O que foi feito no Asaas? (opcional)';
  if (t.pedido_fazer === 'desfazer') return `Feito: a troca fica desfeita (o Asaas já voltou). ${pergunta}`;
  if (t.pedido_fazer === 'reverter') return `Feito: o Hub volta ao plano anterior agora (o Asaas já voltou). ${pergunta}`;
  if (t.pedido_fazer === 'valer' && t.tipo === 'plano') {
    return `Feito: o Hub passa agora para ${ROTULO[t.plano_para] || t.plano_para || '?'} (a descrição no Asaas já foi mudada). ${pergunta}`;
  }
  if (t.tipo === 'unidade_menos') {
    return `Feito: a unidade ${t.unidade_nome || ''} para de rodar agora${t.vale_em ? ` (o pedido vale em ${diaMesData(t.vale_em)})` : ''}. ${pergunta}`;
  }
  if (t.tipo === 'unidade_mais') return `Feito: a unidade ${t.unidade_nome || 'nova'} entra agora no Hub. ${pergunta}`;
  return `Feito: ${pergunta.charAt(0).toLowerCase()}${pergunta.slice(1)}`;
}

/** 611: a pergunta do Recusar diz o que fica no Hub (e o que voltar no Asaas) quando o pedido termina uma troca. */
export function textoRecusar(t) {
  const motivo = 'Motivo (opcional)';
  if (t.pedido_fazer === 'valer') {
    return t.direcao === 'descer' && t.valor_de != null
      ? `Recusar: a troca não vale; volte a mensalidade no Asaas para ${reais(t.valor_de)}. ${motivo}`
      : `Recusar: a troca não vale. ${motivo}`;
  }
  if (t.pedido_fazer === 'desfazer') return `Recusar: o desfazer não é feito e a troca continua como estava. ${motivo}`;
  if (t.pedido_fazer === 'reverter') return `Recusar: a academia fica no plano novo esperando o pagamento da diferença (o Hub não volta mais sozinho). ${motivo}`;
  return 'Recusar: motivo (opcional)';
}

// 593 (27/12/2026): a troca automática no Asaas só liga depois de um teste aprovado no ambiente de teste
export function estadoEscrita(e) {
  const ligada = e?.escrita_ligada === true;
  if (e?.sandbox_ok_em) {
    const d = new Date(e.sandbox_ok_em);
    const dia = d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
    const hora = d.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
    return { ligada, podeLigar: true, texto: `Teste aprovado em ${dia} às ${hora}.` };
  }
  const falhou = Array.isArray(e?.sandbox_resultado?.passos) ? e.sandbox_resultado.passos.find((p) => p.ok === false) : null;
  if (falhou) return { ligada, podeLigar: false, texto: `O último teste falhou em "${falhou.passo}": ${falhou.erro || 'sem detalhe'}.` };
  if (e?.sandbox_resultado?.motivo === 'sem_chave_teste') return { ligada, podeLigar: false, texto: 'Falta a chave do ambiente de teste do Asaas.' };
  return { ligada, podeLigar: false, texto: 'Ainda não testada no ambiente de teste do Asaas.' };
}
