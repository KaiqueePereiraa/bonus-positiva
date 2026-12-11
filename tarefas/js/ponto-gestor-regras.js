// Ponto — regras puras das telas do gestor (Equipe → Ponto; Configurações → Horários e ponto) e do Meu ponto (11/12/2026, plano
// docs/superpowers/plans/2026-12-11-ponto-e-tempo-no-horario.md). Testado em tests/ponto-gestor.test.js. Os números vêm do banco
// (ponto_hoje, ponto_espelho, ponto_resolver, meu_ponto); aqui só se escreve.
import { TIPOS, textoTipo } from './ponto-regras.js?v=20261211161309';

export { TIPOS, textoTipo };

export function horas(min) {
  if (min == null || Number.isNaN(Number(min))) return '—';
  const m = Math.round(Number(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
}

export const STATUS_HOJE = {
  trabalhando: { titulo: 'Trabalhando', cor: 'verde' },
  intervalo: { titulo: 'No intervalo', cor: 'azul' },
  saiu: { titulo: 'Já saiu', cor: 'cinza' },
  nao_chegou: { titulo: 'Não chegou', cor: 'vermelho' },
  ainda_nao: { titulo: 'Ainda não é a hora', cor: 'cinza' },
  folga: { titulo: 'Folga hoje', cor: 'cinza' },
};

export function gruposHoje(pessoas) {
  return Object.entries(STATUS_HOJE).map(([status, s]) => ({
    status, titulo: s.titulo, cor: s.cor,
    pessoas: (pessoas || []).filter((p) => p.dia?.status === status),
  }));
}

export const semCodigo = (pessoas, unidade) => (pessoas || []).filter((p) => !p.tem_codigo && (!unidade || p.unidade === unidade));

// botões de cada item do "Para resolver" (a ação já pronta; o gestor só toca)
export function acoesDoItem(it) {
  const foto = it.tem_foto ? [{ acao: 'foto', rotulo: 'Ver a foto' }] : [];
  switch (it.tipo) {
    case 'pendente': return [...foto, { acao: 'de_quem', rotulo: 'Dizer de quem é' }, { acao: 'descartar', rotulo: 'Descartar' }];
    case 'incompleto': return [{ acao: 'corrigir', rotulo: 'Lançar a saída' }, { acao: 'visto', rotulo: 'Já resolvi' }];
    case 'sem_ponto': return [{ acao: 'faltou', rotulo: 'Faltou mesmo' }, { acao: 'corrigir', rotulo: 'Lançar as batidas' }];
    case 'atraso':
    case 'intervalo_longo': return [{ acao: 'conversei', rotulo: 'Já conversei' }];
    case 'sem_internet':
    case 'sem_rosto': return [...foto, { acao: 'conferido', rotulo: 'Conferido' }];
    case 'fora_ordem': return [{ acao: 'ver_dia', rotulo: 'Abrir o dia' }, { acao: 'visto', rotulo: 'Já resolvi' }];
    case 'tentativas': return [{ acao: 'ir_config', rotulo: 'Abrir Horários e ponto' }];
    // jornada e descanso (418): o "Já resolvi" usa o assunto e o dia que o banco mandou no item
    case 'horario': return [{ acao: 'ir_config', rotulo: 'Abrir Horários e ponto' }];
    case 'descanso_amanha':
    case 'semana_vai_passar': return mensagemDoItem(it) ? [{ acao: 'copiar', rotulo: 'Copiar mensagem' }] : [];
    case 'descanso_curto': return [{ acao: 'ver_dia', rotulo: 'Abrir o dia' }, { acao: 'resolvi', rotulo: 'Já resolvi' }];
    case 'semana_passou':
    case 'semana_abaixo':
    case 'folga': return [{ acao: 'resolvi', rotulo: 'Já resolvi' }];
    default: return [];   // fotos_paradas: só avisa (quem resolve é o suporte da WasFit); dia_longo: some no dia seguinte
  }
}

export function quemResolve(it, nomeUnidade) {
  const u = it.unidade ? nomeUnidade(it.unidade) : '';
  return u ? `Coordenador de ${u}` : 'Gestor';
}

// impacto só quando há número de verdade (CLAUDE.md: nunca inventar)
export function impactoItem(it) {
  if (it.tipo === 'atraso' && it.minutos > 0) return `${it.minutos} min a menos de trabalho hoje`;
  if (it.tipo === 'intervalo_longo' && it.minutos > 0) return `${it.minutos} min a menos de trabalho no dia`;
  if (!(it.minutos > 0)) return '';
  switch (it.tipo) {
    case 'semana_passou': return `${horas(it.minutos)} de hora extra (+50%)`;
    case 'semana_vai_passar': return `${horas(it.minutos)} de hora extra se nada mudar`;
    case 'semana_abaixo': return `${horas(it.minutos)} a menos de trabalho na semana`;
    case 'descanso_curto': return `${horas(it.minutos)} de descanso que faltou (costuma virar hora extra)`;
    case 'descanso_amanha': return `evita ${horas(it.minutos)} de hora extra`;
    case 'dia_longo': return `${horas(it.minutos)} acima de 10 h no dia`;
    default: return '';
  }
}

// "Até quando" do item, como o gestor lê
export function textoPrazo(prazo) {
  if (!prazo) return '';
  if (prazo === 'Hoje') return 'hoje';
  if (/fechamento/i.test(prazo)) return 'até o fechamento do mês';
  return 'nesta semana';
}

const DIA_SEMANA = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
const diaTxt = (iso) => {
  const d = new Date(`${iso}T12:00:00Z`);
  return `${DIA_SEMANA[(d.getUTCDay() + 6) % 7]} (${iso.slice(8, 10)}/${iso.slice(5, 7)})`;
};
const primeiroNome = (nome) => String(nome || '').trim().split(/\s+/)[0] || '';

// a mensagem pronta do item: a do banco (descanso de 11 h) ou, na semana que vai passar, a saída sugerida de cada dia
export function mensagemDoItem(it, hoje = diaSP(new Date())) {
  if (it?.mensagem) return it.mensagem;
  if (it?.tipo !== 'semana_vai_passar' || !it.sugestao?.length) return '';
  const partes = it.sugestao.map((g) => `${g.dia === hoje ? 'hoje' : diaTxt(g.dia)} saia às ${g.saida_nova} em vez de ${g.saida_prevista}`);
  return `Oi, ${primeiroNome(it.pessoa)}! Para a sua semana não passar do limite de horas: ${partes.join(' e ')}. Obrigado!`;
}

// ── cartão Semana (ponto_semana, 418) ──
export const GRUPOS_SEMANA = {
  passou: { titulo: 'Passaram do limite', cor: 'vermelho' },
  vai_passar: { titulo: 'Vão passar do limite', cor: 'laranja' },
  abaixo: { titulo: 'Abaixo do horário', cor: 'laranja' },
  horario: { titulo: 'Horário não cabe', cor: 'vermelho' },
  dentro: { titulo: 'Dentro', cor: 'verde' },
  sem_batida: { titulo: 'Ainda sem batidas', cor: 'cinza' },
};

export function situacaoSemana(p) {
  if (p?.horario_jornada?.problemas?.length) return { grupo: 'horario', texto: 'Ajuste o horário' };
  const s = p?.semana;
  if (!s) return { grupo: 'sem_batida', texto: 'Ainda sem batidas' };
  const tol = s.tolerancia_min ?? 10;
  if (s.feitas_min > s.limite_min + tol) return { grupo: 'passou', texto: `Passou ${horas(s.feitas_min - s.limite_min)}` };
  if (s.projecao_min > s.limite_min + tol) return { grupo: 'vai_passar', texto: `Vai passar ${horas(s.projecao_min - s.limite_min)}` };
  const falta = s.previstas_min - s.projecao_min;
  if (falta >= 60) return { grupo: 'abaixo', texto: `${s.fechada ? 'Faltaram' : 'Vai faltar'} ${horas(falta)}` };
  return { grupo: 'dentro', texto: 'Dentro' };
}

export function gruposSemana(pessoas) {
  const com = (pessoas || []).map((p) => ({ ...p, situacao: situacaoSemana(p) }));
  return Object.entries(GRUPOS_SEMANA).map(([grupo, g]) => ({ grupo, titulo: g.titulo, cor: g.cor, pessoas: com.filter((p) => p.situacao.grupo === grupo) }));
}

// Meu ponto: a semana dela em uma frase
export function textoMinhaSemana(s) {
  if (!s) return '';
  const base = `Nesta semana: ${horas(s.feitas_min)} feitas, de ${horas(s.previstas_min)} do seu horário (limite ${horas(s.limite_min)}).`;
  return s.projecao_min > s.limite_min + 10
    ? `${base} Se seguir o horário, a semana fecha com ${horas(s.projecao_min)}: fale com o coordenador para ajustar a saída.`
    : base;
}

export function situacaoDia(d) {
  switch (d.status) {
    case 'folga': return 'Folga';
    case 'sem_ponto': return 'Sem ponto';
    case 'futuro': case 'ainda_nao': return '';
    case 'nao_chegou': return 'Não chegou';
    case 'incompleto': return d.esqueceu_saida ? 'Ficou aberto (sem saída)' : 'Ficou aberto';
    case 'trabalhando': return 'Trabalhando';
    case 'intervalo': return 'No intervalo';
    default: {
      // o intervalo conta pela duração (saída → volta) × o do horário dela (417); a hora em que saiu não importa;
      // até 5 min a menos de intervalo não vira aviso
      const t = [];
      if (d.fora_tolerancia && d.atraso_min > 0) t.push(`Atraso de ${d.atraso_min} min`);
      if (d.intervalo_longo) t.push(`Intervalo de ${horas(d.intervalo_feito_min)} (${d.intervalo_excesso_min} min a mais)`);
      if (d.fora_tolerancia && d.saida_antes_min > 0) t.push(`Saiu ${d.saida_antes_min} min antes`);
      if (d.intervalo_curto_min > 5) t.push(`Intervalo de ${horas(d.intervalo_feito_min)} (${d.intervalo_curto_min} min a menos)`);
      return t.length ? t.join(' · ') : 'Completo';
    }
  }
}

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const COLUNAS = ['entrada', 'saida_intervalo', 'volta_intervalo', 'saida'];

// uma linha por dia; cada batida na coluna do tipo (duas do mesmo tipo no dia: as horas juntas); * = corrigida pelo gestor
export function linhasEspelho(esp) {
  return (esp?.dias || []).map((d) => {
    const col = Object.fromEntries(COLUNAS.map((c) => [c, []]));
    let corrigido = false;
    for (const b of d.batidas || []) {
      if (!col[b.tipo]) continue;
      col[b.tipo].push(`${b.hora}${b.corrigido ? '*' : ''}`);
      corrigido = corrigido || !!b.corrigido;
    }
    return {
      dia: d.dia, data: `${d.dia.slice(8, 10)}/${d.dia.slice(5, 7)}`, semana: SEMANA[new Date(`${d.dia}T12:00:00Z`).getUTCDay()],
      ...Object.fromEntries(COLUNAS.map((c) => [c, col[c].join(' / ')])),
      trabalhado: horas(d.trabalhado_min), previsto: d.previsto_min ? horas(d.previsto_min) : '', situacao: situacaoDia(d), corrigido,
    };
  });
}

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
export function csvEspelho(esp) {
  const t = esp?.totais || {};
  const resumo = [
    t.sem_ponto ? plural(t.sem_ponto, 'dia sem ponto', 'dias sem ponto') : '',
    t.incompletos ? plural(t.incompletos, 'dia aberto', 'dias abertos') : '',
    t.atrasos ? plural(t.atrasos, 'atraso', 'atrasos') : '',
    t.saidas_antes ? plural(t.saidas_antes, 'saída antes', 'saídas antes') : '',
    t.intervalos_longos ? `${plural(t.intervalos_longos, 'intervalo longo', 'intervalos longos')} (${t.intervalo_excesso_min} min a mais)` : '',
  ].filter(Boolean).join(' · ');
  const ano = (esp?.mes || '').slice(0, 4);
  return [
    ['Data', 'Dia', 'Entrada', 'Saída para o intervalo', 'Volta do intervalo', 'Saída', 'Trabalhado', 'Previsto', 'Situação'],
    ...linhasEspelho(esp).map((l) => [`${l.data}/${ano}`, l.semana, l.entrada, l.saida_intervalo, l.volta_intervalo, l.saida, l.trabalhado, l.previsto, l.situacao]),
    ['Total', '', '', '', '', '', horas(t.trabalhado_min || 0), horas(t.previsto_min || 0), resumo],
    ['* corrigido pelo gestor (o original fica guardado). Hora do servidor, de Brasília.'],
  ];
}

export function urlPonto(loc) {
  return `${loc.origin}${loc.pathname.replace(/[^/]*$/, '')}ponto.html`;
}

export const celularDa = (cfg, unidade) => (cfg?.celulares || []).find((c) => c.unidade === unidade) || null;

const TZ = 'America/Sao_Paulo';
const diaSP = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
export const mesAtual = (agora = new Date()) => `${diaSP(agora).slice(0, 7)}-01`;

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export function mesesParaEscolher(agora = new Date(), n = 6) {
  let [a, m] = diaSP(agora).split('-').map(Number);
  const r = [];
  for (let i = 0; i < n; i++) {
    r.push({ valor: `${a}-${String(m).padStart(2, '0')}-01`, texto: `${MESES[m - 1]}/${a}` });
    m -= 1; if (m === 0) { m = 12; a -= 1; }
  }
  return r;
}

// semanas (segunda) para o cartão Semana: esta, a passada e as de antes
export function semanasParaEscolher(agora = new Date(), n = 4) {
  const hoje = new Date(`${diaSP(agora)}T12:00:00Z`);
  const seg = new Date(hoje.getTime() - ((hoje.getUTCDay() + 6) % 7) * 86400000);
  const ddmm = (d) => `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  return Array.from({ length: n }, (_, i) => {
    const a = new Date(seg.getTime() - i * 7 * 86400000), b = new Date(a.getTime() + 6 * 86400000);
    const faixa = `${ddmm(a)} a ${ddmm(b)}`;
    return { valor: a.toISOString().slice(0, 10), texto: i === 0 ? `Esta semana (${faixa})` : i === 1 ? `Semana passada (${faixa})` : faixa };
  });
}

// a correção é digitada na hora de Brasília (UTC−3, sem horário de verão)
export const isoDeLocal = (dia, hora) => `${dia}T${hora}:00-03:00`;
export const horaLocal = (ts) => new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ts));

// Meu ponto (consultora): as batidas de hoje e o resumo do mês
export const textoBatidas = (batidas) => (batidas || []).map((b) => `${textoTipo(b.tipo)} ${b.hora}`).join(' · ');
export function resumoMes(t = {}) {
  return [
    `${horas(t.trabalhado_min || 0)} de ${horas(t.previsto_min || 0)} previstas`,
    t.sem_ponto ? plural(t.sem_ponto, 'dia sem ponto', 'dias sem ponto') : '',
    t.incompletos ? plural(t.incompletos, 'dia aberto', 'dias abertos') : '',
    t.atrasos ? plural(t.atrasos, 'atraso', 'atrasos') : '',
  ].filter(Boolean).join(' · ');
}
