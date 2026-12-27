// Regras do Painel master da WasFit (puras; testadas em tests/master-regras.test.js).
// Recebem a lista de academias de master_painel() e devolvem resumo, saúde de cada academia e filtros.
// Saúde = o que um dono de SaaS olha primeiro: está pagando (licença), está usando (contatos e acessos) e está ativa.
import { hojeSP } from '../tarefas/js/regras.js?v=20261227150346';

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
export function filtrar(contas, filtro, agora = Date.now()) {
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
    return item.proximo_vencimento && item.proximo_vencimento > hoje
      ? { texto: `Cancelada — usa até ${ddmm(somarDias(item.proximo_vencimento, -1))}`, cor: 'cinza' }
      : { texto: 'Cancelada', cor: 'cinza' };
  }
  if (item.vencida_desde) {
    const n = diasEntre(item.vencida_desde, hoje);
    return { texto: `Vencida há ${n} ${n === 1 ? 'dia' : 'dias'} — suspende ${ddmm(somarDias(item.vencida_desde, (item.dias_tolerancia ?? 3) + 1))}`, cor: 'laranja' };
  }
  return { texto: item.proximo_vencimento ? `Em dia até ${ddmm(item.proximo_vencimento)}` : 'Em dia', cor: 'verde' };
}
